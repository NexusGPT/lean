#!/usr/bin/env node
// tests/same-argument-row.mjs (design/one-argument.md): lane B's count of the inputs drawn, compared and dropped is kept in
// the row (its key sameArgument), for a function unit and a module unit, as the clock cuts are (tests/clock-cuts.mjs).
// Two pairs through pr.mjs (tests/pr-pair.mjs, the work folder kept): the function unit `label` of
// tests/fixtures/drawn-apart/same-params and the module units of tests/pairs/module_unit; each named row holds
// sameArgument with drawn > 0 and drawn = compared + dropped. Counts only, no time read.
//   node tests/same-argument-row.mjs           each check green
//   node tests/same-argument-row.mjs --break   LEAN_BREAK=one-argument: no row keeps the key (red)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'same-argument-row-'));
const env = { LEAN_W1F_KEEP: '1', ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'one-argument'].filter(Boolean).join(',') } : {}) };
const WANT = [
  ['fixtures/drawn-apart/same-params', [['index.ts', 'label']]],
  ['pairs/module_unit', [['exports.ts', '(module)'], ['index.ts', '(module)'], ['same.ts', '(module)']]],
];
let bad = 0, n = 0;
for (const [rel, rowsWanted] of WANT) {
  const own = path.join(tmp, rel.replace(/\//g, '_')); fs.mkdirSync(own, { recursive: true });
  await prPair(path.join(here, rel), { tmp: own, env });
  const reports = fs.readdirSync(own).flatMap((d) => (fs.existsSync(path.join(own, d, 'report.json')) ? [path.join(own, d, 'report.json')] : []));
  const rows = reports.length ? JSON.parse(fs.readFileSync(reports[0], 'utf8')).rows ?? [] : [];
  for (const [file, unit] of rowsWanted) {
    n++;
    const row = rows.find((x) => x.file === file && x.unit === unit), k = row?.sameArgument;
    const ok = !!k && k.drawn > 0 && k.drawn === k.compared + k.dropped && typeof k.byCause === 'object' && typeof k.drawnApart === 'number';
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${rel}: ${file} ${unit} keeps sameArgument | ${row ? JSON.stringify(k ?? null) : 'no such row'}`);
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`same-argument-row${BREAK ? ' --break' : ''}: ${n - bad} of ${n} checks hold`);
process.exit(BREAK ? (bad === n ? 0 : 1) : (bad ? 1 : 0));
