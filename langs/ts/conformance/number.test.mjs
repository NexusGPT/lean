#!/usr/bin/env node
// One reading of a number across the models (design/number-model.md), on the bridges themselves:
//   the executable model's zero carries the sign it is handed: a -0 in is -0 out (SameValue against lane B's
//     {$negativeZero}), a +0 in is +0 out, an int and a real alike; a Map or Set key is +0 (SameValueZero);
//     a part with no body is applied to -0 and to 0 as two arguments (canon);
//   a difference of the sign is read as a signed zero, either way (cause.mjs);
//   the counterexample bridge hands a number unit the double binary64 rounds the model's value to: an integer past
//     2^53 a number, never a BigInt; a rational rounded once (solve/counterexample.mjs jsOf, exec/binary64.mjs).
// `--break` switches the mechanisms off (number-zero-sign, number-cex-exact): the cases go red and the exit is 1.
// Prints one line per case and `NUMBER TOTAL: N of M PASS`; exits 1 on a failed case.
if (process.argv.includes('--break')) process.env.LEAN_BREAK = 'number-zero-sign,number-cex-exact';
const { makeBridge } = await import('./bridge.mjs');
const { causeOf } = await import('./cause.mjs');
const { BigNumber, canon } = await import('./model.mjs');
const { jsOf } = await import('../solve/counterexample.mjs');

class BigRational { constructor(num, den) { this.num = num; this.den = den; } }
const bridge = makeBridge({ M: {}, D: { BigRational }, decls: { datatypes: new Map(), synonyms: new Map(), opaque: new Set() } });
const T = (name, ...args) => ({ k: 'name', name, args, text: name });
const NZ = { $negativeZero: true };
const cases = [];
const check = (name, f) => { let ok = false, detail; try { [ok, detail] = f(); } catch (e) { detail = `threw: ${e.message}`; } cases.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${detail}`); };
const round = (v, t, r) => { const d = bridge.agree(bridge.into(v, t), t, r); return [d, d ? causeOf(d, null, []) : 'agree']; };

check('a -0 handed to an int is -0 out', () => { const [d, c] = round(-0, T('int'), NZ); return [d === null, c]; });
check('a -0 handed to a real is -0 out', () => { const [d, c] = round(-0, T('real'), NZ); return [d === null, c]; });
check('a +0 handed to an int is +0 out', () => { const [d, c] = round(0, T('int'), 0); return [d === null, c]; });
check('the model -0 against Node 0: a signed zero', () => { const [d, c] = round(-0, T('int'), 0); return [c === 'signed zero: the model -0, Node 0', `${d} -> ${c}`]; });
check('the model 0 against Node -0: a signed zero', () => { const [d, c] = round(0, T('int'), NZ); return [c === 'signed zero: Node -0, the model 0', `${d} -> ${c}`]; });
check('a -0 the model computes keeps its sign (-0 * 5, -0 - 0)', () => { const z = bridge.into(-0, T('int')); const d1 = bridge.agree(z.times(5), T('int'), NZ), d2 = bridge.agree(z.minus(0), T('int'), NZ), d3 = bridge.agree(z.plus(0), T('int'), 0); return [!d1 && !d2 && !d3, `${d1 ?? 'agree'}; ${d2 ?? 'agree'}; -0 + 0: ${d3 ?? 'agree'}`]; });
check('a -0 key of a model set is Node\'s +0 key', () => { const z = bridge.into(-0, T('int')); const d = bridge.agree([z], T('set', T('int')), { $set: [0] }); return [d === null && canon(z) !== canon(new BigNumber(0)), `${d ?? 'agree'}; canon ${canon(z)} against ${canon(new BigNumber(0))}`]; });
check('a model integer past 2^53 is handed to Node as the double it rounds to', () => { const v = jsOf({ k: 'int', v: 2n ** 53n + 1n }); return [typeof v === 'number' && v === 2 ** 53, `${typeof v} ${v}`]; });
check('a model rational is rounded once', () => { const v = jsOf({ k: 'real', num: 10n ** 400n + 1n, den: 3n * 10n ** 400n }); return [v === 1 / 3, String(v)]; });
const pass = cases.filter(Boolean).length;
console.log(`NUMBER TOTAL: ${pass} of ${cases.length} PASS`);
process.exit(pass === cases.length ? 0 : 1);
