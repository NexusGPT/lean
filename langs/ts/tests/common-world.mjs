// (the lead, design/common-world.md) ONE WORLD FOR THE TWO SIDES OF AN INPUT. The first side that makes a fake request
// draws its effective choice; the other side takes it. Three pairs (tests/fixtures/common-world, unit `read`):
//   shifted_same     the candidate drops a read made before the returned read. The returned values are EQUAL; the one
//                    difference is the dropped read, on the trace. Before: two different returned values (a difference
//                    made by the world), a record holding a conflict, ASK.
//   shifted_differs  the same dropped read, and the returned text really differs. WITNESS, on one common answer.
//                    Before: the real difference was withdrawn with the false one (ASK).
//   extra_later      the candidate makes one more request after the common one: nothing changes (WITNESS both ways).
//   node tests/common-world.mjs            green
//   node tests/common-world.mjs --break    LEAN_BREAK=common-world: each side draws its own (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {runPair} from '../exec/run.mjs';
import {check} from '../check.mjs';
import {WorldChoices, mergeChoices, commonWorld} from '../exec/world-choices.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'common-world'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/common-world/', import.meta.url));
const pair = async (name) => {
  const o = {unit: 'read', parent: path.join(here, name, 'parent.ts'), candidate: path.join(here, name, 'candidate.ts'), n: 5, seed: 1, project: false};
  const s = await runPair(o), f = await check(o);
  return {witnesses: s.witnesses ?? [], verdict: f.verdict, reason: String(f.reason ?? '')};
};
const said = (r) => `check ${r.verdict}; ${r.witnesses.length} witness(es); first ${JSON.stringify(r.witnesses[0]?.where ?? null).slice(0, 200)}; conflict ${r.witnesses.some((w) => w.worldChoices?.conflict)}`;
const outcomes = (r) => r.witnesses.filter((w) => w.where?.field === 'outcome');

const same = await pair('shifted_same');
ok(!same.witnesses.some((w) => w.worldChoices?.conflict), `shifted_same: no witness holds a conflict (${said(same)})`);
ok(outcomes(same).length === 0, `shifted_same: the two sides return the same value, so no witness is on the outcome (${said(same)})`);
ok(same.verdict === 'WITNESS' && same.witnesses[0]?.where?.field === 'trace' && same.witnesses[0].where.candidate === null, `shifted_same: the dropped read is the difference, on the trace (${said(same)})`);

const differs = await pair('shifted_differs');
ok(differs.verdict === 'WITNESS', `shifted_differs: the real difference stands (${said(differs)})`);
ok(!differs.witnesses.some((w) => w.worldChoices?.conflict), `shifted_differs: no witness holds a conflict (${said(differs)})`);
{ const w = outcomes(differs)[0], p = String(w?.where?.parent?.returned ?? ''), c = String(w?.where?.candidate?.returned ?? '');
  ok(p.startsWith('old:') && c.startsWith('new:') && p.slice(4) === c.slice(4) && p.length > 4, `shifted_differs: the two returned texts differ by the change alone, on one common answer (${p} / ${c})`); }

const later = await pair('extra_later');
ok(later.verdict === 'WITNESS' && !later.witnesses.some((w) => w.worldChoices?.conflict), `extra_later: a request only one side makes keeps its own draw (${said(later)})`);

// the ledger itself: the first asker draws, the other side takes it; a request of one side alone keeps its draw; a
// mounted choice comes first
{ const world = commonWorld();
  const p = new WorldChoices(null, world), c = new WorldChoices(null, world);
  const a = p.take('string', 'x', 7), b = c.take('string', 'x', 3), d = c.take('string', 'y', 5), e = p.take('string', 'x', 9), f = c.take('string', 'x', 4);
  if (BREAK) ok(world === null && b === 3, `with the rule off there is no ledger and each side draws its own (${b})`);
  else {
    ok(a === 7 && b === 7, `the second side takes the first side's choice for the same request (${a}, ${b})`);
    ok(d === 5, `a request only one side makes keeps its draw (${d})`);
    ok(e === 9 && f === 9, `the second occurrence of a request is its own request (${e}, ${f})`);
    ok(!mergeChoices(p, c).worldChoices?.conflict, 'the two records of a shared ledger never conflict');
    const m = new WorldChoices(new Map([[JSON.stringify(['string', 'x', 1]), 1]]), commonWorld());
    ok(m.take('string', 'x', 8) === 1, 'a mounted choice comes before the ledger');
  } }
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`common-world: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break common-world: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
