// The library rows of stage 5 (design/library-rows.md): built-ins the ordinary lane reads from the rows of
// translate/library.json whose `lane` is `ordinary`. The lint and the translator share these predicates, so the lint
// admits exactly the calls the translator reads.
import { selfPath } from './exec/file-url.mjs'; // (lane m-world-restate, design/file-url.md)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ts, isArrayLike } from './common.mjs';
import { broken } from './break.mjs'; // the one --break convention (A6; names in tests/break.mjs)

// The module rows (translate/library.json, `receiver: module`; design/w2b-node-fakes.md): a member of a Node core module
// read as a pure bodiless function. The call is `<binding>.<member>(...)` on a default, namespace or `import = require`
// binding of a listed specifier, or `<member>(...)` on a named import of it; the row's reading is `uninterpreted`; with
// `arguments: string` every argument is a string (the type the row's function never throws on). Any other call, a
// row whose reading is a world read included, stays the transition it was. The table is LEAN_LIBRARY_TABLE when set.
const tables = new Map();
const moduleRows = () => {
  const file = process.env.LEAN_LIBRARY_TABLE || path.join(path.dirname(selfPath(import.meta.url)), 'translate/library.json');
  if (!tables.has(file)) tables.set(file, JSON.parse(fs.readFileSync(file, 'utf8')).operations.filter((o) => o.receiver === 'module' && o.reading === 'uninterpreted' && Array.isArray(o.module) && typeof o.member === 'string'));
  return tables.get(file);
};
const stringOnly = (t) => !!t && (t.flags & ts.TypeFlags.Union ? t.types : [t]).every((x) => !!(x.flags & ts.TypeFlags.StringLike));
export function moduleRow(checker, call) {
  if (!call || !ts.isCallExpression(call) || call.questionDotToken) return null;
  const f = strip(call.expression);
  if (f.flags & ts.NodeFlags.OptionalChain) return null;
  const id = ts.isPropertyAccessExpression(f) && ts.isIdentifier(f.expression) ? f.expression : ts.isIdentifier(f) ? f : null;
  if (!id) return null;
  const d = checker.getSymbolAtLocation(id)?.declarations?.[0];
  if (!d) return null;
  let spec = null, member = null;
  if (id !== f) {
    member = f.name.text;
    if (ts.isImportClause(d) && d.name === undefined) return null;
    if (ts.isImportClause(d)) spec = d.parent.moduleSpecifier;
    else if (ts.isNamespaceImport(d)) spec = d.parent.parent.moduleSpecifier;
    else if (ts.isImportEqualsDeclaration(d) && ts.isExternalModuleReference(d.moduleReference)) spec = d.moduleReference.expression;
  } else if (ts.isImportSpecifier(d)) { spec = d.parent.parent.parent.moduleSpecifier; member = (d.propertyName ?? d.name).text; }
  if (!spec || !ts.isStringLiteral(spec) || member === null) return null;
  const row = moduleRows().find((r) => r.member === member && r.module.includes(spec.text));
  if (!row) return null;
  if (row.arguments === 'string' && !call.arguments.every((a) => !ts.isSpreadElement(a) && stringOnly(checker.getTypeAtLocation(a)))) return null;
  return row;
}

// in-place rows used as values: the removed element or run is the value, and the receiver changes
export const ARRAY_VALUE_MUTATORS = new Set(['pop', 'shift', 'splice']);
// the text depends on the host's locale data (ECMA-402): a world read, never a pure function
export const LOCALE_READS = new Set(['toLocaleString', 'toLocaleLowerCase', 'toLocaleUpperCase']);

const strip = (x) => { while (ts.isParenthesizedExpression(x) || ts.isAsExpression(x) || ts.isNonNullExpression(x) || ts.isSatisfiesExpression(x) || ts.isTypeAssertionExpression(x)) x = x.expression; return x; };
const nonNull = (t) => (t.flags & ts.TypeFlags.Union ? t.types.filter((x) => !(x.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null))) : [t]);
const FRESH_ARRAY_METHODS = new Set(['slice', 'concat', 'map', 'filter', 'flat', 'flatMap', 'toSorted', 'toReversed']);

