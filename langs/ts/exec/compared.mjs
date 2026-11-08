// The literals a body compares a read against (design/w9ac-compare-literals.md). A guard such as
// `if (nodeData.uniform === undefined)`, `const d = cache.getData(k); if (d === undefined)`, `if (xs.length === 0)` or
// `switch (node.kind) { case 'a': ... }` names the member (or the call) whose answer decides it and the value that takes
// the branch. The world search (search.mjs searchWorld) reads these for the functions a run entered, on both sides, and
// sets a world answer read through that member to that value before it tries the moves its order gives.
//
// Syntax only, per file: the operators === !== == !=, `typeof x === 'undefined'` and the case clauses of a switch; one
// side a literal (undefined, void 0, null, a number, a string, true, false), the other a read: a member `a.k` (key `k`),
// `a['k']`, a call `a.m(...)` or `m(...)` (key `m()`), or a local whose declaration or assignment in the same function
// holds such a read. Each row carries the line range of its innermost function (0 to Infinity at module level).
import { ts } from '../common.mjs';
import { broken } from '../break.mjs';
import { conversionOf, flowsInto, WORLD_PICK, worldKindOf } from './conversions.mjs';

const EQ = new Set([ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken]);
const ORDER = new Set([ts.SyntaxKind.LessThanToken, ts.SyntaxKind.LessThanEqualsToken, ts.SyntaxKind.GreaterThanToken, ts.SyntaxKind.GreaterThanEqualsToken]);
const LOOSE = new Set([ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken]);
const strip = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isAwaitExpression(e) || (ts.isTypeAssertionExpression?.(e)))) e = e.expression; return e; };

// the world answer kinds (fake.mjs WORLD_KINDS) a literal is, or `lit:<json>` for a value outside that menu; loose
// equality against null or undefined takes both. A read a numeric conversion takes is compared against the values
// its family's members disagree on (conversions.mjs WORLD_PICK; `num:<text>` for NaN, -0, the infinities)
function kindsOf(e, loose) {
  e = strip(e);
  if (!e) return null;
  const absent = loose ? ['undefined', 'null'] : null;
  if (ts.isIdentifier(e) && e.text === 'undefined') return absent ?? ['undefined'];
  if (ts.isVoidExpression(e)) return absent ?? ['undefined'];
  if (e.kind === ts.SyntaxKind.NullKeyword) return absent ?? ['null'];
  if (e.kind === ts.SyntaxKind.TrueKeyword) return ['true'];
  if (e.kind === ts.SyntaxKind.FalseKeyword) return ['false'];
  if (ts.isNumericLiteral(e)) { const v = Number(e.text); return [v === 0 ? 'zero' : `lit:${JSON.stringify(v)}`]; }
  if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(e.operand)) { const v = -Number(e.operand.text); return Number.isFinite(v) ? [v === 0 ? 'zero' : `lit:${JSON.stringify(v)}`] : null; }
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return [e.text === '' ? 'empty' : `lit:${JSON.stringify(e.text)}`];
  return null;
}

// the number an ordered comparison's other side holds, as the world answer kind that is that number (lane w9dh): a
// numeric literal, a negated one, a file's `const` whose initializer folds to a number from literals by + - * / (`60 *
// 1000`), or such a fold in place; null for anything else (a read, a length, the clock)
const fold = (e, constants, d = 0) => {
  e = strip(e);
  if (!e || d > 8) return null;
  if (ts.isNumericLiteral(e)) return Number(e.text);
  if (ts.isIdentifier(e)) return constants.has(e.text) ? constants.get(e.text) : null;
  if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken) { const v = fold(e.operand, constants, d + 1); return v === null ? null : -v; }
  if (ts.isBinaryExpression(e)) {
    const a = fold(e.left, constants, d + 1), b = a === null ? null : fold(e.right, constants, d + 1);
    if (b === null) return null;
    switch (e.operatorToken.kind) { case ts.SyntaxKind.PlusToken: return a + b; case ts.SyntaxKind.MinusToken: return a - b; case ts.SyntaxKind.AsteriskToken: return a * b; case ts.SyntaxKind.SlashToken: return a / b; default: return null; }
  }
  return null;
};
function numberConstants(sf) {
  const out = new Map();
  for (const st of sf.statements) if (ts.isVariableStatement(st) && st.declarationList.flags & ts.NodeFlags.Const) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) { const v = fold(d.initializer, out); if (v !== null) out.set(d.name.text, v); }
  return out;
}
function numberKinds(e, constants) {
  const v = fold(e, constants);
  if (v === null || !Number.isFinite(v)) return null;
  return [v === 0 && !Object.is(v, -0) ? 'zero' : `lit:${JSON.stringify(v)}`];
}

