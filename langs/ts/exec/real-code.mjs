// The repository's real code for a specifier (lane r3-realcode, design/real-code.md; the shared note with m-hard-ask's
// real-on-demand). Pure: it reads files and maps, loads nothing, and asks no world. It is read only by a second attempt
// (m-hard-ask's trigger: a unit its first attempt, with lean's stand-ins, left undecided for a reason real code can
// change), never by a first attempt, so a decided unit cannot change by construction.
//   realCodeOf(spec, fromAbs, { reading, root }) -> { file, via, declared } | { fake: true, reason }
// `via`, the first that names a file, in this order:
//   runner-map          the repository's own map: the test configuration's alias (vitest resolve.alias, jest
//                       moduleNameMapper), a tsconfig `paths` alias, a package.json `imports` entry (repo-map.mjs
//                       repositoryModule): the file the repository's runner itself loads
//   relative            a relative specifier's file (a source file, else its JavaScript)
//   manifest            a workspace package's entry: the TypeScript source that builds it, else the JavaScript file its
//                       manifest names (exports, module, main), a declaration's JavaScript beside it
//   subpath             a package with no exports map: the file a subpath names, as Node resolves it
//   beside-declaration  the project's resolution lands on a declaration of the repository whose JavaScript sits beside it
// `declared`: a manifest above the importer lists the package as a dependency (the first attempt's rule makes it the
// environment's). The keep (a real file that throws at evaluation stays a stand-in, its reason named) is the loader's, at
// the second attempt's load: this function cannot know a file throws. Nothing here names a repository or a package.
// LEAN_BREAK=real-code: every specifier is a fake
import fs from 'node:fs';
import path from 'node:path';
import { isBuiltin } from 'node:module';
import { broken } from '../break.mjs';
import { ts, resolveFrom, fileProjectOptions, workspacePaths } from '../common.mjs';
import { repositoryModule } from './repo-map.mjs';
import { environmentOf, aliasFor as configAlias } from './environment.mjs';
import { projectConfigOf } from '../project-config.mjs';

