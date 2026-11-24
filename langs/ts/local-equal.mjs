// Local congruence (lane hs-local-equal, design/hs-local-equal.md): a unit lane A does not translate whole is proved equal
// from the expressions that differ alone. The module outside the unit corresponds (rungs.mjs: the same module tree with
// the unit masked, the same compiler directives, no reflection, the changed function only invoked) and the unit's two
// trees align except at sites: the smallest expressions whose evaluated trees differ (grouping parentheses, type
// assertions, type nodes, trailing commas and literal spelling are not evaluation, and are dropped first). Each pair of
// sites is evaluated by a small model of the language over every case of its operands' values:
//   - an operand is a maximal sub-expression the model does not take apart; a binding no code of the unit writes (a
//     const, or a parameter or local assigned nowhere) is one variable, read without effect; any other operand (a
//     property read, a call, a binding something may write) is an event: it runs code, so each evaluation is its own,
//     and the events of the two sides, in order, must be the same operation on the same values;
//   - a value is a kind (undefined, null, true, false, NaN, zero, a non-zero number, '', a non-empty string, a zero or
//     non-zero bigint, a symbol, an object, a function) and a term; the kinds an operand takes are those of its checker
//     type, and only where that type is true of the value (below), else every kind;
//   - modelled: literals, the global `undefined`, `!`, `&&`, `||`, `??`, `?:`, `===`, `!==`, `==`, `!=`, `typeof`,
//     `void`, optional chains (`?.` read and call short-circuit the chain), a read or call on null or undefined (a
//     TypeError), the default library's `isNaN`, `Number.isNaN` and `Boolean` (ECMA-262 19.2.3, 21.1.2.4, 20.3.1.1).
// check.mjs calls it only where the unit's declaration is the same on both sides as a caller sees it (sameInterface).
//     Anything else is an operand, compared by its text.
// In every case both sides must end the same way: the same value (a kind of one value, or the same term), or a throw of
// the same error, with the same events in the same order. In a test position (if, while, for, do, `?:`, `!`) the two
// values need only the same truth. Equal in every case, with the rest of the unit the same text, the unit is equal.
// When a type is true of a value (the proof's assumption, named in its certificate): in a TypeScript file under
// strictNullChecks; for a binding, its declared type holds no any, unknown or type parameter (a value narrowed from an
// open type, `v instanceof Date` on unknown, holds none: an own `getTime` may return a string); for a property read or
// a call, its receiver's type is true and the member is not reached by an index (an unchecked index may be undefined);
// never through an assertion (`as`, `!`). A JavaScript file's types are the checker's guesses: every operand takes every
// kind there. `document.all` (an object that is falsy) is outside the model: objects are truthy.
// LEAN_BREAK=hs-local-equal: no proof; hs-local-equal-trust: every checker type is taken as true (an operand narrowed
// from unknown takes its narrowed type's kinds), so `isNaN(value.getTime())` on a value narrowed by `instanceof Date` would be proved.
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ts, loadProgram, topLevelFunctions } from './common.mjs';
import { common, sourceGuard, tree } from './rungs.mjs';
import { broken } from './break.mjs';

