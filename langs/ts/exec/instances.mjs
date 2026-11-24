// The instance draws (design/w9bf-reach-limits.md, lane w9bf): a function that tests one of its parameters (or a field of
// one, `({ event }) => event instanceof KeyboardEvent`) against a class reaches the instance side of that test only when
// it is handed an object whose prototype chain holds the class's prototype. Lane B's draws are plain records, fakes and
// primitives, so before this the test was false on every input: the unit's own parameter on its inputs, a callback lean
// drives on its drive calls. This file reads the tests from the function's own text (syntax only, both versions alike)
// and makes such an object from what was drawn: its own fields kept, its prototype the class's, each field the function
// reads off it and the draw left absent drawn as a drive argument's field is (fake.mjs drawn, by the seed and the path).
// The class is the module's own value of the name the test writes (a local class, an import, a global), read once the
// module has loaded (classShim). A class the default libs declare and the sandbox lacks (a DOM event class under Node) is
// a stand-in class of that name on the sandbox global, so the test runs instead of throwing a ReferenceError: the unit's
// host (a browser) has the class. LEAN_BREAK=reach-instanceof: none of this
import { ts } from '../common.mjs';
import { broken } from '../break.mjs';
import { types as utilTypes } from 'node:util';
import fs from 'node:fs';
import vm from 'node:vm';
// (m-merge-lean, design/guard-targets.md) the counted table of runtime constructors (runtime-instances.json): a class a
// guard tests with `instanceof` that the table names is built for real in the side's realm (its maker evaluated there).
// A project class whose constructor declares no parameter is built by its own constructor. Every other class is an
// object of its prototype, said as a fake (env.instancesMade). LEAN_BREAK=guard-instances: as before
const RUNTIME_INSTANCES = (() => { try { return JSON.parse(fs.readFileSync(new URL('./runtime-instances.json', import.meta.url), 'utf8')).classes ?? {}; } catch { return {}; } })();
export const runtimeInstanceNames = () => Object.keys(RUNTIME_INSTANCES).sort();
function tableInstance(env, C, name) {
  if (broken('guard-instances') || !Object.hasOwn(RUNTIME_INSTANCES, name) || !env.ctx) return null;
  try { const v = vm.runInContext(`(${RUNTIME_INSTANCES[name].make})`, env.ctx); return v && (typeof v === 'object' || typeof v === 'function') && v instanceof C ? v : null; } catch { return null; }
}
function ownConstructed(C) {
  if (broken('guard-instances') || nativeCode(C) || C.length !== 0) return null; // a constructor that asks for arguments: not built from nothing
  try { const v = Reflect.construct(C, []); return v && typeof v === 'object' && v instanceof C ? v : null; } catch { return null; }
}

export const INSTANCE_BREAK = 'reach-instanceof';
const SHIM_KEY = '__lean_classes';
// the text of a class operand the shim can read back at the module's top level: a name or a chain of names
const operandText = (e) => { while (ts.isParenthesizedExpression(e)) e = e.expression; if (ts.isIdentifier(e)) return e.text; if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) { const r = operandText(e.expression); return r ? `${r}.${e.name.text}` : null; } return null; };
const isInstanceOf = (n) => ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword;

