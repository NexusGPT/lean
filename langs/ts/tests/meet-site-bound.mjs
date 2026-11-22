#!/usr/bin/env node
// tests/meet-site-bound.mjs (m-hard-ask, design/new-unit-starts.md "per site"): what one call of a new unit's draw records
// is bounded per site, never by the passes of a loop. Stand-in new units run through exec/new-unit.mjs (one unit, the
// entry's own form), each with loops of LOW and HIGH passes; the run's bound.meetHolds (the values the meet sites held in
// one call, the most over the draws) is read. Counted, by counts only:
//   1. a keyed read in a loop (a site the draw records): the holds of one call are at most SITE_MEET_HOLDS per site, the
//      same for LOW and HIGH passes
//   2. compares in a loop (sites a new unit's draw does not record): no hold at all
// The draw's meet start itself (a keyed meet recorded and searched from) is the pair new_unit_meet_start's.
// `node tests/meet-site-bound.mjs` passes; `--break` (LEAN_BREAK=meet-site-bound: a hold on every pass) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break');
const { SITE_MEET_HOLDS } = await import('../exec/run.mjs');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'meet-site-bound' : null].filter(Boolean).join(',') };
if (!env.LEAN_BREAK) delete env.LEAN_BREAK;
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'meet-site-bound-'));
const LOW = 200, HIGH = 4000;
const src = (passes) => [
  `export function find(table: Record<string, number>, id: string): number {`,
  `  let s = 0;`,
  `  for (let i = 0; i < ${passes}; i++) { const v = table[id]; if (v !== undefined) s += v; }`,
  `  return s;`,
  `}`,
  `export function spin(n: number): number {`,
  `  let s = 0;`,
  `  for (let i = 0; i < ${passes}; i++) { if (i % 7 === 3) s += 1; else if (i % 11 === 5) s -= 1; }`,
  `  return s + (typeof n === 'number' ? 0 : 1);`,
  `}`,
].join('\n') + '\n';
const run = (passes, unit) => {
  const file = path.join(tmp, `u${passes}.ts`); if (!fs.existsSync(file)) fs.writeFileSync(file, src(passes));
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', path.join(ts, 'exec', 'new-unit.mjs'), JSON.stringify({ candidate: file, unit, n: 6, seed: 1, ms: 20000 })], { env, encoding: 'utf8', maxBuffer: 1 << 26 });
  let d = null; for (const line of (r.stdout ?? '').split('\n').reverse()) { try { d = JSON.parse(line); break; } catch { /* not the result */ } }
  return { verdict: d?.verdict ?? null, reason: d?.reason ?? null, holds: d?.bound?.meetHolds ?? null, meets: JSON.stringify(d ?? {}).includes('"meets"') };
};
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
{
  const a = run(LOW, 'find'), b = run(HIGH, 'find');
  check(!!a.holds && !!b.holds && a.holds.max <= SITE_MEET_HOLDS && b.holds.max <= SITE_MEET_HOLDS && a.holds.max === b.holds.max,
    `1. a keyed read in a loop: holds per call ${LOW} passes ${JSON.stringify(a.holds)}, ${HIGH} passes ${JSON.stringify(b.holds)} (at most ${SITE_MEET_HOLDS} per site); verdicts ${a.verdict}, ${b.verdict}`);
}
{
  const a = run(LOW, 'spin'), b = run(HIGH, 'spin');
  check((a.holds?.max ?? 0) === 0 && (b.holds?.max ?? 0) === 0, `2. compares in a loop: holds per call ${JSON.stringify(a.holds)}, ${JSON.stringify(b.holds)}; verdicts ${a.verdict}, ${b.verdict}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `meet-site-bound: ${bad} of ${n} check(s) failed` : `meet-site-bound: ${n} checks pass`);
process.exit(bad ? 1 : 0);
