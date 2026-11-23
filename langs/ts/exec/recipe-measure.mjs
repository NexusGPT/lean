// (lane m-hard-survivors-one-argument) a MEASURING switch, no behaviour changed: LEAN_MEASURE_RECIPES=<file> appends one
// JSON line per drawn input of lane B with each side's ARGUMENT RECIPE (what lean handed in before the program ran) and,
// where the two sides differ, the cause; and one line per witness formed. Nothing here is read by any verdict.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { classFor } from './instances.mjs';

export const measuring = () => !!process.env.LEAN_MEASURE_RECIPES;
const out = (o) => { const s = JSON.stringify(o); try { fs.appendFileSync(process.env.LEAN_MEASURE_RECIPES, s + '\n'); } catch { try { process.stderr.write(`lean recipe ${s}\n`); } catch { /* a measure never stops a run */ } } };
// the parent's side: the worker's stderr text, its `lean recipe` lines appended to the file, the rest returned to pass on
let carry = '';
export function takeRecipeLines(text) {
  if (!measuring()) return text;
  const all = carry + text, lines = all.split('\n'); carry = lines.pop();
  const keep = [];
  for (const l of lines) { if (l.startsWith('lean recipe ')) { try { fs.appendFileSync(process.env.LEAN_MEASURE_RECIPES, l.slice(12) + '\n'); } catch { keep.push(l); } } else keep.push(l); }
  if (carry && !'lean recipe '.startsWith(carry.slice(0, 12)) && !carry.startsWith('lean recipe ')) { keep.push(carry); carry = ''; return keep.join('\n'); }
  return keep.length ? keep.join('\n') + '\n' : '';
}
const digest = (x) => createHash('sha256').update(JSON.stringify(x) ?? 'undefined').digest('hex').slice(0, 16);
const protoName = (v) => { try { const p = Object.getPrototypeOf(v); if (p === null) return 'null'; const c = Object.getOwnPropertyDescriptor(p, 'constructor')?.value; return typeof c === 'function' ? (c.name || 'anonymous') : 'no constructor'; } catch { return 'unreadable'; } };
// the shape of a handed value: primitives by type and value, a handle by its path, an object by its class and own keys
export function shapeOf(v, d = 0, seen = new Set()) {
  if (v === null) return null;
  const t = typeof v;
  if (t === 'string' || t === 'number' || t === 'boolean') return t === 'number' && !Number.isFinite(v) ? `n:${String(v)}` : v;
  if (t === 'bigint') return `b:${v}`;
  if (t === 'undefined') return 'u:';
  if (t === 'symbol') return `y:${v.description ?? ''}`;
  try { if (v.__isFake) return { fake: String(v.__fakePath) }; } catch { return { unreadable: true }; }
  if (seen.has(v)) return { cycle: true };
  if (d > 4) return { deep: protoName(v) };
  seen.add(v);
  const o = { cls: protoName(v), fn: t === 'function' || undefined, arr: Array.isArray(v) || undefined };
  let keys = []; try { keys = Object.keys(v).slice(0, 32); } catch { o.keysUnreadable = true; }
  const f = {}; for (const k of keys) { let x; try { const dsc = Object.getOwnPropertyDescriptor(v, k); x = dsc && 'value' in dsc ? shapeOf(dsc.value, d + 1, seen) : 'accessor'; } catch { x = 'unreadable'; } f[k] = x; }
  o.f = f;
  seen.delete(v);
  return o;
}
const resolves = (env, name) => { try { if (classFor(env, name)) return true; const C = env.loadedClasses?.get?.(name); if (typeof C === 'function') return true; const g = env.ctxGlobal?.[name]; return typeof g === 'function'; } catch { return false; } };
// one side's recipe
export function sideRecipe(env, inputs, { tests, kinds, parentDrawn }) {
  return {
    shape: inputs.map((a) => shapeOf(a)),
    instance: (tests ?? []).map((t) => ({ key: `${t.param}|${t.path.join('.')}|${t.cls}`, made: resolves(env, t.cls), reads: [...(t.reads ?? [])].sort() })),
    kinds: (kinds ?? []).map(([at, v]) => ({ at, v, resolves: /^(proto|cls):/.test(String(v)) ? resolves(env, kindName(v)) : null })),
    parentDrawn: parentDrawn ? digest(parentDrawn) : null,
    world: env.worldSet ? digest([...env.worldSet.entries()].map(([k, x]) => [k, String(x)])) : null,
  };
}
const kindName = (v) => String(v).replace(/^(proto|cls):/, '').split(':')[0];
// (step 2, the rule) the two sides' recipes: null when one argument, { apart: true } when drawn apart (today's ASK), else
// the first cause that explains the difference
export function recipeCause(P, C) {
  if (P.parentDrawn || C.parentDrawn) return { apart: true, cause: 'drawn apart (a parent parameter the change removed, or renamed and retyped)' };
  const im = (r) => JSON.stringify(r.instance.map((x) => [x.key, x.made])), ir = (r) => JSON.stringify(r.instance.map((x) => [x.key, x.reads]));
  const km = (r) => JSON.stringify(r.kinds.map((x) => [x.at, kindName(x.v), x.resolves]));
  // (lane m-hard-survivors-one-argument-fix, rule 1) a meet's class and the world menu first (a handle's prototype is no part
  // of its shape); then the shape decides: values handed alike are one argument, whatever an instance test's bookkeeping
  // says; the instance and fill sources only name the cause of a shape that differs. LEAN_BREAK=one-argument-shape-decides:
  // the sources first, as before
  const shapeFirst = !(process.env.LEAN_BREAK ?? '').split(/[,+]/).map((x) => x.trim()).includes('one-argument-shape-decides');
  if (km(P) !== km(C)) return { cause: 'draw shaped by comparisons (a meet class one side cannot resolve)', detail: P.kinds.filter((x, k) => C.kinds[k]?.resolves !== x.resolves).map((x) => x.v) };
  if (P.world !== C.world) return { cause: 'world menu differs by side' };
  if (shapeFirst && digest(P.shape) === digest(C.shape)) return null;
  if (im(P) !== im(C)) return { cause: 'instance draw of a class one side cannot make', detail: P.instance.filter((x, k) => C.instance[k]?.made !== x.made).map((x) => x.key) };
  if (ir(P) !== ir(C)) return { cause: 'fill made from one side\'s own reads', detail: P.instance.map((x) => x.key) };
  if (digest(P.shape) === digest(C.shape)) return null;
  return { cause: 'other: the handed values differ', detail: firstDiff(P.shape, C.shape, 'args') };
}
// the two sides compared: equal, or the first cause that explains the difference
export function compareRecipes(meta, P, C) {
  const same = digest(P.shape) === digest(C.shape);
  let cause = null, detail = null;
  if (!same || P.parentDrawn || C.parentDrawn) {
    const im = (r) => JSON.stringify(r.instance.map((x) => [x.key, x.made])), ir = (r) => JSON.stringify(r.instance.map((x) => [x.key, x.reads]));
    const km = (r) => JSON.stringify(r.kinds.map((x) => [x.at, kindName(x.v), x.resolves]));
    if (P.parentDrawn || C.parentDrawn) { cause = 'drawn apart (a parent parameter the change removed, or renamed and retyped)'; }
    else if (im(P) !== im(C)) { cause = 'instance draw of a class one side cannot make'; detail = P.instance.filter((x, k) => C.instance[k]?.made !== x.made).map((x) => x.key); }
    else if (ir(P) !== ir(C)) { cause = 'fill made from one side\'s own reads'; detail = P.instance.map((x) => x.key); }
    else if (km(P) !== km(C)) { cause = 'draw shaped by comparisons (a meet class one side cannot resolve)'; detail = P.kinds.filter((x, k) => C.kinds[k]?.resolves !== x.resolves).map((x) => x.v); }
    else if (P.world !== C.world) { cause = 'world menu differs by side'; }
    else { cause = 'other'; detail = firstDiff(P.shape, C.shape, 'args'); }
  }
  out({ kind: 'input', ...meta, same: same && !P.parentDrawn && !C.parentDrawn, cause, detail, parent: same ? undefined : P, candidate: same ? undefined : C });
}
function firstDiff(a, b, at) {
  if (JSON.stringify(a) === JSON.stringify(b)) return null;
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = firstDiff(a[k], b[k], `${at}.${k}`); if (x) return x; } }
  return { at, parent: JSON.stringify(a)?.slice(0, 160), candidate: JSON.stringify(b)?.slice(0, 160) };
}
export const witnessLine = (meta) => out({ kind: 'witness', ...meta });
// (step 1) a module unit's input is the world: each side's answers by path (the handles and values the load was answered
// with, first 256 paths) and the menu's digest; two sides differ only on a path both read, or by the menu
export function moduleRecipe(env) {
  const answers = {}; let k = 0;
  try { for (const [p, v] of env.cache ?? []) { if (k++ >= 256) break; answers[p] = shapeOf(v); } } catch { answers['(unreadable)'] = true; }
  return { answers, world: env.worldSet ? digest([...env.worldSet.entries()].map(([a, x]) => [a, String(x)])) : null };
}
export function moduleCause(P, C) {
  if (P.world !== C.world) return { cause: 'world menu differs by side', detail: null };
  const both = Object.keys(P.answers).filter((p) => Object.hasOwn(C.answers, p));
  const at = both.find((p) => JSON.stringify(P.answers[p]) !== JSON.stringify(C.answers[p]));
  return at ? { cause: 'world answer differs on a path both sides read', detail: { at, parent: JSON.stringify(P.answers[at]).slice(0, 160), candidate: JSON.stringify(C.answers[at]).slice(0, 160) } } : null;
}
export function compareModule(meta, P, C) {
  const d = moduleCause(P, C);
  out({ kind: 'input', ...meta, module: true, same: !d, cause: d?.cause ?? null, detail: d?.detail ?? null, paths: { parent: Object.keys(P.answers).length, candidate: Object.keys(C.answers).length } });
  return d;
}
