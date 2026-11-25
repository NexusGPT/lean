import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Environment } from '../exec/fake.mjs';
import { runPair, sandbox, SIDE_LIMIT } from '../exec/run.mjs';
import { judgeWitness } from '../exec/replay-judge.mjs';

const root = fileURLToPath(new URL('./fixtures/nonrepeat/', import.meta.url));
const initial = process.env.LEAN_BREAK;
let count = 0;
async function compare(unit, w, once, expected) {
  const read = async disabled => {
    process.env.LEAN_BREAK = [initial, disabled ? 'replay-nonrepeat-detail' : ''].filter(Boolean).join(',');
    return judgeWitness({ unit, w, once });
  };
  let off, on;
  try { off = await read(true); on = await read(false); }
  finally {
    if (initial === undefined) delete process.env.LEAN_BREAK;
    else process.env.LEAN_BREAK = initial;
  }
  assert.equal(off.nonrepeat, undefined);
  const { nonrepeat, ...judgment } = on;
  assert.deepEqual(judgment, off);
  assert.equal(on.result, expected);
  if (expected === 'does not repeat') {
    assert.ok(nonrepeat, 'missing side-by-side nonrepeat record');
    assert.equal(nonrepeat.version, 1);
    for (const pair of [nonrepeat.ordinary, nonrepeat.moved].filter(Boolean)) {
      for (const side of Object.values(pair)) for (const key of ['witness', 'replay']) assert.ok(JSON.stringify(side[key]).length <= SIDE_LIMIT);
    }
    console.log('ROW', JSON.stringify(on));
  } else assert.equal(nonrepeat, undefined);
  count++;
  return nonrepeat;
}

for (const [name, unit] of [['registry', '(module)'], ['receiver', 'Caller.read']]) {
  const opts = { parent: path.join(root, name, 'parent.ts'), candidate: path.join(root, name, 'candidate.ts'),
    unit, project: false, seed: 1, n: 8, ms: 1200 };
  const found = await runPair(opts), w = found.witnesses?.[0];
  assert.equal(found.verdict, 'WITNESS', found.reason);
  await compare(unit, w, (vary, field, rd) => runPair({ ...opts, replay: { input: w.input, vary, ...(field ? { field } : {}), ...rd } }), 'repeats');
}

const folder = path.join(root, 'prior');
function evaluate(side, filled) {
  const env = new Environment(1), box = sandbox(env, folder);
  if (filled) box.load(path.join(folder, 'fill.ts'));
  const before = env.trace.length;
  box.load(path.join(folder, side + '.ts'));
  return { trace: env.trace.slice(before) };
}
const hit = { input: 0, args: [], parent: evaluate('parent', true), candidate: evaluate('candidate', true) };
assert.notDeepEqual(hit.parent, hit.candidate);
const replay = (parent, candidate, atField) => ({ verdict: 'REPLAY', replay: { args: [], parent, candidate, atField } });
const equal = await compare('(module)', hit, async () => replay(evaluate('parent', false), evaluate('candidate', false)), 'does not repeat');
assert.equal(equal.failed, 'ordinary-equal');
assert.equal(equal.route.entry, 'module-load');
assert.equal(equal.route.priorUnits, 'not-requested');
assert.equal(equal.route.movedAttempted, false);
assert.equal(equal.moved, undefined);
for (const s of ['parent', 'candidate']) assert.match(equal.ordinary[s].firstDifference, /^\/trace/);

const val = n => ({ result: { 'a/b~c': n } });
const full = { input: 0, args: [], parent: val(1), candidate: val(2), through: [{ path: ['Caller.read', 'Store.get'] }] };
const mismatch = await compare('Caller.read', full, async vary => replay(val(vary ? 5 : 3),val(vary ? 6 : 4)), 'does not repeat');
assert.equal(mismatch.failed, 'full-result-mismatch');
assert.equal(mismatch.ordinary.parent.firstDifference, '/result/a~1b~0c');
assert.equal(mismatch.route.searchThrough, 'Caller.read -> Store.get');
assert.equal(mismatch.route.searchThroughCount, 1);
const moved = await compare('read', full, async vary => vary ? replay(val(4), val(4)) : replay(val(1), val(2)), 'does not repeat');
assert.equal(moved.failed, 'moved-unstable');
assert.equal(moved.ordinary.parent.firstDifference, null);
assert.equal(moved.moved.parent.firstDifference, '/result/a~1b~0c');

const where = (parent, candidate) => ({ field: 'outcome', at: '', parent, candidate });
const compact = { input: 0, args: [], where: where('a'.repeat(1200), 'b'.repeat(1200)) };
const changed = await compare('read', compact, async vary => {
  const p = vary ? 'e' : 'c', c = vary ? 'f' : 'd';
  return replay({outcome:p, unrelated:'unrecorded-private-field'}, {outcome:c, unrelated:'unrecorded-private-field'}, where(p,c));
}, 'does not repeat');
assert.equal(changed.failed, 'field-mismatch');
assert.equal(changed.comparison, 'field');
assert.equal(changed.field, 'outcome');
assert.ok(!JSON.stringify(changed).includes('unrecorded-private-field'));
// A mismatch that retains a stable sibling difference still repeats.
await compare('read', compact, async vary => {
  const p = vary ? 'e' : 'c', c = vary ? 'f' : 'd';
  return replay({outcome:p, stable:1}, {outcome:c, stable:2}, where(p,c));
}, 'repeats');
await compare('read', full, async () => ({verdict:'ASK',reason:'fixture unavailable'}), 'cannot be replayed');
console.log('replay-nonrepeat-detail:', count, 'unchanged judgments and bounded diagnostics pass');
