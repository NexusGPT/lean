#!/usr/bin/env node
// (lane m-hard-survivors, design/file-run-equal.md, design/unparsed-data.md) through pr.mjs on one change of four files:
// (1) a type-only edit (an interface field, a comment in an annotation): every unit of the file but its types unit is
// PASS-typed "no executable change at file level" before any unit runs (no lane ran it); the types unit stays the typed
// reading's (a type edit may change another file's emit), which decides it as before; (2) a real edit in another file of the same change is run as
// before (WITNESS); (3) a file where only an enum member's value changes is NOT decided at file level (an enum is runtime);
// (4) a .js file that parses on neither side (a multi-file test baseline): every edit is a parse failure naming the first
// parse error, and none of it is a unit (so no test is written for it).
//   node tests/file-run-equal.mjs           passes
//   node tests/file-run-equal.mjs --break   runs with LEAN_BREAK=file-run-equal,unparsed-data and must fail
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const env = { ...process.env, ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'file-run-equal', 'unparsed-data'].filter(Boolean).join(',') } : {}) };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'file-run-equal-'));
const dir = path.join(tmp, 'repo'); fs.mkdirSync(dir);
const git = (args) => { const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr}`); return r.stdout.trim(); };
git(['init', '-q']); git(['config', 'user.email', 'fre@lean']); git(['config', 'user.name', 'fre']);
const put = (files) => { for (const [n, t] of Object.entries(files)) fs.writeFileSync(path.join(dir, n), t); };
put({
  'types.ts': 'export interface Cfg { a: number }\nexport function size(c: Cfg): number {\n  return c.a + 1;\n}\n',
  'real.ts': 'export function inc(n: number): number {\n  return n + 1;\n}\n',
  'enums.ts': 'export enum E { A = 1, B = 2 }\nexport function first(): number {\n  return E.A;\n}\n',
  'baseline.js': '//// [tests/cases/a.ts] ////\n\n//// [package.json]\n{\n    "name": "a",\n    "version": "1.0.0"\n}\n',
});
git(['add', '.']); git(['commit', '-q', '-m', 'base']);
const base = git(['rev-parse', 'HEAD']);
put({
  'types.ts': 'export interface Cfg { a: number; b?: string }\nexport function size(c: Cfg /* the config */): number {\n  return c.a + 1;\n}\n',
  'real.ts': 'export function inc(n: number): number {\n  return n + 2;\n}\n',
  'enums.ts': 'export enum E { A = 3, B = 2 }\nexport function first(): number {\n  return E.A;\n}\n',
  'baseline.js': '//// [tests/cases/a.ts] ////\n\n//// [package.json]\n{\n    "name": "a",\n    "version": "1.1.0"\n}\n',
});
git(['commit', '-q', '-am', 'head']);
const out = path.join(tmp, 'run'); fs.mkdirSync(out);
const p = spawnSync(process.execPath, [path.join(lean, 'pr.mjs'), '--repo', dir, '--base', base, '--head', git(['rev-parse', 'HEAD']), '--n', '8', '--dafny-seconds', '5', '--no-project', '--fresh',
  '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], { env, encoding: 'utf8', timeout: 600000 });
let rep = null; try { rep = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { /* none */ }
let failed = 0; const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) failed++; };
const rows = (file) => (rep?.rows ?? []).filter((r) => r.file === file && !String(r.unit).startsWith('(edits'));
const all = (file) => (rep?.rows ?? []).filter((r) => r.file === file);
const show = (rs) => rs.map((r) => `${r.unit}: ${r.verdict} ${r.coverage} laneB ${r.laneB ?? null} | ${String(r.reason ?? '').slice(0, 70)}`).join('; ');
ok(!!rep, `pr.mjs wrote a report (exit ${p.status}${rep ? '' : `; ${String(p.stderr).slice(-300)}`})`);
const t = rows('types.ts');
const tFile = t.filter((r) => r.unit !== '(types)'), tTypes = t.filter((r) => r.unit === '(types)');
ok(tFile.length > 0 && tFile.every((r) => r.verdict === 'PASS-typed' && /no executable change at file level/.test(r.reason ?? '') && !r.laneB), `a type-only edit: every unit but the types unit PASS-typed at file level, none run (${show(t)})`);
ok(tTypes.every((r) => r.verdict === 'PASS-typed' && !/file level/.test(r.reason ?? '')), `its types unit is the typed reading's, which still decides it (${show(tTypes)})`);
const r = rows('real.ts');
ok(r.some((x) => x.unit === 'inc' && x.verdict === 'WITNESS'), `a real edit of the same change still runs: inc WITNESS (${show(r)})`);
const e = rows('enums.ts');
ok(e.length > 0 && !e.some((x) => /file level/.test(x.reason ?? '')), `an enum member's value changed: not decided at file level (${show(e)})`);
const b = all('baseline.js');
ok(b.length > 0 && b.every((x) => x.coverage === 'unassigned:parse-failure' && /does not parse as JavaScript/.test(x.reason ?? '')), `a .js file that parses on neither side: every edit a parse failure naming its error, no unit (${show(b)})`);
fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.log(`file-run-equal: ${failed} check(s) failed${BREAK ? ' (as the break must)' : ''}`); process.exit(1); }
console.log('file-run-equal: 6 checks pass');
