// Lane hs-member-search (design/hs-member-search.md): the turns of the writer's search (search.mjs searchInputs `turns`).
// Two starts: the first in the search's order (the more target branches its draw hit) is a path whose changes never
// complete a new target (forty of them, more than the stall bound), the second completes the target on its first change.
// 1. with turns: the first start yields after its share (maxInputs over the starts) and the second completes the target;
//    the summary counts the yield.
// 2. without (turns false, the pair path's searches): the first start spends the whole stall bound, the target unreached.
// 3. one start alone takes no turns: the summary has none.
// --break: LEAN_BREAK=hs-member-search-turns on the writer's call (reachSearch passes turns: false): part 1 fails.
const BREAK = process.argv.includes('--break');
const { searchInputs, TURN_MIN } = await import('../exec/search.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`hs-member-search: FAIL ${m}`); process.exit(1); } checks++; };
const T = ['C:1T', 'C:2T', 'C:s9'];
const start = [{ input: 0, hits: new Set(['C:1T', 'C:2T']) }, { input: 1, hits: new Set(['C:1T']) }];
const changes = async (recipe) => (recipe.changes.length ? [] : Array.from({ length: 40 }, (_, k) => ({ at: [0, 'k'], op: 'set', value: k, tier: 1 })));
const run = async (recipe) => ({ status: 'equal', hits: recipe.from === 1 ? new Set(['C:1T', 'C:s9']) : new Set(['C:1T', 'C:2T']) });
const search = (turns, s = start) => searchInputs({ seed: 1, targets: T, start: s, run, changes, maxInputs: 30, maxMs: 60000, turns });
{
  const r = await search(!BREAK);
  ok(r.reached === T.length && !r.unreached.length, `with turns the second start completes the target (reached ${r.reached} of ${T.length}, stop ${r.stop})`);
  ok(r.turns?.yields >= 1 && r.turns.inputs === Math.max(TURN_MIN, 15) && r.tried <= 15 + 1, `the first start yields after its share of the inputs (${JSON.stringify(r.turns)}, tried ${r.tried})`);
}
{
  const r = await search(false);
  ok(r.unreached.includes('C:s9') && r.stop === 'input bound' && r.tried === 30 && !r.turns, `without turns the first start spends the stall bound (tried ${r.tried}, stop ${r.stop})`);
}
{
  const r = await search(true, [start[0]]);
  ok(!r.turns && r.tried === 30, `one start takes no turns (${JSON.stringify(r.turns)}, tried ${r.tried})`);
}
console.log(`hs-member-search: ${checks} checks pass${BREAK ? ' (--break: expected to fail)' : ''}`);
