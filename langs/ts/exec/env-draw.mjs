// (lane m-envload, design/env-draw.md) a module whose load stops on an environment value is loaded again, on every side, with
// a value lean draws of the form the module's own code asks for, and its units run.
//
// The mechanism has four parts and no name of a repository, a package or a variable:
//   1. the names: every variable the failed load read (fakes/process.mjs `read` notes them in env.envReads while a module loads)
//   2. the forms, per name (tiedForms): what the code asks of THAT variable's value, read from the text of the module and of
//      the repository modules it imports: the identifiers the read is bound to (one step further through a plain
//      assignment), and the comparisons, conversions and constructions applied to the read itself or to those identifiers: a
//      literal it is compared with (`===`, `case`, an array's `includes`), a number it is made into (Number, parseInt,
//      isFinite) with the numbers compared against, an address (`new URL`). The text read is bounded (ENV_DRAW_FILES files,
//      ENV_DRAW_FILE_BYTES each; a file over the bound or unreadable is skipped and counted)
//   3. the candidates (candidatesFor), each with its source: the tied literals first, then the tied address or number, then
//      the literals of any other comparison of the texts, then the untied forms, then simply present
//   4. the search (drawSearch): one candidate per name, the module loaded again (the caller's tryLoad: every side, same
//      value); when the loads stop, the name the load stopped on advances to its next candidate (an odometer over the names
//      in the order read), within ENV_DRAW_TRIALS loads. A drawn value is kept only when the loads end under it.
// Bounds are in design/constants.md (ENV_DRAW_*). LEAN_BREAK=env-draw: no value is drawn, as before.
import fs from 'node:fs';
import path from 'node:path';
import { broken } from '../break.mjs';

export const ENV_DRAW_CANDIDATES = 6; // candidate values kept per variable
export const ENV_DRAW_TRIALS = 12;    // loads (of every side) a run spends searching
export const ENV_DRAW_FILES = 8;      // files read for the forms: the module and the repository modules it imports, breadth first
export const ENV_DRAW_FILE_BYTES = 200000; // a file over this many bytes is not read for the forms
export const ENV_DRAW_NAMES = 8;      // variables drawn at once
export const ENV_DRAW_PRESENT = 'drawn'; // the value of a variable the code only needs present
const EXTS = ['', '.ts', '.tsx', '.mts', '.js', '.mjs', '.cjs', '.jsx', '/index.ts', '/index.js'];