// an array no other name reaches: a literal, `new Array(n)`, `Array(n)`, `Array.from`, `Array.of`, `Object.keys`,
// `Object.values`, `Object.entries`, a string's `split`, or an array method whose row returns a fresh array; `fill`
// returns its receiver, so it is fresh when its receiver is. isGlobal(id): the name is the global built-in.
export function freshArray(checker, x, isGlobal) {
  x = strip(x);
  if (x.flags & ts.NodeFlags.OptionalChain) return false;
  if (ts.isArrayLiteralExpression(x)) return !x.elements.some(ts.isSpreadElement) || x.elements.every((el) => !ts.isSpreadElement(el) || nonNull(checker.getTypeAtLocation(el.expression)).every((t) => isArrayLike(checker, t)));
  if (ts.isNewExpression(x)) return ts.isIdentifier(x.expression) && x.expression.text === 'Array' && isGlobal(x.expression);
  if (!ts.isCallExpression(x)) return false;
  const f = strip(x.expression);
  if (ts.isIdentifier(f)) return f.text === 'Array' && isGlobal(f);
  if (!ts.isPropertyAccessExpression(f)) return false;
  const r = f.expression, name = f.name.text;
  if (ts.isIdentifier(r) && isGlobal(r)) return (r.text === 'Array' && (name === 'from' || name === 'of')) || (r.text === 'Object' && ['keys', 'values', 'entries'].includes(name));
  const parts = nonNull(checker.getTypeAtLocation(r));
  if (!parts.length) return false;
  if (name === 'split') return parts.every((t) => !!(t.flags & ts.TypeFlags.StringLike));
  if (!parts.every((t) => isArrayLike(checker, t))) return false;
  if (FRESH_ARRAY_METHODS.has(name)) return true;
  return name === 'fill' && freshArray(checker, r, isGlobal);
}

// where a mutator used as a value runs: the statement that runs it on every path, and the part of that statement in
// which no other read of the receiver may appear (the change is bound before the statement). null when the call sits
// under a condition, a short circuit's right side, an optional chain, a loop header or a callback.
export function unconditionalSite(e) {
  const K = ts.SyntaxKind;
  const shortCircuit = new Set([K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken, K.AmpersandAmpersandEqualsToken, K.BarBarEqualsToken, K.QuestionQuestionEqualsToken]);
  let x = e;
  for (;;) {
    const p = x.parent;
    if (!p) return null;
    if (ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isNonNullExpression(p) || ts.isSatisfiesExpression(p) || ts.isTypeAssertionExpression(p) || ts.isAwaitExpression(p) || ts.isTemplateSpan(p) || ts.isTemplateExpression(p) || ts.isArrayLiteralExpression(p) || ts.isTypeOfExpression(p) || (ts.isPrefixUnaryExpression(p) && p.operator !== K.PlusPlusToken && p.operator !== K.MinusMinusToken)) { x = p; continue; }
    if (ts.isBinaryExpression(p)) { if (p.right === x && shortCircuit.has(p.operatorToken.kind)) return null; if (p.left === x && p.operatorToken.kind >= K.FirstAssignment && p.operatorToken.kind <= K.LastAssignment) return null; x = p; continue; }
    if (ts.isConditionalExpression(p)) { if (p.condition !== x) return null; x = p; continue; }
    if (ts.isPropertyAccessExpression(p) || ts.isElementAccessExpression(p) || ts.isCallExpression(p)) { if (p.questionDotToken || (p.flags & ts.NodeFlags.OptionalChain)) return null; x = p; continue; }
    if (ts.isPropertyAssignment(p) && p.initializer === x) { x = p.parent; continue; }
    if (ts.isVariableDeclaration(p) && p.initializer === x) { const st = p.parent?.parent; return st && ts.isVariableStatement(st) ? { stmt: st, scope: p } : null; }
    if (ts.isExpressionStatement(p) || ts.isReturnStatement(p)) return { stmt: p, scope: p };
    if (ts.isIfStatement(p) && p.expression === x) return { stmt: p, scope: x };
    return null;
  }
}

// how often a name with this symbol is read inside a node (the receiver itself counts once)
export function readsOf(checker, node, sym) {
  let k = 0;
  const w = (x) => { if (ts.isIdentifier(x) && checker.getSymbolAtLocation(x) === sym) k++; ts.forEachChild(x, w); };
  w(node);
  return k;
}

