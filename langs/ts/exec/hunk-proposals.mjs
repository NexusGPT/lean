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
import { broken } from '../break.mjs';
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

// an operand no literal gives: one stand-in per text, the same on both sides, so `x || D` and `x ?? D` are evaluated over
// one D (a fresh object no read equals)
const standIns = new Map();
const operandOf = (sf, e) => { const lit = literalOf(e); if (lit) return lit.v === ABSENT ? undefined : lit.v; const k = textOf(sf, e); if (!standIns.has(k)) standIns.set(k, { standIn: k }); return standIns.get(k); };
const LOGICAL = { [ts.SyntaxKind.BarBarToken]: (x, d) => x || d, [ts.SyntaxKind.QuestionQuestionToken]: (x, d) => x ?? d, [ts.SyntaxKind.AmpersandAmpersandToken]: (x, d) => x && d };
const RELATION = { [ts.SyntaxKind.LessThanToken]: (a, b) => a < b, [ts.SyntaxKind.LessThanEqualsToken]: (a, b) => a <= b, [ts.SyntaxKind.GreaterThanToken]: (a, b) => a > b, [ts.SyntaxKind.GreaterThanEqualsToken]: (a, b) => a >= b, [ts.SyntaxKind.EqualsEqualsEqualsToken]: (a, b) => a === b, [ts.SyntaxKind.ExclamationEqualsEqualsToken]: (a, b) => a !== b, [ts.SyntaxKind.EqualsEqualsToken]: (a, b) => a == b, [ts.SyntaxKind.ExclamationEqualsToken]: (a, b) => a != b, // eslint-disable-line eqeqeq
  [ts.SyntaxKind.PlusToken]: (a, b) => a + b, [ts.SyntaxKind.MinusToken]: (a, b) => a - b, [ts.SyntaxKind.AsteriskToken]: (a, b) => a * b, [ts.SyntaxKind.SlashToken]: (a, b) => a / b, [ts.SyntaxKind.PercentToken]: (a, b) => a % b };

