import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root = fileURLToPath(new URL('../',import.meta.url));
const save = process.argv[2] ?? fs.mkdtempSync(path.join(os.tmpdir(),'route-evidence-'));
let failures = 0;
for (const [file, unit, pathOfCall] of [
  ['receiver','publicApi.apply','publicApi.apply'],
  ['property','exposed.read','exposed.read'],
  ['handed','keep()#0','visible.invoke'],
  ['substitute','substitute()#0',null],
  ['replaced','original.read',null],
]) {
  const out = path.join(save, 'route-' + file + '.json');
  const r = spawnSync(process.execPath, ['exec/run.mjs','--candidate','tests/fixtures/public-route/'+file+'.ts',
    '--unit',unit,'--n','12','--out',out], {cwd:root,encoding:'utf8'});
  const row = JSON.parse(fs.readFileSync(out));
  const test = row.records?.find(r => r.kind === 'new:proposed-test');
  const site = test?.callableRoute;
  const passed = pathOfCall ? site?.path === pathOfCall && site.line > 0 && test.text.includes(pathOfCall+'(') &&
    test.mutants.confirmed > 0 && test.check.passed === test.check.selected : !test;
  console.log(passed ? 'ok' : 'FAIL',file,unit,'route',site?.path ?? 'absent','confirmed',test?.mutants?.confirmed ?? 0);
  if (!passed || r.status !== 0) failures++;
}
console.log('callable-route: 5 checks, ' + failures + ' failed');
process.exitCode = failures ? 1 : 0;
