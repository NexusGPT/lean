// A pull request of many units inside its time budget (lane hs-budget-units, design/hs-budget-units.md): the CPU a unit
// spends that changes no row.
//   hs-budget-witness-interface  check.mjs: after lane B's WITNESS on a unit whose declaration is the same on both sides
//                        lane A does not translate (no `translate` in the certificate's timing); a unit whose parameter
//                        list changed is still translated (the theorem's interface question)
//   hs-budget-correspondence-after  pr.mjs: a unit the lint refused (untyped JavaScript) whose lane B is a WITNESS
//                        reads no correspondence proof (no `lean phase correspondence` line); its row is the WITNESS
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
const BREAKS = { 'hs-budget-witness-interface': 'witness-interface', 'hs-budget-correspondence-after': 'correspondence-after' };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-budget-units-'));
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
  // a unit the lint refuses, through pr.mjs
  const dir = fs.mkdtempSync(path.join(tmp, 'repo-'));
  const git = (args) => { const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr}`); return r.stdout.trim(); };
  git(['init', '-q']); git(['config', 'user.email', 'hs-budget@lean']); git(['config', 'user.name', 'hs-budget']);
  fs.writeFileSync(path.join(dir, 'r.js'), 'export function f(x) { return x + 1; }\n'); git(['add', '.']); git(['commit', '-q', '-m', 'base']);
  const base = git(['rev-parse', 'HEAD']);
  fs.writeFileSync(path.join(dir, 'r.js'), 'export function f(x) { return x + 2; }\n'); git(['commit', '-q', '-am', 'head']);
  const out = fs.mkdtempSync(path.join(tmp, 'run-'));
  const p = spawnSync(process.execPath, [path.join(lean, 'pr.mjs'), '--repo', dir, '--base', base, '--head', git(['rev-parse', 'HEAD']), '--n', '8', '--dafny-seconds', '5', '--no-project', '--fresh',
    '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], { env: { ...process.env, LEAN_PHASE_CLOCK: '1' }, encoding: 'utf8', timeout: 600000 });
  let rep = null; try { rep = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { /* none */ }
  const logs = [p.stderr ?? '', ...fs.readdirSync(path.join(out, 'runs')).map((d) => { try { return fs.readFileSync(path.join(out, 'runs', d, 'worker.stderr.log'), 'utf8'); } catch { return ''; } })].join('\n');
  const f = (rep?.rows ?? []).find((x) => x.unit === 'f') ?? {};
  const read = /^lean phase correspondence /m.test(logs);
  res.push({ check: 'correspondence-after', ok: f.verdict === 'WITNESS' && /^refused:/.test(f.coverage ?? '') && !read, detail: `f ${f.verdict} ${f.coverage}; the correspondence proof read: ${read} (want WITNESS refused:*, false)` });
  return res;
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
