// (lane m-tail-proof, design/load-coercions.md) A stand-in whose handle the module's load coerced answers that coercion with
// the primitive lean's handle gave in the run (by the handle's path), where the plain handle throws "Cannot convert object
// to primitive value". --break: LEAN_BREAK=load-coercions, the plain handle: red.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'load-coercions'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
let checks = 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'loadcoerce-'));
const ok = (c, m) => { if (!c) { console.error(`load-coercions: FAIL ${m}`); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(1); } checks++; };
const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
try {
  git('init', '-q');
  write('package.json', JSON.stringify({ name: 'load-coercions-fixture', private: true, type: 'module', scripts: { test: 'vitest run' }, dependencies: { wpkg: '1.0.0' }, devDependencies: { vitest: '^4.0.0' } }));
  write('node_modules/wpkg/package.json', JSON.stringify({ name: 'wpkg', version: '1.0.0', type: 'module', main: 'index.js' }));
  write('node_modules/wpkg/index.js', "export const store = { version: 1 };\n");
  write('src/other.js', 'export const two = 2;\n');
  git('add', '-A', '-f'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
  write('src/feature.js', "import { store } from 'wpkg';\nexport const key = `v${store.version}|cache`;\nexport function label(n) {\n  return n > 2 ? key.length + n : store.bump(n);\n}\n");
  git('add', '-A', '-f'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
  const rows = await prReport({ repo: tmp, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
  const row = rows.find((r) => r.file === 'src/feature.js' && r.unit === '(module)');
  const rec = (row?.records ?? []).find((r) => r.kind === 'new:proposed-test');
  ok(rec && typeof rec.text === 'string' && /vi\.mock\("wpkg"/.test(rec.text), `a module test stands in for wpkg (row ${JSON.stringify(row ? { verdict: row.verdict, reason: row.reason } : null)})`);
  const m = /const prims = (\{[^\n]*?\}); /.exec(rec.text);
  ok(m, 'the stand-in restates the primitives lean answered');
  const prims = JSON.parse(m[1]);
  ok(JSON.stringify(Object.keys(prims)) === '["module:wpkg.store.version"]' && typeof prims['module:wpkg.store.version'][0] === 'string', `by the coerced handle's path (${m[1]})`);
  // the written factory's handle, run: the coercion answers lean's primitive, the plain handle threw
  const body = /vi\.mock\("wpkg", \(\) => \{ (const prims[\s\S]*?) const h = handle\(\);/.exec(rec.text);
  ok(body, 'the factory holds the handle');
  const got = new Function(`${body[1]} const h = handle(); return \`v\${h.store.version}|cache\`;`)();
  ok(got === `v${prims['module:wpkg.store.version'][0]}|cache`, `the stand-in's coercion gives lean's primitive (${got})`);
  // a unit of the same file: its test's stand-in answers the load's coercion too (stubsOf, the first case whose load coerced)
  const urow = rows.find((r) => r.file === 'src/feature.js' && r.unit === 'label');
  const urec = (urow?.records ?? []).find((r) => r.kind === 'new:proposed-test');
  ok(urec && /const prims = \{"module:wpkg\.store\.version":\["/.test(urec.text ?? ''), `the unit's test restates the load's coercion (${JSON.stringify(urec ? (urec.text ?? '').slice(0, 300) : urow ? { verdict: urow.verdict, reason: urow.reason } : null)})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`load-coercions: ${checks} checks pass`);
process.exit(0);
