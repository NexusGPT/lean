// `process` (the module and the sandbox's global, which is the same fake): `env` is a record from the recording, each
// variable drawn once by the seed and its name (absent, or one of the unit's own strings) and kept from then on, a
// write stored as Node stores it (as a string), a delete removing it; `argv` is `node`, the script and up to two drawn
// arguments; `cwd()` is `/app` (the fake file tree's working directory); `platform` is `linux`; `exit(code)` is a
// fault: the call is on the trace, and it throws ProcessExit with the code, so the rest of the unit does not run.
import { broken } from '../../break.mjs';
import { drawOf, drawnString, entries, listOf, worldError } from './common.mjs';
import { CWD } from './path.mjs';

export class ProcessExit extends Error { constructor(code) { super(`process.exit(${code === undefined ? '' : code})`); this.name = 'ProcessExit'; this.code = code; } }

// the runtime's identity members a run read (a second attempt): reset per unit by new-unit.mjs
const IDENTITY_READS = new Set();
export const identityReads = () => [...IDENTITY_READS].sort();
export const resetIdentityReads = () => IDENTITY_READS.clear();
export function processModel(env) {
  const vars = new Map(); // name -> string | undefined (absent)
  // (design/program-facts.md, the load-time environment rule) on the new-unit path (env.envUnsetAbsent): a variable neither
  // the repository's test configuration nor lean's run defines, read while the module loads, is unset in the runner, so it
  // reads undefined (no draw); one the configuration defines reads as configured; both are the runner's facts, not
  // requests of the world (the entry is quiet). A read inside a call stays an input the test may set, drawn as before;
  // the pair path draws as before
  const atLoad = () => !!env.envUnsetAbsent && !!env.loading;
  // (a variable the configuration defines is a fact of the runner on the new-unit path with the rule on, env.envUnsetAbsent;
  // elsewhere it reads as configured and stays a request, as before the rule)
  const fixed = (k) => !(env.envDraws && env.envDraws.has(k) && !(env.environmentEnv && env.environmentEnv.has(k))) && ((atLoad() && !vars.has(k)) || (!!env.envUnsetAbsent && !!(env.environmentEnv && env.environmentEnv.has(k))) || (vars.has(k) && env.envUnset?.has(k))); // (lane m-envload) a value lean drew is a request of the world like any answer, so the written test sets it
  const read = (k) => { if (!vars.has(k)) { const preset = env.environmentEnv; if (preset && preset.has(k)) vars.set(k, String(preset.get(k))); else if (env.envDraws && env.envDraws.has(k)) vars.set(k, String(env.envDraws.get(k))); /* (lane m-envload, design/env-draw.md) a value lean drew for a module whose load stopped without it: the same on every side */ else if (atLoad()) { vars.set(k, undefined); (env.envUnset ??= new Set()).add(k); } else vars.set(k, drawOf(env, `env:${k}`) < 0.4 ? undefined : drawnString(env, `env:${k}`)); } if (env.loading) (env.envReads ??= new Map()).set(k, vars.get(k)); /* (lane m-envload) the variables a load read, in order, with what each read */ return vars.get(k); }; // (lane w9eu) a variable the environment sets (run.mjs installEnvironment) is its value; the rest drawn as before
  let argv = null;
  const argvOf = () => { if (!argv) { const n = Math.floor(drawOf(env, 'argv') * 3); argv = ['/usr/local/bin/node', `${CWD}/main.js`, ...Array.from({ length: n }, (_, i) => drawnString(env, `argv:${i}`))]; } return listOf(env, argv); };
  let dir = CWD;
  const calls = {
    cwd: () => dir,
    chdir: ([d]) => { dir = String(d).startsWith('/') ? String(d) : `${dir}/${d}`; return undefined; },
    exit: ([code]) => { env.noteAct?.('module:process.exit', 'ends the process'); throw worldError(ProcessExit, code); }, // (lane r3-no-real-act)
    // the env record read as a whole: what the run has read or written and holds present
    'env.toJSON': () => Object.fromEntries([...vars].filter(([, v]) => v !== undefined)),
  };
  // (lane m-hard-ask, design/real-or-fake.md) in a second attempt (LEAN_REAL_ATTEMPT=1) the runtime's identity is the
  // runtime's own: its version, versions and arch, values fixed for the life of the process, as the platform is lean's.
  // Members that change while it runs or between runs (pid, ppid, uptime, hrtime, memoryUsage, moduleLoadList) stay as
  // before. The checker pins a Node release per repository, so no written test may state these values: each read is noted
  // (identityReads), and a unit whose run read one gets no test (new-unit.mjs). LEAN_BREAK=runtime-identity: as before
  const ownRuntime = process.env.LEAN_REAL_ATTEMPT === '1' && !broken('new-unit-installed') && !broken('runtime-identity');
  const identity = (name, v) => () => { IDENTITY_READS.add(name); return v(); };
  const values = { argv: argvOf, platform: () => 'linux', execPath: () => '/usr/local/bin/node', ...(ownRuntime ? { version: identity('version', () => process.version), versions: identity('versions', () => ({ ...process.versions })), arch: identity('arch', () => process.arch) } : {}) }; // exitCode is no model field: the unit's write stays a recorded write (pair process-write)
  return entries({
    // (design/program-facts.md) under the rule, the read of the env object itself is no request: what the unit reads of
    // it is (each variable, a fact of the runner or a drawn input, as above), so `const e = process.env` before `e.MODE`
    // asks the world nothing more than `process.env.MODE` does. LEAN_BREAK=env-unset-at-load: a request, as before
    name: 'process', calls, pure: ['cwd', 'chdir', 'exit', 'env.toJSON'], values, objects: ['env'], quiet: (m) => m === 'env' && !!env.envUnsetAbsent,
    dynamic: (m) => {
      if (!m.startsWith('env.') || m.slice(4).includes('.')) return null;
      const k = m.slice(4);
      return { value: () => read(k), set: (v) => { vars.set(k, String(v)); }, has: () => read(k) !== undefined, delete: () => { vars.set(k, undefined); }, ...(fixed(k) ? { quiet: true, pure: true } : {}) };
    },
  });
}
