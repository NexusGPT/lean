// (the lead, design/common-world.md) ONE WORLD FOR THE TWO SIDES OF AN INPUT. The first side that makes a fake request
// draws its effective choice; the other side takes it. Three pairs (tests/fixtures/common-world, unit `read`):
//   shifted_same     the candidate drops a read made before the returned read. The returned values are EQUAL; the one
//                    difference is the dropped read, on the trace. Before: two different returned values (a difference
//                    made by the world), a record holding a conflict, ASK.
//   shifted_differs  the same dropped read, and the returned text really differs. WITNESS, on one common answer.
//                    Before: the real difference was withdrawn with the false one (ASK).
//   extra_later      the candidate makes one more request after the common one: nothing changes (WITNESS both ways).
//   two_hunks, three_hunks   the dropped read, the changed returned text and (three_hunks) an inert edit between
//                    them. The candidate with one hunk reverted runs in the pair's world: the inert hunk's reversion
//                    changes nothing, the returned text's hunk changes the outcome alone, the read's hunk the trace.
//   node tests/common-world.mjs                  green
//   node tests/common-world.mjs --break          LEAN_BREAK=common-world: each side draws its own (red)
//   node tests/common-world.mjs --break-aside    LEAN_BREAK=common-world-aside: a side mounted aside draws its own (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {runPair} from '../exec/run.mjs';
import {check} from '../check.mjs';
import {WorldChoices, mergeChoices, commonWorld} from '../exec/world-choices.mjs';
const BREAK = process.argv.includes('--break'), ASIDE = process.argv.includes('--break-aside');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'common-world'].filter(Boolean).join(',');
if (ASIDE) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'common-world-aside'].filter(Boolean).join(',');
// the child of `reversions` below: one pair run with lean's own debug lines on, nothing else
{ const at = process.argv.indexOf('--reversions');
  if (at > 0) { const name = process.argv[at + 1], dir = fileURLToPath(new URL('./fixtures/common-world/', import.meta.url));
    await runPair({unit: 'read', parent: path.join(dir, name, 'parent.ts'), candidate: path.join(dir, name, 'candidate.ts'), n: 2, seed: 1, project: false});
    process.exit(0); } }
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
// the reversions of a pair's hunks, as lean says them (LEAN_HUNK_DEBUG, a child process): per hunk of input 0 with no
// recipe, the sites its reversion changes and the two returned values
const reversions = (name) => {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--reversions', name], {env: {...process.env, LEAN_HUNK_DEBUG: '1'}, encoding: 'utf8', timeout: 120000});
  const out = new Map();
  for (const line of String(r.stderr).split('\n')) {
    const m = /^hunk reversion: input \[0,null,null\] hunk (\d+) \((.*?)\): (\[.*?\])(?: needed)?; reverted outcome (.*) candidate (.*)$/.exec(line);
    if (m && !out.has(Number(m[1]))) out.set(Number(m[1]), {lines: m[2], sites: JSON.parse(m[3]), reverted: m[4], candidate: m[5]});
  }
  return out;
};
if (!BREAK) {
  const three = reversions('three_hunks'), inert = [...three.values()].find((h) => /"candidate":\[4,4\]/.test(h.lines)), text = [...three.values()].find((h) => /"candidate":\[8,8\]/.test(h.lines));
  ok(three.size === 3, `three_hunks: the three hunks were each reverted once (${three.size})`);
  ok(!!inert && inert.sites.length === 0 && inert.reverted === inert.candidate, `three_hunks: the inert hunk's reversion changes nothing (${JSON.stringify(inert)})`);
  ok(!!text && text.sites.length === 1 && /outcome/.test(text.sites[0]) && text.reverted.replace('old:', 'new:') === text.candidate, `three_hunks: the returned text's hunk changes the outcome alone, on the pair's answer (${JSON.stringify(text)})`);
  const two = reversions('two_hunks'), ret = [...two.values()].find((h) => /"candidate":\[5,5\]/.test(h.lines));
  ok(!!ret && ret.reverted.replace('old:', 'new:') === ret.candidate, `two_hunks: the reverted sibling returns the pair's answer under the old text (${JSON.stringify(ret)})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`common-world: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break common-world: expected to fail)' : ASIDE ? ' (--break-aside common-world-aside: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
