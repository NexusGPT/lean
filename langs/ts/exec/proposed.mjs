// (lane w9cl, design/w9cl-untyped-js-parameter.md) a type proposed for a parameter of a JavaScript unit that declares
// none (no TypeScript annotation, no JSDoc type): the unit's own uses of the value, and what flows in at a same-file call
// site or is declared for the same name on a sibling, ground the proposal. The proposal is a claim about intent, never a
// proof basis: the proof lane still refuses the unit (common.mjs untypedJsUnit); lane B draws the unit's inputs from it,
// and the declaration reading (exec/declared.mjs) admits a drawn input by it as by a declared type. A parameter whose
// uses ground nothing (never read, only tested for truth, only handed on) has no proposal and stays `any` as before.
//
// The rules, each by its use kind (one line each in the design note):
//   call-site      a same-file call of the unit passing a typed argument: the argument's type (literals widened), a union
//   sibling-jsdoc  a `@param {T} name` of another function of the file for the same name: T, when every such tag agrees
//   property       a property read `p.f`: a record holding f (its own uses type f, else unknown)
//   method-call    a call `p.m(..)`: a record whose m is a function of that arity
//   call           a call `p(..)`: a function
//   operator       arithmetic, ordering, unary minus or plus, a Math function: number
//   string-method  a string method (`startsWith`, `trim`, ...): string
//   literal        a compare with a literal: the literal's type (null and undefined only beside another kind)
//   typeof         a `typeof p === "k"` test: each tested kind
//   array          indexing by a number, iteration, an array method: an array of the element's uses
//   length         `.length` alone: string or an array
//   conversion     a numeric conversion of p (`parseFloat(p)`): string
//   for-in         `for (k in p)` with p[k] read: a dictionary whose keys are drawn from the strings the loop tests k with
//                  (compared literals, prefixes and suffixes, its patterns' samples, a conversion's texts) and whose value
//                  has the uses of `p[k]` (an alias of it, or a string method called on it)
// The precedence is the order above: what callers pass, then a sibling's declaration, then the unit's own uses.
// LEAN_BREAK=w9cl-proposed-type: no proposal, every untyped parameter stays `any`
// (lane w9cl3, design/w9cl3-forin-reach.md) the for-in rule reads the loop's key and `p[k]` where usage.mjs's walk binds
// them (the collection's `keys` and `value` nodes, lane w9bf), and keys the dictionary with the reach rule's own keys of
// that key node (exec/forin.mjs keysOfKeyNode), each with the branch of the test it passes; spec.mjs folds the reach
// rule's record of the same parameter into the dictionary. LEAN_BREAK=w9cl3-forin-reach: the two read the loop apart
import { ts, hostFile } from '../common.mjs';
import { usage, mergeNodes } from './usage.mjs';
import { keysOfKeyNode } from './forin.mjs';
import { sampleRegex } from './regex-sample.mjs';
import { valuesOf } from './conversions.mjs';
import { broken } from '../break.mjs';

const JS_FILE = /\.(js|jsx|mjs|cjs)$/i;
const STRING_METHODS = new Set(['startsWith', 'endsWith', 'trim', 'trimStart', 'trimEnd', 'toLowerCase', 'toUpperCase', 'split', 'replace', 'replaceAll', 'match', 'matchAll', 'charAt', 'charCodeAt', 'codePointAt', 'padStart', 'padEnd', 'substring', 'substr', 'normalize', 'localeCompare', 'search']);
const NUMBER_METHODS = new Set(['toFixed', 'toPrecision', 'toExponential']); // methods only Number.prototype holds
const all = () => ({ kind: 'opaque', all: true }); // a leaf no use types: unknown, every value of it admitted
const strip = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isTypeAssertionExpression(e))) e = e.expression; return e; };
const isUndef = (v) => !!v && typeof v === 'object' && v.undefined === true;

// the indices of a unit's parameters that a JavaScript file declares no type for (`this` aside), as untypedJsUnit reads them
export function untypedParams(sf, u) {
  if (!sf || !JS_FILE.test(sf.fileName) || !u?.params) return [];
  const out = [];
  u.params.forEach((p, i) => { if (ts.isIdentifier(p.name) && p.name.text === 'this') return; if (p.type || ts.getJSDocType(p)) return; out.push(i); });
  return out;
}

