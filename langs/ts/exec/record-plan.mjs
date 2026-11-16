#!/usr/bin/env node
// What a run of the repository's own tests needs to record a unit's calls (lane m-hard-survivors, design/real-recorder.md).
// lean never starts the runner: the checker's sandboxed test command runs it (the tests are code a pull request chose).
//   plan     node record-plan.mjs plan --tree <side tree> --tmp <run tmp> --module <path from the tree> --unit <C.m|f> --side <parent|candidate> [--tests a,b]
//            writes under <tmp>/lean-record/<side>/: the module's text with the unit's class or function wrapped, the
//            runner's setup file (exec/recorder.mjs inlined) and, for vitest, a config that loads the repository's own;
//            prints one JSON line: { runner, cwd, argv, files, env, outDir } (argv: the runner's own words, after the node
//            binary; files: the test files that reach the module, from cwd)
//   collect  node record-plan.mjs collect --dir <outDir> --side <side> --tree <side tree> --out <calls.json>
//            appends the calls the test processes wrote to <calls.json> (lean-recorded-calls/v1, exec/recorded.mjs)
// The runner's own part is the RUNNERS table below (how a setup file and the module's text reach it); everything else
// names no runner.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ts, topLevelFunctions } from '../common.mjs';
import { findTests, optionsFor } from './import-graph.mjs';
import { broken } from '../break.mjs';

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
  return `${out}\n;(function () { var __o = globalThis[${q(SLOT)}]; if (!__o) return; try { ${body} } catch (e) { __o.failed(${q(unit)}, String(e && e.message || e)); } })();\n`;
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
    setup: (outVar) => `import fs from 'node:fs';\nimport { beforeEach, afterAll } from 'vitest';\n${recorderText()}\nconst rec = globalThis[${q(SLOT)}] ?? (globalThis[${q(SLOT)}] = makeRecorder());\nbeforeEach((ctx) => { rec.startTest(ctx.task?.name ?? null, ctx.task?.file?.filepath ?? null); });\nafterAll(async () => { await new Promise((r) => setTimeout(r, 0)); const dir = process.env[${q(outVar)}]; if (dir) fs.writeFileSync(dir + '/' + process.pid + '-' + Math.random().toString(36).slice(2) + '.json', JSON.stringify({ calls: rec.state.calls, failures: rec.state.failures, wrapped: rec.state.wrapped })); });\n`,
    // the repository's config loaded by vite as vitest loads it, the module's wrapped text served for its paths, the setup appended
    config: ({ vite, repoConfig, root, served, wrapped, setup, cacheDir }) => `import fs from 'node:fs';\nconst { loadConfigFromFile } = await import(${q(vite)});\n${repoConfig ? `const loaded = await loadConfigFromFile({ command: 'serve', mode: 'test' }, ${q(repoConfig)}, ${q(root)});\nconst b = loaded?.config ?? {};\n` : 'const b = {};\n'}const SERVED = new Set(${q(served)});\nconst t = b.test ?? {};\nexport default { ...b, root: ${q(root)}, cacheDir: ${q(cacheDir)}, plugins: [...(b.plugins ?? []), { name: 'lean-record', enforce: 'pre', load(id) { return SERVED.has(id.split('?')[0]) ? fs.readFileSync(${q(wrapped)}, 'utf8') : null; } }], test: { ...t, setupFiles: [...[].concat(t.setupFiles ?? []), ${q(setup)}], watch: false } };\n`,
    argv: ({ bin, config, root }) => [bin, 'run', '--config', config, '--root', root, '--coverage.enabled=false', '--reporter=dot'],
  },
  // jest: --setupFilesAfterEnv <setup>, the module through a transformer that wraps it; node:test and mocha: --import
  // <setup> with a module.register load hook. Not built: a tree whose tests run under one of them gets `runner: null`
  jest: null, 'node:test': null, mocha: null,
};

export function plan({ tree, tmp, module: rel, unit, side, tests = null }) {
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
  const R = RUNNERS.vitest, at = R.find(path.dirname(found[0].file));
  if (!at) return { runner: null, note: 'the test files reaching the module have no runner lean can record in (vitest is built; jest, node:test and mocha are not)' };
  const cfg = R.configOf(path.dirname(found[0].file));
  const wrapped = path.join(dir, `module${path.extname(file)}`); fs.writeFileSync(wrapped, wrappedText);
  const setup = path.join(dir, 'lean-record.setup.mjs'); fs.writeFileSync(setup, R.setup('LEAN_RECORD_OUT'));
  const config = path.join(dir, 'lean-record.config.mjs');
  const served = [...new Set([file, fs.realpathSync(file)])];
  fs.writeFileSync(config, R.config({ vite: at.vite, repoConfig: cfg.file, root: cfg.root, served, wrapped, setup, cacheDir: path.join(dir, 'cache') }));
  return { runner: 'vitest', cwd: cfg.root, argv: R.argv({ bin: at.bin, config, root: cfg.root }), files: found.map((t) => path.relative(cfg.root, t.file)), env: { LEAN_RECORD_OUT: outDir, CI: '1' }, outDir };
}

export function collect({ dir, side, out, tree = null }) {
  const base = tree ? fs.realpathSync(tree) : process.cwd(); // test files named from the side's tree
  let doc = { schema: 'lean-recorded-calls/v1', calls: [] };
  try { const d = JSON.parse(fs.readFileSync(out, 'utf8')); if (d && Array.isArray(d.calls)) doc = d; } catch { /* a new file */ }
  const runs = []; let n = 0;
  for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).sort() : []) {
    let j; try { j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { runs.push({ file: f, unreadable: true }); continue; }
    for (const c of j.calls ?? []) { doc.calls.push({ ...c, side, testFile: c.testFile ? path.relative(base, c.testFile) : null }); n++; }
    runs.push({ file: f, calls: (j.calls ?? []).length, wrapped: j.wrapped ?? 0, failures: (j.failures ?? []).slice(0, 3) });
  }
  (doc.runs ??= []).push({ side, processes: runs });
  fs.writeFileSync(out, JSON.stringify(doc, null, 1));
  return { side, calls: n, processes: runs.length, out };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), opt = (k, d = null) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const r = a[0] === 'plan' ? plan({ tree: opt('--tree'), tmp: opt('--tmp'), module: opt('--module'), unit: opt('--unit'), side: opt('--side'), tests: opt('--tests') ? opt('--tests').split(',') : null })
    : a[0] === 'collect' ? collect({ dir: opt('--dir'), side: opt('--side'), out: opt('--out'), tree: opt('--tree') }) : { error: 'plan or collect' };
  console.log(JSON.stringify(r));
  process.exit(r.error ? 2 : 0);
}