const K = ts.SyntaxKind, F = ts.TypeFlags;
const hash = (s) => createHash('sha256').update(s).digest('hex');
const no = (why) => ({ status: 'undecided', why });
const ERASED = (n) => ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n) || ts.isSatisfiesExpression?.(n) || ts.isTypeAssertionExpression(n) || ts.isPartiallyEmittedExpression?.(n);
const unwrap = (n) => { while (n && ERASED(n)) n = n.expression; return n; };
const isTypeNode = (n) => ts.isTypeNode(n) || ts.isTypeParameterDeclaration(n);
const kids = (n) => n.getChildren().filter((c) => c.kind !== K.SemicolonToken && c.kind !== K.EndOfFileToken && !ts.isJSDoc(c));
// the evaluated tree: what the engine runs, the optional-chain flag kept (it changes evaluation)
function evaluated(n) {
  n = unwrap(n);
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return ['str', n.text];
  if (ts.isNumericLiteral(n)) return ['num', String(Number(n.text))];
  if (ts.isBigIntLiteral(n)) return ['big', n.text];
  const ks = [];
  for (const c of kids(n)) { if (isTypeNode(c)) { if (ks.length && ks.at(-1)[0] === K.ColonToken) ks.pop(); continue; } ks.push(evaluated(c)); }
  if (n.kind === K.SyntaxList && ks.length && ks.at(-1)[0] === K.CommaToken) ks.pop();
  if (!ks.length) return [n.kind, n.getText()];
  return [n.kind, n.flags & ts.NodeFlags.OptionalChain ? 1 : 0, ks];
}
const key = (n) => JSON.stringify(evaluated(n));
const holdsCode = (n) => { let hit = false; const w = (x) => { if (hit) return; if (ts.isFunctionLike(x) || ts.isClassLike(x) || ts.isJsxElement(x) || ts.isJsxSelfClosingElement(x) || ts.isJsxFragment(x) || ts.isYieldExpression(x) || ts.isAwaitExpression(x)) { hit = true; return; } ts.forEachChild(x, w); }; w(n); return hit; };
// the sites: pairs [p, c] of expressions whose evaluated trees differ, smallest first; null when the trees differ
// anywhere else (a statement, a declaration, code inside an expression)
function sites(p, c, out) {
  if (key(p) === key(c)) return out;
  const up = unwrap(p), uc = unwrap(c);
  if (up !== p || uc !== c) return sites(up, uc, out);
  const site = () => (ts.isExpression(p) && ts.isExpression(c) && !holdsCode(p) && !holdsCode(c) ? (out.push([p, c]), out) : null);
  if (p.kind !== c.kind || (p.flags & ts.NodeFlags.OptionalChain) !== (c.flags & ts.NodeFlags.OptionalChain)) return site();
  const a = kids(p).filter((x) => !isTypeNode(x)), b = kids(c).filter((x) => !isTypeNode(x));
  const trim = (xs) => (p.kind === K.SyntaxList && xs.length && xs.at(-1).kind === K.CommaToken ? xs.slice(0, -1) : xs);
  const A = trim(a), B = trim(b);
  if (A.length !== B.length || !A.length) return site();
  const mark = out.length;
  for (let i = 0; i < A.length; i++) if (!sites(A[i], B[i], out)) { out.length = mark; return site(); }
  return out;
}

