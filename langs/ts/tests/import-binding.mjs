#!/usr/bin/env node
// tests/import-binding.mjs (m-merge-lean, design/import-binding.md, the lead's ruling of 23 Nov): a constant a guard reads
// that its file imports is followed through the import binding (a re-export too, two modules deep), for the draws
// (spec.mjs) and the search (search.mjs) alike; a pattern the sampler cannot read is named on the row, never guessed.
// Each pair of tests/fixtures/import-binding runs through pr.mjs; expect.json `pr.rows` names the verdict and words,
// `draws` what new:draws must hold (returned at least, claim words).
//   node tests/import-binding.mjs           each check green
//   node tests/import-binding.mjs --break   LEAN_BREAK=import-binding: the binding not followed (red)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = path.join(here, 'fixtures', 'import-binding');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'import-binding-'));
const env = { LEAN_W1F_KEEP: '1', LEAN_NET: 'deny', ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'import-binding'].filter(Boolean).join(',') } : {}) };
let bad = 0, n = 0;
const check = (ok, line) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${line}`); };
for (const name of fs.readdirSync(root).sort()) {
  const dir = path.join(root, name), exp = JSON.parse(fs.readFileSync(path.join(dir, 'expect.json'), 'utf8'));
  const own = path.join(tmp, name); fs.mkdirSync(own, { recursive: true });
  for (const c of await prPair(dir, { tmp: own, env })) check(c.ok, `${name}: ${c.check}${c.ok ? '' : ' | ' + String(c.detail ?? '').slice(0, 300)}`);
  const reports = fs.readdirSync(own).flatMap((d) => (fs.existsSync(path.join(own, d, 'report.json')) ? [path.join(own, d, 'report.json')] : []));
  const rows = reports.length ? JSON.parse(fs.readFileSync(reports[0], 'utf8')).rows ?? [] : [];
  for (const want of exp.draws ?? []) {
    const row = rows.find((x) => x.file === want.file && x.unit === want.unit), d = (row?.records ?? []).find((x) => x.kind === 'new:draws');
    check(!!d && d.returned >= (want.returned ?? 0) && (!want.claim || String(d.claim).includes(want.claim)), `${name}: ${want.file} ${want.unit} new:draws | ${d ? JSON.stringify({ returned: d.returned, claim: String(d.claim).slice(-160) }) : 'no new:draws'}`);
  }
}
// (the lead, 24 Nov, design/import-binding.md "Only the names a condition reads") a constant a condition reads joins the
// unit's values; one the unit only passes on does not; with import-binding-guards off both join, as the merge had it
{
  const { specOf } = await import('../exec/spec.mjs');
  const put = (dir) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'consts.ts'), "export const LIMIT = 424242;\nexport const LABEL = 'zq-label';\n"); const f = path.join(dir, 'u.ts'); fs.writeFileSync(f, "import { LIMIT, LABEL } from './consts';\nexport function tag(n: number): string {\n  if (n > LIMIT) {\n    return 'big';\n  }\n  return LABEL + n;\n}\n"); return f; };
  const vals = (s) => JSON.stringify({ literals: (s.literals ?? []).filter((x) => x === 424242), strings: (s.strings ?? []).filter((x) => x === 'zq-label') });
  const a = specOf(put(path.join(tmp, 'guards-on')), 'tag');
  check((a.literals ?? []).includes(424242) && !(a.strings ?? []).includes('zq-label'), `names: the constant a condition reads joins, the one only passed on does not | ${vals(a)}`);
  if (!BREAK) { const was = process.env.LEAN_BREAK; process.env.LEAN_BREAK = [was, 'import-binding-guards'].filter(Boolean).join(','); let b; try { b = specOf(put(path.join(tmp, 'guards-off')), 'tag'); } finally { if (was === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = was; }
    check((b.literals ?? []).includes(424242) && (b.strings ?? []).includes('zq-label'), `names: with import-binding-guards off every name joins, as the merge had it | ${vals(b)}`); }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`import-binding: ${n - bad} of ${n} checks pass${BREAK ? ' (switch off)' : ''}`);
process.exit(bad ? 1 : 0);
