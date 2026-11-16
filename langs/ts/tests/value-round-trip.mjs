#!/usr/bin/env node
// A value lean renders (exec/fake.mjs render) and the writer prints (exec/new-test.mjs toSource) is the value the code
// had, or no source at all (design/value-round-trip.md, lane r3-roundtrip). The property, over every value kind:
//   exact     the printed source, evaluated, is deep-strictly equal to the value (util.isDeepStrictEqual: prototypes,
//             typed array kinds, Map and Set contents, -0, NaN) and keeps the identities it holds
//   refused   toSource throws: no test states the value (a cycle, a function, a unique symbol, a value past the depth)
//   lossy     anything else: the test would state another value than the code had. The property: no kind is lossy.
// Each kind is read alone and inside an object field, so a kind lost only when nested shows too.
//   node langs/ts/tests/value-round-trip.mjs           every kind exact or refused
//   node langs/ts/tests/value-round-trip.mjs --list    the outcome of every kind, one line each
//   node langs/ts/tests/value-round-trip.mjs --break   under LEAN_BREAK=value-round-trip the kinds it fixes are lossy again
import util from 'node:util';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { render, programBuilt } from '../exec/fake.mjs';
import { toSource } from '../exec/new-test.mjs';

const brk = process.argv.includes('--break'), list = process.argv.includes('--list');
if (brk && process.env.LEAN_BREAK !== 'value-round-trip') {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--list'], { encoding: 'utf8', env: { ...process.env, LEAN_BREAK: 'value-round-trip' } });
  const lossy = (r.stdout.match(/^lossy /gm) ?? []).length;
  console.log(r.stdout.trim().split('\n').filter((l) => l.startsWith('lossy')).join('\n'));
  console.log(lossy ? `PASS under LEAN_BREAK=value-round-trip (red wanted): ${lossy} kind(s) lossy` : 'FAIL under LEAN_BREAK=value-round-trip (red wanted): no kind lossy');
  process.exit(lossy ? 0 : 1);
}

class Point { constructor(x, y) { this.x = x; this.y = y; } }
class Tagged extends Error { constructor(m) { super(m); this.name = 'Tagged'; this.code = 7; } }
const CLASSES = new Map([[Point, 'Point'], [Tagged, 'Tagged']]);
const shared = () => ({ defs: [], classOf: (C) => CLASSES.get(C) ?? null });
const withLastIndex = () => { const r = /a/g; r.lastIndex = 2; return r; };
const nullProto = () => Object.assign(Object.create(null), { a: 1 });
const protoKey = () => { const o = {}; Object.defineProperty(o, '__proto__', { value: { b: 2 }, enumerable: true, writable: true, configurable: true }); return o; };
const one = { k: 1 };
// an error the code built (`throw new E(...)`): its message is the code's (fake.mjs programBuilt); one the engine raised
// keeps no message by design (its words are the engine's version's), and is a kind of its own below
const built = (e) => (programBuilt.add(e), e);
const KINDS = [
  ['number -0', () => -0], ['number NaN', () => NaN], ['number Infinity', () => Infinity], ['number -Infinity', () => -Infinity], ['number 1.5', () => 1.5],
  ['bigint', () => 10n], ['string', () => 'a"b\n'], ['string lone surrogate', () => '\uD800x'], ['undefined', () => undefined], ['boolean', () => false], ['null', () => null],
  ['symbol registered', () => Symbol.for('k')], ['symbol unique', () => Symbol('d')],
  ['Date', () => new Date('2020-01-02T03:04:05.000Z')], ['Date invalid', () => new Date(NaN)],
  ['RegExp', () => /a+b/gi], ['RegExp lastIndex', withLastIndex],
  ['Map', () => new Map([['a', 1], [2, { b: 3 }]])], ['Map object key', () => new Map([[{ k: 1 }, 'v']])], ['Set', () => new Set([1, 'x', { y: 2 }])],
  ['Error', () => built(new Error('boom'))], ['TypeError', () => built(new TypeError('bad'))], ['Error with fields', () => built(Object.assign(new Error('e'), { code: 'E1' }))], ['Error subclass', () => built(new Tagged('t'))],
  ['Error the engine raised', () => { try { null.x; } catch (e) { return e; } }],
  ...['Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Float32Array', 'Float64Array'].map((n) => [n, () => new globalThis[n]([1, 2, 3])]),
  ['Float64Array NaN -0', () => new Float64Array([NaN, -0, 1])], ['BigInt64Array', () => new BigInt64Array([1n, -2n])], ['BigUint64Array', () => new BigUint64Array([3n])],
  ['Buffer', () => Buffer.from('hi')], ['ArrayBuffer', () => new Uint8Array([1, 2]).buffer], ['ArrayBuffer zero', () => new ArrayBuffer(4)], ['DataView', () => new DataView(new Uint8Array([5, 6]).buffer)],
  ['array sparse', () => [1, , 3]], ['array trailing hole', () => [1, ,]], ['array empty slots', () => new Array(3)],
  ['object null prototype', nullProto], ['object __proto__ key', protoKey], ['class instance', () => new Point(1, 2)],
  ['Number box', () => new Number(3)], ['String box', () => new String('s')], ['Boolean box', () => new Boolean(false)],
  ['WeakMap', () => new WeakMap()], ['URL', () => new URL('https://a.example/p?q=1')],
  ['cycle', () => { const o = { a: 1 }; o.self = o; return o; }], ['shared object', () => [one, one]], ['function', () => function f() {}],
  ['deep', () => ({ a: { b: { c: { d: { e: { f: { g: { h: 1 } } } } } } } })],
];
// the identities a value holds: two positions of one object stay one object
const identities = (v, back) => !(Array.isArray(v) && v.length === 2 && v[0] === v[1] && typeof v[0] === 'object') || back[0] === back[1];
function outcome(v) {
  let src, sh = shared();
  try { src = toSource(render(v), sh); } catch (e) { return ['refused', String(e?.message ?? e).slice(0, 80)]; }
  let back;
  const names = [...CLASSES.values()], body = `${sh.defs.join('\n')}\nreturn (${src});`;
  try { back = new Function(...names, body)(...CLASSES.keys()); } catch (e) { return ['lossy', `the source does not evaluate: ${String(e?.message ?? e).slice(0, 60)}: ${src.slice(0, 80)}`]; }
  return util.isDeepStrictEqual(back, v) && identities(v, back) ? ['exact', src.slice(0, 80)] : ['lossy', `${src.slice(0, 100)}`];
}
let bad = 0;
for (const [name, make] of KINDS) {
  for (const [where, wrap] of [['alone', (x) => x], ['in a field', (x) => ({ f: x })]]) {
    const [o, why] = outcome(wrap(make()));
    if (o === 'lossy') bad++;
    if (list || o === 'lossy') console.log(`${o} ${name} (${where}): ${why}`);
  }
}
console.log(bad ? `${bad} lossy` : `all ${KINDS.length * 2} exact or refused`);
if (!list) process.exit(bad ? 1 : 0);
