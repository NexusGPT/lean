#!/usr/bin/env node
// (m-hard-ask, design/jest-module-kind.md) a test lean writes for jest runs as the module kind jest gives its file: under
// --experimental-vm-modules an .mjs file (or an extension extensionsToTreatAsEsm lists, or .js under "type": "module") is an
// ES module, which has no `require` and whose imports `jest.mock` does not replace. A fixture repository whose test script
// runs jest so, a unit that imports a package lean holds as a handle: lean's written test (pr.mjs, the entry point) holds no
// require, mocks with jest.unstable_mockModule, reads the unit after the mocks; and it runs in a real jest (a stored
// install holding jest, LEAN_JEST_MODULES) where the CommonJS form stops: "require is not defined".
// `node tests/jest-module-kind.mjs` passes; `--break` (LEAN_BREAK=jest-module-kind) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jest-module-kind-')), repo = path.join(root, 'repo');
const put = (rel, t) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
put('package.json', JSON.stringify({ name: 'esm-app', type: 'module', scripts: { test: 'NODE_OPTIONS=--experimental-vm-modules jest' }, dependencies: { 'net-kit': '1', 'host-kit': '1', 'left-pad': '1' }, devDependencies: { jest: '29' }, jest: { testEnvironment: 'node', transform: {}, testMatch: ['**/*.test.mjs'], moduleFileExtensions: ['js', 'mjs', 'json'] } }));
put('.gitignore', 'node_modules\n');
put('src/keep.mjs', 'export const keep = 1;\n');
// the package the unit imports is installed: lean's run holds it as a handle and the test mocks it
put('node_modules/net-kit/package.json', JSON.stringify({ name: 'net-kit', version: '1.0.0', main: 'index.js' }));
put('node_modules/net-kit/index.js', "exports.check = (h) => h.length > 2;\nexports.rule = () => ({ min: 2 });\n");
put('node_modules/left-pad/package.json', JSON.stringify({ name: 'left-pad', version: '1.0.0', main: 'index.js' }));
put('node_modules/left-pad/index.js', 'module.exports = (s) => s;\n');
git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
const base = git('rev-parse', 'HEAD').stdout.trim();
// the unit's module imports the package; lean mocks it, and requires the unit after the mock in CommonJS
put('src/target.mjs', "import { check, rule } from 'net-kit';\nconst limits = rule();\nexport function isWide(host) {\n  if (typeof host !== 'string' || !limits) return false;\n  return host.includes(':') && check(host) !== false;\n}\n");
put('src/hosts.mjs', "import { lookup } from 'host-kit';\nexport function isLocal(host) {\n  if (typeof host !== 'string') return false;\n  return host === 'localhost' || lookup(host) === '127.0.0.1';\n}\n");
git('add', '-A'); git('commit', '-q', '-m', 'head');
const head = git('rev-parse', 'HEAD').stdout.trim();
const out = path.join(root, 'rows.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'jest-module-kind' : null].filter(Boolean).join(',') };
const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(root, 'rows.md'), '--runs-dir', path.join(root, 'runs'), '--fresh', '--n', '10'], { cwd: repo, env, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
fs.writeFileSync(path.join(root, 'pr.stderr'), String(r.stderr ?? ''));
let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
const rows = Array.isArray(d) ? d : d?.rows ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
const row = rows.find((x) => x && String(x.file).endsWith('target.mjs') && x.unit === 'isWide' && !x.caller);
const t = (row?.records ?? []).find((x) => x?.kind === 'new:proposed-test');
const text = String(t?.text ?? '');
console.log(`row ${JSON.stringify({ verdict: row?.verdict ?? null, file: t?.file ?? null, check: t?.check ?? null })}\n${text.split('\n').filter((l) => !/^\s/.test(l)).map((l) => l.slice(0, 140)).join('\n')}`);
ok(!!t && t.dialect === 'jest', 'lean writes a jest test for the unit');
// the unit whose package the install lacks: CommonJS mocks it virtually and requires the unit; an ES module has no such form
const lrow = rows.find((x) => x && String(x.file).endsWith('hosts.mjs') && x.unit === 'isLocal' && !x.caller);
const lt = (lrow?.records ?? []).find((x) => x?.kind === 'new:proposed-test');
console.log(`lacking: ${JSON.stringify({ verdict: lrow?.verdict ?? null, test: lt ? String(lt.text).split('\n').filter((l) => /require|mock/.test(l)).map((l) => l.slice(0, 120)) : null, reason: String(lrow?.reason ?? '').slice(0, 200) })}`);
ok(!lt || !/(?<![\w$.])require\s*\(/.test(String(lt.text)), 'a unit whose package the install lacks gets no test that calls require');
ok(!/(?<![\w$.])require\s*\(/.test(text), 'the test of an ES module file calls no require');
ok(/^jest\.unstable_mockModule\("net-kit"/m.test(text) && !/^jest\.mock\(/m.test(text), 'its module mock is jest.unstable_mockModule');
ok(/await import\(['"]\.\/target(?:\.mjs)?['"]\)/.test(text) && text.indexOf('await import') > text.lastIndexOf('jest.unstable_mockModule('), 'it reads the unit by await import, after the mocks');
ok((t?.check?.passed ?? 0) > 0 && (t?.check?.failed ?? 0) === 0, `lean's runner model passes it (${JSON.stringify(t?.check ?? null)})`);
// the real tool: the repository's own run (NODE_OPTIONS=--experimental-vm-modules jest) on the written file
const nm = [process.env.LEAN_JEST_MODULES, '/root/da-installs/oracles/539e405a51f8e2fbdb3cf582/tree/node_modules'].find((x) => x && fs.existsSync(path.join(x, 'jest', 'package.json')));
if (!nm) console.log('jest-module-kind: no jest install found (LEAN_JEST_MODULES): the real-jest check is skipped');
else if (t) {
  fs.mkdirSync(path.join(repo, 'node_modules'), { recursive: true });
  for (const e of fs.readdirSync(nm)) if (!fs.existsSync(path.join(repo, 'node_modules', e))) fs.symlinkSync(path.join(nm, e), path.join(repo, 'node_modules', e));
  const file = path.join(repo, 'src', path.basename(t.file)); fs.writeFileSync(file, text);
  const j = spawnSync(process.execPath, [path.join(nm, 'jest', 'bin', 'jest.js'), '--ci', '--rootDir', repo, file], { cwd: repo, encoding: 'utf8', timeout: 240000, env: { ...process.env, NODE_OPTIONS: '--experimental-vm-modules' } });
  fs.writeFileSync(path.join(root, 'jest.out'), `${j.stdout}\n${j.stderr}`); if (process.env.JEST_SHOW) console.log(`${j.stdout}\n${j.stderr}`.slice(0, 3000));
  const said = (String(j.stderr ?? '') + '\n' + String(j.stdout ?? '')).split('\n').filter((l) => /✓|✕|●|Tests:|Error|require/.test(l)).slice(0, 6).join(' | ') + ` (exit ${j.status}${j.error ? `, ${j.error.message}` : ''})`;
  ok(j.status === 0 && /Tests:\s+\d+ passed/.test(String(j.stderr)), `the written test runs and passes in a real jest under --experimental-vm-modules (${said})`);
  if (lt) { // what the real jest says of the lacking unit's test, where lean still writes one (the before state): printed, not a check
    const lf = path.join(repo, 'src', path.basename(lt.file)); fs.writeFileSync(lf, String(lt.text));
    const k = spawnSync(process.execPath, [path.join(nm, 'jest', 'bin', 'jest.js'), '--ci', '--rootDir', repo, lf], { cwd: repo, encoding: 'utf8', timeout: 240000, env: { ...process.env, NODE_OPTIONS: '--experimental-vm-modules' } });
    console.log(`real jest on the lacking unit's test: exit ${k.status} | ${`${k.stdout}\n${k.stderr}`.split('\n').filter((l) => /●|Tests:|Error|require/.test(l)).slice(0, 4).join(' | ')}`);
  }
}
if (process.env.REAL_KEEP) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`jest-module-kind: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`jest-module-kind: ${all} checks pass`);
