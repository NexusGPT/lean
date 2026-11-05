// The identity reading of the value reading (design/model-identity.md). The value reading holds an object or an array as
// its contents (a Dafny datatype value, a seq), so two objects with equal contents are one value there; JavaScript gives
// every object an identity of its own: `===` on two objects (and !==, ==, !=, an array's includes, indexOf and
// lastIndexOf, which compare by IsStrictlyEqual or SameValueZero, ECMA-262 7.2.15, 7.2.11) is identity, a copy (spread,
// concat, slice, map, Array.from, a literal, Object.assign into a literal, structuredClone) is a new object, and one
// object reached through two names is one identity. An identity test of the value reading is decided here from where
// each operand's object came from, never from its contents:
//   - the same origin (one parameter not rebound, read through const names; one allocation site of the unit read
//     through const names): identical, the test is true;
//   - two origins of which one is an allocation the unit made (a fresh object is no object that existed before it, and
//     two allocation sites are two objects): distinct, the test is false;
//   - anything else (two parameters, which an input may make one object; an element; a field; a call's result; a name
//     bound outside the unit or rebound): undecided, an uninterpreted test, the same term on both sides of a lemma,
//     reached by the executable model as a part with no body.
// The heap core reads identity itself (Ref equality); this is the value reading only.
import { ts, isArrayLike } from '../common.mjs';
import { freshArray } from '../library-rows.mjs';

const K = ts.SyntaxKind;
const strip = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isTypeAssertionExpression(e) || ts.isNonNullExpression(e) || ts.isSatisfiesExpression(e))) e = e.expression; return e; };
const fnOf = (n) => { let p = n.parent; while (p && !ts.isFunctionLike(p) && !ts.isSourceFile(p)) p = p.parent; return p && ts.isFunctionLike(p) ? p : null; };
// a method that returns its receiver (ECMA-262 23.1.3: sort, reverse, fill, copyWithin return the array they changed;
// 24.1.3.9 Map.prototype.set and 24.2.3.1 Set.prototype.add return the collection)
const RETURNS_RECEIVER = new Set(['sort', 'reverse', 'fill', 'copyWithin', 'set', 'add']);
const ASSIGNMENT = (k) => k >= K.FirstAssignment && k <= K.LastAssignment;

// an expression whose value is an object: every part but null and undefined an object type with no call signature (a
// function value has its own reading, by its code)
export const objectTyped = (checker, t) => {
  if (!t) return false;
  const TF = ts.TypeFlags;
  if (t.flags & TF.TypeParameter) t = checker.getBaseConstraintOfType(t); // `this` in a class (its polymorphic this type), a type parameter: its constraint
  if (!t) return false;
  if (t.flags & (TF.Any | TF.Unknown)) return false;
  const ps = (t.flags & TF.Union ? t.types : [t]).filter((x) => !(x.flags & (TF.Null | TF.Undefined | TF.Void)));
  return ps.length > 0 && ps.every((x) => !!(x.flags & TF.Object) && !x.getCallSignatures().length);
};

