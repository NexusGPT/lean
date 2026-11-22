// (lane m-hard-survivors-guard-restore, design/guard-host-state.md) a guard's stop inside a window of lean's own leaves the
// host as it was at the call's start. Each case runs in a child process of its own (its host state is its own), on
// exec/run.mjs guardedCall with a vm context, the call's bound 50 ms; the stop is sure, never a matter of time: the call
// spins without end (LEAN_LEDGER_TEST_FAULT=spin-in:caller-file spins inside fake.mjs callerFile's window, the window of
// three.js#34379; the second case's call sets a process.env entry of the held table, as new-unit.mjs installedReal's
// window does, and spins). Every check reads the state after the stop and the NEXT call's result, never a time:
//   window    after the stop, Error.prepareStackTrace and Error.stackTraceLimit are as before; the next call's
//             `new Error().stack` is a string
//   env       after the stop, process.env.LEAN_INSTALLED_PACKAGES is as before (absent)
//   control   with no stop, callerFile under the guard gives what it gives outside it, and nothing is put back
// --breaks: with LEAN_BREAK=guard-host-state the two stops leave the state changed (exit 0 when both are red).
//   node tests/guard-host-state.mjs      exit 0 when every check holds
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ts = path.join(here, '..');
if (process.argv[2] === '--child') {
  const vm = await import('node:vm');
  const { guardedCall } = await import(pathToFileURL(path.join(ts, 'exec', 'run.mjs')).href);
  const { callerFile } = await import(pathToFileURL(path.join(ts, 'exec', 'fake.mjs')).href);
  const env = { ctx: vm.createContext({}) };
  const before = { prepare: Error.prepareStackTrace, limit: Error.stackTraceLimit, installed: Object.hasOwn(process.env, 'LEAN_INSTALLED_PACKAGES') };
  let stopped = false;
  const mode = process.argv[3];
  if (mode === 'window') { try { guardedCall(env, () => callerFile(), 50); } catch { stopped = true; } }
  else if (mode === 'env') { try { guardedCall(env, () => { process.env.LEAN_INSTALLED_PACKAGES = '1'; for (;;) { /* the stop's target */ } }, 50); } catch { stopped = true; } }
  else if (mode === 'control') {
    const { restoreHostState, holdHostState } = await import(pathToFileURL(path.join(ts, 'exec', 'host-state.mjs')).href);
    const outside = callerFile(); const held = holdHostState(); const inside = guardedCall(env, () => callerFile(), 5000); const putBack = restoreHostState(held);
    console.log(JSON.stringify({ mode, outside, inside, putBack })); process.exit(0);
  }
  let next = null; try { next = guardedCall(env, () => typeof new Error().stack, 5000); } catch (e) { next = `threw ${e?.message}`; }
  console.log(JSON.stringify({ mode, stopped, prepareSame: Error.prepareStackTrace === before.prepare, limitSame: Error.stackTraceLimit === before.limit, installedSame: Object.hasOwn(process.env, 'LEAN_INSTALLED_PACKAGES') === before.installed, nextStack: next }));
  process.exit(0);
}
const child = (mode, extra = {}) => {
  const env = { ...process.env, ...extra }; delete env.LEAN_INSTALLED_PACKAGES;
  if (mode === 'window') env.LEAN_LEDGER_TEST_FAULT = 'spin-in:caller-file'; else delete env.LEAN_LEDGER_TEST_FAULT;
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--child', mode], { env, encoding: 'utf8', timeout: 120000 });
  try { return JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { return { mode, error: `exit ${r.status}: ${String(r.stderr).slice(-300)}` }; }
};
const j = (x) => JSON.stringify(x);
if (process.argv.includes('--breaks')) {
  const brk = { LEAN_BREAK: [process.env.LEAN_BREAK, 'guard-host-state'].filter(Boolean).join(',') };
  const w = child('window', brk), e = child('env', brk);
  const red = [w.stopped && !(w.prepareSame && w.limitSame && w.nextStack === 'string'), e.stopped && !e.installedSame];
  console.log(`guard-host-state --breaks: guard-host-state turns ${red.filter(Boolean).length} of 2 cases red (${j(w)} ${j(e)})`);
  process.exit(red.every(Boolean) ? 0 : 1);
}
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const w = child('window');
check('window: the call is stopped inside callerFile\'s window', w.stopped === true, j(w));
check('window: Error.prepareStackTrace and Error.stackTraceLimit are as before the call', w.prepareSame === true && w.limitSame === true, j(w));
check('window: the next call\'s `new Error().stack` is a string', w.nextStack === 'string', j(w));
const e = child('env');
check('env: the call is stopped', e.stopped === true, j(e));
check('env: process.env.LEAN_INSTALLED_PACKAGES is as before the call', e.installedSame === true, j(e));
const c = child('control');
check('control: callerFile gives under the guard what it gives outside it, and nothing is put back', !c.error && c.inside === c.outside && c.putBack === 0, j(c));
console.log(`guard-host-state: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
