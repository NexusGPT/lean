// (lane m-tail-proof, design/absent-at-checkout.md) The proposed-test record lists the specifiers its test mocks that resolve
// to no file at the checkout (`absent`); a specifier that resolves (a file a tsconfig path or a relative import names, an
// install) is never listed. --break: LEAN_BREAK=absent-list, no list.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'absent-list'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
const { absentAtCheckout } = await import('../exec/new-test.mjs');
let checks = 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'absentlist-'));
const ok = (c, m) => { if (!c) { console.error(`absent-list: FAIL ${m}`); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(1); } checks++; };
const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
try {
  git('init', '-q');
  fs.writeFileSync(path.join(tmp, 'package.json'), JSON.stringify({ name: 'absent-list-fixture', private: true, type: 'module', scripts: { test: 'vitest run' }, devDependencies: { vitest: '^4.0.0' } }));
  fs.writeFileSync(path.join(tmp, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, target: 'es2022', module: 'esnext', moduleResolution: 'bundler', baseUrl: '.', paths: { '@lib/*': ['./lib/*'] } }, include: ['src/**/*.ts', 'lib/**/*.ts'] }));
  fs.mkdirSync(path.join(tmp, 'src')); fs.mkdirSync(path.join(tmp, 'lib'));
  fs.writeFileSync(path.join(tmp, 'lib', 'present.ts'), 'export const one = 1;\n');
  fs.writeFileSync(path.join(tmp, 'src', 'other.ts'), 'export const two = 2;\n');
  git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
  const unitFile = path.join(tmp, 'src', 'identity.ts');
  fs.writeFileSync(unitFile, `import { StringRequest } from '@gen/proto';
import { one } from '@lib/present';
export function requestOf(id: string): string {
  StringRequest.create({ value: id });
  return id.length > one ? 'long' : 'short';
}
`);
  git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
  // the rule itself: what resolves to a file and what does not
  ok(absentAtCheckout('@gen/proto', unitFile) === true, 'a specifier no install, alias or path answers is absent');
  ok(absentAtCheckout('@lib/present', unitFile) === false, 'a specifier a tsconfig path sends to a file is present');
  ok(absentAtCheckout('../lib/present', unitFile) === false && absentAtCheckout('./missing', unitFile) === true, 'a relative specifier is absent only when no file answers it');
  const rows = await prReport({ repo: tmp, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
  const row = rows.find((r) => r.file === 'src/identity.ts' && r.unit === 'requestOf');
  const rec = (row?.records ?? []).find((r) => r.kind === 'new:proposed-test');
  ok(rec && /\bvi\.mock\(["']@gen\/proto["']/.test(rec.text ?? ''), `lean's test mocks the module it held (record ${JSON.stringify(rec ? { file: rec.file, absent: rec.absent } : row?.reason ?? null)})`);
  ok(!BREAK || !/lean: absent at the checkout/.test(rec.text), 'with the switch off the test names nothing');
  ok(/^\/\/ lean: absent at the checkout: \["@gen\/proto"\]\n/.test(rec.text ?? ''), `the test's first line names it for the checker (${String(rec.text).split('\n')[0]})`);
  ok(JSON.stringify(rec.absent) === JSON.stringify(['@gen/proto']), `the record lists the absent specifier and only it (absent ${JSON.stringify(rec.absent ?? null)})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`absent-list: ${checks} checks pass`);
process.exit(0);