// the key a read is answered under in a world path: the member's name, a call's callee name with `()`
function readKey(e) {
  e = strip(e);
  if (!e) return null;
  if (ts.isPropertyAccessExpression(e)) return e.name.text;
  if (ts.isElementAccessExpression(e)) { const a = strip(e.argumentExpression); return a && (ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a)) ? a.text : null; }
  if (ts.isCallExpression(e)) { const c = strip(e.expression); const k = c && (ts.isPropertyAccessExpression(c) ? c.name.text : ts.isIdentifier(c) ? c.text : null); return k ? `${k}()` : null; }
  return null;
}

export function comparedTable(src, fileName) {
  const sf = ts.createSourceFile(fileName, src, ts.ScriptTarget.Latest, true, /x$/.test(fileName) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const line = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const rows = [], constants = numberConstants(sf);
  const visitScope = (scope, from, to) => {
    const locals = new Map(); // a local's name -> the read keys its declarations and assignments in this function hold
    const pending = []; // [identifier text, kinds, conv, cmp] compared before every assignment was seen
    const inits = new Map(); // a local's name -> its initializer (a conversion's operands followed through it)
    const note = (name, init) => { const k = readKey(init); if (k) { if (!locals.has(name)) locals.set(name, new Set()); locals.get(name).add(k); } };
    const tag = (conv, cmp) => ({ ...(conv ? { conv } : {}), ...(cmp ? { cmp } : {}) });
    const add = (side, kinds, conv, cmp) => { // conv: the line of the numeric conversion that takes the read; cmp: of the ordered comparison that holds it
      if (!kinds) return;
      const e = strip(side);
      if (e && ts.isIdentifier(e)) { pending.push([e.text, kinds, conv, cmp]); return; }
      const k = readKey(e); if (k) rows.push({ key: k, kinds, from, to, ...tag(conv, cmp) });
    };
    const walk = (n) => {
      if (n !== scope && ts.isFunctionLike(n) && n.body) { visitScope(n, line(n.getStart(sf)), line(n.end)); return; }
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) { note(n.name.text, n.initializer); inits.set(n.name.text, n.initializer); }
      if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(n.left)) note(n.left.text, n.right);
      if (ts.isBinaryExpression(n) && EQ.has(n.operatorToken.kind)) {
        const loose = LOOSE.has(n.operatorToken.kind);
        for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) {
          const ta = strip(a);
          if (ta && ts.isTypeOfExpression(ta)) { const t = strip(b); if (t && ts.isStringLiteral(t) && t.text === 'undefined') add(ta.expression, ['undefined']); continue; }
          add(a, kindsOf(b, loose));
        }
      }
      if (ts.isSwitchStatement(n)) for (const c of n.caseBlock.clauses) if (ts.isCaseClause(c)) add(n.expression, kindsOf(c.expression, false));
      // a read a numeric conversion takes (exec/conversions.mjs, lane w9aj): the answers its family's members disagree
      // on, as if compared against them (LEAN_BREAK=w9aj-world-conversions: none)
      const cv = !broken('w9aj-world-conversions') && conversionOf(n);
      if (cv) { const kinds = WORLD_PICK[cv.family].map(worldKindOf).filter(Boolean), at = line(n.getStart(sf)); for (const e of flowsInto(cv.arg, (id) => inits.get(id.text) ?? null)) add(e, kinds, at); }
      // a read an ordered comparison holds against a number (lane w9dh, design/w9dh-pass-bounded.md): the number itself,
      // the one value on which `<` and `<=` (`>` and `>=`) disagree; a row of its line (`cmp`), read for a changed line
      // alone (changedConversions), never a guide (LEAN_BREAK=w9dh-world-boundaries: none)
      if (ts.isBinaryExpression(n) && ORDER.has(n.operatorToken.kind) && !broken('w9dh-world-boundaries')) {
        const at = line(n.getStart(sf));
        for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) { const kinds = numberKinds(b, constants); if (kinds) add(a, kinds, null, at); }
      }
      ts.forEachChild(n, walk);
    };
    ts.forEachChild(scope, walk);
    for (const [name, kinds, conv, cmp] of pending) for (const k of locals.get(name) ?? []) rows.push({ key: k, kinds, from, to, ...tag(conv, cmp) });
  };
  visitScope(sf, 0, Infinity);
  return rows;
}

// the reads a numeric conversion on a changed line takes (lane w9aj): key -> the answers its family disagrees on; the
// world search sets an answer read under such a key to each, on a draw no difference reached yet (searchWorld)
export function changedConversions(rows, changed) {
  const out = new Map();
  for (const r of rows) if ((r.conv && changed.has(r.conv)) || (r.cmp && changed.has(r.cmp))) { if (!out.has(r.key)) out.set(r.key, []); for (const k of r.kinds) if (!out.get(r.key).includes(k)) out.get(r.key).push(k); }
  return out;
}

