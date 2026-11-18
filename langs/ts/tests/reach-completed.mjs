#!/usr/bin/env node
// (m-hard-ask, design/hs-reach-honest.md) the reach cell names the changed statements an input completed ({side, line},
// capped as the ones not reached are), and a row reachRule changes keeps its verdict before (`before`) and which case
// applied (`reachCase`). No verdict changes. A row with 2 of 3 statements completed: the two named, the fields set; and
// pr.mjs (the entry point) on a pair whose candidate holds a statement no input completes.
// `node tests/reach-completed.mjs` passes; `--break` (LEAN_BREAK=reach-completed) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'reach-completed'].filter(Boolean).join(',');
const { reachOf, reachRule } = await import('../reach-row.mjs');
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
// a row as lane B leaves it: 3 changed statements targeted, 2 completed (candidate lines 4 and 5), line 7 not reached
const row = { verdict: 'PASS-bounded', reason: 'no difference on the inputs drawn', certificate: { lanes: { B: { bound: { search: { statements: { targets: 3, reached: 2, completed: [{ side: 'candidate', line: 4 }, { side: 'candidate', line: 5 }], notReached: [{ side: 'candidate', line: 7 }] } } } } } } };
const reach = reachOf(row);
row.reach = reach; reachRule(row);
console.log(JSON.stringify({ reach, verdict: row.verdict, before: row.before ?? null, reachCase: row.reachCase ?? null }));
ok(JSON.stringify(reach?.completed) === JSON.stringify([{ side: 'candidate', line: 4 }, { side: 'candidate', line: 5 }]), 'the two completed statements are named');
ok(JSON.stringify(reach?.notReached) === JSON.stringify([{ side: 'candidate', line: 7 }]) && reach.targets === 3 && reach.reached === 2, 'the counts and the one not reached stay as they were');
ok(row.verdict === 'ASK' && row.before === 'PASS-bounded' && row.reachCase === 'not-all-reached', 'the row keeps its verdict before reachRule and the case that applied');
// a component's lines are mapped for the completed ones as for the others
const mapped = reachOf({ certificate: { lanes: { B: { bound: { search: { statements: { targets: 2, reached: 1, completed: [{ side: 'candidate', line: 40 }], notReached: [{ side: 'candidate', line: 41 }] } } } } } } }, (side, line) => line - 30);
ok(mapped?.completed?.[0]?.line === 10 && mapped?.notReached?.[0]?.line === 11, 'a component\'s completed lines go through mapLine as the others do');
// the capping: past 24, a count of the rest
const many = reachOf({ certificate: { lanes: { B: { bound: { search: { statements: { targets: 30, reached: 30, completed: Array.from({ length: 30 }, (_, k) => ({ side: 'candidate', line: k + 1 })), notReached: [] } } } } } } });
ok(many?.completed?.length === 24 && many?.moreCompleted === 6, 'the completed list is capped as the not-reached list is, the rest counted');
// the entry point: lane B's own record names the completed statements of a pair
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'reach-completed-')), repo = path.join(root, 'repo');
const put = (rel, t) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
put('package.json', JSON.stringify({ name: 'reach', private: true }));
put('src/grade.ts', "export function grade(n: number): string {\n  const a = n * 2;\n  return a > 10 ? 'big' : 'small';\n}\n");
git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base'); const base = git('rev-parse', 'HEAD').stdout.trim();
put('src/grade.ts', "export function grade(n: number): string {\n  const a = n * 3;\n  if (Number.isNaN(a) && a === a) {\n    return 'never';\n  }\n  return a > 10 ? 'big' : 'small';\n}\n");
git('add', '-A'); git('commit', '-q', '-m', 'head'); const head = git('rev-parse', 'HEAD').stdout.trim();
const out = path.join(root, 'rows.json');
const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(root, 'rows.md'), '--runs-dir', path.join(root, 'runs'), '--fresh', '--n', '20'], { cwd: repo, env: process.env, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
fs.writeFileSync(path.join(root, 'pr.stderr'), String(r.stderr ?? ''));
let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
const rows = Array.isArray(d) ? d : d?.rows ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
const g = rows.find((x) => x && String(x.file).endsWith('grade.ts') && x.unit === 'grade');
console.log(`pair row: ${JSON.stringify({ verdict: g?.verdict ?? null, before: g?.before ?? null, reachCase: g?.reachCase ?? null, reach: g?.reach ?? null, reason: String(g?.reason ?? '').slice(0, 160) })}`);
ok(Array.isArray(g?.reach?.completed) && g.reach.completed.length === g.reach.reached && g.reach.completed.every((x) => ['parent', 'candidate'].includes(x.side) && Number.isInteger(x.line)), 'a pair row\'s reach names as many completed statements as it counts');
ok(g?.verdict !== 'ASK' || !/changed code the runs never reached/.test(String(g?.reason)) || (g?.before === 'PASS-bounded' && typeof g?.reachCase === 'string'), 'a pair row reachRule turned to ASK says what it was and why');
if (process.env.REAL_KEEP) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`reach-completed: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`reach-completed: ${all} checks pass`);
