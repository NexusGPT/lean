#!/usr/bin/env node
// (lane r3-observed-stable, design/observed-stable.md) An observed-in-runner test (the lead's 42f43a21bd) states the
// unit's outcome as two calls of one version agreeing. A call that reads a clock no runner fakes gives no such
// evidence: the two calls differ (performance.now, process.hrtime), or agree by luck when the clock did not move (a
// coarse read). Fixture fixtures/observed-stable/clocks.mjs, each unit run through check.mjs:
//   sinceStart, hr, epoch  no observed test is proposed; the refusal says the same version would differ from itself
//   twice                   a stable unit beside them in the same file keeps its test
//   drift                   half its calls read the clock: the observed test keeps the rest, observed.clockDropped > 0
//                           (under --break observed.clockRead is true on drift, sinceStart and hr)
// Under --break (LEAN_BREAK=observed-stable) the observed tests are proposed again, and each is run for real here
// under plain Node (vitest's describe/it/expect, the part the test uses, defined in the file): epoch's passes by luck,
// which is the defect, and sinceStart's and hr's fail. So --break is red.
//   node langs/ts/tests/observed-stable.mjs           green
//   node langs/ts/tests/observed-stable.mjs --break   red
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const brk = process.argv.includes('--break');
const fx = path.join(here, 'fixtures', 'observed-stable');
const SHIM = `const __tests = []; const describe = (n, f) => f(); const it = (n, f) => __tests.push([n, f]);
const expect = (a) => ({ toEqual: (b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('not equal: ' + JSON.stringify(a).slice(0, 80) + ' / ' + JSON.stringify(b).slice(0, 80)); }, toBe: (b) => { if (a !== b) throw new Error('not ' + b); } });
queueMicrotask(async () => { let bad = 0; for (const [n, f] of __tests) { try { await f(); console.log('ok ' + n); } catch (e) { bad++; console.log('fail ' + n + ': ' + e.message); } } process.exit(bad ? 1 : 0); });`;
function lean(unit) {
  const env = { ...process.env, LC_ALL: 'en_US.UTF-8', LEAN_BREAK: brk ? 'observed-stable' : '' };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(fx, 'clocks.mjs'), '--unit', unit, '--n', '24', '--no-project', '--json'], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  let res = null; try { res = JSON.parse(r.stdout); } catch { res = null; }
  const recs = res?.certificate?.newUnit?.records ?? [];
  return { t: recs.find((x) => x.kind === 'new:proposed-test') ?? null, c: recs.find((x) => x.kind === 'new:coverage' && x.phase === 'test') ?? null };
}
// the written test run for real: vitest's import replaced by the shim, the unit imported by its file's name
function runForReal(text, unit) {
  const file = path.join(fx, `.real-${unit}-${process.pid}.mjs`);
  fs.writeFileSync(file, text.replace(/^import \{[^}]*\} from ['"]vitest['"];?$/m, SHIM).replace(/from ['"]\.\/clocks(?:\.mjs)?['"]/, "from './clocks.mjs'"));
  try { const r = spawnSync('node', [file], { encoding: 'utf8', timeout: 60000 }); return { passed: r.status === 0, out: (r.stdout + r.stderr).trim().split('\n').slice(-1)[0] }; } finally { fs.rmSync(file, { force: true }); }
}
let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}: ${got}`); };
for (const unit of ['sinceStart', 'hr', 'epoch']) {
  const { t, c } = lean(unit);
  if (!brk) {
    say(!t && /no observation stands/.test(c?.reason ?? ''), `${unit}: a call that reads an unfaked clock is no observed evidence`, t ? `a test was proposed (${t.observed ? 'observed' : 'plain'})` : String(c?.reason ?? 'no record').slice(-160));
  } else {
    const real = t?.observed ? runForReal(t.text, unit) : null;
    // red wanted: the old writer proposes the observed test; epoch's real run passes by luck (evidence that is none)
    const defect = !!t?.observed && (unit !== 'epoch' || real?.passed);
    say(!defect ? false : true, `${unit} under LEAN_BREAK=observed-stable: an observed test is proposed${unit === 'epoch' ? ' and passes for real by luck' : ''} (red wanted)`, t ? `observed ${!!t.observed}, real run ${real ? (real.passed ? 'passed' : 'failed') + ' ' + real.out : 'not run'}` : 'no test');
  }
}
// the record says it in a field (observed.clockDropped; under --break observed.clockRead), not only in the words
{ const { t } = lean('drift');
  if (!brk) say(!!t?.observed && Number.isInteger(t.observed.clockDropped) && t.observed.clockDropped > 0 && t.observed.drawn > 0 && !('clockRead' in t.observed), 'drift: the observed test keeps the steady calls, and observed.clockDropped counts the dropped ones', t?.observed ? `drawn ${t.observed.drawn}, clockDropped ${t.observed.clockDropped}` : 'no observed test');
  else say(!!t?.observed && t.observed.clockRead === true && !('clockDropped' in t.observed), 'drift under LEAN_BREAK=observed-stable: observed.clockRead is true', t?.observed ? `clockRead ${t.observed.clockRead}` : 'no observed test'); }
if (brk) for (const unit of ['sinceStart', 'hr']) { const { t } = lean(unit); say(t?.observed?.clockRead === true, `${unit} under LEAN_BREAK=observed-stable: observed.clockRead is true`, t?.observed ? `clockRead ${t.observed.clockRead}` : 'no observed test'); }
if (!brk) { const { t } = lean('twice'); say(!!t && !t.observed && (t.cases ?? 0) >= 1, 'twice: a stable unit beside them keeps its test', t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}` : 'no test'); }
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(brk ? (bad ? 1 : 0) : bad ? 1 : 0);
