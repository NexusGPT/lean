import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runPair} from '../exec/run.mjs';
import {judgeWitness} from '../exec/replay-judge.mjs';
const dir=fileURLToPath(new URL('./fixtures/replay-draw-history/',import.meta.url));
const opts={parent:path.join(dir,'parent.ts'),candidate:path.join(dir,'candidate.ts'),unit:'inspect',n:9,seed:276,ms:1200,project:false};
const found=await runPair(opts), saved=found.witnesses?.find(w=>w.input===3);
// The earlier-draw path serves stored witnesses made before effective choices were kept.
const w=saved && {...saved};
if (w) delete w.worldChoices;
assert.ok(w,found.reason);
const once=(vary,field,rd)=>runPair({...opts,replay:{input:w.input,vary,...(field?{field}:{}),...rd}});
const zero=await runPair({...opts,replay:{input:0}}), direct=await once(false);
assert.equal(zero.replay.parent.outcome.threw.message,'fault: arg0#fn');
assert.deepEqual(direct.replay.parent,direct.replay.candidate);
assert.equal(direct.replay.parent.outcome.threw.message,'fault: arg0#fn');
const judgment=await judgeWitness({unit:'inspect',w,once,historyPlan:{seed:opts.seed,n:opts.n}});
assert.equal(judgment.result,'repeats','the original draws 0, 1, 2 must restore the search state for draw 3');
assert.equal(judgment.historyReplay.earlierDraws,3);
assert.equal(judgment.historyReplay.after.parent.returned,10);
assert.equal(judgment.historyReplay.after.candidate.returned,11);
console.log('replay-draw-history: early fault on draws 0 and 3 alone, stable difference after the original prefix');

const historyPlan = { seed: opts.seed, n: opts.n };
const noHistory = async (_vary, _field, route) => {
  assert.ok(!route?.history, 'a recipe cannot authorize a numbered prefix');
  return direct;
};
const recipe = { ...w, input: { from: 3, source: 'search' }, recipeData: { recipe: { from: 3, changes: [] } },
  history: [0, 1, 2], historyPlan };
const missing = await judgeWitness({ unit: opts.unit, w: recipe, historyPlan, once: noHistory });
assert.equal(missing.result, 'does not repeat');
assert.equal(missing.historyReplay.status, 'missing');
assert.equal(missing.historyReplay.earlierDraws, null);
assert.match(missing.why, /intervening inputs and fault state/);
const unknown = await judgeWitness({ unit: opts.unit, w, once: noHistory });
assert.equal(unknown.result, 'does not repeat');
assert.equal(unknown.historyReplay.status, 'missing');

const unstable = await judgeWitness({ unit: opts.unit, w, historyPlan, once: async (vary, field, route) => {
  if (!route?.history) return direct;
  assert.deepEqual(route, {history:true});
  const r = await once(vary, field, route);
  if (vary) r.replay.candidate = r.replay.parent;
  return r;
}});
assert.equal(unstable.result, 'does not repeat');
assert.equal(unstable.nonrepeat.failed, 'moved-unstable');
assert.deepEqual(unstable.historyReplay.moved.parent, unstable.historyReplay.moved.candidate);

const stopped = await judgeWitness({ unit: opts.unit, w, historyPlan, once: async (vary, field, route) =>
  route?.history ? runPair({ ...opts, inProcess: true, unitSeconds: 0.0001,
    replay: { input: w.input, vary, field, ...route } }) : direct });
assert.equal(stopped.result, 'does not repeat');
assert.equal(stopped.historyReplay.status, 'stopped');
assert.match(stopped.why, /bound of 0\.0001 seconds/);

const prev = process.env.LEAN_BREAK;
try {
  process.env.LEAN_BREAK = [prev, 'replay-draw-history'].filter(Boolean).join(',');
  const legacy = await judgeWitness({ unit: opts.unit, w, historyPlan, once: noHistory });
  assert.equal(legacy.result, 'does not repeat');
  assert.equal(legacy.nonrepeat.failed, 'ordinary-equal');
  assert.equal(legacy.historyReplay, undefined);
} finally {
  if (prev === undefined) delete process.env.LEAN_BREAK;
  else process.env.LEAN_BREAK = prev;
}
console.log('ROW', JSON.stringify(judgment));
console.log('replay-draw-history: numbered prefix, missing recipe and plan, moved instability, processor bound and break pass');

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'draw-history-'));
try {
  const doc = { witness: w, bound: found.bound };
  const item = { ...opts, witness: doc };
  const file = path.join(scratch, 'witness.json');
  const list = path.join(scratch, 'list.jsonl');
  fs.writeFileSync(file, JSON.stringify(doc));
  fs.writeFileSync(list, JSON.stringify(item) + '\n');
  for (const [entry, args] of [
    ['replay-witness', ['--witness', file, '--parent', opts.parent, '--candidate', opts.candidate, '--unit', opts.unit, '--no-project']],
    ['replay-batch', ['--list', list]],
  ]) {
    const exe = fileURLToPath(new URL('../exec/' + entry + '.mjs', import.meta.url));
    const child = spawnSync(process.execPath, [exe, ...args], {encoding:'utf8'});
    assert.equal(child.status, 0, child.stdout + child.stderr);
    const row = JSON.parse(child.stdout.trim().split('\n')[0]);
    assert.equal(row.result, 'repeats', JSON.stringify(row));
    assert.deepEqual(row.historyReplay, judgment.historyReplay);
  }
} finally { fs.rmSync(scratch, {recursive:true, force:true}); }
console.log('replay-draw-history: list and single entries give the same word and route');