// the guide of a run: key -> the kinds the functions enclosing the statements it ran compare that key against
export function guideOf(sitesRan, tableOf) {
  const out = new Map();
  for (const s of sitesRan) {
    const rows = s && s.file ? tableOf(s.file) : null;
    if (!rows) continue;
    for (const r of rows) if (!r.cmp && r.from <= s.start && (s.end ?? s.start) <= r.to) { if (!out.has(r.key)) out.set(r.key, new Set()); for (const k of r.kinds) out.get(r.key).add(k); }
  }
  return out;
}

// (lane hs-writer-meets, design/hs-writer-meets.md) the values the unit's reach compares a member read with, for the
// test writer's draws (fake.mjs answer): key -> { values, lookup }, and `names`. `values` the literals (a string, a
// nonzero number) of an `===`/`!==`/`==`/`!=`, a case clause, or an `.includes` on an array of literals; `lookup` when the
// read is the key of a lookup (`o[read]`, `o.has(read)`, `o.get(read)`, `read in o`), which meets the names an object
// of the unit may be keyed by: the string literals its reach compares anything with (`names`: a name it tests for is
// one it keys by) and the keys of the input's own objects.
// A read is a member (`a.k`), a call (`m()`), a local initialised from one, or a call of a function of the project whose
// every return is one; the branches of `??`, `||`, `&&` and `?:` each. The reach is the unit's node and the functions
// of the project it calls, transitively (at most REACH_FNS; a declaration file or a package's is none), and the module
// constants they read. Syntax and declarations only.
const REACH_FNS = 64, NAMES = 64;
export function writerMeets(node, checker) {
  const out = new Map(), names = [];
  const at = (k) => { if (!out.has(k)) out.set(k, { values: [], lookup: false }); return out.get(k); };
  const declOf = (id) => { try { let s = checker.getSymbolAtLocation(id); if (s && (s.flags & ts.SymbolFlags.Alias)) s = checker.getAliasedSymbol(s); return s?.valueDeclaration ?? s?.declarations?.[0] ?? null; } catch { return null; } };
  const own = (d) => { const f = d?.getSourceFile(); return !!f && !f.isDeclarationFile && !/[\\/]node_modules[\\/]/.test(f.fileName); };
  const fnOf = (c) => { c = strip(c); const dl = c && (ts.isIdentifier(c) || ts.isPropertyAccessExpression(c)) ? declOf(ts.isPropertyAccessExpression(c) ? c.name : c) : null; const fn = dl && (ts.isFunctionLike(dl) ? dl : ts.isVariableDeclaration(dl) && dl.initializer && ts.isFunctionLike(strip(dl.initializer)) ? strip(dl.initializer) : null); return fn && fn.body && own(fn) ? fn : null; };
  const returnsOf = (fn) => { if (!ts.isBlock(fn.body)) return [fn.body]; const rs = []; const w = (n) => { if (n !== fn && ts.isFunctionLike(n)) return; if (ts.isReturnStatement(n) && n.expression) rs.push(n.expression); ts.forEachChild(n, w); }; ts.forEachChild(fn.body, w); return rs; };
  const keysOf = (e, d = 0) => {
    e = strip(e);
    if (!e || d > 3) return [];
    if (ts.isBinaryExpression(e) && [ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(e.operatorToken.kind)) return [...keysOf(e.left, d), ...keysOf(e.right, d)];
    if (ts.isConditionalExpression(e)) return [...keysOf(e.whenTrue, d), ...keysOf(e.whenFalse, d)];
    if (ts.isIdentifier(e)) { const dl = declOf(e); return dl && ts.isVariableDeclaration(dl) && dl.initializer && own(dl) ? keysOf(dl.initializer, d + 1) : []; }
    if (ts.isCallExpression(e)) { const fn = fnOf(e.expression); if (fn) return returnsOf(fn).flatMap((r) => keysOf(r, d + 1)); } // a function of the project: what it returns
    const k = readKey(e); return k ? [k] : [];
  };
  const literalOf = (e) => { e = strip(e); if (!e) return undefined; if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text || undefined; if (ts.isNumericLiteral(e)) return Number(e.text) || undefined; if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(e.operand)) return -Number(e.operand.text) || undefined; return undefined; }; // the menu already holds '', 0, null, undefined, true, false
  const listOf = (e) => { e = strip(e); if (e && ts.isIdentifier(e)) { const dl = declOf(e); e = dl && ts.isVariableDeclaration(dl) ? strip(dl.initializer) : null; } return e && ts.isArrayLiteralExpression(e) ? e.elements.map(literalOf).filter((v) => v !== undefined) : []; };
  const value = (read, v) => { if (v === undefined) return; if (typeof v === 'string') name(v); for (const k of keysOf(read)) { const m = at(k); if (!m.values.includes(v)) m.values.push(v); } };
  const lookup = (read) => { if (literalOf(read) !== undefined) return; for (const k of keysOf(read)) at(k).lookup = true; };
  const name = (t) => { if (t && t.length <= 40 && names.length < NAMES && !names.includes(t)) names.push(t); };
  const seen = new Set([node]), todo = [node], consts = new Set();
  const walk = (n) => {
    if (ts.isBinaryExpression(n) && EQ.has(n.operatorToken.kind)) { value(n.left, literalOf(n.right)); value(n.right, literalOf(n.left)); }
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.InKeyword) lookup(n.left);
    if (ts.isSwitchStatement(n)) for (const c of n.caseBlock.clauses) if (ts.isCaseClause(c)) value(n.expression, literalOf(c.expression));
    if (ts.isElementAccessExpression(n)) lookup(n.argumentExpression);
    if (ts.isCallExpression(n) && n.arguments.length === 1 && ts.isPropertyAccessExpression(n.expression)) {
      const m = n.expression.name.text;
      if (m === 'has' || m === 'get') lookup(n.arguments[0]);
      if (m === 'includes') for (const v of listOf(n.expression.expression)) value(n.arguments[0], v);
    }
    if (ts.isCallExpression(n) || ts.isNewExpression(n)) { const fn = n.expression && fnOf(n.expression); if (fn && !seen.has(fn) && seen.size < REACH_FNS) { seen.add(fn); todo.push(fn); } }
    if (ts.isIdentifier(n) && !ts.isDeclarationName?.(n)) { const dl = declOf(n); if (dl && ts.isVariableDeclaration(dl) && dl.initializer && own(dl) && !consts.has(dl) && ts.isSourceFile(dl.parent?.parent?.parent ?? n)) { consts.add(dl); const i = strip(dl.initializer); if (ts.isArrayLiteralExpression(i) || ts.isObjectLiteralExpression(i)) todo.push(i); } } // a module constant the reach reads: its literals are names of the unit
    ts.forEachChild(n, walk);
  };
  while (todo.length) { const n = todo.shift(); if (n === node || !ts.isFunctionLike(n)) walk(n); else ts.forEachChild(n, walk); }
  for (const [k, m] of out) if (!m.values.length && !m.lookup) out.delete(k);
  return Object.assign(out, { names });
}

