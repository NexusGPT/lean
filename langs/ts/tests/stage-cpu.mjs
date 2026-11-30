#!/usr/bin/env node
// (design/stage-cpu.md) the measuring aid's stage clock: a pull request of two new units (tests/fixtures/stage-cpu/work.js)
// run by pr.mjs under LEAN_MEASURE_SEARCH=1. Each unit's row holds a `new:stage-cpu` record: its thread CPU by stage, the
// module loads it made (count, CPU), the re-observation as a stage of its own. The stages sum to the unit's own thread
// CPU (within 1 %; the child's process CPU past it is other threads'), and the run's stop holds their sum. Without the aid no row
// holds the record (a CPU reading in a record breaks two runs' byte-equality). `node tests/stage-cpu.mjs` passes;
// `--break` (LEAN_MEASURE_SEARCH unset: no record) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const tmp = fs.mkdtempSync(path.join(process.env.STAGE_CPU_TMP ?? os.tmpdir(), 'stage-cpu-'));
const dir = path.join(tmp, 'repo'); fs.mkdirSync(dir);
const git = (args) => { const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr}`); return r.stdout.trim(); };
git(['init', '-q']); git(['config', 'user.email', 'stage-cpu@lean']); git(['config', 'user.name', 'stage-cpu']);
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'stage-cpu', private: true, type: 'module', devDependencies: { vitest: '^2.0.0' } }));
fs.writeFileSync(path.join(dir, 'base.js'), 'export const VERSION = 1;\n'); git(['add', '.']); git(['commit', '-q', '-m', 'base']);
const base = git(['rev-parse', 'HEAD']);
fs.copyFileSync(path.join(here, 'fixtures', 'stage-cpu', 'work.js'), path.join(dir, 'work.js'));
git(['add', '.']); git(['commit', '-q', '-m', 'head']);
const head = git(['rev-parse', 'HEAD']);
const out = path.join(tmp, 'run'); fs.mkdirSync(out);
const env = { ...process.env };
if (BREAK) delete env.LEAN_MEASURE_SEARCH; else env.LEAN_MEASURE_SEARCH = '1';
const p = spawnSync(process.execPath, [path.join(lean, 'pr.mjs'), '--repo', dir, '--base', base, '--head', head, '--n', '30', '--dafny-seconds', '5', '--no-project', '--fresh', '--unit-jobs', '1',
  '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], { env, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 28 });
let rep = null; try { rep = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { rep = null; }
const units = ['tallyA', 'scale'];
const recs = units.map((u) => ((rep?.rows ?? []).find((r) => r.unit === u)?.records ?? []).find((x) => x.kind === 'new:stage-cpu') ?? null);
console.log(`exit ${p.status}; stop.stageCpu ${JSON.stringify(rep?.stop?.stageCpu ?? null).slice(0, 700)}`);
units.forEach((u, i) => console.log(`${u}: ${JSON.stringify(recs[i]).slice(0, 700)}`));
ok(recs.every(Boolean), `every new unit's row holds its stage-cpu record (${recs.filter(Boolean).length} of ${units.length})`);
ok(recs.every((r) => r && r.threadMs > 0 && Math.abs(r.sumMs - r.threadMs) <= Math.max(0.01 * r.threadMs, 20) && r.processMs >= r.threadMs), `each unit's stages sum to its own thread CPU within 1 %, the process CPU past it being other threads' (${JSON.stringify(recs.map((r) => (r ? { sumMs: r.sumMs, threadMs: r.threadMs, processMs: r.processMs } : null)))})`);
ok(recs.every((r) => r && r.loads?.count > 0) && recs.some((r) => r && (r.inclusive?.reobserve ?? 0) >= 0 && Object.hasOwn(r.inclusive ?? {}, 'search')), `the records count the module loads and name the stages (loads ${JSON.stringify(recs.map((r) => r?.loads ?? null))})`);
const all = (rep?.rows ?? []).flatMap((r) => (r.records ?? []).filter((x) => x.kind === 'new:stage-cpu'));
ok(all.length > 0 && rep?.stop?.stageCpu?.units === all.length && rep.stop.stageCpu.sumMs === all.reduce((a, r) => a + (r.sumMs ?? 0), 0), `the run's stop holds the sum over every unit's record (${JSON.stringify(rep?.stop?.stageCpu ? { units: rep.stop.stageCpu.units, sumMs: rep.stop.stageCpu.sumMs } : null)}; records ${all.length})`);
fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.log(`stage-cpu: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`stage-cpu: ${checks} checks pass`);
