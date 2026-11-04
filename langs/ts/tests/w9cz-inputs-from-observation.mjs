#!/usr/bin/env node
// The w9cz pairs and their breaks (design/w9cz-inputs-from-observation.md): a unit's inputs come from the calls the
// repository's own tests make, first; the drawn inputs follow.
//   observed_opaque    a unit whose parameter type lean cannot read, its test calling it at the boundary the change
//                      moves: WITNESS on the observed call (input 0), the record naming the test and the two replayed
//                      calls, the witness's args the test's own values
//   observed_untyped   a JavaScript unit with no declared types (node:test dialect): WITNESS on the observed call
//   observed_stubbed   a test that stubs the world around the call (vi.mock): the file runs under the observation, the
//                      call is recorded and replayed on both sides: WITNESS
//   observed_none      the same unit as observed_opaque with no test: PASS-bounded, bound.observed empty, the states
//                      and the search summary those of the run without the mechanism (LEAN_BREAK=w9cz-observed)
//   determinism        observed_opaque run twice: byte-equal results
//   node langs/ts/tests/w9cz-inputs-from-observation.mjs            every check green
//   node langs/ts/tests/w9cz-inputs-from-observation.mjs --break    each mechanism switched off on the pairs it guards
//                                                                   (LEAN_BREAK=w9cz-observed, w9cz-observed-replay,
//                                                                   w9cz-observed-stubs): every verdict must turn red
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIRS = {
  observed_opaque: { unit: 'rateFor', ext: 'ts', verdict: 'WITNESS', replayed: 2, breaks: ['w9cz-observed', 'w9cz-observed-replay'] },
  observed_untyped: { unit: 'firstPast', ext: 'js', verdict: 'WITNESS', replayed: 2, breaks: ['w9cz-observed', 'w9cz-observed-replay'] },
  observed_stubbed: { unit: 'total', ext: 'ts', verdict: 'WITNESS', replayed: 1, breaks: ['w9cz-observed', 'w9cz-observed-stubs'] },
  observed_none: { unit: 'rateFor', ext: 'ts', verdict: 'PASS-bounded', replayed: 0, breaks: [] },
};
const brk = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9cz-'));
let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${got !== undefined ? `: ${got}` : ''}`); };
function run(pair, mechanism = null, tag = '') {
  const { unit, ext } = PAIRS[pair], d = path.join(here, 'pairs', pair), out = path.join(tmp, `${pair}${mechanism ? '-' + mechanism : ''}${tag}.json`);
  const env = { ...process.env, LC_ALL: 'en_US.UTF-8', ...(mechanism ? { LEAN_BREAK: mechanism } : {}) }; delete env.LEAN_PAIRS;
  const r = spawnSync('node', [path.join(here, '../exec/run.mjs'), '--parent', path.join(d, `parent.${ext}`), '--candidate', path.join(d, `candidate.${ext}`), '--unit', unit, '--n', '30', '--no-project', '--out', out], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  let res = null; try { res = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* no result */ }
  return { res, out, text: res ? fs.readFileSync(out, 'utf8') : null, stderr: (r.stderr ?? '').trim().split('\n').slice(-3).join(' | ') };
}
for (const [pair, want] of Object.entries(PAIRS)) {
  if (brk) {
    for (const m of want.breaks) { const { res, stderr } = run(pair, m); say(!!res && res.verdict !== want.verdict, `${pair} under LEAN_BREAK=${m} (red wanted)`, res ? res.verdict : `no result (${stderr})`); }
    continue;
  }
  const { res, text, stderr } = run(pair);
  say(!!res && res.verdict === want.verdict, `${pair} lane B ${want.unit} ${want.verdict}`, res ? res.verdict : `no result (${stderr})`);
  if (!res) continue;
  const o = res.bound?.observed;
  say(!!o && o.replayed === want.replayed, `${pair} bound.observed.replayed ${want.replayed}`, JSON.stringify(o && { calls: o.calls, replayed: o.replayed, files: o.files?.map((f) => f.file), skipped: o.skipped, error: o.error }));
  if (want.replayed) {
    say(o.inputs?.length === want.replayed && o.inputs.every((x) => x.file && x.test), `${pair} every replayed input names its file and test`, JSON.stringify(o.inputs?.map((x) => [x.input, x.file, x.test?.slice(0, 40)])));
    say(res.bound.states?.[0]?.observed?.file === o.inputs?.[0]?.file, `${pair} bound.states[0] is the observed call`, JSON.stringify(res.bound.states?.[0]?.observed));
  }
  if (want.verdict === 'WITNESS') {
    const w = res.witnesses?.[0];
    say(!!w && w.input === 0 && w.observed?.file && w.observed?.test, `${pair} the witness is input 0, the observed call, naming its test`, JSON.stringify({ input: w?.input, observed: w?.observed }));
    say(!!w && JSON.stringify(w.args).includes('"min":100') === (pair === 'observed_opaque') && !JSON.stringify(w.args).includes('$fake'), `${pair} the witness's args are the test's own values (no handle)`, JSON.stringify(w?.args).slice(0, 160));
  }
  if (pair === 'observed_none') {
    const { res: base } = run(pair, 'w9cz-observed', '-off');
    say(!!base && JSON.stringify(base.bound.states) === JSON.stringify(res.bound.states) && JSON.stringify(base.bound.search) === JSON.stringify(res.bound.search) && base.verdict === res.verdict, `${pair} states, search and verdict equal the run without the mechanism`);
  }
  if (pair === 'observed_opaque') {
    const again = run(pair, null, '-again');
    say(again.text === text, `${pair} two runs are byte-equal`, again.text === text ? `${text.length} bytes` : 'differ');
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `${bad} check(s) failed` : 'every check passed');
process.exit(bad ? 1 : 0);