// the files whose text states what the load asks of an environment value: the module, then its relative imports. A file that
// cannot be read, or is over ENV_DRAW_FILE_BYTES, is skipped (its path is in `skipped`): the forms are then read from the rest
export function moduleTexts(entry, limit = ENV_DRAW_FILES) {
  const seen = new Set(), out = [], queue = [path.resolve(entry)]; out.skipped = [];
  while (queue.length && out.length < limit) {
    const f = queue.shift(); if (seen.has(f)) continue; seen.add(f);
    let text;
    try { const st = fs.statSync(f); if (st.size > ENV_DRAW_FILE_BYTES) { out.skipped.push({ file: f, bytes: st.size, why: 'over the byte bound' }); continue; } text = fs.readFileSync(f, 'utf8'); } catch (e) { out.skipped.push({ file: f, why: String(e?.code ?? e).slice(0, 40) }); continue; }
    out.push({ file: f, text });
    for (const m of text.matchAll(/(?:from\s*|import\s*\(\s*|require\s*\(\s*|import\s+)(['"])(\.{1,2}\/[^'"]+)\1/g)) {
      for (const e of EXTS) { const g = path.resolve(path.dirname(f), m[2] + e); try { if (fs.statSync(g).isFile()) { queue.push(g); break; } } catch { /* the next extension */ } }
    }
  }
  return out;
}

const TYPEOF = /typeof\s+[\w$.\[\]'"]+\s*[!=]==?\s*(['"])[a-z]+\1/g;
const LIT = String.raw`(['"])([^'"\n\\]{1,40})\1`;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CONVERT = String.raw`(?:Number|parseInt|parseFloat|Number\s*\.\s*(?:isFinite|isNaN|isInteger|parseInt|parseFloat)|isNaN|isFinite)`;

// the forms of the texts for every comparison (untied): literals compared with, an address made, a number made
export function formsOf(texts) {
  const text = texts.map((t) => t.text).join('\n').replace(TYPEOF, ' ');
  const literals = [];
  const add = (v) => { if (!literals.includes(v)) literals.push(v); };
  for (const m of text.matchAll(new RegExp(String.raw`(?:[!=]==?)\s*${LIT}`, 'g'))) add(m[2]);
  for (const m of text.matchAll(new RegExp(String.raw`${LIT}\s*(?:[!=]==?)`, 'g'))) add(m[2]);
  for (const m of text.matchAll(new RegExp(String.raw`\bcase\s+${LIT}\s*:`, 'g'))) add(m[2]);
  for (const m of text.matchAll(/\[([^\[\]]{1,240})\]\s*\.\s*(?:includes|indexOf|some)\s*\(/g)) for (const s of m[1].matchAll(/(['"])([^'"\n\\]{1,40})\1/g)) add(s[2]);
  const address = /\bnew\s+URL\s*\(|\bURL\s*\.\s*canParse\s*\(|\burl\s*\.\s*parse\s*\(/.test(text);
  const number = new RegExp(String.raw`\b${CONVERT}\s*\(`).test(text);
  const bounds = [];
  if (number) for (const m of text.matchAll(/(?:[<>]=?|[!=]==?)\s*(\d{1,9})\b/g)) { const k = Number(m[1]); for (const v of [k, k + 1]) if (!bounds.includes(String(v))) bounds.push(String(v)); }
  return { literals, address, number, bounds, text };
}

// the forms of ONE variable: the identifiers its read is bound to (a `const X = ...process.env.NAME...`, a destructuring, then
// one step further: a `const Y = ...X...`), and what the code does to the read or to those identifiers. `tied` says the read
// was found in the texts as a plain read of the name (a read through a helper's parameter is not)
export function tiedForms(texts, name) {
  const text = texts.map((t) => t.text).join('\n').replace(TYPEOF, ' ');
  const n = esc(name), read = String.raw`(?:process\s*\.\s*env|import\s*\.\s*meta\s*\.\s*env)\s*(?:\.\s*${n}\b|\[\s*['"]${n}['"]\s*\])`;
  const ids = new Map(); // identifier -> { number, address } from the initialiser that binds it
  const note = (id, init) => { const e = ids.get(id) ?? { number: false, address: false }; e.number ||= new RegExp(String.raw`\b${CONVERT}\s*\(|\+\s*process`).test(init); e.address ||= /\bnew\s+URL\s*\(/.test(init); ids.set(id, e); };
  const readRe = new RegExp(read);
  for (const m of text.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;\n]+)?=\s*([^;\n]*)/g)) if (readRe.test(m[2])) note(m[1], m[2]);
  for (const m of text.matchAll(new RegExp(String.raw`(?:const|let|var)\s*\{([^}]*)\}\s*=\s*(?:process\s*\.\s*env|import\s*\.\s*meta\s*\.\s*env)\b`, 'g'))) for (const part of m[1].split(',')) { const [k, v] = part.split(':').map((x) => x.trim().replace(/\s*=.*$/, '')); if (k === name) note(v || k, ''); }
  const direct = readRe.test(text);
  for (const [id, e] of [...ids]) for (const m of text.matchAll(new RegExp(String.raw`(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=;\n]+)?=\s*([^;\n]*)`, 'g'))) if (m[1] !== id && new RegExp(String.raw`(?<![\w$.])${esc(id)}(?![\w$])`).test(m[2]) && !ids.has(m[1])) { note(m[1], m[2]); const f = ids.get(m[1]); f.number ||= e.number; f.address ||= e.address; }
  const tied = direct || ids.size > 0;
  if (!tied) return { tied: false, literals: [], alternatives: [], number: false, address: false, bounds: [] };
  const alt = [read, ...[...ids.keys()].map((i) => String.raw`(?<![\w$.])${esc(i)}(?![\w$])`)].join('|');
  const literals = [], add = (v) => { if (!literals.includes(v)) literals.push(v); };
  for (const m of text.matchAll(new RegExp(String.raw`(?:${alt})\s*\)?\s*[!=]==?\s*${LIT}`, 'g'))) add(m[2]);
  for (const m of text.matchAll(new RegExp(String.raw`${LIT}\s*[!=]==?\s*\(?\s*(?:${alt})`, 'g'))) add(m[2]);
  for (const m of text.matchAll(new RegExp(String.raw`\[([^\[\]]{1,240})\]\s*\.\s*(?:includes|indexOf|some)\s*\(\s*(?:${alt})`, 'g'))) for (const s of m[1].matchAll(/(['"])([^'"\n\\]{1,40})\1/g)) add(s[2]);
  for (const m of text.matchAll(new RegExp(String.raw`switch\s*\(\s*(?:${alt})\s*\)\s*\{([\s\S]{0,1500}?)\n\s*\}`, 'g'))) for (const s of m[1].matchAll(new RegExp(String.raw`\bcase\s+${LIT}\s*:`, 'g'))) add(s[2]);
  // a pattern test of the value (`/^(a|b|c)$/.test(X)`, `X.match(/^(a|b)$/)`): only a plain alternation of literals, anchored at both ends, gives candidates (each alternative); any other pattern stays open
  const alternatives = [], PAT = String.raw`\/\^\(?(?:\?:)?([\w.-]+(?:\|[\w.-]+)*)\)?\$\/[a-z]*`;
  for (const m of text.matchAll(new RegExp(PAT + String.raw`\s*\.\s*test\s*\(\s*(?:${alt})`, 'g'))) for (const a of m[1].split('|')) if (!alternatives.includes(a)) alternatives.push(a);
  for (const m of text.matchAll(new RegExp(String.raw`(?:${alt})\s*\.\s*match\s*\(\s*` + PAT, 'g'))) for (const a of m[1].split('|')) if (!alternatives.includes(a)) alternatives.push(a);
  const number = [...ids.values()].some((e) => e.number) || new RegExp(String.raw`\b${CONVERT}\s*\(\s*(?:${alt})|\+\s*(?:${alt})`).test(text);
  const address = [...ids.values()].some((e) => e.address) || new RegExp(String.raw`\bnew\s+URL\s*\(\s*(?:${alt})`).test(text);
  const bounds = [];
  if (number) for (const m of text.matchAll(new RegExp(String.raw`(?:${alt})\s*(?:[<>]=?|[!=]==?)\s*(\d{1,9})\b|\b(\d{1,9})\s*(?:[<>]=?|[!=]==?)\s*(?:${alt})`, 'g'))) { const k = Number(m[1] ?? m[2]); if (Number.isFinite(k)) for (const v of [k, k + 1]) if (!bounds.includes(String(v))) bounds.push(String(v)); }
  return { tied: true, literals: literals.filter(Boolean), alternatives, number, address, bounds };
}

// the candidates for one variable, in the order tried, each { value, source }: the literals tied to it, its tied address or
// number, then the literals of the texts' other comparisons, the untied address or number, and simply present
export function candidatesFor(forms, tied) {
  const out = [];
  const add = (value, source) => { if (!out.some((c) => c.value === value) && out.length < ENV_DRAW_CANDIDATES) out.push({ value, source }); };
  for (const l of tied.literals.slice(0, 3)) add(l, 'a literal the module compares it with');
  for (const l of (tied.alternatives ?? []).slice(0, 3)) add(l, 'an alternative of a pattern the module tests it with');
  if (tied.address) add('http://localhost:1', 'an address the module makes of it');
  if (tied.number) { add('1', 'a number the module makes of it'); for (const b of tied.bounds.slice(0, 2)) add(b, 'a number the module compares it with'); }
  for (const l of forms.literals.slice(0, 3)) add(l, 'a literal of another comparison in the module');
  if (!tied.tied && forms.address) add('http://localhost:1', 'an address the module makes of a value');
  if (!tied.tied && forms.number) { add('1', 'a number the module makes of a value'); for (const b of forms.bounds.slice(0, 2)) add(b, 'a number the module compares a value with'); }
  add(ENV_DRAW_PRESENT, 'simply present');
  return out;
}


// the values the code holds for a variable that it compares the variable with (tied literals, the alternatives of a plain
// pattern, the bound a number is tested against and the value past it): the configurations lean compares after the first
// assignment ends the loads. `list` leaves out the value each name was drawn as; `held` counts them with it
export function tiedValues(texts, names, draws) {
  const list = []; let held = 0;
  for (const n of names) {
    const t = tiedForms(texts, n); if (!t.tied) continue;
    const mine = new Set();
    const add = (v, source) => { if (mine.has(v)) return; mine.add(v); held++; if (v !== draws.get(n)) list.push({ name: n, value: v, source }); };
    for (const l of t.literals) add(l, 'a literal the module compares it with');
    for (const l of t.alternatives ?? []) add(l, 'an alternative of a pattern the module tests it with');
    if (t.number) for (const b of t.bounds) add(b, 'a number the module compares it with (the bound or the value past it)');
  }
  return { list, held };
}

// tryLoad(draws: Map name -> text) -> { ok: boolean, reads: Map name -> value read (undefined: absent) }, every side's load
// run once under the same draws; the search ends at the first assignment under which every load ends
export async function drawSearch({ names: first, texts, tryLoad }) {
  if (broken('env-draw')) return null;
  const forms = formsOf(texts);
  const order = [...new Set(first)].slice(0, ENV_DRAW_NAMES);
  if (!order.length) return null;
  const cands = new Map(), idx = new Map();
  const ensure = (n) => { if (!cands.has(n)) { cands.set(n, candidatesFor(forms, tiedForms(texts, n))); idx.set(n, 0); } };
  order.forEach(ensure);
  const trials = [];
  while (trials.length < ENV_DRAW_TRIALS) {
    const picked = order.map((n) => [n, cands.get(n)[idx.get(n)]]);
    const draws = new Map(picked.map(([n, c]) => [n, c.value]));
    const r = await tryLoad(draws);
    const read = [...(r.reads?.keys() ?? [])];
    trials.push({ draws: Object.fromEntries(draws), ok: r.ok, read });
    if (r.ok) return { draws, sources: new Map(picked.map(([n, c]) => [n, c.source])), forms: { literals: forms.literals.slice(0, 3), address: forms.address, number: forms.number, filesRead: texts.length, filesSkipped: (texts.skipped ?? []).length }, trials, tied: tiedValues(texts, order, draws) };
    const more = read.filter((n) => !order.includes(n)).slice(0, ENV_DRAW_NAMES - order.length);
    if (more.length) { for (const n of more) { order.push(n); ensure(n); } continue; } // the load went further and read another variable: draw it too
    // the load stopped on the last name it read: that name takes its next candidate; one with none left starts again and the name before it advances
    let p = order.indexOf(read.filter((n) => order.includes(n)).pop() ?? order[order.length - 1]);
    while (p >= 0) { idx.set(order[p], idx.get(order[p]) + 1); if (idx.get(order[p]) < cands.get(order[p]).length) break; idx.set(order[p], 0); p--; }
    if (p < 0) break;
    for (let q = p + 1; q < order.length; q++) idx.set(order[q], 0);
  }
  return { draws: null, trials };
}

// what each input of a run loaded every variable its load read under (the drawn ones and the ones the world answered): the
// distinct values, kept on the record (at most 20 names, 20 values a name)
export function noteLoadedUnder(rec, env) {
  for (const [k, v] of env?.envReads ?? []) {
    if (!Object.hasOwn(rec.loadedUnder ?? {}, k) && Object.keys(rec.loadedUnder ?? {}).length >= 20) continue;
    const arr = ((rec.loadedUnder ??= {})[k] ??= []), val = v === undefined ? '(absent)' : v;
    if (!arr.includes(val) && arr.length < 20) arr.push(val);
  }
}

// the words of a row: each variable drawn, its value, where the value came from, and why
export const drawnWords = (d) => `environment value${d.draws.size > 1 ? 's' : ''} drawn by lean: ${[...d.draws].map(([n, v]) => `${n}=${JSON.stringify(v)}`).join(', ')}${d.sources ? ` (source: ${[...d.draws.keys()].map((n) => `${n}: ${d.sources.get(n) ?? 'unrecorded'}`).join('; ')})` : ''} (the module's load stopped without ${d.draws.size > 1 ? 'them' : 'it'}; it was loaded again on both sides with the same value${d.draws.size > 1 ? 's' : ''})`;
