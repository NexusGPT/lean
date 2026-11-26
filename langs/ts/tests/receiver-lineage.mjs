import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const file = fileURLToPath(new URL('./fixtures/receiver-lineage/subject.ts', import.meta.url));
const entry = fileURLToPath(new URL('../exec/run.mjs', import.meta.url));
const out = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'receiver-lineage-'));
let failed = 0;
try {
  for (const [name, accepts] of [['Child', true], ['Concrete', true], ['NeedsArgument', false]]) {
    const dest = join(out, name+'.json');
    const run = spawnSync(process.execPath, [entry,'--candidate',file,'--unit',name+'.constructor','--n','8','--out',dest], {encoding:'utf8'});
    assert.equal(run.status, 0, run.stderr);
    const row = JSON.parse(readFileSync(dest));
    const proposal = row.records.find(r => r.kind === 'new:proposed-test');
    const certified = !!proposal && proposal.mutants?.confirmed > 0 && proposal.check?.passed > 0;
    const refusal = row.records.some(r => r.receiver?.tried?.constructed?.refused);
    const ownSites = proposal?.mutants?.sites ?? [];
    const ownOnly = name !== 'Concrete' || (ownSites.length > 0 && ownSites.every(site => site.lines[0] === 8));
    const ok = accepts ? certified && ownOnly : refusal && !certified;
    console.log(ok ? 'ok' : 'FAIL', name, 'confirmed',proposal?.mutants?.confirmed ?? 0,'refused',refusal);
    if (!ok) failed++;
  }
  console.log('receiver-lineage: 3 checks, '+failed+' failed');
  assert.equal(failed, 0);
} finally {
  if (!process.argv[2]) rmSync(out, {recursive:true, force:true});
}