// a seeded generator for the pattern samples, so a proposal is the same on every read
const fixedRng = () => { let s = 0x9e3779b9; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

// the regex a node names: a literal, or a const of the file bound to one
function regexOf(n, checker) {
  n = strip(n);
  if (!n) return null;
  if (ts.isRegularExpressionLiteral(n)) { const m = n.text.match(/^\/(.*)\/([a-z]*)$/s); return m ? { source: m[1], flags: m[2] } : null; }
  if (ts.isIdentifier(n)) { try { const d = checker.getSymbolAtLocation(n)?.valueDeclaration; if (d && ts.isVariableDeclaration(d) && d.initializer && (d.parent.flags & ts.NodeFlags.Const)) return regexOf(d.initializer, checker); } catch { return null; } }
  return null;
}

// the for-in loops over a parameter: `for (const k in p)` (p the parameter's name or an alias the reader bound)
function forInsOver(body, isTarget) {
  const out = [];
  const w = (n) => { if (ts.isForInStatement(n) && isTarget(strip(n.expression)) && ts.isVariableDeclarationList(n.initializer) && n.initializer.declarations.length === 1 && ts.isIdentifier(n.initializer.declarations[0].name)) out.push(n); ts.forEachChild(n, w); };
  if (body) w(body);
  return out;
}

// the branch a test governs inside a loop body: the then-branch of the `if` (or the true arm of the `?:`) whose condition
// holds the test, or of the `if` that tests the local a pattern match is stored in (`const m = k.match(RE); if (m) ...`);
// a negated test whose branch only leaves (`if (!m) continue;`) governs the statements after it in its block.
// { region: [nodes], cond } or null when the test guards nothing
const leaves = (st) => { while (st && ts.isBlock(st) && st.statements.length === 1) st = st.statements[0]; return !!st && (ts.isContinueStatement(st) || ts.isReturnStatement(st) || ts.isBreakStatement(st) || ts.isThrowStatement(st)); };
const negated = (e, inner) => { e = strip(e); return !!e && ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.ExclamationToken && strip(e.operand) === inner; };
function branchOf(ifSt, test) {
  if (negated(ifSt.expression, test) && leaves(ifSt.thenStatement)) { const block = ifSt.parent; if (!block || !(ts.isBlock(block) || ts.isSourceFile(block))) return null; return { region: block.statements.slice(block.statements.indexOf(ifSt) + 1), cond: null }; }
  return { region: [ifSt.thenStatement], cond: ifSt.expression };
}
function governed(test, stop) {
  let n = test;
  while (n && n !== stop) {
    const p = n.parent;
    if (!p) return null;
    if (ts.isIfStatement(p) && p.expression === n) return branchOf(p, test);
    if (ts.isConditionalExpression(p) && p.condition === n) return { region: [p.whenTrue], cond: p.condition };
    if (ts.isVariableDeclaration(p) && p.initializer === n && ts.isIdentifier(p.name)) { // the stored match: the `if` on it
      const name = p.name.text;
      const stmt = p.parent?.parent; const block = stmt?.parent;
      if (block && (ts.isBlock(block) || ts.isSourceFile(block))) for (const st of block.statements.slice(block.statements.indexOf(stmt) + 1)) {
        if (!ts.isIfStatement(st)) continue;
        const e = strip(st.expression);
        const ref = ts.isIdentifier(e) && e.text === name ? e : ts.isPrefixUnaryExpression(e) && ts.isIdentifier(strip(e.operand)) && strip(e.operand).text === name ? strip(e.operand) : null;
        if (ref) return branchOf(st, ref);
        if (new RegExp(`\\b${name}\\b`).test(st.expression.getText())) return { region: [st.thenStatement], cond: st.expression };
      }
      return null;
    }
    if (ts.isStatement(p) && !ts.isExpressionStatement(p) && !ts.isVariableStatement(p)) return null;
    n = p;
  }
  return null;
}
const within = (n, region) => { for (let x = n; x; x = x.parent) if (region.includes(x)) return true; return false; };

// the keys a for-in loop's variable is drawn from, each with the branch the test that names it governs: the strings the
// loop compares the key with, its prefixes and suffixes, the samples of a pattern it is matched with (and those samples
// carrying a suffix or prefix the loop tests inside the pattern's branch, that test's branch theirs), a conversion's
// texts (usage.mjs on the key), and `k0`, a key no test names. [{ key, at: { region, cond } | null }]
function keysOf(loop, keyNode, checker, one = false) {
  const out = [];
  const add = (k, at = null) => { if (typeof k === 'string' && k.length <= 80 && !out.some((x) => x.key === k) && out.length < 24) out.push({ key: k, at }); };
  const affixes = [], patterns = [], named = [];
  const keySym = (() => { try { return checker.getSymbolAtLocation(loop.initializer.declarations[0].name); } catch { return null; } })();
  const isKey = (e) => { e = strip(e); try { return !!e && ts.isIdentifier(e) && !!keySym && checker.getSymbolAtLocation(e) === keySym; } catch { return false; } };
  const w = (n) => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.name)) {
      const m = n.expression.name.text, a0 = n.arguments[0] && strip(n.arguments[0]), recv = n.expression.expression;
      if ((m === 'startsWith' || m === 'endsWith') && a0 && ts.isStringLiteralLike(a0)) { if (isKey(recv)) named.push({ key: m === 'startsWith' ? `${a0.text}k` : `k${a0.text}`, test: n }); else affixes.push({ text: a0.text, prefix: m === 'startsWith', test: n }); }
      if (m === 'includes' && a0 && ts.isStringLiteralLike(a0) && isKey(recv)) named.push({ key: a0.text, test: n });
      if ((m === 'match' || m === 'matchAll' || m === 'search') && isKey(recv) && a0) { const re = regexOf(a0, checker); if (re) patterns.push({ re, test: n }); }
      if ((m === 'test' || m === 'exec') && a0 && isKey(a0)) { const re = regexOf(recv, checker); if (re) patterns.push({ re, test: n }); }
    }
    if (ts.isBinaryExpression(n) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken].includes(n.operatorToken.kind)) {
      for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) { const lb = strip(b); if (isKey(a) && lb && ts.isStringLiteralLike(lb)) named.push({ key: lb.text, test: n }); }
    }
    ts.forEachChild(n, w);
  };
  w(loop.statement);
  for (const x of named) add(x.key, governed(x.test, loop.statement));
  const pats = patterns.map(({ re, test }) => { let rx = null; try { rx = new RegExp(re.source, re.flags.replace(/[gy]/g, '')); } catch { rx = null; } return { re, test, rx, at: governed(test, loop.statement) }; });
  if (one) {
    // (lane w9cl3) the reach rule's keys of the key node, each with the branch of the first pattern test it passes (and
    // of an affix test inside that branch it carries); a pattern no such key passes is sampled below as before
    const branchOf = (k) => {
      for (const p of pats) {
        if (!p.rx || !p.rx.test(k)) continue;
        for (const x of affixes) { if (p.at && !within(x.test, p.at.region)) continue; if (x.prefix ? k.startsWith(x.text) : k.endsWith(x.text)) return governed(x.test, loop.statement) ?? p.at; }
        return p.at;
      }
      return null;
    };
    for (const k of keysOfKeyNode(keyNode)) add(k, branchOf(k));
  } else {
    for (const c of keyNode?.compares ?? []) add(c);
    for (const f of keyNode?.converts ?? []) for (const v of valuesOf(f)) add(v);
  }
  const rng = fixedRng();
  for (const { re, test, rx, at } of pats) {
    if (one && rx && out.some((x) => x.at === at && rx.test(x.key))) continue; // (lane w9cl3) the reach rule's sample of it stands
    const s = (sampleRegex(re.source, rng, 1) ?? []).find((x) => rx && rx.test(x));
    if (s === undefined) continue;
    add(s, at);
    for (const x of affixes) { const k = x.prefix ? x.text + s : s + x.text; if (at && !within(x.test, at.region)) continue; if (rx.test(k)) add(k, governed(x.test, loop.statement) ?? at); }
  }
  add('k0');
  return out;
}

