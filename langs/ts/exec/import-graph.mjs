// (lane hs-env-kind) the import graph of a package as the observation reads it (lane w9cz, design/w9cz-inputs-from-observation.md):
// the test files whose imports reach a module (findTests), the package's source files (walk) and the compiler options its
// own project gives (optionsFor); moved here unchanged from observed.mjs, which re-exports them, so that the environment
// reading (environment.mjs: the kind of the tests that load a module) reads the same graph with no import of the observer
import fs from 'node:fs';
import path from 'node:path';
import { ts, loadProgramOptions, resolveFrom } from '../common.mjs';
import { projectConfigOf } from '../project-config.mjs';

const SRC = /\.(?:[cm]?[jt]sx?)$/;
const DECL = /\.d\.ts$/;
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.next', 'out', 'vendor', 'third_party', 'deps', '.lean', '.lean-run']); // vendored code and build output: no test of the repository's own lives there
const TEST_NAME = /(?:^|[._-])(?:test|tests|spec|specs)(?:[._-]|$)/i;
const TEST_DIRS = new Set(['test', 'tests', '__tests__', 'spec', 'specs']);
const IMPORT = /(?:\bimport\b[^'"`;]*?\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bexport\b[^'"`;]*?\bfrom\s*|^\s*import\s*)(['"])([^'"\n]+)\1/gm;
const MAX_FILES = 6000, MAX_DEPTH = 6;

export const isTestFile = (rel) => { const parts = rel.split('/'); const stem = parts.at(-1).replace(SRC, ''); return TEST_NAME.test(stem) || parts.slice(0, -1).some((d) => TEST_DIRS.has(d)); };
const stemOf = (file) => path.basename(file).replace(SRC, '');

// every source file under a folder (bounded), by its absolute path
export function walk(dir) {
  const out = [], todo = [dir];
  while (todo.length && out.length < MAX_FILES) {
    const cur = todo.pop();
    let entries; try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
    for (const e of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name) && !e.name.startsWith('.')) todo.push(path.join(cur, e.name)); }
      else if (e.isFile() && SRC.test(e.name) && !DECL.test(e.name)) out.push(path.join(cur, e.name));
    }
  }
  return out;
}
// the compiler options a file's own project gives (as new-unit.mjs runNew reads them), or lean's projectless ones
export function optionsFor(abs, project = true) {
  try {
    const config = project === false ? null : typeof project === 'string' ? projectConfigOf(abs, project) : projectConfigOf(abs);
    const options = loadProgramOptions(abs, config).options;
    if (config) {
      const raw = ts.readConfigFile(config, ts.sys.readFile);
      if (!raw.error) { const parsed = ts.parseJsonConfigFileContent(raw.config, ts.sys, path.dirname(config)); const base = parsed.options.baseUrl ?? parsed.options.pathsBasePath ?? path.dirname(config); options.paths ??= {}; for (const [key, targets] of Object.entries(parsed.options.paths ?? {})) options.paths[key] = targets.map((t) => path.resolve(base, t)); }
    }
    return options;
  } catch { return loadProgramOptions(abs, null).options; }
}
// a specifier resolved from a file: the project's own resolution, else the relative path with an extension or its index;
// an alias the repository declares in a file the checkout does not hold (a generated tsconfig) by the path suffix it
// names, when exactly one file of the walk ends with it (`bySuffix`)
function resolveSpec(spec, from, options, bySuffix = null) {
  spec = spec.split('?')[0];
  try { const r = resolveFrom(spec, from, options ?? {}).resolvedModule?.resolvedFileName; if (r) return path.resolve(r); } catch { /* the manual rule below */ }
  if (!spec.startsWith('.')) { const parts = spec.split('/'); const hits = bySuffix && parts.length >= 2 ? bySuffix(parts.slice(1).join('/')) : []; return hits.length === 1 ? hits[0] : null; }
  const at = path.resolve(path.dirname(from), spec);
  const tries = [at, ...['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.cjs', '.jsx'].map((e) => at + e), ...(SRC.test(at) ? ['.ts', '.tsx', '.mts', '.cts'].map((e) => at.replace(SRC, e)) : []), ...['.ts', '.tsx', '.js', '.mjs'].map((e) => path.join(at, 'index' + e))];
  for (const t of tries) { try { if (fs.statSync(t).isFile()) return t; } catch { /* next */ } }
  return null;
}
// the files of a walk by the path suffixes that name them: `a/b` names `…/a/b.ts`, `…/a/b/index.ts`; `a/b.js` names `…/a/b.ts`
function suffixIndex(files) {
  const keys = new Map(); const add = (k, f) => { if (!keys.has(k)) keys.set(k, []); keys.get(k).push(f); };
  for (const f of files) { const stem = f.replace(SRC, ''); add(stem, f); add(f, f); if (stem.endsWith('/index')) add(stem.slice(0, -6), f); }
  return (suffix) => { const s = suffix.replace(SRC, ''); const out = []; for (const [k, fs_] of keys) if (k === s || k.endsWith('/' + s)) out.push(...fs_); return [...new Set(out)]; };
}