const SOURCE = ['.ts', '.tsx', '.mts', '.cts'], CODE = ['.js', '.mjs', '.cjs', '.jsx'];
const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
const within = (dir, f) => (path.resolve(f) + path.sep).startsWith(path.resolve(dir) + path.sep);
const installed = (f) => /[\\/]node_modules[\\/]/.test(f);
const DECL = /\.d\.([mc]?)ts$/;
// a target's code: the target itself when it is a source or a JavaScript file; a declaration's JavaScript beside it; a
// `.js` specifier's own TypeScript beside it first (a TypeScript project's import names its emitted name)
function codeOf(abs) {
  if (DECL.test(abs)) { const stem = abs.replace(DECL, ''); for (const e of [...SOURCE, ...CODE]) if (isFile(stem + e)) return { file: stem + e, beside: CODE.includes(e) }; return null; }
  const stem = abs.replace(/\.([mc]?)jsx?$/, '');
  if (stem !== abs) for (const e of SOURCE) if (isFile(stem + e)) return { file: stem + e };
  if (isFile(abs)) return { file: abs };
  for (const e of [...SOURCE, ...CODE]) if (isFile(abs + e)) return { file: abs + e };
  for (const e of [...SOURCE, ...CODE]) if (isFile(path.join(abs, 'index' + e))) return { file: path.join(abs, 'index' + e) };
  return null;
}
const ORDER = ['types', 'source', 'import', 'module', 'default', 'require', 'node'];
const targets = (v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(targets) : v && typeof v === 'object' ? [...ORDER.filter((k) => k in v), ...Object.keys(v).filter((k) => !ORDER.includes(k))].flatMap((k) => targets(v[k])) : []);
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const packageName = (spec) => (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);
function declaredAbove(fromAbs, name) {
  for (let d = path.dirname(fromAbs), i = 0; i < 40; i++) {
    const m = readJson(path.join(d, 'package.json'));
    if (m && ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].some((k) => Object.hasOwn(m[k] ?? {}, name))) return true;
    const up = path.dirname(d); if (up === d) break; d = up;
  }
  return false;
}
// a workspace package's entry for a subpath ('.' or './x'): the first manifest target whose code exists
function workspaceCode(pdir, sub) {
  const m = readJson(path.join(pdir, 'package.json')); if (!m) return null;
  const ex = m.exports;
  let picks = null; // the manifest targets tried in order (not common.mjs ts, which this module imports)
  if (ex !== undefined && ex !== null) {
    if (typeof ex === 'string' || Array.isArray(ex)) picks = sub === '.' ? targets(ex) : null;
    else if (Object.keys(ex).some((k) => k.startsWith('.'))) picks = Object.hasOwn(ex, sub) ? targets(ex[sub]) : null;
    else picks = sub === '.' ? targets(ex) : null;
    if (!picks) return null; // an exports map that does not name the subpath: Node refuses it
  } else if (sub === '.') picks = [m.source, m.types, m.typings, m.module, m.main, 'index.js'].filter((x) => typeof x === 'string');
  else { const c = codeOf(path.resolve(pdir, sub)); return c && within(pdir, c.file) && !installed(c.file) ? { file: c.file, via: 'subpath' } : null; }
  for (const t of picks) {
    const abs = path.resolve(pdir, t); if (!within(pdir, abs) || installed(abs)) continue;
    const c = codeOf(abs); if (c) return { file: c.file, via: 'manifest' };
  }
  return null;
}
// the nearest tsconfig's own `paths` (its text, not lean's options): the file an exact or a `*` key names, from its baseUrl
function ownPaths(fromAbs, spec) {
  let cfg = null; try { cfg = projectConfigOf(fromAbs); } catch { cfg = null; }
  if (!cfg) return null;
  let raw = null; try { raw = ts.parseConfigFileTextToJson(cfg, fs.readFileSync(cfg, 'utf8')).config; } catch { raw = null; }
  const paths = raw?.compilerOptions?.paths; if (!paths || typeof paths !== 'object') return null;
  const base = path.resolve(path.dirname(cfg), raw.compilerOptions.baseUrl ?? '.');
  let best = null;
  for (const [k, vs] of Object.entries(paths)) {
    const i = k.indexOf('*');
    if (i < 0 ? k === spec : spec.startsWith(k.slice(0, i)) && spec.endsWith(k.slice(i + 1)) && spec.length >= k.length - 1) { const star = i < 0 ? '' : spec.slice(i, spec.length - (k.length - i - 1)); if (!best || k.length > best.k.length) best = { k, vs: [].concat(vs), star }; }
  }
  if (!best) return null;
  for (const v of best.vs) { const c = codeOf(path.resolve(base, String(v).replace('*', best.star))); if (c) return { file: c.file, via: 'paths', map: cfg }; }
  return null;
}
export function realCodeOf(spec, fromAbs, { reading, root = null } = {}) {
  if (broken('real-code')) return { fake: true, reason: 'LEAN_BREAK=real-code' };
  if (typeof spec !== 'string' || !spec) return { fake: true, reason: 'no specifier' };
  if (spec.startsWith('node:') || isBuiltin(spec)) return { fake: true, reason: 'a module of the runtime' };
  const inside = (f) => (root ? within(root, f) : true) && !installed(f);
  if (spec.startsWith('.') || path.isAbsolute(spec)) {
    const c = codeOf(path.resolve(path.dirname(fromAbs), spec));
    return c && inside(c.file) ? { file: c.file, via: c.beside ? 'beside-declaration' : 'relative', declared: false } : { fake: true, reason: `no file of the repository at '${spec}'` };
  }
  let r = reading; if (r === undefined) { try { r = environmentOf(fromAbs); } catch { r = null; } }
  // the repository's own maps only: the test configuration's alias, a package.json imports entry, the tsconfig's own
  // `paths` as its file writes them (lean's reading adds workspace paths of its own to the program's options: those are
  // not the repository's map, and the workspace step below reads the same packages by their manifests)
  let mapped = null;
  try { mapped = spec.startsWith('#') ? repositoryModule(fromAbs, spec, inside, r) : (r ? configAlias(r, spec, fromAbs) : null) ?? ownPaths(fromAbs, spec); } catch { mapped = null; }
  if (mapped?.file && inside(mapped.file)) { const c = codeOf(mapped.file); if (c && inside(c.file)) return { file: c.file, via: 'runner-map', declared: false }; }
  if (mapped?.reason) return { fake: true, reason: mapped.reason };
  const name = packageName(spec), declared = declaredAbove(fromAbs, name);
  let ws = null; try { ws = workspacePaths(path.dirname(fromAbs)); } catch { ws = null; }
  for (const [n, pdir] of ws?.packages ?? []) {
    if (n !== name) continue;
    const sub = spec === name ? '.' : `./${spec.slice(name.length + 1)}`;
    const hit = workspaceCode(pdir, sub);
    if (hit && inside(hit.file)) return { ...hit, declared };
    return { fake: true, reason: `the workspace package ${name} names no file of the repository for '${spec}'` };
  }
  let found = null; try { found = resolveFrom(spec, fromAbs, fileProjectOptions(fromAbs)).resolvedModule?.resolvedFileName ?? null; } catch { found = null; }
  if (found && inside(found)) { const c = codeOf(found); if (c && inside(c.file)) return { file: c.file, via: c.beside ? 'beside-declaration' : DECL.test(found) ? 'resolution' : 'resolution', declared }; }
  return { fake: true, reason: declared ? `a package the manifests declare, with no file of the repository` : `no file of the repository: a package of the environment` };
}
