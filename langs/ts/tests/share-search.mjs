#!/usr/bin/env node
// (design/share-search.md) a pull request of six new units under a CPU budget (tests/fixtures/share-search/work.js): each
// unit's reach search runs to its own bound on costly tries, whatever the unit's share of the budget, so the first units
// spend the budget and the last are never reached (the run's stop: time-budget). With the rule, a unit's searches take
// their bound of the unit's share of the budget, and every unit is reached inside the budget. A pull request of one unit
// (tests/fixtures/share-search/one.js) under a large budget keeps the bound of the unit's seconds (its share is larger).
// `node tests/share-search.mjs` passes; `--break` (LEAN_BREAK=share-search: the searches take their bound of the unit's
// seconds, as before) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const tmp = fs.mkdtempSync(path.join(process.env.SHARE_SEARCH_TMP ?? os.tmpdir(), 'share-search-'));
const dir = path.join(tmp, 'repo'); fs.mkdirSync(dir);
const git = (args) => { const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr}`); return r.stdout.trim(); };
git(['init', '-q']); git(['config', 'user.email', 'share-search@lean']); git(['config', 'user.name', 'share-search']);
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'share-search', private: true, type: 'module', devDependencies: { vitest: '^2.0.0' } }));
fs.writeFileSync(path.join(dir, 'base.js'), 'export const VERSION = 1;\n'); git(['add', '.']); git(['commit', '-q', '-m', 'base']);
const base = git(['rev-parse', 'HEAD']);
fs.copyFileSync(path.join(here, 'fixtures', 'share-search', 'work.js'), path.join(dir, 'work.js'));
git(['add', '.']); git(['commit', '-q', '-m', 'head']);
const head = git(['rev-parse', 'HEAD']);
const out = path.join(tmp, 'run'); fs.mkdirSync(out);
const env = { ...process.env, LEAN_BUDGET_CLOCK: 'cpu', LEAN_UNIT_TRACE: '1', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'share-search' : null].filter(Boolean).join(',') };
const p = spawnSync(process.execPath, [path.join(lean, 'pr.mjs'), '--repo', dir, '--base', base, '--head', head, '--n', '30', '--dafny-seconds', '5', '--no-project', '--fresh', '--time-budget', process.env.SS_BUDGET ?? '120', '--unit-jobs', '1',
  '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], { env, encoding: 'utf8', timeout: 1500000, maxBuffer: 1 << 28 });
let rep = null; try { rep = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { rep = null; }
const rows = (rep?.rows ?? []).filter((r) => /^tally[A-F]$/.test(String(r.unit)));
const stop = rep?.stop ?? null;
const seen = (r) => !!r && r.verdict && !String(r.coverage ?? '').startsWith('skipped');
console.log(`exit ${p.status}; stop ${JSON.stringify(stop ? { reason: stop.reason, reached: stop.reached, total: stop.total, cpuSeconds: stop.cpuSeconds } : null)}`);
let reachedStatements = 0;
for (const u of 'ABCDEF') {
  const r = rows.find((x) => x.unit === `tally${u}`), t = (r?.records ?? []).find((x) => x.kind === 'new:proposed-test');
  reachedStatements += t?.statements?.reached ?? 0;
  console.log(`tally${u}: ${r?.verdict ?? 'no row'} ${r?.coverage ?? ''}; statements ${t?.statements?.reached ?? null} of ${t?.statements?.listed ?? null}; search ${JSON.stringify(t?.search ? { tried: t.search.tried, stop: t.search.stop, ms: t.search.bound?.ms ?? null } : null)}; mutants ${JSON.stringify(t?.mutants ? { planted: t.mutants.planted, killed: t.mutants.killed } : null)}`);
}
console.log(`statements reached over the six units: ${reachedStatements}`);
for (const l of String(p.stderr ?? '').split('\n').filter((x) => x.startsWith('lean new-unit-trace'))) console.log(`trace ${l.slice(0, 330)}`);
const read = 'ABCDEF'.split('').filter((u) => seen(rows.find((x) => x.unit === `tally${u}`))).length;
ok(read === 6, `every unit of the pull request has its verdict (${read} of 6)`);
ok(!!stop && !/^time-budget/.test(String(stop.reason ?? '')), `the run does not stop at its budget (${JSON.stringify(stop?.reason ?? null)})`);
// the few-units case: one unit under a budget whose share is larger than the unit's seconds keeps its searches' bound of
// the unit's seconds (shareBound takes the smaller of the two)
{
  const dir1 = path.join(tmp, 'repo1'); fs.mkdirSync(dir1);
  const g1 = (args) => { const r = spawnSync('git', ['-C', dir1, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr}`); return r.stdout.trim(); };
  g1(['init', '-q']); g1(['config', 'user.email', 'share-search@lean']); g1(['config', 'user.name', 'share-search']);
  fs.writeFileSync(path.join(dir1, 'package.json'), JSON.stringify({ name: 'share-search-one', private: true, type: 'module', devDependencies: { vitest: '^2.0.0' } }));
  fs.writeFileSync(path.join(dir1, 'base.js'), 'export const VERSION = 1;\n'); g1(['add', '.']); g1(['commit', '-q', '-m', 'base']);
  const b1 = g1(['rev-parse', 'HEAD']);
  fs.copyFileSync(path.join(here, 'fixtures', 'share-search', 'one.js'), path.join(dir1, 'work.js')); g1(['add', '.']); g1(['commit', '-q', '-m', 'head']);
  const h1 = g1(['rev-parse', 'HEAD']), out1 = path.join(tmp, 'run1'); fs.mkdirSync(out1);
  spawnSync(process.execPath, [path.join(lean, 'pr.mjs'), '--repo', dir1, '--base', b1, '--head', h1, '--n', '30', '--dafny-seconds', '5', '--no-project', '--fresh', '--time-budget', '1000', '--unit-jobs', '1',
    '--runs-dir', path.join(out1, 'runs'), '--cache-dir', path.join(out1, 'cache'), '--json', path.join(out1, 'report.json')], { env, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 28 });
  let r1 = null; try { r1 = JSON.parse(fs.readFileSync(path.join(out1, 'report.json'), 'utf8')); } catch { r1 = null; }
  const t1 = ((r1?.rows ?? []).find((x) => x.unit === 'tallyA')?.records ?? []).find((x) => x.kind === 'new:proposed-test');
  console.log(`one unit, budget 1000 s: stop ${JSON.stringify(r1?.stop?.reason ?? null)}; search bound ms ${t1?.search?.bound?.ms ?? null}`);
  ok(t1?.search?.bound?.ms === 30000, `a unit whose share is larger than its seconds keeps its search bound of its seconds (ms ${t1?.search?.bound?.ms ?? null})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.log(`share-search: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`share-search: ${checks} checks pass`);
