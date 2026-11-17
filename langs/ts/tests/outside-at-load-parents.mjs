#!/usr/bin/env node
// (m-hard-ask) lean's scan of an installed ES module's load (exec/new-unit.mjs outsideAtLoad) reads each name's parent: a
// declaration's own name (`let crypto;`) is no read of the host's global. Parsed without parents, every such name counted as
// a read at load and the package was refused: lean kept its stand-in where the second attempt should load the package real.
// A fixture: an installed ES package whose top level declares `let crypto;` (used only inside a function), a unit whose load
// asks the package. With the fix the second attempt loads it real and replaces the row with a test of the real package.
// `node tests/outside-at-load-parents.mjs` passes; `--break` (LEAN_BREAK=outside-at-load-parents) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'outside-parents-')), repo = path.join(root, 'repo');
const put = (rel, t) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
put('package.json', JSON.stringify({ name: 'app', type: 'module', dependencies: { hashkit: '1' } }));
put('.gitignore', 'node_modules\n');
put('src/keep.ts', 'export const keep = 1;\n');
git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
const base = git('rev-parse', 'HEAD').stdout.trim();
put('node_modules/hashkit/package.json', JSON.stringify({ name: 'hashkit', version: '1.0.0', type: 'module', exports: { '.': { types: './index.d.ts', import: './index.js' } } }));
put('node_modules/hashkit/index.js', "// the host's crypto is read only inside a function, at its call, never at load\nlet crypto;\nexport function weight(s) {\n  crypto ??= 'unused';\n  return String(s).length * 3;\n}\nexport const ready = true;\n");
put('node_modules/hashkit/index.d.ts', 'export declare function weight(s: string): number;\nexport declare const ready: boolean;\n');
put('src/size.ts', "import { ready, weight } from 'hashkit';\nif (ready !== true) throw new Error('hashkit not ready');\nexport function size(s: string): number {\n  return weight(s) + 1;\n}\n");
git('add', 'src', 'package.json'); git('commit', '-q', '-m', 'head');
const head = git('rev-parse', 'HEAD').stdout.trim();
const out = path.join(root, 'rows.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'outside-at-load-parents' : null].filter(Boolean).join(',') };
const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(root, 'rows.md'), '--runs-dir', path.join(root, 'runs'), '--fresh', '--n', '10'], { cwd: repo, env, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
fs.writeFileSync(path.join(root, 'pr.stderr'), String(r.stderr ?? ''));
let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
const rows = Array.isArray(d) ? d : d?.rows ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
const row = rows.find((x) => x && String(x.file).endsWith('size.ts') && x.unit === 'size' && !x.caller);
const t = (row?.records ?? []).find((x) => x?.kind === 'new:proposed-test');
console.log(`row ${JSON.stringify({ verdict: row?.verdict ?? null, realAttempt: row?.realAttempt ?? null, check: t?.check ?? null, mocks: String(t?.text ?? '').split('\n').filter((l) => /mock\(/.test(l)).map((l) => l.slice(0, 60)) })}`);
ok(row?.realAttempt?.replaced === true, 'the second attempt loads the package real and replaces the row');
ok(!!t && !/vi\.mock\("hashkit"/.test(String(t.text)) && (t.check?.passed ?? 0) > 0 && (t.check?.failed ?? 0) === 0, 'its test imports the real package (no stand-in) and passes lean\'s runner model');
if (process.env.REAL_KEEP) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`outside-at-load-parents: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`outside-at-load-parents: ${all} checks pass`);