// ---- kinds ----
const ALL = ['U', 'N', 'T', 'F', 'NaN', 'Z', 'P', 'E', 'S', 'BZ', 'BP', 'SYM', 'O', 'FN'];
const SINGLE = new Set(['U', 'N', 'T', 'F', 'E', 'NaN']); // one value each (NaN: every NaN behaves alike to every operation modelled)
const FALSY = new Set(['U', 'N', 'F', 'NaN', 'Z', 'E', 'BZ']);
const TYPEOF = { U: 'undefined', N: 'object', T: 'boolean', F: 'boolean', NaN: 'number', Z: 'number', P: 'number', E: 'string', S: 'string', BZ: 'bigint', BP: 'bigint', SYM: 'symbol', FN: 'function' };
const NUMBERS = ['NaN', 'Z', 'P'];
function kindsOfType(S, t) {
  const out = new Set();
  const one = (x) => {
    const f = x.flags;
    if (f & (F.Any | F.Unknown | F.TypeParameter | F.Index | F.IndexedAccess | F.Conditional | F.Substitution)) return false;
    if (f & F.Never) return true;
    if (f & (F.Undefined | F.Void)) { out.add('U'); return true; }
    if (f & F.Null) { out.add('N'); return true; }
    if (f & F.BooleanLiteral) { out.add(x.intrinsicName === 'true' ? 'T' : 'F'); return true; }
    if (f & F.Boolean) { out.add('T'); out.add('F'); return true; }
    if (f & F.NumberLiteral) { out.add(x.value === 0 ? 'Z' : 'P'); return true; }
    if (f & F.Number) { NUMBERS.forEach((k) => out.add(k)); return true; }
    if (f & F.StringLiteral) { out.add(x.value === '' ? 'E' : 'S'); return true; }
    if (f & (F.String | F.TemplateLiteral | F.StringMapping)) { out.add('E'); out.add('S'); return true; }
    if (f & F.BigIntLiteral) { const v = x.value; out.add(v && v.base10Value === '0' ? 'BZ' : 'BP'); return true; }
    if (f & F.BigInt) { out.add('BZ'); out.add('BP'); return true; }
    if (f & (F.ESSymbol | F.UniqueESSymbol)) { out.add('SYM'); return true; }
    if (f & F.Intersection) { const prim = x.types.filter((y) => !(y.flags & (F.Object | F.NonPrimitive))); if (prim.length) return prim.every(one); out.add('O'); out.add('FN'); return true; }
    if (f & (F.Object | F.NonPrimitive)) { const calls = S.checker.getSignaturesOfType(x, ts.SignatureKind.Call).length; if (calls) out.add('FN'); else { out.add('O'); out.add('FN'); } return true; } // a structural object type may be met by a function
    if (f & F.Union) return x.types.every(one);
    return false;
  };
  if (!one(t)) return null;
  if (!S.strictNulls) { out.add('U'); out.add('N'); }
  return [...out].filter((k) => ALL.includes(k));
}
// the kinds an operand takes, or every kind when its type is not true of it. A binding no code of the unit writes (one
// value a run) takes its type where it is read, narrowed by the tests before it; any other operand is an event, its own
// value at each evaluation, and takes its declared type: TypeScript narrows a second read of `o.a` by a test of the
// first, and a getter may answer the second read otherwise
function operandKinds(S, n, pure = false) {
  if (!S.typed || !trusted(S, n)) return ALL;
  return kindsOfType(S, pure ? S.checker.getTypeAtLocation(n) : declaredTypeOf(S, n) ?? S.checker.getAnyType()) ?? ALL;
}
function declaredTypeOf(S, n) {
  while (ts.isParenthesizedExpression(n)) n = n.expression;
  if (ts.isCallExpression(n)) { const sig = S.checker.getResolvedSignature(n); return sig ? S.checker.getReturnTypeOfSignature(sig) : null; }
  const sym = ts.isPropertyAccessExpression(n) ? S.checker.getSymbolAtLocation(n.name) : ts.isIdentifier(n) ? S.checker.getSymbolAtLocation(n) : null;
  const d = sym?.valueDeclaration;
  if (!sym || !d) return null;
  const t = S.checker.getTypeOfSymbolAtLocation(sym, d);
  return sym.flags & ts.SymbolFlags.Optional ? S.checker.getUnionType?.([t, S.checker.getUndefinedType()]) ?? null : t;
}
function trusted(S, n) {
  if (broken('hs-local-equal-trust')) return true;
  if (ERASED(n) && !ts.isParenthesizedExpression(n)) return false; // an assertion states a type the checker does not check
  if (ts.isParenthesizedExpression(n)) return trusted(S, n.expression);
  if (ts.isIdentifier(n)) {
    const sym = S.checker.getSymbolAtLocation(n), d = sym?.valueDeclaration;
    if (!d) return false;
    if (!(ts.isParameter(d) || ts.isVariableDeclaration(d) || ts.isBindingElement(d) || ts.isPropertyDeclaration(d))) return false;
    const declared = S.checker.getTypeOfSymbolAtLocation(sym, d);
    return kindsOfType(S, declared) !== null && !(ts.isVariableDeclaration(d) && !d.type && d.initializer && !trustedInit(S, d.initializer));
  }
  if (n.kind === K.ThisKeyword) return true;
  if (ts.isPropertyAccessExpression(n)) return trusted(S, n.expression) && !ts.isPrivateIdentifier(n.name);
  if (ts.isCallExpression(n)) return checkedReturn(S, n);
  return false; // an element read (an unchecked index), a new, arithmetic: the operand takes every kind
}
// a call's result holds its type only when TypeScript checked every return against it: the callee resolves to a function
// with a body in a TypeScript source file of the program and a written return type, and a method's receiver is trusted.
// A declaration with no body (the default library, a package's .d.ts, `declare function`) is a claim nobody checked:
// JSON.stringify is typed string and returns undefined for undefined (n8n#42766's `safeStringify(v) ?? 'undefined'`), an
// own getTime of a Date may return anything
function checkedReturn(S, n) {
  const d = S.checker.getResolvedSignature(n)?.declaration;
  if (!d || !d.body || !d.type || !(ts.isFunctionDeclaration(d) || ts.isMethodDeclaration(d) || ts.isFunctionExpression(d) || ts.isArrowFunction(d))) return false;
  const sf = d.getSourceFile();
  if (sf.isDeclarationFile || !/\.(ts|tsx|mts|cts)$/.test(sf.fileName) || S.program.isSourceFileDefaultLibrary(sf)) return false;
  return ts.isPropertyAccessExpression(n.expression) ? trusted(S, n.expression.expression) : ts.isIdentifier(n.expression);
}
// a binding whose type the checker inferred from its initializer holds that type only when the initializer's does
const trustedInit = (S, e) => { e = e && ts.isParenthesizedExpression(e) ? e.expression : e; return !!e && (ts.isLiteralExpression(e) || ts.isIdentifier(e) || ts.isPropertyAccessExpression(e) || ts.isCallExpression(e) || e.kind === K.TrueKeyword || e.kind === K.FalseKeyword || e.kind === K.NullKeyword) && (ts.isLiteralExpression(e) || e.kind === K.TrueKeyword || e.kind === K.FalseKeyword || e.kind === K.NullKeyword || trusted(S, e)); };