// every class operand of an `instanceof` in a module's emitted text, as the shim reads it back
export function classOperands(text) {
  const out = new Set();
  // (lane m-hard-survivors-one-argument-fix, design/one-argument.md "the same step on both sides") every class the module
  // declares at its top level is read back too: a class only the OTHER side tests with instanceof (its module declares it,
  // this side never tests it) is found here by the same name, so the instance draw makes it on both sides.
  // LEAN_BREAK=one-argument-same-step: the module's own instanceof operands alone, as before
  const declared = !broken('one-argument-same-step') && /\bclass\b/.test(text);
  if (!text.includes('instanceof') && !declared) return [];
  const sf = ts.createSourceFile('m.js', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const walk = (n) => { if (isInstanceOf(n)) { const t = operandText(n.right); if (t && t.length < 200) out.add(t); } ts.forEachChild(n, walk); };
  walk(sf);
  if (declared) for (const s of sf.statements) {
    if (ts.isClassDeclaration(s) && s.name) out.add(s.name.text);
    else if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer && ts.isClassExpression(d.initializer)) out.add(d.name.text);
  }
  return [...out].slice(0, 64);
}
// the module's values of those operands, read at the end of its evaluation (each read alone: an absent name is undefined)
export function classShim(text) {
  const names = classOperands(text); if (!names.length) return '';
  return `\n;try { Object.defineProperty(module.exports, ${JSON.stringify(SHIM_KEY)}, { enumerable: false, configurable: true, value: { ${names.map((n) => `${JSON.stringify(n)}: (() => { try { return ${n}; } catch (e) { return undefined; } })()`).join(', ')} } }); } catch (e) {}\n`;
}
export const moduleClasses = (exportsObj) => { try { return (exportsObj && exportsObj[SHIM_KEY]) || null; } catch { return null; } };