// a value whose JavaScript ToString is fixed by its own value: string, number, bigint, boolean (and their literals)
export const primitiveText = (t) => nonNull(t).length > 0 && !(t.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)) && nonNull(t).every((x) => !!(x.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.NumberLike | ts.TypeFlags.BigIntLike | ts.TypeFlags.BooleanLike | ts.TypeFlags.EnumLike)));

// ----- the library member rows (design/library-rows.md, "2026-10-28 library members") -----
// One row per library member the census names, with how lean reads it: `admitted` (exact, a transition, or an
// uninterpreted function the same on both sides) or `refused` (the lint names the rule and tells the developer what to
// write). The lint takes every message of these members from here, so a refusal and its row cannot drift apart;
// tests/pairs/library_members/validate.mjs runs each row against the engine on three inputs or more before it lands.
// `census` counts the findings of the census at 6661006 (nexus tree, n8n tree).
export const LIBRARY_MEMBER_ROWS = [
  { id: 'incomplete-type-member', member: 'a member the visible part of a type does not declare, on a type that reaches an unresolved module (req.params, req.body, message.id)', status: 'admitted', reading: 'uninterpreted', rule: 'unsupported-member', section: 'TypeScript: an import that does not resolve is the error type', census: { nexus: 138, n8n: 174 },
    why: 'the members of such a type are unknown, not absent: the read is an accessor of the value, one function of the value the same on both sides, as for a value of type any; the unresolved module is reported by its own rule, and with the module installed the member is declared and read as any declared member',
    message: (name, type) => `property .${name} is not declared on ${type}` },
  { id: 'push-apply-value', member: 'Array.prototype.push used as a value (a.push.bind(a), a.push.apply(c, b) on another value, a.push.apply(a, b) with b not an array)', status: 'refused', rule: 'unsupported-member', section: 'push 23.1.3.23; Function.prototype.apply 20.2.3.1, call 20.2.3.3', census: { nexus: 0, n8n: 234 },
    why: 'an exact call through apply or call (the method\'s own base as `this`, or an Array.prototype method on an array; the list an array) is the direct call and is read as it (common.mjs applyCall, design/push-apply.md); what is left changes another value than one the unit names as a receiver, binds the function as a value, or passes a list that apply and a spread read differently (null, undefined, an array-like)',
    message: (what, why) => why ? `\`.${what}\` called through apply or call is not the direct call here: ${why}; call it on the array: \`a.${what}(...b)\` or \`a.${what}(x)\`` : `\`.${what}\` used as a value (\`a.${what}.bind(a)\`) is not read; call it on the array: \`a.${what}(...b)\` or \`a.${what}(x)\`` },
  { id: 'tostring-object', member: 'toString() on a value that may be an object', status: 'refused', rule: 'unsupported-call', section: 'Object.prototype.toString; Number 21.1.3.6; String 22.1.3.29', census: { nexus: 4, n8n: 55 },
    why: 'an object reads Object.prototype.toString or its own toString, a prototype the unit does not own; a string, a number, a bigint and a boolean are fixed by their value (rows Number/BigInt/Boolean/String.prototype.toString)',
    message: (type) => `.toString() on ${type} reads Object.prototype.toString or the object's own toString, a prototype this unit does not own; narrow the value to a string, a number or a boolean first (typeof), or use a template literal on the narrowed value` },
  { id: 'locale-in-callback', member: 'toLocaleLowerCase / toLocaleUpperCase / toLocaleString inside an iteration callback', status: 'admitted', reading: 'transition', section: 'String.prototype.toLocaleLowerCase 22.1.3.26; Number.prototype.toLocaleString 21.1.3.4; ECMA-402', census: { nexus: 8, n8n: 29 },
    why: 'the host locale decides the text: a world read, one transition per element in index order; map, filter, find, findIndex, some, every, flatMap and reduce run their callback in that order, short circuits included',
    message: (name) => `.${name}() reads the host's locale (a world read); call it in a map, filter, find, findIndex, some, every, flatMap or reduce callback, or outside the callback (a sort comparator has no defined order of transitions)` },
  { id: 'match-index', member: 'RegExpExecArray.index and RegExpMatchArray.index', status: 'refused', rule: 'unsupported-member', section: 'RegExpBuiltinExec 22.2.7.2', census: { nexus: 24, n8n: 4 },
    why: 'the index of a match is a function of the pattern and the string only for a non-global, non-sticky literal bound to a const (execMatchMember); a match of a global pattern, of an exec loop or of matchAll depends on lastIndex or on the iterator',
    message: () => '`.index` of a match is read for a match of a non-global regular expression literal bound to a const (`const m = /re/.exec(s)`, `s.match(/re/)`), or take the first position with `s.search(/re/)`; a match from a global pattern, an exec loop or matchAll depends on lastIndex' },
  { id: 'match-groups', member: 'RegExpExecArray.groups and RegExpMatchArray.groups', status: 'refused', rule: 'unsupported-member', section: 'RegExpBuiltinExec 22.2.7.2', census: { nexus: 3, n8n: 25 },
    why: 'the named captures are an object built by the match, with undefined for a group that did not take part; for a match of a non-global regular expression literal (or a const of the file holding one) bound to a const (common.mjs matchGroupRead), `m.groups.k`, `m?.groups?.k` and `m.groups["k"]` are read, k a group named once, a string when the group takes part in every match and present or absent otherwise; `const { k } = m.groups` binds each name as that read (a group that may not take part only with a default); `m.groups` is read as a presence test; any other read (a name the pattern does not give, the object held or passed) would read undefined as a string',
    message: (key = null, read = null) => read !== null ? `group \`${read}\` may not take part in a match (undefined when it does not, whatever TypeScript says) and is read here as a string; read it as present or absent (\`m?.groups?.${read} ?? d\`, a test)` : key !== null ? `\`${key}\` of this destructured \`.groups\` may be undefined (its group does not take part in every match) and its name would hold it under a string type; give it a default (\`{ ${key} = "" }\`) or read \`m.groups.${key}\` as present or absent` : '`.groups` is read as `m.groups.k`, `m?.groups?.k` or `m.groups["k"]` for a match of a non-global regular expression literal (or a const of this file holding one) bound to a const, k a group the pattern names once, as `const { k } = m.groups`, and as a presence test (`!m?.groups`); a name the pattern does not give, or the groups object held or passed, is not read' },
  { id: 'match-captures', member: 'RegExpExecArray and RegExpMatchArray items (m[i])', status: 'refused', rule: 'unsupported-member', section: 'RegExpBuiltinExec 22.2.7.2',
    why: 'item i of a match is undefined when group i did not take part (a group in one alternative, under a quantifier of minimum 0, in a lookaround) or the pattern has fewer groups, while TypeScript types it string; an item is read as a string where the pattern of every call that may make the match puts a string there (common.mjs matchItemKind), and as present or absent (one function of the pattern, the string and the number) for a literal index on a const match of a non-global literal (matchCapture); an item that may be undefined anywhere else, or of a match whose pattern is not known, is refused',
    message: (why) => why },
  { id: 'method-on-union', member: 'a method called on a union whose members do not share it', status: 'refused', rule: 'unsupported-call', section: 'TypeScript narrowing; Array.isArray, typeof', census: { nexus: 0, n8n: 21 },
    why: 'on a value that is a string, an array or a record the method resolves differently, or throws; the call is read after the value is narrowed to one of them',
    message: (name, type) => `method .${name}() on ${type} is outside the subset; narrow the union with typeof or Array.isArray first so the call has one receiver type` },
  { id: 'matchall-named', member: 'String.prototype.matchAll with a pattern held in a name', status: 'admitted', reading: 'uninterpreted', section: 'String.prototype.matchAll 22.1.3.14, 22.2.6.9', census: { nexus: 15, n8n: 2 },
    why: 'matchAll starts at the pattern object\'s lastIndex and leaves the original unchanged; a const g pattern whose every use in the file is the pattern argument of matchAll, match, replace, replaceAll, split or search, and that no other file can reach, keeps lastIndex 0, so the matches are one function of the pattern and the string, the same on both sides',
    message: () => "matchAll starts at its pattern's lastIndex, which another call may have moved; pass a regular expression literal with the g flag, a string, or a const g pattern that nothing in the file runs with exec or test and that the file does not export" },
  { id: 'sort-default-statement', member: 'a.sort() as a statement with no comparator', status: 'refused', rule: 'unsupported-call', section: 'Array.prototype.sort 23.1.3.30', census: { nexus: 3, n8n: 6 },
    why: 'the statement form rebinds the receiver by the comparator\'s function; the value form `a = [...a].sort()` is read as the default sort, one function of the sequence',
    message: () => 'sort as a statement needs one comparator, an arrow of two parameters; with the default order write `xs = [...xs].sort()`' },
  { id: 'optional-chain-mutator', member: 'a?.pop() / a?.shift() / a?.splice() on a receiver that may be absent', status: 'refused', rule: 'unsupported-call', section: 'Array.prototype.pop 23.1.3.22, shift 23.1.3.27, splice 23.1.3.31; OptionalChain', census: { nexus: 4, n8n: 3 },
    why: 'the call reads as the removed value of the present receiver but does not rebind the receiver, so a later read of it would see the old array',
    message: (name) => `.${name}() in an optional chain changes a receiver that may be absent; check it first` },
  { id: 'world-field-mutator', member: 'this.field.pop() / shift() / splice() used as a value', status: 'refused', rule: 'unsupported-call', section: 'Array.prototype.pop 23.1.3.22, shift 23.1.3.27, splice 23.1.3.31', census: { nexus: 5, n8n: 4 },
    why: 'the array lives in the world (a field of this, a module cell, a parameter\'s element): the removal is a read and a write of the field in one statement, and the translator rebinds a local only',
    message: (name, what) => `.${name}() as a value changes \`${what}\`; call it on a local array or on a fresh one` },
];
export const memberRow = (id) => LIBRARY_MEMBER_ROWS.find((r) => r.id === id);