// ---- the model ----
class Need { constructor(slot, kinds) { this.slot = slot; this.kinds = kinds; } }
class Unmodelled { constructor(why) { this.why = why; } }
const THROW = (what) => ({ throw: what });
const libGlobal = (S, id, name) => ts.isIdentifier(id) && id.text === name && (() => { const d = S.checker.getSymbolAtLocation(id)?.declarations; return !!d?.length && d.every((x) => S.program.isSourceFileDefaultLibrary(x.getSourceFile())); })();
const globalUndefined = (S, id) => ts.isIdentifier(id) && id.text === 'undefined' && !S.checker.getSymbolAtLocation(id)?.declarations?.length;
// one side's evaluation of its site in one case: the result and the events, in order
function evaluate(S, site, choose) {
  const events = [];
  const val = (k, t) => ({ k, t: SINGLE.has(k) ? ['one', k] : t });
  const pick = (slot, kinds) => choose(slot, kinds);
  const truthy = (v) => (v.k === 'B?' ? pick(`truth:${JSON.stringify(v.t)}`, ['T', 'F']) === 'T' : !FALSY.has(v.k));
  const bool = (b) => val(b ? 'T' : 'F');
  const event = (n, op, args) => {
    events.push([op, ...args]);
    const slot = `event:${events.length - 1}`;
    return val(pick(slot, n ? operandKinds(S, n) : ALL), ['event', events.length - 1]);
  };
  const SHORT = { short: true };
  const chained = (n) => !!(n.flags & ts.NodeFlags.OptionalChain);
  const base = (n) => ev(n); // a chain link's base: SHORT passes up the chain
  function strict(a, b) {
    if (a.k === 'NaN' || b.k === 'NaN') return bool(false);
    const ta = TYPEOF[a.k] ?? (a.k === 'O' ? 'object' : null), tb = TYPEOF[b.k] ?? (b.k === 'O' ? 'object' : null);
    if (ta && tb && ta !== tb && !(a.k === 'O' && b.k === 'FN' || a.k === 'FN' && b.k === 'O')) return bool(false);
    if (SINGLE.has(a.k) && SINGLE.has(b.k)) return bool(a.k === b.k);
    if (a.k === 'Z' && b.k === 'Z') return bool(true); // +0 === -0
    if ((a.k === 'Z') !== (b.k === 'Z') && NUMBERS.includes(a.k) && NUMBERS.includes(b.k)) return bool(false);
    if ((a.k === 'BZ') !== (b.k === 'BZ') && ['BZ', 'BP'].includes(a.k) && ['BZ', 'BP'].includes(b.k)) return bool(false);
    if (JSON.stringify(a.t) === JSON.stringify(b.t)) return bool(true); // the same value, not NaN
    const [x, y] = [JSON.stringify(a.t), JSON.stringify(b.t)].sort();
    return { k: 'B?', t: ['===', x, y] };
  }
  function loose(a, b) {
    const nullish = (v) => v.k === 'U' || v.k === 'N';
    if (nullish(a) || nullish(b)) return bool(nullish(a) && nullish(b)); // ECMA-262 7.2.14 steps 2-3 (no document.all)
    const prim = (v) => v.k !== 'O' && v.k !== 'FN';
    const ta = TYPEOF[a.k], tb = TYPEOF[b.k];
    if (ta && tb && ta === tb) return strict(a, b); // the same type: IsStrictlyEqual (step 1)
    return null; // across types (a conversion, an object's valueOf): the compare is an operand
  }
  function ev(n) {
    if (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n) || ts.isSatisfiesExpression?.(n) || ts.isTypeAssertionExpression(n)) return ev(n.expression);
    if (ts.isNumericLiteral(n)) { const v = Number(n.text); return val(Number.isNaN(v) ? 'NaN' : v === 0 ? 'Z' : 'P', ['num', String(v)]); }
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return val(n.text === '' ? 'E' : 'S', ['str', n.text]);
    if (n.kind === K.TrueKeyword) return val('T'); if (n.kind === K.FalseKeyword) return val('F'); if (n.kind === K.NullKeyword) return val('N');
    if (globalUndefined(S, n)) return val('U');
    if (ts.isVoidExpression(n)) { const r = ev(n.expression); return r.throw || r.short ? r : val('U'); }
    if (ts.isIdentifier(n)) {
      const sym = S.checker.getSymbolAtLocation(n);
      if (sym && S.pure.has(sym)) return val(pick(`var:${S.pure.get(sym)}`, operandKinds(S, n, true)), ['var', S.pure.get(sym)]);
      return event(n, 'read', [key(n)]);
    }
    if (ts.isPrefixUnaryExpression(n) && n.operator === K.ExclamationToken) { const r = ev(n.operand); return r.throw ? r : bool(!truthy(r)); }
    if (ts.isTypeOfExpression(n)) {
      const r = ev(n.expression); if (r.throw) return r;
      if (TYPEOF[r.k]) return val('S', ['str', TYPEOF[r.k]]);
      if (r.k === 'B?') return val('S', ['str', 'boolean']);
      return { k: 'S', t: ['typeof', r.t] };
    }
    if (ts.isConditionalExpression(n)) { const c = ev(n.condition); if (c.throw) return c; return truthy(c) ? ev(n.whenTrue) : ev(n.whenFalse); }
    if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken.kind;
      if (op === K.AmpersandAmpersandToken || op === K.BarBarToken || op === K.QuestionQuestionToken) {
        const a = ev(n.left); if (a.throw) return a;
        const takeRight = op === K.QuestionQuestionToken ? a.k === 'U' || a.k === 'N' : op === K.AmpersandAmpersandToken ? truthy(a) : !truthy(a);
        return takeRight ? ev(n.right) : a;
      }
      if ([K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.EqualsEqualsToken, K.ExclamationEqualsToken].includes(op)) {
        const a = ev(n.left); if (a.throw) return a; const b = ev(n.right); if (b.throw) return b;
        if (a.k === 'B?' || b.k === 'B?') return operand(n);
        const r = op === K.EqualsEqualsEqualsToken || op === K.ExclamationEqualsEqualsToken ? strict(a, b) : loose(a, b);
        if (r === null) return operand(n);
        const neg = op === K.ExclamationEqualsEqualsToken || op === K.ExclamationEqualsToken;
        return !neg ? r : r.k === 'B?' ? { k: 'B?', t: ['not', r.t] } : bool(r.k !== 'T');
      }
      return operand(n);
    }
    if (ts.isPropertyAccessExpression(n)) {
      if (ts.isPrivateIdentifier(n.name)) return operand(n);
      const o = base(n.expression); if (o.throw || o.short) return o;
      if (o.k === 'U' || o.k === 'N') return n.questionDotToken ? SHORT : THROW(['read of null or undefined', n.name.text]);
      if (o.k === 'B?') return operand(n);
      return event(n, 'get', [JSON.stringify(o.t), n.name.text]);
    }
    if (ts.isCallExpression(n)) {
      const f = n.expression;
      if (!n.questionDotToken && !n.typeArguments?.length && n.arguments.length === 1 && !ts.isSpreadElement(n.arguments[0])) {
        const which = libGlobal(S, f, 'isNaN') ? 'isNaN' : libGlobal(S, f, 'Boolean') ? 'Boolean' : ts.isPropertyAccessExpression(f) && !f.questionDotToken && f.name.text === 'isNaN' && libGlobal(S, f.expression, 'Number') ? 'Number.isNaN' : null;
        if (which) {
          const a = ev(n.arguments[0]); if (a.throw) return a;
          if (which === 'Boolean') return bool(truthy(a));
          if (which === 'Number.isNaN') return a.k === 'B?' ? bool(false) : bool(a.k === 'NaN'); // 21.1.2.4: no conversion
          // isNaN (19.2.3): ToNumber first (7.1.4): undefined is NaN; null, booleans and '' are not; a symbol or a bigint throws
          if (a.k === 'NaN' || a.k === 'U') return bool(true);
          if (['N', 'T', 'F', 'Z', 'P', 'E', 'B?'].includes(a.k)) return bool(false);
          if (a.k === 'SYM' || a.k === 'BZ' || a.k === 'BP') return THROW(['TypeError', 'ToNumber']);
          if (a.k === 'S') return { k: 'B?', t: ['isNaN', a.t] };
          return event(null, 'call', ['isNaN', JSON.stringify(a.t)]); // an object: ToPrimitive runs its valueOf
        }
      }
      let callee, thisTerm = null;
      if (ts.isPropertyAccessExpression(f)) {
        const o = base(f.expression); if (o.throw || o.short) return o;
        if (o.k === 'U' || o.k === 'N') return f.questionDotToken ? SHORT : THROW(['read of null or undefined', f.name.text]);
        thisTerm = o; callee = event(f, 'get', [JSON.stringify(o.t), f.name.text]);
      } else { callee = ev(f); if (callee.throw || callee.short) return callee; }
      if (n.questionDotToken && (callee.k === 'U' || callee.k === 'N')) return SHORT;
      if (!['O', 'FN'].includes(callee.k)) return THROW(['not a function', key(f)]);
      const args = [];
      for (const a of n.arguments) { if (ts.isSpreadElement(a)) return operand(n); const r = ev(a); if (r.throw || r.short) return r.short ? val('U') : r; args.push(JSON.stringify(r.t)); }
      return event(n, 'call', [JSON.stringify(callee.t), thisTerm ? JSON.stringify(thisTerm.t) : null, ...args]);
    }
    return operand(n);
  }
  // an operand the model does not take apart: one event, compared by its evaluated text (its sub-expressions run
  // inside it, in the same state on both sides when the events before it are the same)
  function operand(n) {
    if (holdsWrite(n) || holdsCode(n)) throw new Unmodelled('a write or code inside an operand');
    return event(n, 'operand', [key(n)]);
  }
  let r = ev(site);
  if (r.short) r = chained(site.parent) && site.parent.expression === site ? r : val('U');
  return { result: r, events };
}
const holdsWrite = (n) => { let hit = false; const w = (x) => { if (hit) return; if (ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment || (ts.isPrefixUnaryExpression(x) || ts.isPostfixUnaryExpression(x)) && [K.PlusPlusToken, K.MinusMinusToken].includes(x.operator) || ts.isDeleteExpression(x)) { hit = true; return; } ts.forEachChild(x, w); }; w(n); return hit; };
// a site in a test position: only its truth is observed
const testPosition = (n) => { const p = n.parent; return !!p && ((ts.isIfStatement(p) || ts.isWhileStatement(p) || ts.isDoStatement(p)) && p.expression === n || ts.isForStatement(p) && p.condition === n || ts.isConditionalExpression(p) && p.condition === n || ts.isPrefixUnaryExpression(p) && p.operator === K.ExclamationToken); };
const outerOf = (n) => { while (n.parent && ERASED(n.parent)) n = n.parent; return n; };

