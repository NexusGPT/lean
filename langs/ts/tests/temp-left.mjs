#!/usr/bin/env node
// (lane m-merge-lean, design/temp-left.md) what a run of lean leaves behind once its process has exited, counted, on a
// fixture of lean's own, with the system temp folder (TMPDIR) and the cache home (XDG_CACHE_HOME) pointed at fresh
// folders of this test:
//  1. check.mjs on one unit: no lean-check-* folder and no lean-git-empty-* folder is left in TMPDIR;
//  2. pr.mjs on a two-commit repository: no lowering entry is left under the cache home (a run's lowering cache is its
//     own and goes at its end), and no lean-lowering-* or lean-git-empty-* folder is left in TMPDIR.
// Before, every check left a lean-check folder, every process a lean-git-empty folder, and every pr.mjs run its lowering
// entries in ~/.cache/lean/lowering, keyed by paths of the run's own folder, so no later run read one.
// `node tests/temp-left.mjs` passes; `--break` (LEAN_BREAK=temp-left) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const ts = path.join(here, '..');
const BREAK = process.argv.includes('--break');
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'temp-left-'));
const tmp = path.join(top, 'tmp'), cache = path.join(top, 'cache'); fs.mkdirSync(tmp); fs.mkdirSync(cache);
const env = { ...process.env, TMPDIR: tmp, XDG_CACHE_HOME: cache, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'temp-left' : null].filter(Boolean).join(',') };
delete env.LEAN_CACHE_DIR;
const left = (re) => fs.readdirSync(tmp).filter((n) => re.test(n));
const entries = (d) => { let n = 0; const w = (x) => { for (const e of fs.readdirSync(x, { withFileTypes: true })) { const p = path.join(x, e.name); if (e.isDirectory()) w(p); else n++; } }; if (fs.existsSync(d)) w(d); return n; };
try {
  // 1. check.mjs on one unit
  const dir = path.join(top, 'unit'); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir, 'parent.ts'), 'export function f(n: number): number { return n + 1; }\n');
  fs.writeFileSync(path.join(dir, 'candidate.ts'), 'export function f(n: number): number { return 1 + n; }\n'); // the same behaviour, other text: lane A runs (its folder is made there)
  const r1 = spawnSync(process.execPath, [path.join(ts, 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'f', '--n', '10', '--dafny-seconds', '10', '--no-project', '--out', path.join(top, 'check.json')], { env, encoding: 'utf8', timeout: 240000 });
  let v1 = null; try { v1 = JSON.parse(fs.readFileSync(path.join(top, 'check.json'), 'utf8')).verdict; } catch { v1 = null; }
  ok(r1.status === 0 && /^PASS/.test(String(v1)), `check.mjs ran the unit through lane A (exit ${r1.status}, ${v1})`);
  ok(left(/^lean-check-/).length === 0, `check.mjs leaves no lean-check folder (${left(/^lean-check-/).length} left)`);
  ok(left(/^lean-git-empty-/).length === 0, `check.mjs leaves no lean-git-empty folder (${left(/^lean-git-empty-/).length} left)`);
  // 2. pr.mjs on a two-commit repository
  const repo = path.join(top, 'repo'); fs.mkdirSync(repo);
  const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
  fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ name: 'fixture', private: true, type: 'module' }));
  fs.writeFileSync(path.join(repo, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', strict: true } }));
  fs.writeFileSync(path.join(repo, 'm.ts'), 'export function g(xs: number[]): number { let s = 0; for (const x of xs) s += x; return s; }\n');
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
  fs.writeFileSync(path.join(repo, 'm.ts'), 'export function g(xs: number[]): number { let s = 0; for (const x of xs) s += x * 2; return s; }\n');
  git('add', '-A'); git('commit', '-q', '-m', 'head');
  const before = entries(path.join(cache, 'lean', 'lowering'));
  const r2 = spawnSync(process.execPath, [path.join(ts, 'pr.mjs'), '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--n', '10', '--dafny-seconds', '10', '--fresh', '--runs-dir', path.join(top, 'runs'), '--cache-dir', path.join(top, 'prcache'), '--json', path.join(top, 'pr.json'), '--out', path.join(top, 'pr.md')], { cwd: repo, env, encoding: 'utf8', timeout: 300000 });
  ok(r2.status === 0 && fs.existsSync(path.join(top, 'pr.json')), `pr.mjs ran the pull request (exit ${r2.status})`);
  const after = entries(path.join(cache, 'lean', 'lowering'));
  ok(after - before === 0, `pr.mjs leaves no lowering entry under the cache home (${after - before} left)`);
  ok(left(/^lean-lowering-/).length === 0 && left(/^lean-git-empty-/).length === 0 && left(/^lean-check-/).length === 0, `pr.mjs leaves no lean-lowering, lean-git-empty or lean-check folder (${left(/^lean-/).join(', ') || 'none'})`);
} finally { fs.rmSync(top, { recursive: true, force: true }); }
if (failed) { console.log(`temp-left: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`temp-left: ${all} checks pass`);
