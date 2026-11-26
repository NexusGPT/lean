import fs from 'node:fs';
import {realQualifies, realDecidesMore} from '../pr.mjs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'load-values-'));
const tsRoot = fileURLToPath(new URL('../', import.meta.url));
const save = process.argv[2] ?? root;
const fixture = (dir, name, text) => {
  const file = path.join(dir, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};
const manifest = JSON.parse(fs.readFileSync(new URL('./pairs/separating_examples/package.json', import.meta.url), 'utf8'));
let failed = 0;
for (const [name, source, expected] of [
  ['fresh', 'const held = make(7);', true],
  ['imported', 'const held = token;', true],
  ['substitute', 'const held = {};', false],
  ['stale', 'const held = make(6);', false],
  ['member', 'const held = token;', true],
  ['outside', 'const held = make(7);', false],
]) {
  const dir = path.join(root, name);
  fixture(dir, 'package.json', JSON.stringify({...name === 'member' ? JSON.parse(fs.readFileSync(new URL('./pairs/node_type_module/package.json', import.meta.url))) : manifest, dependencies:{'fixture-value':'1'}}));
  fixture(dir, 'node_modules/fixture-value/package.json', JSON.stringify({name:'fixture-value', main:'index.cjs'}));
  fixture(dir, 'node_modules/fixture-value/index.cjs',
    'exports.token = { value: 17 }; exports.make = n => ' +
    (name === 'outside' ? 'require("node:fs").readFileSync("absent-input")' : 'n === 7 ? exports.token : { value: 17 }') + ';');
  fixture(dir, 'subject.ts', 'import {make, token} from "fixture-value";\n' + source +
    (name === 'member' ? '\nexport class Box { read(n: number) { if (typeof held.value !== "number") throw new Error("missing value"); return held.value + n; } }\n' :
    '\nexport function read(n: number) { return held === token ? n + 17 : n - 17; }\n'));
  const out = path.join(save, 'load-' + name + '.json');
  const cmd = [path.join(tsRoot,'exec/run.mjs'), '--candidate', path.join(dir,'subject.ts'),
    '--unit',name === 'member' ? 'Box.read' : 'read','--n','6','--out',out];
  const child = spawnSync(process.execPath, cmd, {cwd:tsRoot, encoding:'utf8', env:{...process.env, LEAN_REAL_ATTEMPT:'1'}});
  const row = JSON.parse(fs.readFileSync(out));
  const proposal = row.records?.find(r => r.kind === 'new:proposed-test');
  const ledger = proposal?.loadWorld;
  const observed = ledger?.find(x => x.binding === 'held' && x.result?.export === 'token');
  const proved = !!observed && proposal.mutants.confirmed > 0 && proposal.check.selected === proposal.check.passed &&
    (name !== 'fresh' || (observed.operation === 'call' && observed.inputs?.[0] === 7));
  let retry = true;
  if (name === 'member') {
    const firstOut = path.join(save, 'load-member-first.json');
    const firstRun = spawnSync(process.execPath, [...cmd.slice(0,-1),firstOut], {cwd:tsRoot,encoding:'utf8',env:{...process.env,LEAN_REAL_ATTEMPT:'0'}});
    const first = JSON.parse(fs.readFileSync(firstOut));
    const reasons = realQualifies(first, dir);
    retry = firstRun.status === 0 && reasons?.includes('observed load bindings') && realDecidesMore(first,row,reasons);
  }
  const ok = retry && child.status === 0 && (expected ? proved : !observed);
  console.log(ok ? 'ok' : 'FAIL', name, 'confirmed load identity', !!observed, 'plant', proposal?.mutants?.confirmed ?? 0);
  if (!ok) failed++;
}
console.log('load-time-world: 6 checks, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;
