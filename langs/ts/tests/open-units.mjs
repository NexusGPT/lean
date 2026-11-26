import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const {pairRepo} = await import(pathToFileURL(path.join(here,'tests/pr-pair.mjs')));
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'measured-units-'));
try {
  const fixture=path.join(tmp,'pair');
  fs.mkdirSync(fixture);
  for(const [side,k] of [['parent',1],['candidate',2]]) {
    fs.writeFileSync(path.join(fixture,'items,one.'+side+'.ts'), 'export function left(x:number){ return x+'+k+'; }\nexport function right(x:number){ return x-'+k+'; }\n');
  }
  const repo=path.join(tmp,'repo');
  const {base,head}=pairRepo(fixture,repo);
  const name=fs.readdirSync(repo).find(f=>f.endsWith('.ts'));
  const selectedUnit = [[name,'right']];
  for(const [selected,disabled] of [[selectedUnit,false],[[],false],[selectedUnit,true]]) {
    const list=path.join(tmp,'units.json'), report=path.join(tmp,'report.json');
    fs.writeFileSync(list,JSON.stringify(selected));
    const r=spawnSync(process.execPath,[path.join(here,'pr.mjs'),'--repo',repo,'--base',base,'--head',head,'--open-units',list,'--no-project','--fresh','--runs-dir',path.join(tmp,'runs'),'--json',report,'--out',path.join(tmp,'out.md')],{encoding:'utf8',env:disabled ? {...process.env,LEAN_BREAK:'open-units'} : process.env});
    assert.equal(r.status,0,r.stderr);
    const output=JSON.parse(fs.readFileSync(report));
    const inventory=JSON.parse(fs.readFileSync(path.join(output.runDir,'tasks.json'))).tasks;
    const wanted=disabled ? ['left','right'] : selected.map(x=>x[1]);
    assert.deepEqual(inventory.map(x=>x.unit).sort(),wanted);
    const rows=output.rows;
    assert.deepEqual(rows.map(x=>x.unit).sort(),disabled ? ['left','right'] : selected.map(x=>x[1]));
    if(selected.length)assert.equal(rows[0].verdict,'WITNESS');
  }
  console.log('open-units: one exact unit ran, an empty selection ran neither, break ran both');
} finally {fs.rmSync(tmp,{recursive:true,force:true});}
