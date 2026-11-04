// Lane w9cl-untyped-js-parameter (design/w9cl-untyped-js-parameter.md): a JavaScript parameter with no declared type
// gets a type proposed from its uses (exec/proposed.mjs); the declaration a unit is checked against (spec.declared) holds
// the proposal in place of `any`, lane B draws from it beside its handle, and a for-in over the parameter is a
// dictionary keyed by the strings the loop tests.
//   1. the use kinds, one unit each (pair untyped_js_proposed): two property reads, a method call, a compare with a
//      number, a typed caller in the file; a unit that never reads its parameter keeps `any`
//   2. admission: a drawn value outside the proposal is not admitted, one of it is
//   3. the for-in dictionary (pair untyped_js_for_in): the keys the loop tests, a conversion's texts, the pattern's
//      sample carrying the suffix its branch tests, that key's value the dictionary its branch's loop reads
// --break: LEAN_BREAK=w9cl-proposed-type,w9cl-dict-keys,w9cl-key-branches: every part fails.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'w9cl-proposed-type', 'w9cl-dict-keys', 'w9cl-key-branches'].filter(Boolean).join(',');
const { specOf } = await import('../exec/spec.mjs');
const { admitted } = await import('../exec/declared.mjs');
const { inputsFor } = await import('../exec/gen.mjs');
let checks = 0; const failed = [];
const ok = (c, m) => { assert.ok(c, m); checks++; };
const part = (name, f) => { try { f(); } catch (e) { failed.push(`${name}: ${e.message}`); } };
const pair = (name, file) => path.join(here, 'pairs', name, file);
const proposal = (file, unit) => { const s = specOf(file, unit, { project: false }); return { s, p: s.proposed ?? [] }; };

// 1. one proposal per use kind
part('use kinds', () => {
  const f = pair('untyped_js_proposed', 'candidate.js');
  const want = { area: ['{ width: number; height: number }', 'property'], summary: ['{ format: (a0: unknown) => unknown }', 'method-call'], cap: ['number', 'literal'], badge: ['string', 'call-site'] };
  for (const [unit, [type, kind]] of Object.entries(want)) {
    const { s, p } = proposal(f, unit);
    ok(p.length === 1 && p[0].type === type, `${unit}: proposed ${type} (${JSON.stringify(p)})`);
    ok(p[0].from.includes(kind), `${unit}: from ${kind} (${JSON.stringify(p[0].from)})`);
    ok(!s.declared.params[0].spec.all, `${unit}: the declaration is the proposal, not any`);
  }
  const { s, p } = proposal(f, 'constant');
  ok(p.length === 1 && p[0].type === null, `constant: no use, no proposal (${JSON.stringify(p)})`);
  ok(s.declared.params[0].spec.all === true, 'constant: the parameter stays any');
});

// 2. the admission reads the proposal
part('admission', () => {
  const f = pair('untyped_js_proposed', 'candidate.js');
  const cap = specOf(f, 'cap', { project: false });
  ok(admitted(cap.declared, [42]) === 'yes', 'cap: a number is admitted');
  ok(admitted(cap.declared, ['42']) === 'no', 'cap: a string is not');
  const area = specOf(f, 'area', { project: false });
  ok(admitted(area.declared, [{ width: 2, height: 3 }]) === 'yes', 'area: the record of the two reads is admitted');
  ok(admitted(area.declared, [{ width: 2 }]) === 'no', 'area: a record missing a read field is not');
  let numbers = 0; for (let i = 0; i < 30; i++) if (typeof inputsFor(cap, 1, i, null)[0] === 'number') numbers++;
  ok(numbers >= 10, `cap: lane B draws numbers from the proposal (${numbers} of 30)`);
});

// 3. the for-in dictionary
part('for-in', () => {
  const byDay = specOf(pair('untyped_js_for_in', 'candidate.js'), 'byDay', { project: false });
  const d = byDay.declared.params[0].spec;
  ok(d.kind === 'dict' && d.keys.includes('12px') && d.keys.includes('0x1A'), `byDay: a dictionary keyed by a conversion's texts (${JSON.stringify(d).slice(0, 200)})`);
  let keyed = 0; for (let i = 0; i < 30; i++) { const v = inputsFor(byDay, 1, i, null)[0]; if (v && typeof v === 'object' && Object.keys(v).some((k) => d.keys.includes(k) && k !== 'k0')) keyed++; }
  ok(keyed >= 10, `byDay: lane B draws the loop's keys (${keyed} of 30)`);
  const totals = specOf(pair('untyped_js_for_in', 'candidate.js'), 'totals', { project: false, usageFrom: pair('untyped_js_for_in', 'parent.js') });
  const t = totals.params[0].spec.options?.[0];
  const list = t?.keys?.find((k) => k.endsWith('#list'));
  ok(t?.kind === 'dict' && t.keys.includes('meta') && !!list && /^\w+:.+#list$/.test(list), `totals: the pattern's sample with its branch's suffix is a key (${JSON.stringify(t?.keys)})`);
  ok(t.byKey?.[list]?.kind === 'dict' && t.byKey[list].keys.includes('12px'), `totals: that key holds the dictionary its branch's loop reads (${JSON.stringify(t.byKey?.[list]).slice(0, 160)})`);
});

if (failed.length) { for (const f of failed) console.log(`FAIL ${f}`); console.log(`w9cl-untyped-js${BREAK ? ' --break' : ''}: ${checks} checks pass, ${failed.length} parts failed`); process.exit(1); }
console.log(`w9cl-untyped-js: ${checks} checks pass`);
