#!/usr/bin/env node
// (lane m-speed, design/witness-control.md) the step cache does not store a verdict that rests on a witness nobody showed
// stable: a witness not replayed, inconclusive or unchecked, one whose input ran no changed statement, a result held past
// a stop of the unit's bound, a memory stop. A clean witness that ran a changed line is stored as before.
// Run: node langs/ts/tests/step-cache-witness.mjs   (--break: LEAN_STEP_CACHE_WITNESS=off, all stored: red)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-step-witness-'));
process.env.LEAN_STEP_CACHE_DIR = path.join(tmp, 'cache'); delete process.env.LEAN_STEP_CACHE; delete process.env.LEAN_BREAK;
if (process.argv.includes('--break')) process.env.LEAN_STEP_CACHE_WITNESS = 'off'; else delete process.env.LEAN_STEP_CACHE_WITNESS;
const { cachedRun } = await import('./stepcache.mjs');
let fail = 0;
const out = path.join(tmp, 'verdict.json');
const cases = [
  ['a clean witness that ran a changed line', { verdict: 'WITNESS', witness: { control: 'clean', reached: ['candidate 3'] } }, true],
  ['a witness not replayed', { verdict: 'WITNESS', witness: { control: 'not replayable', reached: [] } }, false],
  ['an inconclusive control', { verdict: 'WITNESS', witness: { control: 'inconclusive', note: 'the control could not replay this input: x' } }, false],
  ['a witness whose input ran no changed statement', { verdict: 'WITNESS', witness: { control: 'clean', note: 'the witnessing input ran no changed statement; replayed twice on each version, neither differed from itself' } }, false],
  ['a witness held past the bound', { verdict: 'WITNESS', certificate: { lanes: { B: { bound: { held: { before: 'the world search past the witness' }, stoppedPastWitness: 'spin-bound: ...' } } } } }, false],
  ['a memory stop', { verdict: 'ASK', reason: 'stopped on memory: the runner child passed its heap limit (FATAL ERROR ...)' }, false],
];
cases.forEach(([name, verdict, storedWanted], i) => {
  const input = path.join(tmp, `unit${i}.ts`); fs.writeFileSync(input, `export const x = ${i};\n`);
  let runs = 0;
  const step = () => cachedRun(() => { runs++; fs.writeFileSync(out, JSON.stringify(verdict, null, 2)); return { status: 0, stdout: '', stderr: '', signal: null }; }, 'node', [path.join(root, 'langs/ts/check.mjs'), '--candidate', input, '--out', out], { root, files: [input], outs: [out] });
  step(); step();
  const ok = storedWanted ? runs === 1 : runs === 2;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${storedWanted ? 'stored and replayed' : 'not stored'} (${runs} run(s))`); if (!ok) fail++;
});
fs.rmSync(tmp, { recursive: true, force: true });
console.log(fail ? `${fail} FAILED` : 'the step cache stores no verdict that rests on an unchecked witness');
process.exit(fail ? 1 : 0);
