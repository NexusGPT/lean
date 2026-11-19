#!/usr/bin/env node
// What a run of the repository's own tests needs to record a unit's calls (lane m-hard-survivors, design/real-recorder.md).
// lean never starts the runner: the checker's sandboxed test command runs it (the tests are code a pull request chose).
//   plan     node record-plan.mjs plan --tree <side tree> --tmp <run tmp> --module <path from the tree> --unit <C.m|f> --side <parent|candidate> [--tests a,b] [--base-config <file>]
//            It executes nothing of the tree: it reads the module and the test files as text (TypeScript's parser, the
//            import graph) and names the config by its path; the config and the setup are loaded only by the runner, in the sandbox
//            writes under <tmp>/lean-record/<side>/: the module's text with the unit's class or function wrapped, the
//            runner's setup file (exec/recorder.mjs inlined) and, for vitest, a config that loads the repository's own;
//            prints one JSON line: { runner, cwd, argv, files, env, outDir } (argv: the runner's own words, after the node
//            binary; files: the test files that reach the module, from cwd)
//   attach   node record-plan.mjs attach --tree <side tree> --tmp <run tmp> --modules a.ts,b.ts [--cwd <dir>] [--base-config <file>] --side <side> [--answers]
//            --answers: a recorded call's collaborators are watched for its length (off unless asked: the watching replaces
//            the test's own functions by proxies for the call, which a test that checks identity during the call would see)
//            the checker's mode: { runner, configArgs, env, outDir }; its own related-test command takes configArgs in place
//            of its --config and the env; every top-level unit of the modules is recorded
//   collect  node record-plan.mjs collect --dir <outDir> --side <side> --tree <side tree> (--out <calls.json> | --by-unit <dir>)
//            appends the calls the test processes wrote to <calls.json> (lean-recorded-calls/v1, exec/recorded.mjs)
// The runner's own part is the RUNNERS table below (how a setup file and the module's text reach it); everything else
// names no runner.
import { isEntry } from './file-url.mjs'; // (lane m-world-restate, design/file-url.md)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ts, topLevelFunctions } from '../common.mjs';
import { findTests, optionsFor } from './import-graph.mjs';
import { broken } from '../break.mjs'; import { runnersWith } from './runner-table.mjs'; // (lane m-reach) the runner dialect table: which runner's plan lean builds

export const SLOT = '__leanRecord';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const MAX_FILES = 12;
const q = (s) => JSON.stringify(s);
const isRoot = (d) => fs.existsSync(path.join(d, '.git')) || path.dirname(d) === d;

// ---- the wrap: the module's text with one statement at its end that hands the unit's class or function to the recorder
// (a class: its construction and every method; a function: itself; a member of a module-level object: that member).
// null when the binding cannot be reached from the module's top level
export function wrapModule(text, file, unit, rel) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : /\.[cm]?js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS);
  const u = topLevelFunctions(sf).get(unit); if (!u) return null;
  let out = text;
  const letOf = (name) => { for (const st of sf.statements) if (ts.isVariableStatement(st) && (st.declarationList.flags & ts.NodeFlags.Const) && st.declarationList.declarations.some((d) => ts.isIdentifier(d.name) && d.name.text === name)) { const at = st.declarationList.getStart(sf); if (out.slice(at, at + 5) === 'const') out = out.slice(0, at) + 'let  ' + out.slice(at + 5); } };
  let body;
  if (u.cls || u.className) {
    const cls = u.className ?? u.cls?.name?.text; if (!cls || cls === 'default' || u.accessor) return null;
    letOf(cls); body = `${cls} = __o.cls(${cls}, ${q(cls)}, ${q(rel)});`;
  } else if (unit.includes('.')) {
    const at = unit.lastIndexOf('.'), holder = unit.slice(0, at), key = unit.slice(at + 1), root = holder.split('.')[0];
    if (root === 'exports' || root === 'default' || !/^[A-Za-z_$][\w$]*$/.test(root)) return null;
    body = `__o.member(${holder}, ${q(key)}, ${q(unit)}, ${q(rel)});`;
  } else {
    if (unit === 'default' || !/^[A-Za-z_$][\w$]*$/.test(unit)) return null;
    letOf(unit); body = `${unit} = __o.fn(${unit}, ${q(unit)}, ${q(rel)});`;
  }
  return `${out}\n/* v8 ignore start */\n/* node:coverage disable */\n/* istanbul ignore next */\n${body.replace(/__o\./g, `globalThis[${q(SLOT)}].`)}\n/* node:coverage enable */\n/* v8 ignore stop */\n`; // one plain statement, as wrapAll's
}