export function identityReading(checker, sf) {
  const isGlobal = (id) => { const s = checker.getSymbolAtLocation(id); return !!s && (s.declarations ?? []).length > 0 && s.declarations.every((d) => d.getSourceFile().isDeclarationFile); };
  const rebound = new Map(); // symbol -> whether a write other than its declaration's binds it (an assignment, a destructuring target, ++/--)
  const isRebound = (sym, scope) => {
    if (rebound.has(sym)) return rebound.get(sym);
    let hit = false;
    const w = (n) => {
      if (hit) return;
      if (ts.isBinaryExpression(n) && ASSIGNMENT(n.operatorToken.kind)) { for (const t of targets(n.left)) if (checker.getSymbolAtLocation(t) === sym) hit = true; }
      if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && [K.PlusPlusToken, K.MinusMinusToken].includes(n.operator) && ts.isIdentifier(strip(n.operand)) && checker.getSymbolAtLocation(strip(n.operand)) === sym) hit = true;
      if ((ts.isForOfStatement(n) || ts.isForInStatement(n)) && !ts.isVariableDeclarationList(n.initializer)) for (const t of targets(n.initializer)) if (checker.getSymbolAtLocation(t) === sym) hit = true;
      ts.forEachChild(n, w);
    };
    w(scope);
    rebound.set(sym, hit); return hit;
  };
  const targets = (e) => { // the identifiers an assignment target binds
    e = strip(e);
    if (ts.isIdentifier(e)) return [e];
    if (ts.isArrayLiteralExpression(e)) return e.elements.flatMap((x) => targets(ts.isSpreadElement(x) ? x.expression : x));
    if (ts.isObjectLiteralExpression(e)) return e.properties.flatMap((p) => (ts.isShorthandPropertyAssignment(p) ? [p.name] : ts.isPropertyAssignment(p) ? targets(p.initializer) : ts.isSpreadAssignment(p) ? targets(p.expression) : []));
    if (ts.isBinaryExpression(e) && e.operatorToken.kind === K.EqualsToken) return targets(e.left); // a default
    return [];
  };
  // a new object: one the expression allocates whatever its operands (its key: the site)
  const allocates = (e) => {
    if (ts.isArrayLiteralExpression(e) || ts.isObjectLiteralExpression(e)) return true; // 13.2.4.1, 13.2.5.1: a new array, a new object
    if (ts.isNewExpression(e)) { // a built-in constructor builds a new object; a class of the program may return another one
      const c = strip(e.expression);
      if (ts.isIdentifier(c) && isGlobal(c)) return true;
      const d = checker.getSymbolAtLocation(c)?.valueDeclaration;
      if (d && ts.isClassDeclaration(d) && !d.members.some((m) => ts.isConstructorDeclaration(m) && m.body && returnsValue(m.body))) return !heritageOutside(d);
      return false;
    }
    if (ts.isCallExpression(e)) {
      const f = strip(e.expression);
      if (ts.isIdentifier(f) && f.text === 'structuredClone' && isGlobal(f)) return true; // HTML 2.7.3: a new object
      if (freshArray(checker, e, isGlobal)) return true; // the library table's fresh arrays (map, filter, slice, concat, flat, toSorted, Array.from, Object.keys, split, ...)
      if (ts.isPropertyAccessExpression(f) && ts.isIdentifier(f.expression) && f.expression.text === 'Object' && isGlobal(f.expression) && ['fromEntries', 'create'].includes(f.name.text)) return true;
    }
    return false;
  };
  const returnsValue = (body) => { let hit = false; const w = (n) => { if (hit || (n !== body && ts.isFunctionLike(n))) return; if (ts.isReturnStatement(n) && n.expression) hit = true; ts.forEachChild(n, w); }; w(body); return hit; };
  const heritageOutside = (d) => (d.heritageClauses ?? []).some((h) => h.token === K.ExtendsKeyword); // a base class's constructor may return another object
  // the origin of an object-valued expression evaluated in the function `at`: { key, fresh } or null (undecided)
  const originOf = (e, at, seen = new Set()) => {
    e = strip(e);
    if (!e) return null;
    if (e.kind === K.ThisKeyword) return at && !ts.isArrowFunction(at) ? { key: 'this', fresh: false } : null;
    if (allocates(e)) return { key: `@${e.pos}`, fresh: true };
    if (ts.isCallExpression(e)) {
      const f = strip(e.expression);
      if (ts.isPropertyAccessExpression(f) && ts.isIdentifier(f.expression) && f.expression.text === 'Object' && f.name.text === 'assign' && isGlobal(f.expression) && e.arguments[0] && !ts.isSpreadElement(e.arguments[0])) return originOf(e.arguments[0], at, seen); // 20.1.2.1: returns its target
      if (ts.isPropertyAccessExpression(f) && RETURNS_RECEIVER.has(f.name.text) && !e.questionDotToken && !f.questionDotToken && returnsReceiver(f)) return originOf(f.expression, at, seen);
      return null;
    }
    if (!ts.isIdentifier(e)) return null;
    const sym = checker.getSymbolAtLocation(e); const d = sym?.valueDeclaration;
    if (!d || seen.has(sym)) return null;
    seen.add(sym);
    if (ts.isParameter(d)) { // a parameter of the function the test runs in, never rebound: the argument's identity
      if (d.parent !== at || !ts.isIdentifier(d.name) || d.initializer || !at.body) return null; // a default may be a new object or an argument
      if (d.dotDotDotToken) return isRebound(sym, at.body) ? null : { key: `@rest:${d.pos}`, fresh: true }; // a rest parameter: a new array per call (10.2.11 CreateArrayFromList)
      return isRebound(sym, at.body) ? null : { key: `param:${d.name.text}`, fresh: false };
    }
    if (ts.isVariableDeclaration(d) && ts.isIdentifier(d.name) && d.initializer && fnOf(d) === at && at.body) { // a name of the same function bound once: its initializer's origin
      const list = d.parent; if (!ts.isVariableDeclarationList(list)) return null;
      if (ts.isForOfStatement(list.parent) || ts.isForInStatement(list.parent)) return null;
      if (!(list.flags & ts.NodeFlags.Const) && isRebound(sym, at.body)) return null;
      return originOf(d.initializer, at, seen);
    }
    return null;
  };
  // a returns-receiver method name read on a receiver of the kind that has it (an array's sort, a Map's set, a Set's add)
  const returnsReceiver = (f) => {
    const t = checker.getTypeAtLocation(f.expression); const ps = t.flags & ts.TypeFlags.Union ? t.types : [t];
    const name = f.name.text;
    return ps.length > 0 && ps.every((x) => {
      const s = x.symbol?.name;
      if (name === 'set') return s === 'Map';
      if (name === 'add') return s === 'Set';
      return isArrayLike(checker, x);
    });
  };
  // the identity test of two object-valued expressions in function `at`: true (identical), false (distinct), null
  const decide = (a, b, at) => {
    const x = originOf(a, at), y = originOf(b, at);
    if (!x || !y) return null;
    if (x.key === y.key) return true;
    return x.fresh || y.fresh ? false : null;
  };
  // an array's includes or indexOf of x over an array literal: each element's test decided, the answer decided when
  // they settle it (includes: one identical element, or every element distinct; indexOf: the first element not
  // distinct is identical, or none is); null otherwise
  const decideSearch = (recv, x, name, at) => {
    const lit = strip(recv);
    if (!ts.isArrayLiteralExpression(lit) || lit.elements.some(ts.isSpreadElement)) return null;
    const ds = lit.elements.map((el) => decide(el, x, at));
    if (name === 'includes') return ds.includes(true) ? { value: true } : ds.every((v) => v === false) ? { value: false } : null;
    if (name !== 'indexOf') return null;
    const first = ds.findIndex((v) => v !== false);
    return first < 0 ? { value: -1 } : ds[first] === true ? { value: first } : null;
  };
  // an identity slot of the program other than ===: Object.is of two objects (20.1.2.13 SameValue), an array's includes,
  // indexOf or lastIndexOf of an object (23.1.3.16 SameValueZero, 23.1.3.17, 23.1.3.20 IsStrictlyEqual); its operands
  // and, for a search, its receiver. null for any other node
  const searchSlot = (n) => {
    if (!ts.isCallExpression(n) || !ts.isPropertyAccessExpression(n.expression) || !n.arguments[0] || n.arguments.some(ts.isSpreadElement)) return null;
    const m = n.expression.name.text, r = n.expression.expression;
    if (m === 'is' && ts.isIdentifier(r) && r.text === 'Object' && isGlobal(r) && n.arguments.length === 2) return objectTyped(checker, checker.getTypeAtLocation(n.arguments[0])) && objectTyped(checker, checker.getTypeAtLocation(n.arguments[1])) ? { kind: 'is', a: n.arguments[0], b: n.arguments[1] } : null;
    if (!['includes', 'indexOf', 'lastIndexOf'].includes(m)) return null;
    const t = checker.getTypeAtLocation(r); const ps = t.flags & ts.TypeFlags.Union ? t.types : [t];
    if (!ps.length || !ps.every((x) => isArrayLike(checker, x))) return null;
    return objectTyped(checker, checker.getTypeAtLocation(n.arguments[0])) ? { kind: m, recv: r, x: n.arguments[0] } : null;
  };
  // an identity slot this reading leaves undecided (an uninterpreted test over values, which a copy and its source
  // share): the identity guard withholds a lemma over it
  const undecidedSlot = (n) => {
    const s = searchSlot(n); if (!s) return false;
    const at = fnOf(n);
    if (s.kind === 'is') return decide(s.a, s.b, at) === null;
    return n.arguments.length > 1 || decideSearch(s.recv, s.x, s.kind, at) === null;
  };
  // an operand the test may drop without losing an effect: a name, `this`, or a literal of such
  const plain = (e) => { e = strip(e); return ts.isIdentifier(e) || e.kind === K.ThisKeyword || (ts.isArrayLiteralExpression(e) && e.elements.every((x) => !ts.isSpreadElement(x) && plain(x))); };
  return { originOf, decide, decideSearch, searchSlot, undecidedSlot, plain, functionOf: fnOf };
}
