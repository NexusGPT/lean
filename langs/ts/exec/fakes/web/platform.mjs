// The platform globals (design/w9co-platform-globals.md): a value a browser host holds under a global name, which a
// unit of browser code reads while its module loads (`class Badge extends HTMLElement`) or while it runs
// (`document.title`, `new DOMParser()`, `x instanceof HTMLElement`). lean's sandbox runs on Node, which holds none of
// them, so the read threw (`ASK(platform global): HTMLElement is not defined` at the load, a ReferenceError on both
// sides at the run). A read of one is a read of the world: lane B answers it with a fake typed by TypeScript's own
// declaration of the name in lib.dom.d.ts, every read and call of it on the trace.
//
// The set is the declaration file's, never a hand list: every `declare var|let|const` of lib.dom.d.ts whose declared
// type is a host object, that is
//   - a class: a `{ prototype: X; new(...): X }` type (HTMLElement, DOMParser, Element), answered by a real base class;
//   - an object of a declared interface (`document: Document`, `location: Location`, `customElements:
//     CustomElementRegistry`), answered by a typed fake;
// leaving to the sandbox
//   - a class the host engine itself holds (Node's Event, URL, Blob): the sandbox gives it (exec/run.mjs), and an object
//     it holds that the sandbox models itself (console, crypto, performance: world.mjs HOST_ROWS); an object the engine
//     holds and the sandbox does not (Node's `navigator`) is in the set (lane hs-world-globals, engineObject);
//   - the global object by another name (`window`, `self`: `Window & typeof globalThis`): exec/bridge.mjs;
//   - a property of the Window itself whose type is a primitive, a union or a function (`name`, `length`, `onload`,
//     `top`), never a host object.
// The web fakes (index.mjs webGlobals: localStorage, sessionStorage) are applied after this set and keep their names.
//
// The types: a member of a host object or of a host class's instance is typed by the checker over lib.dom.d.ts alone,
// built once per process on the first member a unit reads (none when no unit reads one), each member's spec read when
// it is first asked (`typed` in exec/fake.mjs answers it: a string member draws a string, a method answers its declared
// return type, an interface member is a fake typed in turn).
//
// A class: `new C(...)` makes a plain object of the program (a subclass's fields and own writes are its own), the
// construction recorded as `new global:<C>`; a member the program does not hold, declared by the instance type, is read
// through the instance's handle `new global:<C>#<k>.<member>` (a method a callable fake, a field a typed answer); a write
// to a declared member is recorded as a request and lands on the instance; `instanceof C` holds for what `new C` or a
// subclass made, and for nothing the world handed. A static member declared by the class's type is read as
// `global:<C>.<member>`. A class whose type declares no `new` throws TypeError (Illegal constructor), as a browser does.
//
// LEAN_BREAK=w9co-platform-globals: none of them; the read throws `<name> is not defined`, as before this lane.
import fs from 'node:fs';
import path from 'node:path';
import { ts } from '../../../common.mjs';
import { broken } from '../../../break.mjs';
import { render } from '../../fake.mjs';
import { HOST_ROWS } from '../../world.mjs';
import { guard } from '../../guard-state.mjs';

const LIB_DIR = path.dirname(ts.sys.getExecutingFilePath());
const DOM = path.join(LIB_DIR, 'lib.dom.d.ts');
const ES = 'lib.es2023.d.ts';

