import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import * as api from '../exec/replay-judge.mjs';
assert.equal(typeof api.historySeconds,'function','history needs a separate capped allowance');
assert.equal(api.historySeconds(60,1),120);
assert.equal(api.historySeconds(60,18),240);
const {superviseReplayChild}=await import('../exec/replay-child.mjs');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'history-stop-'));
try {
  const fixture=path.join(dir,'child.cjs');
  fs.writeFileSync(fixture,`process.once('message', ({items:[it]}) => {
    process.send({start:0});
    if(it.mode==='direct') return process.exitCode=0,process.disconnect();
    process.send({history:0,line:it.saved},()=>{
      if(it.mode==='exit') process.exit(17);
      if(it.mode==='done') process.send({done:true});
      if(it.mode==='bound') setInterval(()=>{},100);
    });
  });`);
  const saved={result:'does not repeat',why:'ordinary sides ended at the same fault',
    nonrepeat:{version:1,failed:'ordinary-equal'},historyReplay:{version:2,status:'stopped',attempted:true,earlierDraws:3,fault:'fault: callback',direct:{parent:{},candidate:{}},reason:'history pending'}};
  for (const mode of ['exit','done','bound','direct']) {
    let answer,checkpoint=false, ticks=0;
    const startChild=()=>fork(fixture,[],{stdio:['ignore','ignore','ignore','ipc']});
    await superviseReplayChild({rest:[{k:0,mode,saved}],startChild,itemSeconds:1,callSeconds:10,
      expired:()=>false,cpuOf:()=>checkpoint && mode==='bound' ? ticks++ * 10 : 0,
      onHistory:()=>{checkpoint=true;},answer:(_k,line)=>{answer=line;}});
    assert.equal(answer.result,mode==='direct'?'cannot be replayed':'does not repeat',JSON.stringify(answer));
    if(mode!=='direct') {
      assert.equal(answer.historyReplay.status,'stopped');
      assert.equal(answer.historyReplay.attempted,true);
      assert.equal(answer.historyReplay.earlierDraws,3);
      assert.deepEqual(answer.nonrepeat,saved.nonrepeat);
      assert.match(answer.why,mode==='bound'?/bound of 4 s of CPU/:/no .*line|exited/);
    }
  }
} finally {fs.rmSync(dir,{recursive:true,force:true});}
console.log('replay-history-stop: missing item line, child exit and CPU stop retain the direct negative; a direct crash stays unavailable');
