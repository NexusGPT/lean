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

// the key a world path is read under: its last member, a call's `name()` without its count; null for a fault
export function pathKey(p) {
  if (typeof p !== 'string' || p.startsWith('fault:')) return null;
  const i = p.lastIndexOf('.');
  return (i < 0 ? p : p.slice(i + 1)).replace(/#\d+$/, '');
}