// a regular expression the unit holds as a fresh object, with its flags: a literal, or `new RegExp(pattern, "<flags>")`
// whose flags are a string literal. isGlobal(id): the name is the global built-in.
export function freshRegexFlags(x, isGlobal) {
  x = strip(x);
  if (ts.isRegularExpressionLiteral(x)) return x.text.slice(x.text.lastIndexOf('/') + 1);
  if (ts.isNewExpression(x) && ts.isIdentifier(x.expression) && x.expression.text === 'RegExp' && isGlobal(x.expression) && x.arguments?.length === 2 && ts.isStringLiteralLike(x.arguments[1])) return x.arguments[1].text;
  return null;
}

// the String methods that take a pattern and leave its lastIndex where they found it: matchAll copies the pattern,
// split constructs a copy, search saves and restores lastIndex, match and replace(All) with the g flag set it to 0 first
// and end with it at 0 (RegExp.prototype [ @@match ], [ @@replace ], [ @@split ], 22.2.6.12 for search)
const LASTINDEX_SAFE = new Set(['matchAll', 'match', 'replace', 'replaceAll', 'split', 'search']);

// a `const` global pattern whose lastIndex stays 0: the declaration is a fresh g (not y) regular expression, the file
// does not export it, and every other mention of the name in the file is the first argument of one of LASTINDEX_SAFE on a
// string. Anything else (exec, test, a lastIndex write, a call, a store, an export) could move lastIndex or hand the object
// to code that does. Returns the flags, or null.
export function regexNeverAdvanced(checker, id, sf, isGlobal) {
  const sym = checker.getSymbolAtLocation(id), d = sym?.valueDeclaration;
  if (!d || !ts.isVariableDeclaration(d) || !ts.isIdentifier(d.name) || !(d.parent.flags & ts.NodeFlags.Const) || !d.initializer || d.getSourceFile() !== sf) return null;
  const flags = freshRegexFlags(d.initializer, isGlobal);
  if (flags === null || !flags.includes('g') || flags.includes('y')) return null;
  const stmt = d.parent.parent;
  if (stmt && ts.isVariableStatement(stmt) && stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) return null;
  if (stmt?.parent === sf && !ts.isExternalModule(sf)) return null; // a top-level const of a script file is a global every script sees
  let ok = true;
  const walk = (n) => {
    if (!ok) return;
    if (ts.isExportSpecifier(n) && !n.parent.parent.moduleSpecifier && (n.propertyName ?? n.name).text === d.name.text) { ok = false; return; } // `export { RE }`
    if (ts.isIdentifier(n) && n.text === d.name.text && n !== d.name) {
      const s = checker.getSymbolAtLocation(n) ?? checker.getShorthandAssignmentValueSymbol?.(n.parent);
      if (s === sym || (ts.isShorthandPropertyAssignment(n.parent) && checker.getShorthandAssignmentValueSymbol(n.parent) === sym)) {
        const p = n.parent, call = p && ts.isCallExpression(p) ? p : null;
        const safe = call && call.arguments[0] === n && ts.isPropertyAccessExpression(call.expression) && LASTINDEX_SAFE.has(call.expression.name.text) && !call.expression.questionDotToken && !!(checker.getTypeAtLocation(call.expression.expression).flags & ts.TypeFlags.StringLike);
        if (!safe) ok = false;
      }
    }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return ok ? flags : null;
}

// A type whose declaration reaches a module the program cannot resolve: an alias argument or a heritage clause that is
// the error type (`Omit<express.Request, "user">`, `class R extends Repository<T>` with the import missing). Its members
// are unknown, not absent, so a member the visible part does not declare is read as an accessor of the value, as for a
// value of type any; the missing module is the finding (rule unresolved-module).
const isErrorType = (t) => !!(t.flags & ts.TypeFlags.Any) && t.intrinsicName === 'error';
export function incompleteType(checker, t, depth = 0, seen = new Set()) {
  if (!t || depth > 6 || seen.has(t)) return false;
  seen.add(t);
  if (isErrorType(t)) return true;
  if (t.aliasTypeArguments?.some((a) => incompleteType(checker, a, depth + 1, seen))) return true;
  if (t.flags & ts.TypeFlags.UnionOrIntersection) return t.types.some((x) => incompleteType(checker, x, depth + 1, seen));
  if (t.flags & ts.TypeFlags.Object) {
    for (const d of t.symbol?.declarations ?? []) {
      if (!(ts.isClassLike(d) || ts.isInterfaceDeclaration(d)) || !d.heritageClauses) continue;
      for (const h of d.heritageClauses) {
        if (h.token !== ts.SyntaxKind.ExtendsKeyword) continue;
        for (const base of h.types) { const bt = checker.getTypeAtLocation(base); if (isErrorType(bt) || incompleteType(checker, bt, depth + 1, seen)) return true; }
      }
    }
  }
  return false;
}

// A property access that lies on the path of a write: the target of an assignment, an update or a delete, or the receiver
// path of a mutator call (`res.statusCode = 200`, `req.query.offset = 1`, `delete v.id`, `req.body.items.push(x)`). The
// accessor reading of an unknown member serves reads only; a write needs the field declared.
const WRITER_CALLS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'set', 'add', 'delete', 'clear', 'fill', 'copyWithin']);
export function onWritePath(e) {
  let n = e;
  for (;;) {
    const p = n.parent;
    if (!p) return false;
    if (ts.isParenthesizedExpression(p) || ts.isNonNullExpression(p) || ts.isAsExpression(p) || ts.isSatisfiesExpression(p)) { n = p; continue; }
    if ((ts.isPropertyAccessExpression(p) || ts.isElementAccessExpression(p)) && p.expression === n) {
      const q = p.parent;
      if (ts.isPropertyAccessExpression(p) && q && ts.isCallExpression(q) && q.expression === p && WRITER_CALLS.has(p.name.text)) return true;
      n = p; continue;
    }
    if (ts.isBinaryExpression(p)) return p.left === n && p.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && p.operatorToken.kind <= ts.SyntaxKind.LastAssignment;
    if (ts.isDeleteExpression(p)) return true;
    if (ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) return p.operator === ts.SyntaxKind.PlusPlusToken || p.operator === ts.SyntaxKind.MinusMinusToken;
    return false;
  }
}

