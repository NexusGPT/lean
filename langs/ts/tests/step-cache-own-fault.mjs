#!/usr/bin/env node
// the step cache does not store, and does not serve, a result that rests on lean's own failure: lane B's ASK
// "lean's own code threw ..." names an error raised inside the runner, not by the program under check, so it says nothing
// of that program and a rerun may answer otherwise. A result of the program's own (an ASK the model gives, a PASS) is
// stored as before. An entry stored before the rule held is a miss: the step runs again.
// Run: node langs/ts/tests/step-cache-own-fault.mjs   (--break: LEAN_STEP_CACHE_OWN_FAULT=off, stored and served: red)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-step-own-fault-'));
process.env.LEAN_STEP_CACHE_DIR = path.join(tmp, 'cache'); delete process.env.LEAN_STEP_CACHE; delete process.env.LEAN_BREAK;
const BREAK = process.argv.includes('--break');
const rule = (on) => { if (on && !BREAK) delete process.env.LEAN_STEP_CACHE_OWN_FAULT; else process.env.LEAN_STEP_CACHE_OWN_FAULT = 'off'; };
rule(true);
const { cachedRun } = await import('./stepcache.mjs');
let fail = 0, n = 0;
const out = path.join(tmp, 'verdict.json');
const OWN = { verdict: 'ASK', reason: 'number model: unproved', certificate: { lanes: { B: { verdict: 'ASK', reason: "input 0: parent lean's own code threw TypeError: Cannot read properties of undefined (reading 'flags')" } } } };
const PROGRAM = { verdict: 'ASK', reason: 'number model: unproved', certificate: { lanes: { B: { verdict: 'PASS-bounded' } } } };
const THREW = { verdict: 'WITNESS', certificate: { lanes: { B: { verdict: 'WITNESS', reason: 'input 3: the candidate threw TypeError: x is not a function' } } } };
function stepper(verdict) {
  const input = path.join(tmp, `unit${n++}.ts`); fs.writeFileSync(input, `export const x = ${n};\n`);
  const s = { runs: 0 };
  s.step = () => cachedRun(() => { s.runs++; fs.writeFileSync(out, JSON.stringify(verdict, null, 2)); return { status: 0, stdout: '', stderr: '', signal: null }; }, 'node', [path.join(root, 'langs/ts/check.mjs'), '--candidate', input, '--out', out], { root, files: [input], outs: [out] });
  return s;
}
const say = (ok, name, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); if (!ok) fail++; };
// 1. a result that rests on lean's own error is not stored
{ const s = stepper(OWN); s.step(); s.step(); say(s.runs === 2, "an ASK whose run side says lean's own code threw", `not stored (${s.runs} run(s))`); }
// 2. the program's own results are stored as before
{ const s = stepper(PROGRAM); s.step(); s.step(); say(s.runs === 1, "an ASK of the model with a run side of the program's own", `stored and replayed (${s.runs} run(s))`); }
{ const s = stepper(THREW); s.step(); s.step(); say(s.runs === 1, 'a witness where the program itself threw', `stored and replayed (${s.runs} run(s))`); }
// 3. an entry stored before the rule held is not served
{ const s = stepper(OWN); rule(false); s.step(); rule(true); s.step(); say(s.runs === 2, "an entry that holds lean's own error, stored before the rule", `not served, the step runs again (${s.runs} run(s))`); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(fail ? `step-cache-own-fault: ${fail} FAILED` : 'step-cache-own-fault: 4 checks pass');
process.exit(fail ? 1 : 0);
