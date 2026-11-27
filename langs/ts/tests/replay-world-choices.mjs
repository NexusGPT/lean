import assert from 'node:assert/strict';
import path from 'node:path';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runPair,RECIPE_BYTES} from '../exec/run.mjs';
import {judgeWitness,judgeKept} from '../exec/replay-judge.mjs';
const dir=fileURLToPath(new URL('./fixtures/replay-draw-history/',import.meta.url));
const opts={parent:path.join(dir,'parent.ts'),candidate:path.join(dir,'candidate.ts'),unit:'inspect',n:9,seed:276,ms:1200,project:false};
const found=await runPair(opts),w=found.witnesses.find(w=>w.input===3);
assert.equal(w.worldChoices?.version,1,'a new witness must keep the effective fake decisions');
assert.ok(w.worldChoices.entries.some(([kind,site,occurrence,value])=>kind==='fault' && site.includes('arg0#fn') && occurrence===1 && value===false));
assert.ok(w.worldChoices.entries.some(([kind])=>kind==='typed'));
assert.ok(Buffer.byteLength(JSON.stringify(w.worldChoices))<=RECIPE_BYTES);
const calls=[];
const once=(vary,field,rd)=>{calls.push({vary,rd});return runPair({...opts,replay:{input:3,field,vary,...rd}});};
const result=await judgeWitness({unit:opts.unit,w,once});
assert.equal(result.result,'repeats',JSON.stringify(result));
assert.equal(result.historyReplay,undefined);
assert.ok(calls.every(x=>!x.rd.history && x.rd.worldChoices));
console.log('replay-world-choices: direct ordinary and moved draws repeat with the recorded fault and typed answer');
const {WorldChoices,mergeChoices,mountedChoices} = await import('../exec/world-choices.mjs');
const left=new WorldChoices(),right=new WorldChoices();
left.take('fault','read()#1',false);
right.take('fault','read()#1',true);
const conflict=mergeChoices(left,right).worldChoices;
const refused=await judgeWitness({unit:opts.unit,w:{...w,worldChoices:conflict},once:()=>assert.fail('a contradictory choice never reaches the unit')});
const folder=fileURLToPath(new URL('./fixtures/replay-world-choices/',import.meta.url));
const common={unit:'read',parent:path.join(folder,'parent.ts'),candidate:path.join(folder,'candidate.ts'),n:5,seed:1,project:false};
// (the lead, design/common-world.md) with one world for the two sides a fresh run makes no conflicting record: the
// record this part needs is made with that rule off; the guard it proves (a conflict is never published) is unchanged
const breakWas=process.env.LEAN_BREAK;
process.env.LEAN_BREAK=[breakWas,'common-world'].filter(Boolean).join(',');
const searched=await runPair(common);
assert.equal(searched.witnesses[0].worldChoices?.conflict,true,'the two sides must disagree on a common fake request');
const {check}=await import('../check.mjs');
const fresh=await check(common);
if (breakWas === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK=breakWas;
const sharedWorld=await runPair(common);
assert.ok((sharedWorld.witnesses ?? []).every(w=>!w.worldChoices?.conflict),'with one world for the two sides no witness holds a conflict');
const actual=await judgeKept({unit:'read',w:searched.witnesses[0],kept:searched.witnesses,
  judge:evidence=>judgeWitness({unit:'read',w:evidence,once:()=>assert.fail('conflicting worlds cannot replay')})});
if(process.argv.includes('--conflict-rows')) console.log('CONFLICT '+JSON.stringify({exact:actual,
  fresh:{verdict:fresh.verdict,reason:fresh.reason,worldChoices:fresh.worldChoices}}));
assert.equal(actual.result,'does not repeat');
assert.equal(actual.worldChoices?.conflict,true);
assert.equal(actual.retirement,undefined,'a world conflict cannot retire an input');
assert.equal(fresh.verdict,'ASK','a fresh legacy replay cannot publish a contradictory world as a witness');
assert.equal(fresh.worldChoices?.conflict,true);
const scratch=mkdtempSync(path.join(tmpdir(),'conflicting-replay-'));
try {
  const file=path.join(scratch,'rows.jsonl');
  const item={...common,witness:{unit:common.unit,bound:{seed:common.seed,n:common.n},witness:searched.witnesses[0]}};
  writeFileSync(file,JSON.stringify(item)+'\n');
  const entry=fileURLToPath(new URL('../exec/replay-batch.mjs',import.meta.url));
  const batch=spawnSync(process.execPath,[entry,'--list',file,'--item-seconds','0','--call-seconds','0'],{encoding:'utf8'});
  assert.equal(batch.status,0,batch.stderr);
  const [line,summary]=batch.stdout.trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(line.result,'does not repeat',JSON.stringify(line));
  assert.equal(line.worldChoices?.conflict,true);
  assert.equal(summary.processes,0,'the input already establishes its world conflict');
} finally { rmSync(scratch,{recursive:true,force:true}); }

assert.equal(refused.result,'does not repeat');
const recipe=await judgeWitness({unit:'read',w:{worldChoices:conflict,input:{source:'search'}},
  once:()=>assert.fail('a missing recipe does not override a known conflict')});
assert.equal(recipe.result,'does not repeat');
assert.equal(recipe.worldChoices?.conflict,true);
const tape=new WorldChoices();
tape.take('menu','service.answer','fake');
tape.take('menu','service.answer','null');
const mounted=new WorldChoices(mountedChoices(mergeChoices(tape,new WorldChoices()).worldChoices));
assert.equal(mounted.take('menu','service.answer','true'),'fake');
assert.equal(mounted.take('menu','another.answer','zero'),'zero','an extra request is still drawn');
assert.equal(mounted.take('menu','service.answer','empty'),'null');
const huge=new WorldChoices();
for(let i=0;i<2000;i++) huge.take('string','path'+i,i);
assert.match(mergeChoices(huge,new WorldChoices()).worldChoices.omitted,/byte bound/);
console.log('replay-world-choices: common world, extra call, site occurrences and bounded omission pass');
