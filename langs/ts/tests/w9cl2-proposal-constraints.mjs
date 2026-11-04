// Lane w9cl2-proposal-constraints (design/w9cl2-proposal-constraints.md): a type proposed for an untyped JavaScript
// parameter (lane w9cl, exec/proposed.mjs) adds no constraint the program does not hold.
//   1. contract (pair proposal_constraints): an override whose base declares a wider type takes the base's type; an
//      override of a base that declares nothing keeps its previous reading; a callback handed to a typed call takes the
//      call's parameter type
//   2. diagnostic: a proposal that adds a type error to the file is withdrawn, the parameter keeps `any`, the record says so
//   3. no behaviour lost: a parameter with no contract and no conflict is proposed exactly as lane w9cl proposes it (the
//      pairs untyped_js_proposed and untyped_js_for_in, read here through specOf); the written check adds no diagnostic of
//      its own: each written type is the spec as lean admits it (open records, any leaves, functions of any arity)
// --break: LEAN_BREAK=w9cl2-contract,w9cl2-diagnostic: parts 1 and 2 fail.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'w9cl2-contract', 'w9cl2-diagnostic'].filter(Boolean).join(',');
const { specOf } = await import('../exec/spec.mjs');
const { admitted } = await import('../exec/declared.mjs');
let checks = 0; const failed = [];
const ok = (c, m) => { assert.ok(c, m); checks++; };
const part = (name, f) => { try { f(); } catch (e) { failed.push(`${name}: ${e.message}`); } };
const pair = (name, file) => path.join(here, 'pairs', name, file);
const one = (file, unit) => { const s = specOf(file, unit, { project: false }); return { s, p: (s.proposed ?? [])[0] ?? {} }; };
const f = pair('proposal_constraints', 'candidate.js');

part('contract', () => {
  { const { s, p } = one(f, 'Label.put');
    ok(p.type === 'string | number' && p.from?.join() === 'override' && !p.withdrawn, `Label.put: the base's type (${JSON.stringify(p)})`);
    ok(admitted(s.declared, [7]) === 'yes', 'Label.put: a number the base admits is admitted'); }
  { const { s, p } = one(f, 'Label.pad');
    ok(p.type === null && p.withdrawn?.rule === 'contract' && p.withdrawn.from.join() === 'override', `Label.pad: withdrawn, the base declares nothing (${JSON.stringify(p)})`);
    ok(s.declared.params[0].spec.all === true, 'Label.pad: the parameter keeps any'); }
  { const { s, p } = one(f, 'shown');
    ok(p.type === 'string | number' && p.from?.join() === 'slot', `shown: the callback slot's type (${JSON.stringify(p)})`);
    ok(admitted(s.declared, ['a']) === 'yes', 'shown: a string the slot passes is admitted'); }
});

part('diagnostic', () => {
  const { s, p } = one(f, 'label');
  ok(p.type === null && p.withdrawn?.rule === 'diagnostic' && p.withdrawn.code === 2339, `label: withdrawn by TS2339 (${JSON.stringify(p)})`);
  ok(s.declared.params[0].spec.all === true, 'label: the parameter keeps any');
});

part('no behaviour lost', () => {
  const { p } = one(f, 'area');
  ok(p.type === '{ width: number; height: number }' && !p.withdrawn && !p.contract, `area: proposed as before (${JSON.stringify(p)})`);
  const g = pair('untyped_js_proposed', 'candidate.js');
  for (const [unit, type] of Object.entries({ area: '{ width: number; height: number }', summary: '{ format: (a0: unknown) => unknown }', cap: 'number', badge: 'string' })) {
    const { p: q } = one(g, unit); ok(q.type === type && !q.withdrawn, `${unit}: ${type} kept (${JSON.stringify(q)})`);
  }
  for (const unit of ['byDay', 'totals']) { const { s } = one(pair('untyped_js_for_in', 'candidate.js'), unit); const q = s.proposed.find((x) => x.type); ok(q && !q.withdrawn && s.declared.params[q.param].spec.kind === 'dict', `${unit}: the dictionary kept (${JSON.stringify(s.proposed).slice(0, 200)})`); }
});

for (const x of failed) console.log(`FAIL ${x}`);
console.log(`w9cl2-proposal-constraints: ${checks} checks pass${failed.length ? `, ${failed.length} parts failed` : ''}`);
process.exit(failed.length ? 1 : 0);
