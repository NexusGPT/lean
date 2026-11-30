#!/usr/bin/env node
// (design/redraw-open-places.md) the re-draw's place check (exec/new-test.mjs literalPlaceRefused) on three restated
// literals, called directly with the place records the writer builds (restatedObjects, drivePlaces):
// 1. a literal at a spied callback's answer with no readable return type: admitted;
// 2. a literal at an argument of a drive that declares no parameters: admitted;
// 3. a literal at a spied callback's answer whose declared return type admits no object: refused, with or without the switch.
// `node tests/redraw-open-places.mjs` passes; `--break` runs with LEAN_BREAK=redraw-open-places: 1 and 2 must fail.
import { spawnSync } from 'node:child_process';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const child = process.argv.includes('--child');
if (child) {
  const { literalPlaceRefused } = await import('../exec/new-test.mjs');
  const drive = (params) => new Map([['#0', { params, defs: {} }]]);
  const out = {
    spiedOpen: literalPlaceRefused({ restatedObjects: new Map([['drive#0.arg1.header#fn()#1', 'object']]), drivePlaces: drive([{ spec: { kind: 'opaque' } }, { spec: { kind: 'opaque' } }]) }, null),
    driveUndeclared: literalPlaceRefused({ restatedObjects: new Map([['drive#0.call1.arg0', 'object']]), drivePlaces: new Map() }, null),
    spiedDeclared: literalPlaceRefused({ restatedObjects: new Map([['drive#0.arg1.header#fn()#1', 'object']]), drivePlaces: drive([{ spec: { kind: 'opaque' } }, { spec: { kind: 'service', members: { header: { kind: 'method', returns: { kind: 'string' } } } } }]) }, null),
  };
  console.log(JSON.stringify(out));
  process.exit(0);
}
const run = (extra) => {
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [fileURLToPath(import.meta.url), '--child'], { cwd: path.join(here, '..'), env, encoding: 'utf8', timeout: 120000 });
  try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { error: (r.stderr || r.stdout || '').slice(0, 300) }; }
};
const checks = (o, label, on) => {
  let failed = 0; const ok = (cond, what) => { if (!cond) { failed++; console.log(`FAIL ${label}: ${what}`); } };
  ok(on ? o.spiedOpen === null : true, `1: a spied callback's answer with no readable return type is admitted (${JSON.stringify(o.spiedOpen)})`);
  ok(on ? o.driveUndeclared === null : true, `2: an argument of a drive with no declared parameters is admitted (${JSON.stringify(o.driveUndeclared)})`);
  ok(typeof o.spiedDeclared === 'string' && o.spiedDeclared.startsWith('drive#0.arg1.header#fn()#1: '), `3: a spied callback's answer whose declared return admits no object is refused (${JSON.stringify(o.spiedDeclared)})`);
  return failed;
};
let failed = 0;
if (!BREAK) failed += checks(run(null), 'on', true);
else {
  const o = run('redraw-open-places');
  const red = (o.spiedOpen !== null ? 1 : 0) + (o.driveUndeclared !== null ? 1 : 0);
  const third = checks(o, 'LEAN_BREAK=redraw-open-places', false);
  console.log(`redraw-open-places: under the switch ${red} of 2 admitted cases refused (${JSON.stringify(o.spiedOpen)}; ${JSON.stringify(o.driveUndeclared)}); case 3 ${third ? 'not refused' : 'still refused'}`);
  if (red < 2 || third) failed++;
  if (failed) { console.log('redraw-open-places --break: the switch left a check green'); process.exit(1); }
  console.log('redraw-open-places --break: the switch fails the checks (expected)'); process.exit(1);
}
if (failed) { console.log(`redraw-open-places: ${failed} check(s) failed`); process.exit(1); }
console.log('redraw-open-places: 3 checks pass');
