// (lane m-hard-ask-host-closed, design/host-closed.md) the host realm makes no code from text. Code under check runs in a vm
// context that is handed some of the host's own classes (Error, Buffer, ...), and the constructor of a host class's
// constructor is the HOST's function maker: `(Error).constructor('return process')()` gave the worker's real process,
// whose switches and test-only names lean reads at each use (out/env pairs b, c, d, d2 of 22 Nov). Node's option
// --disallow-code-generation-from-strings closes the realm it applies to, and only from the process start (set at run time
// it does nothing); a vm context keeps its own eval and function maker, as in plain Node, while a host class's function
// maker throws the engine's own EvalError inside the program.
// - lean's own starts of a process that runs code under check pass the option (closedFlags);
// - each entry that can run a unit in its own process (check.mjs, pr.mjs, exec/run.mjs, exec/replay-witness.mjs) calls
//   startClosed first: a process started without the option starts the same program once more with it (every argument,
//   every node option, the environment, the working folder, the three streams as they are), forwards a stop signal to it,
//   and ends as it ends (its exit code, or the same signal); the child stays in the caller's process group;
// - hostRealmClosed reads the fact from the process itself (the host's function maker refuses a text).
// LEAN_BREAK=host-code-open: no option and no second start: the host realm stays open, as before (the suite's own escape
// units run under it on purpose, to test the permission model behind the reach).
// This module loads only node:child_process and break.mjs: an entry's first stage loads nothing heavy before the test.
import { spawn } from 'node:child_process';
import { broken } from '../break.mjs';
export const CLOSE_FLAG = '--disallow-code-generation-from-strings';
export const OPEN_SWITCH = 'host-code-open';
export function hostRealmClosed() { try { Function('return 0'); return false; } catch { return true; } }
export const closedFlags = () => (broken(OPEN_SWITCH) ? [] : [CLOSE_FLAG]);
const FORWARDED = ['SIGTERM', 'SIGINT', 'SIGHUP', 'SIGQUIT'];
export const restarts = { count: 0 }; // (tests) the second starts this process made
// resolves true when this process is to run the entry itself; else it starts the closed program and never resolves.
// (the repair of 22 Nov) `runsCode: false`: an entry whose run executes no code under check (pr.mjs --preview: no lane,
// no worker, no sandbox, only git) has no realm to close and starts no second process: its contract is that it starts
// none (tests/fixtures/pr-intake/preview-audit.mjs)
export function startClosed({ runsCode = true } = {}) {
  if (broken(OPEN_SWITCH) || hostRealmClosed() || !runsCode) return Promise.resolve(true);
  restarts.count++;
  return new Promise(() => {
    const child = spawn(process.execPath, [...process.execArgv, CLOSE_FLAG, process.argv[1], ...process.argv.slice(2)], { stdio: 'inherit', env: process.env, cwd: process.cwd() });
    const forward = (sig) => { try { child.kill(sig); } catch { /* gone */ } };
    for (const s of FORWARDED) process.on(s, forward);
    child.on('error', (e) => { console.error(`lean: the closed start of ${process.argv[1]} failed: ${e.message}`); process.exit(2); });
    child.on('exit', (code, signal) => {
      for (const s of FORWARDED) process.off(s, forward);
      if (signal) { process.kill(process.pid, signal); setTimeout(() => process.exit(1), 2000); } else process.exit(code ?? 1);
    });
  });
}
