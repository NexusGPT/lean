// (lane m-tail-proof, design/module-reason.md) A module unit lane B cannot decide (here its load passes even the load
// guard: 300,000 operations) is a row whose reason names lane B's cause first, never lane A's fixed sentence alone.
// Entry point: pr.mjs prReport on a two-commit repository. --break: LEAN_BREAK=module-reason, the fixed sentence leads.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'module-reason'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`module-reason: FAIL ${m}`); process.exit(1); } checks++; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'modreason-'));
const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
const source = (label) => `import { isKind } from 'kinds-absent-package';
export const KINDS: unknown[] = [];
for (let i = 0; i < 150000; i++) KINDS.push(isKind(i));
export const LABEL = '${label}';
`;
try {
  git('init', '-q'); fs.writeFileSync(path.join(tmp, 'kinds.ts'), source('old')); git('add', '-A'); git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD');
  fs.writeFileSync(path.join(tmp, 'kinds.ts'), source('new'));
  const rows = await prReport({ repo: tmp, base, head: 'WORKTREE', project: false, n: 5, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
  const row = rows.find((r) => r.file === 'kinds.ts' && r.unit === '(module)');
  ok(row && row.verdict === 'ASK', `the module unit is ASK (row ${JSON.stringify(row ? { verdict: row.verdict, reason: row.reason } : null)})`);
  ok(/^input \d+: (parent|candidate) budget: more than 200000 environment operations/.test(row.reason ?? ''), `the row names lane B's cause first (reason: ${String(row.reason).slice(0, 200)})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`module-reason: ${checks} checks pass`);
process.exit(0);
