// (lane m-hard-survivors-unit-bound, design/unit-bound.md) the processor seconds per phase reach the row and the report,
// never the certificate (the lead's ruling of 23 Nov: a certificate states evidence; it holds nothing that differs
// between two runs of the same input).
//   cert:   check.mjs on one pair: its certificate has no cpuSeconds, its verdict file no cpuSeconds key
//   twice:  check.mjs twice on the same pair: the two certificates are byte-equal but for `timing` (the per-lane seconds
//           the certificate held before this lane, which tests/assurance/certificate.test.mjs allows)
//   row:    pr.mjs on a stand-in: the row's timing holds lane B's seconds per phase (timing.laneB) and its worker's CPU
//   report: the report's timing holds the run's phase seconds
// --break: LEAN_BREAK=phase-seconds: no timing on the row (exit 0 when none).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), L = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'phase-seconds' : null].filter(Boolean).join(',') };
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-phase-seconds-'));
const repo = path.join(dir, 'repo'); fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
const git = (...a) => spawnSync('git', ['-C', repo, '-c', 'user.name=lean', '-c', 'user.email=lean@localhost', ...a], { encoding: 'utf8' });
const fn = (k) => `export function total(n: number): number {\n  return n + ${k};\n}\n`;
git('init', '-q'); fs.writeFileSync(path.join(repo, 'package.json'), '{ "name": "lean-phase-seconds", "private": true, "type": "module" }\n');
fs.writeFileSync(path.join(repo, 'src/fn.ts'), fn(1)); git('add', '-A'); git('commit', '-q', '-m', 'base');
fs.writeFileSync(path.join(repo, 'src/fn.ts'), fn(2)); git('add', '-A'); git('commit', '-q', '-m', 'head');
const p = path.join(dir, 'p.ts'), c = path.join(dir, 'c.ts'); fs.writeFileSync(p, fn(1)); fs.writeFileSync(c, fn(2));
const check = (k) => { const out = path.join(dir, `check${k}.json`); spawnSync(process.execPath, [path.join(L, 'check.mjs'), '--parent', p, '--candidate', c, '--unit', 'total', '--n', '30', '--seed', '1', '--dafny-seconds', '30', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 600000 }); try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; } };
const a = check(1), b = check(2);
const rev = (r) => git('rev-parse', r).stdout.trim();
spawnSync(process.execPath, [path.join(L, 'pr.mjs'), '--repo', repo, '--base', rev('HEAD~1'), '--head', rev('HEAD'), '--json', path.join(dir, 'r.json'), '--out', path.join(dir, 'r.md'), '--runs-dir', path.join(dir, 'runs'), '--cache-dir', path.join(dir, 'cache'), '--fresh', '--n', '30', '--dafny-seconds', '30', '--no-project'], { env, encoding: 'utf8', timeout: 600000 });
let rep = null; try { rep = JSON.parse(fs.readFileSync(path.join(dir, 'r.json'), 'utf8')); } catch { }
fs.rmSync(dir, { recursive: true, force: true });
const row = rep?.rows?.find((r) => r.unit === 'total') ?? null;
const j = (x) => JSON.stringify(x ?? null).slice(0, 300);
if (BREAK) { const none = !!row && !row.timing; console.log(`phase-seconds --break: no timing on the row: ${none} ${j(row?.timing)}`); process.exit(none ? 0 : 1); }
const checks = [];
const ok = (name, c, d) => { checks.push(!!c); console.log(`${c ? 'ok  ' : 'FAIL'} ${name}${d ? `: ${d}` : ''}`); };
const noTiming = (cert) => { const { timing, ...rest } = cert ?? {}; return JSON.stringify(rest); };
ok('cert: the certificate holds no cpuSeconds, the verdict file no cpuSeconds key', !!a?.certificate && !('cpuSeconds' in a.certificate) && !('cpuSeconds' in a), j(Object.keys(a?.certificate ?? {})));
ok('twice: two runs of one pair give byte-equal certificates but for timing', !!a?.certificate && !!b?.certificate && noTiming(a.certificate) === noTiming(b.certificate), `${noTiming(a?.certificate).length} and ${noTiming(b?.certificate).length} characters`);
ok('row: the row\'s timing holds lane B\'s seconds per phase and its worker\'s CPU', !!row?.timing?.laneB && typeof row.timing.laneBWorker === 'number', j(row?.timing));
ok('report: the report\'s timing holds the run\'s phase seconds', !!rep?.timing?.phaseSeconds, j(rep?.timing));
console.log(`phase-seconds: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