// a declared-style spec of one usage node (the rules above), or null when no use grounds one; `from` collects the kinds
function shapeOf(node, from, depth = 0, extra = null) {
  if (depth > 5) return all();
  const opts = [];
  const note = (k) => { if (!from.includes(k)) from.push(k); };
  if (extra?.dict) { opts.push(extra.dict); note('for-in'); }
  const fields = node ? Object.entries(node.fields) : [];
  if (node && node.called != null) { opts.push({ kind: 'function', arity: node.called }); note('call'); }
  const arrayish = node && (node.elem || node.array) && !node.string;
  if (arrayish) { opts.push({ kind: 'array', of: node.elem ? shapeOf(node.elem, [], depth + 1) ?? all() : all() }); note('array'); }
  else if (fields.length && !extra?.dict) {
    const rec = { kind: 'record', fields: {} };
    for (const [k, child] of fields) {
      if (child.called != null && NUMBER_METHODS.has(k)) continue; // a number method: the value is a number (below)
      if (child.called != null) { rec.fields[k] = { spec: { kind: 'function', arity: child.called }, optional: false }; note('method-call'); continue; }
      rec.fields[k] = { spec: shapeOf(child, [], depth + 1) ?? all(), optional: !!child.inTested }; note('property');
    }
    if (Object.keys(rec.fields).length) opts.push(rec);
  }
  if (!node) return opts.length ? (opts.length === 1 ? opts[0] : { kind: 'union', options: opts }) : null;
  const lit = (t) => node.compares.some((c) => typeof c === t);
  const typeofs = node.typeofs ?? [];
  if (!arrayish && (node.string || lit('string') || (node.includes ?? []).some((x) => typeof x === 'string') || typeofs.includes('string') || node.converted || (node.converts ?? []).length)) {
    opts.push({ kind: 'string' });
    note(node.converted || (node.converts ?? []).length ? 'conversion' : typeofs.includes('string') ? 'typeof' : lit('string') && !node.string ? 'literal' : 'string-method');
  }
  const numberMethod = fields.some(([k, f]) => f.called != null && NUMBER_METHODS.has(k));
  if (node.numeric || lit('number') || typeofs.includes('number') || numberMethod) { opts.push({ kind: 'number' }); if (node.numeric) note('operator'); if (lit('number')) note('literal'); if (numberMethod) note('number-method'); if (typeofs.includes('number')) note('typeof'); }
  if (lit('boolean') || typeofs.includes('boolean')) { opts.push({ kind: 'boolean' }); note(lit('boolean') ? 'literal' : 'typeof'); }
  if (typeofs.includes('function') && node.called == null) { opts.push({ kind: 'function', arity: 0 }); note('typeof'); }
  if (typeofs.includes('object') && !opts.some((o) => ['record', 'array', 'dict'].includes(o.kind))) { opts.push({ kind: 'dict', value: all() }); note('typeof'); }
  if (!arrayish && !opts.some((o) => o.kind === 'string') && node.len) { opts.push({ kind: 'string' }, { kind: 'array', of: all() }); note('length'); }
  if (!opts.length) return null; // truthiness alone, null or undefined compares alone: no type
  if (node.compares.some((c) => c === null)) opts.push({ kind: 'null' });
  if (node.compares.some(isUndef) || typeofs.includes('undefined')) opts.push({ kind: 'undefined' });
  return opts.length === 1 ? opts[0] : { kind: 'union', options: opts };
}

