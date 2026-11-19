#!/usr/bin/env node
// (lane m-built-output, design/built-output.md) built output is an artefact, and a run always leaves its rows.
//   node tests/built-output.mjs            the checks pass
//   node tests/built-output.mjs --break    LEAN_BREAK=built-output,kill-at,intake-named: red, exit 1
// A pull request (a repository of two commits written here) changes one small source function, a bundle of thousands of
// functions on long lines, a minified asset and a long hand-written file:
//   (a) the bundle is one artifact row (artifact:built-output) and no unit row; the source unit runs and the run reports;
//   (b) the minified asset likewise;
//   (c) the long hand-written file (thousands of lines, some long string lines) keeps its unit rows;
//   (d) a run whose caller kills it during the intake (--kill-at; the bundle read as source under LEAN_BREAK=built-output,
//       so the intake runs past the kill) still leaves its report, and its rows name where the intake stood.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const breaks = BREAK ? ['built-output', 'kill-at', 'intake-named'] : [];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-built-output-'));
let failed = 0, all = 0; const groups = new Set(); // the process groups the test's runs lead
const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const git = (repo, args) => { const r = spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'lean', GIT_AUTHOR_EMAIL: 'lean@localhost', GIT_COMMITTER_NAME: 'lean', GIT_COMMITTER_EMAIL: 'lean@localhost', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' } }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
// a bundle a minifier would write: n functions, joined on lines of about 2,000 characters
const bundle = (n, salt) => { const fns = Array.from({ length: n }, (_, i) => `function f${i}(a){return a*${i}+${salt}}`); const lines = []; for (let i = 0; i < fns.length; i += 60) lines.push(fns.slice(i, i + 60).join(';')); return `"use strict";${lines.join('\n')}\nmodule.exports={f0};\n`; };
const longHand = (salt) => [...Array.from({ length: 1500 }, (_, i) => `export function g${i}(x: number): number {\n  return x + ${i === 7 ? salt : i};\n}\n`), `export const NOTE = "${'a long hand-written string '.repeat(40)}";\n`].join('');
const write = (repo, files) => { for (const [f, t] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); fs.writeFileSync(path.join(repo, f), t); } };
const repo = path.join(tmp, 'repo'); fs.mkdirSync(repo); git(repo, ['init', '-q', '-b', 'main']);
write(repo, { 'package.json': '{"name":"built-output-fixture","private":true}\n', 'src/app.ts': 'export function clampTo(n: number, hi: number): number {\n  return n > hi ? hi : n;\n}\n',
  'dist/bundle.js': bundle(6000, 1), 'web/assets/index-Q3f9aZ.js': bundle(600, 1), 'src/long.ts': longHand(7) });
