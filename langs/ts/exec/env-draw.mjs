// (lane m-envload, design/env-draw.md) a module whose load stops on an environment value is loaded again with a value lean
// draws, of the form the module's own code asks for, on every side alike, and its units run.
//
// The mechanism has three parts and no name of a repository, a package or a variable:
//   1. the names: every variable the failed load read (fakes/process.mjs `read` notes them in env.envReads while a module loads)
//   2. the forms: what the code that reads and guards the value asks of it, read from the text of the module and of the
//      repository modules it imports (candidatesFor): a literal the code compares with, an address (the code makes a URL of
//      it), a number (the code converts or tests it as one), else simply present
//   3. the search (drawSearch): the candidate of one rank for every name read so far, the module loaded again (the caller's
//      tryLoad: both sides, same value), the first assignment under which every load ends. A drawn value is never kept
//      for what it looks like: it is kept only when the loads end under it.
// Bounds are in design/constants.md (ENV_DRAW_*). LEAN_BREAK=env-draw: no value is drawn, as before.
import fs from 'node:fs';
import path from 'node:path';
import { broken } from '../break.mjs';

export const ENV_DRAW_CANDIDATES = 6; // candidate values kept per variable
export const ENV_DRAW_TRIALS = 12;    // loads (of every side) a run spends searching
export const ENV_DRAW_FILES = 8;      // files read for the forms: the module and the repository modules it imports, breadth first
export const ENV_DRAW_NAMES = 8;      // variables drawn at once
export const ENV_DRAW_PRESENT = 'drawn'; // the value of a variable the code only needs present
const EXTS = ['', '.ts', '.tsx', '.mts', '.js', '.mjs', '.cjs', '.jsx', '/index.ts', '/index.js'];

// the files whose text states what the load asks of an environment value: the module, then its relative imports
export function moduleTexts(entry, limit = ENV_DRAW_FILES) {
  const seen = new Set(), out = [], queue = [path.resolve(entry)];
  while (queue.length && out.length < limit) {
    const f = queue.shift(); if (seen.has(f)) continue; seen.add(f);
    let text; try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
    out.push({ file: f, text });
    for (const m of text.matchAll(/(?:from\s*|import\s*\(\s*|require\s*\(\s*|import\s+)(['"])(\.{1,2}\/[^'"]+)\1/g)) {
      for (const e of EXTS) { const g = path.resolve(path.dirname(f), m[2] + e); try { if (fs.statSync(g).isFile()) { queue.push(g); break; } } catch { /* the next extension */ } }
    }
  }
  return out;
}

const TYPEOF = /typeof\s+[\w$.\[\]'"]+\s*[!=]==?\s*(['"])[a-z]+\1/g;
const LIT = String.raw`(['"])([^'"\n\\]{1,40})\1`;
// the forms the texts ask for, each a fact of the code read: literals compared with, an address made, a number made
export function formsOf(texts) {
  const text = texts.map((t) => t.text).join('\n').replace(TYPEOF, ' ');
  const literals = [];
  const add = (v) => { if (!literals.includes(v)) literals.push(v); };
  for (const m of text.matchAll(new RegExp(String.raw`(?:[!=]==?)\s*${LIT}`, 'g'))) add(m[2]);
  for (const m of text.matchAll(new RegExp(String.raw`${LIT}\s*(?:[!=]==?)`, 'g'))) add(m[2]);
  for (const m of text.matchAll(new RegExp(String.raw`\bcase\s+${LIT}\s*:`, 'g'))) add(m[2]);
  for (const m of text.matchAll(/\[([^\[\]]{1,240})\]\s*\.\s*(?:includes|indexOf|some)\s*\(/g)) for (const s of m[1].matchAll(/(['"])([^'"\n\\]{1,40})\1/g)) add(s[2]);
  const address = /\bnew\s+URL\s*\(|\bURL\s*\.\s*canParse\s*\(|\burl\s*\.\s*parse\s*\(/.test(text);
  const number = /\b(?:Number|parseInt|parseFloat)\s*\(|\bNumber\s*\.\s*(?:isFinite|isNaN|isInteger|parseInt|parseFloat)\s*\(|\bisNaN\s*\(|\bisFinite\s*\(/.test(text);
  const bounds = [];
  if (number) for (const m of text.matchAll(/(?:[<>]=?|[!=]==?)\s*(\d{1,9})\b/g)) { const k = Number(m[1]); for (const v of [k, k + 1]) if (!bounds.includes(String(v))) bounds.push(String(v)); }
  return { literals, address, number, bounds };
}

// the candidates for one variable, in the order tried: literals the code compares with, an address, numbers, present
export function candidatesFor(forms) {
  const out = [];
  const add = (v) => { if (!out.includes(v) && out.length < ENV_DRAW_CANDIDATES) out.push(v); };
  for (const l of forms.literals.slice(0, 3)) add(l);
  if (forms.address) add('http://localhost:1');
  if (forms.number) { add('1'); for (const b of forms.bounds.slice(0, 2)) add(b); }
  add(ENV_DRAW_PRESENT);
  return out;
}

// tryLoad(draws: Map name -> text) -> { ok: boolean, reads: Map name -> value read (undefined: absent) }, every side's load
// run once under the same draws; the search ends at the first assignment under which every load ends
export async function drawSearch({ names: first, texts, tryLoad }) {
  if (broken('env-draw')) return null;
  const forms = formsOf(texts), cands = candidatesFor(forms);
  const names = [...new Set(first)].slice(0, ENV_DRAW_NAMES);
  if (!names.length) return null;
  const trials = [];
  for (let rank = 0; rank < cands.length && trials.length < ENV_DRAW_TRIALS; rank++) {
    let known = names.slice();
    for (let again = 0; again < 3 && trials.length < ENV_DRAW_TRIALS; again++) {
      const draws = new Map(known.map((n) => [n, cands[rank]]));
      const r = await tryLoad(draws);
      trials.push({ rank, draws: Object.fromEntries(draws), ok: r.ok, read: [...(r.reads?.keys() ?? [])] });
      if (r.ok) return { draws, forms: { literals: forms.literals.slice(0, 3), address: forms.address, number: forms.number }, trials };
      const more = [...(r.reads?.keys() ?? [])].filter((n) => !known.includes(n)).slice(0, ENV_DRAW_NAMES - known.length);
      if (!more.length) break; // the load stopped on what the candidate did not satisfy: the next rank
      known = known.concat(more); // the load went further and read another variable: draw it too, same rank
    }
  }
  return { draws: null, trials };
}

// the words of a row: each variable drawn, its value, and why
export const drawnWords = (d) => `environment value${d.draws.size > 1 ? 's' : ''} drawn by lean: ${[...d.draws].map(([n, v]) => `${n}=${JSON.stringify(v)}`).join(', ')} (the module's load stopped without ${d.draws.size > 1 ? 'them' : 'it'}; it was loaded again on both sides with the same value${d.draws.size > 1 ? 's' : ''})`;
