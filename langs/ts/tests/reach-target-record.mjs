import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
async function inspect(disabled) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reach-targets-'));
  try {
    await prPair(path.join(here, 'fixtures/reach-target-record'), {tmp, env: { LEAN_W1F_KEEP: '1', LEAN_BREAK: disabled ? 'reach-target-record' : '' }});
    const report = JSON.parse(fs.readFileSync(path.join(tmp, fs.readdirSync(tmp).find(name => name.startsWith('pr_')), 'report.json')));
    return report.rows.find(row => row.unit === 'inspect');
  } finally { fs.rmSync(tmp, {recursive:true, force:true}); }
}
const off = await inspect(true), on = await inspect(false);
const decision = r => [r.verdict, r.reason, r.coverage];
assert.deepEqual(decision(on), decision(off));
assert.equal(off.reach.notReached.length, 24);
assert.equal(off.reach.moreNotReached, 36);
assert.equal(off.reach.statements, undefined);
assert.equal(on.reach.statements?.length, 60, 'all 30 changed statements on both sides');
for (const side of ['parent', 'candidate']) {
  const entries = on.reach.statements.filter(e => e.side === side);
  assert.equal(new Set(entries.map(e => e.line)).size, 30);
  assert.equal(new Set(entries.map(e => e.guard.line)).size, 5);
  assert.ok(entries.every(e => e.kind === 'ExpressionStatement' && e.inputs === 0 && e.guard.neverTaken.includes('T') && e.everyInputThrew === false && e.search));
  assert.deepEqual(new Set(entries.map(e => e.guard.origin)), new Set(['drawn argument','world call','module state','not known','caught error']));
}
console.log('reach-target-record: 60 targets, five guards, identical verdict, reason and coverage');
