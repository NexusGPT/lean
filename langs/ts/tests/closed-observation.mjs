import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const {assessRequests}=await import('../exec/closed-observation.mjs').catch(()=>({}));
let failed=0;
function check(ok,label){if(!ok)failed++;console.log((ok?'ok ':'FAIL ')+label);}
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'observed-area-'));
try {
  fs.writeFileSync(path.join(dir,'sample'),'101');
  const read={op:'call',path:'module:node:fs.readFileSync',args:[path.join(dir,'sample'),'utf8']};
  const time={op:'call',path:'Date.now',args:[]};
  const request={op:'call',path:'global:fetch',args:['https://invalid.test']};
  const assess=(load,call)=>assessRequests?.({load,call,project:dir,real:[]});
  check(assess([read],[])?.allowed,'a read of a checkout file at load');
  check(assess([],[read])?.allowed,'a read of a checkout file inside the call');
  check(assess([time],[read])?.reason==='unstable-source','a load clock stays visible');
  check(assess([read],[request])?.reason==='network','a call needs a network');
  check(assess([request],[])?.reason==='network','a load needs a network');
  check(!assess([],[{...read,args:[path.dirname(dir)]}])?.allowed,'an outside path is refused');
  check(!assess([],[{op:'call',path:'module:unopened.execute'}])?.allowed,'an opaque installed boundary cannot stand for a service');
  check(!assess([],Array(300).fill(read).concat(request))?.allowed,'a dropped tail cannot hide the first forbidden request');
  const file=path.join(dir,'entry.ts');
  fs.copyFileSync(new URL('./pairs/separating_examples/package.json',import.meta.url),path.join(dir,'package.json'));
  fs.writeFileSync(path.join(dir,'tsconfig.json'),JSON.stringify({compilerOptions:{target:'ES2022',module:'ESNext',strict:true}}));
  const source='import {readFileSync} from "node:fs";\nexport function probe(n:number):number {\n return n + Number(readFileSync('+JSON.stringify(path.join(dir,'sample'))+',"utf8"));\n}\n';
  fs.writeFileSync(file,source);
  const run=spawnSync(process.execPath,[path.join(root,'check.mjs'),'--candidate',file,'--unit','probe','--n','8','--project',path.join(dir,'tsconfig.json'),'--json'],{encoding:'utf8'});
  const row=JSON.parse(run.stdout);const rec=row.certificate.newUnit.records.find(r=>r.closedArea || r.observed?.closedArea);
  check(!!rec,'normal entry records the closed-area assessment when the writer cannot restate the file read');
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
console.log('closed-observation: '+failed+' failed');process.exitCode=failed?1:0;
