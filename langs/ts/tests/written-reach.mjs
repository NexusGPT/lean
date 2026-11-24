#!/usr/bin/env node
// tests/written-reach.mjs (m-merge-lean, design/written-reach.md, the lead's ruling of 23 Nov): a new unit's row counts
// what its written test reached. Each pair of tests/fixtures/written-reach runs through pr.mjs (tests/pr-pair.mjs, its
// work folder kept); its expect.json `pr.rows` names the row's verdict and words, and `written` what the draws record
// (new:draws) must hold: `reachedBy` at least these counts, `returned` the draws' own count, `stateMembers` these members.
//   node tests/written-reach.mjs           each check green
//   node tests/written-reach.mjs --break   LEAN_BREAK=written-reach: no record, the state-only row is NEW (red)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = path.join(here, 'fixtures', 'written-reach');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'written-reach-'));
const env = { LEAN_W1F_KEEP: '1', LEAN_NET: 'deny', ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'written-reach'].filter(Boolean).join(',') } : {}) };
let bad = 0, n = 0;
for (const name of fs.readdirSync(root).sort()) {
  const dir = path.join(root, name), exp = JSON.parse(fs.readFileSync(path.join(dir, 'expect.json'), 'utf8'));
  const own = path.join(tmp, name); fs.mkdirSync(own, { recursive: true });
  const checks = await prPair(dir, { tmp: own, env });
  for (const c of checks) { n++; if (!c.ok) bad++; console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${name}: ${c.check}${c.ok ? '' : ' | ' + String(c.detail ?? '').slice(0, 300)}`); }
  const reports = fs.readdirSync(own).flatMap((d) => (fs.existsSync(path.join(own, d, 'report.json')) ? [path.join(own, d, 'report.json')] : []));
  const rows = reports.length ? JSON.parse(fs.readFileSync(reports[0], 'utf8')).rows ?? [] : [];
  for (const want of exp.written ?? []) {
    n++;
    const row = rows.find((x) => x.file === want.file && x.unit === want.unit);
    const d = (row?.records ?? []).find((x) => x.kind === 'new:draws'), w = d?.written;
    const ok = !!w && Object.entries(want.reachedBy ?? {}).every(([k, v]) => (w.reachedBy?.[k] ?? 0) >= v) && (want.returned === undefined || d.returned === want.returned)
      && (!want.stateMembers || JSON.stringify(w.stateMembers ?? []) === JSON.stringify(want.stateMembers)) && (!want.claim || String(d.claim).includes(want.claim));
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${want.file} ${want.unit} new:draws written ${JSON.stringify(want.reachedBy)} | ${d ? JSON.stringify({ returned: d.returned, written: w }) : 'no new:draws'}`);
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`written-reach: ${n - bad} of ${n} checks pass${BREAK ? ' (switch off)' : ''}`);
process.exit(bad ? 1 : 0);
