// (lane h30-ask, design/quiet-pending.md) A PROMISE NOTHING SETTLES IS AN OUTCOME ON THE PAIR PATH.
// tests/fixtures/quiet-pending: `feedInto(src, sink, keepSource, stop)` (untyped) refuses what holds no symbol-keyed
// tag; with its stop raised it runs the stop action at once unless the sink is open; the candidates drop that call, so
// their promise never settles there. Before the rule every such input was a quiet stop (Unsettled) on a side, read as a
// skipped input: never compared, its reach never counted ("never took its false branch").
//   1. parent.js / candidate.js: WITNESS, one witness's candidate outcome is `pending` (the parent settled)
//   2. waits-parent.js / waits-candidate.js (the stop action itself waits forever): WITNESS, one witness on the trace
//      (the effect the parent's stop made before its own wait)
//   3. waits-parent.js / waits-same.js (an inert change; both never settle alike): not a WITNESS
//   4. steps-parent.js / steps-candidate.js (`relayInto`: two stop steps, the sink's waits forever): WITNESS on the
//      trace, a read (`get`) the parent's stop step makes and the candidate never does
//   under LEAN_BREAK=quiet-pending (the --break run) checks 1, 2 and 4 fail
//   node tests/quiet-pending.mjs            green
//   node tests/quiet-pending.mjs --break    LEAN_BREAK=quiet-pending (red: checks 1, 2 and 4)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, 'quiet-pending'].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url)), F = path.join(here, 'fixtures', 'quiet-pending');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const run = (parent, candidate, unit = 'feedInto') => {
  const r = spawnSync(process.execPath, ['--disallow-code-generation-from-strings', path.join(here, '..', 'check.mjs'), '--parent', path.join(F, parent), '--candidate', path.join(F, candidate), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
  let d = null; try { d = JSON.parse(r.stdout); } catch { d = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
  return {verdict: d.verdict, witnesses: d.certificate?.lanes?.B?.witnesses ?? [], reason: String(d.reason ?? d.certificate?.lanes?.B?.reason ?? '').slice(0, 200)};
};
const a = run('parent.js', 'candidate.js');
ok(a.verdict === 'WITNESS' && a.witnesses.some((w) => w.where?.candidate && Object.hasOwn(w.where.candidate, 'pending')), `1. a side that settles against a side that never does: ${a.verdict} ${a.reason}`);
const b = run('waits-parent.js', 'waits-candidate.js');
ok(b.verdict === 'WITNESS' && b.witnesses.some((w) => w.where?.field === 'trace'), `2. two sides that never settle, compared by what each did: ${b.verdict} ${b.reason}`);
const c = run('waits-parent.js', 'waits-same.js');
ok(c.verdict !== 'WITNESS', `3. two sides that never settle alike are no witness: ${c.verdict} ${c.reason}`);
const s = run('steps-parent.js', 'steps-candidate.js', 'relayInto');
ok(s.verdict === 'WITNESS' && s.witnesses.some((w) => w.where?.field === 'trace' && w.where?.parent?.op === 'get'), `4. a stop whose steps only read before the run goes quiet: ${s.verdict} ${s.reason}`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`quiet-pending: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break quiet-pending: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