// Does the function write through a value of an incomplete type: an assignment, an update or a delete whose target path
// has an incomplete type anywhere along it, or a mutator call on such a path. The accessor reading of an unknown member
// serves a function that only reads through such values; a write needs the field declared, so a function that writes keeps
// its reads refused too (the translator does not write an undeclared field).
const writesIncompleteCache = new WeakMap();
export function writesThroughIncomplete(checker, fn) {
  if (!fn) return false;
  if (writesIncompleteCache.has(fn)) return writesIncompleteCache.get(fn);
  let found = false;
  const chainIncomplete = (t) => {
    let x = t;
    while (x && (ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x) || ts.isParenthesizedExpression(x) || ts.isNonNullExpression(x) || ts.isAsExpression(x))) {
      x = x.expression;
      if (incompleteType(checker, checker.getTypeAtLocation(x))) return true;
    }
    return false;
  };
  const walk = (n) => {
    if (found) return;
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment && chainIncomplete(n.left)) { found = true; return; }
    if (ts.isDeleteExpression(n) && chainIncomplete(n.expression)) { found = true; return; }
    if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken) && chainIncomplete(ts.isPrefixUnaryExpression(n) ? n.operand : n.operand)) { found = true; return; }
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && WRITER_CALLS.has(n.expression.name.text) && (incompleteType(checker, checker.getTypeAtLocation(n.expression.expression)) || chainIncomplete(n.expression.expression))) { found = true; return; }
    ts.forEachChild(n, walk);
  };
  walk(fn);
  writesIncompleteCache.set(fn, found);
  return found;
}

