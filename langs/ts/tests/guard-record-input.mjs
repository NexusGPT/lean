import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {specOf} from '../exec/spec.mjs';

const subject = fileURLToPath(new URL('./fixtures/guard-record-input/subject.ts', import.meta.url));
const entry = fileURLToPath(new URL('../exec/run.mjs', import.meta.url));
const out = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'guard-record-input-'));
let failed = 0;
try {
  for (const unit of ['decode','pair','single','incompatible']) {
    const dest = join(out, unit+'.json');
    const run = spawnSync(process.execPath,[entry,'--candidate',subject,'--unit',unit,'--n','30','--out',dest],{encoding:'utf8'});
    assert.equal(run.status, 0, run.stderr);
    const row = JSON.parse(readFileSync(dest));
    const planned = specOf(subject,unit,{guardTargets:true,packageValues:'stand-in'}).changed?.some(t => t.recordFields) ?? false;
    const proposal = row.records.find(r => r.kind === 'new:proposed-test');
    const drawn = row.records.find(r => r.kind === 'new:draws');
    const returned = drawn?.madeFromGuard?.returned ?? 0;
    const ok = unit === 'incompatible' ? !planned && returned === 0 :
      planned && returned > 0 && proposal?.mutants?.confirmed > 0 && proposal?.check?.passed > 0;
    console.log(ok?'ok':'FAIL',unit,'record draw',planned,'guard returns',returned,'confirmed',proposal?.mutants?.confirmed ?? 0);
    if (!ok) failed++;
  }
  console.log('guard-record-input: 4 checks, '+failed+' failed');
  assert.equal(failed, 0);
} finally {
  if (!process.argv[2]) rmSync(out,{recursive:true,force:true});
}