// the bindings no code of the unit writes: const bindings, and parameters and locals declared in the unit and assigned
// nowhere in it (a closure of the unit that writes one is code of the unit, so it is seen). Each is one variable.
function pureBindings(S, unitNode) {
  const declared = new Map(), written = new Set();
  const walk = (n) => {
    if ((ts.isParameter(n) || ts.isVariableDeclaration(n) || ts.isBindingElement(n)) && ts.isIdentifier(n.name)) {
      const sym = S.checker.getSymbolAtLocation(n.name);
      const list = ts.isVariableDeclaration(n) ? n.parent : null, isConst = !!list && ts.isVariableDeclarationList(list) && !!(list.flags & ts.NodeFlags.Const);
      if (sym) declared.set(sym, { isConst, name: `${n.name.text}#${declared.size}` }); // the i-th declaration: the same on both sides (no site declares)
    }
    const target = ts.isBinaryExpression(n) && n.operatorToken.kind >= K.FirstAssignment && n.operatorToken.kind <= K.LastAssignment ? n.left : (ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && [K.PlusPlusToken, K.MinusMinusToken].includes(n.operator) ? n.operand : null;
    if (target) { const mark = (t) => { t = unwrap(t); if (ts.isIdentifier(t)) { const s = S.checker.getSymbolAtLocation(t); if (s) written.add(s); } else if (ts.isObjectLiteralExpression(t) || ts.isArrayLiteralExpression(t)) ts.forEachChild(t, (x) => mark(ts.isPropertyAssignment(x) ? x.initializer : ts.isShorthandPropertyAssignment(x) ? x.name : ts.isSpreadElement(x) || ts.isSpreadAssignment(x) ? x.expression : x)); }; mark(target); }
    ts.forEachChild(n, walk);
  };
  walk(unitNode);
  const out = new Map();
  for (const [sym, d] of declared) if (d.isConst || !written.has(sym)) out.set(sym, d.name);
  return out;
}

// one pair of sites: every case of the operands' kinds; equal in each, or the first case that is not
function provePair(P, C, p, c) {
  const test = testPosition(outerOf(p)) && testPosition(outerOf(c));
  const stack = [new Map()];
  let cases = 0;
  const kindsSeen = new Map();
  while (stack.length) {
    const fixed = stack.pop();
    // a slot both sides read takes the kinds either side's type allows: a kind one side excludes is still a case
    const choose = (slot, kinds) => { if (fixed.has(slot)) return fixed.get(slot); throw new Need(slot, [...new Set([...(kindsSeen.get(slot) ?? []), ...kinds])]); };
    let a, b, ea, eb;
    const truthOf = (r) => (r.k === 'B?' ? (choose(`truth:${JSON.stringify(r.t)}`, ['T', 'F']) === 'T' ? 'truthy' : 'falsy') : FALSY.has(r.k) ? 'falsy' : 'truthy');
    const ends = (r) => (r.throw ? JSON.stringify(['throw', r.throw]) : r.short ? 'short' : test ? truthOf(r) : JSON.stringify([SINGLE.has(r.k) ? r.k : '', r.t]));
    try { a = evaluate(P, p, choose); b = evaluate(C, c, choose); ea = ends(a.result); eb = ends(b.result); }
    catch (e) {
      if (e instanceof Need) { const ks = [...new Set(e.kinds)]; kindsSeen.set(e.slot, ks); for (const k of ks) stack.push(new Map([...fixed, [e.slot, k]])); continue; }
      if (e instanceof Unmodelled) return { equal: false, why: e.why };
      throw e;
    }
    if (++cases > 4096) return { equal: false, why: 'more than 4096 cases' };
    const caseText = () => [...fixed].map(([s, k]) => `${s}=${k}`).join(', ');
    if (JSON.stringify(a.events) !== JSON.stringify(b.events)) return { equal: false, why: `the events differ when ${caseText() || 'always'}`, case: Object.fromEntries(fixed) };
    if (ea !== eb) return { equal: false, why: `the values differ when ${caseText() || 'always'}: ${ea} against ${eb}`, case: Object.fromEntries(fixed) };
  }
  if (!cases) return { equal: false, why: 'no case evaluated' };
  return { equal: true, cases, test, operands: Object.fromEntries([...kindsSeen].map(([s, ks]) => [s, ks])) };
}

export function localEqual({ parent, candidate, unit, project = true }) {
  if (broken('hs-local-equal')) return no('local congruence off');
  try {
    if (path.dirname(path.resolve(parent)) !== path.dirname(path.resolve(candidate))) return no('different module resolution directories');
    const [P, C] = [parent, candidate].map((f) => { const L = loadProgram(f, { project }); return { ...L, unit: topLevelFunctions(L.sf).get(unit) }; });
    if (P.projectFile !== C.projectFile || JSON.stringify(P.program.getCompilerOptions()) !== JSON.stringify(C.program.getCompilerOptions())) return no('compiler environment differs');
    if ([P, C].some((S) => /lean-adapter/.test(S.sf.text))) return no('comment adapter');
    const env = { sameEnvironment: true };
    const why = common(P, C, env) || sourceGuard(P, C);
    if (why) return no(why);
    const context = (S) => tree(S.sf, new Map([[S.unit.node, ['unit', S.unit.name]]]));
    if (context(P) !== context(C)) return no('module outside the unit differs');
    const out = proveSites(P, C);
    if (out.status) return out;
    if (out.erased) return { status: 'decided-equal', rung: 'local-equal', evidence: { theorem: 'local-equal/v1', sites: [], erased: out.erased, evaluatedTreeSha256: hash(key(C.unit.node)), unitTreeSha256: hash(context(C)), assumptions: [] } };
    const typed = P.typed && C.typed;
    return { status: 'decided-equal', rung: 'local-equal', evidence: { theorem: 'local-equal/v1', sites: out.proofs, unitTreeSha256: hash(context(C)),
      assumptions: [typed ? `values hold the checker's types where the proof read them (strictNullChecks ${out.strictNulls ? 'on' : 'off: null and undefined in every type'}; never through any, unknown, a type parameter, an assertion, a narrowed open value or an index; a user-defined type guard is taken as true)` : 'no checker type read (a JavaScript file): every operand takes every kind', 'an object is truthy (no document.all)', 'the same operation on the same values in the same state gives the same result (the events compared in order)'],
      model: 'langs/ts/local-equal.mjs: literals, undefined, !, &&, ||, ??, ?:, ===, !==, ==, != (same type), typeof, void, optional chains, reads and calls on nullish (TypeError), isNaN, Number.isNaN, Boolean' } };
  } catch (e) { return no(`local congruence unavailable: ${e.name}: ${String(e.message).slice(0, 200)}`); }
}
// the unit's sites, each proved (P, C: loaded sides, each with its unit): { proofs, strictNulls }, { erased } when the
// evaluated trees are equal, or an undecided result. Exported for the census (measure/scripts/), which reads it without
// the module conditions above to bound what they cost.
export function proveSites(P, C) {
  const pairs = sites(P.unit.node, C.unit.node, []);
  if (!pairs) return no('the unit differs outside expressions (a statement, a declaration or code inside an expression)');
  if (!pairs.length) { // the evaluated trees are equal: the two sides differ only in what the engine does not run
    if (tree(P.unit.node) === tree(C.unit.node)) return no('no differing expression');
    return { erased: 'the evaluated trees are equal: grouping parentheses, type assertions, type nodes, trailing commas and literal spelling differ only' };
  }
  const opts = P.program.getCompilerOptions(), strictNulls = !!(opts.strictNullChecks ?? opts.strict);
  for (const S of [P, C]) { S.typed = /\.(ts|tsx|mts|cts)$/.test(S.sf.fileName) && !S.sf.fileName.endsWith('.d.ts'); S.strictNulls = strictNulls; S.pure = pureBindings(S, S.unit.node); }
  // a site whose proof fails is widened to its enclosing expression (a callee alone is no value the call uses: `isNaN`
  // and `Number.isNaN` differ, their calls on a number do not), absorbing the sites inside it, up to WIDEN levels
  const proofs = [], WIDEN = 4;
  const work = [...pairs];
  while (work.length) {
    const [p, c] = work.shift();
    let r = provePair(P, C, p, c), wp = p, wc = c;
    for (let w = 0; !r.equal && w < WIDEN; w++) {
      const up = wp.parent, uc = wc.parent;
      if (!up || !uc || up.kind !== uc.kind || !ts.isExpression(up) || !ts.isExpression(uc) || holdsCode(up) || holdsCode(uc)) break;
      wp = up; wc = uc;
      for (let i = work.length - 1; i >= 0; i--) if (work[i][0].pos >= wp.pos && work[i][0].end <= wp.end) work.splice(i, 1);
      r = provePair(P, C, wp, wc);
    }
    const line = C.sf.getLineAndCharacterOfPosition(wc.getStart()).line + 1;
    if (!r.equal) return no(`line ${line}: \`${wp.getText().slice(0, 80)}\` and \`${wc.getText().slice(0, 80)}\` not proved equal (${r.why ?? 'outside the model'})`);
    proofs.push({ line, parent: wp.getText().slice(0, 200), candidate: wc.getText().slice(0, 200), position: r.test ? 'test (its truth)' : 'value', cases: r.cases, operands: r.operands });
  }
  return { proofs, strictNulls };
}
