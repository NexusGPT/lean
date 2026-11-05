// The inputs a changed hunk's two sides disagree on (design/w9dk-hunk-proposals.md). A hunk whose two sides compute the
// same value on every input lean draws may still differ on inputs its own text names: `x || 80` against `x ?? 80` on a
// present falsy x, `p = false` against `p = true` on an absent p, `n > 0` against `n >= 0` at n = 0, `i < a.length`
// against `i <= a.length` on a list of any length, `Number(s)` against `parseInt(s)` on '1e3'. Each hunk of the unit is
// read as the expressions its two sides hold; an expression whose text the other side does not hold is changed, and its
// form names the values that separate the pair, on the input path its operand reads (a parameter, a key of a
// destructured parameter, a member chain from either, through a local bound to one). The search (search.mjs
// searchInputs) tries them first, on the inputs that ran the hunk, before the leaf changes of the declared types.
//
// Syntax only: the forms are the language's operators, defaults, comparisons, loop bounds and conversions; nothing
// reads a repository, a mutation kind, a unit's name or a bench file.
import { ts } from '../common.mjs';
import { conversionOf, flowsInto, FAMILY_VALUES } from './conversions.mjs';

export const HUNK_PROPOSALS = 8; // at most this many proposed values per hunk, over every read the hunk's changed expressions take (design/constants.md)
export const ABSENT = Symbol('absent'); // the read absent: a key deleted, a parameter not passed
export const lengthOf = (k) => ({ length: k }); // a list read through `.length`, cut or grown to k elements