// every unit of a module at its top level: each class once (its construction and methods), each function, each member
// of a module-level object; one guarded statement each, so a binding that cannot be wrapped leaves the others
export function wrapAll(text, file, rel) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : /\.[cm]?js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS);
  let out = text; const lets = new Set(), bodies = [], classes = new Set();
  for (const [unit, u] of topLevelFunctions(sf)) {
    if (u.cls || u.className) { const cls = u.className ?? u.cls?.name?.text; if (!cls || cls === 'default' || classes.has(cls)) continue; classes.add(cls); lets.add(cls); bodies.push([`${cls}.constructor`, `${cls} = __o.cls(${cls}, ${q(cls)}, ${q(rel)});`]); continue; }
    if (unit.includes('.')) { const at = unit.lastIndexOf('.'), holder = unit.slice(0, at), key = unit.slice(at + 1), root = holder.split('.')[0]; if (root === 'exports' || root === 'default' || !/^[A-Za-z_$][\w$]*$/.test(root)) continue; bodies.push([unit, `__o.member(${holder}, ${q(key)}, ${q(unit)}, ${q(rel)});`]); continue; }
    if (unit === 'default' || !/^[A-Za-z_$][\w$]*$/.test(unit)) continue;
    lets.add(unit); bodies.push([unit, `${unit} = __o.fn(${unit}, ${q(unit)}, ${q(rel)});`]);
  }
  if (!bodies.length) return null;
  // a CommonJS module exported its bindings before the hand-over runs: the original is kept, and the recorder puts the
  // wrapper wherever the module exported it (module.exports itself or one of its fields); one plain statement each
  const cjs = /\bmodule\.exports\b|(^|[^.\w])exports\.[A-Za-z_$][\w$]*\s*=/m.test(text) && !/^\s*export\s/m.test(text);
  if (cjs) for (let i = bodies.length - 1; i >= 0; i--) { const m = /^([A-Za-z_$][\w$]*) = __o\./.exec(bodies[i][1]); if (!m) continue; const keep = `__leanKept_${m[1]}`; bodies.splice(i, 1, [bodies[i][0], `var ${keep} = ${m[1]};`], bodies[i], [bodies[i][0], `__o.exported(module, ${keep}, ${m[1]});`]); }
  for (const name of lets) for (const st of sf.statements) if (ts.isVariableStatement(st) && (st.declarationList.flags & ts.NodeFlags.Const) && st.declarationList.declarations.some((d) => ts.isIdentifier(d.name) && d.name.text === name)) { const at = st.declarationList.getStart(sf); if (out.slice(at, at + 5) === 'const') out = out.slice(0, at) + 'let  ' + out.slice(at + 5); }
  // one plain statement per unit, no function, no condition (a function or a branch would be read as the module's
  // coverage; the ignore hints take statements out of it): the coverage reading of the module's own lines is the run's without
  // the recorder (harness tests/test_recorder.py). The setup file installs the recorder before any module loads; its
  // methods never throw
  const flat = (body) => `/* istanbul ignore next */\n${body.replace(/__o\./g, `globalThis[${q(SLOT)}].`)}`;
  return `${out}\n/* v8 ignore start */\n/* node:coverage disable */\n${bodies.map(([, b]) => flat(b)).join('\n')}\n/* node:coverage enable */\n/* v8 ignore stop */\n`;
}

