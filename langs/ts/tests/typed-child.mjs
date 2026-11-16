// (lane m-tail-proof, design/typed-child.md) The typed reading runs in a child process that exits: on a two-commit
// repository whose change is type-only, pr.mjs runs the typed reading in one child (its pid in the LEAN_MEM_TRACE file) and the types
// unit is decided by it as in process.
// --break: LEAN_BREAK=typed-child, the reading runs in pr.mjs's own process, as before (no child).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'typed-child'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`typed-child: FAIL ${m}`); process.exit(1); } checks++; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'typedchild-'));
const trace = path.join(tmp, 'trace.jsonl'); process.env.LEAN_MEM_TRACE = trace; // the typed child writes its pid there (typed-child.mjs)
const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
try {
  git('init', '-q');
  fs.writeFileSync(path.join(tmp, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, target: 'es2022', module: 'esnext' }, include: ['*.ts'] }));
  fs.writeFileSync(path.join(tmp, 'shape.ts'), `export interface Shape { w: number }\nexport function area(s: Shape): number {\n  return s.w * 2;\n}\n`);
  git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
  fs.writeFileSync(path.join(tmp, 'shape.ts'), `export interface Shape { w: number; label?: string }\nexport function area(s: Shape): number {\n  return s.w * 2;\n}\n`);
  const rows = await prReport({ repo: tmp, base, head: 'WORKTREE', n: 5, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
  const types = rows.find((r) => r.file === 'shape.ts' && r.unit === '(types)');
  ok(types && types.verdict === 'PASS-typed', `the types unit is decided by the typed reading (row ${JSON.stringify(types ? { verdict: types.verdict, reason: types.reason } : null)})`);
  const children = fs.existsSync(trace) ? fs.readFileSync(trace, 'utf8').split('\n').filter((l) => l.includes('"typedChild"')).length : 0;
  ok(children === 1, `the typed reading ran in one child process that exited (children: ${children})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`typed-child: ${checks} checks pass`);
process.exit(0);
