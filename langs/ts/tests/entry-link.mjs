#!/usr/bin/env node
// (lane m-world-restate, design/file-url.md) lean started through a linked folder (a symbolic link to langs/ts, as an
// install or a pass may place it): each entry runs its main and writes its rows. Node gives a module its real path and the
// entry as typed; the run-as-main tests compared the two as text, so pr.mjs, check.mjs and exec/run.mjs exited 0 with
// nothing written. Three entries, each on a small fixture:
//   pr.mjs        a two-commit repository adding a function: the json holds the unit's row
//   check.mjs     the same function, a new unit: the out file holds its row
//   exec/run.mjs  a pair, parent and candidate: the out file holds a verdict
//   node tests/entry-link.mjs                   every check passes
//   node tests/entry-link.mjs --break           LEAN_BREAK=entry-realpath: red, exit 1
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
const env = { ...process.env, LC_ALL: 'en_US.UTF-8', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'entry-realpath' : null].filter(Boolean).join(',') };
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'entry-link-'));
try {
  const link = path.join(top, 'lean-linked');
  fs.symlinkSync(path.resolve(here, '..'), link, 'dir');
  const repo = path.join(top, 'repo');
  fs.mkdirSync(repo);
  const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
  fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ name: 'entry-link', private: true }));
  fs.writeFileSync(path.join(repo, 'math.ts'), 'export function one(): number {\n  return 1;\n}\n');
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
  const base = git('rev-parse', 'HEAD').stdout.trim();
  fs.writeFileSync(path.join(repo, 'math.ts'), 'export function one(): number {\n  return 1;\n}\n\nexport function twice(n: number): number {\n  return n * 2;\n}\n');
  git('add', '-A'); git('commit', '-q', '-m', 'head');
  const head = git('rev-parse', 'HEAD').stdout.trim();
  // pr.mjs
  const prJson = path.join(top, 'pr.json');
  const r1 = spawnSync(process.execPath, [path.join(link, 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', prJson, '--out', path.join(top, 'pr.md'), '--runs-dir', path.join(top, 'runs'), '--fresh', '--n', '5'], { cwd: repo, env, encoding: 'utf8', timeout: 240000, maxBuffer: 1 << 26 });
  let d = null; try { d = JSON.parse(fs.readFileSync(prJson, 'utf8')); } catch { d = null; }
  const rows = Array.isArray(d) ? d : d?.rows ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
  ok(r1.status === 0 && rows.some((x) => x && x.unit === 'twice'), `pr.mjs through the link writes the unit's row (exit ${r1.status}, ${rows.length} row(s))`);
  // check.mjs
  const ckOut = path.join(top, 'check.json');
  const r2 = spawnSync(process.execPath, [path.join(link, 'check.mjs'), '--candidate', path.join(repo, 'math.ts'), '--unit', 'twice', '--n', '5', '--no-project', '--out', ckOut], { cwd: top, env, encoding: 'utf8', timeout: 240000, maxBuffer: 1 << 26 });
  ok(r2.status === 0 && fs.existsSync(ckOut), `check.mjs through the link writes its out file (exit ${r2.status}, ${fs.existsSync(ckOut) ? 'written' : 'none'})`);
  // exec/run.mjs
  fs.writeFileSync(path.join(top, 'parent.ts'), 'export function twice(n: number): number {\n  return n + n;\n}\n');
  const runOut = path.join(top, 'run.json');
  const r3 = spawnSync(process.execPath, [path.join(link, 'exec', 'run.mjs'), '--parent', path.join(top, 'parent.ts'), '--candidate', path.join(repo, 'math.ts'), '--unit', 'twice', '--n', '5', '--no-project', '--out', runOut], { cwd: top, env, encoding: 'utf8', timeout: 240000, maxBuffer: 1 << 26 });
  let v = null; try { v = JSON.parse(fs.readFileSync(runOut, 'utf8')).verdict ?? null; } catch { v = null; }
  ok(r3.status === 0 && typeof v === 'string', `exec/run.mjs through the link writes a verdict (exit ${r3.status}, verdict ${v})`);
} finally { fs.rmSync(top, { recursive: true, force: true }); }
console.log(`entry-link: ${all - failed} of ${all} checks pass${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