// ---- the runners: how each takes a setup file and the module's wrapped text. One entry per runner; vitest is built
const recorderText = () => fs.readFileSync(path.join(HERE, 'recorder.mjs'), 'utf8').replace(/^export /gm, '');
function nearest(dir, test) { for (let d = path.resolve(dir); ; d = path.dirname(d)) { const r = test(d); if (r) return r; if (isRoot(d)) return null; } }
function viteOf(vitestDir) {
  return nearest(vitestDir, (d) => {
    for (const p of [path.join(d, 'node_modules', 'vite', 'package.json'), ...(path.basename(d) === 'node_modules' ? [path.join(d, 'vite', 'package.json')] : [])]) {
      if (!fs.existsSync(p)) continue;
      try { const j = JSON.parse(fs.readFileSync(p, 'utf8')); const e = j.exports?.['.']; const rel = typeof e === 'string' ? e : e?.import?.default ?? e?.import ?? e?.default ?? j.module ?? j.main; if (typeof rel === 'string') return path.join(path.dirname(p), rel); } catch { /* the next */ }
    }
    return null;
  });
}
const CONFIGS = ['vitest.config.ts', 'vitest.config.mts', 'vitest.config.js', 'vitest.config.mjs', 'vitest.config.cts', 'vitest.config.cjs', 'vite.config.ts', 'vite.config.mts', 'vite.config.js', 'vite.config.mjs'];
export const RUNNERS = {
  vitest: {
    find(dir) { const pkg = nearest(dir, (d) => { const p = path.join(d, 'node_modules', 'vitest', 'package.json'); return fs.existsSync(p) ? p : null; }); if (!pkg) return null; const real = fs.realpathSync(path.dirname(pkg)); const vite = viteOf(real); return vite ? { bin: path.join(path.dirname(pkg), 'vitest.mjs'), vite } : null; },
    configOf(dir) { return nearest(dir, (d) => { for (const c of CONFIGS) if (fs.existsSync(path.join(d, c))) return { file: path.join(d, c), root: d }; return fs.existsSync(path.join(d, 'package.json')) ? { file: null, root: d } : null; }) ?? { file: null, root: dir }; },
    setup: (outVar, answers = false) => `import fs from 'node:fs';\nimport { beforeEach, afterAll } from 'vitest';\n${recorderText()}\nconst rec = globalThis[${q(SLOT)}] ?? (globalThis[${q(SLOT)}] = makeRecorder());\nrec.state.answers = ${!!answers && !broken('recorded-answers')};\nbeforeEach((ctx) => { rec.startTest(ctx.task?.name ?? null, ctx.task?.file?.filepath ?? null); });\nafterAll(async () => { await new Promise((r) => setTimeout(r, 0)); const dir = process.env[${q(outVar)}]; if (dir) fs.writeFileSync(dir + '/' + process.pid + '-' + Math.random().toString(36).slice(2) + '.json', JSON.stringify({ calls: rec.state.calls, failures: rec.state.failures, wrapped: rec.state.wrapped })); });\n`,
    // the repository's config loaded by vite as vitest loads it, the module's wrapped text served for its paths, the setup appended
    config: ({ vite, repoConfig, root, served, setup, cacheDir }) => `import fs from 'node:fs';\nconst { loadConfigFromFile } = await import(${q(vite)});\n${repoConfig ? `const loaded = await loadConfigFromFile({ command: 'serve', mode: 'test' }, ${q(repoConfig)}, ${q(root)});\nconst b = loaded?.config ?? {};\n` : 'const b = {};\n'}const SERVED = new Map(${q(Object.entries(served))});\nconst t = b.test ?? {};\nexport default { ...b, root: ${q(root)}, cacheDir: ${q(cacheDir)}, plugins: [...(b.plugins ?? []), { name: 'lean-record', enforce: 'pre', load(id) { const w = SERVED.get(id.split('?')[0]); return w ? fs.readFileSync(w, 'utf8') : null; } }], test: { ...t, setupFiles: [...[].concat(t.setupFiles ?? []), ${q(setup)}], watch: false } };\n`, // SERVED: a module's path (and real path) to its wrapped text
    argv: ({ bin, config, root }) => [bin, 'run', '--config', config, '--root', root, '--coverage.enabled=false', '--reporter=dot'],
    attach({ root, cwd, dir, served, baseConfig, at, outVar, answers = false }) {
      const cfg = baseConfig ? { file: path.resolve(root, baseConfig), root: path.dirname(path.resolve(root, baseConfig)) } : this.configOf(path.join(root, cwd));
      const setup = path.join(dir, 'lean-record.setup.mjs'); fs.writeFileSync(setup, this.setup(outVar, answers));
      const config = path.join(dir, 'lean-record.config.mjs');
      fs.writeFileSync(config, this.config({ vite: at.vite, repoConfig: cfg.file, root: cfg.root, served, setup, cacheDir: path.join(dir, 'cache') }));
      return { configArgs: ['--config', config] };
    },
  },
  // jest: --setupFilesAfterEnv <setup>, the module through a transformer that wraps it; node:test and mocha: --import
  // <setup> with a module.register load hook. Not built: a tree whose tests run under one of them gets `runner: null`
  // node:test: each test file runs in a process node starts; NODE_OPTIONS carries `--import <hand-over>` to every one of
  // them. The hand-over installs the recorder and serves the changed modules' wrapped text through module.registerHooks
  // (import and require alike); each process writes its calls at exit. node:test names no test to code outside it: a
  // call's `test` is null, its `testFile` the process's test file
  'node:test': {
    find() { return { node: process.execPath }; },
    attach({ dir, served, outVar, answers = false }) {
      const hand = path.join(dir, 'lean-record.register.mjs');
      fs.writeFileSync(hand, `import fs from 'node:fs';\nimport { registerHooks } from 'node:module';\nimport { fileURLToPath } from 'node:url';\n${recorderText()}\nconst rec = globalThis[${q(SLOT)}] ?? (globalThis[${q(SLOT)}] = makeRecorder());\nrec.state.answers = ${!!answers && !broken('recorded-answers')};\nrec.startTest(null, process.argv[1] ?? null);\nconst SERVED = new Map(${q(Object.entries(served))});\nregisterHooks({ load(url, context, nextLoad) { const r = nextLoad(url, context); let p = null; try { p = url.startsWith('file:') ? fileURLToPath(url) : null; } catch { p = null; } const w = p && SERVED.get(p); return w ? { ...r, source: fs.readFileSync(w, 'utf8'), shortCircuit: true } : r; } });\nprocess.on('exit', () => { const dir = process.env[${q(outVar)}]; if (dir && rec.state.calls.length) fs.writeFileSync(dir + '/' + process.pid + '-' + Math.random().toString(36).slice(2) + '.json', JSON.stringify({ calls: rec.state.calls, failures: rec.state.failures, wrapped: rec.state.wrapped })); });\n`);
      return { configArgs: [], envAppend: { NODE_OPTIONS: `--import ${pathToFileURL(hand).href}` } };
    },
  },
  // jest: lean's config (loaded by jest in the sandbox) loads the command's own config, keeps its rootDir, puts first a
  // transform for the changed modules alone that serves their wrapped text and hands it to the transform the repository's
  // config picks for that file (babel-jest when it names none), so jest's own coverage instruments it as before, and adds
  // the setup file (the recorder; each test named by expect.getState(); the calls written after the file's tests). jest's
  // cache is in the run's tmp. A config jest reads through its own TypeScript loader (jest.config.ts) is not loaded here
  jest: {
    find(dir) { const pkg = nearest(dir, (d) => { const p = path.join(d, 'node_modules', 'jest', 'package.json'); return fs.existsSync(p) ? p : null; }); return pkg ? { jest: path.dirname(pkg) } : null; },
    configOf(dir) { return nearest(dir, (d) => { for (const c of ['jest.config.js', 'jest.config.cjs', 'jest.config.mjs', 'jest.config.json']) if (fs.existsSync(path.join(d, c))) return { file: path.join(d, c), root: d }; const pj = path.join(d, 'package.json'); if (fs.existsSync(pj)) { let j = null; try { j = JSON.parse(fs.readFileSync(pj, 'utf8')); } catch { j = null; } return { file: j && j.jest ? pj : null, root: d }; } return null; }) ?? { file: null, root: dir }; },
    attach({ root, cwd, dir, served, baseConfig, outVar, answers = false }) {
      const cfg = baseConfig ? { file: path.resolve(root, baseConfig), root: path.dirname(path.resolve(root, baseConfig)) } : this.configOf(path.join(root, cwd));
      const setup = path.join(dir, 'lean-record.jest-setup.cjs');
      fs.writeFileSync(setup, `const fs = require('node:fs');\n${recorderText()}\nconst rec = globalThis[${q(SLOT)}] ?? (globalThis[${q(SLOT)}] = makeRecorder());\nrec.state.answers = ${!!answers && !broken('recorded-answers')};\nbeforeEach(() => { const st = expect.getState(); rec.startTest(st.currentTestName ?? null, st.testPath ?? null); });\nafterAll(async () => { await new Promise((r) => setTimeout(r, 0)); const dir = process.env[${q(outVar)}]; if (dir) fs.writeFileSync(dir + '/' + process.pid + '-' + Math.random().toString(36).slice(2) + '.json', JSON.stringify({ calls: rec.state.calls, failures: rec.state.failures, wrapped: rec.state.wrapped })); });\n`);
      const transformer = path.join(dir, 'lean-record.jest-transform.cjs');
      fs.writeFileSync(transformer, `const fs = require('node:fs'), path = require('node:path'), { createRequire } = require('node:module');\nconst SERVED = new Map(${q(Object.entries(served))});\nconst made = new Map();\nconst of = (d, rootDir) => { const key = JSON.stringify(d); if (!made.has(key)) { let t = createRequire(path.join(rootDir, 'x.js'))(d.module); t = t && t.default ? t.default : t; if (t && t.createTransformer) t = t.createTransformer(d.options); made.set(key, t); } return made.get(key); };\nmodule.exports = { process(src, filename, options) { const d = (options.transformerConfig && options.transformerConfig.delegates || {})[filename] || { module: 'babel-jest', options: {} }; const w = SERVED.get(filename); return of(d, options.config.rootDir).process(w ? fs.readFileSync(w, 'utf8') : src, filename, options); } };\n`);
      const config = path.join(dir, 'lean-record.jest.config.cjs');
      fs.writeFileSync(config, `const path = require('node:path');\nconst FILE = ${q(cfg.file)}, ROOT = ${q(cfg.root)}, SERVED = ${q(Object.keys(served))}, TRANSFORMER = ${q(transformer)}, SETUP = ${q(setup)}, CACHE = ${q(path.join(dir, 'cache'))};\nconst esc = (s) => s.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');\nmodule.exports = async () => {\n  let b = {};\n  if (FILE) { const m = FILE.endsWith('package.json') ? require(FILE).jest : require(FILE); b = (m && m.default) || m || {}; if (typeof b === 'function') b = await b(); }\n  const rootDir = b.rootDir ? path.resolve(ROOT, b.rootDir.replace('<rootDir>', ROOT)) : ROOT;\n  const own = Object.entries(b.transform || { '\\\\.[jt]sx?$': 'babel-jest' });\n  const delegates = {};\n  for (const f of SERVED) { const hit = own.find(([re]) => new RegExp(re).test(f)); const v = hit ? hit[1] : 'babel-jest'; delegates[f] = Array.isArray(v) ? { module: v[0], options: v[1] || {} } : { module: v, options: {} }; }\n  const transform = { [SERVED.map(esc).join('|')]: [TRANSFORMER, { delegates }], ...Object.fromEntries(own) };\n  return { ...b, rootDir, transform, setupFilesAfterEnv: [...(b.setupFilesAfterEnv || []), SETUP], cacheDirectory: CACHE };\n};\n`);
      return { configArgs: ['--config', config] };
    },
  },
};
// mocha runs in node (and c8 starts node again for its coverage): node:test's hand-over through NODE_OPTIONS reaches it
// unchanged; mocha names its tests to its own reporter only, so a call's `test` is null there too
RUNNERS.mocha = RUNNERS['node:test'];