// name -> { kind: 'class', constructible } | { kind: 'object', type }, read once per process from the declaration file
let names = null;
export function platformNames() {
  if (names) return names;
  names = new Map();
  let text = ''; try { text = fs.readFileSync(DOM, 'utf8'); } catch { return names; }
  const interfaces = new Set([...text.matchAll(/^interface ([A-Za-z_$][\w$]*)\b/gm)].map((m) => m[1]));
  for (const m of text.matchAll(/^declare (?:var|let|const) ([A-Za-z_$][\w$]*): ([^\n]*)$/gm)) {
    const [, name, head] = m;
    const engine = Object.hasOwn(globalThis, name) || name in globalThis;
    if (engine && !engineObject(name, head)) continue; // the host engine's own class: the sandbox gives it
    if (head.trim() === '{') {
      const end = text.indexOf('\n};', m.index);
      const block = end < 0 ? '' : text.slice(m.index + m[0].length, end);
      const constructible = /^\s+new\(/m.test(block);
      if (constructible || /^\s+prototype: [A-Za-z_$][\w$]*;$/m.test(block)) names.set(name, { kind: 'class', constructible }); // a class, or a named constructor (`Image`: `new(): HTMLImageElement`)
      continue;
    }
    const t = /^([A-Za-z_$][\w$]*);$/.exec(head.trim()); // an object of a declared interface; `Window & typeof globalThis`, a union, a primitive, a type alias (`WindowProxy`, a handler) is not
    if (t && interfaces.has(t[1])) names.set(name, { kind: 'object', type: t[1] });
  }
  return names;
}
// (lane hs-world-globals, design/hs-world-globals.md) a host object of a declared interface the host engine holds too
// (Node's `navigator`): the sandbox hands no engine object on (design/lib-globals.md), so where lean's sandbox has no model
// of its own under the name (world.mjs HOST_ROWS: console, crypto, performance) it is the platform's typed object, as
// `document` is, held under a browser kind alone (exec/fakes/web/index.mjs). Before, the environment's untyped fake
// answered it (`global:navigator`), so a member read as a plain value (`navigator.userAgent`) was a handle no test
// restates. LEAN_BREAK=hs-world-globals-engine-objects: the engine's names stay out of the set, as before
function engineObject(name, head) {
  if (broken('hs-world-globals-engine-objects') || Object.hasOwn(HOST_ROWS, name)) return false;
  let v; try { v = globalThis[name]; } catch { return false; }
  return !!v && typeof v === 'object' && /^[A-Za-z_$][\w$]*;$/.test(head.trim());
}

// ----- the declared types, read lazily -----
let lib = null; // { checker, decls: name -> the declaration node of the global }
// (lane m-merge-lean, design/lib-outside-call.md) the build (a TypeScript program over two declaration files, about two
// seconds) never runs under a unit's guarded call: there the vm's watchdog, at the call's bound, could stop it half done,
// and the next build in the process met TypeScript's state as that stop left it ("lean's own code threw TypeError:
// Cannot read properties of undefined (reading 'flags')", about 1 % of runs of a pair alone). A call that needs it first,
// where its input can be run again, ends at once (LibOutsideCall), the input runs again on fresh environments after the
// build (run.mjs runInput, buildPlatformLib). Elsewhere it builds in place, as before. LEAN_BREAK=lib-outside-call: in
// place always, as before
export class LibOutsideCall extends Error { constructor() { super("lean's lib checker is built outside a unit's call: the input runs again"); this.name = 'LibOutsideCall'; } }
export const libBuiltUnderGuard = () => lib?.underGuard ?? null;
export function buildPlatformLib() { guard.libWanted = false; return libChecker(); }
function libChecker() {
  if (lib) return lib;
  if (guard.depth > 0 && guard.restartable > 0 && !broken('lib-outside-call')) { guard.libWanted = true; throw new LibOutsideCall(); }
  const underGuard = guard.depth > 0;
  // the two declaration files as the program's roots (a program with no root reads no lib; lib.dom.d.ts alone is a
  // no-default-lib file): about two seconds, once per process, on the first member a unit reads
  const program = ts.createProgram({ rootNames: [path.join(LIB_DIR, ES), DOM], options: { noEmit: true, types: [], skipLibCheck: true, target: ts.ScriptTarget.ES2022 } });
  const checker = program.getTypeChecker();
  const decls = new Map();
  const sf = program.getSourceFile(DOM) ?? program.getSourceFiles().find((f) => path.basename(f.fileName) === 'lib.dom.d.ts');
  for (const st of sf?.statements ?? []) if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) decls.set(d.name.text, d);
  lib = { checker, decls, underGuard };
  return lib;
}
const TF = ts.TypeFlags;
const PRIMITIVE_NAMES = new Set(Object.getOwnPropertyNames(Object.prototype));
const specCache = new WeakMap(); // a type -> its spec, per process (the checker's types are its own objects)
// a declared type as lean's spec (exec/spec.mjs's kinds): a host object's members read when first asked
function specOfType(t, depth = 0) {
  if (specCache.has(t)) return specCache.get(t);
  const s = specOfTypeInner(t, depth);
  specCache.set(t, s);
  return s;
}
function specOfTypeInner(t, depth) {
  const { checker } = libChecker();
  const f = t.flags;
  if (f & (TF.Any | TF.Unknown)) return { kind: 'opaque' };
  if (f & TF.Null) return { kind: 'null' };
  if (f & (TF.Undefined | TF.Void)) return { kind: 'undefined' };
  if (f & TF.StringLiteral || f & TF.NumberLiteral) return { kind: 'literal', values: [t.value] };
  if (f & TF.BooleanLiteral) return { kind: 'literal', values: [t.intrinsicName === 'true'] };
  if (f & TF.Boolean) return { kind: 'boolean' };
  if (f & (TF.String | TF.TemplateLiteral)) return { kind: 'string' };
  if (f & TF.Number) return { kind: 'number' };
  if (depth > 6) return { kind: 'opaque' };
  if (f & TF.Union) {
    const parts = t.types;
    if (parts.every((x) => x.flags & (TF.StringLiteral | TF.NumberLiteral | TF.BooleanLiteral))) return { kind: 'literal', values: parts.map((x) => (x.flags & TF.BooleanLiteral ? x.intrinsicName === 'true' : x.value)) };
    return { kind: 'union', options: parts.map((x) => specOfType(x, depth + 1)) };
  }
  if (f & (TF.Object | TF.Intersection)) {
    const calls = checker.getSignaturesOfType(t, ts.SignatureKind.Call);
    if (calls.length) return { kind: 'function', arity: calls[0].getParameters().length, returns: specOfType(calls[0].getReturnType(), depth + 1) };
    if (checker.isArrayType(t)) return { kind: 'array', of: specOfType(checker.getTypeArguments(t)[0], depth + 1) };
    return serviceOf(t, depth);
  }
  return { kind: 'opaque' };
}
// a host object's spec: a service whose members are read from the type when first asked
function serviceOf(t, depth) {
  const { checker } = libChecker();
  const memo = new Map();
  const memberSpec = (name) => {
    if (typeof name !== 'string' || PRIMITIVE_NAMES.has(name)) return undefined;
    if (memo.has(name)) return memo.get(name);
    memo.set(name, undefined); // a member whose type refers back to its holder reads the holder's spec, never loops
    const p = checker.getPropertyOfType(t, name);
    let s;
    if (p) {
      const pt = checker.getTypeOfSymbol(p);
      const sigs = checker.getSignaturesOfType(pt, ts.SignatureKind.Call);
      s = sigs.length ? { kind: 'method', returns: specOfType(sigs[0].getReturnType(), depth + 1) } : { kind: 'field', spec: specOfType(pt, depth + 1), optional: !!(p.flags & ts.SymbolFlags.Optional) };
    }
    memo.set(name, s);
    return s;
  };
  let keys = null;
  const members = new Proxy({}, {
    get: (o, k) => memberSpec(k),
    has: (o, k) => !!memberSpec(k),
    getOwnPropertyDescriptor: (o, k) => { const s = memberSpec(k); return s ? { value: s, writable: false, enumerable: true, configurable: true } : undefined; },
    ownKeys: () => (keys ??= checker.getPropertiesOfType(t).map((p) => p.name).filter((n) => !PRIMITIVE_NAMES.has(n))),
  });
  return { kind: 'service', name: checker.typeToString(t).slice(0, 40), members };
}
// the spec of a global's declared type, or of a class's instance type, or of its static side
function declaredSpec(name, side) {
  const { checker, decls } = libChecker();
  const d = decls.get(name); if (!d) return null;
  const t = checker.getTypeAtLocation(d.name);
  if (side === 'instance') { const n = checker.getSignaturesOfType(t, ts.SignatureKind.Construct)[0]; const proto = checker.getPropertyOfType(t, 'prototype'); const it = n ? n.getReturnType() : proto ? checker.getTypeOfSymbol(proto) : null; return it ? specOfType(it) : null; }
  return specOfType(t);
}
// a spec read when first asked: the sandbox is built before any member is read, and most units read none; one per name
// and side per process (a spec holds no environment)
const lazySpecs = new Map();
const lazySpec = (name, side) => { const k = `${side}:${name}`; if (!lazySpecs.has(k)) lazySpecs.set(k, makeLazySpec(name, side)); return lazySpecs.get(k); };
const makeLazySpec = (name, side) => {
  let s;
  const resolve = () => (s ??= declaredSpec(name, side) ?? { kind: 'opaque' });
  return { kind: 'service', name, members: new Proxy({}, {
    get: (o, k) => { const r = resolve(); return r.kind === 'service' ? r.members[k] : undefined; },
    has: (o, k) => { const r = resolve(); return r.kind === 'service' && k in r.members; },
    getOwnPropertyDescriptor: (o, k) => { const r = resolve(); return r.kind === 'service' ? Reflect.getOwnPropertyDescriptor(r.members, k) : undefined; },
    ownKeys: () => { const r = resolve(); return r.kind === 'service' ? Reflect.ownKeys(r.members) : []; },
  }) };
};

