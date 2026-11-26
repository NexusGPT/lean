// (lane w9cy, design/w9cy-environment-from-test-setup.md) The environment a repository's own tests run in, read off
// the repository's files and nothing else: one reading per package, from the test configuration its runner reads.
//
// The repository states its environment in one place a test runner reads: `vitest.config.*` / `vite.config.*`
// (`test.environment`, `test.setupFiles`, `test.globals`, `test.alias`, `resolve.alias`, `define`, `test.env`,
// `test.projects`, a `vitest.workspace.*`), `jest.config.*` and the `jest` key of package.json (`testEnvironment`,
// `setupFiles`, `setupFilesAfterEnv`, `moduleNameMapper`, `globals`, `projects`), `.mocharc.*` (`require`), `node
// --test` (nothing), and a file's own docblock (`@vitest-environment`, `@jest-environment`). The checker's
// harness/test_detect.py finds the runner and its config per package (RUNNERS, related_command); `packageOf` below is
// the same rule inside lean: the nearest package.json declaring a runner (its `test` script calls it, a dependency
// names it, or its config file is beside it), and when that package only names the runner as a dependency, the
// nearest ancestor that runs it.
//
// A config file is code; it is READ, never run: a static evaluation of its text (`evaluate`) that follows literals,
// object spreads, `defineConfig(x)`, `defineConfig(() => x)`, `mergeConfig(a, b)`, `Object.assign`, module constants,
// `__dirname`, `import.meta.dirname`, `path.resolve/join`, `fileURLToPath(new URL(x, import.meta.url))`,
// `require.resolve`, `JSON.stringify`, and a relative import or require of another config file of the repository. A
// value it cannot read (a package's function, an environment variable, a plugin) is `{ $unread: <text> }` and the
// reading says so (`unread`), so the row is never a guess. Nothing here names a repository, a package or a global; the
// runners' own API names (`RUNNER_GLOBALS`) are the runner's, read only when the config declares its globals.
//
// What the reading holds (`environmentOf(file)`): { runner, config, kind, kindFrom, setup: [{ file, defines }],
// globals: { runner: [names], declared: { name: value } }, aliases: [{ key, target, from }], maps: { paths, imports,
// workspace }, packages: { declared, present, absent }, compiler: { config, target, lib, types }, env, unread }.
// How the sandbox uses it (exec/run.mjs sandbox, exec/repo-map.mjs, exec/new-unit.mjs loadCandidate):
//   1. the kind decides which host globals exist: under jsdom or happy-dom every host object lib.dom.d.ts declares
//      (`domNames`) is present (a fake of the world, lane w9co's typed fake when it lands); under node none of them
//      (as before); the globals the config declares with a value are set to it, the runner's globals (`globals: true`,
//      jest, mocha) are present as fakes. LEAN_BREAK=w9cy-environment-kind: the kind and the globals are not read.
//   2. the setup files are loaded in the sandbox before the unit's module, in the config's order, as the runner loads
//      them; a setup file that fails is recorded, never the unit's failure. LEAN_BREAK=w9cy-environment-setup: none.
//   3. the config's aliases are the loader's resolution (repo-map.mjs repositoryModule, beside tsconfig `paths` and the
//      package `imports` map). LEAN_BREAK=w9cy-environment-alias: the config's aliases are not read.
//   4. every pair row and NEW row names the reading (`bound.environment`). LEAN_BREAK=w9cy-environment-record: none.
// A file with no test configuration above it gets `{ runner: null, kind: 'node' }`: the sandbox's defaults as before.
import { urlOfPath, pathOfUrl } from './file-url.mjs'; // (lane m-world-restate, design/file-url.md)
import { fileURLToPath, pathToFileURL } from 'node:url'; // (lane m-world-restate) configUrl, configPath
import fs from 'node:fs';
import path from 'node:path';
import { ts, workspaceEntry } from '../common.mjs';
import { broken } from '../break.mjs'; import { runnersWith, runnerRow } from './runner-table.mjs'; // (lane m-reach) the runner dialect table
import { RENDERED } from '../components.mjs'; import { TEST_FILE_NAMES } from './conventions.mjs'; // (m-hard-ask, design/component-render.md); (lane m-reach) the conventions table
import { findTests, optionsFor, walk } from './import-graph.mjs'; // (lane hs-env-kind) the import graph the observation reads: the test files that load a module

