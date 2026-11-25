import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
import * as writer from '../exec/new-test.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'written-score-'));
const dir = fileURLToPath(new URL('./fixtures/written-score/', import.meta.url));
const checks = await prPair(dir, { tmp, env: { LEAN_W1F_KEEP: '1' } });
const report = JSON.parse(fs.readFileSync(path.join(tmp, 'pr_written-score', 'report.json')));
const row = report.rows.find(r => r.unit === 'limit');
const mutants = row?.records?.find(r => r.kind === 'new:proposed-test')?.mutants;
const actual = mutants?.sites?.filter(s => typeof s.confirmed === 'boolean') ?? [];
checks.push({ check: 'written text ran and caught the counted changes', ok: actual.length > 0 &&
  mutants?.written?.ran === actual.length && mutants.written.caught === actual.filter(s => s.confirmed).length,
  detail: JSON.stringify({ confirmed: mutants?.confirmed, written: mutants?.written }) });

const md = fs.readFileSync(path.join(tmp, 'pr_written-score', 'report.md'), 'utf8');
checks.push({ check:'the emitted report names both written-test counts', ok:/written test ran against 4 planted changes and caught 4/.test(md) });
const { reportMarkdown } = await import('../pr.mjs');
for (const [name, expired, expected] of [['time expired', true, 'not evaluated: time'], ['one survived', false, 'caught none']]) {
  let calls = 0;
  const score = await writer.confirmWrittenChanges?.([{ virtual: 'changed.ts' }], () => expired, async () => {
    calls++;
    return { s: { selected: 1, passed: 1 } };
  });
  if (expired && score?.written && mutants) {
    const records = row.records.map(r => r.kind === 'new:proposed-test' ? { ...r, mutants:{ ...r.mutants, written:score.written } } : r);
    const text = reportMarkdown([{ ...row, records }], 'parent', 'candidate');
    checks.push({ check:'the time stop is readable in the report', ok:text.includes('not evaluated: time') });
  }
  checks.push({ check: name, ok: calls === Number(!expired) && score?.written?.ran === calls &&
    score.written.caught === 0 && score.written.words === expected, detail: JSON.stringify(score?.written ?? null) });
}
for (const c of checks) console.log(c.ok ? 'ok' : 'FAIL', c.check, c.detail ?? '');
console.log('written-score:', checks.filter(c => c.ok).length, 'of', checks.length, 'checks pass');
if (!process.env.LEAN_W1F_KEEP) fs.rmSync(tmp, { recursive: true, force: true });
process.exitCode = Number(checks.some(c => !c.ok));