export function plan({ tree, tmp, module: rel, unit, side, tests = null, baseConfig = null }) {
  if (broken('real-recorder')) return { runner: null, note: 'LEAN_BREAK=real-recorder' };
  const root = path.resolve(tree), file = path.join(root, rel);
  const dir = path.join(path.resolve(tmp), 'lean-record', side), outDir = path.join(dir, 'calls');
  fs.mkdirSync(outDir, { recursive: true });
  const text = fs.readFileSync(file, 'utf8');
  const wrappedText = wrapModule(text, file, unit, rel);
  if (!wrappedText) return { runner: null, note: `the unit's binding cannot be wrapped from the module's top level (${unit})` };
  let found = tests ? tests.map((t) => ({ file: path.resolve(root, t), depth: 1, pr: true })) : findTests({ targets: [file], prTests: [], options: optionsFor(file, true) }).tests;
  const parts = String(unit).split('.'); const name = parts[parts.length - 1] === 'constructor' ? parts[0] : parts[parts.length - 1]; // the word a calling test names
  const word = new RegExp(`\\b${name.replace(/[$]/g, '\\$&')}\\b`);
  const rank = (t) => (t.pr ? 0 : (() => { try { return word.test(fs.readFileSync(t.file, 'utf8')) ? 1 : 2; } catch { return 2; } })()) * 100 + (t.depth ?? 9);
  found = [...found].sort((x, y) => rank(x) - rank(y)).slice(0, MAX_FILES);
  if (!found.length) return { runner: null, note: 'no test file reaches the module' };
  const PLAN = runnersWith('recordPlan')[0][0], R = RUNNERS[PLAN], at = R.find(path.dirname(found[0].file));
  if (!at) return { runner: null, note: 'the test files reaching the module have no runner lean can record in (vitest is built; jest, node:test and mocha are not)' };
  const cfg = baseConfig ? { file: path.resolve(root, baseConfig), root: path.dirname(path.resolve(root, baseConfig)) } : R.configOf(path.dirname(found[0].file)); // the config the checker's own command names (--base-config), else the folder's default
  const wrapped = path.join(dir, `module${path.extname(file)}`); fs.writeFileSync(wrapped, wrappedText);
  const setup = path.join(dir, 'lean-record.setup.mjs'); fs.writeFileSync(setup, R.setup('LEAN_RECORD_OUT'));
  const config = path.join(dir, 'lean-record.config.mjs');
  const served = Object.fromEntries([...new Set([file, fs.realpathSync(file)])].map((f) => [f, wrapped]));
  fs.writeFileSync(config, R.config({ vite: at.vite, repoConfig: cfg.file, root: cfg.root, served, setup, cacheDir: path.join(dir, 'cache') }));
  return { runner: PLAN, cwd: cfg.root, argv: R.argv({ bin: at.bin, config, root: cfg.root }), files: found.map((t) => path.relative(cfg.root, t.file)), env: { LEAN_RECORD_OUT: outDir, CI: '1' }, outDir };
}