// ----- the values -----
// A host class: a real constructor the program may extend; its prototype answers the declared members of an instance.
// The sandbox holds some six hundred classes, made for every environment, so a class is a constructor and a prototype
// object alone. Every prototype object of an environment inherits from one member proxy, and every constructor from one
// static proxy; each trap finds the class on the receiver's prototype chain (`classOf`). A class's path and specs hold
// no environment: one record per name per process
const classRecords = new Map();
const classRecord = (name) => { let c = classRecords.get(name); if (!c) classRecords.set(name, c = { name, at: `global:${name}`, instance: lazySpec(name, 'instance'), statics: lazySpec(name, 'static') }); return c; };
function classTraps(env) {
  const classOf = new WeakMap(); // a prototype object or a constructor of this environment -> its class record
  const handles = new WeakMap(); // an instance -> its handle's path
  const classFrom = (o) => { for (let k = 0; o && k < 64; k++, o = Object.getPrototypeOf(o)) { const c = classOf.get(o); if (c) return { c, at: o }; } return null; };
  const answer = (path, m) => env.typed(path, m.kind === 'method' ? m : m.spec, m.optional);
  // a member the instance type declares and the program does not hold (its own class's members are found before the proxy)
  const declared = (found, prop) => found && typeof prop === 'string' && Object.hasOwn(found.c.instance.members, prop);
  const handleOf = (found, receiver) => handles.get(receiver) ?? `${found.c.at}.prototype`;
  const members = new Proxy({}, {
    get(t, prop, receiver) { const f = classFrom(receiver); if (!declared(f, prop)) return Reflect.get(t, prop, receiver); const base = handleOf(f, receiver); env.record('get', `${base}.${prop}`); return answer(`${base}.${prop}`, f.c.instance.members[prop]); },
    set(t, prop, value, receiver) { const f = classFrom(receiver); if (declared(f, prop)) env.record('set', `${handleOf(f, receiver)}.${prop}`, [render(value)]); return Reflect.defineProperty(receiver, prop, { value, writable: true, enumerable: true, configurable: true }); },
  });
  const statics = new Proxy(Function.prototype, {
    get(t, prop, receiver) {
      const f = typeof prop === 'string' && !(prop in Function.prototype) ? classFrom(receiver) : null;
      if (!f || !Object.hasOwn(f.c.statics.members, prop)) return Reflect.get(t, prop, receiver);
      env.record('get', `${f.c.at}.${prop}`);
      return answer(`${f.c.at}.${prop}`, f.c.statics.members[prop]);
    },
  });
  return { classOf, handles, members, statics };
}
let platformSets = 0; // LEAN_TEST_INJECT=platform-crash-parent (tests/lean-throw.mjs): every platform construction in the environments built first of each pair (the parent's: mountSides builds the parent's environment before the candidate's) crashes inside lean's code, as lean's checker did in one process (design/lean-throw.md)
function platformClass(env, traps, name, constructible) {
  const c = classRecord(name), at = c.at;
  const C = function (...args) {
    if (env.__leanInjectCrash) libChecker().checker.getDeclaredTypeOfSymbol(undefined); // the crash lean's checker had: inside vendor/typescript
    if (!new.target) throw new TypeError(`Failed to construct '${name}': Please use the 'new' operator, this DOM object constructor cannot be called as a function.`);
    if (!constructible) throw new TypeError('Illegal constructor');
    env.record('new', at, args.map((x) => render(x)));
    const k = (env.calls.get(at) ?? 0) + 1; env.calls.set(at, k);
    traps.handles.set(this, `new ${at}#${k}`);
  };
  Object.defineProperty(C, 'name', { value: name });
  C.prototype = Object.create(traps.members, { constructor: { value: C, writable: true, configurable: true } });
  Object.setPrototypeOf(C, traps.statics);
  traps.classOf.set(C.prototype, c); traps.classOf.set(C, c);
  return C;
}

