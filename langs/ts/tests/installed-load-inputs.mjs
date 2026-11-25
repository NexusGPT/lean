import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = fs.readFileSync(new URL('./pairs/node_type_module/package.json', import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'import-input-'));
const save = process.argv[2] ?? dir;
let failures = 0;
for (const [name, lookup, direct, accept] of [
  ['direct', '', true, true],
  ['inside', "require.resolve('./part.cjs');", false, true],
  ['outside', "require.resolve('../../caller.cjs');", false, false],
  ['missing', "try { require.resolve('./missing.cjs'); } catch {}", false, false],
]) {
  const checkout = path.join(dir, name);
  const moduleDir = path.join(checkout, 'node_modules', 'fixture-value');
  fs.mkdirSync(moduleDir, {recursive: true});
  fs.writeFileSync(path.join(checkout, 'package.json'), JSON.stringify({...JSON.parse(manifest), dependencies:{'fixture-value':'1'}}));
  fs.writeFileSync(path.join(checkout, 'caller.cjs'), '');
  fs.writeFileSync(path.join(moduleDir, 'part.cjs'), '');
  fs.writeFileSync(path.join(moduleDir, 'package.json'), JSON.stringify({main:'index.cjs'}));
  fs.writeFileSync(path.join(moduleDir, 'index.cjs'), "exports.token = {n: 27}; exports.make = () => { " + lookup + " return exports.token; };");
  const subject = path.join(checkout, 'subject.ts');
  const load = direct ? "import {token as held} from 'fixture-value';" : "import {make} from 'fixture-value'; const held = make();";
  fs.writeFileSync(subject, load + "\nexport class Box { read(n: number) { if (typeof held.n !== 'number') throw new Error('missing'); return n + held.n; } }");
  const out = path.join(save, 'input-' + name + '.json');
  const run = spawnSync(process.execPath, ['exec/run.mjs','--candidate',subject,'--unit','Box.read','--n','6','--out',out],
    {cwd:root, encoding:'utf8', env:{...process.env, LEAN_REAL_ATTEMPT:'1'}});
  const row = JSON.parse(fs.readFileSync(out));
  const test = row.records.find(x => x.kind === 'new:proposed-test');
  const evidence = test?.loadWorld?.find(x => x.binding === 'held' && x.result?.export === 'token');
  const ok = run.status === 0 && (accept ? !!evidence && test.mutants.confirmed > 0 : !evidence);
  console.log(ok ? 'ok' : 'FAIL', name, 'observed', !!evidence, 'confirmed', test?.mutants?.confirmed ?? 0);
  if (!ok) failures++;
}
console.log('installed-load-inputs: 4 checks, ' + failures + ' failed');
process.exitCode = failures ? 1 : 0;
