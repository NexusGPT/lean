// (helper h31-arm, design/arm-steps.md "A meet alone") arm-steps refuses a step that left a target arm its entry ran
// only when the step is a meet. The search (exec/search.mjs searchInputs) on two synthetic units:
//   1. the entry runs the arm (outcome C:1T) and stops there; its one change makes a world answer a handle (an unblock:
//      `world ans := fake`), whose run goes further but no longer runs the arm (the arm's guard reads that answer); from
//      that base, a member of the handle set back (`world ans.slot = undefined`) runs the arm again and completes the
//      target C:5T. With the rule the unblock is a step and C:5T is reached; on 64d224a140 (and under
//      LEAN_BREAK=arm-steps-meets) it is refused and C:5T is never reached.
//   2. the same shape with a meet in its place (a leaf set to the value an outside gate compared it with, its run deeper
//      in that gate's branch): still no step, as arm-steps first said; C:5T is not reached through it.
// --break: the mechanism broken (check 1 fails).
const NAMES = ['arm-steps-meets'];
const arg = process.argv.find((a) => a.startsWith('--break'));
const BREAK = arg ? (arg === '--break' ? NAMES : arg.slice('--break='.length).split(',')) : [];
if (BREAK.length) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...BREAK].filter(Boolean).join(',');
const { searchInputs } = await import('../exec/search.mjs');

let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const ARM = 'C:1T', GOAL = 'C:5T';

const unit = (first) => {
  const tries = [];
  const changes = async (recipe) => recipe.changes.length === 0
    ? [first]
    : [{ at: ['world', 'ans', 'slot'], op: 'world', value: undefined, tier: 0, meet: true }];
  const run = async (recipe) => {
    tries.push(recipe.changes.map((c) => c.at.join('.')).join(' ; '));
    const left = recipe.changes.length === 1, back = recipe.changes.length === 2;
    if (left) return { status: 'equal', hits: new Set(['P:3T']), further: true, deeper: true, newRead: true, places: new Set(['p1', 'p2']) };
    if (back) return { status: 'equal', hits: new Set([ARM, GOAL]), further: true, deeper: true, places: new Set(['p1', 'p2', 'p3']) };
    return { status: 'equal', hits: new Set([ARM]), further: false, deeper: false, places: new Set(['p1']) };
  };
  return { tries, changes, run };
};

{
  const u = unit({ at: ['world', 'ans'], op: 'world-kind', value: 'fake', tier: -1, unblock: true });
  const s = await searchInputs({ seed: 1, targets: [ARM, GOAL], start: [{ input: 0, hits: new Set([ARM]) }], run: u.run, changes: u.changes, maxInputs: 30, maxMs: 60000 });
  ok(s.reached >= 2 && u.tries.some((t) => t.split(' ; ').length === 2), `an unblock that left the arm is a step: the member set back from its base completes the goal (reached ${s.reached}, stop ${s.stop}, tries ${JSON.stringify(u.tries)})`);
}
{
  const u = unit({ at: [1], op: 'set', value: 'other', tier: 0, meet: true });
  const s = await searchInputs({ seed: 1, targets: [ARM, GOAL], start: [{ input: 0, hits: new Set([ARM]) }], run: u.run, changes: u.changes, maxInputs: 30, maxMs: 60000 });
  ok(!u.tries.some((t) => t.split(' ; ').length === 2), `a meet that left the arm is still no step (reached ${s.reached}, stop ${s.stop}, tries ${JSON.stringify(u.tries)})`);
}

for (const m of failed) console.log(`FAIL ${m}`);
console.log(`arm-steps-meets: ${checks} checks, ${failed.length} failed${BREAK.length ? ` (--break ${BREAK.join(',')}: expected to fail)` : ''}`);
process.exit(failed.length ? 1 : 0);