// the test files whose imports reach any of `targets` (absolute paths of the unit's module: the candidate, the parent,
// the checkout's own copy), with the depth of the shortest chain (1: a direct import), and the PR's tests as given.
// A file is read as a possible importer only when its text names a target's stem (or its folder, for an index file):
// the texts are read once, the resolution runs on the matching specifiers alone. (lane hs-env-kind) `isTest`: which file
// is a test, where the walk stops (the observation's rule by default); `files`: the package's walk, when the caller holds it
export function findTests({ targets, prTests = [], options = null, root = null, isTest = isTestFile, files: given = null }) {
  const abs = targets.map((t) => path.resolve(t)).filter((t) => fs.existsSync(t));
  if (!abs.length) return { tests: [], scanned: 0, root: null };
  const base = root ?? packageDirOf(abs[0]);
  const files = given ?? walk(base), bySuffix = suffixIndex(files);
  const texts = new Map(); const textOf = (f) => { if (!texts.has(f)) { try { texts.set(f, fs.readFileSync(f, 'utf8')); } catch { texts.set(f, ''); } } return texts.get(f); };
  const keyOf = (f) => { const s = stemOf(f); return s === 'index' ? [s, path.basename(path.dirname(f))] : [s]; };
  const importersOf = (frontier) => { // the files whose imports resolve to a file of the frontier
    const keys = new Set(frontier.flatMap(keyOf)), set = new Set(frontier), out = new Map();
    for (const f of files) {
      if (set.has(f)) continue;
      const text = textOf(f); let hit = false;
      for (const k of keys) if (text.includes(k)) { hit = true; break; }
      if (!hit) continue;
      for (const m of text.matchAll(IMPORT)) {
        const spec = m[2]; if (![...keys].some((k) => spec.includes(k))) continue;
        const r = resolveSpec(spec, f, options, bySuffix); if (r && set.has(r)) { out.set(f, spec); break; }
      }
    }
    return out;
  };
  const seen = new Set(abs), found = new Map();
  let frontier = abs;
  for (let depth = 1; depth <= MAX_DEPTH && frontier.length; depth++) {
    const next = [];
    for (const [f] of importersOf(frontier)) {
      if (seen.has(f)) continue; seen.add(f);
      const rel = path.relative(base, f);
      if (isTest(rel)) found.set(f, { file: f, depth, pr: false }); else next.push(f);
    }
    frontier = next;
  }
  for (const t of prTests) { const f = path.resolve(t); if (!fs.existsSync(f)) continue; const e = found.get(f); if (e) e.pr = true; else found.set(f, { file: f, depth: 0, pr: true }); } // the PR's own tests: run whether or not their imports are followed here (depth 0: given)
  const tests = [...found.values()].sort((a, b) => a.depth - b.depth || (a.file < b.file ? -1 : 1));
  return { tests, scanned: files.length, root: base };
}
function packageDirOf(file) { let d = path.dirname(file); for (let i = 0; i < 12; i++) { if (fs.existsSync(path.join(d, 'package.json'))) return d; const up = path.dirname(d); if (up === d) break; d = up; } return path.dirname(file); }