const strip = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || (ts.isSatisfiesExpression && ts.isSatisfiesExpression(e)) || ts.isTypeAssertionExpression(e))) e = e.expression; return e; };
const lineOf = (sf, pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;
const textOf = (sf, n) => n.getText(sf).replace(/\s+/g, ' ').replace(/(['"`])/g, '"');

// a literal's value, or undefined when the node is no literal (`void 0` and `undefined` are the absent value)
function literalOf(e) {
  e = strip(e);
  if (!e) return undefined;
  if (ts.isNumericLiteral(e)) return { v: Number(e.text) };
  if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(e.operand)) return { v: -Number(e.operand.text) };
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return { v: e.text };
  if (e.kind === ts.SyntaxKind.TrueKeyword) return { v: true };
  if (e.kind === ts.SyntaxKind.FalseKeyword) return { v: false };
  if (e.kind === ts.SyntaxKind.NullKeyword) return { v: null };
  if ((ts.isIdentifier(e) && e.text === 'undefined') || ts.isVoidExpression(e)) return { v: ABSENT };
  return undefined;
}

// a read as a root name and its member keys: `data?.port` is { root: 'data', keys: ['port'] }; `a['k'].b` too
export function chainOf(e) {
  e = strip(e);
  const keys = [];
  for (;;) {
    if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) { keys.unshift(e.name.text); e = strip(e.expression); }
    else if (ts.isElementAccessExpression(e) && (ts.isStringLiteral(e.argumentExpression) || ts.isNumericLiteral(e.argumentExpression))) { keys.unshift(ts.isNumericLiteral(e.argumentExpression) ? Number(e.argumentExpression.text) : e.argumentExpression.text); e = strip(e.expression); }
    else break;
  }
  return e && ts.isIdentifier(e) ? { root: e.text, keys } : null;
}

// the input path of each name the unit binds from its parameters: a parameter [i], a key of a destructured parameter
// [i, k, ...], and a local `const x = <a read of one>` or `const { k } = <a read of one>` (followed while new names bind)
export function rootsOf(u) {
  const roots = new Map();
  const bindPattern = (name, at) => {
    if (ts.isIdentifier(name)) { if (!roots.has(name.text)) roots.set(name.text, at); return; }
    if (ts.isObjectBindingPattern(name)) for (const el of name.elements) {
      if (el.dotDotDotToken) continue;
      const key = el.propertyName ? (ts.isIdentifier(el.propertyName) || ts.isStringLiteral(el.propertyName) || ts.isNumericLiteral(el.propertyName) ? el.propertyName.text : null) : ts.isIdentifier(el.name) ? el.name.text : null;
      if (key !== null) bindPattern(el.name, [...at, key]);
    }
    if (ts.isArrayBindingPattern(name)) name.elements.forEach((el, k) => { if (ts.isBindingElement(el) && !el.dotDotDotToken) bindPattern(el.name, [...at, k]); });
  };
  (u.params ?? []).forEach((p, i) => { if (!p.dotDotDotToken) bindPattern(p.name, [i]); });
  const decls = [];
  const visit = (n) => { if (ts.isVariableDeclaration(n) && n.initializer) decls.push(n); if (n !== u.fn && ts.isFunctionLike(n)) return; ts.forEachChild(n, visit); };
  if (u.body) visit(u.body);
  for (let round = 0, grew = true; grew && round < 4; round++) {
    grew = false;
    for (const d of decls) {
      const c = chainOf(d.initializer); if (!c || !roots.has(c.root)) continue;
      const before = roots.size; bindPattern(d.name, [...roots.get(c.root), ...c.keys]); if (roots.size > before) grew = true;
    }
  }
  return roots;
}
const pathOf = (roots, e) => { const c = chainOf(e); return c && roots.has(c.root) ? [...roots.get(c.root), ...c.keys] : null; };

const COMPARE = new Set([ts.SyntaxKind.LessThanToken, ts.SyntaxKind.LessThanEqualsToken, ts.SyntaxKind.GreaterThanToken, ts.SyntaxKind.GreaterThanEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken]);
const ARITH = new Set([ts.SyntaxKind.PlusToken, ts.SyntaxKind.MinusToken, ts.SyntaxKind.AsteriskToken, ts.SyntaxKind.SlashToken, ts.SyntaxKind.PercentToken]);
const FALSY = [0, '', false, NaN]; // present and falsy: `||` takes the default, `??` keeps the value
const lengthRead = (e) => { e = strip(e); return e && ts.isPropertyAccessExpression(e) && e.name.text === 'length' ? e.expression : null; };

// the separating values of one expression: [{ at, values, form }] for each read it takes that the unit binds
function formsOf(n, roots) {
  const out = [];
  const add = (e, values, form, conv = null) => { const at = e && pathOf(roots, e); if (at) out.push({ at, values, form, ...(conv ? { conv: applied(conv, n) } : {}) }); };
  if (ts.isBinaryExpression(n)) {
    const k = n.operatorToken.kind;
    if (k === ts.SyntaxKind.BarBarToken || k === ts.SyntaxKind.QuestionQuestionToken) {
      const d = literalOf(n.right);
      add(n.left, [ABSENT, null, ...FALSY, ...(d && d.v !== ABSENT ? [d.v] : [])], 'default'); // the left absent, null, present and falsy; equal to the default
    } else if (k === ts.SyntaxKind.AmpersandAmpersandToken) add(n.left, [ABSENT, null, ...FALSY], 'guard');
    else if (COMPARE.has(k)) {
      for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) {
        const lit = literalOf(b), list = lengthRead(a);
        if (lit && typeof lit.v === 'number') { if (list) add(list, [lit.v, lit.v - 1, lit.v + 1].filter((x) => x >= 0).map(lengthOf), 'bound'); else add(a, [lit.v, lit.v - 1, lit.v + 1], 'boundary'); }
        else if (lit) add(a, lit.v === ABSENT || lit.v === null ? [ABSENT, null] : [lit.v], 'equality');
        else if (list) add(list, [0, 1, 2].map(lengthOf), 'bound'); // a list's length against a counter or a read: empty, one, two
      }
    } else if (ARITH.has(k)) {
      for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) { const lit = literalOf(b); if (lit && typeof lit.v === 'number') add(a, [0, lit.v, -lit.v], 'arithmetic'); }
    }
  }
  const conv = conversionOf(n), call = builtinOf(n);
  if (conv && conv.family !== 'fallback') {
    const values = FAMILY_VALUES[conv.family].map(([v]) => v).filter((v) => v === null || typeof v !== 'object');
    for (const e of flowsInto(conv.arg)) add(e, values, `conversion ${conv.family}`, conv);
  } else if (call) add(call.arg, [], `call ${call.by}`, call); // a function of the language with no family: it proposes only against the other side's (the pairing below)
  if ((ts.isParameter(n) || ts.isBindingElement(n)) && n.initializer) { // a default: the binding absent, or holding either side's default
    const at = ts.isIdentifier(n.name) ? roots.get(n.name.text) : null, d = literalOf(n.initializer);
    if (at) out.push({ at, values: [ABSENT, ...(d && d.v !== ABSENT ? [d.v] : [])], form: 'default' });
  }
  return out;
}

// a conversion or a test of the language as the function it applies, where the language defines it on a primitive
// (null: a form lean does not evaluate); `parseInt(x, r)` with a literal radix
const CONVERTS = { Number, parseInt, parseFloat, isNaN, isFinite, String, Boolean, 'Number.parseInt': Number.parseInt, 'Number.parseFloat': Number.parseFloat, 'Number.isNaN': Number.isNaN, 'Number.isFinite': Number.isFinite, 'Number.isInteger': Number.isInteger, 'Number.isSafeInteger': Number.isSafeInteger, 'Math.floor': Math.floor, 'Math.ceil': Math.ceil, 'Math.round': Math.round, 'Math.trunc': Math.trunc, 'Math.abs': Math.abs, 'Math.sign': Math.sign, '+': (x) => +x, '~~': (x) => ~~x, '|0': (x) => x | 0, '>>0': (x) => x >> 0, '>>>0': (x) => x >>> 0 };
// a call of one of them by its name, its first argument the read: { by, arg }
function builtinOf(n) {
  if (!ts.isCallExpression(n) || !n.arguments.length || ts.isSpreadElement(n.arguments[0])) return null;
  const c = strip(n.expression);
  const by = ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) && ts.isIdentifier(c.expression) && ts.isIdentifier(c.name) ? `${c.expression.text}.${c.name.text}` : null;
  return by && Object.hasOwn(CONVERTS, by) ? { by, arg: n.arguments[0] } : null;
}
// the values a pair of such functions over one read is evaluated on: the conversions' families, the edges of the safe
// integers and of the doubles, the special numbers, texts a parser reads in part
const POOL = [...new Set(Object.values(FAMILY_VALUES).flatMap((vs) => vs.map(([v]) => v)).filter((v) => v === null || typeof v !== 'object'))]
  .concat([Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1, Number.MIN_SAFE_INTEGER, Number.MIN_SAFE_INTEGER - 1, Number.MAX_VALUE, -Number.MAX_VALUE, Number.MIN_VALUE, -Infinity, 0, 1, -1, 0.5, 'abc']);
