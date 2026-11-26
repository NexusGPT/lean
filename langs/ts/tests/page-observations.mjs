import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const subject = fileURLToPath(new URL('./fixtures/page-observations/subject.ts', import.meta.url));
const entry = fileURLToPath(new URL('../exec/run.mjs', import.meta.url));
const out = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'page-observations-'));
let failed = 0;
try {
  for (const unit of ['address','remember','outside','mixed']) {
    const dest = join(out, unit+'.json');
    const run = spawnSync(process.execPath,[entry,'--candidate',subject,'--unit',unit,'--n','12','--out',dest],{encoding:'utf8'});
    assert.equal(run.status, 0, run.stderr);
    const row = JSON.parse(readFileSync(dest));
    const test = row.records.find(r => r.kind === 'new:proposed-test');
    const confirmed = test?.mutants?.confirmed ?? 0;
    const absent = row.records.some(r => r.kind === 'new:draws' && r.firstThrow?.by === 'world-shape');
    const ok = unit === 'remember' ? confirmed > 0 && !!test?.pageObservation :
      !test?.pageObservation && (unit !== 'address' || absent);
    console.log(ok ? 'ok' : 'FAIL', unit, 'confirmed', confirmed, 'page observation', test?.pageObservation ?? null);
    if (!ok) failed++;
  }
  console.log('page-observations: 4 checks, '+failed+' failed');
  assert.equal(failed, 0);
} finally {
  if (!process.argv[2]) rmSync(out, {recursive:true, force:true});
}
