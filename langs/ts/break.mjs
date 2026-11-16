// The --break switch the code under test reads (W1 amendment A6; the convention, its registry and its suite rows are
// tests/break.mjs). It lives beside the product, not under tests/: a copy of the product without its tests (the
// importers check, the resource-limit check) still loads, and the lowering's producer hash covers it.
export const BREAK_ENV = 'LEAN_BREAK';
// `LEAN_BREAK` is a comma-separated list of mechanism names; a mechanism whose name is listed is skipped. Every name is
// registered in tests/break.mjs MECHANISMS; the code reads the switch only here (broken, breakList), read at each use.
// (lane hs-planted-reach) `+` separates names too: a pair's `bUnder` key is itself a comma list of variables, so a pair
// that states its verdict with two mechanisms off writes `LEAN_BREAK=a+b`
export const breakList = () => String(process.env[BREAK_ENV] ?? '').split(/[,+]/).map((x) => x.trim()).filter(Boolean);
// (lane r3-attrib) LEAN_BREAK_TRACE=<file>, off by default: each mechanism whose switch was consulted and answered "not
// broken" is appended to <file>, once per process (one name a line), so an attribution run knows which of today's
// mechanisms a unit's run met. Unset: nothing is written and broken() answers as before.
import { appendFileSync } from 'node:fs';
export const TRACE_ENV = 'LEAN_BREAK_TRACE';
const traced = new Set();
export const broken = (name) => {
  const off = breakList().includes(name);
  const trace = process.env[TRACE_ENV];
  if (trace && !off && !traced.has(name)) {
    traced.add(name);
    try { appendFileSync(trace, name + '\n'); } catch { /* a process that cannot write the trace keeps its answer */ }
  }
  return off;
};