function applied(conv, n) {
  const f = CONVERTS[conv.by]; if (!f) return null;
  const radix = ts.isCallExpression(n) && n.arguments.length > 1 ? literalOf(n.arguments[1]) : null;
  if (ts.isCallExpression(n) && n.arguments.length > 1 && (!radix || typeof radix.v !== 'number')) return null;
  return radix ? (x) => f(x, radix.v) : (x) => f(x);
}
const differs = (f, g, x) => { try { return !Object.is(f(x), g(x)); } catch { return true; } };
const same = (a, b) => Object.is(a, b) || (a && b && typeof a === 'object' && typeof b === 'object' && a.length === b.length);

// the proposals of a pair: per hunk of the unit, [{ hunk, at, value, form }] at most HUNK_PROPOSALS, in the order of the
// hunk's changed expressions (candidate side first), each read's values in its form's order; a value both sides' forms
// propose once. sides: { parent: { sf, unit }, candidate: { sf, unit } } (unit: topLevelFunctions' entry), hunks: the
// pair's (search.mjs changedLines), each { parent: [a, b] | null, candidate: [a, b] | null }
export function hunkProposals(sides, hunks, unitHunk = () => true) {
  const out = [];
  const per = { parent: null, candidate: null };
  for (const side of ['candidate', 'parent']) { const s = sides[side]; if (s?.unit) per[side] = { sf: s.sf, u: s.unit, roots: rootsOf(s.unit) }; }
  hunks.forEach((h, id) => {
    if (!unitHunk(h, id)) return;
    const exprs = { parent: [], candidate: [] };
    for (const side of ['candidate', 'parent']) {
      const S = per[side], r = h[side]; if (!S || !r) continue;
      const visit = (n) => { const a = lineOf(S.sf, n.getStart(S.sf)), b = lineOf(S.sf, n.end); if (b < r[0] || a > r[1]) return; if (a >= r[0] && a <= r[1] || b >= r[0] && b <= r[1]) exprs[side].push(n); ts.forEachChild(n, visit); };
      visit(S.u.fn ?? S.u.node);
    }
    const texts = { parent: new Set(exprs.parent.map((n) => textOf(per.parent.sf, n))), candidate: new Set(exprs.candidate.map((n) => textOf(per.candidate.sf, n))) };
    const mine = [];
    const forms = { parent: [], candidate: [] };
    for (const side of ['candidate', 'parent']) {
      const other = side === 'parent' ? 'candidate' : 'parent';
      for (const n of exprs[side]) if (!texts[other].has(textOf(per[side].sf, n))) forms[side].push(...formsOf(n, per[side].roots)); // an expression the other side holds as is is not a changed one
    }
    // a conversion pair over one read (a conversion on each side): only the values on which the two conversions answer
    // differently, evaluated with the language's own functions
    const convOn = (side, at) => forms[side].find((f) => f.conv && JSON.stringify(f.at) === JSON.stringify(at))?.conv;
    for (const side of ['candidate', 'parent']) {
      const other = side === 'parent' ? 'candidate' : 'parent';
      for (const f of forms[side]) {
        const g = f.conv && convOn(other, f.at);
        if (f.conv && !g && !f.values.length) continue; // a function of the language with nothing on the other side to differ from
        for (const value of g ? [...new Set([...f.values, ...POOL])] : f.values) {
          if (g && !differs(f.conv, g, value)) continue;
          if (mine.some((p) => JSON.stringify(p.at) === JSON.stringify(f.at) && same(p.value, value))) continue;
          mine.push({ hunk: id, at: f.at, value, form: f.form });
        }
      }
    }
    // each read's values in turn, so no read spends the hunk's bound before another had its first
    const reads = [...new Set(mine.map((p) => JSON.stringify(p.at)))];
    const queues = reads.map((k) => mine.filter((p) => JSON.stringify(p.at) === k));
    const ranked = [];
    for (let i = 0; ranked.length < mine.length; i++) for (const q of queues) if (q[i]) ranked.push(q[i]);
    out.push(...ranked.slice(0, HUNK_PROPOSALS));
  });
  return out;
}
