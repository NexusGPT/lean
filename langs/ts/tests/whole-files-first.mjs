// Lane q-time-file (design/whole-files-first.md): a file is decided only when every unit of it is, so under a budget that
// cannot hold every unit the files with the fewest lane units run first.
//   whole-files-first  pr.mjs wholeFilesFirst: the order of the changed units; and a pull request whose first file (by
//                      the ledger's order) holds three changed functions and whose second holds one, run with a budget of
//                      one unit (--unit-budget 1, the stand-in for a time budget): the one-unit file is the one decided
//
//   node tests/whole-files-first.mjs           the checks, then the break (it must turn them red)
//   node tests/whole-files-first.mjs --break   the mechanism removed: red, exit 1 (as it must be)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.join(here, '..');
const { wholeFilesFirst } = await import('../pr.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'whole-files-first-'));

function orderChecks() {
  const t = (file, name) => ({ entry: { file }, u: { name } });
  const tasks = [t('a.ts', 'x'), t('a.ts', 'y'), t('a.ts', 'z'), t('b.ts', 'p'), t('c.ts', '(types)'), t('c.ts', 'q'), t('c.ts', 'r')];
  const got = wholeFilesFirst([...tasks], (x) => x.u.name === '(types)').map((x) => `${x.entry.file}:${x.u.name}`).join(' ');
  const want = 'c.ts:(types) b.ts:p c.ts:q c.ts:r a.ts:x a.ts:y a.ts:z';
  const ties = wholeFilesFirst([t('b.ts', 'p'), t('a.ts', 'x')]).map((x) => x.entry.file).join(' ');
  return [{ check: 'order', ok: got === want, detail: `${got} (want ${want})` },
    { check: 'order ties keep the ledger order', ok: ties === 'b.ts a.ts', detail: ties }];
}

function runChecks() {
  const dir = fs.mkdtempSync(path.join(tmp, 'repo-'));
  const git = (args) => { const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr}`); return r.stdout.trim(); };
  git(['init', '-q']); git(['config', 'user.email', 'q-time-file@lean']); git(['config', 'user.name', 'q-time-file']);
  const fns = (k) => ['f', 'g', 'h'].map((n) => `export function ${n}(x: number): number { return x + ${k}; }\n`).join('');
  fs.writeFileSync(path.join(dir, 'a.ts'), fns(1));
  fs.writeFileSync(path.join(dir, 'b.ts'), 'export function solo(x: number): number { return x * 2; }\n');
  git(['add', '.']); git(['commit', '-q', '-m', 'base']);
  const base = git(['rev-parse', 'HEAD']);
  fs.writeFileSync(path.join(dir, 'a.ts'), fns(2));
  fs.writeFileSync(path.join(dir, 'b.ts'), 'export function solo(x: number): number { return x * 3; }\n');
  git(['commit', '-q', '-am', 'head']);
  const out = fs.mkdtempSync(path.join(tmp, 'run-'));
  const p = spawnSync(process.execPath, [path.join(lean, 'pr.mjs'), '--repo', dir, '--base', base, '--head', git(['rev-parse', 'HEAD']), '--n', '8', '--dafny-seconds', '5', '--no-project', '--fresh', '--unit-budget', '1',
    '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], { env: process.env, encoding: 'utf8', timeout: 600000 });
  let rep = null; try { rep = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { /* none */ }
  const rows = (rep?.rows ?? []).filter((r) => ['f', 'g', 'h', 'solo'].includes(r.unit));
  const decided = rows.filter((r) => r.coverage !== 'skipped:budget').map((r) => `${r.file}:${r.unit}`).sort().join(' ');
  return [{ check: 'the one-unit file is decided under a one-unit budget', ok: decided === 'b.ts:solo',
    detail: rep ? `decided: ${decided || 'none'} (want b.ts:solo)` : `no report: pr.mjs exit ${p.status} ${(p.stderr ?? '').trim().split('\n').slice(-2).join(' | ').slice(0, 300)}` }];
}

const checks = () => [...orderChecks(), ...runChecks()];
const show = (rs) => { for (const x of rs) console.log(`${x.ok ? 'ok  ' : 'FAIL'} ${x.check}: ${x.detail}`); };
let failed = false;
try {
  if (process.argv.includes('--break')) {
    process.env.LEAN_BREAK = 'whole-files-first'; const rs = checks(); show(rs); failed = rs.some((x) => !x.ok);
  } else {
    const rs = checks(); show(rs);
    if (rs.some((x) => !x.ok)) failed = true;
    else {
      process.env.LEAN_BREAK = 'whole-files-first'; const off = checks(); delete process.env.LEAN_BREAK;
      const red = off.filter((x) => x.check !== 'order ties keep the ledger order').every((x) => !x.ok);
      console.log(`${red ? 'ok  ' : 'FAIL'} break whole-files-first turns the checks red: ${off.map((x) => `${x.check} ${x.ok ? 'green' : 'red'}`).join('; ')}`);
      if (!red) failed = true;
    }
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
process.exit(failed ? 1 : 0);