// ----- the runners (harness/test_detect.py RUNNERS, RUNNER_SCRIPT, RUNNER_CONFIG) -----
export const RUNNERS = ['vitest', 'jest', 'mocha', 'node:test'];
const RUNNER_SCRIPT = { vitest: /(?<![\w@/-])vitest(?![\w-])/, jest: /(?<![\w@/-])jest(?![\w-])/, mocha: /(?<![\w@/-])mocha(?![\w-])/, 'node:test': /\bnode\b[^&|;]*\s--test\b/ };
// (m-go-kinds, runner-launchers) a launcher: a program (and subcommand) that starts one of RUNNERS with a selection of
// its own: `runner` it starts; `base` the config the launcher hands that runner, which the manifest's own key for the
// runner extends (react-scripts: Create React App's jest config, its documented roots and testMatch); `patterns` the
// flags whose values are the run's file globs (its operands; positional words are none); `valueFlags` flags that take a
// value. The rows are the launchers the 447's manifests name (launchers.out). LEAN_BREAK=runner-launchers: none
export const LAUNCHERS = [
  { word: 'react-scripts', sub: 'test', runner: 'jest', base: { roots: ['<rootDir>/src'], testMatch: ['<rootDir>/src/**/__tests__/**/*.{js,jsx,ts,tsx}', '<rootDir>/src/**/*.{spec,test}.{js,jsx,ts,tsx}'] }, positional: false },
  { word: 'borp', sub: null, runner: 'node:test', patterns: ['-p', '--pattern'], valueFlags: ['--timeout', '-t', '--concurrency', '-c', '--reporter', '-r', '--ignore', '-i', '--coverage-exclude', '-X'], positional: false },
  { word: 'ts-mocha', sub: null, runner: 'mocha', valueFlags: ['-p', '--project', '--paths'], positional: true },
];
// (m-hard-ask, design/command-wrappers.md) a wrapper: a program a test script puts before the runner's command word that
// starts that command under itself (a coverage wrapper, an environment setter), so what the script sets before the wrapper
// is the runner's own setting. `valueFlags`: its options that take a value (their value is no command word). The rows are
// the wrappers the stored records' failing scripts name and their kin; a word in no row is not read through.
// LEAN_BREAK=command-wrappers: no word is read through, as before
export const COMMAND_WRAPPERS = [
  { word: 'c8', valueFlags: ['-r', '--reporter', '-o', '--reports-dir', '--report-dir', '--temp-directory', '-n', '--include', '-x', '--exclude', '-e', '--extension', '--src', '--lines', '--functions', '--branches', '--statements'] },
  { word: 'nyc', valueFlags: ['-r', '--reporter', '--report-dir', '--temp-dir', '-n', '--include', '-x', '--exclude', '-e', '--extension', '-i', '--require', '--cwd'] },
  { word: 'cross-env', valueFlags: [] },
];
// the environment a runner's command takes from the words before it (ws[0..at)): its own assignments, and the assignments
// before each wrapper read through (the nearest wins). `unread`: a word that stands between an assignment and the runner
// and is neither an assignment, a wrapper nor a wrapper's option, where an assignment before it holds in its value the flag
// the runner's row reads for the module kind (runner-table esmFlag): a setting lean knows decides the form, and cannot tell
// whether it reaches the runner. Any other unknown word leaves the command read as before (the lead's word, 23 Nov)
function commandEnv(ws, at, runner) {
  const env = {}; let k = at - 1;
  for (; k >= 0 && /^[A-Za-z_][A-Za-z0-9_]*=/.test(ws[k]); k--) { const [n, ...v] = ws[k].split('='); env[n] ??= v.join('='); }
  if (broken('command-wrappers') || k < 0 || !ws.slice(0, k + 1).some((w) => /^[A-Za-z_][A-Za-z0-9_]*=/.test(w))) return { env };
  // read forward from the start: assignments, a wrapper and its options, up to the words already read
  const before = {}; let i = 0, unread = null;
  while (i <= k) {
    const w = ws[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) { const [n, ...v] = w.split('='); before[n] = v.join('='); i++; continue; }
    const row = COMMAND_WRAPPERS.find((x) => x.word === String(w).split('/').pop());
    if (!row) { unread = w; break; }
    i++;
    while (i <= k && String(ws[i]).startsWith('-')) { const f = ws[i++]; if (row.valueFlags.includes(f) && !f.includes('=') && i <= k) i++; }
  }
  if (unread !== null) { const flag = runnerRow(runner)?.esmFlag; return flag && Object.values(before).some((v) => words(v).includes(flag)) ? { env, unread: { word: unread, names: Object.keys(before) } } : { env }; }
  for (const [n, v] of Object.entries(before)) env[n] ??= v;
  return { env, through: ws.slice(0, k + 1).filter((w) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(w) && !String(w).startsWith('-')).filter((w) => COMMAND_WRAPPERS.some((x) => x.word === String(w).split('/').pop())) };
}
const launcherIn = (ws) => { if (broken('runner-launchers')) return null; for (let i = 0; i < ws.length; i++) { const w = String(ws[i]).split('/').pop(); const l = LAUNCHERS.find((x) => x.word === w && (!x.sub || ws[i + 1] === x.sub)); if (l) return { ...l, at: l.sub ? i + 1 : i }; } return null; };
export const launcherOf = (script) => { for (const part of String(script ?? '').split(/&&|\|\||;/)) { const l = launcherIn(words(part)); if (l) return l; } return null; };
const RUNNER_CONFIG = { vitest: ['vitest.config.', 'vitest.workspace.', 'vite.config.'], jest: ['jest.config.'], mocha: ['.mocharc'], 'node:test': [] };
const CONFIG_EXT = ['ts', 'mts', 'cts', 'js', 'mjs', 'cjs', 'json'];
// the runners' own global API, present in a test's realm when the config says so (vitest `globals: true`; jest unless
// `injectGlobals: false`; mocha always; node:test never): the runner's documented names, not a repository's
export const RUNNER_GLOBALS = {
  vitest: ['describe', 'it', 'test', 'suite', 'expect', 'vi', 'vitest', 'assert', 'chai', 'beforeAll', 'afterAll', 'beforeEach', 'afterEach', 'onTestFinished', 'onTestFailed'],
  jest: ['describe', 'it', 'test', 'expect', 'jest', 'beforeAll', 'afterAll', 'beforeEach', 'afterEach', 'xit', 'xtest', 'xdescribe', 'fit', 'fdescribe'],
  mocha: ['describe', 'it', 'test', 'context', 'specify', 'suite', 'before', 'after', 'beforeEach', 'afterEach', 'setup', 'teardown', 'suiteSetup', 'suiteTeardown', 'xit', 'xdescribe', 'xcontext', 'xspecify', 'run'],
  'node:test': [],
};
// (lane m-hard-survivors, design/runner-faults.md) the runners' own surface by name, whatever a configuration says: a
// global that RUNNER_GLOBALS names for some runner, or a member of a runner's package (RUNNER_PACKAGES). Lean's world
// seeds faults on the calls a unit asks of its world (fake.mjs faultDraw); a call of a runner's API (`describe`, `it`,
// playwright's `test.extend`) is the harness the test file is written against, never that world, so it never faults
// (n8n#41937: `fault: global:describe` before the test's own lines). The list lives here, beside the runners' globals.
// LEAN_BREAK=runner-faults: they fault as any call
export const RUNNER_PACKAGES = ['vitest', '@jest/globals', 'bun:test', 'node:test', 'qunit', 'mocha', '@playwright/test'];
const RUNNER_NAMES = new Set(Object.values(RUNNER_GLOBALS).flat());
export function runnerSurface(p) {
  if (broken('runner-faults')) return false;
  const g = /^global:([A-Za-z_$][\w$]*)(?:$|[.#(])/.exec(p);
  if (g) return RUNNER_NAMES.has(g[1]);
  const m = /^module:(.+)$/.exec(p);
  return !!m && RUNNER_PACKAGES.some((s) => m[1] === s || m[1].startsWith(`${s}.`) || m[1].startsWith(`${s}#`) || m[1].startsWith(`${s}(`));
}
const DOM_KINDS = new Set(['jsdom', 'happy-dom', 'browser']); // 'browser': vitest's browser mode (`test.browser.enabled`), a real browser
// (lane w9co2, design/w9co2-platform-by-environment.md) whether the environment holds the browser's objects (lane w9co's
// platform set, exec/fakes/web/index.mjs): under a browser kind the configuration states, never under node, a kind lean
// cannot read (a custom environment that names no browser base) or no configuration. LEAN_BREAK=w9co2-platform-by-kind:
// every environment holds them, as lane w9co had it
export const runnerHasPage = reading => !!reading && DOM_KINDS.has(reading.kind);
export const hostObjects = (reading) => broken('w9co2-platform-by-kind') || (!!reading && !broken('w9cy-environment-kind') && DOM_KINDS.has(reading.kind));

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const isFile = (f) => { try { return fs.statSync(f).isFile(); } catch { return false; } };
const isDir = (f) => { try { return fs.statSync(f).isDirectory(); } catch { return false; } };
const listDir = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
const text = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };

// ----- the package and its runner -----
const scriptsOf = (pj) => (pj && typeof pj.scripts === 'object' && pj.scripts ? pj.scripts : {});
const depsOf = (pj) => { const s = new Set(); for (const k of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) if (pj && pj[k] && typeof pj[k] === 'object') for (const n of Object.keys(pj[k])) s.add(n); return s; };
const configFilesAt = (dir, runner) => listDir(dir).filter((n) => RUNNER_CONFIG[runner].some((p) => n.startsWith(p)) && !/\.d\.ts$/.test(n)).sort();
// the runner a package folder declares (test_detect._runner_at): its `test` script first, then a dependency, a script or a config file
function runnerAt(dir) {
  const pj = readJson(path.join(dir, 'package.json'));
  if (!pj) return null;
  const scripts = scriptsOf(pj);
  const test = typeof scripts.test === 'string' ? scripts.test : '';
  for (const r of RUNNERS) if (RUNNER_SCRIPT[r].test(test)) return r;
  const launched = launcherOf(test); if (launched) return launched.runner; // (runner-launchers)
  const deps = depsOf(pj), texts = Object.values(scripts).filter((v) => typeof v === 'string').join(' ');
  for (const r of RUNNERS) if (deps.has(r) || RUNNER_SCRIPT[r].test(texts) || configFilesAt(dir, r).length) return r;
  if (pj.jest && typeof pj.jest === 'object') return 'jest';
  if (pj.mocha && typeof pj.mocha === 'object') return 'mocha';
  return null;
}
// whether the folder runs the runner itself (test_detect._runs): a script of its calls it, or its config file is beside its package.json
function runsAt(dir, runner) {
  const pj = readJson(path.join(dir, 'package.json'));
  if (!pj) return false;
  if (configFilesAt(dir, runner).length) return true;
  if (runner === 'jest' && pj.jest && typeof pj.jest === 'object') return true;
  if (runner === 'mocha' && pj.mocha && typeof pj.mocha === 'object') return true;
  return Object.values(scriptsOf(pj)).some((v) => typeof v === 'string' && (RUNNER_SCRIPT[runner].test(v) || launcherOf(v)?.runner === runner));
}
const ancestors = (file) => { const out = []; let d = path.dirname(path.resolve(file)); for (let i = 0; i < 24; i++) { out.push(d); const up = path.dirname(d); if (up === d) break; d = up; } return out; };
// the package folder whose runner tests the file, and the runner (test_detect.related_command's walk): null when none on the way to the root declares one
export function packageOf(file) {
  const chain = ancestors(file);
  for (let i = 0; i < chain.length; i++) {
    const r = runnerAt(chain[i]);
    if (!r) continue;
    const up = chain.slice(i).find((a) => runsAt(a, r));
    return { dir: up ?? chain[i], runner: r, declaredAt: chain[i] };
  }
  return null;
}
// the scripts of `test` and the ones it runs by `npm run x` (test_detect._script_chain), depth first, each once
function scriptChain(scripts, name = 'test', depth = 3) {
  const out = [], todo = [[name, 0]];
  while (todo.length) {
    const [n, k] = todo.shift(); const t = scripts[n];
    if (typeof t !== 'string' || out.some(([o]) => o === n)) continue;
    out.push([n, t]);
    if (k < depth) for (const m of [...t.matchAll(/\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?([\w:.-]+)/g)].map((x) => x[1])) if (m in scripts && m !== n) todo.push([m, k + 1]);
  }
  return out;
}
const words = (s) => s.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g)?.map((w) => w.replace(/^(["'])(.*)\1$/, '$2')) ?? [];
// the config the package's script names for the runner (`--config x`, `-c x`), and the variables it sets before it (`TZ=UTC vitest`)
function scriptConfig(dir, runner) {
  const scripts = scriptsOf(readJson(path.join(dir, 'package.json')));
  let wrapper = null;
  for (const [, t] of scriptChain(scripts)) {
    for (const part of t.split(/&&|\|\||;/)) {
      const ws = words(part);
      const at = ws.findIndex((w) => RUNNER_SCRIPT[runner].test(w) && !/^[A-Za-z_][A-Za-z0-9_]*=/.test(w));
      if (at < 0) {
        // `node <file>` whose file names the runner: the project's own wrapper, which picks the config (test_detect._wrapper)
        const m = /^\s*node\s+(?:--?[\w-]+(?:=\S+)?\s+)*(\S+\.[cm]?js)\b/.exec(part);
        if (m && !wrapper) { const f = path.resolve(dir, m[1]); if (isFile(f) && RUNNER_SCRIPT[runner].test(text(f) ?? '')) wrapper = path.relative(dir, f); }
        continue;
      }
      const env = {}; let k = at - 1;
      while (k >= 0 && ['npx', 'cross-env', 'exec', 'pnpm', 'yarn', 'bunx', 'dotenv'].includes(ws[k])) k--;
      while (k >= 0 && /^[A-Za-z_][A-Za-z0-9_]*=/.test(ws[k])) { const [n, ...v] = ws[k].split('='); env[n] ??= v.join('='); k--; }
      let config = null;
      for (let i = 0; i < ws.length; i++) { for (const flag of ['--config', '-c']) { if (ws[i] === flag && ws[i + 1]) config = ws[i + 1]; else if (ws[i].startsWith(flag + '=')) config = ws[i].slice(flag.length + 1); } }
      return { config: config ? path.resolve(dir, config) : null, env, wrapper: null };
    }
  }
  return { config: null, env: {}, wrapper };
}

// ----- (lane hs-runner-manifest, design/hs-runner-manifest.md) the repository's run of a file, read off a manifest -----
// A runner is named for a file by a manifest whose test script runs it: an ancestor's (packageOf, new-test.mjs runnerOf),
// and any manifest of the repository whose test script's command names the file by a path or a glob read from that
// manifest's folder (a tooling package beside the code it tests: `"test": "node --test ../../scripts/x/*.test.mjs"`), its
// flags kept (`--experimental-test-module-mocks`, `--import x`, a config file) since they change what a test may call.
// A command is read word by word (`words`): the runner's word (RUNNER_SCRIPT), the environment assignments before it
// (NODE_OPTIONS' words are flags too), and after it each flag (a known option's value with it) and each operand; `cd x &&`
// moves the folder the next command runs in. An operand names a file when it is the file, a folder holding it whose
// runner's default pattern names it, or a glob that matches it (`*`, `?`, `**`, `{a,b}`); a negated operand names none.
// The repository is the nearest folder holding `.git` or a workspace root (pnpm-workspace.yaml, a manifest's
// `workspaces`, lerna.json), and every package.json under it is read once per process, node_modules never, within
// MANIFEST_DIRS folders. Nothing here names a repository, a package or a runner's flag by its meaning.
const VALUE_FLAGS = new Set(['--import', '--require', '-r', '--loader', '--experimental-loader', '--conditions', '-C', '--env-file', '--test-name-pattern', '--test-skip-pattern', '--test-reporter', '--test-reporter-destination', '--test-concurrency', '--test-timeout', '--config', '-c', '--project', '--environment', '--reporter', '--root', '--rootDir', '--dir', '--testTimeout', '--timeout', '--spec', '--ui', '--file', '--extension']);
const RUNNER_WORD = { vitest: (w) => RUNNER_SCRIPT.vitest.test(w), jest: (w) => RUNNER_SCRIPT.jest.test(w), mocha: (w) => RUNNER_SCRIPT.mocha.test(w), 'node:test': (w) => /^(?:.*\/)?node$/.test(w) };
const SUBCOMMAND = new Set(['run', 'watch', 'related']); // vitest's
// a command's reading: { runner, words, at, env, flags, operands } when one of RUNNERS runs in it, else null
export function commandOf(part) {
  const ws = words(part);
  for (const r of RUNNERS) {
    if (!RUNNER_SCRIPT[r].test(part)) continue;
    const at = ws.findIndex((w, i) => RUNNER_WORD[r](w) && !/^[A-Za-z_][A-Za-z0-9_]*=/.test(w) && (r !== 'node:test' || ws.slice(i + 1).includes('--test')));
    if (at < 0) continue;
    const { env, unread, through } = commandEnv(ws, at, r); // (m-hard-ask, design/command-wrappers.md) through a wrapper
    const flags = [...words(env.NODE_OPTIONS ?? '')], operands = [];
    for (let i = at + 1; i < ws.length; i++) {
      const w = ws[i];
      if (w.startsWith('-')) { flags.push(w); if (VALUE_FLAGS.has(w) && ws[i + 1] !== undefined) flags.push(ws[++i]); continue; }
      if (i === at + 1 && r === 'vitest' && SUBCOMMAND.has(w)) continue;
      operands.push(w);
    }
    return { runner: r, words: ws, at, env, flags, operands, ...(unread ? { unread } : {}), ...(through?.length ? { through } : {}) };
  }
  // (runner-launchers) a launcher starts the runner: its pattern flags' values are the operands
  const l = launcherIn(ws);
  if (l) {
    const env = {}; for (let k = l.at - (l.sub ? 1 : 0) - 1; k >= 0 && /^[A-Za-z_][A-Za-z0-9_]*=/.test(ws[k]); k--) { const [n, ...v] = ws[k].split('='); env[n] ??= v.join('='); }
    const flags = [], operands = [];
    for (let i = l.at + 1; i < ws.length; i++) {
      const w = ws[i];
      if ((l.patterns ?? []).includes(w) && ws[i + 1] !== undefined) { operands.push(ws[++i]); continue; }
      if (w.startsWith('-')) { flags.push(w); if ((l.valueFlags ?? []).includes(w) && ws[i + 1] !== undefined) flags.push(ws[++i]); continue; }
      if (l.positional) operands.push(w);
    }
    return { runner: l.runner, words: ws, at: l.at, env, flags, operands, launcher: l.word };
  }
  return null;
}
// a glob read as a pattern of absolute paths, from the folder it is read in
const globRe = (dir, g) => {
  const abs = path.resolve(dir, g).split(path.sep).join('/');
  let re = '', depth = 0;
  for (let i = 0; i < abs.length; i++) {
    const ch = abs[i];
    if (ch === '*' && abs[i + 1] === '*') { i++; if (abs[i + 1] === '/') { i++; re += '(?:[^/]*/)*'; } else re += '.*'; }
    else if (ch === '*') re += '[^/]*';
    else if (ch === '?') re += '[^/]';
    else if (ch === '{') { depth++; re += '(?:'; }
    else if (ch === '}' && depth) { depth--; re += ')'; }
    else if (ch === ',' && depth) re += '|';
    else re += ch.replace(/[.+^$()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
};
// the file names a runner picks in a folder it is handed (node --test's documented patterns; vitest's, jest's and mocha's
// `.test.` / `.spec.` files and a `__tests__` or `test` folder's)
const DEFAULT_TEST = { 'node:test': (rel) => /(?:^|\/)(?:[^/]*[.\-_]test|test-[^/]*|test)\.[cm]?[jt]s$/.test(rel) || /(?:^|\/)test\//.test(rel), vitest: (rel) => /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(rel), jest: (rel) => /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(rel) || /(?:^|\/)__tests__\//.test(rel), mocha: (rel) => /(?:^|\/)test\//.test(rel) };
export function namesFile(operand, dir, runner, file) {
  if (operand.startsWith('!')) return false;
  const abs = path.resolve(file).split(path.sep).join('/');
  if (/[*?{]/.test(operand)) return globRe(dir, operand).test(abs);
  const at = path.resolve(dir, operand);
  if (at === path.resolve(file)) return true;
  const rel = path.relative(at, path.resolve(file)).split(path.sep).join('/');
  return isDir(at) && !rel.startsWith('..') && !path.isAbsolute(rel) && DEFAULT_TEST[runner](rel);
}
const WORKSPACE_ROOT = (d) => fs.existsSync(path.join(d, '.git')) || isFile(path.join(d, 'pnpm-workspace.yaml')) || isFile(path.join(d, 'lerna.json')) || !!readJson(path.join(d, 'package.json'))?.workspaces;
export const MANIFEST_DIRS = 40000;
const manifestsAt = new Map();
function manifestsUnder(root) {
  if (manifestsAt.has(root)) return manifestsAt.get(root);
  const out = [], todo = [root]; let seen = 0;
  while (todo.length && seen < MANIFEST_DIRS) {
    const d = todo.shift(); seen++;
    let ents; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      if (e.isDirectory() && e.name !== 'node_modules' && e.name !== '.git') todo.push(path.join(d, e.name));
      else if (e.isFile() && e.name === 'package.json') out.push(path.join(d, e.name));
    }
  }
  out.sort(); manifestsAt.set(root, out);
  return out;
}
// the scripts of a manifest that run its tests: `test`, `test:*`/`test-*`, each with the scripts it runs (scriptChain)
const testScripts = (scripts) => { const out = [], seen = new Set(); for (const n of Object.keys(scripts).filter((k) => /^test(?:$|[:_-])/.test(k)).sort((a, b) => (a === 'test' ? -1 : b === 'test' ? 1 : a < b ? -1 : 1))) for (const [m, t] of scriptChain(scripts, n)) if (!seen.has(m)) { seen.add(m); out.push([m, t]); } return out; };
// (lane hs-subpath-imports, design/hs-subpath-imports.md) a package manager's call of a script with args runs the script
// with the args appended to its text, so the command it runs is the script's last command and the args, read as one
// (`"node": "node --conditions c"`, `"test": "npm run node -- --test t"`: a node:test run with `--conditions c`). Each
// manager's rule: npm (`npm run x`, `npm test|t|start|stop|restart`) hands the script its positional args and every word
// after `--`, the dash words before `--` being npm's own options (docs.npmjs.com, npm run-script); pnpm and yarn (`run x`,
// or `x` when it is a script) hand it every word after the name; bun hands `bun run x` its args (`bun test` is bun's own
// runner, no script). A call with no args is x's own command, read where scriptChain reads x; each script is expanded once
// on a path. LEAN_BREAK=hs-subpath-imports-forward: the call's own words, as before (the script's name read as the
// runner's word)
const NPM_ALIASES = new Set(['test', 't', 'start', 'stop', 'restart']);
function forwardCall(part, scripts) {
  const ws = words(part);
  if (!ws.length) return null;
  const [pm, a, b] = ws;
  let name = null, rest = null;
  if (pm === 'npm') { if ((a === 'run' || a === 'run-script') && b) { name = b; rest = ws.slice(3); } else if (NPM_ALIASES.has(a)) { name = a === 't' ? 'test' : a; rest = ws.slice(2); } }
  else if (pm === 'pnpm' || pm === 'yarn') { if (a === 'run' && b) { name = b; rest = ws.slice(3); } else if (a && !a.startsWith('-')) { name = a; rest = ws.slice(2); } }
  else if (pm === 'bun') { if (a === 'run' && b) { name = b; rest = ws.slice(3); } }
  if (!name || typeof scripts[name] !== 'string' || !rest.length) return null;
  let args = rest;
  if (pm === 'npm') { const dd = rest.indexOf('--'); args = [...(dd < 0 ? rest : rest.slice(0, dd)).filter((w) => !w.startsWith('-')), ...(dd < 0 ? [] : rest.slice(dd + 1))]; }
  else if (args[0] === '--') args = args.slice(1);
  return args.length ? { name, args } : null;
}
const quoteWord = (w) => (/^[^\s"'&|;*?[\]{}$`\\]+$/.test(w) ? w : `'${w.replace(/'/g, `'\\''`)}'`);
function forwarded(part, scripts, seen = new Set()) {
  const call = broken('hs-subpath-imports-forward') || seen.size >= 3 ? null : forwardCall(part, scripts);
  if (!call || seen.has(call.name)) return [part];
  const parts = scripts[call.name].split(/&&|\|\||;/), last = parts.length - 1, on = new Set([...seen, call.name]);
  return parts.flatMap((p, i) => (i === last ? forwarded(`${p.trimEnd()} ${call.args.map(quoteWord).join(' ')}`, scripts, on) : [p]));
}
// each command of a manifest's test scripts, in order, with the folder it runs in
function commandsAt(manifest) {
  const dir = path.dirname(manifest), out = [], scripts = scriptsOf(readJson(manifest));
  for (const [name, t] of testScripts(scripts)) {
    let cwd = dir;
    for (const part of t.split(/&&|\|\||;/).flatMap((p) => forwarded(p, scripts))) {
      const cd = /^\s*cd\s+(\S+)\s*$/.exec(part); if (cd) { cwd = path.resolve(cwd, cd[1]); continue; }
      const c = commandOf(part); if (c) out.push({ ...c, script: name, command: part.trim(), cwd, manifest });
    }
  }
  return out;
}
// the run an ancestor's manifest names for its runner: the first command of its test scripts that runs it (or null)
export function ownRun(dir, runner) {
  const c = commandsAt(path.join(dir, 'package.json')).find((x) => x.runner === runner);
  return c ? runOf(c, 'ancestor') : null;
}
// (lane hs-subpath-imports, design/hs-subpath-imports.md) the conditions the repository's run of a file hands node's
// resolver (`--conditions x`, `--conditions=x`, `-C x`, NODE_OPTIONS' words too: nodejs.org/api/packages.html "Resolving
// user conditions"), which `imports` and `exports` read beside node's own: the first command of the test scripts of the
// nearest manifest at or above the file that holds one, inside the repository. [] when none passes any.
// LEAN_BREAK=hs-subpath-imports-conditions: none, as before
const conditionsAt = new Map();
export function runConditions(file) {
  if (broken('hs-subpath-imports-conditions')) return [];
  for (const d of ancestors(file)) {
    if (conditionsAt.has(d)) return conditionsAt.get(d);
    const m = path.join(d, 'package.json');
    const c = isFile(m) ? commandsAt(m)[0] : null;
    if (c || WORKSPACE_ROOT(d)) {
      const out = [];
      if (c) for (let i = 0; i < c.flags.length; i++) { const f = c.flags[i]; if (f === '--conditions' || f === '-C') { if (c.flags[i + 1] !== undefined) out.push(c.flags[++i]); } else if (/^(?:--conditions|-C)=/.test(f)) out.push(f.slice(f.indexOf('=') + 1)); }
      conditionsAt.set(d, out);
      return out;
    }
  }
  return [];
}
const runOf = (c, via) => ({ via, runner: c.runner, manifest: c.manifest, script: c.script, command: c.command, cwd: c.cwd, flags: c.flags });
// the repository's run that names `file` (the test lean writes): a manifest of the repository whose test command names
// it, the nearest manifest first (by folder depth from the file), or null. LEAN_BREAK=hs-runner-manifest-names: none
export function namingRun(file) {
  if (broken('hs-runner-manifest-names')) return null;
  const chain = ancestors(file), root = chain.find(WORKSPACE_ROOT);
  if (!root) return null;
  const found = [];
  for (const m of manifestsUnder(root)) for (const c of commandsAt(m)) if (c.operands.some((o) => namesFile(o, c.cwd, c.runner, file))) { found.push(c); break; }
  if (!found.length) return null;
  const rel = (m) => path.relative(path.dirname(m), path.resolve(file)).split(path.sep).length;
  found.sort((a, b) => rel(a.manifest) - rel(b.manifest) || (a.manifest < b.manifest ? -1 : 1));
  return runOf(found[0], 'names');
}
// a runner a test file beside the unit imports (the PR's own `<name>.test.mjs`, `<name>.spec.ts`, in the folder or its
// `__tests__`): node:test (its module mocks when the file calls `mock.module`, which node:test runs only with
// --experimental-test-module-mocks), vitest, jest's globals module. LEAN_BREAK=hs-runner-manifest-names: none
const IMPORTS_RUNNER = [['node:test', /(?:\bfrom\s*|\brequire\s*\(\s*|\bimport\s*\(\s*)['"]node:test['"]/], ['vitest', /(?:\bfrom\s*|\brequire\s*\(\s*)['"]vitest['"]/], ['jest', /(?:\bfrom\s*|\brequire\s*\(\s*)['"]@jest\/globals['"]/]];
export function siblingRun(file, name = file) {
  if (broken('hs-runner-manifest-names')) return null;
  for (const f of siblingTests(file, name)) {
    const t = text(f) ?? '';
    for (const [runner, re] of IMPORTS_RUNNER) if (re.test(t)) return { via: 'sibling', runner, manifest: null, script: null, command: null, cwd: null, flags: runner === 'node:test' && /\bmock\s*\.\s*module\s*\(/.test(t) ? ['--experimental-test-module-mocks'] : [], test: f };
  }
  return null;
}
// the repository's test files of a module by its name: `<name>.<x>.test|spec.<ext>` in its folder or the folder's
// `__tests__`, in name order (a test lean wrote, `.lean.test.`, is none of them). `name`: the module's repository name
export function siblingTests(file, name = file) {
  const dir = path.dirname(path.resolve(file)), base = path.basename(name, path.extname(name)), out = [];
  for (const d of [dir, path.join(dir, '__tests__')]) for (const n of listDir(d).sort()) {
    if (!n.startsWith(`${base}.`) || !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(n) || n.includes('.lean.test.')) continue;
    if (isFile(path.join(d, n))) out.push(path.join(d, n));
  }
  return out;
}

// (lane w9co2) a package no unit-test runner above reads may still state where its tests run: its `test` script (and
// the scripts it runs by `npm run x`) runs them in a browser page when it calls a runner whose tests run in one (karma,
// web-test-runner: the runners' own binaries, as RUNNER_SCRIPT names vitest's) or a script file of the repository that
// drives a browser to the test page (it imports a browser driver: puppeteer, playwright, selenium-webdriver,
// webdriverio). The kind is then 'browser', its source the script; else null (no kind: the sandbox defaults)
const BROWSER_RUNNER = /^(?:karma|wtr|web-test-runner)$/;
const BROWSER_DRIVER = /(?:\bfrom\s*|\brequire\s*\(\s*|\bimport\s*\(\s*)['"](?:puppeteer(?:-core)?|playwright(?:-core|-chromium|-firefox|-webkit)?|selenium-webdriver|webdriverio)['"]/;
export function browserScript(file) {
  for (const dir of ancestors(file)) {
    const pj = readJson(path.join(dir, 'package.json'));
    const scripts = scriptsOf(pj);
    if (typeof scripts.test !== 'string') { if (fs.existsSync(path.join(dir, '.git'))) break; continue; } // the nearest package that states a `test` script, inside the repository
    for (const [name, t] of scriptChain(scripts)) {
      for (const part of t.split(/&&|\|\||;/)) {
        const ws = words(part).filter((w) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(w) && !['npx', 'cross-env', 'exec', 'bunx', 'dotenv', '--'].includes(w));
        if (!ws.length) continue;
        const bin = path.basename(ws[0]);
        if (BROWSER_RUNNER.test(bin)) return { dir, from: `the ${name} script of ${path.relative(dir, path.join(dir, 'package.json'))} runs ${bin}` };
        if (bin === 'node') { const f = ws.slice(1).find((w) => !w.startsWith('-')); const abs = f ? path.resolve(dir, f) : null; if (abs && isFile(abs) && BROWSER_DRIVER.test(text(abs) ?? '')) return { dir, from: `the ${name} script of package.json runs ${path.relative(dir, abs)}, which drives a browser (${BROWSER_DRIVER.exec(text(abs))[0].replace(/^.*['"](.+)['"]$/, '$1')})` }; }
      }
    }
    return null;
  }
  return null;
}

// ----- the static evaluation of a config file -----
const UNREAD = Symbol('unread'), FN = Symbol('function');
const MAX_CALLS = 8; // nested calls of a config factory function the evaluation follows
export const unread = (why) => ({ [UNREAD]: true, $unread: why });
export const isUnread = (v) => !!v && typeof v === 'object' && v[UNREAD] === true;
const MAX_FILES = 12;
// (lane m-world-restate, design/m-world-test-root.md) a config's own URL as Node gives it (`import.meta.url`: the path
// percent-encoded, a space `%20`, a `#` `%23`) and a file URL read back as Node's fileURLToPath does (decoded): a
// checkout under a folder whose name holds such a character had its root read wrong (a `#` cut the URL at its fragment).
// LEAN_BREAK=m-world-config-url: the text joined and the URL's raw pathname, as before
const configUrl = (abs) => (broken('m-world-config-url') ? 'file://' + abs : urlOfPath(abs));
const configPath = (v) => (broken('m-world-config-url') ? path.resolve(new URL(v).pathname) : path.resolve(pathOfUrl(new URL(v))));
class Evaluator {
  constructor() { this.files = new Map(); this.unreads = []; }
  note(why) { if (this.unreads.length < 40 && !this.unreads.includes(why)) this.unreads.push(why); return unread(why); }
  // the exports of a config module: { default, named: {} }
  module(file) {
    const abs = path.resolve(file);
    if (this.files.has(abs)) return this.files.get(abs);
    if (this.files.size >= MAX_FILES) return { default: this.note(`more than ${MAX_FILES} config files followed`), named: {} };
    const out = { default: undefined, named: {} };
    this.files.set(abs, out);
    const src = text(abs);
    if (src === null) { out.default = this.note(`${path.basename(abs)} cannot be read`); return out; }
    if (/\.json$/.test(abs)) { try { out.default = JSON.parse(src); } catch { out.default = this.note(`${path.basename(abs)} is not JSON`); } return out; }
    if (/\.ya?ml$/.test(abs)) { out.default = yamlish(src); return out; }
    const sf = ts.createSourceFile(abs, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const scope = new Map(); // module bindings: name -> a thunk of its value
    const frames = []; // the parameter and local bindings of the config factory functions being called, innermost last
    const dir = path.dirname(abs);
    const self = this;
    const imports = new Map(); // local name -> { spec, member } (member: 'default', '*', or the export's name)
    // a binding into a map: a name, or an object pattern (each element from the value's member, its own default when the member is absent)
    const bindInto = (map, n, thunk) => { if (ts.isIdentifier(n)) map.set(n.text, thunk); else if (ts.isObjectBindingPattern(n)) for (const e of n.elements) { const key = (e.propertyName ?? e.name); if (ts.isIdentifier(key)) bindInto(map, e.name, () => { const v = thunk(); const got = v && typeof v === 'object' && !isUnread(v) ? v[key.text] : isUnread(v) ? v : undefined; return got === undefined && e.initializer ? evalNode(e.initializer) : got === undefined && v && typeof v === 'object' && !isUnread(v) ? undefined : got === undefined ? self.note(`destructured from an unread value`) : got; }); } };
    const bind = (n, thunk) => bindInto(scope, n, thunk);
    // a function value: unread where it stands (a plugin, a resolver), callable where the config calls it (a factory of
    // the repository's own: its parameters bound to the arguments, their defaults when absent, its returned object read)
    const fnValue = (node, name) => ({ [UNREAD]: true, $unread: `a function (${name})`, [FN]: (args) => callFn(node, args, name) });
    let callDepth = 0;
    const callFn = (node, args, name) => {
      if (callDepth >= MAX_CALLS) return self.note(`${name}: more than ${MAX_CALLS} nested calls`);
      const frame = new Map(); frames.push(frame); callDepth++;
      try {
        node.parameters.forEach((p, i) => { const v = args[i]; bindInto(frame, p.name, () => (v === undefined && p.initializer ? evalNode(p.initializer) : p.dotDotDotToken ? args.slice(i) : v)); });
        if (!node.body) return self.note(`${name} has no body`);
        if (!ts.isBlock(node.body)) return evalNode(node.body);
        for (const st of node.body.statements) if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) { const init = d.initializer; const local = new Map(); bindInto(local, d.name, () => evalNode(init)); for (const [k, t] of local) { let memo = null, done = false; frame.set(k, () => { if (!done) { done = true; memo = t(); } return memo; }); } }
        const NONE = Symbol('none');
        const firstReturn = (stmts) => { for (const st of stmts) { if (ts.isReturnStatement(st)) return evalNode(st.expression); if (ts.isBlock(st)) { const v = firstReturn(st.statements); if (v !== NONE) return v; } if (ts.isTryStatement(st)) { const v = firstReturn(st.tryBlock.statements); if (v !== NONE) return v; } if (ts.isIfStatement(st)) { const c = evalNode(st.expression); if (isUnread(c)) { self.note(`${name}: a branch on ${st.expression.getText(sf).slice(0, 40)} is not read`); continue; } const branch = c ? st.thenStatement : st.elseStatement; if (branch) { const v = firstReturn(ts.isBlock(branch) ? branch.statements : [branch]); if (v !== NONE) return v; } } } return NONE; };
        const ret = firstReturn(node.body.statements);
        return ret === NONE ? self.note(`${name}: a body with no return`) : ret;
      } finally { frames.pop(); callDepth--; }
    };
    const importedValue = (spec, member) => {
      if (spec.startsWith('.') || spec.startsWith('/')) {
        const f = resolveConfigImport(dir, spec);
        if (!f) return self.note(`'${spec}' names no file beside ${path.basename(abs)}`);
        const m = self.module(f);
        if (member === 'default') return m.default !== undefined ? m.default : (Object.keys(m.named).length ? m.named : self.note(`${path.basename(f)} has no default export`));
        if (member === '*') return { default: m.default, ...m.named };
        return Object.hasOwn(m.named, member) ? m.named[member] : self.note(`${path.basename(f)} does not export ${member}`);
      }
      let ws = null; try { ws = workspaceEntry(spec, abs); } catch { ws = null; } // a workspace package of the repository: its source, read as a config file is (n8n's @n8n/vitest-config)
      if (ws && isFile(ws)) { const m = self.module(ws); if (member === 'default') return m.default !== undefined ? m.default : m.named; if (member === '*') return { default: m.default, ...m.named }; return Object.hasOwn(m.named, member) ? m.named[member] : self.note(`${path.relative(dir, ws)} does not export ${member}`); }
      return self.note(`'${spec}' is a package: its ${member === 'default' ? 'default export' : member === '*' ? 'namespace' : member} is not read`);
    };
    const evalNode = (n) => {
      if (!n) return undefined;
      if (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression(n) || ts.isTypeAssertionExpression(n) || ts.isNonNullExpression(n)) return evalNode(n.expression);
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
      if (ts.isNumericLiteral(n)) return Number(n.text);
      if (n.kind === ts.SyntaxKind.TrueKeyword) return true;
      if (n.kind === ts.SyntaxKind.FalseKeyword) return false;
      if (n.kind === ts.SyntaxKind.NullKeyword) return null;
      if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(n.operand)) return -Number(n.operand.text);
      if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.ExclamationToken) { const v = evalNode(n.operand); return isUnread(v) ? v : !v; }
      if (ts.isTemplateExpression(n)) { let s = n.head.text; for (const sp of n.templateSpans) { const v = evalNode(sp.expression); if (isUnread(v)) return v; s += String(v) + sp.literal.text; } return s; }
      if (ts.isRegularExpressionLiteral(n)) { const m = /^\/(.*)\/([a-z]*)$/s.exec(n.text); try { return new RegExp(m[1], m[2]); } catch { return this.note(`the pattern ${n.text} does not parse`); } }
      if (ts.isArrayLiteralExpression(n)) { const out = []; for (const e of n.elements) { if (ts.isSpreadElement(e)) { const v = evalNode(e.expression); if (Array.isArray(v)) out.push(...v); else out.push(isUnread(v) ? v : this.note(`spread of ${e.expression.getText(sf).slice(0, 60)}`)); } else if (ts.isOmittedExpression(e)) out.push(undefined); else out.push(evalNode(e)); } return out; }
      if (ts.isObjectLiteralExpression(n)) {
        const out = {};
        for (const p of n.properties) {
          if (ts.isSpreadAssignment(p)) { const v = evalNode(p.expression); if (v && typeof v === 'object' && !isUnread(v) && !Array.isArray(v)) Object.assign(out, v); else out[`$spread:${p.expression.getText(sf).slice(0, 60)}`] = isUnread(v) ? v : this.note(`spread of ${p.expression.getText(sf).slice(0, 60)}`); continue; }
          const key = p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) || ts.isNumericLiteral(p.name)) ? p.name.text : p.name && ts.isComputedPropertyName(p.name) ? evalNode(p.name.expression) : null;
          if (key === null || key === undefined || isUnread(key)) continue;
          if (ts.isPropertyAssignment(p)) out[key] = evalNode(p.initializer);
          else if (ts.isShorthandPropertyAssignment(p)) out[key] = evalNode(p.name);
          else if (ts.isMethodDeclaration(p) || ts.isGetAccessor(p)) out[key] = this.note(`${key} is a function`);
        }
        return out;
      }
      if (ts.isIdentifier(n)) {
        if (n.text === '__dirname') return dir;
        if (n.text === '__filename') return abs;
        if (n.text === 'undefined') return undefined;
        for (let i = frames.length - 1; i >= 0; i--) if (frames[i].has(n.text)) return frames[i].get(n.text)();
        if (scope.has(n.text)) return scope.get(n.text)();
        if (imports.has(n.text)) { const { spec, member } = imports.get(n.text); return importedValue(spec, member); }
        return this.note(`\`${n.text}\` is not a binding of ${path.basename(abs)}`);
      }
      if (ts.isPropertyAccessExpression(n) || (ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression))) {
        const name = ts.isPropertyAccessExpression(n) ? n.name.text : n.argumentExpression.text;
        if (ts.isMetaProperty(n.expression) && n.expression.name.text === 'meta') return name === 'dirname' ? dir : name === 'filename' ? abs : name === 'url' ? configUrl(abs) : this.note(`import.meta.${name}`);
        if (ts.isIdentifier(n.expression) && n.expression.text === 'process' && name === 'env') return this.note('process.env');
        const o = evalNode(n.expression);
        if (isUnread(o)) return o;
        if (o && typeof o === 'object' && Object.hasOwn(o, name)) return o[name];
        if (typeof o === 'string' && name === 'length') return o.length;
        return this.note(`${n.getText(sf).slice(0, 60)} is not read`);
      }
      if (ts.isConditionalExpression(n)) { const c = evalNode(n.condition); if (isUnread(c)) return c; return evalNode(c ? n.whenTrue : n.whenFalse); }
      if (ts.isBinaryExpression(n)) {
        const k = n.operatorToken.kind;
        if (k === ts.SyntaxKind.PlusToken) { const a = evalNode(n.left), b = evalNode(n.right); if (isUnread(a)) return a; if (isUnread(b)) return b; return a + b; }
        if (k === ts.SyntaxKind.QuestionQuestionToken || k === ts.SyntaxKind.BarBarToken) { const a = evalNode(n.left); if (isUnread(a)) return a; return (k === ts.SyntaxKind.QuestionQuestionToken ? a != null : a) ? a : evalNode(n.right); }
        if (k === ts.SyntaxKind.AmpersandAmpersandToken) { const a = evalNode(n.left); if (isUnread(a)) return a; return a ? evalNode(n.right) : a; }
        if (k === ts.SyntaxKind.EqualsEqualsEqualsToken || k === ts.SyntaxKind.ExclamationEqualsEqualsToken) { const a = evalNode(n.left), b = evalNode(n.right); if (isUnread(a)) return a; if (isUnread(b)) return b; return (a === b) === (k === ts.SyntaxKind.EqualsEqualsEqualsToken); }
        return this.note(`${n.getText(sf).slice(0, 60)}`);
      }
      if (ts.isArrowFunction(n) || ts.isFunctionExpression(n)) return fnValue(n, n.getText(sf).slice(0, 40).replace(/\s+/g, ' ')); // a value that is a function: unread where it stands, callable where a config calls it
      if (ts.isAwaitExpression(n)) return evalNode(n.expression);
      if (ts.isNewExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'URL' && n.arguments?.length === 2) { const a = evalNode(n.arguments[0]), b = evalNode(n.arguments[1]); if (isUnread(a)) return a; if (isUnread(b)) return b; try { return new URL(String(a), String(b)).href; } catch { return this.note(`new URL(${String(a).slice(0, 40)})`); } }
      if (ts.isCallExpression(n)) return evalCall(n);
      return this.note(`${n.getText(sf).slice(0, 60)}`);
    };
    // a config factory (`defineConfig(() => ({...}))`, `module.exports = async () => ({...})`): its returned object (an
    // expression body, or the one `return` of its block, the block's constants bound); any other value as it is
    const factory = (n) => {
      while (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isSatisfiesExpression(n)) n = n.expression;
      if (!ts.isArrowFunction(n) && !ts.isFunctionExpression(n)) { const v = evalNode(n); return v && v[FN] ? v[FN]([unread('the runner\'s argument')]) : v; }
      if (ts.isBlock(n.body)) { const ret = n.body.statements.find((s) => ts.isReturnStatement(s)); for (const s of n.body.statements) if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) bind(d.name, () => evalNode(d.initializer)); return ret ? evalNode(ret.expression) : this.note('a function body with no return'); }
      return evalNode(n.body);
    };
    const callee = (n) => (ts.isPropertyAccessExpression(n.expression) ? `${ts.isIdentifier(n.expression.expression) ? n.expression.expression.text : '?'}.${n.expression.name.text}` : ts.isIdentifier(n.expression) ? n.expression.text : null);
    const CONFIG_WRAPPERS = new Set(['defineConfig', 'defineProject', 'defineWorkspace', 'mergeConfig', 'defineVitestConfig', 'defineViteConfig']);
    const evalCall = (n) => {
      const c = callee(n), args = n.arguments;
      const argv = () => args.map((a) => evalNode(a));
      if (c === 'require' && args.length === 1) { const s = evalNode(args[0]); return isUnread(s) ? s : importedValue(String(s), 'default'); }
      if (c === 'require.resolve' && args.length >= 1) { const s = evalNode(args[0]); if (isUnread(s)) return s; const f = String(s).startsWith('.') ? resolveConfigImport(dir, String(s)) : null; return f ?? (String(s).startsWith('.') ? this.note(`require.resolve('${s}') names no file`) : this.note(`require.resolve('${s}'): a package`)); }
      if (c && /^(?:path\.)?(?:resolve|join)$/.test(c) && (c.startsWith('path.') || (imports.get(c)?.spec === 'path' || imports.get(c)?.spec === 'node:path'))) { const v = argv(); const u = v.find(isUnread); if (u) return u; return (c.endsWith('resolve') ? path.resolve : path.join)(...v.map(String)); }
      // (lane m-world-restate, design/m-world-test-root.md) path.dirname and path.normalize, pure of the text they are handed as
      // resolve and join are: `resolve(dirname(fileURLToPath(import.meta.url)), '..')`, a config's own folder's parent.
      // LEAN_BREAK=m-world-test-root: a call lean does not read, as before
      if (c && /^(?:path\.)?(?:dirname|normalize)$/.test(c) && !broken('m-world-test-root') && (c.startsWith('path.') || (imports.get(c)?.spec === 'path' || imports.get(c)?.spec === 'node:path'))) { const v = argv(); const u = v.find(isUnread); if (u) return u; return (c.endsWith('dirname') ? path.dirname : path.normalize)(String(v[0])); }
      if (c === 'fileURLToPath' || c === 'url.fileURLToPath') { const v = evalNode(args[0]); if (isUnread(v)) return v; try { return configPath(String(v)); } catch { return this.note(`fileURLToPath(${String(v).slice(0, 40)})`); } }
      if (c === 'JSON.stringify' && args.length >= 1) { const v = evalNode(args[0]); return isUnread(v) ? v : JSON.stringify(v); }
      if (c === 'JSON.parse' && args.length === 1) { const v = evalNode(args[0]); if (isUnread(v)) return v; try { return JSON.parse(String(v)); } catch { return this.note('JSON.parse of a text that is not JSON'); } }
      if (c === 'Object.assign' || c === 'Object.freeze') { const v = argv(); const out = {}; for (const x of v) { if (x && typeof x === 'object' && !isUnread(x)) Object.assign(out, x); else if (c === 'Object.assign') out[`$spread:${v.indexOf(x)}`] = isUnread(x) ? x : this.note('Object.assign of a non-object'); } return c === 'Object.freeze' ? (v[0] ?? out) : out; }
      if (c && (CONFIG_WRAPPERS.has(c) || CONFIG_WRAPPERS.has(c.split('.').pop()))) {
        const name = c.split('.').pop();
        if (name === 'mergeConfig') { const v = args.map((a) => factory(a)); return v.slice(1).reduce((a, b) => mergeConfigs(a, b, this), v[0]); }
        return args[0] ? factory(args[0]) : this.note(`${name}() with no argument`);
      }
      const head = c ? c.split('.')[0] : null;
      const bound = head && (frames.some((f) => f.has(head)) || scope.has(head) || (imports.has(head) && (imports.get(head).spec.startsWith('.') || (() => { try { return !!workspaceEntry(imports.get(head).spec, abs); } catch { return false; } })())));
      if (bound) { const f = evalNode(n.expression); if (f && f[FN]) return f[FN](argv()); if (isUnread(f)) return f; return this.note(`a call of ${c}: not a function the reading holds`); }
      if (c && imports.has(head)) return this.note(`a call of ${c} from '${imports.get(head).spec}'`);
      return this.note(`a call of ${n.expression.getText(sf).slice(0, 40)}`);
    };
    // the module's bindings and exports
    for (const st of sf.statements) {
      if (ts.isImportDeclaration(st) && ts.isStringLiteralLike(st.moduleSpecifier) && st.importClause) {
        const spec = st.moduleSpecifier.text, c = st.importClause;
        if (c.name) imports.set(c.name.text, { spec, member: 'default' });
        if (c.namedBindings && ts.isNamespaceImport(c.namedBindings)) imports.set(c.namedBindings.name.text, { spec, member: '*' });
        if (c.namedBindings && ts.isNamedImports(c.namedBindings)) for (const e of c.namedBindings.elements) imports.set(e.name.text, { spec, member: (e.propertyName ?? e.name).text });
      }
      if (ts.isImportEqualsDeclaration(st) && ts.isExternalModuleReference(st.moduleReference) && ts.isStringLiteralLike(st.moduleReference.expression)) imports.set(st.name.text, { spec: st.moduleReference.expression.text, member: 'default' });
      if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) { const init = d.initializer; bind(d.name, () => { if (!init) return undefined; if (ts.isCallExpression(init) && callee(init) === 'require' && init.arguments[0] && ts.isStringLiteralLike(init.arguments[0])) return importedValue(init.arguments[0].text, 'default'); return evalNode(init); }); }
      if (ts.isFunctionDeclaration(st) && st.name) { const fn = st; scope.set(st.name.text, () => fnValue(fn, fn.name.text)); if (st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) out.named[st.name.text] = fnValue(fn, fn.name.text); }
    }
    const memo = new Map(); // a binding is evaluated once; a binding that reads itself is unread
    for (const [k, thunk] of scope) scope.set(k, () => { if (!memo.has(k)) { memo.set(k, unread(`\`${k}\` reads itself`)); memo.set(k, thunk()); } return memo.get(k); });
    for (const st of sf.statements) {
      if (ts.isExportAssignment(st)) out.default = factory(st.expression);
      else if (ts.isVariableStatement(st) && st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) { for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) out.named[d.name.text] = scope.get(d.name.text)?.(); }
      else if (ts.isExportDeclaration(st) && st.exportClause && ts.isNamedExports(st.exportClause) && !st.moduleSpecifier) { for (const e of st.exportClause.elements) { const local = (e.propertyName ?? e.name).text; out.named[e.name.text] = scope.has(local) ? scope.get(local)() : imports.has(local) ? importedValue(imports.get(local).spec, imports.get(local).member) : this.note(`export ${local}`); } }
      else if (ts.isExpressionStatement(st) && ts.isBinaryExpression(st.expression) && st.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
        const l = st.expression.left;
        if (ts.isPropertyAccessExpression(l) && ts.isIdentifier(l.expression) && l.expression.text === 'module' && l.name.text === 'exports') out.default = factory(st.expression.right);
        else if (ts.isPropertyAccessExpression(l) && ts.isPropertyAccessExpression(l.expression) && ts.isIdentifier(l.expression.expression) && l.expression.expression.text === 'module' && l.expression.name.text === 'exports') out.named[l.name.text] = evalNode(st.expression.right);
        else if (ts.isPropertyAccessExpression(l) && ts.isIdentifier(l.expression) && l.expression.text === 'exports') out.named[l.name.text] = evalNode(st.expression.right);
      }
    }
    return out;
  }
}
// one config file read on its own (the census, a test): its default export, its named exports, what was unread
export function readConfig(file) { const ev = new Evaluator(); const m = ev.module(file); return { default: m.default, named: m.named, unread: ev.unreads }; }
// vite's mergeConfig: objects deep-merged, arrays concatenated, the right side's scalars win
function mergeConfigs(a, b, ev) {
  if (isUnread(a) && isUnread(b)) return a;
  if (isUnread(a)) return { ...b, '$merged-with': a };
  if (isUnread(b)) return { ...a, '$merged-with': b };
  if (Array.isArray(a) && Array.isArray(b)) return [...a, ...b];
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) { const out = { ...a }; for (const [k, v] of Object.entries(b)) out[k] = k in out ? mergeConfigs(out[k], v, ev) : v; return out; }
  return b === undefined ? a : b;
}
const yamlish = (src) => { const out = {}; for (const line of src.split('\n')) { const m = /^([\w-]+):\s*(.*)$/.exec(line); if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, ''); } return out; }; // a flat .mocharc.yml: key: value lines
export function resolveConfigImport(dir, spec) {
  const base = path.resolve(dir, spec);
  const cands = [base, ...['.ts', '.mts', '.cts', '.js', '.mjs', '.cjs', '.json'].map((e) => base + e), ...['.ts', '.js', '.mjs', '.cjs'].map((e) => path.join(base, 'index' + e))];
  if (/\.[cm]?js$/.test(base)) for (const e of ['.ts', '.tsx', '.mts', '.cts']) cands.push(base.replace(/\.[cm]?js$/, e));
  return cands.find(isFile) ?? null;
}

// ----- the reading of a config -----
const str = (v) => (typeof v === 'string' ? v : null);
const list = (v) => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const configFileFor = (dir, runner, named) => {
  if (named) return isFile(named) ? named : null;
  const files = configFilesAt(dir, runner);
  const order = (n) => (n.startsWith('vitest.config.') ? 0 : n.startsWith('vitest.workspace.') ? 1 : n.startsWith('vite.config.') ? 2 : n.startsWith('jest.config.') ? 0 : 3) * 10 + CONFIG_EXT.indexOf(n.split('.').pop());
  const own = files.filter((n) => RUNNER_CONFIG[runner].some((p) => n === p + n.slice(p.length) && /^[^.]+$/.test(n.slice(p.length)) || (runner === 'mocha' && n.startsWith('.mocharc')))).sort((a, b) => order(a) - order(b)); // vitest.config.ts, never vitest.config.integration.ts
  return own.length ? path.join(dir, own[0]) : null;
};
// the setup files a config names, as paths: `<rootDir>` is jest's root, a relative name is from the config's folder, a bare name a package (recorded as such)
function setupPaths(values, dir, rootDir, ev) {
  const out = [];
  for (const v of list(values)) {
    if (isUnread(v)) { out.push({ file: null, unread: v.$unread }); continue; }
    if (typeof v !== 'string') continue;
    const s = v.replace(/<rootDir>/g, rootDir);
    if (s.startsWith('.') || path.isAbsolute(s)) { const f = resolveConfigImport(dir, s) ?? (isFile(path.resolve(dir, s)) ? path.resolve(dir, s) : null); out.push(f ? { file: f } : { file: null, missing: s }); }
    else out.push({ file: null, package: s });
  }
  return out;
}
// the names a setup file defines on the global object, by reading its text: `globalThis.X =`, `global.X =`, `window.X =`,
// `self.X =`, `Object.defineProperty(globalThis, 'X', ...)`, `Object.assign(globalThis, { X })`, `vi.stubGlobal('X', ...)`
export function setupDefines(file) {
  const src = text(file); if (src === null) return [];
  const out = new Set();
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const isGlobalObject = (n) => { while (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n) || ts.isTypeAssertionExpression(n)) n = n.expression; return ts.isIdentifier(n) && ['globalThis', 'global', 'window', 'self'].includes(n.text); };
  const walk = (n) => {
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
      const l = n.left;
      if (ts.isPropertyAccessExpression(l) && isGlobalObject(l.expression)) out.add(l.name.text);
      if (ts.isElementAccessExpression(l) && isGlobalObject(l.expression) && ts.isStringLiteralLike(l.argumentExpression)) out.add(l.argumentExpression.text);
    }
    if (ts.isCallExpression(n)) {
      const c = n.expression;
      if (ts.isPropertyAccessExpression(c) && ts.isIdentifier(c.expression) && c.expression.text === 'Object' && (c.name.text === 'defineProperty') && n.arguments.length >= 2 && isGlobalObject(n.arguments[0]) && ts.isStringLiteralLike(n.arguments[1])) out.add(n.arguments[1].text);
      if (ts.isPropertyAccessExpression(c) && ts.isIdentifier(c.expression) && c.expression.text === 'Object' && (c.name.text === 'defineProperties' || c.name.text === 'assign') && n.arguments.length >= 2 && isGlobalObject(n.arguments[0])) for (const a of n.arguments.slice(1)) if (ts.isObjectLiteralExpression(a)) for (const p of a.properties) if (p.name && (ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name))) out.add(p.name.text);
      if (ts.isPropertyAccessExpression(c) && c.name.text === 'stubGlobal' && n.arguments.length >= 1 && ts.isStringLiteralLike(n.arguments[0])) out.add(n.arguments[0].text);
    }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return [...out];
}
// a file's own environment docblock (`@vitest-environment jsdom`, `@jest-environment jsdom`), vitest's and jest's per-file rule
export function docblockKind(file, own = null) {
  const src = own ?? text(file); if (src === null) return null; // `own`: the file's text when lean holds it in memory (a proposed test's virtual file)
  const head = src.slice(0, 2000);
  const m = /@(?:vitest|jest)-environment\s+([\w-]+)/.exec(head);
  return m ? m[1] : null;
}
// the environment a custom environment file provides (jest `testEnvironment: '<rootDir>/scripts/jest/X'`): what its own imports say
function customKind(file) {
  const src = text(file); if (src === null) return 'custom';
  if (/jest-environment-jsdom|from ['"]jsdom['"]|require\(['"]jsdom['"]\)/.test(src)) return 'jsdom';
  if (/happy-dom/.test(src)) return 'happy-dom';
  if (/jest-environment-node/.test(src)) return 'node';
  return 'custom';
}
// a jest testEnvironment value as a kind: a name of jest's own environments, a package named for jsdom or happy-dom, or a
// file of the repository read for the environment it extends (customKind)
function jestKind(te, rootDir, cdir, dir, config) {
  const t = te.replace(/<rootDir>/g, rootDir), from = `testEnvironment of ${rel(dir, config)}`;
  if (/^(node|jsdom|happy-dom)$/.test(t) || /^jest-environment-(node|jsdom)$/.test(t)) return { kind: t.replace(/^jest-environment-/, ''), from };
  if (/happy-dom/.test(t)) return { kind: 'happy-dom', from };
  if (/jsdom/.test(t)) return { kind: 'jsdom', from };
  const f = (t.startsWith('.') || path.isAbsolute(t)) ? (resolveConfigImport(cdir, t) ?? null) : null;
  return { kind: f ? customKind(f) : 'custom', from: `testEnvironment ${te} of ${rel(dir, config)}${f ? ` (${rel(dir, f)})` : ''}` };
}
const aliasRows = (alias, from, dir) => {
  const out = [];
  const target = (t) => (typeof t === 'string' ? (t.startsWith('.') ? path.resolve(dir, t) : t) : isUnread(t) ? null : null);
  if (Array.isArray(alias)) { for (const a of alias) { if (!a || typeof a !== 'object' || isUnread(a)) continue; const t = target(a.replacement); if (a.find !== undefined && t) out.push({ key: a.find instanceof RegExp ? a.find.toString() : String(a.find), target: t, from, regex: a.find instanceof RegExp }); else if (a.find !== undefined) out.push({ key: String(a.find), target: null, from, unread: isUnread(a.replacement) ? a.replacement.$unread : 'a customResolver or no replacement' }); } }
  else if (alias && typeof alias === 'object' && !isUnread(alias)) for (const [k, v] of Object.entries(alias)) { if (k.startsWith('$')) continue; const t = target(v); out.push(t ? { key: k, target: t, from } : { key: k, target: null, from, unread: isUnread(v) ? v.$unread : 'not a path' }); }
  return out;
};
// a config's `test` block for vitest (the root's `test`, or the project's under `projects`/a workspace that holds the file)
function vitestBlock(cfg, file, ev, dir) {
  if (!cfg || typeof cfg !== 'object' || isUnread(cfg)) return { test: {}, root: cfg };
  if (Array.isArray(cfg)) return { test: {}, root: {}, projects: cfg }; // defineWorkspace([...])
  const test = cfg.test && typeof cfg.test === 'object' && !isUnread(cfg.test) ? cfg.test : {};
  return { test, root: cfg, projects: Array.isArray(test.projects) ? test.projects : Array.isArray(cfg.projects) ? cfg.projects : null };
}
// the project of a workspace or `projects` list that holds the file: a config file path, a folder, a glob of either, or an inline object
function projectFor(projects, file, dir, ev) {
  const fileDir = path.dirname(file);
  let best = null;
  for (const p of projects) {
    if (isUnread(p)) continue;
    if (typeof p === 'string') {
      const pat = p.replace(/<rootDir>/g, dir);
      for (const f of globFiles(dir, pat, fileDir)) { const pd = isDir(f) ? f : path.dirname(f); if ((fileDir + path.sep).startsWith(pd + path.sep) && (!best || pd.length > best.dir.length)) best = { dir: pd, config: isDir(f) ? configFileFor(f, 'vitest', null) ?? configFileFor(f, 'jest', null) : f }; }
    } else if (p && typeof p === 'object') {
      const root = str(p.root) ?? str(p.rootDir) ?? str(p.test?.root) ?? dir;
      const pd = path.resolve(dir, root);
      if ((fileDir + path.sep).startsWith(pd + path.sep) && (!best || pd.length >= best.dir.length)) best = { dir: pd, inline: p };
    }
  }
  return best;
}
// the files a glob names under `dir`: `*` within a segment, `**` across segments, `{a,b}` alternatives; a plain path as
// itself. `within`: only the folders on the way to that folder are entered (the project holding a file lies on its path)
function globFiles(dir, pattern, within = null) {
  const abs = path.isAbsolute(pattern) ? pattern : path.resolve(dir, pattern);
  if (!/[*{?]/.test(abs)) return isFile(abs) || isDir(abs) ? [abs] : [];
  const segs = abs.split(path.sep).filter(Boolean);
  const re = (s) => new RegExp('^' + s.replace(/[.+^$()|[\]\\]/g, '\\$&').replace(/\{([^}]*)\}/g, (m, alts) => `(?:${alts.split(',').join('|')})`).replace(/\*/g, '[^/]*').replace(/\?/g, '.') + '$');
  const onPath = (d) => !within || within === d || within.startsWith(d + path.sep);
  let cur = [path.sep];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i], next = [];
    const last = i === segs.length - 1;
    for (const c of cur) {
      if (s === '**') { const walk = (d, depth) => { next.push(d); if (depth > 8) return; for (const n of listDir(d)) { const p = path.join(d, n); if (n !== 'node_modules' && n !== '.git' && onPath(p) && isDir(p)) walk(p, depth + 1); } }; walk(c, 0); }
      else if (!/[*{?]/.test(s)) { const p = path.join(c, s); if ((last && isFile(p)) || (isDir(p) && (last || onPath(p)))) next.push(p); }
      else { const r = re(s); for (const n of listDir(c)) { const p = path.join(c, n); if (r.test(n) && n !== 'node_modules' && (last ? isFile(p) || isDir(p) : isDir(p) && onPath(p))) next.push(p); } }
    }
    cur = [...new Set(next)];
    if (cur.length > 2000) break;
  }
  return cur;
}

// ----- the reading, one per package (memoised) -----
const readings = new Map(); // package dir + runner + named config -> reading
// (lane hs-test-environment) the repository name of a file lean reads from a temporary copy (check.mjs --source-name, a
// mutant's or a PR file's sibling; the self-check's copy of a proposed test, named by the test's place): its tests are the
// repository file's, found by that name, and the config's per-file rule is the one for that name's path
const repositoryNames = new Map();
export function readsAs(file, name) { if (file && name) repositoryNames.set(path.resolve(file), path.resolve(name)); }
export function environmentOf(file, { named = null, text: ownText = null, as: sideName = null, serverRender = true } = {}) {
  const abs = path.resolve(file);
  if (sideName && !broken('hs-env-kind-side-name') && path.resolve(sideName) !== abs && !repositoryNames.has(abs)) readsAs(abs, sideName); // (lane hs-env-kind) a pair side's copy goes by the pair's one name (run.mjs nameOf): its tests are the repository file's, so both sides run under one kind
  const pkg = packageOf(abs);
  const key = pkg ? `${pkg.dir}\0${pkg.runner}\0${named ?? ''}` : `\0${path.dirname(abs)}`;
  let base = readings.get(key);
  if (!base) { base = pkg ? readPackage(pkg, named) : defaults(abs); readings.set(key, base); }
  const perFile = !!pkg && (pkg.runner === 'vitest' || pkg.runner === 'jest');
  const as = (kind, kindFrom) => (kind !== base.kind ? { ...base, kind, kindFrom } : base);
  // the file's own docblock overrides the kind (vitest, jest), then a glob of vitest's environmentMatchGlobs that holds it
  const own = perFile ? docblockKind(abs, ownText) : null;
  if (own) return as(own, `docblock of ${path.basename(abs)}`);
  // (m-hard-ask, design/component-render.md) a component's emitted module that holds its rendering (components.mjs RENDERED)
  // is tested through the compiler's server entry in a file pinned to node: lean reads it under node too.
  // LEAN_BREAK=component-render: the package's kind, as before
  if (serverRender && !broken('component-render') && /\.[cm]?js$/.test(abs)) { let t = ownText; if (t == null) { try { t = fs.readFileSync(abs, 'utf8'); } catch { t = ''; } } if (t.includes(`export function ${RENDERED}(`)) return as('node', `a component tested through its server render entry, in a file pinned to node`); }
  const moduleKind = perFile ? testsKind(abs, base) : null;
  if (moduleKind) return as(moduleKind.kind, moduleKind.from);
  const loadedKind = perFile ? importersKind(abs, base, pkg.dir, ownText) : null;
  if (loadedKind) return as(loadedKind.kind, loadedKind.from);
  const glob = fileGlob(base, broken('hs-test-environment-sibling') ? abs : repositoryNames.get(abs) ?? abs); // (lane hs-test-environment) a copy is under its repository name's rule
  return glob ? as(glob.kind, `environmentMatchGlobs ${glob.glob}`) : base;
}
const fileGlob = (base, abs) => base.matchGlobs?.find((r) => globRegex(r.glob).test(path.relative(r.root, abs).split(path.sep).join('/'))) ?? null;
// (lane hs-test-environment, design/hs-test-environment.md) vitest and jest pick the environment per TEST file: its own
// docblock, else the config's per-file rule that holds its path, else the config's kind. A module is run by its tests, so
// a module (a file the runner does not collect as a test) is read under the kind its repository's tests of it run under:
// each sibling test (siblingTests, found by the module's repository name) under its own reading, the kind when every one
// of them agrees and none comes from the config's kind alone (a test with no rule of its own runs where the module's path
// already says). A proposed test placed where that kind is not the runner's carries the docblock (new-test.mjs).
// LEAN_BREAK=hs-test-environment-sibling: the module's own file alone decides, as before
function testsKind(abs, base) {
  if (broken('hs-test-environment-sibling')) return null;
  const name = repositoryNames.get(abs) ?? abs;
  if (TEST_FILE_NAMES.suffix.test(name) || TEST_FILE_NAMES.folderInRel.test(name)) return null; // a test file is read by its own rules
  const kinds = siblingTests(abs, name).map((f) => { const d = docblockKind(f); if (d) return { kind: d, from: `docblock of ${path.basename(f)}, the module's test` }; const g = fileGlob(base, f); return g ? { kind: g.kind, from: `environmentMatchGlobs ${g.glob}, which holds ${path.basename(f)}, the module's test` } : null; });
  if (!kinds.length || kinds.some((k) => !k) || new Set(kinds.map((k) => k.kind)).size !== 1) return null;
  return kinds[0];
}
// (lane hs-env-kind, design/hs-env-kind.md) a module runs under the environment of the tests that load it, whatever folder
// they are in: the test files whose imports reach the module (observed.mjs findTests: the repository's resolution, through
// the files in between, helper files under a tests folder included, at most 6 imports deep), each under its own rule (its
// docblock, else the config's per-file glob that holds it, else the config's kind). One kind among them is the module's.
// The kind reaches a module through the globals only a browser kind holds (a free name of lib.dom.d.ts that Node lacks:
// `document`, `window`, `HTMLElement`): a module that reads none runs alike under every kind and keeps the config's kind,
// with no search. Where its tests disagree, the module reads such a name, so it runs under the browser kind most of them
// use (ties by the kind's name): those tests are the ones that run its reads. A kind lean does not know (a custom
// environment) is not one to choose between. The file walk is once per package folder and the search once per module
// name in a process. LEAN_BREAK=hs-env-kind-importers: no importer is read
const TEST_STEM = TEST_FILE_NAMES.stem; // (lane m-reach) the conventions table
const stemTest = (rel) => TEST_STEM.test(path.basename(rel).replace(/\.(?:[cm]?[jt]sx?)$/, ''));
const walks = new Map(), loadedKinds = new Map();
export const importerCounts = { walks: 0, searches: 0 }; // the walks and searches made in this process
function importersKind(abs, base, root, ownText) {
  if (broken('hs-env-kind-importers')) return null;
  const name = repositoryNames.get(abs) ?? abs;
  if (TEST_FILE_NAMES.suffix.test(name) || TEST_FILE_NAMES.folderInRel.test(name) || stemTest(name)) return null; // a test file is read by its own rules
  const key = `${base.dir ?? ''}\0${base.kind}\0${name}`;
  if (loadedKinds.has(key)) return loadedKinds.get(key);
  let out = null;
  try {
    const reads = browserReads(ownText ?? text(abs) ?? '', abs);
    if (!reads.length) { loadedKinds.set(key, null); return null; } // its own reads exist under every kind: the config's kind, no search
    if (!walks.has(root)) { importerCounts.walks++; walks.set(root, walk(root)); }
    importerCounts.searches++;
    const found = findTests({ targets: [name], options: optionsFor(name), root, isTest: stemTest, files: walks.get(root) }).tests;
    const kinds = found.map((t) => { const d = docblockKind(t.file); if (d) return { kind: d, test: t.file, from: 'docblock' }; const g = fileGlob(base, t.file); return g ? { kind: g.kind, test: t.file, from: `environmentMatchGlobs ${g.glob}` } : { kind: base.kind, test: t.file, from: 'config' }; });
    const by = new Map(); for (const k of kinds) { if (!by.has(k.kind)) by.set(k.kind, []); by.get(k.kind).push(k); }
    const say = (kind, why) => { const ts_ = by.get(kind); return { kind, from: `${why}: ${ts_.length} of the ${kinds.length} test file(s) that load ${path.basename(name)} (first ${rel(root, ts_[0].test)}, ${ts_[0].from})` }; };
    if (by.size === 1) out = say(kinds[0].kind, 'the kind of every test that loads the module');
    else if (by.size > 1) {
      const dom = [...by.keys()].filter((k) => DOM_KINDS.has(k)).sort((a, b) => by.get(b).length - by.get(a).length || (a < b ? -1 : 1));
      if (dom.length) out = say(dom[0], `the module reads ${reads.slice(0, 3).join(', ')}, a global only a browser kind holds, and its tests disagree; the browser kind most of them use`);
    }
  } catch { out = null; }
  loadedKinds.set(key, out);
  return out;
}
// the free names a module reads that only a browser kind holds: lib.dom.d.ts's globals (domNames) and `window`, `self`,
// less every name Node's own global holds; a name the module declares itself is its own
let nodeGlobals = null;
export function browserReads(src, file) {
  nodeGlobals ??= new Set(Object.getOwnPropertyNames(globalThis));
  const want = (n) => (n === 'window' || n === 'self' || domNames().has(n)) && !nodeGlobals.has(n);
  let sf; try { sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : /\.[cm]?js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS); } catch { return []; }
  const declared = new Set(), used = new Set();
  const visit = (n) => {
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      const isName = p && ((ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isPropertyAssignment(p) && p.name === n) || (ts.isMethodDeclaration(p) && p.name === n) || (ts.isPropertyDeclaration(p) && p.name === n) || (ts.isPropertySignature(p) && p.name === n) || (ts.isMethodSignature(p) && p.name === n) || ts.isQualifiedName(p) || ts.isTypeReferenceNode(p) || (ts.isImportSpecifier(p) && p.propertyName === n) || (ts.isExportSpecifier(p)) || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p) || (ts.isGetAccessor(p) && p.name === n) || (ts.isSetAccessor(p) && p.name === n) || ts.isJsxAttribute(p));
      const isDecl = p && (((ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p) || ts.isFunctionExpression(p) || ts.isClassDeclaration(p) || ts.isClassExpression(p) || ts.isBindingElement(p) || ts.isImportSpecifier(p) || ts.isImportClause(p) || ts.isNamespaceImport(p) || ts.isImportEqualsDeclaration(p) || ts.isEnumDeclaration(p) || ts.isInterfaceDeclaration(p) || ts.isTypeAliasDeclaration(p) || ts.isTypeParameterDeclaration(p)) && p.name === n) || (ts.isShorthandPropertyAssignment(p) && ts.isObjectBindingPattern(p.parent)));
      if (isDecl) declared.add(n.text); else if (!isName && want(n.text)) used.add(n.text);
    }
    if (ts.isTypeNode(n) && !ts.isTypeQueryNode(n)) return; // a type names no value the module reads
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return [...used].filter((n) => !declared.has(n)).sort();
}
// a glob as a regular expression over a path relative to its root: `**` any folders, `*` within a segment, `{a,b}`
const globRegex = (g) => {
  let re = '', i = 0; const s = g.replace(/^\.\//, '');
  while (i < s.length) {
    const c = s[i];
    if (s.startsWith('**/', i)) { re += '(?:.*/)?'; i += 3; }
    else if (s.startsWith('**', i)) { re += '.*'; i += 2; }
    else if (c === '*') { re += '[^/]*'; i++; }
    else if (c === '?') { re += '[^/]'; i++; }
    else if (c === '{') { const e = s.indexOf('}', i); if (e < 0) { re += '\\{'; i++; continue; } re += `(?:${s.slice(i + 1, e).split(',').map((a) => a.replace(/[.+^$()|[\]\\*?]/g, '\\$&')).join('|')})`; i = e + 1; }
    else { re += /[.+^$()|[\]\\]/.test(c) ? '\\' + c : c; i++; }
  }
  return new RegExp('^' + re + '$');
};
export function defaults(abs) {
  const b = browserScript(abs); // (lane w9co2) a test script that runs the tests in a browser page
  return { runner: null, config: null, kind: b ? 'browser' : 'node', kindFrom: b ? b.from : 'no test configuration: the sandbox defaults', setup: [], globals: { runner: [], declared: {} }, aliases: [], maps: mapsOf(path.dirname(abs)), packages: packagesOf(path.dirname(abs)), env: {}, unread: [], dir: b ? b.dir : null };
}

// ----- (lane w9eu, design/w9eu-wrapper-environment.md) the variables the environment sets -----
// the runner's own: jest and vitest set NODE_ENV to `test` when nothing set it (jest-cli run.js, vitest cli-api), vitest
// TEST and VITEST too; the wrapper's unconditional values (wrapperEnv); the script's prefix (`TZ=UTC jest`), the later over
// the earlier. LEAN_BREAK=w9eu-environment-vars: the script's prefix alone, as before (and the process fake draws every
// variable, run.mjs installEnvironment)
const RUNNER_ENV = { vitest: { NODE_ENV: 'test', TEST: 'true', VITEST: 'true' }, jest: { NODE_ENV: 'test', JEST_WORKER_ID: '1' }, mocha: {}, 'node:test': {} };
function runnerEnv(runner, script, dir) {
  if (broken('w9eu-environment-vars')) return { ...script.env };
  return { ...(RUNNER_ENV[runner] ?? {}), ...wrapperEnv(script.wrapper ? path.join(dir, script.wrapper) : null), ...script.env };
}
// the variables a wrapper script sets for the runner it spawns, read off its text and never run: an upper-case key
// assigned a string, a number or a boolean literal, or a `x || 'literal'` / `x ?? 'literal'` default (the value when the
// option is absent), in an object literal or as `obj.KEY = ...`, outside any if, conditional, switch, loop or try (a value
// the wrapper sets whatever its options); the first such value per name
export function wrapperEnv(file) {
  const out = {};
  if (!file || broken('w9eu-environment-vars')) return out;
  const src = text(file); if (!src) return out;
  let sf; try { sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true); } catch { return out; }
  const literal = (e) => {
    while (e && ts.isParenthesizedExpression(e)) e = e.expression;
    if (!e) return null;
    if (ts.isStringLiteralLike(e) || ts.isNumericLiteral(e)) return e.text;
    if (e.kind === ts.SyntaxKind.TrueKeyword) return 'true';
    if (e.kind === ts.SyntaxKind.FalseKeyword) return 'false';
    if (ts.isBinaryExpression(e) && (e.operatorToken.kind === ts.SyntaxKind.BarBarToken || e.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)) return literal(e.right);
    return null;
  };
  const conditional = (n) => { for (let q = n.parent; q; q = q.parent) if (ts.isIfStatement(q) || ts.isConditionalExpression(q) || ts.isSwitchStatement(q) || ts.isIterationStatement(q, false) || ts.isTryStatement(q)) return true; return false; };
  const NAME = /^[A-Z][A-Z0-9_]+$/;
  const walk = (n) => {
    let name = null, value = null;
    if (ts.isPropertyAssignment(n) && ts.isIdentifier(n.name) && NAME.test(n.name.text)) { name = n.name.text; value = n.initializer; }
    else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(n.left) && NAME.test(n.left.name.text)) { name = n.left.name.text; value = n.right; }
    if (name && !Object.hasOwn(out, name) && !conditional(n)) { const v = literal(value); if (v !== null) out[name] = v; }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return out;
}
const rel = (dir, f) => (f ? path.relative(dir, f) || '.' : null);
function readPackage(pkg, named) {
  const { dir, runner } = pkg;
  const ev = new Evaluator();
  const script = scriptConfig(dir, runner);
  const configFile = configFileFor(dir, runner, named ?? script.config);
  const pj = readJson(path.join(dir, 'package.json')) ?? {};
  const out = { runner, config: configFile, wrapper: script.wrapper, kind: 'node', kindFrom: `${runner}'s default`, setup: [], globals: { runner: [], declared: {} }, aliases: [], maps: mapsOf(dir), packages: packagesOf(dir), env: runnerEnv(runner, script, dir), unread: [], dir }; // (lane w9eu) env: the runner's own, the wrapper's, the script's prefix, the later over the earlier
  let cfg = null;
  if (configFile) cfg = ev.module(configFile).default;
  else if (runner === 'jest' && pj.jest && typeof pj.jest === 'object') { cfg = pj.jest; out.config = path.join(dir, 'package.json'); }
  else if (runner === 'mocha' && pj.mocha && typeof pj.mocha === 'object') { cfg = pj.mocha; out.config = path.join(dir, 'package.json'); }
  if (typeof cfg === 'function') cfg = ev.note('a config function');
  const cdir = out.config ? path.dirname(out.config) : dir;
  if (runner === 'vitest') {
    let { test, root, projects } = vitestBlock(cfg, pkg.file ?? dir, ev, cdir);
    out.unread = ev.unreads.slice();
    // a workspace file or a `projects` list: the project that holds the package, its own test block merged over the root's
    if (projects) {
      const p = projectFor(projects, path.join(dir, 'package.json'), cdir, ev);
      if (p) {
        const pc = p.inline ?? (p.config ? ev.module(p.config).default : null);
        const pb = vitestBlock(pc, dir, ev, p.config ? path.dirname(p.config) : p.dir);
        out.project = p.config ?? p.dir;
        test = mergeConfigs(test, pb.test, ev); root = mergeConfigs(root && typeof root === 'object' && !Array.isArray(root) ? root : {}, pb.root && typeof pb.root === 'object' && !Array.isArray(pb.root) ? pb.root : {}, ev);
      }
    }
    const pdir = out.project && isFile(out.project) ? path.dirname(out.project) : out.project && isDir(out.project) ? out.project : cdir;
    const kind = str(test.environment); if (kind) { out.kind = kind; out.kindFrom = `test.environment of ${rel(dir, out.project ?? out.config)}`; } else if (isUnread(test.environment)) out.unread.push(`test.environment: ${test.environment.$unread}`);
    // (lane w9co2) vitest's browser mode runs the tests in a browser: its kind whatever `environment` says
    if (test.browser && typeof test.browser === 'object' && !isUnread(test.browser) && test.browser.enabled === true) { out.kind = 'browser'; out.kindFrom = `test.browser.enabled of ${rel(dir, out.project ?? out.config)}`; }
    // (lane w9co2) vitest's per-file kinds (`environmentMatchGlobs: [[glob, kind]]`, globs from the config's root): the first match wins over `environment`, a docblock over both
    if (Array.isArray(test.environmentMatchGlobs)) out.matchGlobs = test.environmentMatchGlobs.filter((r) => Array.isArray(r) && typeof r[0] === 'string' && typeof r[1] === 'string').map(([glob, k]) => ({ glob, kind: k, root: pdir }));
    else if (isUnread(test.environmentMatchGlobs)) out.unread.push(`test.environmentMatchGlobs: ${test.environmentMatchGlobs.$unread}`);
    out.setup = setupPaths(test.setupFiles, pdir, pdir, ev);
    if (test.globals === true) out.globals.runner = RUNNER_GLOBALS.vitest.slice();
    const define = root && typeof root === 'object' && root.define && typeof root.define === 'object' && !isUnread(root.define) ? root.define : {};
    for (const [k, v] of Object.entries(define)) { if (k.startsWith('$')) continue; if (typeof v === 'string') { try { out.globals.declared[k] = JSON.parse(v); } catch { out.globals.declared[k] = v; } } else if (!isUnread(v)) out.globals.declared[k] = v; else out.unread.push(`define.${k}: ${v.$unread}`); }
    out.aliases = [...aliasRows(root && typeof root === 'object' ? root.resolve?.alias : null, 'resolve.alias', pdir), ...aliasRows(test.alias, 'test.alias', pdir)];
    if (test.env && typeof test.env === 'object' && !isUnread(test.env)) for (const [k, v] of Object.entries(test.env)) if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') out.env[k] = String(v);
    if (test.environmentOptions && typeof test.environmentOptions === 'object' && !isUnread(test.environmentOptions)) out.environmentOptions = test.environmentOptions;
  } else if (runner === 'jest') {
    let c = cfg && typeof cfg === 'object' && !isUnread(cfg) && !Array.isArray(cfg) ? cfg : {};
    let wrapperSetup = [], wrapperGlobals = {}; // (lane w9eu) what the wrapper's configs lend
    out.unread = ev.unreads.slice();
    if (Array.isArray(c.projects)) { const p = projectFor(c.projects, path.join(dir, 'package.json'), cdir, ev); if (p) { const pc = p.inline ?? (p.config ? ev.module(p.config).default : null); if (pc && typeof pc === 'object' && !isUnread(pc)) { c = { ...c, ...pc }; out.project = p.config ?? p.dir; } } }
    const rootDir = str(c.rootDir) ? path.resolve(cdir, c.rootDir) : cdir;
    const te = c.testEnvironment;
    if (typeof te === 'string') { const k = jestKind(te, rootDir, cdir, dir, out.config); out.kind = k.kind; out.kindFrom = k.from; }
    else if (isUnread(te)) out.unread.push(`testEnvironment: ${te.$unread}`);
    else if (out.wrapper) {
      out.kindFrom = `jest's default: the wrapper ${out.wrapper} picks the config`;
      // (lane w9co2) the configs the wrapper names (a string literal that is a config file of the repository): when every
      // one of them that states a testEnvironment states the same kind, the tests run under it whichever the wrapper picks
      const w = path.join(dir, out.wrapper), kinds = [], named = []; // (lane w9eu) `named`: each config the wrapper names, read whole
      for (const m of (text(w) ?? '').matchAll(/['"`]([^'"`\s]+\.[cm]?js)['"`]/g)) {
        const f = [path.resolve(dir, m[1]), path.resolve(path.dirname(w), m[1])].find((x) => isFile(x) && x !== w && /config/i.test(path.basename(x)));
        if (!f || kinds.some((k) => k.file === f)) continue;
        const wc = ev.module(f).default; if (!wc || typeof wc !== 'object' || isUnread(wc) || typeof wc.testEnvironment !== 'string') continue;
        const wroot = str(wc.rootDir) ? path.resolve(path.dirname(f), wc.rootDir) : dir; // a config a wrapper hands `--config` is read from the package's folder
        kinds.push({ file: f, ...jestKind(wc.testEnvironment, wroot, path.dirname(f), dir, f) });
        named.push({ file: f, cfg: wc, rootDir: wroot });
      }
      const set = new Set(kinds.map((k) => k.kind));
      if (set.size === 1) {
        out.kind = kinds[0].kind; out.kindFrom = `testEnvironment of every config the wrapper ${out.wrapper} names (${kinds.map((k) => rel(dir, k.file)).join(', ')}): ${kinds[0].from}`;
        // (lane w9eu, design/w9eu-wrapper-environment.md) the setup files every named config holds (in the first's order) and the
        // globals they declare alike run whichever config the wrapper picks: they are the environment's, as the kind is, when the
        // package's own config names none (applied below, once the package's own setup is read). LEAN_BREAK=w9eu-wrapper-configs: the kind alone, as before
        if (!broken('w9eu-wrapper-configs') && named.length) {
          const lists = named.map((x) => [...setupPaths(x.cfg.setupFiles, path.dirname(x.file), x.rootDir, ev), ...setupPaths(x.cfg.setupFilesAfterEnv, path.dirname(x.file), x.rootDir, ev)].filter((t) => t.file));
          wrapperSetup = lists[0].filter((t) => lists.every((l) => l.some((u) => u.file === t.file)));
          const gl = named.map((x) => (x.cfg.globals && typeof x.cfg.globals === 'object' && !isUnread(x.cfg.globals) ? x.cfg.globals : {}));
          for (const [k, v] of Object.entries(gl[0])) if (!k.startsWith('$') && !isUnread(v) && gl.every((g) => JSON.stringify(g[k]) === JSON.stringify(v))) wrapperGlobals[k] = v;
        }
      }
      else if (set.size > 1) out.unread.push(`the wrapper ${out.wrapper} picks among configs of kinds ${[...set].join(', ')}`);
    }
    out.setup = [...setupPaths(c.setupFiles, cdir, rootDir, ev), ...setupPaths(c.setupFilesAfterEnv, cdir, rootDir, ev)];
    if (!out.setup.length && wrapperSetup.length) { out.setup = wrapperSetup; out.setupFrom = `the setup files every config the wrapper ${out.wrapper} names holds`; } // (lane w9eu)
    for (const [k, v] of Object.entries(wrapperGlobals)) if (!Object.hasOwn(out.globals.declared, k)) out.globals.declared[k] = v; // (lane w9eu)
    if (c.injectGlobals !== false) out.globals.runner = RUNNER_GLOBALS.jest.slice();
    if (c.globals && typeof c.globals === 'object' && !isUnread(c.globals)) for (const [k, v] of Object.entries(c.globals)) { if (k.startsWith('$')) continue; if (!isUnread(v)) out.globals.declared[k] = v; else out.unread.push(`globals.${k}: ${v.$unread}`); }
    if (c.moduleNameMapper && typeof c.moduleNameMapper === 'object' && !isUnread(c.moduleNameMapper)) for (const [k, v] of Object.entries(c.moduleNameMapper)) { if (k.startsWith('$')) continue; const t = typeof v === 'string' ? v.replace(/<rootDir>/g, rootDir) : Array.isArray(v) && typeof v[0] === 'string' ? v[0].replace(/<rootDir>/g, rootDir) : null; out.aliases.push(t ? { key: k, target: t.startsWith('.') ? path.resolve(rootDir, t) : t, from: 'moduleNameMapper', regex: true } : { key: k, target: null, from: 'moduleNameMapper', unread: isUnread(v) ? v.$unread : 'not a path' }); }
    if (c.testEnvironmentOptions && typeof c.testEnvironmentOptions === 'object' && !isUnread(c.testEnvironmentOptions)) out.environmentOptions = c.testEnvironmentOptions;
    if (c.transform && typeof c.transform === 'object' && !isUnread(c.transform)) out.transform = Object.keys(c.transform).filter((k) => !k.startsWith('$'));
    if (Array.isArray(c.extensionsToTreatAsEsm)) out.esmExtensions = c.extensionsToTreatAsEsm.filter((x) => typeof x === 'string'); // (m-hard-ask, design/jest-module-kind.md)
  } else if (runner === 'mocha') {
    const c = cfg && typeof cfg === 'object' && !isUnread(cfg) ? cfg : {};
    out.unread = ev.unreads.slice();
    out.setup = setupPaths(c.require ?? c.r, cdir, cdir, ev);
    out.globals.runner = RUNNER_GLOBALS.mocha.slice();
    if (c.globals) out.unread.push('mocha globals: names the leak checker allows, no value');
  } else {
    out.kindFrom = 'node --test: Node';
  }
  for (const s of out.setup) if (s.file) s.defines = setupDefines(s.file);
  if (out.kindFrom.endsWith("'s default") && out.unread.some((u) => /^a call of/.test(u))) out.kindFrom += ' (a part of the config is a call lean does not read)';
  return out;
}
// the repository's own maps the loader already follows (exec/repo-map.mjs): counted here so the row says what the loader has
export function mapsOf(dir) {
  const out = { paths: 0, imports: 0, workspace: 0, tsconfig: null };
  const cfg = ts.findConfigFile(dir, ts.sys.fileExists, 'tsconfig.json') ?? null;
  if (cfg) { out.tsconfig = cfg; try { const raw = ts.readConfigFile(cfg, ts.sys.readFile); const parsed = raw.error ? null : ts.parseJsonConfigFileContent(raw.config, { ...ts.sys, readDirectory: () => [] }, path.dirname(cfg)); out.paths = Object.keys(parsed?.options?.paths ?? {}).length; } catch { /* unread */ } }
  let d = dir;
  for (let i = 0; i < 24; i++) { const pj = readJson(path.join(d, 'package.json')); if (pj) { if (pj.imports && typeof pj.imports === 'object') out.imports = Object.keys(pj.imports).length; if (Array.isArray(pj.workspaces)) out.workspace = pj.workspaces.length; } if (fs.existsSync(path.join(d, 'pnpm-workspace.yaml'))) out.workspace = Math.max(out.workspace, 1); const up = path.dirname(d); if (up === d) break; d = up; }
  return out;
}
// the packages the package declares, and which are present under a node_modules on the way to the root (the checkout's own
// install, or the one the checker made beside it)
export function packagesOf(dir) {
  const pj = readJson(path.join(dir, 'package.json'));
  const declared = pj ? [...depsOf(pj)] : [];
  const dirs = []; let d = dir; for (let i = 0; i < 24; i++) { if (isDir(path.join(d, 'node_modules'))) dirs.push(path.join(d, 'node_modules')); const up = path.dirname(d); if (up === d) break; d = up; }
  const present = declared.filter((n) => dirs.some((nm) => isDir(path.join(nm, n)) || isFile(path.join(nm, n, 'package.json'))));
  return { declared: declared.length, present: present.length, absent: declared.length - present.length, installs: dirs.length };
}

// ----- the host globals of the kind -----
let dom = null;
// every host object lib.dom.d.ts declares under a global name (`declare var X: Y` with Y an object type), except the global
// object's own names (window, self, globalThis): the names a browser-like environment gives a program. A name the
// sandbox already holds (its own models: console, fetch, crypto, performance, Event, URL) stays the sandbox's (run.mjs
// installEnvironment skips it); a name Node holds and the sandbox does not hand on (navigator) is the environment's
// under a browser-like kind
export function domNames() {
  if (dom) return dom;
  dom = new Map();
  const file = path.join(path.dirname(ts.sys.getExecutingFilePath()), 'lib.dom.d.ts');
  const src = text(file) ?? '';
  for (const m of src.matchAll(/^declare (?:var|let|const) ([A-Za-z_$][\w$]*): ([^\n]*)$/gm)) {
    const [, name, head] = m;
    if (['window', 'self', 'globalThis', 'global'].includes(name)) continue;
    const h = head.trim();
    if (h === '{') { const end = src.indexOf('\n};', m.index); const block = end < 0 ? '' : src.slice(m.index + m[0].length, end); dom.set(name, /^\s+new\(/m.test(block) ? 'class' : /^\s+prototype: /m.test(block) ? 'class' : 'object'); }
    else if (/^[A-Z][\w$]*;$/.test(h)) dom.set(name, 'object'); // `document: Document;`
  }
  return dom;
}
// the global names the reading says the environment holds beyond the sandbox's own: a map of name -> { source, value? }
export function environmentGlobals(reading) {
  const out = new Map();
  if (!reading || broken('w9cy-environment-kind')) return out;
  if (DOM_KINDS.has(reading.kind)) for (const [name, shape] of domNames()) out.set(name, { source: `host object of ${reading.kind} (lib.dom.d.ts)`, shape });
  for (const name of reading.globals.runner) out.set(name, { source: `${reading.runner}'s global API` });
  for (const [name, value] of Object.entries(reading.globals.declared)) if (/^[A-Za-z_$][\w$]*$/.test(name)) out.set(name, { source: `declared by ${rel(reading.dir ?? '/', reading.config)}`, value });
  return out;
}
// the setup files to load, in order (none under the break)
export const setupFiles = (reading) => (!reading || broken('w9cy-environment-setup') ? [] : reading.setup.filter((s) => s.file).map((s) => s.file));
// a specifier the config's aliases map: { file } when the target is a file of the repository (resolved as a relative
// import is), { reason } when the alias names something lean cannot load (a package under node_modules is a package:
// null, the environment's as before), null when no alias matches. vite's rule for a string key: the specifier equals the
// key or starts with `key/`; a regex key (vite `find`, jest moduleNameMapper) replaces with `$1`.. groups
export function aliasTarget(reading, spec) {
  if (!reading || broken('w9cy-environment-alias')) return null;
  for (const a of reading.aliases) {
    let hit = null;
    if (a.regex) { let re; try { re = a.key instanceof RegExp ? a.key : new RegExp(a.key.replace(/^\/(.*)\/[a-z]*$/s, '$1')); } catch { continue; } const m = re.exec(spec); if (!m) continue; hit = a.target ? a.target.replace(/\$(\d+)/g, (_, i) => m[Number(i)] ?? '') : null; }
    else if (spec === a.key) hit = a.target;
    else if (spec.startsWith(a.key + '/')) hit = a.target ? a.target + spec.slice(a.key.length) : null;
    else continue;
    if (!hit) return { reason: `the alias '${a.key}' of ${a.from} ${a.unread ?? 'names no path'}` };
    if (!path.isAbsolute(hit)) return null; // a package name: the environment's
    if (/[\\/]node_modules[\\/]/.test(hit)) return null; // an installed package's file: a package, the environment's
    if (/\.(css|scss|sass|less|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|md|txt|html|wasm|json)(\?.*)?$/i.test(hit)) return null; // an asset (a bundler's `?react` query included): the environment's module, as a relative asset is
    hit = hit.replace(/\?.*$/, '');
    const f = resolveConfigImport(path.dirname(hit), './' + path.basename(hit));
    if (!f) return { reason: `the alias '${a.key}' of ${a.from} sends '${spec}' to ${hit}, which the checkout does not hold` };
    if (/\.d\.[mc]?ts$/.test(f)) return null;
    return { file: f, via: a.from, map: reading.config };
  }
  return null;
}
// (lane m-world-restate-alias, design/alias-by-importer.md) an alias is resolved by the file that imports it. A file of the
// reading's own project (its nearest tsconfig is the one nearest the reading's package folder, or no tsconfig is above
// it) takes the reading's aliases, the test configuration's, as before. A file of another project (a workspace
// package's source the run reads) takes its own project's `paths` first: its nearest tsconfig with its extends chain as
// the compiler reads it (ts.parseJsonConfigFileContent), each key an alias to its first target from the options' paths
// base, kept only where that target lies inside the project's own folder (its own internal alias, `@/*` -> ./src/*,
// which its own build resolves); a specifier none of them maps, an alias onto another package included, takes the
// reading's aliases (the runner applies its aliases to every file it transforms: cline#13799's vscode test
// configuration sends `@cline/core` and `zod` to stubs, which the sdk packages' tsconfig would send to their source). n8n#42216: a file of packages/core imports `@/constants`, core's src/constants.ts by core's tsconfig; the
// cli unit's test configuration sent it to the cli's src/constants.ts, and the real attempt's load stopped at
// "does not provide an export named 'PLACEHOLDER_EMPTY_EXECUTION_ID'" (8 units of 22, out/load-real-package.md).
// LEAN_BREAK=alias-by-importer: the reading's aliases for every importing file, as before
const projectAliasesOf = new Map(), nearestConfig = new Map();
const configAbove = (dir) => { if (!nearestConfig.has(dir)) { let c = null; try { c = ts.findConfigFile(dir, ts.sys.fileExists, 'tsconfig.json') ?? null; } catch { c = null; } nearestConfig.set(dir, c ? path.resolve(c) : null); } return nearestConfig.get(dir); };
function projectAliases(cfg) {
  if (projectAliasesOf.has(cfg)) return projectAliasesOf.get(cfg);
  let out = [];
  try {
    const read = ts.readConfigFile(cfg, ts.sys.readFile);
    // (the lead) only the options are read: the host lists no file, so no walk of the project's folder is made
    const o = read.config ? ts.parseJsonConfigFileContent(read.config, { ...ts.sys, readDirectory: () => [] }, path.dirname(cfg), undefined, cfg).options : {};
    const base = o.pathsBasePath ?? o.baseUrl ?? path.dirname(cfg);
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    for (const [k, vs] of Object.entries(o.paths ?? {})) {
      const t = Array.isArray(vs) ? vs.find((v) => typeof v === 'string') : null; if (!t) continue;
      const i = k.indexOf('*');
      const target = path.resolve(base, i < 0 ? t : t.replace('*', '$1')), rel = path.relative(path.dirname(cfg), target);
      if (!broken('alias-own-target') && (rel.startsWith('..') || path.isAbsolute(rel))) continue; // an alias onto another package: the runner's. LEAN_BREAK=alias-own-target: every paths key, as the first rule
      out.push({ key: i < 0 ? `^${esc(k)}$` : `^${esc(k.slice(0, i))}(.*)${esc(k.slice(i + 1))}$`, regex: true, target, from: `${path.relative(process.cwd(), cfg) || cfg} paths` });
    }
    out.sort((a, b) => b.key.length - a.key.length); // the compiler's longest prefix first
  } catch { out = []; }
  projectAliasesOf.set(cfg, out);
  return out;
}
export function aliasFor(reading, spec, fromAbs) {
  if (!reading || broken('alias-by-importer') || !fromAbs || !reading.dir) return aliasTarget(reading, spec);
  const own = configAbove(path.dirname(path.resolve(fromAbs)));
  if (!own || own === configAbove(path.resolve(reading.dir))) return aliasTarget(reading, spec);
  return aliasTarget({ aliases: projectAliases(own), config: own }, spec) ?? aliasTarget(reading, spec);
}
// the row a record carries (`bound.environment`): the reading in brief, plus what the sandbox did with it
export function environmentRow(reading, did = {}) {
  if (!reading || broken('w9cy-environment-record')) return null;
  const dir = reading.dir ?? '/';
  return {
    runner: reading.runner, config: reading.config ? path.relative(dir, reading.config) : null, ...(reading.project ? { project: path.relative(dir, reading.project) } : {}), ...(reading.wrapper ? { wrapper: reading.wrapper } : {}),
    kind: reading.kind, kindFrom: reading.kindFrom,
    setup: reading.setup.map((s) => ({ file: s.file ? path.relative(dir, s.file) : null, ...(s.package ? { package: s.package } : {}), ...(s.missing ? { missing: s.missing } : {}), ...(s.unread ? { unread: s.unread } : {}), ...(s.defines?.length ? { defines: s.defines } : {}), ...(did.setup?.get(s.file) ?? {}) })),
    globals: { runner: reading.globals.runner.length, declared: Object.keys(reading.globals.declared), hostObjects: hostObjects(reading) ? domNames().size : 0 },
    aliases: reading.aliases.length, maps: { paths: reading.maps.paths, imports: reading.maps.imports, workspace: reading.maps.workspace },
    packages: { declared: reading.packages.declared, present: reading.packages.present, absent: reading.packages.absent },
    ...(Object.keys(reading.env).length ? { env: Object.keys(reading.env) } : {}),
    ...(reading.unread.length ? { unread: reading.unread.slice(0, 8) } : {}),
    ...(did.aliased?.size ? { aliased: [...did.aliased] } : {}), ...(did.globalsRead?.size ? { globalsRead: [...did.globalsRead] } : {}),
    ...(did.entryGuards?.size ? { entryGuards: entryGuardRows(did.entryGuards, dir) } : {}), // (lane w9dl) the run-as-main guards read as false under the runner (exec/entry-guard.mjs)
  };
}
const entryGuardRows = (guards, dir) => [...guards].flatMap(([file, gs]) => gs.map((g) => ({ file: path.relative(dir, file), line: g.line, text: g.text, shape: g.shape })));
// the rows of several environments (the two sides of a pair), merged: one reading per package dir
export function environmentRows(envs) {
  const rows = new Map();
  for (const env of envs) { const r = env?.environment; if (!r) continue; const k = JSON.stringify([r.runner, r.config, r.kind]); if (!rows.has(k)) { const row = environmentRow(r, env.environmentDid); if (row) rows.set(k, row); } else { const o = rows.get(k); for (const a of env.environmentDid?.aliased ?? []) { o.aliased ??= []; if (!o.aliased.includes(a)) o.aliased.push(a); } for (const g of env.environmentDid?.globalsRead ?? []) { o.globalsRead ??= []; if (!o.globalsRead.includes(g)) o.globalsRead.push(g); } for (const g of entryGuardRows(env.environmentDid?.entryGuards ?? new Map(), r.dir ?? '/')) { o.entryGuards ??= []; if (!o.entryGuards.some((x) => x.file === g.file && x.line === g.line)) o.entryGuards.push(g); } } }
  return rows.size ? [...rows.values()] : null;
}

// (m-hard-ask, design/jest-module-kind.md) the module kind jest gives a test file, by jest's own rule: a file is an ES module
// only when the run hands node --experimental-vm-modules (the first jest command of the nearest manifest that holds one,
// NODE_OPTIONS' words included) and the file is .mjs, or its extension is one the config's extensionsToTreatAsEsm lists, or
// it is .js under a nearest package.json whose type is module; a .cjs file never is. Every other file is CommonJS (the
// transform's output). { kind: 'esm' | 'commonjs', why }. LEAN_BREAK=jest-module-kind: always commonjs, as before
export function jestModuleKind(file) {
  if (broken('jest-module-kind')) return { kind: 'commonjs', why: 'not read (jest-module-kind off)' };
  let vm = null;
  for (const d of ancestors(file)) { const m = path.join(d, 'package.json'); if (!isFile(m)) continue; const [er, erow] = runnersWith('esmFlag')[0]; const cs = commandsAt(m).filter((c) => c.runner === er); if (cs.length) { if (cs[0].unread && !cs[0].flags.includes(erow.esmFlag)) return { kind: 'unread', why: `the script ${cs[0].script} sets ${cs[0].unread.names.join(', ')} before '${cs[0].unread.word}', a command lean does not read through, so whether ${er} runs with ${erow.esmFlag} is not read (${m})` }; vm = cs[0].flags.includes(erow.esmFlag) ? m : false; break; } if (WORKSPACE_ROOT(d)) break; }
  if (!vm) return { kind: 'commonjs', why: vm === false ? 'the jest command runs no --experimental-vm-modules' : 'no jest command found' };
  const ext = path.extname(file);
  if (ext === '.cjs') return { kind: 'commonjs', why: '.cjs' };
  if (ext === '.mjs') return { kind: 'esm', why: `.mjs under --experimental-vm-modules (${vm})` };
  let reading = null; try { reading = environmentOf(path.resolve(file), { text: '' }); } catch { reading = null; }
  if ((reading?.esmExtensions ?? []).includes(ext)) return { kind: 'esm', why: `extensionsToTreatAsEsm holds ${ext}, under --experimental-vm-modules (${vm})` };
  if (ext === '.js') for (const d of ancestors(file)) { const m = path.join(d, 'package.json'); if (!isFile(m)) continue; let t = null; try { t = JSON.parse(fs.readFileSync(m, 'utf8')).type; } catch { t = null; } return t === 'module' ? { kind: 'esm', why: `.js under "type": "module" (${m}), --experimental-vm-modules` } : { kind: 'commonjs', why: `.js under ${m}, no "type": "module"` }; }
  return { kind: 'commonjs', why: `${ext || 'no extension'}: not an ES module extension of the config` };
}

// (lane m-hard-survivors-writer-faults, design/jest-test-form.md) the form a written jest test file must take. jestModuleKind
// says which module kind jest gives the file; a CommonJS file was then written in the new syntax all the same, on the
// assumption that a transform turns it into CommonJS. That holds only where a transform runs: under the pinned jest, in a
// CommonJS package with no transform configured, the file fails to load ("Must use import to load ES Module ... could not be
// executed as CommonJS"). The form, first match:
//   esm      jestModuleKind says ES module (esmJestText, as before)
//   import   the file is not a plain script (.ts, .tsx, .jsx, .mts, .cts: the runner runs it only through a transform)
//   the witness: the package's own tests its selection names nearest the file, plain scripts: import when more of them use
//            an import statement, require when more use require and no import
//   import   the config's `transform` holds a pattern that takes the file, or the row's defaultCompiler (a babel
//            configuration file on the way up, or its manifest key) applies, or the config does not read
//   require  a CommonJS file with none of these: nothing compiles the new syntax, so the test is written as CommonJS
// { form: 'esm' | 'import' | 'require', cjs (true for require), why }. LEAN_BREAK=jest-test-form: the form of jestModuleKind alone, as before
const ES_STATEMENT = /^[ \t]*(?:import[ \t]+(?:[\w$*{][^'"\n]*?[ \t]+from[ \t]*)?['"][^'"\n]+['"]|export[ \t]+(?:default|const|let|var|function|class|\{|\*))/m;
const REQUIRE_CALL = /(?<![\w$.])require[ \t]*\([ \t]*['"]/;
export function jestTestForm(testFile) {
  const k = jestModuleKind(testFile);
  if (k.kind === 'esm') return { form: 'esm', why: k.why };
  if (k.kind === 'unread') return { form: null, unread: true, why: k.why }; // (m-hard-ask, design/command-wrappers.md) no guessed form
  if (broken('jest-test-form')) return { form: 'import', why: 'not read (jest-test-form off)' };
  const ext = path.extname(String(testFile));
  if (ext !== '.js' && ext !== '.cjs') return { form: 'import', why: `${ext || 'no extension'}: the runner runs such a file only through a transform` };
  let sel = null; try { sel = testSelection(testFile); } catch { sel = null; }
  const examples = sel && !sel.unread && typeof sel.nearest === 'function' ? sel.nearest(testFile).slice(0, OWN_TESTS_READ).map((x) => x.example).filter((t) => /\.c?js$/.test(t)) : [];
  let imp = 0, req = 0;
  for (const t of examples) { const s = text(t) ?? ''; if (ES_STATEMENT.test(s)) imp++; else if (REQUIRE_CALL.test(s)) req++; }
  if (imp || req) return imp >= req ? { form: 'import', why: `the package's own tests nearest the file use import (${imp} of ${imp + req} read)` } : { form: 'require', cjs: true, why: `the package's own tests nearest the file use require (${req} of ${imp + req} read)` };
  const row = runnersWith('defaultCompiler')[0]?.[1]?.defaultCompiler; // the row's column: { files, manifestKey }
  if (!row) return { form: 'import', why: 'no default transform in the dialect table' };
  let reading = null; try { reading = environmentOf(path.resolve(testFile), { text: '' }); } catch { reading = null; }
  if (!reading || (reading.unread ?? []).some((u) => /transform/.test(String(u)))) return { form: 'import', why: 'the runner configuration does not read: kept' };
  const abs = path.resolve(testFile);
  const takes = (reading.transform ?? []).find((p) => { try { return new RegExp(p).test(abs); } catch { return false; } });
  if (takes) return { form: 'import', why: `the config's transform ${takes} takes the file` };
  for (const d of ancestors(testFile)) {
    const f = row.files.find((n) => isFile(path.join(d, n)));
    if (f) return { form: 'import', why: `${path.relative(path.dirname(abs), path.join(d, f)) || f} applies (the default transform compiles the file)` };
    const m = path.join(d, 'package.json');
    if (isFile(m)) { let key; try { key = JSON.parse(fs.readFileSync(m, 'utf8'))?.[row.manifestKey]; } catch { key = undefined; } if (key !== undefined) return { form: 'import', why: `${path.relative(path.dirname(abs), m)} holds "${row.manifestKey}" (the default transform compiles the file)` }; }
  }
  return { form: 'require', cjs: true, why: `a CommonJS test file (${k.why}) that nothing compiles: no transform of the config takes it, no ${row.files.join(', ')} applies, no "${row.manifestKey}" key in a manifest on the way up, and no own test shows the form` };
}

// ----- (m-hard-ask, design/test-placement.md) where the package's own runner selects a test -----
// A runner runs a test file only when its own selection names it. One reading per runner row (SELECTION), each from the
// repository's own config and test command, each answering { runner, config, selects(abs), roots } or { unread: why }
// (a part lean cannot read: a config function, a value computed at run time): the writer then keeps its place.
// A runner with no row has no selection read: the writer keeps its place. LEAN_BREAK=test-placement: no selection is read
const JEST_TEST_MATCH = ['**/__tests__/**/*.[jt]s?(x)', '**/?(*.)+(spec|test).[jt]s?(x)'];
// a jest glob (micromatch: `**`, `*`, `?`, `[..]`, `{a,b}`, and the extglobs `?(..)`, `+(..)`, `*(..)`, `@(..)`) as a regular
// expression over an absolute path
export function jestGlob(g) {
  let re = '', i = 0;
  const alt = () => { let depth = 0, j = i + 2; for (; j < g.length; j++) { if (g[j] === '(') depth++; else if (g[j] === ')') { if (!depth) break; depth--; } } return j; };
  while (i < g.length) {
    const c = g[i];
    if ('?+*@!'.includes(c) && g[i + 1] === '(') { const j = alt(); const inner = jestGlob(g.slice(i + 2, j)).source.slice(1, -1).split('\\|').join('|'); re += c === '!' ? `(?!(?:${inner}))[^/]*` : `(?:${inner})${c === '?' ? '?' : c === '+' ? '+' : c === '*' ? '*' : ''}`; i = j + 1; continue; }
    if (c === '*' && g[i + 1] === '*') { if (g[i + 2] === '/') { re += '(?:[^/]*/)*'; i += 3; } else { re += '.*'; i += 2; } continue; }
    if (c === '*') { re += '[^/]*'; i++; continue; }
    if (c === '?') { re += '[^/]'; i++; continue; }
    if (c === '[') { const j = g.indexOf(']', i); if (j > i) { re += g.slice(i, j + 1); i = j + 1; continue; } }
    if (c === '{') { const j = g.indexOf('}', i); if (j > i) { re += `(?:${g.slice(i + 1, j).split(',').map((x) => jestGlob(x).source.slice(1, -1)).join('|')})`; i = j + 1; continue; } }
    if (c === '|') { re += '|'; i++; continue; }
    re += c.replace(/[.+^$()\\]/g, '\\$&'); i++;
  }
  return new RegExp(`^${re}$`);
}
const SELECT_WALK = 20000;
const posixOf = (abs) => path.resolve(abs).split(path.sep).join('/');
const unreadIn = (o, keys) => { for (const k of keys) { const v = o?.[k]; if (isUnread(v)) return `${k}: ${v.$unread}`; if (Array.isArray(v)) { const u = v.find(isUnread); if (u) return `${k}: ${u.$unread}`; } } return null; };
// the package's test command for the runner (its manifest's, else the manifest that declares the runner)
// (lane m-merge-lean, design/test-placement.md "Every script") every test command of the manifest that runs the runner
const runsFor = (pkg, runner) => { for (const d of [...new Set([pkg.dir, pkg.declaredAt])]) { const m = path.join(d, 'package.json'); if (!isFile(m)) continue; const cs = commandsAt(m).filter((x) => x.runner === runner); if (cs.length) return cs; } return []; };
const runFor = (pkg, runner) => { for (const d of [...new Set([pkg.dir, pkg.declaredAt])]) { const m = path.join(d, 'package.json'); if (!isFile(m)) continue; const c = commandsAt(m).find((x) => x.runner === runner); if (c) return c; } return null; };
const configOf = (pkg, runner, ev) => { let f = null; try { f = configFileFor(pkg.dir, runner, scriptConfig(pkg.dir, runner).config); } catch { f = null; } return f; };
// (m-go-kinds, wrapper-selection) a test script that runs `node <wrapper>` (scriptConfig's wrapper: a file whose text names
// the runner) hands the runner the wrapper's selection, not the manifest's own key: the one config file its text names
// (a string ending in a config file's name that is a file, read from the wrapper's folder or the package's) is read; a
// wrapper that names none or several (one picked at run time) gives no reading: "selection not read", and the test stays
// at lean's place, the runner's own run deciding. null: no wrapper. LEAN_BREAK=wrapper-selection: the key, as before
function wrapperReading(pkg, runner) {
  if (broken('wrapper-selection')) return null;
  let w = null; try { w = scriptConfig(pkg.dir, runner).wrapper; } catch { w = null; }
  if (!w) return null;
  const f = path.resolve(pkg.dir, w), named = new Set();
  for (const m of (text(f) ?? '').matchAll(/(['"`])([^'"`\n]*config[^'"`\n]*\.(?:[cm]?[jt]s|json))\1/gi)) for (const b of [path.dirname(f), pkg.dir]) { const c = path.resolve(b, m[2]); if (isFile(c)) { named.add(c); break; } }
  if (named.size === 1) return { config: [...named][0], wrapper: w };
  return { unread: `selection not read: the test command runs ${w}, a wrapper that hands ${runner} its own selection, and its text names ${named.size ? `${named.size} config files` : 'no config file lean finds'}` };
}
// jest: inside a project's roots, its testMatch or testRegex, none of its testPathIgnorePatterns (each project of `projects`)
function jestSelectionOf(file, pkg, run = undefined) {
  const ev = new Evaluator();
  const wr = wrapperReading(pkg, 'jest'); if (wr?.unread) return { unread: wr.unread };
  const configFile = wr?.config ?? configOf(pkg, 'jest', ev);
  let cfg = null, cfile = configFile;
  // (runner-launchers) a launcher's base config, which the manifest's key extends
  const launched = !configFile ? LAUNCHERS.find((x) => x.word === (run ?? runFor(pkg, 'jest'))?.launcher && x.base) : null;
  if (configFile) cfg = ev.module(configFile).default;
  else if (launched) { const pj = readJson(path.join(pkg.dir, 'package.json')) ?? {}; cfg = { ...launched.base, ...(pj.jest && typeof pj.jest === 'object' ? pj.jest : {}) }; cfile = path.join(pkg.dir, 'package.json'); }
  else { const pj = readJson(path.join(pkg.dir, 'package.json')) ?? {}; if (pj.jest && typeof pj.jest === 'object') { cfg = pj.jest; cfile = path.join(pkg.dir, 'package.json'); } }
  if (typeof cfg === 'function' || isUnread(cfg)) return { unread: `the jest config of ${pkg.dir} is not a value lean reads (${isUnread(cfg) ? cfg.$unread : 'a function'})` };
  cfg = cfg && typeof cfg === 'object' && !Array.isArray(cfg) ? cfg : {};
  const cdir = cfile ? path.dirname(cfile) : pkg.dir;
  const projects = [];
  const one = (c, base) => {
    if (!c || typeof c !== 'object' || isUnread(c)) return { unread: 'a project that is not a value lean reads' };
    const u = unreadIn(c, ['rootDir', 'roots', 'testMatch', 'testRegex', 'testPathIgnorePatterns']); if (u) return { unread: u };
    const rootDir = typeof c.rootDir === 'string' ? path.resolve(base, c.rootDir) : base;
    const sub = (x) => String(x).replace(/<rootDir>/g, rootDir);
    const roots = (Array.isArray(c.roots) ? c.roots : ['<rootDir>']).map((r) => path.resolve(rootDir, sub(r)));
    const regexes = c.testRegex == null ? null : (Array.isArray(c.testRegex) ? c.testRegex : [c.testRegex]).map((r) => new RegExp(sub(r)));
    const globs = regexes ? null : (Array.isArray(c.testMatch) ? c.testMatch : JEST_TEST_MATCH).map((g) => jestGlob(sub(g)));
    const ignore = (Array.isArray(c.testPathIgnorePatterns) ? c.testPathIgnorePatterns : ['/node_modules/']).map((r) => new RegExp(sub(r)));
    return { roots, regexes, globs, ignore };
  };
  if (Array.isArray(cfg.projects)) {
    for (const p of cfg.projects) {
      if (typeof p === 'string') {
        for (const f of globFiles(cdir, p.replace(/<rootDir>/g, typeof cfg.rootDir === 'string' ? path.resolve(cdir, cfg.rootDir) : cdir))) {
          if (isDir(f)) { const cf = configFileFor(f, pkg.runner, null); let pc = null; try { pc = cf ? ev.module(cf).default : (readJson(path.join(f, 'package.json')) ?? {})[pkg.runner] ?? {}; } catch { pc = null; } projects.push(one(pc, cf ? path.dirname(cf) : f)); }
          else { let pc = null; try { pc = ev.module(f).default; } catch { pc = null; } projects.push(one(pc, path.dirname(f))); }
        }
      } else projects.push(one(p, cdir));
    }
  } else projects.push(one(cfg, cdir));
  const bad = projects.find((x) => x.unread);
  if (bad) return { unread: `the jest project selection does not read: ${bad.unread}` };
  if (!projects.length) return { unread: 'the jest projects list names no project lean finds' };
  const selects = (abs) => projects.some((pr) => pr.roots.some((r) => abs.startsWith(r + path.sep)) && (pr.regexes ? pr.regexes.some((re) => re.test(abs)) : pr.globs.some((re) => re.test(abs))) && !pr.ignore.some((re) => re.test(abs)));
  return { config: cfile, selects, roots: [...new Set(projects.flatMap((pr) => pr.roots))] };
}
// vitest: under the project's `dir` (default its root), its include globs (relative to it), none of its exclude globs, and
// a filter the test command hands vitest (`vitest run src/`) as part of the path; a workspace or `projects` list: the
// project that holds the file, its test block over the root's
const VITEST_INCLUDE = ['**/*.{test,spec}.?(c|m)[jt]s?(x)'];
const VITEST_EXCLUDE = ['**/node_modules/**', '**/dist/**', '**/.{idea,git,cache,output,temp}/**'];
function vitestSelectionOf(file, pkg, run = undefined) {
  const ev = new Evaluator();
  const wr = wrapperReading(pkg, 'vitest'); if (wr?.unread) return { unread: wr.unread };
  const cf = wr?.config ?? configOf(pkg, pkg.runner, ev);
  let cfg = cf ? ev.module(cf).default : null;
  if (typeof cfg === 'function' || isUnread(cfg)) return { unread: `the vitest config of ${pkg.dir} is not a value lean reads (${isUnread(cfg) ? cfg.$unread : 'a function'})` };
  const cdir = cf ? path.dirname(cf) : pkg.dir;
  // (m-go-kinds, selection-root) vitest's `root` defaults to the folder the command runs in (process.cwd()), not the
  // config file's; a project's, to its own config's folder (below). LEAN_BREAK=selection-root: the config's folder, as before
  let { test, root, projects } = vitestBlock(cfg, file, ev, cdir), base = broken('selection-root') ? cdir : ((run ?? runFor(pkg, pkg.runner))?.cwd ?? pkg.dir);
  if (projects) {
    const p = projectFor(projects, path.resolve(file), cdir, ev);
    if (p) { const pc = p.inline ?? (p.config ? ev.module(p.config).default : null); if (typeof pc === 'function' || isUnread(pc)) return { unread: 'a vitest project that is not a value lean reads' }; const pb = vitestBlock(pc, file, ev, p.config ? path.dirname(p.config) : p.dir); test = { ...test, ...pb.test }; root = pb.root ?? root; base = p.config ? path.dirname(p.config) : p.dir; }
  }
  // (lane m-world-restate, design/m-world-test-root.md) vitest's own project root, `test.root`, over Vite's `root`: a config
  // kept in a sub-folder sets the package's root from its own place. LEAN_BREAK=m-world-test-root: Vite's `root` alone, as before
  const testRoot = !broken('m-world-test-root') && test && Object.hasOwn(test, 'root');
  const u = unreadIn(test, ['include', 'exclude', 'dir', ...(testRoot ? ['root'] : [])]) ?? unreadIn(root, ['root']); if (u) return { unread: `the vitest selection does not read: ${u}` };
  const rootOf = testRoot && typeof test.root === 'string' ? test.root : root?.root;
  const rootDir = typeof rootOf === 'string' ? path.resolve(base, rootOf) : base;
  const dir = typeof test.dir === 'string' ? path.resolve(rootDir, test.dir) : rootDir;
  const include = (Array.isArray(test.include) ? test.include : VITEST_INCLUDE).map((g) => jestGlob(String(g).replace(/^\.\//, '')));
  const exclude = (Array.isArray(test.exclude) ? test.exclude : VITEST_EXCLUDE).map((g) => jestGlob(String(g).replace(/^\.\//, '')));
  const filters = ((run ?? runFor(pkg, pkg.runner))?.operands ?? []).map((f) => f.replace(/^\.\//, '')).filter(Boolean);
  const selects = (abs) => { if (!abs.startsWith(dir + path.sep)) return false; const rel = path.relative(dir, abs).split(path.sep).join('/'); return include.some((re) => re.test(rel)) && !exclude.some((re) => re.test(rel)) && (!filters.length || filters.some((f) => posixOf(abs).includes(f))); };
  return { config: cf, selects, roots: [dir], byPath: true }; // (selection-by-path) a run may name one file: include set to it, the config kept
}
// mocha: its spec (the config's, else the test command's operands, else ./test), a folder's files of its extensions (the
// folder's own unless recursive), a glob's matches, none of its ignore globs; read from where the command runs
function mochaSelectionOf(file, pkg, run1 = undefined) {
  const ev = new Evaluator();
  const wr = wrapperReading(pkg, 'mocha'); if (wr?.unread) return { unread: wr.unread };
  const run0 = run1 ?? runFor(pkg, 'mocha'), at = run0?.cwd ?? pkg.dir;
  const cf = ['.mocharc.js', '.mocharc.cjs', '.mocharc.yaml', '.mocharc.yml', '.mocharc.jsonc', '.mocharc.json'].map((n) => path.join(at, n)).find(isFile) ?? null; // mocha's own lookup order
  let cfg = null;
  if (cf && /\.ya?ml$/.test(cf)) return { unread: `the mocha config ${path.basename(cf)} is YAML, which lean does not read` };
  if (cf && /\.jsonc?$|\.mocharc$/.test(cf)) cfg = readJson(cf);
  else if (cf && path.basename(cf) === 'package.json') cfg = (readJson(cf) ?? {}).mocha ?? {};
  else if (cf) cfg = ev.module(cf).default;
  else cfg = (readJson(path.join(pkg.dir, 'package.json')) ?? {}).mocha ?? {};
  if (typeof cfg === 'function' || isUnread(cfg)) return { unread: `the mocha config of ${pkg.dir} is not a value lean reads` };
  cfg = cfg && typeof cfg === 'object' ? cfg : {};
  const u = unreadIn(cfg, ['spec', 'extension', 'ignore', 'recursive']); if (u) return { unread: `the mocha selection does not read: ${u}` };
  const run = run1 ?? runFor(pkg, 'mocha'), cwd = run?.cwd ?? pkg.dir, flags = run?.flags ?? [];
  const flag = (n) => { const i = flags.indexOf(n); return i >= 0 ? flags[i + 1] : null; };
  const specs = run?.operands?.length ? run.operands : cfg.spec != null ? [].concat(cfg.spec) : ['./test'];
  const exts = [].concat(cfg.extension ?? flag('--extension') ?? ['js', 'cjs', 'mjs']).map((e) => `.${String(e).replace(/^\./, '')}`);
  const recursive = !!cfg.recursive || flags.includes('--recursive');
  const ignore = [].concat(cfg.ignore ?? []).map((g) => globRe(cwd, String(g)));
  const selects = (abs) => {
    const p = posixOf(abs);
    if (ignore.some((re) => re.test(p))) return false;
    return specs.some((sp) => { if (/[*?{]/.test(sp)) return globRe(cwd, sp).test(p); const at = path.resolve(cwd, sp); if (at === path.resolve(abs)) return true; if (!isDir(at)) return false; const rel = path.relative(at, abs); return !rel.startsWith('..') && !path.isAbsolute(rel) && (recursive || !rel.includes(path.sep)) && exts.some((e) => abs.endsWith(e)); });
  };
  const roots = specs.map((sp) => { if (/[*?{]/.test(sp)) { const segs = sp.split('/'); const k = segs.findIndex((x) => /[*?{]/.test(x)); return path.resolve(cwd, segs.slice(0, k).join('/') || '.'); } const at = path.resolve(cwd, sp); return isDir(at) ? at : path.dirname(at); });
  return { config: cf, selects, roots: [...new Set(roots)], byPath: true }; // (selection-by-path) a file operand runs
}
// node:test: the test command's file or glob operands, else Node's own default names (DEFAULT_TEST: *.test.*, *-test.*,
// *_test.*, test-*.*, test.*, a test/ folder's files), outside node_modules, from where the command runs. No command: no row
function nodeTestSelectionOf(file, pkg, run1 = undefined) {
  const run = run1 ?? runFor(pkg, 'node:test'); if (!run) return null;
  if (run.launcher && !(run.operands ?? []).length) return { unread: `selection not read: ${run.launcher} names no pattern, and its default is its own` }; // (runner-launchers)
  const cwd = run.cwd, ops = run.operands ?? [];
  const selects = ops.length ? (abs) => ops.some((op) => namesFile(op, cwd, 'node:test', abs)) : (abs) => { const rel = path.relative(cwd, abs); return !rel.startsWith('..') && !path.isAbsolute(rel) && !rel.split(path.sep).includes('node_modules') && DEFAULT_TEST['node:test'](rel.split(path.sep).join('/')); };
  return { config: run.manifest, selects, roots: [cwd], byPath: true }; // (selection-by-path) a file operand runs
}
// the rows: a runner here has its selection read; any other keeps the writer's place. (m-go-kinds, selection-by-path)
// A row's reading says `byPath` when the runner's run can name one file outside its selection and keep the package's
// own config (vitest: include set to the file; mocha and node:test: a file operand); jest's cannot (its run by path
// keeps only the paths its selection names), so its reading says nothing of it
export const SELECTION = { jest: jestSelectionOf, vitest: vitestSelectionOf, mocha: mochaSelectionOf, 'node:test': nodeTestSelectionOf };
// the selection of several runs: unread when one is (or null when none reads), else a test any run selects, from every run's roots
function anyRun(sels) {
  const unread = sels.find((x) => x?.unread); if (unread) return unread;
  const read = sels.filter(Boolean); if (!read.length) return null;
  return { ...read[0], selects: (abs) => read.some((x) => x.selects(abs)), roots: [...new Set(read.flatMap((x) => x.roots ?? []))], byPath: read.every((x) => x.byPath) };
}
export function testSelection(file) {
  if (broken('test-placement')) return null;
  const pkg = packageOf(file); const read = pkg && Object.hasOwn(SELECTION, pkg.runner) ? SELECTION[pkg.runner] : null;
  if (!read) return null;
  // (lane m-merge-lean, design/test-placement.md "Every script") a manifest with several test scripts of the runner, each
  // handing it its own folders or files: the package selects a test when any of them does (each read as its own run).
  // Before, the first script's reading was the package's: a unit only a later script runs had its test moved into the
  // first script's folders. A script lean cannot read leaves the selection unread (the place kept), as one script's does.
  // LEAN_BREAK=selection-every-script: the first script's reading alone, as before
  const runs = broken('selection-every-script') ? [] : runsFor(pkg, pkg.runner);
  let sel; try { sel = runs.length > 1 ? anyRun(runs.map((r) => read(file, pkg, r))) : read(file, pkg); } catch (e) { return { unread: `the ${pkg.runner} selection does not read (${String(e?.message ?? e).slice(0, 80)})` }; }
  if (!sel || sel.unread) return sel;
  // the folders holding a test the selection names, nearest the file first (the longest shared path, then the shallower)
  const nearest = (abs) => {
    const found = new Map(); let seen = 0;
    const walkDir = (d) => { if (seen > SELECT_WALK) return; let es; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; } for (const e of es) { if (++seen > SELECT_WALK) return; const f = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) walkDir(f); } else if (/\.[cm]?[jt]sx?$/.test(e.name) && sel.selects(f) && !found.has(d)) found.set(d, f); } };
    for (const r of sel.roots) walkDir(r);
    const from = path.dirname(path.resolve(abs)).split(path.sep);
    const shared = (d) => { const p = d.split(path.sep); let k = 0; while (k < p.length && k < from.length && p[k] === from[k]) k++; return k; };
    return [...found].sort(([a], [b]) => shared(b) - shared(a) || a.split(path.sep).length - b.split(path.sep).length || (a < b ? -1 : 1)).map(([dir, example]) => ({ dir, example }));
  };
  return { ...sel, runner: pkg.runner, nearest };
}
// ----- (m-reach, node-import-form) the runner's loader (runner-table.mjs `loader`) and the package's own form -----
// A runner whose row says its loader finds no relative source without its extension (node:test and mocha load a test
// through node's own resolver, where an ES module's relative specifier is the file's whole name) writes a TypeScript
// source by its whole name, unless the package's own tests show otherwise: where most relative imports of the tests its
// selection names nearest the file are bare names that resolve only with an extension added, the package runs its tests
// under a loader that resolves them (`--import tsx`, ts-node), and the bare name is the package's form.
const OWN_TESTS_READ = 8; // the nearest folders of the selection whose example test is read (design/constants.md)
const OWN_RELATIVE = /^\s*(?:import\b[^'"\n]*?from\s*|\}\s*from\s*|import\s*|export\b[^'"\n]*?from\s*|(?:const|let|var)\b[^'"\n]*=\s*(?:await\s+)?(?:require|import)\s*\(\s*)(['"])(\.{1,2}\/[^'"\n]+)\1/gm;
const wholeAt = new Map();
// whether a test of `file` run by `runner` names a relative TypeScript source by its whole file name: the runner's row,
// then the package's own tests' form (more bare names that resolve only with an extension than whole names: false)
export function wholeNames(file, runner) {
  const row = runnerRow(runner)?.loader; if (!row || row.bare || row.ts !== 'own') return false;
  const key = `${runner}\0${path.dirname(path.resolve(file))}`; if (wholeAt.has(key)) return wholeAt.get(key);
  const isFile = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
  const withExt = (p) => { let names = []; try { names = fs.readdirSync(path.dirname(p)); } catch { names = []; } const b = path.basename(p); return names.some((n) => n.startsWith(`${b}.`) && /^\.[cm]?[jt]sx?$/.test(n.slice(b.length)) && isFile(path.join(path.dirname(p), n))); };
  let sel = null; try { sel = testSelection(file); } catch { sel = null; }
  let named = 0, bare = 0;
  const examples = sel && !sel.unread && typeof sel.nearest === 'function' ? sel.nearest(file).slice(0, OWN_TESTS_READ).map((x) => x.example) : [];
  for (const t of examples) {
    const source = text(t) ?? '';
    // Explicit type-only declarations disappear before the native resolver sees the test.
    const erased = broken('native-runtime-imports') ? [] : ts.createSourceFile(t, source, ts.ScriptTarget.Latest).statements
      .filter((st) => (ts.isImportDeclaration(st) && st.importClause?.isTypeOnly) || (ts.isExportDeclaration(st) && st.isTypeOnly));
    for (const m of source.matchAll(OWN_RELATIVE)) {
      const atName = m.index + m[0].lastIndexOf(m[2]);
      if (erased.some((st) => st.pos <= atName && atName < st.end)) continue;
      const at = path.resolve(path.dirname(t), m[2]);
      if (isFile(at)) named++; else if (withExt(at)) bare++;
    }
  }
  const whole = !(bare > named);
  wholeAt.set(key, whole); return whole;
}

// ----- (lane m-hard-survivors-writer-faults, design/node-module-type.md) the module type node's own loader reads -----
// Node reads a `.ts`, `.tsx`, `.js` or `.jsx` file by the "type" of the nearest package.json, and where that field says
// "commonjs" outright it reads the file as CommonJS with no syntax detection (Node's documentation, "Determining module
// system"). A unit written in module syntax (an import or an export the run keeps) in such a package loads in no test node
// runs: an ES test cannot import its named exports ("does not provide an export named"), and a CommonJS test cannot require
// it ("Failed to load the ES module"). The rule speaks only for a runner whose row loads through node's own loader (the
// `loader` column: ts `own`), and only where the package's own tests show no way: a test its selection names near the file
// means the package runs its tests under something that loads them, and the rule says nothing. Returns the reason a writer
// gives for writing no test, or null. LEAN_BREAK=node-module-type: null, as before
// read at each call: ts comes through an import cycle and is not bound while this module first evaluates
const keptExports = () => new Set([ts.SyntaxKind.FunctionDeclaration, ts.SyntaxKind.ClassDeclaration, ts.SyntaxKind.VariableStatement, ts.SyntaxKind.EnumDeclaration, ts.SyntaxKind.ModuleDeclaration]);
function keptModuleSyntax(file, src) {
  const sf = ts.createSourceFile(String(file), src, ts.ScriptTarget.Latest, false, ts.getScriptKindFromFileName(String(file))); // TypeScript's own reading of the name
  const KEPT_EXPORT = keptExports();
  return sf.statements.some((s) => {
    if (ts.isImportDeclaration(s)) return !s.importClause?.isTypeOnly;
    if (ts.isExportDeclaration(s)) return !s.isTypeOnly;
    if (ts.isExportAssignment(s)) return !s.isExportEquals;
    const flags = KEPT_EXPORT.has(s.kind) ? ts.getCombinedModifierFlags(s) : 0;
    return !!(flags & ts.ModifierFlags.Export) && !(flags & ts.ModifierFlags.Ambient); // `export declare` is erased
  });
}
export function nodeTypeRefusal(file, runner) {
  if (broken('node-module-type')) return null;
  const row = runnerRow(runner)?.loader; if (!row || row.bare || row.ts !== 'own') return null;
  const ext = path.extname(String(file)); if (!/^\.[jt]sx?$/.test(ext)) return null; // the extensions whose module kind the package's type decides
  let d = path.dirname(path.resolve(file)), manifest = null;
  for (;;) { const p = path.join(d, 'package.json'); if (fs.existsSync(p)) { manifest = p; break; } const up = path.dirname(d); if (up === d) break; d = up; }
  if (!manifest) return null;
  let type; try { type = JSON.parse(fs.readFileSync(manifest, 'utf8'))?.type; } catch { return null; }
  if (type !== 'commonjs') return null;
  const src = text(file); if (src == null) return null;
  let kept = false; try { kept = keptModuleSyntax(file, src); } catch { return null; }
  if (!kept) return null;
  let sel = null; try { sel = testSelection(file); } catch { sel = null; }
  if (sel && !sel.unread && typeof sel.nearest === 'function' && sel.nearest(file).length) return null;
  const at = path.relative(path.dirname(path.resolve(file)), manifest).split(path.sep).join('/');
  return `the ${runner} runner loads a test through node's own loader, and the nearest package.json (${at}) declares "type": "commonjs": node reads the unit's ${ext} file as CommonJS, but the file is written in module syntax (import/export), so no test form loads it (an ES test cannot import its named exports, a CommonJS test cannot require it), and the package has no own test that shows another loader`;
}