const MAX_FILE_BYTES = Number(process.env.LEAN_RECORD_MAX_FILE_BYTES) || 32 << 20, MAX_TOTAL_BYTES = 128 << 20, MAX_COLLECT = 4000; // LEAN_RECORD_MAX_FILE_BYTES: a smaller bound (tests/record-collect.mjs); 0 or absent: 32 MB
const wellFormed = (c) => c && typeof c === 'object' && !Array.isArray(c) && typeof c.unit === 'string' && Array.isArray(c.args) && (c.seq === undefined || Number.isFinite(c.seq));
// the checker's mode: its own related-test command runs, with `--config <lean's>` in place of the config it named
// (`baseConfig`, from the tree; none: the default of `cwd`) and the env. Every unit of `modules` is recorded
export function attach({ tree, tmp, modules, cwd = '.', baseConfig = null, side, runner = 'vitest', answers = false }) {
  if (broken('real-recorder')) return { runner: null, note: 'LEAN_BREAK=real-recorder' };
  const root = path.resolve(tree), dir = path.join(path.resolve(tmp), 'lean-record', side), outDir = path.join(dir, 'calls');
  const R = Object.hasOwn(RUNNERS, runner) ? RUNNERS[runner] : null;
  if (!R) return { runner: null, note: `the runner ${runner} carries no recorder yet (RUNNERS)` };
  const at = R.find(path.join(root, cwd));
  if (!at) return { runner: null, note: `no ${runner} install on the way up` };
  fs.mkdirSync(outDir, { recursive: true });
  const served = {}, wrappedUnits = [];
  modules.forEach((rel, i) => {
    const file = path.join(root, rel); let text; try { text = fs.readFileSync(file, 'utf8'); } catch { return; }
    const w = wrapAll(text, file, rel); if (!w) return;
    const wf = path.join(dir, `module-${i}${path.extname(file)}`); fs.writeFileSync(wf, w); wrappedUnits.push(rel);
    for (const f of new Set([file, fs.realpathSync(file)])) served[f] = wf;
  });
  if (!wrappedUnits.length) return { runner: null, note: 'no unit of the changed modules can be wrapped from its top level' };
  const add = R.attach({ root, cwd, dir, served, baseConfig, at, outVar: 'LEAN_RECORD_OUT', answers }); // answers: the collaborators watched only when asked (--answers) // the runner's own part: its config words, its variables
  return { runner, configArgs: add.configArgs ?? [], env: { LEAN_RECORD_OUT: outDir, ...(add.env ?? {}) }, ...(add.envAppend ? { envAppend: add.envAppend } : {}), outDir, modules: wrappedUnits };
}

