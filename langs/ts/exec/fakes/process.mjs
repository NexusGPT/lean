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
  // (lane m-hard-ask, design/new-unit-installed.md) on the new-unit path under new-unit-installed (env.envUnsetAbsent): a
  // variable neither the repository's test configuration nor lean's run defines, read while the module loads, is unset in
  // the runner, so it reads undefined (no draw), and a variable the configuration defines reads as configured; both are the runner's facts, not
  // requests of the world (the entry is quiet). The pair path draws as before
  // only at load: a module's top level reads the runner's environment once, as it starts; a read inside a call stays an input
  // the test may set (vi.stubEnv), drawn as before
  const atLoad = () => !!env.envUnsetAbsent && !!env.loading;
  const fixed = (k) => (atLoad() && !vars.has(k)) || !!(env.environmentEnv && env.environmentEnv.has(k)) || (vars.has(k) && env.envUnset?.has(k));
  const read = (k) => { if (!vars.has(k)) { const preset = env.environmentEnv; if (preset && preset.has(k)) vars.set(k, String(preset.get(k))); else if (atLoad()) { vars.set(k, undefined); (env.envUnset ??= new Set()).add(k); } else vars.set(k, drawOf(env, `env:${k}`) < 0.4 ? undefined : drawnString(env, `env:${k}`)); } return vars.get(k); }; // (lane w9eu) a variable the environment sets (run.mjs installEnvironment) is its value; the rest drawn as before
  let argv = null;
  const argvOf = () => { if (!argv) { const n = Math.floor(drawOf(env, 'argv') * 3); argv = ['/usr/local/bin/node', `${CWD}/main.js`, ...Array.from({ length: n }, (_, i) => drawnString(env, `argv:${i}`))]; } return listOf(env, argv); };
  let dir = CWD;
  const calls = {
    cwd: () => dir,
    chdir: ([d]) => { dir = String(d).startsWith('/') ? String(d) : `${dir}/${d}`; return undefined; },
    exit: ([code]) => { throw worldError(ProcessExit, code); },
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
    name: 'process', calls, pure: ['cwd', 'chdir', 'exit', 'env.toJSON'], values, objects: ['env'],
    dynamic: (m) => {
      if (!m.startsWith('env.') || m.slice(4).includes('.')) return null;
      const k = m.slice(4);
      return { value: () => read(k), set: (v) => { vars.set(k, String(v)); }, has: () => read(k) !== undefined, delete: () => { vars.set(k, undefined); }, ...(fixed(k) ? { quiet: true, pure: true } : {}) };
    },
  });
}
