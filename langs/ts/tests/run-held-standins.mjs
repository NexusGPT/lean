// (lane m-tail-proof, design/run-held-standins.md) The module test of an added file stands in for exactly the modules lean's
// run held where the unit's graph met them: a declared, installed package the unit imports, and one a file it imports
// imports, are stood in (lean's run answered both with its handle); a builtin is not; a package only a held package's own
// files import is not met. --break: LEAN_BREAK=run-held-standins, the static reading (the install's lacking packages), as before: red.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'run-held-standins'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
const { runHeldWorld } = await import('../exec/new-test.mjs');
let checks = 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'runheld-'));
const ok = (c, m) => { if (!c) { console.error(`run-held-standins: FAIL ${m}`); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(1); } checks++; };
const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
try {
  git('init', '-q');
  write('package.json', JSON.stringify({ name: 'run-held-fixture', private: true, type: 'module', scripts: { test: 'vitest run' }, dependencies: { wpkg: '1.0.0', deep: '1.0.0', inner: '1.0.0' }, devDependencies: { vitest: '^4.0.0' } }));
  write('tsconfig.json', JSON.stringify({ compilerOptions: { strict: true, target: 'es2022', module: 'esnext', moduleResolution: 'bundler' }, include: ['src/**/*.ts'] }));
  // installed, declared packages: the static reading lacks none of them
  for (const [name, body] of [['wpkg', "import { inner } from 'inner';\nexport const label = inner;\n"], ['deep', 'export const deep = 1;\n'], ['inner', 'export const inner = 2;\n']]) {
    write(`node_modules/${name}/package.json`, JSON.stringify({ name, version: '1.0.0', type: 'module', main: 'index.js' }));
    write(`node_modules/${name}/index.js`, body);
  }
  write('src/other.ts', 'export const two = 2;\n');
  git('add', '-A', '-f'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
  write('src/helper.ts', "import { deep } from 'deep';\nexport const helper = (): number => (deep ? 1 : 0);\n");
  write('src/feature.ts', "import path from 'node:path';\nimport { label } from 'wpkg';\nimport { helper } from './helper';\nexport const name = String(label).length + helper() + path.sep.length;\n");
  git('add', '-A', '-f'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
  // the rule itself
  const w = runHeldWorld([['wpkg', [path.join(tmp, 'src/feature.ts')]], ['node:path', [path.join(tmp, 'src/feature.ts')]], ['vitest', []], ['react', []]]);
  ok(JSON.stringify([...w.keys()]) === '["wpkg"]' && JSON.stringify([...w.get('wpkg')]) === '["label"]', `runHeldWorld keeps the held package with its imported names, drops a builtin, the runner's module and a loader model (${JSON.stringify([...w].map(([k, v]) => [k, [...v]]))})`);
  const rows = await prReport({ repo: tmp, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
  const row = rows.find((r) => r.file === 'src/feature.ts' && r.unit === '(module)');
  const rec = (row?.records ?? []).find((r) => r.kind === 'new:proposed-test');
  ok(rec && typeof rec.text === 'string', `a module test is written (row ${JSON.stringify(row ? { verdict: row.verdict, reason: row.reason } : null)})`);
  const mocked = [...rec.text.matchAll(/\bvi\.mock\(\s*"([^"]+)"/g)].map((m) => m[1]).sort();
  ok(JSON.stringify(mocked) === '["deep","wpkg"]', `the test stands in for the packages lean's run held where the graph met them, and only those (${JSON.stringify(mocked)})`);
  ok(JSON.stringify(rec.world?.packages) === '["deep","wpkg"]', `the record names them (${JSON.stringify(rec.world ?? null)})`);
  ok(/const m = \{ label: h\.label \}/.test(rec.text), 'the stand-in of wpkg answers the name the unit imports');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`run-held-standins: ${checks} checks pass`);
process.exit(0);
