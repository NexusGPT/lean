#!/usr/bin/env node
// tests/guard-targets.mjs (m-merge-lean, design/guard-targets.md, the lead's ruling of 23 Nov): a new unit's own guards
// are the targets of the draw tier the changed path uses (spec.mjs guardTargets, gen.mjs changedTurn), and a parameter it
// tests with `instanceof` is handed an instance (instances.mjs giveInstances: the runtime table, its own constructor,
// else an object of its prototype, said as a fake). Each pair of tests/fixtures/guard-targets runs through pr.mjs; its
// expect.json `pr.rows` names the row's verdict and words, `made` what new:draws must hold (madeFromGuard and the
// written test's made cases), `bothPaths` that the written test asserts a refused and an accepted case.
//   node tests/guard-targets.mjs           each check green
//   node tests/guard-targets.mjs --break   LEAN_BREAK=guard-targets,guard-instances: nothing made (red)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = path.join(here, 'fixtures', 'guard-targets');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-targets-'));
const env = { LEAN_W1F_KEEP: '1', LEAN_NET: 'deny', ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'guard-targets', 'guard-instances'].filter(Boolean).join(',') } : {}) };
let bad = 0, n = 0;
const check = (ok, line) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${line}`); };
for (const name of fs.readdirSync(root).sort()) {
  const dir = path.join(root, name), exp = JSON.parse(fs.readFileSync(path.join(dir, 'expect.json'), 'utf8'));
  const own = path.join(tmp, name); fs.mkdirSync(own, { recursive: true });
  for (const c of await prPair(dir, { tmp: own, env })) check(c.ok, `${name}: ${c.check}${c.ok ? '' : ' | ' + String(c.detail ?? '').slice(0, 300)}`);
  const reports = fs.readdirSync(own).flatMap((d) => (fs.existsSync(path.join(own, d, 'report.json')) ? [path.join(own, d, 'report.json')] : []));
  const rows = reports.length ? JSON.parse(fs.readFileSync(reports[0], 'utf8')).rows ?? [] : [];
  for (const want of exp.made ?? []) {
    const row = rows.find((x) => x.file === want.file && x.unit === want.unit), recs = row?.records ?? [];
    const d = recs.find((x) => x.kind === 'new:draws'), m = d?.madeFromGuard, w = d?.written;
    const ok = !!m && m.made >= (want.made ?? 1) && m.returned >= (want.returned ?? 0) && (want.twins === undefined || (m.twins ?? 0) >= want.twins) && (!want.lines || want.lines.every((l) => (m.lines ?? []).includes(l)))
      && (!want.instances || JSON.stringify(m.instances ?? []) === JSON.stringify(want.instances)) && (want.writtenMade === undefined || (w?.reachedBy?.madeFromGuard ?? 0) >= want.writtenMade)
      && (!want.claim || String(d.claim).includes(want.claim));
    check(ok, `${name}: ${want.file} ${want.unit} madeFromGuard | ${d ? JSON.stringify({ madeFromGuard: m, written: w?.reachedBy }) : 'no new:draws'}`);
    if (want.distinctCases) { const t = recs.find((x) => x.kind === 'new:proposed-test')?.text ?? ''; const titles = [...t.matchAll(/\bit\((".*?"), /g)].map((m) => m[1]); check(titles.length > 0 && new Set(titles).size === titles.length, `${name}: ${want.unit} the written test holds no case twice (${titles.length} case(s))`); }
    if (want.bothPaths) { const t = recs.find((x) => x.kind === 'new:proposed-test')?.text ?? ''; check(/toThrow\(/.test(t) && /\)\)\.toEqual\(|\.resolves\.toEqual\(/.test(t), `${name}: ${want.unit} the written test asserts a refused and an accepted case`); }
  }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`guard-targets: ${n - bad} of ${n} checks pass${BREAK ? ' (switch off)' : ''}`);
process.exit(bad ? 1 : 0);