// the separating values of one expression: [{ at, values, form, fn? }] for each read it takes that the unit binds; fn:
// the expression as a function of the read where the language's own operator or function computes it (the pairing
// below evaluates both sides' with it)
function formsOf(n, roots, sf, inner = null) {
  const out = [];
  const add = (e, values, form, fn = null) => { const at = e && pathOf(roots, e); if (at) out.push({ at, values, form, ...(fn ? { fn } : {}) }); else { const r = e && readSite(e, roots, sf, inner); if (r) out.push({ at: ['@', r.text], values, form, read: r, ...(fn ? { fn } : {}) }); } };
  if (ts.isBinaryExpression(n)) {
    const k = n.operatorToken.kind;
    if (LOGICAL[k]) {
      const d = literalOf(n.right), r = operandOf(sf, n.right), op = LOGICAL[k];
      add(n.left, [ABSENT, null, ...FALSY, ...(d && d.v !== ABSENT ? [d.v] : [])], k === ts.SyntaxKind.AmpersandAmpersandToken ? 'guard' : 'default', (x) => op(x, r)); // the left absent, null, present and falsy; equal to the default
    } else if (COMPARE.has(k)) {
      for (const [a, b, left] of [[n.left, n.right, true], [n.right, n.left, false]]) {
        const lit = literalOf(b), list = lengthRead(a), op = RELATION[k], v = lit && (lit.v === ABSENT ? undefined : lit.v);
        const fn = lit ? (left ? (x) => op(x, v) : (x) => op(v, x)) : null;
        if (lit && typeof lit.v === 'number') { if (list) add(list, [lit.v, lit.v - 1, lit.v + 1].filter((x) => x >= 0).map(lengthOf), 'bound'); else add(a, [lit.v, lit.v - 1, lit.v + 1], 'boundary', fn); }
        else if (lit) add(a, lit.v === ABSENT || lit.v === null ? [ABSENT, null] : [lit.v], 'equality', fn);
        else if (list) add(list, [0, 1, 2].map(lengthOf), 'bound'); // a list's length against a counter or a read: empty, one, two
      }
    } else if (ARITH.has(k)) {
      for (const [a, b, left] of [[n.left, n.right, true], [n.right, n.left, false]]) { const lit = literalOf(b), op = RELATION[k]; if (lit && typeof lit.v === 'number') add(a, [0, lit.v, -lit.v], 'arithmetic', left ? (x) => op(x, lit.v) : (x) => op(lit.v, x)); }
    }
  }
  const conv = conversionOf(n), call = builtinOf(n);
  if (conv && conv.family !== 'fallback') {
    const values = FAMILY_VALUES[conv.family].map(([v]) => v).filter((v) => v === null || typeof v !== 'object');
    for (const e of flowsInto(conv.arg)) add(e, values, `conversion ${conv.family}`, applied(conv, n));
  } else if (call) add(call.arg, [], `call ${call.by}`, applied(call, n)); // a function of the language with no family: it proposes only against the other side's (the pairing below)
  if ((ts.isParameter(n) || ts.isBindingElement(n)) && n.initializer) { // a default: the binding absent, or holding either side's default
    const at = ts.isIdentifier(n.name) ? roots.get(n.name.text) : null, d = literalOf(n.initializer), r = operandOf(sf, n.initializer);
    if (at) out.push({ at, values: [ABSENT, ...(d && d.v !== ABSENT ? [d.v] : [])], form: 'default', fn: (x) => (x === undefined ? r : x) });
    // (lane hs-proposal-reach) the use's guard: a default of a parameter of the unit whose use (the expression its value
    // flows into, one step: an operation it is an operand of, an element read it keys, a call it is an argument of) the
    // run reaches only past a short-circuit or a conditional (`t.depth || mips[level]`, `c ? size >> level : 0`) is run
    // where the guard's read holds a value that runs the use (falsy past `||`, nullish past `??`, truthy past `&&` and in
    // a conditional's first branch, falsy in its second): that read, with those values, the parameter left out
    // (`absent`) so the default applies. The two defaults part at the use itself (another key, another argument, another
    // operand). LEAN_BREAK=hs-proposal-reach-operand: none
    if (at && at.length === 1 && d && d.v !== ABSENT && ts.isParameter(n) && !broken('hs-proposal-reach-operand')) for (const u of usesOf(n.parent, n.name.text)) {
      const g = guardOf(u.node), before = out.length; if (g) add(g.read, g.values, `use guard ${g.by}`);
      for (const f of out.slice(before)) { f.absent = at[0]; f.step = true; }
    }
  }
  return out;
}
// (lane hs-proposal-reach, design/hs-proposal-reach.md) a read lean cannot place on the unit's inputs by its text (a local
// bound to a call's result, a parameter of a function the unit hands out): a read site, probed while the unit runs
// (readMarks): its value is placed where lean made it (run.mjs `pr`: a handle's own path, a drive's argument, the world
// answer the read took), and the proposal's values go there (search.mjs changesOf `reads`). A member chain or a name;
// `drive`: the read's path under a parameter of the innermost function holding it, [param, ...keys], when that function
// is not the unit (a function the unit hands out, driven by lean on arguments it draws). LEAN_BREAK=hs-proposal-reach-reads: none
function readSite(e, roots, sf, inner) {
  if (broken('hs-proposal-reach-reads')) return null;
  e = strip(e);
  const c = e && chainOf(e); if (!c || literalOf(e)) return null;
  if (roots.has(c.root)) return null; // placed on the inputs (pathOf)
  const at = inner?.get(c.root);
  return { node: e, text: textOf(sf, e), drive: at ? [...at, ...c.keys] : null };
}
// the uses of a parameter's name in its function (first USES at most, in source order; a nested function's own binding
// of the name hides it): one operand of an operation, the key of an element read, an argument of a call (`node` the
// operation, the read, the call)
const USES = 3;
const isName = (e, name) => { const s = strip(e); return !!s && ts.isIdentifier(s) && s.text === name; };
function usesOf(fn, name) {
  const out = [];
  const visit = (x) => {
    if (out.length >= USES) return;
    if (x !== fn && ts.isFunctionLike(x) && (x.parameters ?? []).some((p) => ts.isIdentifier(p.name) && p.name.text === name)) return;
    if (ts.isBinaryExpression(x) && OPERATION.has(x.operatorToken.kind) && (isName(x.left, name) || isName(x.right, name))) out.push({ kind: 'operand', node: x });
    if (ts.isElementAccessExpression(x) && isName(x.argumentExpression, name) && !(ts.isBinaryExpression(x.parent) && x.parent.left === x && x.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken)) out.push({ kind: 'key', node: x }); // a read, not the target of a write
    if (ts.isCallExpression(x) && x.arguments.some((a) => isName(a, name))) out.push({ kind: 'argument', node: x }); // a call's argument: the callee is handed either default
    ts.forEachChild(x, visit);
  };
  if (fn.body) visit(fn.body);
  return out.slice(0, USES);
}
// the guard a use runs behind, one step up: { read, values, by } (the guard's operand and the values that run the use), or null
const RUN_FALSY = [ABSENT, null, false, 0, ''], RUN_NULLISH = [ABSENT, null], RUN_TRUTHY = [true, 1, 'x'];
function guardOf(use) {
  let x = use; while (x.parent && ts.isParenthesizedExpression(x.parent)) x = x.parent;
  const p = x.parent; if (!p) return null;
  if (ts.isBinaryExpression(p) && p.right === x) { const k = p.operatorToken.kind; const values = k === ts.SyntaxKind.BarBarToken ? RUN_FALSY : k === ts.SyntaxKind.QuestionQuestionToken ? RUN_NULLISH : k === ts.SyntaxKind.AmpersandAmpersandToken ? RUN_TRUTHY : null; return values ? { read: p.left, values, by: ts.tokenToString(k) } : null; }
  if (ts.isConditionalExpression(p) && (p.whenTrue === x || p.whenFalse === x)) return { read: p.condition, values: p.whenTrue === x ? RUN_TRUTHY : RUN_FALSY, by: '?:' };
  return null;
}
// the operations a use may be an operand of: arithmetic, shifts and bitwise operators, comparisons
const OPERATION = new Set([...Object.keys(RELATION).map(Number), ts.SyntaxKind.GreaterThanGreaterThanToken, ts.SyntaxKind.LessThanLessThanToken, ts.SyntaxKind.GreaterThanGreaterThanGreaterThanToken, ts.SyntaxKind.AmpersandToken, ts.SyntaxKind.BarToken, ts.SyntaxKind.CaretToken, ts.SyntaxKind.AsteriskAsteriskToken]);
// the innermost function holding n inside the unit's own (u.fn), and the input paths its parameters bind ([i, ...keys])
function innerOf(n, u) {
  for (let x = n.parent; x && x !== u.fn; x = x.parent) if (ts.isFunctionLike(x) && x.parameters) return rootsOf({ params: x.parameters, body: x.body, fn: x });
  return null;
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
const differs = (f, g, x) => { const y = x === ABSENT ? undefined : x; let a, b; try { a = f(y); } catch (e) { a = { threw: String(e?.name) }; } try { b = g(y); } catch (e) { b = { threw: String(e?.name) }; } return !(Object.is(a, b) || (a?.threw !== undefined && a?.threw === b?.threw)); };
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
      for (const n of exprs[side]) if (!texts[other].has(textOf(per[side].sf, n))) { const inner = innerOf(n, per[side].u), roots = inner ? new Map([...per[side].roots].filter(([k]) => !inner.has(k))) : per[side].roots; forms[side].push(...formsOf(n, roots, per[side].sf, inner).map((f) => ({ ...f, side }))); } // an expression the other side holds as is is not a changed one; (lane hs-proposal-reach) in a function the unit holds, its own parameters hide the unit's names
    }
    // an expression pair over one read (each side computes the read through an operator or a function of the language):
    // only the values on which the two answer differently, evaluated with the operators and functions themselves; the
    // pair's values come first (`paired`). A form with no evaluable twin on the other side proposes its form's values
    for (const side of ['candidate', 'parent']) {
      const other = side === 'parent' ? 'candidate' : 'parent';
      for (const f of forms[side]) {
        const twins = f.fn ? forms[other].filter((g) => g.fn && JSON.stringify(g.at) === JSON.stringify(f.at)) : [];
        if (f.fn && !twins.length && !f.values.length) continue; // a function of the language with nothing on the other side to differ from
        const pool = twins.length ? [...new Set([...f.values, ...twins.flatMap((g) => g.values), ...(/^(conversion|call)/.test(f.form) ? POOL : [])])] : f.values;
        for (const value of pool) {
          if (twins.length && !twins.some((g) => differs(f.fn, g.fn, value))) continue;
          if (mine.some((p) => JSON.stringify(p.at) === JSON.stringify(f.at) && same(p.value, value))) continue;
          mine.push({ hunk: id, at: f.at, value, form: f.form, paired: twins.length > 0 || !!f.step, ...(f.absent !== undefined ? { absent: f.absent } : {}), ...(f.read ? { reads: [f, ...twins].filter((g) => g.read).map((g) => ({ side: g.side, ...g.read })) } : {}) });
        }
      }
    }
    // the pairs' values first, then the unpaired forms'; within each, each read's values in turn, so no read spends the
    // hunk's bound before another had its first
    const ranked = [];
    for (const group of [mine.filter((p) => p.paired), mine.filter((p) => !p.paired)]) {
      const reads = [...new Set(group.map((p) => JSON.stringify(p.at)))], queues = reads.map((k) => group.filter((p) => JSON.stringify(p.at) === k));
      for (let i = 0, n = 0; n < group.length; i++) for (const q of queues) if (q[i]) { ranked.push(q[i]); n++; }
    }
    out.push(...ranked.slice(0, HUNK_PROPOSALS));
  });
  // (lane hs-proposal-reach) the read sites the kept proposals take, per side: { key, text, drive } (readMarks probes them)
  const reads = { parent: [], candidate: [] };
  for (const p of out) for (const r of p.reads ?? []) { const key = keyOfNode(r.node); if (!reads[r.side].some((x) => x.key === key)) reads[r.side].push({ key, text: r.text, drive: r.drive }); }
  for (const p of out) delete p.reads;
  Object.defineProperty(out, 'reads', { value: reads });
  return out;
}
const keyOfNode = (n) => `${n.pos}:${n.end}:${n.kind}`;
// (lane hs-proposal-reach) the read probes: each read site `e` becomes `state.pr(file, k, e)`, its value back unchanged
// (run.mjs records where lean made it)
export function readMarks(sites, abs, stateName) {
  const byKey = new Map(sites.map((e, k) => [e.key, k]));
  return (context) => {
    const f = context.factory;
    const visit = (node) => {
      const n = ts.visitEachChild(node, visit, context);
      const k = byKey.get(keyOfNode(ts.getOriginalNode(node)));
      if (k === undefined || !ts.isExpression(n)) return n;
      return f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier(stateName), 'pr'), undefined, [f.createStringLiteral(abs), f.createNumericLiteral(k), n]);
    };
    return (sf) => ts.visitNode(sf, visit);
  };
}