// ----- package rows (translate/library.json `packages`, design/w2d-library-rows.md) -----
// The exports of ecosystem libraries lane A reads by the table: a call whose callee is an export the table lists under
// `pure` is a function of its arguments, without the world, when nothing the unit holds can change through it or be
// shared with it. `packageCall` names the package and the export a call reaches (a named import, a default import of
// an export's own specifier such as `lodash/get`, or a member of the package's default or namespace import such as
// `_.uniq`); `pureLibraryCall` adds the conditions under which the pure reading holds; any other call keeps the
// outside call's reading, a transition.
const PACKAGES = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'translate/library.json'), 'utf8')).packages ?? [];
const shapeOf = (row, name) => { for (const [shape, names] of Object.entries(row.pure ?? {})) if (names.includes(name)) return shape; return null; };
const exportsOf = (row) => [...Object.values(row.pure ?? {}), ...Object.values(row.transition ?? {})].flat();
// the package row an import specifier reaches, and the export it names when the specifier is an export's own
// (`lodash/get`, `lodash.get`); `whole` when the specifier is the package's
export function packageOfSpecifier(spec) {
  for (const row of PACKAGES) for (const pat of row.specifiers) {
    if (pat === spec) return { row, whole: true };
    const sub = pat.match(/^(.*?)<export>$/);
    if (sub && spec.startsWith(sub[1]) && spec.length > sub[1].length) { const name = spec.slice(sub[1].length); if (exportsOf(row).includes(name)) return { row, export: name }; }
    const lower = pat.match(/^(.*?)<export in lower case>$/);
    if (lower && spec.startsWith(lower[1])) { const name = exportsOf(row).find((x) => x.toLowerCase() === spec.slice(lower[1].length)); if (name) return { row, export: name }; }
  }
  return null;
}
const importOf = (d) => { let p = d; while (p && !ts.isImportDeclaration(p)) p = p.parent; return p && ts.isStringLiteral(p.moduleSpecifier) ? p.moduleSpecifier.text : null; };
// { row, export, shape } for a call of a listed package's export (shape null: a transition row or an export not listed)
export function packageCall(checker, n) {
  if (!ts.isCallExpression(n) || n.questionDotToken) return null;
  const f = strip(n.expression);
  const declOf = (id) => checker.getSymbolAtLocation(id)?.declarations?.[0] ?? null;
  if (ts.isIdentifier(f)) {
    const d = declOf(f); if (!d) return null;
    const spec = importOf(d); if (!spec) return null;
    const pkg = packageOfSpecifier(spec); if (!pkg) return null;
    const name = ts.isImportSpecifier(d) && pkg.whole ? (d.propertyName ?? d.name).text : ts.isImportClause(d) && pkg.export ? pkg.export : null; // `{ uniq } from 'lodash'`, or `get from 'lodash/get'`
    return name ? { row: pkg.row, export: name, shape: shapeOf(pkg.row, name) } : null;
  }
  if (ts.isPropertyAccessExpression(f) && ts.isIdentifier(f.expression) && !f.questionDotToken) {
    const d = declOf(f.expression); if (!d || !(ts.isImportClause(d) || ts.isNamespaceImport(d))) return null; // `_` of `import _ from 'lodash'` or `import * as _ from 'lodash'`
    const spec = importOf(d); const pkg = spec ? packageOfSpecifier(spec) : null; if (!pkg?.whole) return null;
    return { row: pkg.row, export: f.name.text, shape: shapeOf(pkg.row, f.name.text) };
  }
  return null;
}
// a type whose values are primitives only: no object a result could share with an argument
function primitiveOnly(t) {
  const F = ts.TypeFlags;
  const parts = t.flags & F.Union ? t.types : [t];
  return parts.length > 0 && parts.every((x) => !!(x.flags & (F.StringLike | F.NumberLike | F.BigIntLike | F.BooleanLike | F.EnumLike | F.Null | F.Undefined | F.Void)));
}
// the leaves of a result below its new containers: `levels` 'all' peels every array, tuple and dictionary (fresh-array:
// each container new, the elements the arguments' own), 'one' peels one array, tuple, dictionary or record (fresh-record)
function leavesPrimitive(checker, t, levels) {
  const F = ts.TypeFlags;
  if (t.flags & F.Union) return t.types.every((x) => leavesPrimitive(checker, x, levels));
  if (primitiveOnly(t)) return true;
  if (!(t.flags & F.Object) || checker.getSignaturesOfType(t, ts.SignatureKind.Call).length) return false;
  const next = levels === 'all' ? 'all' : 'none';
  if (checker.isArrayType(t) || checker.isTupleType(t)) return levels !== 'none' && checker.getTypeArguments(t).every((x) => leavesPrimitive(checker, x, next));
  const props = checker.getPropertiesOfType(t), ix = checker.getIndexInfoOfType(t, ts.IndexKind.String);
  if (!props.length && ix) return levels !== 'none' && leavesPrimitive(checker, ix.type, next);
  if (levels === 'one' && props.length && !ix) return props.every((p) => leavesPrimitive(checker, checker.getTypeOfSymbol(p), 'none'));
  return false;
}
// a type some value of which holds a function, at any depth: lodash's deep copies (cloneDeep) copy every object but keep a
// function by reference, so a result holding one in a field may share it with an argument
// a member the default library declares (lib.*.d.ts, marked no-default-lib): the built-in's own (Date's getVarDate of
// lib.scripthost), not a field a copy holds
const builtInMember = (p) => (p.declarations ?? []).length > 0 && p.declarations.every((d) => d.getSourceFile().hasNoDefaultLib);
function holdsFunction(checker, t, seen) {
  if (seen.has(t)) return false; seen.add(t);
  const F = ts.TypeFlags;
  if (t.flags & (F.Union | F.Intersection)) return t.types.some((x) => holdsFunction(checker, x, seen));
  if (t.flags & (F.Any | F.Unknown | F.TypeParameter)) return true;
  if (!(t.flags & F.Object)) return false;
  if (checker.getSignaturesOfType(t, ts.SignatureKind.Call).length || checker.getSignaturesOfType(t, ts.SignatureKind.Construct).length) return true;
  if (checker.isArrayType(t) || checker.isTupleType(t)) return checker.getTypeArguments(t).some((x) => holdsFunction(checker, x, seen));
  const ix = checker.getIndexInfoOfType(t, ts.IndexKind.String) ?? checker.getIndexInfoOfType(t, ts.IndexKind.Number);
  return (ix ? holdsFunction(checker, ix.type, seen) : false) || checker.getPropertiesOfType(t).some((p) => !(p.flags & (ts.SymbolFlags.Method | ts.SymbolFlags.Accessor)) && !builtInMember(p) && holdsFunction(checker, checker.getTypeOfSymbol(p), seen)); // a method is the prototype's, not a field the copy holds
}
// the pure reading of a package call holds: the row lists it under `pure`; every function argument is an arrow literal
// (the translator reads it as a lambda and refuses one with an effect, so the callback the package calls makes no
// transition); and the result cannot share an object the unit holds, by the row's shape and the result's type
// LEAN_BREAK=package-rows (amendment A6) removes the mechanism: every package call keeps the outside call's reading
export function pureLibraryCall(checker, n) {
  if (broken('package-rows')) return null;
  const call = packageCall(checker, n);
  if (!call?.shape) return null;
  for (const a of n.arguments) {
    if (ts.isSpreadElement(a)) return null;
    if (ts.isArrowFunction(strip(a))) continue;
    const t = checker.getTypeAtLocation(a);
    if (t.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown) || checker.getSignaturesOfType(checker.getNonNullableType(t), ts.SignatureKind.Call).length) return null; // a function value the package may call: its effects are its own
  }
  const rt = checker.getTypeAtLocation(n);
  if (rt.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return null;
  const ok = call.shape === 'deep-fresh' ? !holdsFunction(checker, rt, new Set()) : call.shape === 'fresh-array' ? leavesPrimitive(checker, rt, 'all') : call.shape === 'fresh-record' ? leavesPrimitive(checker, rt, 'one') : primitiveOnly(rt);
  return ok ? call : null;
}