export function collect({ dir, side, out = null, tree = null, byUnit = null }) {
  const base = tree ? fs.realpathSync(tree) : process.cwd(); // test files named from the side's tree
  let doc = { schema: 'lean-recorded-calls/v1', calls: [] };
  if (out) try { const d = JSON.parse(fs.readFileSync(out, 'utf8')); if (d && Array.isArray(d.calls)) doc = d; } catch { /* a new file */ }
  const runs = []; let n = 0, total = 0;
  for (const f of (fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []).filter((x) => x.endsWith('.json'))) {
    // data the tested process wrote: JSON.parse only, each file and the whole bounded, a malformed file or call is missing
    const fp = path.join(dir, f); let st; try { st = fs.lstatSync(fp); } catch { continue; }
    if (!st.isFile() || st.size > MAX_FILE_BYTES || (total += st.size) > MAX_TOTAL_BYTES) { runs.push({ file: f, skipped: !st.isFile() ? 'not a file' : 'over the size bound' }); continue; }
    let j; try { j = JSON.parse(fs.readFileSync(fp, 'utf8')); } catch { runs.push({ file: f, unreadable: true }); continue; }
    const list = j && typeof j === 'object' && Array.isArray(j.calls) ? j.calls : [];
    for (const c of list.slice(0, MAX_COLLECT)) { if (!wellFormed(c)) continue; doc.calls.push({ ...c, side, testFile: typeof c.testFile === 'string' ? path.relative(base, c.testFile) : null }); n++; }
    runs.push({ file: f, calls: (j.calls ?? []).length, wrapped: j.wrapped ?? 0, failures: (j.failures ?? []).slice(0, 3) });
  }
  (doc.runs ??= []).push({ side, processes: runs });
  if (!byUnit) { fs.writeFileSync(out, JSON.stringify(doc, null, 1)); return { side, calls: n, processes: runs.length, out }; }
  // one file per module, both sides appended to it: a unit's calls and the calls its receivers took before them (their
  // construction, their other methods) are replayed together (exec/recorded.mjs sequenceOf); index.json names, for each
  // unit (`<module>::<unit>`), the file that holds its calls
  fs.mkdirSync(byUnit, { recursive: true });
  const idxFile = path.join(byUnit, 'index.json'); let idx = {}; try { idx = JSON.parse(fs.readFileSync(idxFile, 'utf8')) ?? {}; } catch { idx = {}; }
  const modules = new Map(); for (const c of doc.calls) { const m = c.file ?? ''; if (!modules.has(m)) modules.set(m, []); modules.get(m).push(c); }
  const files = new Set(Object.values(idx)); let units = 0;
  for (const [m, list] of modules) {
    const name = Object.entries(idx).find(([k]) => k.startsWith(`${m}::`))?.[1] ?? `${files.size}.calls.json`; files.add(name);
    const f = path.join(byUnit, name);
    let d = null; try { d = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { d = null; }
    if (!d || !Array.isArray(d.calls)) d = { schema: 'lean-recorded-calls/v1', file: m, calls: [] };
    const key = (c) => JSON.stringify([c.side, c.testFile, c.test, c.seq, c.unit, c.args, c.this]); const have = new Set(d.calls.map(key));
    for (const c of list) { const k = key(c); if (!have.has(k)) { have.add(k); d.calls.push(c); } } // a later run of the same test (the whole-suite run after the related one) adds no copy
    fs.writeFileSync(f, JSON.stringify(d, null, 1));
    for (const u of new Set(list.map((c) => c.unit))) { if (!idx[`${m}::${u}`]) units++; idx[`${m}::${u}`] = name; }
  }
  fs.writeFileSync(idxFile, JSON.stringify(idx, null, 1));
  return { side, calls: n, processes: runs.length, units: Object.keys(idx).length, modules: modules.size, dir: byUnit };
}

if (isEntry(import.meta.url)) {
  const a = process.argv.slice(2), opt = (k, d = null) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const r = a[0] === 'attach' ? attach({ tree: opt('--tree'), tmp: opt('--tmp'), modules: String(opt('--modules', '')).split(',').filter(Boolean), cwd: opt('--cwd', '.'), baseConfig: opt('--base-config'), side: opt('--side'), runner: opt('--runner', 'vitest'), answers: a.includes('--answers') })
    : a[0] === 'plan' ? plan({ tree: opt('--tree'), tmp: opt('--tmp'), module: opt('--module'), unit: opt('--unit'), side: opt('--side'), tests: opt('--tests') ? opt('--tests').split(',') : null, baseConfig: opt('--base-config') })
    : a[0] === 'collect' ? collect({ dir: opt('--dir'), side: opt('--side'), out: opt('--out'), tree: opt('--tree'), byUnit: opt('--by-unit') }) : { error: 'plan or collect' };
  console.log(JSON.stringify(r));
  process.exit(r.error ? 2 : 0);
}
