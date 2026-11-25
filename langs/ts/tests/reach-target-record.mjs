import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
async function inspect(disabled, fixture = 'fixtures/reach-target-record') {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reach-targets-'));
  try {
    await prPair(path.join(here, fixture), {tmp, env: { LEAN_W1F_KEEP: '1', LEAN_BREAK: disabled ? 'reach-target-record' : '' }});
    const report = JSON.parse(fs.readFileSync(path.join(tmp, fs.readdirSync(tmp).find(name => name.startsWith('pr_')), 'report.json')));
    return report.rows;
  } finally { fs.rmSync(tmp, {recursive:true, force:true}); }
}
const disabled = await inspect(true), enabled = await inspect(false);
const off = disabled.find(r => r.unit === 'inspect'), on = enabled.find(r => r.unit === 'inspect');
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
const {reachOf} = await import('../reach-row.mjs');
const {TARGET_LIMIT} = await import('../exec/target-facts.mjs');
const count = TARGET_LIMIT + 11;
const missed = Array.from({length:count}, (_,i) => ({side:'candidate',line:i+1}));
const capped = reachOf({certificate:{lanes:{B:{bound:{search:{stop:'time bound',tried:0,statements:{targets:count,reached:0,notReached:missed}}}}}}}, (_,line) => line+100);
assert.equal(capped.statements.length,TARGET_LIMIT);
assert.equal(capped.statements[0].line,101);
assert.deepEqual(capped.omittedStatements,{count:11,reason:'target record limit'});
assert.deepEqual(capped.statements[0].search,{ran:false,why:'time bound'});
if (process.argv.includes('--row')) console.log(JSON.stringify(on));
console.log('reach-target-record: overflow counted, source lines mapped and zero-try time stop retained');

const stopped = enabled.find(r => r.unit === 'stopped'), partial = enabled.find(r => r.unit === 'partial');
for (const r of [stopped,partial]) assert.deepEqual(decision(r),decision(disabled.find(x => x.unit === r.unit)));
assert.ok(stopped.reach.statements.length && stopped.reach.statements.every(e => e.inputs === 0 && e.everyInputThrew && e.firstThrow === 'SyntaxError'));
assert.ok(partial.reach.statements.some(e => e.inputs > 0));
assert.ok(partial.reach.statements.some(e => e.inputs === 0 && e.guard.origin === 'drawn argument'));
const moduleRow = (await inspect(false, 'pairs/module_count_branch_never')).find(r => r.unit === '(module)');
assert.ok(moduleRow.reach.statements.length && moduleRow.reach.statements.every(e => e.kind === 'ExpressionStatement' && e.inputs === 0 && e.guard.origin === 'module state' && e.guard.neverTaken.includes('T') && e.guard.unmeasured.includes('F')));
console.log('reach-target-record: paired throws, partial completion, module marks and unmeasured branch verified');

const timedModule = enabled.find(r => r.unit === '(module)');
assert.ok(timedModule.reach.statements.some(e => e.guard?.origin === 'world call' && e.guard.call === 'Date.now' && e.guard.neverTaken.includes('T')), 'module loop guard and its observed call');
assert.deepEqual(decision(timedModule),decision(disabled.find(r => r.unit === '(module)')));
console.log('reach-target-record: module timer guard has an observed call and the same decision');
