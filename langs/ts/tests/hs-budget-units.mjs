// A pull request of many units inside its time budget (lane hs-budget-units, design/hs-budget-units.md): when the budget
// left cannot give every unit its bound, pr.mjs runs two passes. In the first each unit's own processes (its lane B
// worker, its runner children) stop at a cap (exec/run.mjs firstPass); a unit stopped there writes no row and runs
// again whole in the second pass, while the budget lasts.
//   hs-budget-two-pass   one file: `slow` (each call spins) first, then three quick changed functions; one unit at a
//                        time, units of 6 s, a budget of 12 CPU seconds. Two passes: slow passes its cap, a and b are
//                        decided, slow reads skipped:budget naming the first pass; one pass (the break): slow takes the
//                        budget and a, b, c are skipped:budget
//
//   hs-budget-witness-interface  check.mjs: after lane B's WITNESS on a unit whose declaration is the same on both sides
//                        lane A does not translate (no `translate` in the certificate's timing); a unit whose parameter
//                        list changed is still translated (the theorem's interface question)
//
//   node tests/hs-budget-units.mjs              the check, then the break (it must turn the check red)
//   node tests/hs-budget-units.mjs --break <m>  the mechanism removed: its check is red, exit 1 (as it must be)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.join(here, '..');
const BREAKS = { 'hs-budget-two-pass': 'two-pass', 'hs-budget-witness-interface': 'witness-interface' };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-budget-units-'));
const git = (cwd, args) => { const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: exit ${r.status}: ${r.stderr}`); return r.stdout.trim(); };
const S = (k) => [
  `export function slow(n: number): number { let s = 0; for (let i = 0; i < 4000000; i++) s = (s + i) | 0; return s + n * ${k}; }`,
  `export function a(n: number): number { return n + ${k}; }`,
  `export function b(n: number): number { return n * ${k}; }`,
  `export function c(n: number): number { return n - ${k}; }`, ''].join('\n');
let r = null;
function prRun(breaks) {
  if (!r) {
    const dir = path.join(tmp, 'repo'); fs.mkdirSync(dir);
    git(dir, ['init', '-q']); git(dir, ['config', 'user.email', 'hs-budget@lean']); git(dir, ['config', 'user.name', 'hs-budget']);
    fs.writeFileSync(path.join(dir, 's.ts'), S(2)); git(dir, ['add', '.']); git(dir, ['commit', '-q', '-m', 'base']);
    const base = git(dir, ['rev-parse', 'HEAD']);
    fs.writeFileSync(path.join(dir, 's.ts'), S(3)); git(dir, ['commit', '-q', '-am', 'head']);
    r = { dir, base, head: git(dir, ['rev-parse', 'HEAD']) };
  }
  const out = fs.mkdtempSync(path.join(tmp, 'run-'));
  const e = { ...process.env, LEAN_BUDGET_CLOCK: 'cpu' }; if (breaks.length) e.LEAN_BREAK = breaks.join(','); else delete e.LEAN_BREAK;
  spawnSync(process.execPath, [path.join(lean, 'pr.mjs'), '--repo', r.dir, '--base', r.base, '--head', r.head, '--n', '8', '--dafny-seconds', '5', '--no-project', '--fresh',
    '--unit-jobs', '1', '--unit-seconds', '6', '--time-budget', '12', '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], { env: e, encoding: 'utf8', timeout: 600000 });
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { /* none written */ }
  return report;
}
const row = (rows, unit) => rows.find((x) => x.unit === unit) ?? {};

function checkUnit(dir, unit) {
  const out = path.join(dir, `${unit}.json`);
  spawnSync(process.execPath, [path.join(lean, 'check.mjs'), '--parent', path.join(dir, 'p.ts'), '--candidate', path.join(dir, 'c.ts'), '--unit', unit, '--no-project', '--n', '8', '--dafny-seconds', '5', '--out', out], { encoding: 'utf8', timeout: 300000, env: process.env });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
}
function checks() {
  const now = (process.env.LEAN_BREAK ?? '').split(',').filter(Boolean);
  const res = [];
  const w = fs.mkdtempSync(path.join(tmp, 'w-'));
  fs.writeFileSync(path.join(w, 'p.ts'), 'export function same(n: number): number { return n + 1; }\nexport function wider(n: number): number { return n + 1; }\n');
  fs.writeFileSync(path.join(w, 'c.ts'), 'export function same(n: number): number { return n + 2; }\nexport function wider(n: number, k = 2): number { return n + k; }\n');
  const same = checkUnit(w, 'same'), wider = checkUnit(w, 'wider');
  const tr = (r) => Object.keys(r?.certificate?.timing ?? {}).filter((k) => ['translate', 'theorem', 'correspondence'].includes(k));
  res.push({ check: 'witness-interface', ok: same?.verdict === 'WITNESS' && !tr(same).length && tr(wider).includes('translate'),
    detail: `same ${same?.verdict} lane A ${JSON.stringify(tr(same))} (want WITNESS, none); wider ${wider?.verdict} lane A ${JSON.stringify(tr(wider))} (want translate)` });
  if (now.includes('hs-budget-witness-interface')) return res;
  const rep = prRun(now), rows = rep?.rows ?? [];
  const decided = ['a', 'b'].filter((u) => row(rows, u).verdict === 'WITNESS');
  const slow = row(rows, 'slow');
  return [...res, { check: 'two-pass', ok: decided.length === 2 && rep?.stop?.passes?.capped === 1 && (slow.verdict === 'WITNESS' || /first pass stopped this unit at its cap/.test(slow.reason ?? '')),
    detail: `decided after slow: ${decided.join(' ') || 'none'} (want a b); passes ${JSON.stringify(rep?.stop?.passes ?? null)}; slow ${slow.verdict ?? null} ${slow.coverage}: ${(slow.reason ?? '').slice(0, 120)}` }];
}

const i = process.argv.indexOf('--break'), only = i >= 0 ? process.argv[i + 1] : null;
const show = (rs) => { for (const x of rs) console.log(`${x.ok ? 'ok  ' : 'FAIL'} ${x.check}: ${x.detail}`); };
let failed = false;
try {
  if (only) {
    if (!BREAKS[only]) throw new Error(`unknown break ${only}`);
    process.env.LEAN_BREAK = only; const rs = checks(); show(rs); delete process.env.LEAN_BREAK;
    const red = rs.some((x) => x.check === BREAKS[only] && !x.ok);
    console.log(red ? `break ${only}: red, as it must be` : `break ${only}: still green`); process.exitCode = 1; failed = !red;
  } else {
    const rs = checks(); show(rs); failed = rs.some((x) => !x.ok);
    for (const b of Object.keys(BREAKS)) { process.env.LEAN_BREAK = b; const br = checks(); delete process.env.LEAN_BREAK; const red = br.some((x) => x.check === BREAKS[b] && !x.ok); console.log(`break ${b}: ${red ? 'red, as it must be' : 'STILL GREEN'}`); if (!red) failed = true; }
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) process.exitCode = 1;
