import assert from 'node:assert/strict';
import { witnessOf, judgeWitness } from '../exec/replay-judge.mjs';
import * as review from '../exec/replay-judge.mjs';
assert.equal(typeof review.judgeKept, 'function', 'exact replay must try the kept witnesses after the first failed draw');
const val = n => ({outcome:{returned:n}});
const pair = (p,c,w) => ({verdict:'REPLAY',replay:{unmatched:{parent:0,candidate:0},args:w.args,parent:val(p),candidate:val(c),
  differences: p === c ? [] : [{field:'outcome'}]}});
const w = (i,a,b) => ({worldChoices:{version:1,entries:[]},input:i,args:[i],parent:val(a),candidate:val(b),where:{field:'outcome',at:'',parent:{returned:a},candidate:{returned:b}}});
const main=w(1,2,3), alt=w(3,4,5);
const doc={unit:'read',bound:{seed:17,n:12},witness:main,witnesses:[main,alt]};
const id = witnessOf(doc);
const run = (read,record=doc) => review.judgeKept({unit:'read',...witnessOf(record),
  judge: evidence => judgeWitness({unit:'read',w:evidence,historyPlan:id.historyPlan,
    once:(vary)=>read(evidence,vary)})});
let calls=[];
const good=await run((v)=>{calls.push(v.input);return v.input===1?pair(3,3,v):pair(4,5,v)});
assert.equal(good.result,'repeats');
assert.deepEqual(calls,[1,3,3]);
assert.equal(good.retirement.count,1);
assert.equal(good.retirement.retired[0].witness,0);
assert.equal(good.retirement.retired[0].input,1);
assert.ok(good.retirement.retired[0].ordinary.parent.replay);
assert.equal(good.retirement.alternative.witness,1);
assert.equal(good.retirement.alternative.input,3);
assert.equal(good.retirement.eligible,false);
const all=await run(v=>pair(7,7,v));
assert.equal(all.result,'does not repeat');
assert.equal(all.retirement.eligible,true);
assert.equal(all.retirement.count,2);
assert.match(all.why,/2 drawn inputs gave differences that did not repeat/);
const bad=await run((v,vary)=>v.input===1?pair(3,3,v):vary?pair(3,3,v):pair(4,5,v));
assert.equal(bad.result,'does not repeat');
assert.equal(bad.nonrepeat.failed,'moved-unstable');
assert.equal(bad.retirement.count,1);
assert.equal(bad.retirement.eligible,false);
const killed=await run(v=>v.input===1?pair(3,3,v):{verdict:'ASK',reason:'time bound'});
assert.equal(killed.result,'does not repeat');
assert.equal(killed.retirement.unavailable.result,'cannot be replayed');
assert.match(killed.retirement.unavailable.why,/time bound/);
assert.equal(killed.retirement.eligible,false);
const mismatch=await run((v,vary)=>v.input===1?pair(3,3,v):vary?pair(5,6,v):pair(6,7,v));
assert.equal(mismatch.result,'does not repeat');
assert.equal(mismatch.retirement.eligible,false);
console.log('replay-retired: stable alternative, complete retirement, unstable, stopped and mismatched judgments pass');
if(process.argv.includes('--rows')) console.log('ROWS',JSON.stringify({good,all,killed,bad}));

const tape={version:1,entries:[['fault','reader',1,false]]};
const sameFault={outcome:{threw:{message:'fault: reader'}},trace:[{op:'fault',path:'reader'}]};
async function retirement(worldChoices,mode,counts={parent:0,candidate:0}) {
  const evidence={...main,worldChoices};
  const once=(vary,field,plan)=>{
    if(plan?.history && mode==='stopped') return {verdict:'ASK',reason:'prefix exhausted its budget'};
    const sides=mode==='equal' || plan?.history ? val(7) : sameFault;
    return {verdict:'REPLAY',replay:{args:evidence.args,parent:sides,candidate:sides,
      ...(plan?.history ? {historyDraws:evidence.input} : {}),...(plan?.worldChoices ? {unmatched:counts} : {})}};
  };
  return review.judgeKept({unit:'read',w:evidence,judge:w=>judgeWitness({unit:'read',w,once,
    allowHistory:mode!=='absent',historyPlan:mode==='absent'?null:{seed:17,n:12}})});
}
const checks=[];
for (const [name,map,mode,counts,proof] of [
  ['unrecorded numbered draw',undefined,'absent',undefined,null],
  ['stopped prefix',undefined,'stopped',undefined,null],
  ['omitted',{version:1,omitted:'byte bound'},'equal',undefined,null],
  ['mounted fresh request',tape,'equal',{parent:0,candidate:1},null],
  ['omitted with completed history',{version:1,omitted:'byte bound'},'history',undefined,null],
  ['fresh request with completed history',tape,'history',{parent:1,candidate:0},null],
  ['mounted and completed history',tape,'history',undefined,'history'],
  ['mounted only',tape,'equal',undefined,'mounted'],
  ['completed prefix',undefined,'history',undefined,'history']]) {
  const r=await retirement(map,mode,counts);
  checks.push([name,r.result,r.retirement?.eligible??false,r.retirement?.retired?.[0]?.proof??null]);
  assert.equal(r.result,'does not repeat',name);
  assert.equal(r.retirement?.eligible??false,!!proof,name);
  if(proof){assert.equal(r.retirement.retired[0].proof,proof);assert.deepEqual(r.retirement.retired[0].unmatched,{parent:0,candidate:0});}
}
console.log('retirement proofs '+JSON.stringify(checks));
const {WorldChoices,mountedChoices,unmatchedChoices}=await import('../exec/world-choices.mjs');
const parentWorld=new WorldChoices(mountedChoices(tape)), candidateWorld=new WorldChoices(mountedChoices(tape));
parentWorld.take('fault','reader',true);candidateWorld.take('fault','reader',true);
assert.deepEqual(unmatchedChoices(parentWorld,candidateWorld).unmatched,{parent:0,candidate:0});
candidateWorld.take('fault','reader',true);
assert.deepEqual(unmatchedChoices(parentWorld,candidateWorld).unmatched,{parent:0,candidate:1});
