// (lane m-hard-survivors-host-truth, design/host-truth.md) the true host values, read once when exec/host-state.mjs loads,
// and the note of a held value a guard finds changed at its start. Each case in a child process of its own, on
// exec/run.mjs guardedCall with a context like the unit's (its Error is the HOST's, through fake.mjs programConstructor),
// every check a value or a count, never a time:
//   leak     fake.mjs's hook set when the module loads, outside any guard (LEAN_LEDGER_TEST_FAULT=leak-at-load): the next
//            guarded call's `new Error().stack` is a string; one note names Error.prepareStackTrace, the stage, lean's
//            own window, count 1; a second call adds no note (set back once)
//   program  the program sets the host's Error.prepareStackTrace in its own call (a hook of its own): its next call reads its
//            own hook's answer (kept, never undone between its calls); the guard's note says "other"
// --breaks: with LEAN_BREAK=host-truth the leak stays (the next stack not a string) and the program's hook is undone
// (exit 0 when both are red).
//   node tests/host-truth.mjs      exit 0 when every check holds
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ts = path.join(here, '..');
if (process.argv[2] === '--child') {
  const vm = await import('node:vm');
  const run = await import(pathToFileURL(path.join(ts, 'exec', 'run.mjs')).href);
  const fake = await import(pathToFileURL(path.join(ts, 'exec', 'fake.mjs')).href);
  let hs = null; try { hs = await import(pathToFileURL(path.join(ts, 'exec', 'host-state.mjs')).href); } catch { hs = null; }
  const env = { ctx: vm.createContext({ Error: fake.programConstructor(Error) }) };
  const take = () => (hs?.takeHostNotes ? hs.takeHostNotes() : null);
  const mode = process.argv[3];
  if (mode === 'leak') {
    const first = run.guardedCall(env, () => typeof new Error().stack, 5000); const n1 = take();
    const second = run.guardedCall(env, () => typeof new Error().stack, 5000); const n2 = take();
    console.log(JSON.stringify({ mode, first, second, notes1: n1, notes2: n2 }));
  } else {
    run.guardedCall(env, () => vm.runInContext('Error.prepareStackTrace = function () { return "own"; }; 0', env.ctx), 5000); take();
    const next = run.guardedCall(env, () => vm.runInContext('String(new Error("x").stack)', env.ctx), 5000); const notes = take();
    console.log(JSON.stringify({ mode, next, notes }));
  }
  process.exit(0);
}
const child = (mode, extra = {}) => {
  const env = { ...process.env, ...extra }; delete env.LEAN_INSTALLED_PACKAGES;
  if (mode === 'leak') env.LEAN_LEDGER_TEST_FAULT = 'leak-at-load'; else delete env.LEAN_LEDGER_TEST_FAULT;
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--child', mode], { env, encoding: 'utf8', timeout: 120000 });
  try { return JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { return { mode, error: `exit ${r.status}: ${String(r.stderr).slice(-300)}` }; }
};
const j = (x) => JSON.stringify(x);
if (process.argv.includes('--breaks')) {
  const brk = { LEAN_BREAK: [process.env.LEAN_BREAK, 'host-truth'].filter(Boolean).join(',') };
  const l = child('leak', brk), p = child('program', brk);
  const red = [l.first !== 'string', p.next !== 'own'];
  console.log(`host-truth --breaks: host-truth turns ${red.filter(Boolean).length} of 2 cases red (${j(l)} ${j(p)})`);
  process.exit(red.every(Boolean) ? 0 : 1);
}
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const l = child('leak');
check('leak: the next guarded call\'s `new Error().stack` is a string', l.first === 'string' && l.second === 'string', j(l));
const n = (l.notes1 ?? [])[0];
check('leak: one note names Error.prepareStackTrace, lean\'s own window, count 1', (l.notes1 ?? []).length === 1 && n?.state === 'Error.prepareStackTrace' && n?.value === 'lean' && n?.window === 'exec/fake.mjs callerFile' && n?.count === 1, j(l.notes1));
check('leak: set back once, the second call notes nothing', Array.isArray(l.notes2) && l.notes2.length === 0, j(l.notes2));
const p = child('program');
check('program: its own hook is kept between its calls', p.next === 'own', j(p));
check('program: the guard notes it as another\'s value, untouched', (p.notes ?? []).some((x) => x.state === 'Error.prepareStackTrace' && x.value === 'other'), j(p.notes));
console.log(`host-truth: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
