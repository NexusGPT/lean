import assert from 'node:assert/strict';
import {ts, topLevelFunctions, MODULE_UNIT, TYPES_UNIT} from '../common.mjs';

const {unitRouteIndex,recordUnitRoutes}=await import('../exec/unit-route-record.mjs').catch(()=>({}));
let failures=0, total=0;
const text=[
  'function target(n:number){return n+1}',
  'function middle(n:number){return target(n)}',
  'export function visible(n:number){return middle(n)}',
  'function other(n:number){return n}',
  'export function shadow(other:(n:number)=>number){return other(0)}',
  'function renamed(){} export {renamed as named};',
  'function erased(){} export type {erased};',
  'export class Box { read(){return 1} private hidden(){return 2} }',
  'export function outer(){ return [1].map(n=>visible(n)) }',
  'declare function listen(cb:()=>void):void; listen(()=>visible(1));',
  'export const bag={read(){return 2}};',
].join('\n');
const sf=ts.createSourceFile('unit.ts',text,ts.ScriptTarget.Latest,true);
const units=topLevelFunctions(sf);
const index=unitRouteIndex?.(sf,units)??new Map();
const component=ts.createSourceFile('compiled.js','export default {setup(){return 2}}',ts.ScriptTarget.Latest,true);
const setup=unitRouteIndex?.(component,topLevelFunctions(component),{setupMember:'setup'});
function check(label,f){total++;try{f();console.log('ok '+label)}catch(e){failures++;console.log('FAIL '+label+': '+e.message);}}
const expect=(u,want)=>{const got=index.get(u);assert.ok(got,'missing '+u);for(const [key,v] of Object.entries(want))assert.deepEqual(got[key],v);};
check('a top-level value export',()=>expect('visible',{shape:'top-level-export',binding:'visible'}));
check('a value export alias',()=>expect('renamed',{shape:'top-level-export',binding:'named'}));
check('a type-only export supplies no public value',()=>expect('erased',{access:'unestablished'}));
check('the exact local called through an exported caller',()=>expect('target',{shape:'exported-caller',caller:'visible'}));
check('a shadowed parameter is not the local callee',()=>expect('other',{access:'unestablished'}));
check('a public member of an exported class',()=>expect('Box.read',{shape:'public-class-member',binding:'Box',member:'read'}));
check('a private class member supplies no direct public route',()=>expect('Box.hidden',{access:'unestablished'}));
check('an exported object member',()=>expect('bag.read',{shape:'exported-object-member',member:'read'}));
check('nested declaration',()=>assert.ok([...index.values()].some(r=>r.shape==='nested-unit')));
check('a callback argument',()=>assert.ok([...index.values()].some(r=>r.shape==='callback')));
check('module evaluation',()=>expect(MODULE_UNIT,{shape:'module-level'}));
check('the type reading has no runtime call',()=>expect(TYPES_UNIT,{shape:'type-only'}));
check('setup is identified by the component compiler form',()=>assert.equal(setup?.get('default.setup')?.shape,'component-setup'));
check('a value handed to a module export by name or object alias',()=>{
  for(const [tail,binding] of [['exports.run=f','run'],['module.exports={go:f}','go'],['module.exports=f','default']]){
    const file=ts.createSourceFile('entry.cjs','function f(){};'+tail,ts.ScriptTarget.Latest,true);
    assert.equal(unitRouteIndex(file,topLevelFunctions(file)).get('f').binding,binding);
  }
});
check('a compiled entry and the synthetic renderer require the component runner',()=>{
  const file=ts.createSourceFile('built.js','export default function Root(){};export function __lean_rendered(){}',ts.ScriptTarget.Latest,true);
  const routes=unitRouteIndex(file,topLevelFunctions(file),{rendered:{component:'Root'}});
  assert.equal(routes.get('Root').access,'component');assert.equal(routes.get('__lean_rendered').shape,'component-render');
});
check('a parent-only row and a compared row keep their existing evidence',()=>{
  const file={id:'one',file:'entry.ts',units:{old:[{name:'removed'}],new:[{name:'visible'}]}};
  const ledger={files:[file],sources:new Map([['one',{old:'export function removed(){}',new:text}]])};
  const paired={file:file.file,unit:'visible',verdict:'WITNESS',records:[{kind:'earlier'}]};
  const removed={file:file.file,unit:'removed',decision:'removed',verdict:'ASK'};
  recordUnitRoutes([paired,removed],ledger,'(deferred)');
  assert.deepEqual(paired.records,[{kind:'earlier'},{kind:'unit:route',side:'candidate',shape:'top-level-export',access:'public',binding:'visible'}]);
  assert.equal(removed.records[0].side,'parent');assert.equal(removed.records[0].binding,'removed');
  assert.equal(removed.verdict,'ASK');assert.equal(paired.verdict,'WITNESS');
});
console.log('unit-route-record: '+total+' checks, '+failures+' failed');process.exitCode=failures?1:0;
