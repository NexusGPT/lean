// `path`: Node's own pure functions (node:path, POSIX), so a joined, parsed or normalised path is the value Node computes.
// The two functions that read the process's working directory (resolve, relative, and absolute-making in toNamespacedPath)
// read the fake world's instead: `/app` (process.mjs cwd), never the host's, so the answer is the same on every machine.
import nodePath from 'node:path';
import { entries, recordOf } from './common.mjs';
import { broken } from '../../break.mjs';

export const CWD = '/app';
const P = nodePath.posix;
export const resolveIn = (...parts) => P.resolve(CWD, ...parts.map(String));
// (lane hs-other, design/hs-other-path-cwd.md) Node's resolve calls `process.cwd()` itself when no segment is absolute
// (lib/path.js posixCwd: once per resolve, empty segments skipped), and relative resolves both sides unless they are the
// same text. The model makes that call on the sandbox's own `process` (whose cwd is the world's, `/app`), so the run
// records it as it records the unit's own `process.cwd()`: the writer restates it as the member stub (new-test.mjs), and
// under the runner model a test's stub of `process.cwd` answers it, as it does under Node's real `path`.
// LEAN_BREAK=hs-other-path-cwd: the model reads `/app` without the call, as before
const readsCwd = (parts) => { for (let i = parts.length - 1; i >= 0; i--) { const s = String(parts[i]); if (s.length && s.charCodeAt(0) === 47) return false; } return true; };
function cwdOf(env, parts) {
  let dir = CWD;
  if (readsCwd(parts) && !broken('hs-other-path-cwd')) { const proc = env?.ctx?.process; if (typeof proc?.cwd === 'function') { const d = proc.cwd(); if (typeof d === 'string') dir = d; } }
  return P.resolve(dir, ...parts.map(String));
}

export function pathModel(env) {
  const own = {
    join: (a) => P.join(...a), normalize: (a) => P.normalize(a[0]), basename: (a) => P.basename(...a), dirname: (a) => P.dirname(a[0]),
    extname: (a) => P.extname(a[0]), isAbsolute: (a) => P.isAbsolute(a[0]), format: (a) => P.format(a[0]),
    parse: (a) => recordOf(env, P.parse(a[0])), resolve: (a) => cwdOf(env, a), relative: (a) => (String(a[0]) === String(a[1]) ? '' : P.relative(cwdOf(env, [a[0]]), cwdOf(env, [a[1]]))),
    toNamespacedPath: (a) => P.toNamespacedPath(a[0]), matchesGlob: (a) => P.matchesGlob(...a),
  };
  // (lane w9ep) every parameter Node declares a string (lib/path.js validateString), but format's (a path object)
  const kinds = { join: ['string...'], resolve: ['string...'], relative: ['string', 'string'], basename: ['string', 'string'], matchesGlob: ['string', 'string'], format: [null] };
  const calls = {}, params = {}, values = { sep: () => P.sep, delimiter: () => P.delimiter };
  for (const [k, f] of Object.entries(own)) { calls[k] = f; calls[`posix.${k}`] = f; params[k] = params[`posix.${k}`] = kinds[k] ?? ['string']; }
  values['posix.sep'] = values.sep; values['posix.delimiter'] = values.delimiter;
  return entries({ name: 'path', calls, values, objects: ['posix'], quiet: true, params });
}
