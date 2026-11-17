#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md, the lead's quiet by confirmation) a real package copies process at load; in a
// second attempt each member of the copy that is not a plain object reads a stand-in of its real kind, provisional. pr.mjs
// runs the unit once more with each at a second value of its kind:
//   neverUsed - nothing moves: the second row is kept, its test marked for confirmation by the repository's runner;
//   used      - a number of the copy in the outcome (c.ppid * 2): the test moves: no test, the row names the members;
//   realOnly  - c.title === 'node': no stand-in satisfies it, so nothing moves; the test is kept marked for confirmation,
//               where the repository's runner (real title) fails it: the checker's step drops it (not run here).
// `node tests/provisional-members.mjs` passes; `--break` (provisional-variation off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'provisional-'));
const repo = path.join(root, 'repo');
const put = (rel, text) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
put('package.json', JSON.stringify({ name: 'app', dependencies: { tinycopy: '1' } }));
put('.gitignore', 'node_modules\n'); put('src/keep.ts', 'export const keep = 1;\n');
git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
const base = git('rev-parse', 'HEAD').stdout.trim();
put('node_modules/tinycopy/package.json', JSON.stringify({ name: 'tinycopy', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinycopy/index.js', "var c = {};\nfor (var k in process) c[k] = process[k];\nexports.copy = function () { return c; };\nexports.check = function () { return 7; };\n");
put('node_modules/tinycopy/index.d.ts', 'export declare function copy(): any;\nexport declare function check(): number;\n');
const unit = (u, body) => put(`src/${u}.ts`, `import { copy, check } from 'tinycopy';\nif (check() !== 7) throw new Error('the package is not the real one');\nconst c = copy();\nexport function ${u}(n: number): number {\n${body}\n}\n`);
unit('neverUsed', '  return n + 1;'); unit('used', '  return c.ppid * 2 + n;'); unit('realOnly', "  return (c.title === 'node' ? 1 : 0) + n;");
git('add', 'src', 'package.json'); git('commit', '-q', '-m', 'head');
const head = git('rev-parse', 'HEAD').stdout.trim();
const out = path.join(root, 'r.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'provisional-variation' : null].filter(Boolean).join(',') };
spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(root, 'r.md'), '--runs-dir', path.join(root, 'runs'), '--fresh', '--n', '10'], { cwd: repo, env, encoding: 'utf8', timeout: 1200000, maxBuffer: 1 << 26 });
let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
const rows = Array.isArray(d) ? d : d?.rows ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
const row = (u) => rows.find((r) => r && r.unit === u) ?? null;
const pt = (r) => (r?.records ?? []).find((x) => x?.kind === 'new:proposed-test') ?? null;
const said = (u) => { const r = row(u); return JSON.stringify({ verdict: r?.verdict ?? null, realAttempt: r?.realAttempt ?? null, confirm: pt(r)?.confirm ?? null, test: String(pt(r)?.text ?? '').slice(-160) }).slice(0, 900); };
for (const u of ['neverUsed', 'used', 'realOnly']) console.log(`${u}: ${said(u)} kinds ${JSON.stringify((row(u)?.records ?? []).map((x) => x?.kind))}`);
if (process.env.PROV_KEEP) { console.log(`kept ${root}`); }
ok(row('neverUsed')?.realAttempt?.replaced && pt(row('neverUsed'))?.confirm?.by === "the repository's runner" && (pt(row('neverUsed'))?.confirm?.provisional ?? []).some((m) => m.member === 'process.ppid' && m.kind === 'number'), `a copy never used: the second row is kept, its test marked for the repository's runner, the provisional members named with their kind (${said('neverUsed')})`);
ok(!row('used')?.realAttempt?.replaced && /the run used .*process\.ppid.*moved/s.test(String(row('used')?.realAttempt?.stop ?? '')), `a used member: its second value moves the written test, so the first row stands, naming the members and the line (${said('used')})`);
ok(row('realOnly')?.realAttempt?.replaced && pt(row('realOnly'))?.confirm?.by === "the repository's runner" && /toEqual\(0\)/.test(String(pt(row('realOnly'))?.text ?? '')), `a use only the real value satisfies: nothing moves, the test (stating 0) is marked for the repository's runner, where the real title gives 1 (${said('realOnly')})`);
if (!process.env.PROV_KEEP) fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`provisional-members: ${failed} check(s) failed`); process.exit(1); }
console.log('provisional-members: 3 checks pass');