git(repo, ['add', '-A']); git(repo, ['commit', '-q', '-m', 'base']); const base = git(repo, ['rev-parse', 'HEAD']);
write(repo, { 'src/app.ts': 'export function clampTo(n: number, hi: number): number {\n  return n >= hi ? hi : n;\n}\n', 'dist/bundle.js': bundle(6000, 2), 'web/assets/index-Q3f9aZ.js': bundle(600, 2), 'src/long.ts': longHand(8) });
git(repo, ['add', '-A']); git(repo, ['commit', '-q', '-m', 'head']); const head = git(repo, ['rev-parse', 'HEAD']);
// (lane m-test-orphans) no process this test started outlives it: a process whose command line names the test's folder
// (pr.mjs, its ledger worker) or that sits in a process group the test made. Linux reads /proc; elsewhere ps
const alive = () => {
  const out = [];
  if (fs.existsSync('/proc/self/stat')) {
    for (const p of fs.readdirSync('/proc')) {
      if (!/^\d+$/.test(p) || Number(p) === process.pid) continue;
      let cmd = '', stat = ''; try { cmd = fs.readFileSync(`/proc/${p}/cmdline`, 'utf8'); stat = fs.readFileSync(`/proc/${p}/stat`, 'utf8'); } catch { continue; }
      const f = stat.slice(stat.lastIndexOf(')') + 2).split(' '); if (f[0] === 'Z') continue; // a zombie holds no CPU and is its parent's to reap
      if (cmd.includes(tmp) || groups.has(Number(f[2]))) out.push(`${p} (group ${f[2]}) ${cmd.replace(/\0/g, ' ').slice(0, 120)}`);
    }
  } else {
    const r = spawnSync('ps', ['-A', '-o', 'pid=,pgid=,stat=,args='], { encoding: 'utf8', maxBuffer: 1 << 26 });
    for (const l of (r.stdout ?? '').split('\n')) { const m = /^\s*(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/.exec(l); if (m && Number(m[1]) !== process.pid && !m[3].startsWith('Z') && (m[4].includes(tmp) || groups.has(Number(m[2])))) out.push(`${m[1]} (group ${m[2]}) ${m[4].slice(0, 120)}`); }
  }
  return out;
};
// (lane m-test-orphans) every run of pr.mjs leads a process group of its own (spawn detached: its session), so the
// whole group (pr.mjs, its ledger worker, lane B's workers) is ended when the run ends or its time is up, in every exit
// path of the test: before, a SIGKILL at the timeout ended pr.mjs alone and left its ledger worker spinning (four of
// them ran five hours on machine 1)
const live = new Set(); // the groups not yet seen empty: the only ones a later kill may name (a group seen empty may have its number reused)
const endGroup = (pgid) => { try { process.kill(-pgid, 'SIGKILL'); } catch (e) { if (e.code !== 'ESRCH') throw e; } };
const endAll = () => { for (const g of live) endGroup(g); };
process.on('exit', endAll);
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { endAll(); process.exit(1); });
const pr = async (tag, extra, env, timeout) => {
  const work = path.join(tmp, tag); fs.mkdirSync(work);
  const t0 = Date.now();
  const child = spawn(process.execPath, [path.join(here, '../pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', path.join(work, 'report.json'), '--out', path.join(work, 'report.md'), '--runs-dir', path.join(work, 'runs'), '--cache-dir', path.join(work, 'cache'), '--fresh', '--n', '30', '--dafny-seconds', '30', '--no-project', ...extra],
    { cwd: work, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env, LEAN_BREAK: [process.env.LEAN_BREAK, ...breaks, ...(env.LEAN_BREAK ? [env.LEAN_BREAK] : [])].filter(Boolean).join(',') } });
  groups.add(child.pid); live.add(child.pid);
  let stdout = '', stderr = ''; child.stdout.on('data', (d) => { stdout = (stdout + d).slice(-(1 << 20)); }); child.stderr.on('data', (d) => { stderr = (stderr + d).slice(-(1 << 20)); });
  const r = await new Promise((resolve) => {
    const timer = setTimeout(() => endGroup(child.pid), timeout);   // its time is up: the whole group, as the spawnSync kill was meant to
    child.on('exit', (status, signal) => { clearTimeout(timer); resolve({ status, signal, stdout, stderr }); });   // exit, not close: a child that kept the pipes would hold close
  });
  endGroup(child.pid);   // the run ended: whatever of its group is left ends with it
  const mine = () => alive().filter((l) => l.includes(`(group ${child.pid})`));
  for (let i = 0; i < 50 && mine().length; i++) await new Promise((ok_) => setTimeout(ok_, 200));
  if (!mine().length) live.delete(child.pid);   // seen empty: never named by a kill again
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(work, 'report.json'), 'utf8')); } catch { report = null; }
  return { r, report, s: Math.round((Date.now() - t0) / 1000) };
};
try {
  // (a), (b), (c): one run
  const { r, report, s } = await pr('whole', ['--time-budget', '600'], {}, 900000);
  ok(!!report, `the run reports (exit ${r.status}, signal ${r.signal}, ${s} s)`);
  const rows = report?.rows ?? [];
  const of = (f) => rows.filter((x) => x.file === f);
  const bundleRows = of('dist/bundle.js'), assetRows = of('web/assets/index-Q3f9aZ.js'), appRow = of('src/app.ts').find((x) => x.unit === 'clampTo'), longRows = of('src/long.ts');
  ok(bundleRows.length === 1 && bundleRows[0].coverage === 'artifact:built-output', `(a) the bundle is one artifact:built-output row (rows ${bundleRows.length}: ${[...new Set(bundleRows.map((x) => x.coverage))].slice(0, 3).join(', ')})`);
  ok(!!appRow && !/^skipped|^failed/.test(appRow.coverage ?? '') && !!appRow.verdict, `(a) the source unit clampTo runs and has a verdict (${appRow?.verdict} ${appRow?.coverage})`);
  ok(assetRows.length === 1 && assetRows[0].coverage === 'artifact:built-output', `(b) the minified asset is one artifact:built-output row (rows ${assetRows.length})`);
  ok(longRows.some((x) => x.unit === 'g7') && !longRows.some((x) => /built-output/.test(x.coverage ?? '')), `(c) the long hand-written file keeps its unit rows (g7: ${longRows.find((x) => x.unit === 'g7')?.coverage})`);
  // (d): the bundle read as source (LEAN_BREAK=built-output): its intake (the ledger, then the lint of 6,000 functions on
  // long lines) runs past the caller's kill at 420 s of wall; with --kill-at the run stops its worker before, and reports
  const d = await pr('killed', ['--kill-at', '420'], { LEAN_BREAK: 'built-output' }, 420000);
  ok(!!d.report, `(d) a run its caller kills at 420 s during the intake still writes its report (exit ${d.r.status}, signal ${d.r.signal}, ${d.s} s)`);
  const named = (d.report?.rows ?? []).filter((x) => /the worker was in its [\w-]+ phase/.test(x.reason ?? ''));
  ok(named.length > 0, `(d) its rows name where the intake stood (${named.length} rows; e.g. ${String(named[0]?.reason ?? (d.report?.rows ?? [])[0]?.reason).slice(0, 160)})`);
} finally { endAll(); fs.rmSync(tmp, { recursive: true, force: true }); }
let left = alive(); for (let i = 0; i < 50 && left.length; i++) { spawnSync('sleep', ['0.2']); left = alive(); } // a killed process is gone within moments
ok(left.length === 0, `no process the test started is alive at its end (${left.length}: ${left.slice(0, 3).join('; ')})`);
if (failed) { console.log(`built-output: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`built-output: ${all} checks pass`);
