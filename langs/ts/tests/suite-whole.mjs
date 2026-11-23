#!/usr/bin/env node
// (lane m-merge-lean, the lead's word of 22 Nov) The suite starts every test file of lean, or names it. A test file: a
// *.test.mjs anywhere under langs/ts, and every .mjs directly in tests/ or in a folder of tests/ that holds no pairs or
// fixtures (node_modules and vendor left out). STARTED: its file name stands as a whole string literal ('<name>' or
// '<path>/<name>' closed by a quote) in tests/run.mjs or in any .mjs a started file names so, followed through every
// level. tests/suite-table.json names the rest: `named` with a reason of the closed list `reasons`, and `expected`
// (started files the suite expects red, each with its finding and the commit since which it is red).
// Checks: 1. every test file is started or named; 2. no named file is started; 3. every reason is of the closed list;
// 4. every expected-red file is started and holds a finding line and a commit; 5. the table names only files that exist.
//   node tests/suite-whole.mjs [--root <langs/ts>] [--list]     --list: print the files in neither, one a line
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const argAt = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const root = path.resolve(argAt('--root') ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const DATA = ['pairs', 'fixtures', 'cases', 'translator-crash-fixtures', 'w1d-fixtures', 'opaque-calls-pairs', 'reach-words', 'target-reach'];
const all = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name === 'node_modules' || e.name === 'vendor' || e.name === '.git' || e.name.startsWith('.')) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.mjs')) all.push(path.relative(root, p).split(path.sep).join('/')); } };
walk(root);
const isTest = (f) => {
  if (f.startsWith('tests/')) {
    const rest = f.slice(6), parts = rest.split('/');
    if (parts.length === 1) return true;
    return parts.length === 2 && !DATA.includes(parts[0]);
  }
  return f.endsWith('.test.mjs');
};
const tests = all.filter(isTest).sort();
const src = new Map(all.map((f) => [f, fs.readFileSync(path.join(root, f), 'utf8')]));
const byBase = new Map(); for (const f of all) { const b = path.basename(f); if (!byBase.has(b)) byBase.set(b, []); byBase.get(b).push(f); }
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const started = new Set(['tests/run.mjs']); const queue = ['tests/run.mjs'];
while (queue.length) {
  const s = src.get(queue.shift()) ?? '';
  for (const [b, fl] of byBase) if (s.includes(b) && new RegExp(`['"\`/]${esc(b)}['"\`]`).test(s)) for (const f of fl) if (!started.has(f)) { started.add(f); queue.push(f); }
}
const tablePath = path.join(root, 'tests', 'suite-table.json');
const table = fs.existsSync(tablePath) ? JSON.parse(fs.readFileSync(tablePath, 'utf8')) : { reasons: {}, named: {}, expected: {} };
const reasons = table.reasons ?? {}, named = table.named ?? {}, expected = table.expected ?? {};
let bad = 0; const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
const neither = tests.filter((f) => !started.has(f) && !named[f]);
if (process.argv.includes('--list')) { for (const f of neither) console.log(f); process.exit(0); }
check(neither.length === 0, `1. every test file is started or named: ${tests.length} test files, ${tests.filter((f) => started.has(f)).length} started, ${Object.keys(named).length} named; in neither: ${neither.length}${neither.length ? ' (' + neither.slice(0, 8).join(', ') + (neither.length > 8 ? ', ...' : '') + ')' : ''}`);
const both = Object.keys(named).filter((f) => started.has(f));
check(both.length === 0, `2. no named file is started: ${both.length}${both.length ? ' (' + both.join(', ') + ')' : ''}`);
const badReason = Object.entries(named).filter(([, r]) => !Object.hasOwn(reasons, r));
check(badReason.length === 0 && Object.keys(reasons).length > 0, `3. every reason is of the closed list (${Object.keys(reasons).join(', ')}): ${badReason.length} not${badReason.length ? ' (' + badReason.map(([f, r]) => `${f}: ${r}`).join(', ') + ')' : ''}`);
const badRed = Object.entries(expected).filter(([f, e]) => !started.has(f) || !(typeof e?.finding === 'string' && e.finding.trim().length > 20) || !/^[0-9a-f]{10,40}$/.test(e?.since ?? ''));
check(badRed.length === 0, `4. every expected-red file is started and holds a finding line and a commit: ${Object.keys(expected).length} listed, ${badRed.length} not${badRed.length ? ' (' + badRed.map(([f]) => f).join(', ') + ')' : ''}`);
const gone = [...Object.keys(named), ...Object.keys(expected)].filter((f) => !src.has(f));
check(gone.length === 0, `5. the table names only files that exist: ${gone.length} not${gone.length ? ' (' + gone.join(', ') + ')' : ''}`);
console.log(`suite-whole: ${bad ? `${bad} check(s) failed` : 'every check passes'}`);
process.exit(bad ? 1 : 0);
