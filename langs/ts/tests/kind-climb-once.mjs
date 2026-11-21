// Lane m-hard-ask-kind-climb-once: a kind change to a record or a list (changesOf `once`, the world now answers `rec` or
// `items` where a kind test asked for one) is climbed once per start and leaf, as its own design says (search.mjs
// KIND_CLIMBS): its run reads new places (the record's or the list's members), so REPEAT_CLIMBS, which counts the
// climbs that reach no new place, never bounds it, and the climbs of a start's kind changes in every order fill the
// stack on top of the other starts. The search (exec/search.mjs searchInputs) on a synthetic unit: draw 0 offers five
// kind changes, each kept (`climb`, `once`) though it reaches no target and runs no more statements, each run reading
// places no run read before; draw 1's one change reaches the target. With the rule each of draw 0's kind changes is
// climbed once and draw 1's change reaches the target; on 97c1a9fb3e (and under LEAN_BREAK=kind-climb-once) draw 0's
// climbs in every order spend the bound and the target is never reached.
// --break: the mechanism broken (the check fails).
const NAMES = ['kind-climb-once'];
const arg = process.argv.find((a) => a.startsWith('--break'));
const BREAK = arg ? (arg === '--break' ? NAMES : arg.slice('--break='.length).split(',')) : [];
if (BREAK.length) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...BREAK].filter(Boolean).join(',');
const { searchInputs } = await import('../exec/search.mjs');

let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };

{
  const T = 'C:9T', here = 'C:1T';
  const leaves = ['a', 'b', 'c', 'd', 'e'];
  const tries = []; let fresh = 0;
  const changes = async (recipe) => recipe.from === 0
    ? leaves.filter((l) => !recipe.changes.some((c) => c.at[1] === l)).map((l) => ({ at: ['world', l], op: 'world-kind', value: 'items', tier: -1, meet: true, climb: true, once: true }))
    : [{ at: [1, 'level'], op: 'set', value: 9, tier: 0, meet: true }];
  const run = async (recipe) => {
    tries.push(recipe.from);
    if (recipe.from === 0) { fresh++; return { status: 'equal', hits: new Set([here]), further: false, deeper: false, places: new Set([here, `P|unit.ts:${fresh}:1`]) }; }
    const level = recipe.changes.some((c) => c.at[1] === 'level' && c.value === 9);
    return { status: 'equal', hits: new Set(level ? [here, T] : [here]), further: false, deeper: false, places: new Set([here]) };
  };
  const start = [{ input: 0, hits: new Set([here]) }, { input: 1, hits: new Set([here]) }];
  const s = await searchInputs({ seed: 1, targets: [T], start, run, changes, maxInputs: 30, maxMs: 60000 });
  const climbs = tries.filter((x) => x === 0).length;
  ok(s.reached === 1, `searchInputs: draw 1's change reaches the target past draw 0's kind climbs (reached ${s.reached}, stop ${s.stop}, draw-0 tries ${climbs}, tries ${tries.length})`);
  ok(climbs <= 2 * leaves.length * leaves.length, `searchInputs: draw 0's five kind changes take at most 50 tries, each climbed once (draw-0 tries ${climbs})`);
}

for (const m of failed) console.log(`FAIL ${m}`);
console.log(`kind-climb-once: ${checks} checks, ${failed.length} failed${BREAK.length ? ` (--break ${BREAK.join(',')}: expected to fail)` : ''}`);
process.exit(failed.length ? 1 : 0);
