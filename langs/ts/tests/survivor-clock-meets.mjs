#!/usr/bin/env node
// (design/survivor-clock-meets.md) a handed-out function sets a header from `Math.ceil(Math.max(0, t.until.getTime() -
// Date.now()) / 1000)`; the same text with `Math.trunc` is the other version. The survivor search's moves include the clock
// meet the start's own run recorded (getTime's answer at the clock's reading one ms ahead and behind), so the conversion's
// survivor is told apart and the two versions' written tests differ at the header's value.
// Fixtures tests/fixtures/survivor-clock-meets/wait.ts and wait-trunc.ts `Gate.wait`. `node tests/survivor-clock-meets.mjs`
// passes; `--break` runs with LEAN_BREAK=survivor-clock-meets and must fail.
import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const run = (file, extra) => {
  const env = { ...process.env, LEAN_MEASURE_SEARCH: '1', LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'survivor-clock-meets', file), '--unit', 'Gate.wait', '--n', '30', '--no-project', '--json'], { cwd: path.join(here, '..'), env, encoding: 'utf8', timeout: 280000, maxBuffer: 1 << 28 });
  let c = null; try { c = JSON.parse(r.stdout); } catch { c = null; }
  let p = null; const walk = (x) => { if (p) return; if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test') p = x; else Object.values(x).forEach(walk); } }; walk(c);
  return p;
};
const headers = (p) => [...String(p?.text ?? '').matchAll(/"Wait", "([^"]*)"/g)].map((m) => m[1]);
const checks = (ceil, trunc, label) => {
  let failed = 0; const ok = (cond, what) => { if (!cond) { failed++; console.log(`FAIL ${label}: ${what}`); } };
  const told = ceil?.mutants?.searched?.sites ?? [];
  const byClock = told.find((s) => s.kind === 'numeric-conversion' && /^world drive#\d+\.arg\d+\.\S+\)#\d+ = \d+$/.test(String(s.move ?? '')));
  ok(!!byClock, `(1) the survivor search told the conversion's survivor apart by a move at a drive's call answer (${JSON.stringify(told.map((s) => [s.kind, s.move]))})`);
  const hc = headers(ceil), ht = headers(trunc);
  ok(hc.length > 0 && ht.length > 0 && JSON.stringify(hc) !== JSON.stringify(ht), `(2) the two versions' texts differ at the header's value (ceil ${JSON.stringify(hc)}, trunc ${JSON.stringify(ht)})`);
  const ck = (p) => p?.check && p.check.selected > 0 && p.check.passed === p.check.selected;
  ok(ck(ceil) && ck(trunc), `(3) each written test passes its own check (ceil ${JSON.stringify(ceil?.check ?? null)}, trunc ${JSON.stringify(trunc?.check ?? null)})`);
  return failed;
};
let failed = 0;
const sw = BREAK ? 'survivor-clock-meets' : null;
const f = checks(run('wait.ts', sw), run('wait-trunc.ts', sw), BREAK ? 'LEAN_BREAK=survivor-clock-meets' : 'on');
if (BREAK) { console.log(`survivor-clock-meets: ${f} check(s) failed`); if (!f) { console.log('survivor-clock-meets --break: the switch left the checks green'); process.exit(1); } console.log('survivor-clock-meets --break: the switch fails the checks (expected)'); process.exit(1); }
failed += f;
if (failed) { console.log(`survivor-clock-meets: ${failed} check(s) failed`); process.exit(1); }
console.log('survivor-clock-meets: 3 checks pass');
