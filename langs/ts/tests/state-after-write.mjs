import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root = fileURLToPath(new URL('../', import.meta.url));
const folder = path.join(root, 'tests/fixtures/observed-write');
const output = process.argv[2] ?? fs.mkdtempSync(path.join(os.tmpdir(), 'observed-write-'));
let failed = 0;
for (const [file, unit, reads] of [['store','put',true],['membership','remove',true],['receiver','Box.replace',true],['option','unset',true],['ignored','write',false]]) {
  const rowFile = path.join(output, 'write-'+file+'.json');
  const run = spawnSync(process.execPath, ['exec/run.mjs','--candidate',path.join(folder,file+'.ts'),'--unit',unit,'--n','30','--out',rowFile], {cwd:root,encoding:'utf8'});
  const row = JSON.parse(fs.readFileSync(rowFile));
  const test = row.records?.find(r => r.kind === 'new:proposed-test');
  const sites = test?.examples?.sites?.filter(s => s.source === 'public-observer') ?? [];
  const proved = sites.length > 0 && test.mutants.confirmed > 0 && test.check.passed === test.check.selected;
  // The generated call goes through the compiler's excess-property check. A
  // structurally admitted object from a draw is not always a legal literal.
  const expression = file === 'store' && test?.text.match(/await subject\["put"\]\((\{[^\n]+?\})\);/);
  const legal = file !== 'store' || (expression && Object.keys(JSON.parse(expression[1])).every(key => key === 'value'));
  const ok = legal && row.verdict === 'NEW' && (reads ? proved : !sites.length);
  console.log((ok?'ok':'FAIL'), file, unit, 'public-observer sites', sites.length, 'confirmed', test?.mutants?.confirmed, run.status);
  if (!ok) failed++;
}
console.log('state-after-write: 5 checks, '+failed+' failed');
process.exitCode = failed ? 1 : 0;
