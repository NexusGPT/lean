#!/usr/bin/env node
// tests/clock-cuts-injected.mjs (m-hard-ask, design/clock-cuts.md, second form): the row keeps every input a clock cut,
// its place, side and bound, the inputs completed on both sides, read from pr.mjs's rows (tests/pr-pair.mjs). The cut
// is injected (LEAN_TEST_CLOCK_CUT=<side>:<input>[:<bound>]: that side of that input observed as cut, no time spent), so
// every red and green is a count, never a time.
//   1. agree, no cut: the row's clockCuts holds no cut (inputs 0, cut []) and completedBoth equals ran
//   2. agree, candidate:3:call: the row names input 3, the candidate side, the bound call, one side only; completedBoth is
//      ran less one
//   3. agree, both:5:await: input 5 on both sides, the bound await
//   4. fresh (a new unit), candidate:2:call: the new unit's row names input 2, the candidate, the bound call
//   5. agree, candidate:3:call under LEAN_BREAK=clock-cuts-all: the first form, no `cut` (the row of 20d227c51c)
//   6. agree, candidate:3:call: the row with its clockCuts key left out is byte for byte the row under LEAN_BREAK=clock-cuts
//      (no record at all), run-local fields (paths, timings, the run's identity) masked: the record changes nothing else
//   node tests/clock-cuts-injected.mjs           green; --break (LEAN_BREAK=clock-cuts-all for every run): red
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = path.join(here, 'fixtures', 'clock-cuts-injected');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'clock-cuts-injected-'));
let bad = 0, n = 0, seq = 0;
const say = (ok, what, detail) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ` | ${String(detail).slice(0, 300)}` : ''}`); };
async function rowOf(pair, file, unit, cut, breakIt = false, extra = null) {
  const own = path.join(tmp, `run-${++seq}`); fs.mkdirSync(own, { recursive: true });
  const brk = [process.env.LEAN_BREAK, BREAK || breakIt ? 'clock-cuts-all' : null, extra].filter(Boolean).join(',');
  await prPair(path.join(root, pair), { tmp: own, env: { LEAN_W1F_KEEP: '1', LEAN_TEST_CLOCK_CUT: cut ?? '', ...(brk ? { LEAN_BREAK: brk } : {}) } });
  const rep = fs.readdirSync(own).map((d) => path.join(own, d, 'report.json')).find((f) => fs.existsSync(f));
  const rows = rep ? JSON.parse(fs.readFileSync(rep, 'utf8')).rows ?? [] : [];
  return rows.find((r) => r.file === file && r.unit === unit) ?? null;
}
const has = (cc, input, side, bound) => (cc?.cut ?? []).some((c) => c.input === input && c[side] === bound);
{ const r = await rowOf('agree', 'index.ts', 'scaled', null), cc = r?.clockCuts;
  say(!!cc && cc.inputs === 0 && Array.isArray(cc.cut) && cc.cut.length === 0 && cc.completedBoth === cc.ran, 'no cut: an empty record, every drawn input completed on both sides', JSON.stringify(cc)); }
{ const r = await rowOf('agree', 'index.ts', 'scaled', 'candidate:3:call'), cc = r?.clockCuts;
  say(has(cc, 3, 'candidate', 'call') && cc.cut.every((c) => c.parent === null) && cc.oneSide === 1 && cc.bothSides === 0 && cc.completedBoth === cc.ran - 1, 'candidate:3:call: input 3, the candidate side, the call bound, one side only, completedBoth one less', JSON.stringify(cc)); }
{ const r = await rowOf('agree', 'index.ts', 'scaled', 'both:5:await'), cc = r?.clockCuts;
  say(has(cc, 5, 'parent', 'await') && has(cc, 5, 'candidate', 'await') && cc.bothSides === 1 && cc.byBound?.await === 2, 'both:5:await: input 5 on both sides, the await bound', JSON.stringify(cc)); }
{ const r = await rowOf('fresh', 'label.ts', 'label', 'candidate:2:call'), cc = r?.clockCuts;
  say(has(cc, 2, 'candidate', 'call'), 'a new unit, candidate:2:call: its row names input 2, the candidate, the call bound', JSON.stringify(cc ?? r?.verdict ?? null)); }
{ const r = await rowOf('agree', 'index.ts', 'scaled', 'candidate:3:call', true), cc = r?.clockCuts;
  say(!!cc && !('cut' in cc) && !('completedBoth' in cc) && cc.oneSide === 1, 'LEAN_BREAK=clock-cuts-all: the first form, no cut list', JSON.stringify(cc)); }
{ const mask = (x, k) => (Array.isArray(x) ? x.map((v) => mask(v)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([kk]) => !['clockCuts', 'timing', 'identity', 'editIds', 'dir', 'theoremSha256', 'seconds', 'cpuSeconds', 'wallSeconds'].includes(kk) && !(kk === 'ms' && k === 'typed')).map(([kk, v]) => [kk, mask(v, kk)])) : typeof x === 'string' ? (x.includes(tmp) || x.includes(os.tmpdir()) ? 'PATH' : x).replace(/\/[^\s"]*\/run-\d+\/[^\s"]*/g, 'PATH').replace(/\.lean_base_\d+_/g, '.lean_base_N_') : x);
  const a = await rowOf('agree', 'index.ts', 'scaled', 'candidate:3:call'), b = await rowOf('agree', 'index.ts', 'scaled', 'candidate:3:call', false, 'clock-cuts');
  const firstDiff = (u, v, p = '') => { if (JSON.stringify(u) === JSON.stringify(v)) return null; if (u && v && typeof u === 'object' && typeof v === 'object') { for (const k of new Set([...Object.keys(u), ...Object.keys(v)])) { const d = firstDiff(u[k], v[k], p + '.' + k); if (d) return d; } } return `${p}: ${JSON.stringify(u)?.slice(0, 120)} | ${JSON.stringify(v)?.slice(0, 120)}`; };
  say(!!a && !!b && !('clockCuts' in b) && JSON.stringify(mask(a)) === JSON.stringify(mask(b)), 'the row with the record left out equals the row with no record (LEAN_BREAK=clock-cuts)', a && b ? `${a.verdict} / ${b.verdict}; first difference ${firstDiff(mask(a), mask(b))}` : 'no row'); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`clock-cuts-injected: ${n - bad} of ${n} checks pass${BREAK ? ' (switch off)' : ''}`);
process.exit(bad ? 1 : 0);
