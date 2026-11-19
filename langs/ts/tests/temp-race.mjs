#!/usr/bin/env node
// (lane m-tail-proof, design/temp-left.md "Two checks at once") lane A's temp folder belongs to ONE check() call. pr.mjs
// runs up to --unit-jobs check() calls at once in one process (its unit pool); when one of them returns, it must remove
// its own folders only, never the folder of a check that still runs (a check reads its folder after each of its waits:
// the doubles reading, Dafny, the counterexample). On fixtures of this test's own, two calls at once in one process:
//   L (its doubles reading and Dafny take seconds after its folder is made), started first;
//   S, started when L's folder exists; whichever returns first, the other still runs, its folder made.
// Asserted: each call's verdict and lanes.A verdict equal those of the same call run alone; every lean-check folder is
// removed by the call that made it (no call removes another's), never before that call's own return; no lean-check
// folder is left once both have returned. The system temp folder (TMPDIR) and the cache home (XDG_CACHE_HOME) are fresh
// folders of this test: the calls run in a child process with that environment.
//   node tests/temp-race.mjs            passes
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { AsyncLocalStorage } from 'node:async_hooks';
const here = path.dirname(fileURLToPath(import.meta.url)); const ts = path.join(here, '..');
const UNITS = {
  L: ['export function f(n: number): number { return n + 1; }\n', 'export function f(n: number): number { return 1 + n; }\n', 'f'],
  S: ['export function g(xs: number[]): number { let s = 0; for (const x of xs) s += x; return s; }\n',
      'export function g(xs: number[]): number { let s = 0; for (let i = xs.length - 1; i >= 0; i--) s = xs[i] + s; return s; }\n', 'g'],
};

if (process.argv[2] === '--child') {
  const top = process.argv[3];
  const als = new AsyncLocalStorage(); const ev = []; const t = () => performance.now();
  const mk = fs.mkdtempSync, rm = fs.rmSync;
  fs.mkdtempSync = function (prefix, ...a) { const d = mk.call(fs, prefix, ...a); if (path.basename(d).startsWith('lean-check-')) ev.push({ e: 'made', dir: d, by: als.getStore()?.id ?? null, t: t() }); return d; };
  fs.rmSync = function (p, ...a) { if (path.basename(String(p)).startsWith('lean-check-')) ev.push({ e: 'removed', dir: String(p), by: als.getStore()?.id ?? null, t: t(), existed: fs.existsSync(p) }); return rm.call(fs, p, ...a); };
  const { check } = await import(path.join(ts, 'check.mjs'));
  const opts = (k) => { const d = path.join(top, 'units', k); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'parent.ts'), UNITS[k][0]); fs.writeFileSync(path.join(d, 'candidate.ts'), UNITS[k][1]); return { parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit: UNITS[k][2], n: 10, seed: 1, project: false, dafnySeconds: 30 }; };
  const brief = (r) => ({ verdict: r?.verdict ?? null, laneA: r?.certificate?.lanes?.A?.verdict ?? null });
  // a call that throws is recorded as its error (its code and first line), and returned like a verdict
  const run = (id, k) => als.run({ id }, async () => { let b; try { b = brief(await check(opts(k))); } catch (e) { b = { verdict: 'threw ' + (e?.code ?? '') + ' ' + String(e?.message ?? e).split('\n')[0].slice(0, 200), laneA: null }; } ev.push({ e: 'returned', by: id, t: t() }); return b; });
  const alone = { L: await run('L-alone', 'L'), S: await run('S-alone', 'S') };
  const pL = run('L', 'L');
  const t0 = t(); while (!ev.some((x) => x.e === 'made' && x.by === 'L') && t() - t0 < 120000) await new Promise((r) => setTimeout(r, 20));
  const sStarted = ev.some((x) => x.e === 'made' && x.by === 'L');
  const pS = run('S', 'S');
  const together = { S: await pS, L: await pL };
  const left = fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('lean-check-'));
  console.log('RESULT ' + JSON.stringify({ alone, together, events: ev, left, sStartedAfterLsFolder: sStarted }));
  process.exit(0);
}

let failed = 0, all = 0; const ok = (c, m) => { all++; console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failed++; };
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'temp-race-'));
const tmp = path.join(top, 'tmp'), cache = path.join(top, 'cache'); fs.mkdirSync(tmp); fs.mkdirSync(cache);
const env = { ...process.env, TMPDIR: tmp, XDG_CACHE_HOME: cache }; delete env.LEAN_CACHE_DIR;
try {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--child', top], { cwd: ts, env, encoding: 'utf8', timeout: 600000 });
  const line = (r.stdout || '').split('\n').find((l) => l.startsWith('RESULT '));
  ok(r.status === 0 && !!line, `the child ran both calls alone and together (exit ${r.status}${line ? '' : '; ' + String(r.stderr || r.stdout).slice(-300)})`);
  if (line) {
    const R = JSON.parse(line.slice(7)); const ev = R.events;
    ok(R.sStartedAfterLsFolder, 'S started after L made its lane A folder (the overlap this test needs)');
    // the overlap: the first of the two to return returns after BOTH have made their lane A folder (whichever it is: under
    // load either may end first), so the other one still runs, and its folder exists, at that return
    const ret = ev.filter((x) => x.e === 'returned' && (x.by === 'S' || x.by === 'L')).sort((a, b) => a.t - b.t);
    const madeBoth = ['S', 'L'].map((k) => ev.find((x) => x.e === 'made' && x.by === k));
    ok(ret.length === 2 && madeBoth.every(Boolean) && ret[0].t > Math.max(...madeBoth.map((x) => x.t)), `one call returned while the other still ran with its folder made (${ret.map((x) => x.by + ' at ' + x.t.toFixed(0) + ' ms').join(', ')}; folders made at ${madeBoth.map((x) => x && x.by + ' ' + x.t.toFixed(0)).join(', ')} ms)`);
    for (const k of ['L', 'S']) {
      ok(JSON.stringify(R.together[k]) === JSON.stringify(R.alone[k]), `${k}: the verdict and lanes.A verdict together ${JSON.stringify(R.together[k])} equal those alone ${JSON.stringify(R.alone[k])}`);
    }
    for (const m of ev.filter((x) => x.e === 'made' && (x.by === 'L' || x.by === 'S'))) {
      const rms = ev.filter((x) => x.e === 'removed' && x.dir === m.dir && x.existed);
      const own = ev.find((x) => x.e === 'returned' && x.by === m.by);
      ok(rms.length >= 1 && rms.every((x) => x.by === m.by), `${m.by}'s folder ${path.basename(m.dir)} is removed by ${m.by} only (removed by: ${rms.map((x) => x.by).join(', ') || 'nobody'})`);
      const early = rms.filter((x) => x.by !== m.by && own && x.t < own.t);   // removed while its own call still ran
      ok(early.length === 0, `${m.by}'s folder is not removed before ${m.by}'s own return (${early.length ? 'removed ' + (own.t - early[0].t).toFixed(0) + ' ms before it, by ' + early[0].by : 'never'})`);
    }
    ok(R.left.length === 0, `no lean-check folder is left once both returned (${R.left.length} left)`);
  }
} finally { fs.rmSync(top, { recursive: true, force: true }); }
if (failed) { console.log(`temp-race: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`temp-race: ${all} checks pass`);
