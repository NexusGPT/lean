// Lane m-hard-ask-driven-iterator: an iterator lean steps is read by its steps; one not done when its steps end reads
// the bounded same and the result keeps the bound (`bound.iterators`: how many runs were not done, the steps read,
// where), and its reason says "same on the first N steps". Through exec/run.mjs (lane B, the pair's own call):
//  - env_programs countTo (its drawn n go up to 2^53 - 1): PASS-bounded, bound.iterators with notDone > 0
//  - iterator_bounded_same short (ends within the steps): PASS-bounded, no bound.iterators
//  - iterator_bounded_same differs (a step differs): WITNESS; held (never stepped by lean): ASK, the iterator mark
// --break: the mechanism broken (the checks fail).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'driven-iterator-'));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const run = (pair, unit) => {
  const d = path.join(here, 'pairs', pair), out = path.join(tmp, `${pair}.${unit}.json`);
  const env = { ...process.env, LEAN_SEARCH: '1', ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'driven-iterator-same'].filter(Boolean).join(',') } : {}) };
  spawnSync(process.execPath, [path.join(here, '../exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--no-project', '--out', out], { env, encoding: 'utf8' });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return {}; }
};
{
  const r = run('env_programs', 'countTo'), it = r.bound?.iterators;
  ok(r.verdict === 'PASS-bounded', `countTo: PASS-bounded (got ${r.verdict}: ${String(r.reason).slice(0, 120)})`);
  ok(!!it && it.notDone > 0 && it.steps > 0 && Array.isArray(it.where) && it.where.length > 0, `countTo: bound.iterators keeps the bound (got ${JSON.stringify(it)})`);
  ok(/same on the first \d+ steps/.test(String(r.reason)), `countTo: the reason names the steps read (got ${String(r.reason).slice(0, 160)})`);
}
{
  const r = run('iterator_bounded_same', 'short');
  ok(r.verdict === 'PASS-bounded' && !r.bound?.iterators, `short: PASS-bounded with no iterator bound (got ${r.verdict}, ${JSON.stringify(r.bound?.iterators)})`);
}
{
  const d = run('iterator_bounded_same', 'differs'), h = run('iterator_bounded_same', 'held');
  ok(d.verdict === 'WITNESS', `differs: WITNESS (got ${d.verdict})`);
  ok(h.verdict === 'ASK' && (h.unreadable ?? []).includes('an iterator (reading it would advance it)'), `held: ASK on the iterator mark (got ${h.verdict}, ${JSON.stringify(h.unreadable)})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`driven-iterator: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break driven-iterator-same: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
