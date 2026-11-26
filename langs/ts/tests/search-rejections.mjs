import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'example-search-'));
const manifest = new URL('./pairs/separating_examples/package.json', import.meta.url);
fs.copyFileSync(manifest, path.join(dir, 'package.json'));
fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({compilerOptions:{strict:true, target:'ES2022'}}));
const run = (source, disabled = false) => {
  const file = path.join(dir, 'unit.ts');
  fs.writeFileSync(file, source);
  const env = {...process.env};
  if (disabled) env.LEAN_BREAK = [env.LEAN_BREAK, 'search-rejections'].filter(Boolean).join(',');
  const p = spawnSync(process.execPath, [path.join(root, 'check.mjs'), '--candidate', file, '--unit', 'pick', '--n', '24', '--project', path.join(dir,'tsconfig.json'), '--json'], {env, encoding:'utf8'});
  const row = JSON.parse(p.stdout);
  return row.certificate.newUnit.records;
};
let failed = 0;
const check = (condition, message) => { if (!condition) failed++; console.log((condition ? 'ok ' : 'FAIL ') + message); };
try {
  const closed = 'export function pick(v:null): null {return v;}';
  const filter = 'export function pick(v:Record<string,unknown>|undefined) {return Array.isArray(v?.items) ? v.items.filter(x => !!x && typeof x === "object" && !Array.isArray(x)) : [];}';
  const positive = fs.readFileSync(new URL('./pairs/separating_examples/unit.ts', import.meta.url), 'utf8').replace('function items(', 'function pick(');
  for (const [name, source] of [['no move',closed],['no separating input',filter],['kept',positive]]) {
    const records=run(source), baseline=run(source,true);
    const row=records.find(r=>r.kind==='new:proposed-test'), control=baseline.find(r=>r.kind==='new:proposed-test');
    const exampleSearch=records.find(r=>r.kind==='new:example-search');
    check(!!exampleSearch && !baseline.some(r=>r.kind==='new:example-search'), name+' exposes the enabled sibling diagnostic only');
    check(JSON.stringify(row)===JSON.stringify(control), name+' preserves the entire proposal and score');
    const early=exampleSearch?.survivor, later=exampleSearch?.timing?.written;   // (the lead, 26 Nov) time-dependent counts sit under `timing`
    check(!!early && Object.values(early.outcomes).reduce((a,b)=>a+b,0) === row.mutants.searched.tried, name+' accounts for each survivor move once');
    check(!!later && Object.values(later.outcomes).every(x=>Number.isSafeInteger(x) && x>0), name+' has finite counts for written proposals');
    if (name==='no move') check(early?.skips?.['no-move']>0 && later?.outcomes?.['same-observation']>0, 'a singleton has no move and the written observations agree');
    if (name==='kept') check((later?.outcomes?.kept ?? 0)>0 && row.examples?.argument>0, 'only final retained examples count as kept');
  }
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
console.log('search-rejections: '+failed+' failed');
process.exitCode=failed?1:0;
