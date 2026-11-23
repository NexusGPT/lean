#!/usr/bin/env node
// (lane m-merge-lean-key-names, the lead's ruling of 23 Nov) every name of class changesVerdict a run is handed enters
// the key of pr.mjs's unit cache by its value: three runs of prReport on one stand-in repository and ONE cache folder:
// the second, under the same settings, reuses the first's row (the cache works); the third, with one changesVerdict name
// set that the first two lacked (LEAN_FAKES), reuses nothing; nor the fourth, with the switch load-difference set; nor the fifth, with another per-unit bound. Entry point: pr.mjs prReport.
//   node tests/key-names.mjs            green
//   node tests/key-names.mjs --break    LEAN_BREAK=key-names: the third run is served the first's row (red)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'key-names'].filter(Boolean).join(',');
delete process.env.LEAN_FAKES;
const { prReport } = await import('../pr.mjs');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'key-names-'));
const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
try {
  git('init', '-q');
  fs.writeFileSync(path.join(tmp, 'scale.ts'), 'export function scale(x: number): number { return x * 2; }\n'); git('add', '-A'); git('commit', '-qm', 'base');
  const base = git('rev-parse', 'HEAD');
  fs.writeFileSync(path.join(tmp, 'scale.ts'), 'export function scale(x: number): number { return x * 3; }\n'); git('add', '-A'); git('commit', '-qm', 'head');
  const head = git('rev-parse', 'HEAD'), cacheDir = path.join(tmp, '.cache');
  const run = async (k, more = {}) => (await prReport({ repo: tmp, base, head, project: false, n: 5, dafnySeconds: 1, runsDir: path.join(tmp, `.runs-${k}`), cacheDir, ...more })).find((r) => r.file === 'scale.ts' && r.unit === 'scale');
  const a = await run(1), b = await run(2);
  process.env.LEAN_FAKES = 'recording';
  const c = await run(3);
  delete process.env.LEAN_FAKES;
  // a switch is one of the names: LEAN_BREAK=load-difference (exec/run.mjs runModuleUnit) changes what a module unit answers
  const was = process.env.LEAN_BREAK; process.env.LEAN_BREAK = [was, 'load-difference'].filter(Boolean).join(',');
  const d = await run(4);
  if (was === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = was;
  // the run's per-unit bound (--unit-seconds): a unit whose lane B ends at it reads otherwise
  const e = await run(5, { unitSeconds: 45 });
  const cov = (r) => r?.coverage ?? null;
  ok(cov(a) === 'checked', `the first run checks the unit (coverage ${cov(a)})`);
  ok(cov(b) === 'reused', `the second run, under the same settings, reuses its row (coverage ${cov(b)})`);
  ok(cov(c) === 'checked', `the third run, with LEAN_FAKES set, reuses nothing (coverage ${cov(c)})`);
  ok(BREAK || cov(d) === 'checked', `the fourth run, with the switch load-difference set, reuses nothing (coverage ${cov(d)})`);
  ok(cov(e) === 'checked', `the fifth run, with another per-unit bound (--unit-seconds 45), reuses nothing (coverage ${cov(e)})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`key-names: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break key-names: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