// The tests of one function: [{ param, path, cls, reads }], `param` the parameter's place, `path` the fields from it to
// the tested value (a destructured field is one step), `cls` the operand's text, `reads` the fields the function reads
// off the tested value. Read from the function's own node; a parameter rebound in the body is still read as handed
export function instanceTests(fn) {
  if (!fn || !fn.parameters || !fn.body) return [];
  const roots = new Map(); // a binding name -> { param, path }
  fn.parameters.forEach((p, k) => {
    const bindAt = (name, path) => {
      if (ts.isIdentifier(name)) { roots.set(name.text, { param: k, path }); return; }
      if (ts.isObjectBindingPattern(name)) for (const el of name.elements) {
        if (el.dotDotDotToken) continue;
        const key = el.propertyName ? (ts.isIdentifier(el.propertyName) || ts.isStringLiteral(el.propertyName) ? el.propertyName.text : null) : (ts.isIdentifier(el.name) ? el.name.text : null);
        if (key != null && path.length < 4) bindAt(el.name, [...path, key]);
      }
    };
    bindAt(p.name, []);
  });
  if (!roots.size) return [];
  const chainOf = (e) => { // the root and the fields of a read `a.b.c`, or null
    while (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e)) e = e.expression;
    if (ts.isIdentifier(e)) { const r = roots.get(e.text); return r ? { ...r, path: [...r.path] } : null; }
    if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) { const c = chainOf(e.expression); if (c && c.path.length < 6) c.path.push(e.name.text); return c; }
    return null;
  };
  const tests = [], reads = [];
  const walk = (n) => {
    if (isInstanceOf(n)) { const c = chainOf(n.left), t = operandText(n.right); if (c && t) tests.push({ param: c.param, path: c.path, cls: t }); }
    if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.name)) { const c = chainOf(n.expression); if (c) reads.push({ ...c, field: n.name.text, called: ts.isCallExpression(n.parent) && n.parent.expression === n && !n.parent.questionDotToken }); }
    ts.forEachChild(n, walk);
  };
  walk(fn.body);
  const key = (x) => `${x.param}|${x.path.join('.')}`;
  const seen = new Set(), out = [];
  for (const t of tests) {
    const k = `${key(t)}|${t.cls}`; if (seen.has(k)) continue; seen.add(k);
    const mine = reads.filter((r) => key(r) === key(t)), fields = [...new Set(mine.map((r) => r.field))].slice(0, 16);
    out.push({ ...t, reads: fields, calls: fields.filter((f) => mine.every((r) => r.field !== f || r.called)) }); // calls: a field the function only calls (`x.f()`, not `x.f?.()`, never read otherwise)
  }
  return out.slice(0, 8);
}
// the tests of a function value, from its own text (a function lean drives: its source is the loader's emit)
const byFunction = new WeakMap();
export function instanceTestsOf(fn) {
  if (typeof fn !== 'function') return [];
  if (byFunction.has(fn)) return byFunction.get(fn);
  let out = [];
  try {
    const text = Function.prototype.toString.call(fn);
    if (text.includes('instanceof') && text.length < 200000) {
      const sf = ts.createSourceFile('f.js', `(${text})`, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
      const first = sf.statements[0];
      let e = first && ts.isExpressionStatement(first) ? first.expression : null;
      while (e && ts.isParenthesizedExpression(e)) e = e.expression;
      if (e && (ts.isArrowFunction(e) || ts.isFunctionExpression(e))) out = instanceTests(e);
      else if (text.length < 200000) { // a method's text (`m(a) { ... }`): read it as an object literal's member
        const sf2 = ts.createSourceFile('m.js', `({${text}})`, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
        let o = sf2.statements[0] && ts.isExpressionStatement(sf2.statements[0]) ? sf2.statements[0].expression : null;
        while (o && ts.isParenthesizedExpression(o)) o = o.expression;
        const m = o && ts.isObjectLiteralExpression(o) ? o.properties[0] : null;
        if (m && ts.isMethodDeclaration(m)) out = instanceTests(m);
      }
    }
  } catch { out = []; }
  byFunction.set(fn, out);
  return out;
}

// the class an operand names on one side: the module's value, else the sandbox global's
export function classFor(env, cls) {
  const v = env.instanceClasses?.[cls];
  if (typeof v === 'function' && v.prototype && typeof v.prototype === 'object' && !v.__isFake) return v;
  try { const g = env.ctx && !cls.includes('.') ? env.ctxGlobal?.[cls] : undefined; if (typeof g === 'function' && g.prototype && !g.__isFake) return g; } catch { /* a getter of the global */ }
  return null;
}
// a stand-in class for each operand the default libs declare and the side's global lacks, set before the unit runs
export function standIns(env, ctxGlobal, classes, libNames, runInContext) {
  if (broken(INSTANCE_BREAK) || !classes) return [];
  const made = [];
  for (const [name, v] of Object.entries(classes)) {
    if (v !== undefined || name.includes('.') || !/^[A-Za-z_$][\w$]*$/.test(name) || !libNames.has(name) || Object.prototype.hasOwnProperty.call(ctxGlobal, name)) continue;
    try { ctxGlobal[name] = runInContext(`(class ${name} {})`); classes[name] = ctxGlobal[name]; made.push(name); } catch { /* a name the context refuses */ }
  }
  return made;
}
const isPlainObject = (v) => !!v && typeof v === 'object' && !v.__isFake && !Array.isArray(v) && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null || Object.getPrototypeOf(Object.getPrototypeOf(v)) === null);
// The values of `args` at each test's place made instances of its class, in place; `at(k, path)` names a field's draw
// path (fake.mjs drawn). A holder on the way that is no object becomes one (`{ event }` handed a primitive). Answers
// whether any value was made one
// A field filled here is drawn before the function runs, so no statement of it is running: the fill answers by the
// function's own text, not by the statement fake.mjs calledHere reads (which still holds whatever ran last, the unit's
// return or the module's load). A field the function only calls is a handle, as lane w9bd answers a member the running
// statement calls (fake.mjs calledHere, fake-callable-member); one it reads is drawn as a drive argument's field is
// (design/w9bu-merge.md). LEAN_BREAK=w9bu-instance-fills: the field drawn as any lazy read, by the statement that ran last
const fill = (env, path, called) => broken('w9bu-instance-fills') ? env.drawn(path) : called && !broken('fake-callable-member') ? env.fake(path) : env.drawn(path, false);
// (lane w9ep, design/w9ep-fake-fidelity.md) An instance of a class whose instances hold internal slots (a Map, a Set,
// their weak kinds, a Date, a RegExp, a Promise, a typed array, a buffer, a data view, a boxed primitive, and a class of
// the program extending one) is made by the nearest native constructor on its chain, with the class as `new.target`
// (its own constructor never runs, as a plain object made one by its prototype runs none): an object of that prototype
// alone holds no slot, and every method of the builtin refuses it (`Method Set.prototype.values called on incompatible
// receiver`), where a real instance never does. The drawn object's own fields are kept on it. Null for a class with no
// such ancestor (the plain object made one by its prototype, as before). LEAN_BREAK=w9ep-slotted-instance: every class so
const SLOT_TYPES = ['isMap', 'isSet', 'isWeakMap', 'isWeakSet', 'isDate', 'isRegExp', 'isPromise', 'isTypedArray', 'isArrayBuffer', 'isSharedArrayBuffer', 'isDataView', 'isBoxedPrimitive'];
const nativeCode = (f) => { try { return /\{\s*\[native code\]\s*\}\s*$/.test(Function.prototype.toString.call(f)); } catch { return false; } };
function slottedInstance(C, drawn) {
  if (broken('w9ep-slotted-instance')) return null;
  let N = C; for (let i = 0; N && i < 32 && !nativeCode(N); i++) { try { N = Object.getPrototypeOf(N); } catch { return null; } }
  if (typeof N !== 'function' || N === Function.prototype) return null;
  let v; try { v = Reflect.construct(N, [], C); } catch { return null; }
  if (!v || (typeof v !== 'object' && typeof v !== 'function') || !SLOT_TYPES.some((k) => utilTypes[k](v))) return null;
  if (isPlainObject(drawn)) for (const k of Object.keys(drawn)) { try { Object.defineProperty(v, k, { value: drawn[k], writable: true, enumerable: true, configurable: true }); } catch { /* a field the instance refuses */ } }
  return v;
}
// (lane m-hard-survivors-class-identity, design/class-identity.md, build B) an instance of a BUILTIN class whose values hold
// engine state the prototype alone gives none of (an array's length, an error's data, a function's call, and the slotted
// kinds above) is a real value made by the class's own maker, with the drawn content: a drawn value that already is one of
// the class is kept as drawn; an array gets the drawn elements, a Map or a Set the drawn iterable, a Date the drawn number
// or string, an error the drawn string as its message, a Promise the drawn value resolved. Before, an Array, an error class and Function were made objects
// of their prototype (`{ length: 0 }` for a drawn `[347]`). A class of the program keeps the way above. Null for no
// builtin. LEAN_BREAK=builtin-draw: as before
const contentArgs = (N, drawn) => {
  if (N === Array || N.name === 'Array') return [];
  if (/^(Map|Set|WeakMap|WeakSet)$/.test(N.name)) return drawn != null && typeof drawn === 'object' && typeof drawn[Symbol.iterator] === 'function' ? [drawn] : [];
  if (N.name === 'Date') return typeof drawn === 'number' || typeof drawn === 'string' ? [drawn] : [];
  if (/Error$/.test(N.name)) return typeof drawn === 'string' ? [drawn] : [];
  if (N.name === 'Promise') return [(resolve) => resolve(drawn)];
  return [];
};
function realInstance(C, drawn) {
  if (broken('builtin-draw')) return null;
  try { if (drawn !== null && (typeof drawn === 'object' || typeof drawn === 'function') && !drawn.__isFake && drawn instanceof C) return drawn; } catch { /* a class whose instance test throws */ }
  let N = C; for (let i = 0; N && i < 32 && !nativeCode(N); i++) { try { N = Object.getPrototypeOf(N); } catch { return null; } }
  if (typeof N !== 'function' || N === Function.prototype || N === Object || N.name === 'Object') return null;
  let v; try { v = Reflect.construct(N, contentArgs(N, drawn), C); } catch { try { v = Reflect.construct(N, [], C); } catch { return null; } }
  if (!v || (typeof v !== 'object' && typeof v !== 'function')) return null;
  const isArr = Array.isArray(v);
  if (!(isArr || utilTypes.isNativeError(v) || typeof v === 'function' || SLOT_TYPES.some((k) => utilTypes[k](v)))) return null;
  if (isArr && Array.isArray(drawn)) for (let i = 0; i < drawn.length && i < 256; i++) v[i] = drawn[i];
  if (isPlainObject(drawn)) for (const k of Object.keys(drawn)) { try { Object.defineProperty(v, k, { value: drawn[k], writable: true, enumerable: true, configurable: true }); } catch { /* a field the instance refuses */ } }
  return v;
}
// (build B) the tests of both sides, each once: one input is one argument on both sides, whichever side tests it
// a class only the other side's tests name: this side's module export of that name, kept beside the shim's classes (the
// shim names only this file's own instanceof operands); a class this side neither tests nor exports stays unmade here
export function otherSideClasses(env, exportsObj, other) {
  if (broken('builtin-draw') || !Array.isArray(other)) return;
  for (const t of other) { if (classFor(env, t.cls)) continue; let v; try { v = exportsObj?.[t.cls]; } catch { v = undefined; } if (typeof v === 'function' && v.prototype && typeof v.prototype === 'object' && !v.__isFake) env.instanceClasses = { ...(env.instanceClasses ?? {}), [t.cls]: v }; }
}
export function bothSidesTests(own, other) {
  if (broken('builtin-draw') || !Array.isArray(other) || !other.length) return own;
  const key = (t) => `${t.param}|${t.path.join('.')}|${t.cls}`, seen = new Set(own.map(key));
  // (lane m-hard-survivors-one-argument) a test both sides make fills the union of both sides' reads: a field is only
  // called when every side that reads it only calls it. LEAN_BREAK=one-argument: each side's own reads
  const merged = broken('one-argument') ? own : own.map((t) => { const o = other.find((x) => key(x) === key(t)); if (!o) return t; const reads = [...new Set([...t.reads, ...o.reads])].slice(0, 16); const onlyCalled = (s, f) => !s.reads.includes(f) || (s.calls ?? []).includes(f); return { ...t, reads, calls: reads.filter((f) => onlyCalled(t, f) && onlyCalled(o, f)) }; });
  return [...merged, ...other.filter((t) => !seen.has(key(t)))];
}
export function giveInstances(env, args, tests, at) {
  if (broken(INSTANCE_BREAK) || !tests.length || !Array.isArray(args)) return false;
  let any = false;
  for (const t of tests) {
    const C = classFor(env, t.cls); if (!C || t.param >= args.length) continue;
    let holder = args, key = t.param;
    let ok = true;
    for (const f of t.path) { let h = holder[key]; if (!isPlainObject(h)) { h = {}; try { holder[key] = h; } catch { ok = false; break; } } holder = h; key = f; }
    if (!ok) continue;
    const drawn = holder[key];
    try {
      const table = tableInstance(env, C, t.cls), built = table ? null : ownConstructed(C);
      const real = table ?? built ?? realInstance(C, drawn), v = real ?? slottedInstance(C, drawn) ?? (isPlainObject(drawn) ? drawn : {});
      if (!broken('guard-instances')) (env.instancesMade ??= []).push({ cls: t.cls, how: table ? 'runtime table' : built ? 'its own constructor' : real ? 'a real builtin' : 'an object of its prototype (a fake)' });
      if (Object.getPrototypeOf(v) !== C.prototype) Object.setPrototypeOf(v, C.prototype);
      for (const f of t.reads) if (!Object.prototype.hasOwnProperty.call(v, f) && !(real && f in v)) { /* (build B) a real builtin keeps its class's members */ const d = fill(env, at(t, f), (t.calls ?? []).includes(f)); Object.defineProperty(v, f, { value: d, writable: true, enumerable: true, configurable: true }); }
      holder[key] = v; any = true;
    } catch { /* a class whose prototype refuses (a frozen chain) */ }
  }
  return any;
}
// the inputs of a unit that carry instances: every other generated input, the odd ones (the even ones keep the plain
// draw, so the other side of each test runs too)
export const instanceInput = (i) => i % 2 === 1;

// (lane hs-constructed-receiver, design/hs-constructed-receiver.md) The constructed state a method reads. Lane B's
// receiver of a class method is an object of the class's prototype whose every field the world answers (run.mjs
// pickUnit): the constructor never runs. State only the constructor builds is then never there, on any input and on both
// sides alike: a module `let` that only the constructor (or a method it calls) assigns (a lookup table filled once,
// `if (initialized === false) this._init()`), or a field it alone assigns a value it builds itself (`this.cache = {}`,
// `this.state = new State(this)`), so a method that reads it throws there, at its first read, whatever it is handed.
// Read from the class's own text (syntax only, both versions alike):
//   the constructor's code: its body, the initializers of the class's instance fields, and the methods it calls as
//     `this.m(...)`, transitively (a function nested in them runs later, so it is no part of it)
//   a binding: a module-level `let` or `var` assigned in the constructor's code and in no other function and no
//     top-level statement of the file (its declaration's initializer is the module's own)
//   a field: `this.f = …` in the constructor's code, assigned by no other method of the class, its value reading none of
//     the parameters or locals of the function that assigns it and no other field (`this.gl = backend.gl`, and
//     `const { getFallback } = parameters; this._getFallback = getFallback`, are handed, not built)
//   the reads: the unit's own body and the functions it calls, `this.m(...)` of the class and a top-level function of
//     the file by name, transitively; a `this.f` read and a name read that is no declaration of its own, where the
//     function trips over its absence (derefs: a member or element read of it, a call of it, a for-of over it)
// Null unless the reads meet a binding or a field so built. Otherwise { fields, bindings, reads, params }: the fields the
// construction keeps (every other field of the instance stays the world's), the bindings, what the unit reads of them,
// and the constructor's declared parameters (`params`, filled by spec.mjs). LEAN_BREAK=hs-constructed-receiver: null
export const CONSTRUCTED_BREAK = 'hs-constructed-receiver';
export const PUBLIC_STATE_BREAK = 'hs-public-state'; // (lane m-hard-ask-public-state)
const fnLike = (n) => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n) || ts.isMethodDeclaration(n) || ts.isConstructorDeclaration(n) || ts.isAccessor(n);
const unwrapE = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isTypeAssertionExpression(e) || ts.isSatisfiesExpression?.(e))) e = e.expression; return e; };
const isAssignOp = (k) => k >= ts.SyntaxKind.FirstAssignment && k <= ts.SyntaxKind.LastAssignment;
const thisMember = (e) => { e = unwrapE(e); return e && ts.isPropertyAccessExpression(e) && unwrapE(e.expression).kind === ts.SyntaxKind.ThisKeyword && ts.isIdentifier(e.name) ? e.name.text : null; };
// the targets an expression writes: a name or `this.f`, through a destructuring assignment's elements
function writtenBy(n, out) {
  if (ts.isBinaryExpression(n) && isAssignOp(n.operatorToken.kind)) targetsOf(n.left, out, n.operatorToken.kind === ts.SyntaxKind.EqualsToken ? n.right : null);
  else if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) targetsOf(n.operand, out, null);
}
function targetsOf(t, out, value) {
  t = unwrapE(t);
  if (!t) return;
  if (ts.isIdentifier(t)) out.push({ name: t.text, value });
  else if (thisMember(t)) out.push({ field: thisMember(t), value });
  else if (ts.isObjectLiteralExpression(t)) for (const p of t.properties) targetsOf(ts.isPropertyAssignment(p) ? p.initializer : ts.isShorthandPropertyAssignment(p) ? p.name : ts.isSpreadAssignment(p) ? p.expression : null, out, null);
  else if (ts.isArrayLiteralExpression(t)) for (const el of t.elements) targetsOf(ts.isSpreadElement(el) ? el.expression : el, out, null);
  else if (ts.isBinaryExpression(t) && t.operatorToken.kind === ts.SyntaxKind.EqualsToken) targetsOf(t.left, out, null); // a default in a destructuring
}
// the names a function declares in its own scope (parameters, locals, nested declarations): a read of one is no read of a binding
const declaredMemo = new WeakMap();
function declaredIn(fn) {
  if (declaredMemo.has(fn)) return declaredMemo.get(fn);
  const out = new Set(); declaredMemo.set(fn, out);
  const bind = (b) => { if (!b) return; if (ts.isIdentifier(b)) out.add(b.text); else if (ts.isObjectBindingPattern(b) || ts.isArrayBindingPattern(b)) for (const el of b.elements) if (!ts.isOmittedExpression(el)) bind(el.name); };
  for (const p of fn.parameters ?? []) bind(p.name);
  const walk = (n) => { if (ts.isVariableDeclaration(n)) bind(n.name); else if ((ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n)) && n.name) out.add(n.name.text); if (n !== fn && fnLike(n)) { if (n.name && ts.isIdentifier(n.name) && !ts.isMethodDeclaration(n)) out.add(n.name.text); return; } ts.forEachChild(n, walk); };
  if (fn.body) walk(fn.body);
  return out;
}
// a read the unit trips over when the value is absent: a member or an element of it read, it called, a for-of over it
// (`table[k]`, `this.cache.get(k)`); a read handed on as an argument or stored is no such read (an absent value flows on)
const derefs = (n) => {
  let e = n; while (e.parent && (ts.isParenthesizedExpression(e.parent) || ts.isNonNullExpression(e.parent) || ts.isAsExpression(e.parent))) e = e.parent;
  const up = e.parent;
  if (!up) return false;
  if ((ts.isPropertyAccessExpression(up) || ts.isElementAccessExpression(up)) && up.expression === e && !up.questionDotToken) return true;
  if (ts.isCallExpression(up) && up.expression === e && !up.questionDotToken) return true;
  if (ts.isForOfStatement(up) && up.expression === e) return true;
  return false;
};
export function constructedState(sf, cls, unitNode) {
  if (broken(CONSTRUCTED_BREAK) || !sf || !cls || !unitNode) return null;
  const methods = new Map(); let ctor = null; const inits = [];
  for (const m of cls.members) {
    if (m.modifiers?.some((x) => x.kind === ts.SyntaxKind.StaticKeyword)) continue;
    if (ts.isConstructorDeclaration(m) && m.body) ctor = m;
    else if (ts.isMethodDeclaration(m) && m.body && m.name && (ts.isIdentifier(m.name) || ts.isStringLiteral(m.name))) methods.set(m.name.text, m);
    else if (ts.isPropertyDeclaration(m) && m.initializer && m.name && ts.isIdentifier(m.name)) inits.push(m);
  }
  if (!ctor && !inits.length) return null;
  // the constructor's code: the constructor and the methods it calls as `this.m(...)`, transitively
  const ctorFns = new Set(ctor ? [ctor] : []);
  const callsOf = (fn) => { const out = []; const walk = (n) => { if (n !== fn && fnLike(n)) return; if (ts.isCallExpression(n)) { const m = thisMember(n.expression); if (m && methods.has(m)) out.push(methods.get(m)); } ts.forEachChild(n, walk); }; if (fn.body) walk(fn.body); return out; };
  for (const q = [...ctorFns]; q.length; ) for (const g of callsOf(q.shift())) if (!ctorFns.has(g)) { ctorFns.add(g); q.push(g); }
  // the module's reassignable bindings
  const lets = new Set();
  for (const st of sf.statements) if (ts.isVariableStatement(st) && !(st.declarationList.flags & ts.NodeFlags.Const) && !(st.declarationList.flags & ts.NodeFlags.Using)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) lets.add(d.name.text);
  // every write of the file, by the function it runs in (the nearest enclosing function; an arrow keeps its function's `this`, not its time)
  const ctorBind = new Set(), otherBind = new Set(), ctorField = new Map(), otherField = new Set();
  const handedIn = (fn, value) => { // a value read from the assigning function's parameters or locals (`const { x } = options`), or from another field
    if (!value) return true;
    const names = fn ? declaredIn(fn) : new Set();
    let handed = false;
    const walk = (n) => { if (handed) return; if (ts.isIdentifier(n) && (names.has(n.text) || n.text === 'arguments') && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)) handed = true; else if (thisMember(n) && !(ts.isCallExpression(n.parent) && n.parent.expression === n)) handed = true; else ts.forEachChild(n, walk); };
    walk(value);
    return handed;
  };
  const visit = (n, fn) => {
    const here = fnLike(n) ? n : fn;
    const out = []; writtenBy(n, out);
    for (const w of out) {
      const inCtor = !!here && ctorFns.has(here);
      if (w.name !== undefined && lets.has(w.name)) { if (here && declaredIn(here).has(w.name)) continue; (inCtor ? ctorBind : otherBind).add(w.name); }
      else if (w.field !== undefined) { if (inCtor) { const v = ctorField.get(w.field) ?? []; v.push({ fn: here, value: w.value }); ctorField.set(w.field, v); } else otherField.add(w.field); }
    }
    ts.forEachChild(n, (c) => visit(c, ts.isClassLike(c) && c !== cls ? null : here));
  };
  visit(sf, null);
  for (const p of inits) { const v = ctorField.get(p.name.text) ?? []; v.push({ fn: null, value: p.initializer }); ctorField.set(p.name.text, v); }
  const bindings = [...ctorBind].filter((b) => !otherBind.has(b));
  const fields = [...ctorField].filter(([f, ws]) => !otherField.has(f) && !methods.has(f) && ws.every((w) => !handedIn(w.fn, w.value))).map(([f]) => f);
  if (!bindings.length && !fields.length) return null;
  // the reads of the unit and of the functions it calls, transitively
  const top = new Map(); for (const st of sf.statements) if (ts.isFunctionDeclaration(st) && st.name && st.body) top.set(st.name.text, st);
  const want = new Set([...bindings.map((b) => `b:${b}`), ...fields.map((f) => `f:${f}`)]), reads = new Set();
  const seen = new Set(), queue = [unitNode];
  while (queue.length && seen.size < 64) {
    const fn = queue.shift(); if (seen.has(fn)) continue; seen.add(fn);
    const own = declaredIn(fn);
    const walk = (n) => {
      if (ts.isCallExpression(n)) { const e = unwrapE(n.expression), m = thisMember(e); if (m && methods.has(m)) queue.push(methods.get(m)); else if (e && ts.isIdentifier(e) && top.has(e.text) && !own.has(e.text)) queue.push(top.get(e.text)); }
      const f = thisMember(n);
      if (f && want.has(`f:${f}`) && derefs(n)) reads.add(`this.${f}`);
      if (ts.isIdentifier(n) && want.has(`b:${n.text}`) && !own.has(n.text) && derefs(n)) reads.add(n.text);
      ts.forEachChild(n, walk);
    };
    if (fn.body) walk(fn.body);
  }
  if (!reads.size) return null;
  // (lane m-hard-ask-public-state, design/hs-public-state.md) the kept fields a caller can write: a field declared with no
  // private or protected modifier, or one only `this.f = ...` makes (no declaration, every JavaScript field). Any code
  // holding the instance may set or fill such a field between the construction and the call, so its constructor's value
  // is one state of many: the receiver keeps it on every other draw, and the world answers it on the others (run.mjs
  // constructedReceiver). LEAN_BREAK=hs-public-state: none, every kept field the constructor's on every draw, as before
  const declared = new Map(cls.members.filter((m) => ts.isPropertyDeclaration(m) && m.name && ts.isIdentifier(m.name)).map((m) => [m.name.text, m]));
  const closed = (f) => !!declared.get(f)?.modifiers?.some((x) => x.kind === ts.SyntaxKind.PrivateKeyword || x.kind === ts.SyntaxKind.ProtectedKeyword);
  const open = broken(PUBLIC_STATE_BREAK) ? [] : fields.filter((f) => !closed(f) && reads.has(`this.${f}`));
  return { fields: fields.sort(), bindings: bindings.sort(), reads: [...reads].sort(), open: open.sort() };
}
