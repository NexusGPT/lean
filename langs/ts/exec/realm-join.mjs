// (lane m-hard-survivors-class-identity, design/class-identity.md) the instance test of a class name answers for both realms.
// The unit's context hands the program the HOST's classes by name (run.mjs: Object, Array, Promise, the parse proxies of
// RegExp and Number, the error classes through programConstructor), while what syntax and the engine make in the
// program's code is the context's own: an array literal, a regular expression literal, an async function's promise, a
// TypeError of `null.x`, a ReferenceError of an undeclared name, a RangeError of an array's length, a SyntaxError of
// eval, a record literal. So `[] instanceof Array`, `e instanceof TypeError` and `{} instanceof Object` read false in
// lean where one engine realm reads true: a false WITNESS where one version tests the class and the other does not, and
// a hidden real change where both test it.
// joinRealms(ctx), once per context before any of the program's code: each intrinsic prototype the context makes for
// such a class takes the host's prototype of the same class as its own prototype, so the host's class is found on its
// chain and `instanceof` answers true, the constructor's identity unchanged (a host-made value keeps `.constructor ===
// Array`). The intrinsic is taken from a value the context itself makes, read with the host's own functions, so no name
// the program rebinds can change it. The context's Object.prototype cannot take a prototype (an immutable prototype
// object): the host's Object answers `instanceof` for a value whose chain holds a context's Object.prototype (an own
// Symbol.hasInstance, set once; a subclass keeps the ordinary test). The typed arrays are the context's own constructors
// by name (the context is not handed the host's): each answers `instanceof` for the host's instances too (a host Buffer is
// a host Uint8Array), through an own Symbol.hasInstance on the context's constructor. LEAN_BREAK=class-identity: as before
import vm from 'node:vm';
import { broken } from '../break.mjs';

const SPLICED = [
  ['Array', '[]', Array],
  ['RegExp', '/x/', RegExp],
  ['Promise', '(async () => {})()', Promise],
  ['TypeError', '(() => { try { null.x; } catch (e) { return e; } })()', TypeError],
  ['ReferenceError', '(() => { try { __lean_undeclared_name_for_realm_join; } catch (e) { return e; } })()', ReferenceError],
  ['RangeError', '(() => { try { [].length = -1; } catch (e) { return e; } })()', RangeError],
  ['SyntaxError', "(() => { try { eval('('); } catch (e) { return e; } })()", SyntaxError],
];
const TYPED = ['Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array'];
const objectRealms = new WeakSet(); // each context's own Object.prototype
const getProto = Object.getPrototypeOf, ordinary = Function.prototype[Symbol.hasInstance];
let objectRule = false;
function installObjectRule() {
  if (objectRule) return;
  objectRule = true;
  Object.defineProperty(Object, Symbol.hasInstance, {
    configurable: true, writable: false, enumerable: false,
    value: function hasInstance(v) {
      if (this !== Object) return Reflect.apply(ordinary, this, [v]); // a subclass: the ordinary test against its own prototype
      if (v === null || (typeof v !== 'object' && typeof v !== 'function')) return false;
      let p; try { p = getProto(v); } catch { return Reflect.apply(ordinary, this, [v]); }
      for (let n = 0; p && n < 10000; n++) { if (p === Object.prototype || objectRealms.has(p)) return true; try { p = getProto(p); } catch { return false; } }
      return false;
    },
  });
}
// the counts of what was joined, per context (tests/class-identity.mjs reads them)
export function joinRealms(ctx) {
  if (broken('class-identity') || !ctx) return { spliced: 0, object: false };
  let spliced = 0;
  for (const [, src, Host] of SPLICED) {
    let v; try { v = vm.runInContext(src, ctx); } catch { continue; }
    const proto = v === null || v === undefined ? null : getProto(v);
    if (!proto || proto === Host.prototype || getProto(proto) === Host.prototype) continue; // the host's already, or joined
    try { Object.setPrototypeOf(proto, Host.prototype); spliced++; } catch { /* a prototype the engine keeps */ }
  }
  let typed = 0;
  for (const name of TYPED) {
    let C; try { C = vm.runInContext(`typeof ${name} === 'function' ? ${name} : undefined`, ctx); } catch { C = undefined; }
    const H = globalThis[name];
    if (typeof C !== 'function' || typeof H !== 'function' || C === H || Object.prototype.hasOwnProperty.call(C, Symbol.hasInstance)) continue;
    try { Object.defineProperty(C, Symbol.hasInstance, { configurable: true, writable: false, enumerable: false, value: function hasInstance(v) { if (this !== C) return Reflect.apply(ordinary, this, [v]); return Reflect.apply(ordinary, C, [v]) || Reflect.apply(ordinary, H, [v]); } }); typed++; } catch { /* a constructor the engine keeps */ }
  }
  let object = false;
  try { const op = getProto(vm.runInContext('({})', ctx)); if (op && op !== Object.prototype) { objectRealms.add(op); installObjectRule(); object = true; } } catch { /* none */ }
  return { spliced, typed, object };
}
