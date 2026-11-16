// (lane m-tail-proof, design/run-held-standins.md) A unit's test stands in for every module lean's load held where the
// unit's graph met it, also when the case's call asks nothing of it (its outcome came from lean's handle all the same).
// --break: LEAN_BREAK=run-held-unit-standins, the module loads real in the runner as before: red.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'run-held-unit-standins'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
let checks = 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'unitheld-'));
const ok = (c, m) => { if (!c) { console.error(`run-held-unit-standins: FAIL ${m}`); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(1); } checks++; };
const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
try {
  git('init', '-q');
  write('package.json', JSON.stringify({ name: 'unit-held-fixture', private: true, type: 'module', scripts: { test: 'vitest run' }, dependencies: { wpkg: '1.0.0' }, devDependencies: { vitest: '^4.0.0' } }));
  write('node_modules/wpkg/package.json', JSON.stringify({ name: 'wpkg', version: '1.0.0', type: 'module', main: 'index.js' }));
  write('node_modules/wpkg/index.js', "export const store = { version: 1 };\n");
  write('src/other.js', 'export const two = 2;\n');
  git('add', '-A', '-f'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
  write('src/feature.js', "import { store } from 'wpkg';\nexport const key = `v${store.version}|cache`;\nexport function label(n) {\n  return n > 2 ? key.length + n : n;\n}\n");
  git('add', '-A', '-f'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
  const rows = await prReport({ repo: tmp, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
  const urow = rows.find((r) => r.file === 'src/feature.js' && r.unit === 'label');
  const urec = (urow?.records ?? []).find((r) => r.kind === 'new:proposed-test');
  ok(urec && typeof urec.text === 'string', `a test of label is written (${JSON.stringify(urow ? { verdict: urow.verdict, kinds: (urow.records ?? []).map((x) => [x.kind, x.reason ?? '']) } : null)})`);
  ok(/vi\.mock\("wpkg"/.test(urec.text), `the unit's test stands in for the package its load held, though the call asks nothing of it (${urec.text.slice(0, 400)})`);
  ok(/const prims = \{"module:wpkg\.store\.version":\["/.test(urec.text), 'the stand-in answers the load\'s coercion as lean\'s handle did');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`run-held-unit-standins: ${checks} checks pass`);
process.exit(0);
