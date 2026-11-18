// Lane m-reach (design/m-reach-repeat.md): a climb that reaches no new place is a repetition; past REPEAT_CLIMBS in a row
// the input search stops climbing it and gives its tries to the other entries.
// The search (exec/search.mjs searchInputs) on a synthetic unit: draw 0's one change (a text one character longer) runs
// more statements every time (`deeper`) and reaches the same places (`places`), as a loop's next turn does; draw 1's
// one change (`level` set to 9) reaches the target. With the rule the target is reached after REPEAT_CLIMBS + 1 climbs of
// draw 0; under m-reach-repeat (and on 47bbd31611) draw 0 is climbed until the input bound and the target is never reached.
// --break: the mechanism broken (the check fails).
const NAMES = ['m-reach-repeat'];
const arg = process.argv.find((a) => a.startsWith('--break'));
const BREAK = arg ? (arg === '--break' ? NAMES : arg.slice('--break='.length).split(',')) : [];
if (BREAK.length) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...BREAK].filter(Boolean).join(',');
const { searchInputs } = await import('../exec/search.mjs');

let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };

{
  const T = 'C:9T', here = 'C:1T';
  const tries = [];
  const changes = async (recipe) => recipe.from === 0
    ? [{ at: [0], op: 'set', value: `${recipe.changes[0]?.value ?? ''}x`, tier: -1, meet: true }] // a text one occurrence longer
    : [{ at: [1, 'level'], op: 'set', value: 9, tier: -1, meet: true }];
  const run = async (recipe) => {
    tries.push(recipe.from);
    if (recipe.from === 0) return { status: 'equal', hits: new Set([here]), further: false, deeper: true, places: new Set([here, 'P|unit.ts:3:5']) };
    const level = recipe.changes.some((c) => c.at[1] === 'level' && c.value === 9);
    return { status: 'equal', hits: new Set(level ? [here, T] : [here]), further: false, deeper: false, places: new Set([here]) };
  };
  const start = [{ input: 0, hits: new Set([here]) }, { input: 1, hits: new Set([here]) }];
  const s = await searchInputs({ seed: 1, targets: [T], start, run, changes, maxInputs: 30, maxMs: 60000 });
  const climbs = tries.filter((x) => x === 0).length;
  ok(s.reached === 1 && climbs <= 4, `searchInputs: draw 0 climbed at most REPEAT_CLIMBS + 1 times, then draw 1's change reaches the target (reached ${s.reached}, stop ${s.stop}, draw-0 tries ${climbs}, tries ${tries.length})`);
}

for (const m of failed) console.log(`FAIL ${m}`);
console.log(`m-reach-repeat: ${checks} checks, ${failed.length} failed${BREAK.length ? ` (--break ${BREAK.join(',')}: expected to fail)` : ''}`);
process.exit(failed.length ? 1 : 0);
