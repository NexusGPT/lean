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

export const INSTANCE_BREAK = 'reach-instanceof';
const SHIM_KEY = '__lean_classes';
// the text of a class operand the shim can read back at the module's top level: a name or a chain of names
const operandText = (e) => { while (ts.isParenthesizedExpression(e)) e = e.expression; if (ts.isIdentifier(e)) return e.text; if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) { const r = operandText(e.expression); return r ? `${r}.${e.name.text}` : null; } return null; };
const isInstanceOf = (n) => ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword;

// every class operand of an `instanceof` in a module's emitted text, as the shim reads it back
export function classOperands(text) {
  const out = new Set();
  if (!text.includes('instanceof')) return [];
  const sf = ts.createSourceFile('m.js', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const walk = (n) => { if (isInstanceOf(n)) { const t = operandText(n.right); if (t && t.length < 200) out.add(t); } ts.forEachChild(n, walk); };
  walk(sf);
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
      const v = slottedInstance(C, drawn) ?? (isPlainObject(drawn) ? drawn : {});
      if (Object.getPrototypeOf(v) !== C.prototype) Object.setPrototypeOf(v, C.prototype);
      for (const f of t.reads) if (!Object.prototype.hasOwnProperty.call(v, f)) { const d = fill(env, at(t, f), (t.calls ?? []).includes(f)); Object.defineProperty(v, f, { value: d, writable: true, enumerable: true, configurable: true }); }
      holder[key] = v; any = true;
    } catch { /* a class whose prototype refuses (a frozen chain) */ }
  }
  return any;
}
// the inputs of a unit that carry instances: every other generated input, the odd ones (the even ones keep the plain
// draw, so the other side of each test runs too)
export const instanceInput = (i) => i % 2 === 1;