// the key a world path is read under: its last member, a call's `name()` without its count; null for a fault
export function pathKey(p) {
  if (typeof p !== 'string' || p.startsWith('fault:')) return null;
  const i = p.lastIndexOf('.');
  return (i < 0 ? p : p.slice(i + 1)).replace(/#\d+$/, '');
}

// (lane hs-paired-leaves, design/hs-paired-leaves.md) a call read as a lookup of one value in another: the method form
// `r.indexOf(a, from)` (`includes`, `lastIndexOf`, `startsWith`, `endsWith`, `get`, `has`) and the primordial form a
// runtime's own library writes it in, `StringPrototypeIndexOf(r, a, from)` (`ArrayPrototypeIncludes`,
// `SafeMapPrototypeGet`, …: the prototype's method called with its receiver first), read as the method form. Returns
// { receiver, argument, rest, name, primordial } (`name` the method's name, lower camel case; `primordial` the prototype's
// family, `String`, `Array`, …, or false for the method form), else null. Syntax only.
// LEAN_BREAK=hs-paired-leaves-primordials: the method form only
export const LOOKUP_NAMES = new Set(['indexOf', 'includes', 'lastIndexOf', 'startsWith', 'endsWith', 'get', 'has']);
const PRIMORDIAL_LOOKUP = /^(?:Safe)?(String|Array|TypedArray|Map|Set|WeakMap|WeakSet)Prototype(IndexOf|Includes|LastIndexOf|StartsWith|EndsWith|Get|Has)$/;
export function lookupOf(n) {
  if (!n || !ts.isCallExpression(n) || n.questionDotToken || n.arguments.some((a) => ts.isSpreadElement(a))) return null;
  const c = n.expression;
  if (c && ts.isPropertyAccessExpression(c) && !c.questionDotToken && ts.isIdentifier(c.name) && LOOKUP_NAMES.has(c.name.text) && c.expression.kind !== ts.SyntaxKind.SuperKeyword && n.arguments.length >= 1) return { receiver: c.expression, argument: n.arguments[0], rest: n.arguments.slice(1), name: c.name.text, primordial: false };
  const m = c && ts.isIdentifier(c) && !broken('hs-paired-leaves-primordials') ? PRIMORDIAL_LOOKUP.exec(c.text) : null;
  if (m && n.arguments.length >= 2) return { receiver: n.arguments[0], argument: n.arguments[1], rest: n.arguments.slice(2), name: m[2][0].toLowerCase() + m[2].slice(1), primordial: m[1] };
  return null;
}
