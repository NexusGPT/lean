#!/usr/bin/env node
// tests/clock-cuts.mjs (design/clock-cuts.md): the inputs a clock cut are kept in the row (its key clockCuts), never in its
// words. Each pair of tests/fixtures/clock-cuts runs through pr.mjs (tests/pr-pair.mjs, its work folder kept), and for
// each `clockCuts` entry of its expect.json the row of that file and unit must hold clockCuts with at least
// `bothSidesAtLeast` inputs cut on both sides and a count for `bound` in byBound; the pair's own rows are checked as well.
//   node tests/clock-cuts.mjs           each check green
//   node tests/clock-cuts.mjs --break   LEAN_BREAK=clock-cuts: no row keeps the key (red)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = path.join(here, 'fixtures', 'clock-cuts');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clock-cuts-'));
const env = { LEAN_W1F_KEEP: '1', ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'clock-cuts'].filter(Boolean).join(',') } : {}) };
let bad = 0, n = 0;
for (const name of fs.readdirSync(root).sort()) {
  const dir = path.join(root, name), exp = JSON.parse(fs.readFileSync(path.join(dir, 'expect.json'), 'utf8'));
  const own = path.join(tmp, name); fs.mkdirSync(own, { recursive: true });
  const checks = await prPair(dir, { tmp: own, env });
  for (const c of checks) { n++; if (!c.ok) bad++; console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${name}: ${c.check}${c.ok ? '' : ' | ' + String(c.detail ?? '').slice(0, 300)}`); }
  const reports = fs.readdirSync(own).flatMap((d) => (fs.existsSync(path.join(own, d, 'report.json')) ? [path.join(own, d, 'report.json')] : []));
  const rows = reports.length ? JSON.parse(fs.readFileSync(reports[0], 'utf8')).rows ?? [] : [];
  for (const want of exp.clockCuts ?? []) {
    n++;
    const row = rows.find((x) => x.file === want.file && x.unit === want.unit), cc = row?.clockCuts;
    const ok = !!cc && cc.bothSides >= (want.bothSidesAtLeast ?? 0) && (!want.bound || (cc.byBound?.[want.bound] ?? 0) > 0) && typeof cc.ran === 'number';
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${want.file} ${want.unit} clockCuts both sides >= ${want.bothSidesAtLeast}${want.bound ? `, bound ${want.bound}` : ''} | ${row ? JSON.stringify(cc ?? null).slice(0, 300) : 'no row'}`);
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`clock-cuts: ${n - bad} of ${n} checks pass${BREAK ? ' (switch off)' : ''}`);
process.exit(bad ? 1 : 0);