// global name -> the value lane B's sandbox holds under it (index.mjs GLOBAL_SETS)
export function platformGlobals(env) {
  if (broken('w9co-platform-globals')) return {};
  const out = {}, traps = classTraps(env);
  if (process.env.LEAN_TEST_INJECT === 'platform-crash-parent') env.__leanInjectCrash = (platformSets++ % 2) === 0;
  for (const [name, d] of platformNames()) out[name] = d.kind === 'class' ? platformClass(env, traps, name, d.constructible) : env.fake(`global:${name}`, lazySpec(name, 'value'));
  return out;
}
// whether lane B answers the name with this set's typed fake, its every read on the trace (new-unit.mjs: a use of it
// that traps is a request a run records, as a package binding's is)
export const platformAnswered = (name) => !broken('w9co-platform-globals') && platformNames().get(name)?.kind === 'object';
// the members the declaration file gives a platform global (side 'value': an object's; 'instance', 'static': a class's),
// as lane B answers them (conformance/fakes.mjs, the platform family)
export const platformDeclared = (name, side) => Reflect.ownKeys(lazySpec(name, side).members);
// (lane hs-world-globals, design/hs-world-globals.md) a member of a platform object whose declared type is a primitive
// (`navigator.userAgent: string`, `document.title`, `screen.width: number`, `navigator.onLine: boolean`), read as a
// value at load or at run (`get global:<object>.<member>`): lean's answer is a drawn primitive of that type, which a test
// restates by defining the member on the runner's own object before the read (new-test.mjs stubsOf `member`), as a host
// global's modelled member is (world.mjs memberStub, lane w9cs). A method, an object, a function-typed handler or a
// member the type does not declare is none. LEAN_BREAK=hs-world-globals-member: no member is one, as before
const PRIMITIVE_SPECS = new Set(['string', 'number', 'boolean', 'literal', 'null', 'undefined']);
const primitiveSpec = (s) => !!s && (PRIMITIVE_SPECS.has(s.kind) || (s.kind === 'union' && s.options.every(primitiveSpec)));
export function platformMember(a) {
  if (broken('hs-world-globals-member') || broken('w9co-platform-globals') || a?.op !== 'get' || typeof a.path !== 'string') return null;
  const m = /^global:([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)$/.exec(a.path);
  if (!m || !platformAnswered(m[1])) return null;
  const s = lazySpec(m[1], 'value').members[m[2]];
  return s?.kind === 'field' && primitiveSpec(s.spec) ? { kind: 'member', global: m[1], member: m[2], op: 'get' } : null;
}
// whether this process has built the checker over lib.dom.d.ts (tests: the cost of a unit that reads no member)
export const platformCheckerBuilt = () => lib !== null;
