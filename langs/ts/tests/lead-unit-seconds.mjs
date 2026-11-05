#!/usr/bin/env node
// The unit-seconds check (the lead, 2026-11-04): the lane B worker takes the unit's seconds, so every share inside it (the
// draws past a witness, the search's quarter, the world search) follows --unit-seconds. Before, runPair dropped the field
// before forking and the worker read the default: a run with --unit-seconds 20 searched as long as one with 120.
// The check reads the worker's own record of its share: the world search's bound, bound.world.bound.ms, the quarter of the
// unit's seconds (exec/run.mjs worldMs), which the worker computes from the seconds it received: no timing, no input count.
//   node tests/lead-unit-seconds.mjs           green (exit 0): world.bound.ms follows --unit-seconds (20 -> 5000, 120 -> 30000)
//   node tests/lead-unit-seconds.mjs --break   LEAN_BREAK=worker-unit-seconds: both runs record the default's share, red as it must be (exit 0; exit 1 when still green)
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const brk = process.argv.includes('--break');
const dir = path.join(here, 'pairs', 'absent_number');
const env = { ...process.env };
if (brk) env.LEAN_BREAK = 'worker-unit-seconds'; else delete env.LEAN_BREAK;
const run = (seconds) => {
  const r = spawnSync('node', [path.join(root, 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'readMechanic', '--n', '10', '--no-project', '--unit-seconds', String(seconds)],
    { cwd: root, encoding: 'utf8', env, maxBuffer: 1 << 26 });
  let j = null; try { j = JSON.parse(r.stdout); } catch { /* no JSON */ }
  const bound = j?.certificate?.lanes?.B?.bound ?? null, world = bound?.world?.bound ?? null;
  return { ms: typeof world?.ms === 'number' ? world.ms : null, keys: bound ? Object.keys(bound).join(',') : null, verdict: j?.verdict ?? `no JSON (exit ${r.status})`, raw: (r.stdout + r.stderr).slice(0, 300) };
};
const wide = run(120), narrow = run(20);
const want = (s) => s * 1000 / 4; // the world search's quarter of the unit's seconds (exec/run.mjs worldMs)
const ok = wide.ms === want(120) && narrow.ms === want(20);
console.log(`| worker-unit-seconds | the worker's world-search bound (bound.world.bound.ms, a quarter of the unit's seconds) follows --unit-seconds (120 -> ${want(120)}, 20 -> ${want(20)}; readMechanic, n 10) | ${brk ? 'LEAN_BREAK=worker-unit-seconds: ' : ''}${ok ? 'PASS' : 'FAIL'} | wide ms ${wide.ms} (${wide.verdict}), narrow ms ${narrow.ms} (${narrow.verdict}) |`);
if (!ok && !brk) console.error(`bound keys: ${wide.keys} / ${narrow.keys}\n${wide.raw}\n${narrow.raw}`);
console.log(`lead-unit-seconds: 1 check, ${brk ? (ok ? 1 : 0) : (ok ? 0 : 1)} failed`);
process.exit(brk ? (ok ? 1 : 0) : (ok ? 0 : 1));
