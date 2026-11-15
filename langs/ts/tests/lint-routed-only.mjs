#!/usr/bin/env node
// (lane m-speed, design/lint-routed-only.md) the lint of the units a caller names (pr.mjs changedUnits: the units edits
// route to) translates those units alone in its phase 4, and their findings are the ones the lint of every admitted unit
// gives them. `node tests/lint-routed-only.mjs` passes; `--break` (LEAN_BREAK=lint-routed-only) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'lint-routed-only'].filter(Boolean).join(',');
process.env.LEAN_CACHE = '0';
const { lintFile } = await import('../lint/lint.mjs');
const L = await import('../lower.mjs');
const { loadProgram, topLevelFunctions, findingUnit } = await import('../common.mjs');
let failed = 0, n = 0; const ok = (c, what) => { n++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-routed-only-'));
const file = path.join(dir, 'm.ts');
fs.writeFileSync(file, [
  'export function total(xs: number[]): number {',
  '  const doubled = xs.map((x) => x * 2);',
  '  const kept = doubled.filter((x) => x > 1);',
  '  let s = 0;',
  '  kept.forEach((x) => { s += x; });',
  '  return s;',
  '}',
  '',
].join('\n'));
const loaded = loadProgram(file, { project: false });
const units = [...topLevelFunctions(loaded.sf).values()].map((u) => u.name);
const phase4 = (fn) => { L.startLoweringProfile(); const f = fn(); const row = L.loweringProfile().find((r) => /phase 4 per-unit translation/.test(r.phase ?? r[0] ?? '')); return { f, calls: row ? (row.calls ?? row[1]) : 0 }; };
const all = phase4(() => lintFile(file, [[1, 7]], { loaded }));
const named = phase4(() => lintFile(file, [[1, 7]], { loaded, units: ['total'] }));
const own = (fs_) => JSON.stringify(fs_.filter((f) => findingUnit(loaded.sf, topLevelFunctions(loaded.sf), f)?.name === 'total'));
console.log(`units ${JSON.stringify(units)}; phase 4 calls: every admitted unit ${all.calls}, the named unit ${named.calls}`);
ok(units.length > 1 && all.calls > 1, `the span admits the unit and its callbacks (${units.length} units, ${all.calls} translations)`);
ok(named.calls === 1, `naming the unit translates it alone (${named.calls})`);
ok(own(named.f) === own(all.f), `the named unit's own findings are the ones the whole lint gives it (${own(named.f).slice(0, 200)} | ${own(all.f).slice(0, 200)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`lint-routed-only: ${failed} of ${n} check(s) failed`); process.exit(1); }
console.log(`lint-routed-only: ${n} checks pass`);
