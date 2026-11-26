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
  const series=assess([read],Array(20).fill(read).concat(request));
  check(series?.trace?.load?.[0]?.resource==='sample' && series?.trace?.call?.[0]?.path===read.path &&
    series.trace.call.length<21 && series.omitted.call===21-series.trace.call.length &&
    series.firstRefused?.phase==='call' && series.firstRefused.kind==='network' &&
    series.firstRefused.path===request.path && series.firstRefused.resource==='https://invalid.test',
    'one draw keeps both phases and names its first denied request past the trace prefix');
  const hidden=assessRequests?.({load:[],call:[],opaque:true,opaqueModule:'fixture-edge'});
  check(hidden?.firstRefused?.path==='fixture-edge' && hidden.firstRefused.kind==='unobserved-dependency',
    'an opaque module without a recorded operation is identified at load');
  const pageRead={op:'get',path:'global:document.title'};
  check(!assess([],[pageRead])?.allowed && assessRequests?.({load:[],call:[pageRead],page:true})?.allowed,
    'a page read requires the emitted test runner to provide a page');
  check(assess([],[{op:'call',path:'module:node:net.connect'}])?.reason==='service',
    'an observed service connection stays open');
  check(assessRequests?.({load:[],call:[{op:'call',path:'module:local-adapter.convert'}],real:['local-adapter']})?.allowed,
    'a dependency loaded through the real instrumented graph can compute');
  check(assessRequests?.({load:[],call:[],answers:[request]})?.reason==='network',
    'an answered request omitted from the call trace still refuses a network');
  check(assessRequests?.({load:[],call:[],graph:['names document (entry:1)']})?.reason==='unobserved-surface',
    'a global read without an observed operation cannot assume a page');
  check(assessRequests?.({load:[],call:[read],answers:[read],project:dir})?.kinds.call['checkout-read']===1,
    'the trace and its matching answer count one request');
  const file=path.join(dir,'entry.mjs');
  fs.writeFileSync(path.join(dir,'package.json'), JSON.stringify({private:true,type:'module',scripts:{test:'node --test'}}));
  fs.writeFileSync(path.join(dir,'tsconfig.json'),JSON.stringify({compilerOptions:{target:'ES2022',module:'ESNext',allowJs:true,checkJs:true,strict:true}}));
  function collect(source, off=false, all=false) {
    fs.writeFileSync(file,source);
    const env={...process.env};
    if(off) env.LEAN_BREAK=[env.LEAN_BREAK,'load-observed'].filter(Boolean).join(',');
    const run=spawnSync(process.execPath,[path.join(root,'check.mjs'),'--candidate',file,'--unit','probe','--n','30','--seed','1','--project',path.join(dir,'tsconfig.json'),'--json'],{env,encoding:'utf8'});
    const rows=JSON.parse(run.stdout).certificate.newUnit.records;
    if(all) return rows;
    return rows.find(r=>r.kind==='new:proposed-test') ?? rows.find(r=>r.phase==='test');
  }
  const source='import {readFileSync,writeFileSync} from "node:fs";\n/** @param {number} n */\nexport function probe(n){\n if(n===0){writeFileSync("./scratch","x");}\n return n+readFileSync("./sample","utf8").length;\n}\n';
  const rec=collect(source), off=collect(source,true);
  check(rec?.observed?.closedArea?.eligible>0 && rec.observed.members.asserted===0 && !rec.observed.packages,
    'the named function receives admitted inputs with observed checkout reads');
  check(Array.isArray(rec?.observed?.inputIndices) && rec.observed.inputIndices.length===rec.observed.inputs && rec.observed.closedArea.eligible<rec.observed.closedArea.drawn &&
    !rec.text.includes('() => [0],') && off?.kind==='new:coverage', 'unsafe draws are omitted and the old refusal returns with the switch off');
  check(rec?.observed?.closedArea?.samples?.some(s=>s.trace?.call?.length && Array.isArray(s.trace?.load)) &&
    Number.isInteger(rec?.observed?.closedArea?.firstRefusal?.input) && rec.observed.closedArea.firstRefusal.path,
    'the emitted row pairs the request with its input and retains the first refusal');
  const throwing=source.replace('return n+readFileSync("./sample","utf8").length;',
    'readFileSync("./sample","utf8"); throw new Error("model draw stopped");');
  const modeled=collect(throwing);
  check(modeled?.kind==='new:proposed-test' && modeled.observed?.closedArea?.eligible>0 &&
    modeled.text.includes('no observation') && !collect(throwing,true)?.observed,
    'model throws on every draw still permit an independent runner observation on admitted safe calls');
  const changing='const stamp=process.pid;\n/** @param {number} n */\nexport function probe(n){\n return stamp+n;\n}\n';
  const legacy=collect(changing,false,true), prior=collect(changing,true);
  const current=legacy.find(r=>r.kind==='new:proposed-test');
  const note=legacy.find(r=>r.kind==='new:load-observation');
  check(!!current?.observed && JSON.stringify(current)===JSON.stringify(prior),
    'the previous observed proposal stays byte-equal');
  check(note?.unit==='probe' && note.closedArea?.decisions?.['unstable-source']>0,
    'the process-specific request is recorded beside the legacy proposal');
  const unsafe=collect(source.replace('return n+readFileSync','return process.pid+n+readFileSync'));
  check(unsafe?.kind==='new:coverage' && !unsafe.closedArea?.eligible,
    'a new observation cannot use a process-specific result');
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
console.log('closed-observation: '+failed+' failed');process.exitCode=failed?1:0;
