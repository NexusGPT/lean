// (lane m-hard-survivors-unit-bound, design/unit-bound.md) a row reused from the cache carries this run's lap, not the
// saved one: pr.mjs runs a stand-in twice on one cache folder; the second run's rows are reused, their timing says
// reused: true, and each row's wallSeconds is at most the second run's own wall seconds (the saved lap of the first run,
// which compiled and drew, is longer than the whole second run). --break: LEAN_BREAK=phase-seconds (no timing; exit 0).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-timing-reused-'));
const repo = path.join(dir, 'repo'); fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
const git = (...a) => spawnSync('git', ['-C', repo, '-c', 'user.name=lean', '-c', 'user.email=lean@localhost', ...a], { encoding: 'utf8' });
git('init', '-q');
fs.writeFileSync(path.join(repo, 'package.json'), '{ "name": "lean-timing-reused", "private": true, "type": "module" }\n');
const mod = (v) => `const T: number[] = [];\nfor (let i = 0; i < 200000; i++) T.push((i * 7919) % 104729);\nexport const size = T.length + ${v};\n`;
fs.writeFileSync(path.join(repo, 'src/mod.ts'), mod(0)); git('add', '-A'); git('commit', '-q', '-m', 'base');
fs.writeFileSync(path.join(repo, 'src/mod.ts'), mod(1)); git('add', '-A'); git('commit', '-q', '-m', 'head');
const rev = (r) => git('rev-parse', r).stdout.trim();
const brk = process.argv.includes('--break') ? 'phase-seconds' : null;
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk].filter(Boolean).join(',') };
const run = (k) => { const t0 = Date.now(); spawnSync(process.execPath, [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', rev('HEAD~1'), '--head', rev('HEAD'), '--json', path.join(dir, `r${k}.json`), '--out', path.join(dir, `r${k}.md`), '--runs-dir', path.join(dir, `runs${k}`), '--cache-dir', path.join(dir, 'cache'), '--n', '30', '--dafny-seconds', '30', '--no-project'], { env, encoding: 'utf8', timeout: 600000 }); const wall = (Date.now() - t0) / 1000; let rows = []; try { rows = JSON.parse(fs.readFileSync(path.join(dir, `r${k}.json`), 'utf8')).rows; } catch { } return { wall, rows }; };
const one = run(1), two = run(2);
const show = (r) => JSON.stringify({ unit: r.unit, coverage: r.coverage, timing: r.timing ? { order: r.timing.order, startedSeconds: r.timing.startedSeconds, wallSeconds: r.timing.wallSeconds, reused: r.timing.reused } : null });
fs.rmSync(dir, { recursive: true, force: true });
if (brk) { const none = two.rows.length > 0 && two.rows.every((r) => !r.timing); console.log(`timing-reused --break: no timing on the rows: ${none}`); process.exit(none ? 0 : 1); }
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const reused = two.rows.filter((r) => r.coverage === 'reused');
check('the second run reuses rows from the cache', reused.length > 0, `${reused.length} of ${two.rows.length}; first run ${one.rows.length} rows`);
check('each reused row\'s timing says reused: true', reused.length > 0 && reused.every((r) => r.timing?.reused === true), reused.map(show).join(' '));
check(`each reused row's lap is this run's: wallSeconds at most the run's own ${two.wall} s`, reused.length > 0 && reused.every((r) => typeof r.timing?.wallSeconds === 'number' && r.timing.wallSeconds <= two.wall), reused.map(show).join(' '));
check('a row of the first run (not reused) has no reused mark', one.rows.length > 0 && one.rows.every((r) => r.timing && r.timing.reused === undefined), one.rows.map(show).join(' '));
console.log(`timing-reused: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
