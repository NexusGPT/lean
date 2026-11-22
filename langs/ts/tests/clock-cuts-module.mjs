#!/usr/bin/env node
// tests/clock-cuts-module.mjs (m-hard-ask, design/clock-cuts.md, module units): a module unit's row keeps the inputs a
// clock cut as a function unit's row does (the row key clockCuts, from lane B's bound.clockCuts). The cut is injected
// (LEAN_TEST_CLOCK_CUT=<side>:<input>[:<bound>]), so every red and green is a count, never a time. Fixture
// tests/fixtures/clock-cuts-module/agree: a file whose changed top-level statement both sides evaluate alike.
//   1. no cut: the (module) row carries clockCuts with no cut, and completedBoth equals ran
//   2. both:4:call: input 4 cut on both sides, the bound call, bothSides 1, oneSide 0; completedBoth is ran less one
//   3. candidate:2:await: input 2 on the candidate side only, the bound await (lane B stops the module unit there: ASK)
//   node tests/clock-cuts-module.mjs        green; --break (LEAN_BREAK=clock-cuts: no record): red
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = path.join(here, 'fixtures', 'clock-cuts-module');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'clock-cuts-module-'));
let bad = 0, n = 0, seq = 0;
const say = (ok, what, detail) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? ` | ${String(detail).slice(0, 300)}` : ''}`); };
async function rowOf(cut) {
  const own = path.join(tmp, `run-${++seq}`); fs.mkdirSync(own, { recursive: true });
  const brk = [process.env.LEAN_BREAK, BREAK ? 'clock-cuts' : null].filter(Boolean).join(',');
  await prPair(path.join(root, 'agree'), { tmp: own, env: { LEAN_W1F_KEEP: '1', LEAN_TEST_CLOCK_CUT: cut ?? '', ...(brk ? { LEAN_BREAK: brk } : {}) } });
  const rep = fs.readdirSync(own).map((d) => path.join(own, d, 'report.json')).find((f) => fs.existsSync(f));
  const rows = rep ? JSON.parse(fs.readFileSync(rep, 'utf8')).rows ?? [] : [];
  return rows.find((r) => r.file === 'index.ts' && r.unit === '(module)') ?? null;
}
const has = (cc, input, side, bound) => (cc?.cut ?? []).some((c) => c.input === input && c[side] === bound);
{ const r = await rowOf(null), cc = r?.clockCuts;
  say(!!r, 'the fixture gives a (module) row', r ? r.verdict : 'no row');
  say(!!cc && cc.inputs === 0 && Array.isArray(cc.cut) && cc.cut.length === 0 && cc.ran > 0 && cc.completedBoth === cc.ran, 'no cut: the module row carries an empty record, every input completed on both sides', JSON.stringify(cc ?? null)); }
{ const r = await rowOf('both:4:call'), cc = r?.clockCuts;
  say(has(cc, 4, 'parent', 'call') && has(cc, 4, 'candidate', 'call') && cc.bothSides === 1 && cc.oneSide === 0 && cc.completedBoth === cc.ran - 1, 'both:4:call: input 4 on both sides, the call bound, completedBoth is ran less one', JSON.stringify(cc ?? null)); }
{ const r = await rowOf('candidate:2:await'), cc = r?.clockCuts;
  say(has(cc, 2, 'candidate', 'await') && (cc.cut ?? []).every((c) => c.parent === null) && cc.oneSide === 1, 'candidate:2:await: input 2 on the candidate side only, the await bound', JSON.stringify(cc ?? null) + ' ' + (r?.verdict ?? '')); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `clock-cuts-module: ${bad} of ${n} check(s) failed` : `clock-cuts-module: ${n} checks pass`);
process.exit(bad ? 1 : 0);
