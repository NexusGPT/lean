#!/usr/bin/env node
// (lane m-hard-ask, design/new-unit-installed.md) the mutant loop's clock (exec/new-test.mjs mutantLoopClock): each
// "mutant" calls a load that burns a fixed CPU slice and then runs briefly; with a bound of about three slices, the clock
// that counts loads apart lets all ten mutants run, the one that counts them (the switch off) stops after about three.
// `node tests/mutant-loop-clock.mjs` passes; `--break` (new-unit-installed off) must fail.
import { mutantLoopClock } from '../exec/new-test.mjs';
import { clockBound, cpuMs } from '../exec/cpu-clock.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'new-unit-installed'].filter(Boolean).join(',');
const burn = (ms) => { const t = cpuMs(); let x = 0; while (cpuMs() - t < ms) x += Math.sqrt(x + 1); return x; };
const SLICE = 150, BOUND = SLICE * 3;
const loop = mutantLoopClock(clockBound(BOUND), BOUND, { loadsApart: !BREAK });
const load = loop.timedLoad(async () => burn(SLICE));
let ran = 0;
for (let k = 0; k < 10; k++) { if (loop.over()) break; await load(); burn(5); ran++; }
const ok = ran === 10;
console.log(`mutant-loop-clock: ${ran} of 10 mutants ran with a ${BOUND} ms bound and ${SLICE} ms loads (loads apart: ${!BREAK})`);
if (!ok) { console.log('FAIL the loop stopped on load time'); process.exit(1); }
console.log('mutant-loop-clock: 1 check passes');