// a spec as TypeScript writes the type, for the record
// `written` (lane w9cl2): the text the file's type check reads the proposal by, saying exactly what the spec admits and
// no more: a leaf no use types admits every value and constrains no use (any, where `unknown` would refuse every use),
// a function is admitted whatever its arity (any arguments), a record is open as lean's records are (a key it does not
// name may be present: design/open-datatype.md), a kind with no text here is any, a function type inside a union or
// an array is parenthesized. A dictionary whose value depends on its key (byKey) is written with each such key and its
// value, any for the rest: TypeScript has no type pairing a loop's key with the value read under its test
export function typeText(s, d = 0, written = false) {
  const top = written ? 'any' : 'unknown';
  if (!s || d > 6) return top;
  const inner = (x) => { const t = typeText(x, d + 1, written); return written && /=>/.test(t) ? `(${t})` : t; };
  switch (s.kind) {
    case 'opaque': return top;
    case 'string': case 'number': case 'boolean': case 'null': case 'undefined': case 'bigint': return s.kind;
    case 'literal': return s.values.map((v) => JSON.stringify(v)).join(' | ');
    case 'function': return written ? '(...args: any[]) => any' : `(${Array.from({ length: s.arity ?? 0 }, (_, i) => `a${i}: unknown`).join(', ')}) => unknown`;
    case 'array': { const t = inner(s.of); return /[|&>]/.test(t) ? `Array<${t}>` : `${t}[]`; }
    case 'dict': return written && s.byKey ? `{ ${[...Object.entries(s.byKey).map(([k, v]) => `${JSON.stringify(k)}: ${typeText(v, d + 1, written)}`), '[k: string]: any', '[k: symbol]: any'].join('; ')} }` : `Record<string, ${typeText(s.value, d + 1, written)}>`;
    case 'record': return `{ ${[...Object.entries(s.fields).map(([k, f]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}${f.optional ? '?' : ''}: ${typeText(f.spec, d + 1, written)}`), ...(written ? ['[k: string]: any', '[k: symbol]: any'] : [])].join('; ')} }`;
    case 'union': return s.options.map((o) => inner(o)).join(' | ');
    case 'tuple': return `[${s.items.map((x) => typeText(x, d + 1, written)).join(', ')}]`;
    default: return written ? top : s.kind;
  }
}

// the for-in reading of one root: the dictionary its loops make of it, its keys (keysOf) each with the value the branch
// its test governs reads (`byKey`: a string method on `p[k]`, a typeof test, a loop over an alias of `p[k]`), the rest
// with the value every read of `p[k]` makes (an alias read as an extra usage root, its own loops one level deeper)
function forInDict(ctx, isTarget, depth, collAt = () => null) {
  const { sf, checker, u, unitName } = ctx;
  if (depth > 2) return null;
  const loops = forInsOver(u.body, isTarget);
  if (!loops.length) return null;
  const keys = [], byKey = {}, from = [], values = [];
  const push = (xs, o) => { if (o && !xs.some((x) => JSON.stringify(x) === JSON.stringify(o))) xs.push(o); };
  for (const loop of loops) {
    const keyId = loop.initializer.declarations[0].name;
    const keySym = (() => { try { return checker.getSymbolAtLocation(keyId); } catch { return null; } })();
    const isKeyIndex = (e) => { e = strip(e); if (!e || !ts.isElementAccessExpression(e) || !isTarget(strip(e.expression))) return false; const a = strip(e.argumentExpression); try { return ts.isIdentifier(a) && checker.getSymbolAtLocation(a) === keySym; } catch { return false; } };
    // the aliases of `p[k]` (`const v = p[k]`)
    const aliases = [];
    const w = (n) => { if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && isKeyIndex(n.initializer)) aliases.push(n.name); ts.forEachChild(n, w); };
    w(loop.statement);
    const aliasSyms = aliases.map((id) => { try { return checker.getSymbolAtLocation(id); } catch { return null; } });
    const isAlias = (e) => { e = strip(e); if (!e || !ts.isIdentifier(e)) return -1; let s = null; try { s = checker.getSymbolAtLocation(e); } catch { s = null; } return s ? aliasSyms.indexOf(s) : -1; };
    const one = !broken('w9cl3-forin-reach');
    const inner = aliases.map((id, j) => forInDict(ctx, (e) => isAlias(e) === j, depth + 1, (x) => collAt(x)?.value)); // (lane w9cl3) an alias of p[k] is bound to p's value node
    // what one region reads of `p[k]`: a string method on it or on an alias, an alias tested with typeof, a loop over an alias
    const readsIn = (region, cond) => {
      const got = [];
      const v = (n) => {
        if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.name) && STRING_METHODS.has(n.name.text) && ts.isCallExpression(n.parent) && n.parent.expression === n && (isKeyIndex(n.expression) || isAlias(n.expression) >= 0)) push(got, { kind: 'string' });
        if (ts.isForInStatement(n) && isAlias(n.expression) >= 0 && inner[isAlias(n.expression)]) push(got, inner[isAlias(n.expression)]);
        ts.forEachChild(n, v);
      };
      for (const r of region ?? []) v(r);
      const t = (n) => { if (ts.isBinaryExpression(n) && ts.isTypeOfExpression(strip(n.left)) && (isAlias(strip(n.left).expression) >= 0 || isKeyIndex(strip(n.left).expression)) && ts.isStringLiteralLike(strip(n.right))) { const k = strip(n.right).text; if (k === 'object' && !got.some((o) => o.kind === 'dict')) push(got, { kind: 'dict', value: all() }); if (k === 'string') push(got, { kind: 'string' }); if (k === 'number') push(got, { kind: 'number' }); } ts.forEachChild(n, t); };
      if (cond) t(cond);
      return got.length === 0 ? null : got.length === 1 ? got[0] : { kind: 'union', options: got };
    };
    let use = null; try { use = usage(sf, unitName, checker, { roots: [keyId, ...aliases] }); } catch { use = null; }
    // (lane w9cl3) the key's and each alias's reads: the extra roots, and the collection's key and value nodes the walk
    // binds them to (usage.mjs for-in and `p[k]`, lane w9bf), where every read lands while that binding is on
    const coll = one ? collAt(use) : null;
    const keyNode = one ? mergeNodes(use?.locals?.[0]?.node ?? null, coll?.keys ?? null) : use?.locals?.[0]?.node ?? null;
    const aliasNode = (j) => (one ? mergeNodes(use?.locals?.[j + 1]?.node ?? null, coll?.value ?? null) : use?.locals?.[j + 1]?.node ?? null);
    for (const { key, at } of keysOf(loop, keyNode, checker, one)) {
      if (keys.includes(key) || keys.length >= 24) continue;
      keys.push(key);
      const r = at ? readsIn(at.region, at.cond) : null;
      if (r && !broken('w9cl-key-branches')) byKey[key] = r; // LEAN_BREAK=w9cl-key-branches: every key takes the dictionary's own value
    }
    aliases.forEach((id, j) => {
      const node = aliasNode(j);
      const s = shapeOf(node, from, depth + 1, inner[j] ? { dict: inner[j] } : null);
      if (s) for (const o of s.kind === 'union' ? s.options : [s]) push(values, o);
    });
    { const r = readsIn([loop.statement], null); if (r) for (const o of r.kind === 'union' ? r.options : [r]) push(values, o); }
  }
  const value = values.length === 0 ? all() : values.length === 1 ? values[0] : { kind: 'union', options: values };
  return { kind: 'dict', value, keys, ...(Object.keys(byKey).length ? { byKey } : {}) };
}

// the same-file call sites of a unit: the arguments at one parameter, each a checker type (null: an untyped argument)
function callSiteTypes(sf, checker, u, i) {
  const target = u.fn ?? u.node;
  let targetSym = null;
  try { targetSym = target?.name ? checker.getSymbolAtLocation(target.name) : null; } catch { targetSym = null; }
  if (!targetSym && u.node && ts.isVariableDeclaration(u.node.parent ?? {})) try { targetSym = checker.getSymbolAtLocation(u.node.parent.name); } catch { targetSym = null; }
  if (!targetSym) return [];
  const out = [];
  const w = (n) => {
    if (ts.isCallExpression(n) && n.arguments[i] && !n.arguments.slice(0, i + 1).some(ts.isSpreadElement)) {
      const c = strip(n.expression);
      const id = ts.isIdentifier(c) ? c : ts.isPropertyAccessExpression(c) ? c.name : null;
      let s = null; try { s = id ? checker.getSymbolAtLocation(id) : null; if (s && (s.flags & ts.SymbolFlags.Alias)) s = checker.getAliasedSymbol(s); } catch { s = null; }
      if (s && s === targetSym) {
        let t = null; try { t = checker.getTypeAtLocation(n.arguments[i]); } catch { t = null; }
        const loose = !t || !!(t.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) || (t.flags & ts.TypeFlags.Object && ts.isObjectLiteralExpression(strip(n.arguments[i])) && !t.getProperties().length) || (ts.isArrayLiteralExpression(strip(n.arguments[i])) && !strip(n.arguments[i]).elements.length);
        out.push({ line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1, type: loose ? null : t });
      }
    }
    ts.forEachChild(n, w);
  };
  w(sf);
  return out;
}

// the `@param {T} name` tags of the file's other functions for this name: their types, when every tag agrees
function siblingDoc(sf, checker, u, name) {
  const found = [];
  const w = (n) => {
    if (ts.isJSDocParameterTag(n) && n.typeExpression && ts.isIdentifier(n.name) && n.name.text === name) {
      const fn = n.parent?.parent; // the tag's comment's host
      if (fn !== (u.fn ?? u.node)) { let t = null; try { t = checker.getTypeFromTypeNode(n.typeExpression.type); } catch { t = null; } if (t && !(t.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown))) found.push({ line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1, text: n.typeExpression.type.getText(sf), type: t }); }
    }
    if (n.jsDoc) for (const d of n.jsDoc) w(d);
    ts.forEachChild(n, w);
  };
  w(sf);
  if (!found.length || found.some((f) => f.text !== found[0].text)) return null;
  return found[0];
}

// every untyped parameter of the unit and its proposal: { index, name, uses: { kind: count }, from, text, spec } with
// `spec` a declared-style spec (exec/declared.mjs member), or { index, name, uses, proposal: null } when nothing grounds
// one. `typeSpec(t)` turns a checker type into lane B's spec (spec.mjs specOf's own reading); `use` is usage.mjs's
// tree of the unit, read here when not given
export function proposeParams({ sf, checker, u, unitName, typeSpec, use = null }) {
  const idx = untypedParams(sf, u);
  if (!idx.length || broken('w9cl-proposed-type')) return [];
  if (!use) { try { use = usage(sf, unitName, checker); } catch { use = null; } }
  return idx.map((i) => {
    const p = u.params[i];
    const name = ts.isIdentifier(p.name) ? p.name.text : p.name.getText(sf);
    const node = use?.params?.[i]?.node ?? null;
    const uses = census(node);
    const sites = callSiteTypes(sf, checker, u, i);
    const typed = sites.filter((s) => s.type);
    if (sites.length) uses['call-site'] = typed.length;
    const doc = ts.isIdentifier(p.name) ? siblingDoc(sf, checker, u, name) : null;
    if (doc) uses['sibling-jsdoc'] = 1;
    let sym = null; try { sym = ts.isIdentifier(p.name) ? checker.getSymbolAtLocation(p.name) : null; } catch { sym = null; }
    const dict = sym ? forInDict({ sf, checker, u, unitName }, (e) => { try { return ts.isIdentifier(e) && checker.getSymbolAtLocation(e) === sym; } catch { return false; } }, 0, (x) => x?.params?.[i]?.node ?? null) : null;
    if (dict) uses['for-in'] = 1;
    const optional = !!p.initializer || !!p.questionToken;
    let spec = null, text = null, written = null; const from = []; // written: the spec as the type check reads it (withdrawnBy)
    if (typed.length && typeSpec) {
      const ts0 = []; const texts = [];
      for (const s of typed) { const t = s.type.isLiteral?.() || (s.type.flags & (ts.TypeFlags.BooleanLiteral)) ? checker.getBaseTypeOfLiteralType(s.type) : s.type; const tx = checker.typeToString(t); if (!texts.includes(tx)) { texts.push(tx); ts0.push(t); } }
      const specs = ts0.map((t) => typeSpec(t));
      if (specs.every((s) => s && s.kind !== 'opaque')) { spec = specs.length === 1 ? specs[0] : { kind: 'union', options: specs }; text = texts.join(' | '); from.push('call-site'); }
    }
    if (!spec && doc && typeSpec) { const s = typeSpec(doc.type); if (s && s.kind !== 'opaque') { spec = s; text = doc.text; from.push('sibling-jsdoc'); } }
    if (!spec) { spec = shapeOf(node, from, 0, dict ? { dict } : null); text = spec ? typeText(spec) : null; }
    if (spec && optional && !(spec.kind === 'union' && spec.options.some((o) => o.kind === 'undefined')) && spec.kind !== 'undefined') { spec = spec.kind === 'union' ? { ...spec, options: [...spec.options, { kind: 'undefined' }] } : { kind: 'union', options: [spec, { kind: 'undefined' }] }; text = `${text} | undefined`; }
    if (spec) written = typeText(spec, 0, true);
    return spec ? { index: i, name, uses, from, text, written, spec } : { index: i, name, uses, proposal: null };
  });
}

// the use kinds a usage node holds, counted (the census's columns)
export function census(node) {
  const out = {};
  if (!node) return out;
  const bump = (k, n = 1) => { if (n) out[k] = (out[k] ?? 0) + n; };
  const fields = Object.values(node.fields ?? {});
  bump('property', fields.filter((f) => f.called == null).length);
  bump('method-call', fields.filter((f) => f.called != null).length);
  if (node.called != null) bump('call');
  if (node.numeric) bump('operator');
  if (node.string || (node.includes ?? []).length) bump('string-method');
  bump('literal', (node.compares ?? []).filter((c) => c !== null && !isUndef(c)).length);
  bump('typeof', (node.typeofs ?? []).length);
  if (node.elem || node.array) bump('array');
  if (node.len) bump('length');
  if (node.converted || (node.converts ?? []).length) bump('conversion');
  if (node.truthy) bump('truthiness');
  return out;
}

// (lane w9cl2, design/w9cl2-proposal-constraints.md) a proposal is a hypothesis about a parameter: it may narrow what lane
// B draws, never change what the program means or what the program's own type check accepts. Two readings bound it:
//   contract   (rule 1) the parameter of a position with a declared contract keeps the contract's type: a method that
//              overrides a base class's member or implements an interface's (`implements`, JSDoc `@implements`), a function
//              whose position types it (a contextually typed function or object-literal method, a typed property, a
//              callback slot the unit is handed to by name: an argument, an initializer, an assigned value), a signature a
//              declaration file holds for the same name. A typed contract is the parameter's type; a contract that
//              declares nothing for it (any, unknown) accepts every value, so no narrower proposal stands.
//   diagnostic (rule 2) the unit's file is type-checked with each remaining proposal written on its parameter (an inline
//              `/** @type {T} */`); a diagnostic the file without proposals does not have withdraws the proposal it names
//              (it lies on the parameter, at a read of it, at an argument a same-file call passes it, or quotes its name),
//              and every proposal of the unit when it names none. The parameter keeps its previous reading.
// LEAN_BREAK=w9cl2-contract: no contract is read; LEAN_BREAK=w9cl2-diagnostic: no proposal is type-checked
const isTop = (t) => !!t && !!(t.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown));
// the call signatures a contract type holds (a union's members' too)
const sigsOf = (checker, t) => { if (!t) return []; try { return checker.getSignaturesOfType(t, ts.SignatureKind.Call).concat(t.isUnion?.() ? t.types.flatMap((x) => checker.getSignaturesOfType(x, ts.SignatureKind.Call)) : []); } catch { return []; } };
// the type a signature gives its parameter i, null when it passes none there
function paramTypeOf(checker, sig, i, at) {
  const ps = sig.parameters;
  const decl = sig.declaration;
  const restAt = decl?.parameters ? decl.parameters.findIndex((p) => p.dotDotDotToken) : -1;
  let sym = ps[i];
  if (!sym && restAt >= 0 && i >= restAt) sym = ps[restAt];
  if (!sym) return null;
  let t = checker.getTypeOfSymbolAtLocation(sym, at);
  if (restAt >= 0 && ps.indexOf(sym) === restAt) { const el = checker.getIndexTypeOfType?.(t, ts.IndexKind.Number); t = el ?? t; }
  return t;
}

// rule 1: the contracts of the unit's parameter i, [{ from, at, type }] (type null when the contract passes nothing there).
// A signature whose declaration is the unit itself is the unit's own reading, never a contract
export function contractsOf(checker, sf, u, i) {
  if (broken('w9cl2-contract')) return [];
  const fn = u.fn ?? u.node;
  if (!fn) return [];
  const out = [];
  const add = (from, owner, sigs) => { for (const sig of sigs) { if (!sig || sig.declaration === fn) continue; let t = null; try { t = paramTypeOf(checker, sig, i, fn); } catch { t = null; } out.push({ from, at: owner, type: t }); } };
  const line = (n) => { try { const f = n.getSourceFile(); return `${path_(f.fileName)}:${f.getLineAndCharacterOfPosition(n.getStart(f)).line + 1}`; } catch { return null; } };
  const typeOfMember = (holder, name, at) => { const prop = holder && checker.getPropertyOfType(holder, name); if (!prop) return null; const d = prop.valueDeclaration ?? prop.declarations?.[0]; if (d === fn) return null; return { t: checker.getTypeOfSymbolAtLocation(prop, at), d }; };
  try {
    // a class member: the same name on the class it extends (instance or static side) and on each interface it implements
    if (u.cls && u.method && u.method !== 'constructor' && !u.accessor) {
      const sides = [];
      const ext = ts.getClassExtendsHeritageElement?.(u.cls);
      if (ext) { const ctor = checker.getTypeAtLocation(ext.expression); if (u.isStatic) sides.push(['override', ctor]); else { const inst = checker.getTypeAtLocation(ext); sides.push(['override', inst]); } }
      if (!u.isStatic) for (const node of ts.getEffectiveImplementsTypeNodes?.(u.cls) ?? []) sides.push(['implements', checker.getTypeAtLocation(node)]);
      for (const [from, holder] of sides) { const m = typeOfMember(holder, u.method, fn); if (m) add(from, line(m.d), sigsOf(checker, m.t)); }
    }
    // a function or method whose own position types it: the contextual type of the expression, of an object literal's member
    if (ts.isFunctionExpression(fn) || ts.isArrowFunction(fn)) add('slot', line(fn), sigsOf(checker, checker.getContextualType(fn)));
    else if (ts.isMethodDeclaration(fn) && ts.isObjectLiteralExpression(fn.parent) && fn.name && !ts.isComputedPropertyName(fn.name)) { const holder = checker.getContextualType(fn.parent); const m = holder ? typeOfMember(holder, fn.name.text, fn) : null; if (m) add('slot', line(m.d), sigsOf(checker, m.t)); }
    // the unit handed by name to a typed position of the file, and a declaration file's signature for the same name
    let sym = null;
    const nameNode = ts.isFunctionDeclaration(fn) ? fn.name : (ts.isFunctionExpression(fn) || ts.isArrowFunction(fn)) && ts.isVariableDeclaration(fn.parent) ? fn.parent.name : null;
    if (nameNode && ts.isIdentifier(nameNode)) sym = checker.getSymbolAtLocation(nameNode);
    if (sym) {
      for (const d of sym.declarations ?? []) if (d !== fn && d.getSourceFile().isDeclarationFile && ts.isFunctionLike(d)) { const sig = checker.getSignatureFromDeclaration(d); if (sig) add('declaration', line(d), [sig]); }
      const w = (n) => {
        if (ts.isIdentifier(n) && n !== nameNode && n.text === nameNode.text && !(n.parent && ts.isCallExpression(n.parent) && n.parent.expression === n)) { // a reference, not a call of it
          let s = null; try { s = checker.getSymbolAtLocation(n); if (s && (s.flags & ts.SymbolFlags.Alias)) s = checker.getAliasedSymbol(s); } catch { s = null; }
          if (s === sym) { let c = null; try { c = checker.getContextualType(n); } catch { c = null; } if (c) add('slot', line(n), sigsOf(checker, c)); }
        }
        ts.forEachChild(n, w);
      };
      w(sf);
    }
  } catch { return out; }
  return out;
}
const path_ = (f) => f.split(/[\\/]/).slice(-1)[0];

// rule 1 for one parameter: null (no contract), { untyped: true } (a contract declares nothing for it: every value), or
// { types } the contract types (one per signature, each a parameter type the program declares)
export function contractOf(checker, sf, u, i) {
  const cs = contractsOf(checker, sf, u, i).filter((c) => c.type);
  if (!cs.length) return null;
  const from = [...new Set(cs.map((c) => c.from))];
  const at = [...new Set(cs.map((c) => c.at).filter(Boolean))];
  if (cs.some((c) => isTop(c.type))) return { untyped: true, from, at };
  const types = []; const texts = [];
  for (const c of cs) { const tx = checker.typeToString(c.type); if (!texts.includes(tx)) { texts.push(tx); types.push(c.type); } }
  return { untyped: false, from, at, types, text: texts.join(' | ') };
}

// rule 2: the proposals [{ index, written }] of unit u written on its parameters, the file type-checked with them in place
// (a program of the same roots and options over the edited text, every other file's source reused); returns Map index ->
// { code, message } of the diagnostic that withdraws it. Remembered per file text, unit and proposals
const withdrawMemo = new Map();
const keyOf = (d) => `${d.code}|${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`;
const diagsOf = (program, sf) => { try { return [...program.getSyntacticDiagnostics(sf), ...program.getSemanticDiagnostics(sf)]; } catch { return null; } };
export function withdrawnBy({ program, sf, checker, u, proposals }) {
  const out = new Map();
  const want = proposals.filter((p) => p.written);
  if (!want.length || !program || broken('w9cl2-diagnostic')) return out;
  const memo = `${sf.fileName}\0${sf.text.length}\0${hashText(sf.text)}\0${u.name}\0${want.map((p) => `${p.index}:${p.written}`).join('\0')}`;
  if (withdrawMemo.has(memo)) return withdrawMemo.get(memo);
  // both readings, with and without the proposals, run with the program's options but noImplicitAny and strictNullChecks
  // off: the check asks whether a proposal contradicts a type the program holds, and a strictness the program itself does
  // not meet (a value TypeScript leaves implicitly any, an absent value under strict null checks) contradicts nothing
  const base0 = relaxedBase(program, sf);
  if (!base0) { withdrawMemo.set(memo, out); return out; }
  const { program: p0, diagnostics: base, options } = base0;
  // a diagnostic is the file's own when the file without proposals has one of its code at the same place (its message may
  // differ: it prints the parameter's type); one inside a written type, or of a code the place did not have, is added
  const placeKey = (code, pos) => `${code}@${pos}`;
  const baseCount = new Map(); for (const d of base) { const k = d.file && d.start != null ? placeKey(d.code, d.start) : keyOf(d); baseCount.set(k, (baseCount.get(k) ?? 0) + 1); }
  const params = u.params;
  // the names of the parameters, their symbols (a read of one), the calls of the unit in the file (an argument passed to one)
  const symOf = (n) => { try { return checker.getSymbolAtLocation(n); } catch { return null; } };
  const paramSyms = params.map((p) => (ts.isIdentifier(p.name) ? symOf(p.name) : null));
  const check = (set) => {
    // the edited text: each proposal an inline type on its parameter, inserted back to front so the offsets hold
    // and every untyped parameter of the unit (written or not) takes an initializer of any: in a JavaScript file a type on
    // one parameter makes every parameter required, which the program does not say (the arity stays as it was)
    const edits = set.map((p) => ({ index: p.index, at: params[p.index].getStart(sf), text: `/** @type {${p.written}} */ ` }));
    for (const k of untypedParams(sf, u)) { const q = params[k]; if (!q.initializer && !q.dotDotDotToken && !q.questionToken) edits.push({ index: k, at: q.name.getEnd(), text: ' = /** @type {any} */ (undefined)' }); }
    edits.sort((a, b) => b.at - a.at);
    let text = sf.text; for (const e of edits) text = text.slice(0, e.at) + e.text + text.slice(e.at);
    const asc = [...edits].sort((a, b) => a.at - b.at);
    const toOld = (pos) => { let d = 0; for (const e of asc) { const startNew = e.at + d; if (pos < startNew) break; if (pos < startNew + e.text.length) return { inEdit: e.index }; d += e.text.length; } return { pos: pos - d }; };
    const sf2 = ts.createSourceFile(sf.fileName, text, sf.languageVersion, true, sf.scriptKind);
    let p2; try { p2 = ts.createProgram({ rootNames: p0.getRootFileNames(), options, host: reuseHost(p0, options, sf2), oldProgram: p0 }); } catch { return null; }
    const s2 = p2.getSourceFile(sf.fileName) ?? sf2;
    const after = diagsOf(p2, s2);
    if (!after) return null;
    const left = new Map(baseCount); const added = [];
    for (const d of after) { const m = d.file && d.start != null ? toOld(d.start) : null; if (m?.inEdit != null) { added.push(d); continue; } const k = m ? placeKey(d.code, m.pos) : keyOf(d); const n = left.get(k) ?? 0; if (n > 0) left.set(k, n - 1); else added.push(d); }
    return added.map((d) => {
      const message = ts.flattenDiagnosticMessageText(d.messageText, ' ');
      const named = new Set();
      if (d.file && d.start != null) {
        const m = toOld(d.start);
        if (m.inEdit != null) named.add(m.inEdit);
        else {
          const node = nodeAt(sf, m.pos);
          for (let n = node; n && n !== sf; n = n.parent) {
            if (ts.isIdentifier(n)) { const s = symOf(n); let k = s ? paramSyms.indexOf(s) : -1; const d = s?.valueDeclaration; if (k < 0 && d && d.getSourceFile?.() === sf) k = params.findIndex((q) => d.pos >= q.pos && d.end <= q.end); if (k >= 0) { named.add(k); break; } } // a read of the parameter, or of a name its pattern binds
            if (n.parent && ts.isCallExpression(n.parent) && n.parent.arguments.includes(n)) { const callee = strip(n.parent.expression); const id = ts.isIdentifier(callee) ? callee : ts.isPropertyAccessExpression(callee) ? callee.name : null; let s = id ? symOf(id) : null; if (s && (s.flags & ts.SymbolFlags.Alias)) { try { s = checker.getAliasedSymbol(s); } catch { s = null; } } const own = u.fn?.name ? symOf(u.fn.name) : (u.fn && ts.isVariableDeclaration(u.fn.parent ?? {}) ? symOf(u.fn.parent.name) : null); if (s && own && s === own) { named.add(n.parent.arguments.indexOf(n)); break; } }
            if (n === u.fn) break;
          }
        }
      }
      for (const p of set) { const nm = ts.isIdentifier(params[p.index].name) ? params[p.index].name.text : null; if (nm && message.includes(`'${nm}'`)) named.add(p.index); }
      return { code: d.code, message: message.slice(0, 300), named: [...named].filter((k) => set.some((p) => p.index === k)) };
    });
  };
  // first every proposal together: a diagnostic withdraws the proposals it names, one that names none every proposal; then
  // the proposals left, once more: any diagnostic they still add withdraws them all
  let set = want;
  for (let round = 0; round < 2 && set.length; round++) {
    const added = check(set);
    if (!added || !added.length) break;
    const unnamed = added.find((a) => !a.named.length);
    for (const p of set) {
      const a = added.find((x) => x.named.includes(p.index)) ?? unnamed ?? (round === 1 ? added[0] : null);
      if (a) out.set(p.index, { code: a.code, message: a.message });
    }
    set = set.filter((p) => !out.has(p.index));
  }
  withdrawMemo.set(memo, out);
  return out;
}
const path_norm = (f) => f.replace(/\\/g, '/');
// a host over a program's own source files (none read again), the one file `edited` replaces
function reuseHost(program, options, edited) {
  const host = ts.createCompilerHost(options, true);
  const getSF = host.getSourceFile;
  host.getSourceFile = (f, lv, onErr, fresh) => (edited && path_norm(f) === path_norm(edited.fileName) ? edited : hostFile(program, f) ?? getSF.call(host, f, lv, onErr, fresh));
  return host;
}
// the file's diagnostics under the relaxed options (withdrawnBy), one program per program and file
const relaxedMemo = new WeakMap();
function relaxedBase(program, sf) {
  let m = relaxedMemo.get(program); if (!m) relaxedMemo.set(program, (m = new Map()));
  if (m.has(sf.fileName)) return m.get(sf.fileName);
  let r = null;
  try {
    const options = { ...program.getCompilerOptions(), noImplicitAny: false, strictNullChecks: false };
    const p0 = ts.createProgram({ rootNames: program.getRootFileNames(), options, host: reuseHost(program, options, null), oldProgram: program });
    const s0 = p0.getSourceFile(sf.fileName);
    const diagnostics = s0 ? diagsOf(p0, s0) : null;
    r = diagnostics ? { program: p0, diagnostics, options } : null;
  } catch { r = null; }
  m.set(sf.fileName, r);
  return r;
}
// the innermost node of the file holding a position
function nodeAt(sf, pos) {
  let hit = sf;
  const w = (n) => { if (pos >= n.getStart(sf) && pos < n.getEnd()) { hit = n; ts.forEachChild(n, w); } };
  ts.forEachChild(sf, w);
  return hit;
}
function hashText(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
