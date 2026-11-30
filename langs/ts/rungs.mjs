// Certified correspondence, independent of the translator and the bounded runner.
// The decidable fragment and the three simulation theorems are in design/cheap-rungs.md.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { ts, loadProgram, topLevelFunctions } from './common.mjs';
import { broken } from './break.mjs';
const K = ts.SyntaxKind;
const hash = s => createHash('sha256').update(s).digest('hex');
const no = why => ({ status: 'undecided', why });
const yes = (rung, evidence) => ({ status: 'decided-equal', rung, evidence: { theorem: `cheap-rungs/v1/${rung}`, ...evidence } });
const walk = (n, f) => { f(n); ts.forEachChild(n, c => { walk(c, f); }); };

// Compare the PARSED grammar, including operator/declaration tokens and empty statements.
// Only punctuation semicolons are omitted; EmptyStatement remains a distinct grammar node.
// Literal spelling (including template raw text and JSX whitespace) is retained.
export function parsedTree(n, replacements = new Map()) {
  if (replacements.has(n)) return replacements.get(n);
  if (n.kind === K.EndOfFileToken || n.kind === K.SemicolonToken) return null;
  if (ts.isJSDoc(n) || ts.isJsxText(n)) return [n.kind, n.getFullText()];
  const children = n.getChildren().map(c => parsedTree(c, replacements)).filter(c => c !== null);
  return children.length ? [n.kind, children] : [n.kind, n.getText()];
}
export const tree = (n, replacements) => JSON.stringify(parsedTree(n, replacements));
// Names that reach the dynamic scope, the calling function, or a member's function object without naming its key.
// Not here, measured or argued in design/cheap-rungs.md: `toString` (a changed function object never flows as a value,
// so no toString can reach one), `stack` (stack frames are not part of the contract, design/stack-text.md), `require`
// (only a self require is a container, refused below), `__filename`/`__dirname` (rendered as the unit file by lane B).
const BAD_NAMES = new Set(['eval', 'Function', 'Reflect', 'Proxy', 'arguments', 'caller', 'callee',
  'getOwnPropertyDescriptor', 'getOwnPropertyDescriptors', 'getOwnPropertyNames', '__lookupGetter__', '__lookupSetter__', 'getPrototypeOf', '__proto__']);
export function common(P, C, env) {
  if (env?.sameEnvironment !== true) return 'module environment not established';
  if (!P?.unit?.body || !C?.unit?.body) return 'unit missing or has no body';
  if (P.sf.parseDiagnostics.length || C.sf.parseDiagnostics.length) return 'parse diagnostics';
  if (JSON.stringify([...P.sf.pragmas]) !== JSON.stringify([...C.sf.pragmas]) ||
      JSON.stringify(P.sf.referencedFiles) !== JSON.stringify(C.sf.referencedFiles) ||
      JSON.stringify(P.sf.typeReferenceDirectives) !== JSON.stringify(C.sf.typeReferenceDirectives) ||
      JSON.stringify(P.sf.libReferenceDirectives) !== JSON.stringify(C.sf.libReferenceDirectives)) return 'compiler directives differ';
  if (P.unit.name !== C.unit.name) return 'unit identity changed';
  let why = null;
  for (const S of [P, C]) walk(S.sf, n => {
    if ((ts.isIdentifier(n) || ts.isStringLiteral(n)) && BAD_NAMES.has(n.text)) why = `source reflection or dynamic environment (${n.text})`;
    if (ts.isMetaProperty(n) || ts.isWithStatement(n)) why = 'source or dynamic scope observation';
  });
  return why;
}

// Invariant restored by the source guard: no expression of the module evaluates to a changed function object, or to a
// class whose source holds one, except where the object is invoked (a direct callee, a `new` target). Lean observes a
// function value by its name and its source (exec/fake.mjs render: `src: fnHash`), and module code can coerce it, so a
// changed function object that flows as a value is a possible difference; one that is only ever invoked is not.
// Ways a function object is reached, each closed:
// - by its binding (a top-level declaration): every reference is a direct callee; shorthand and export specifiers are
//   resolved to the binding they name;
// - through a container holding the binding (global object, exports, module namespace, a receiver outside a class):
//   any container handle refuses (containerHandle);
// - by its member key (a class method): every read of a property with that name, anywhere in the module, is a direct
//   callee; no string spelling the name (a key handed to the world); no computed read on a value whose type is open or
//   holds the name; no destructuring of the name; class methods are not enumerable, so key-free enumeration
//   (Object.values, spread, for-in) never yields them; descriptor and prototype reflection names are refused (BAD_NAMES);
// - through its class (whose source holds the method): the class binding is only a `new` target, a member-access base,
//   an `instanceof` right side, a heritage clause, an export, or a type; no `.constructor` read; no static `this`; no
//   decorator declared in this module (which would receive the class);
// - any other changed function (a closure, a function expression, an object-literal method, a class expression): refused.
const CONTAINER_NAMES = new Set(['globalThis', 'window', 'self', 'global', 'exports', 'module']);
const isCallee = n => { let x = n; while (ts.isParenthesizedExpression(x.parent)) x = x.parent; return (ts.isCallExpression(x.parent) || ts.isNewExpression(x.parent)) && x.parent.expression === x; };
const isTypePosition = n => { for (let x = n.parent; x && !ts.isSourceFile(x); x = x.parent) { if (ts.isTypeNode(x) || ts.isExpressionWithTypeArguments(x) && ts.isHeritageClause(x.parent) && x.parent.token === K.ImplementsKeyword) return true; if (ts.isStatement(x) || ts.isExpression(x) && !ts.isIdentifier(x) && !ts.isQualifiedName(x)) return false; } return false; };
const cjsWriteHead = n => { // `module.exports = …`, `module.exports.x = …`, `exports.x = …`: a write into the container, never a read of it
  let x = n; while (ts.isPropertyAccessExpression(x.parent) && x.parent.expression === x) x = x.parent;
  return x !== n && ts.isBinaryExpression(x.parent) && x.parent.left === x && x.parent.operatorToken.kind === K.EqualsToken;
};
function containerHandle(S) {
  let why = null;
  walk(S.sf, n => {
    if (why) return;
    if (ts.isIdentifier(n) && CONTAINER_NAMES.has(n.text) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n) && !isTypePosition(n) && !cjsWriteHead(n)) why = `container handle ${n.text}`;
    else if (n.kind === K.ThisKeyword) {
      const c = ts.getThisContainer(n, false, false); // arrows are looked through: their `this` is the enclosing one
      const inClass = c && ts.isClassLike(c.parent) && (ts.isMethodDeclaration(c) || ts.isConstructorDeclaration(c) || ts.isGetAccessor(c) || ts.isSetAccessor(c) || ts.isPropertyDeclaration(c) || ts.isClassStaticBlockDeclaration(c));
      if (!inClass) why = 'receiver outside a class body';
    } else if (ts.isCallExpression(n) && n.expression.kind === K.ImportKeyword) {
      // (lane hs-dead-change) an import of another module by a literal name gives that module's namespace, as a static
      // import does; only a computed name or this module's own is a container. LEAN_BREAK=hs-dead-change-import: every
      // dynamic import refuses, as before
      const spec = n.arguments[0], m = spec && ts.isStringLiteralLike(spec) ? S.checker?.getSymbolAtLocation(spec) : null;
      if (broken('hs-dead-change-import') || !spec || !ts.isStringLiteralLike(spec) || m?.valueDeclaration === S.sf || selfSpecifier(S, spec.text)) why = 'dynamic import';
    }
    else if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'require' && (!n.arguments[0] || !ts.isStringLiteralLike(n.arguments[0]) || selfSpecifier(S, n.arguments[0].text))) why = 'self or computed require';
    else if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier) {
      const m = S.checker?.getSymbolAtLocation(n.moduleSpecifier);
      if (m?.valueDeclaration === S.sf || selfSpecifier(S, n.moduleSpecifier.text ?? '')) why = 'self import';
    }
  });
  return why;
}
const moduleBase = f => path.basename(f).replace(/\.[jt]sx?$/, '');
const selfSpecifier = (S, spec) => { const t = spec.replace(/\.[jt]sx?$/, ''); return t === './' + moduleBase(S.sf.fileName) || t === '.' && moduleBase(S.sf.fileName) === 'index' || t === './' && moduleBase(S.sf.fileName) === 'index'; };
function referencedSymbol(S, n) {
  if (ts.isShorthandPropertyAssignment(n.parent) && n.parent.name === n) return S.checker.getShorthandAssignmentValueSymbol(n.parent);
  if (ts.isExportSpecifier(n.parent)) return S.checker.getExportSpecifierLocalTargetSymbol(n.parent);
  return S.checker.getSymbolAtLocation(n);
}
const memberName = m => (m.name && (ts.isIdentifier(m.name) || ts.isPrivateIdentifier(m.name) || ts.isStringLiteral(m.name) || ts.isNumericLiteral(m.name)) ? m.name.text : null);
const typeHolds = (S, t, name) => {
  const ts_ = t.isUnion() || t.isIntersection() ? t.types : [t];
  // an open type (any, unknown, object, a type parameter) may hold anything; a closed one holds the name if it declares it
  return ts_.some(x => (x.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.NonPrimitive | ts.TypeFlags.TypeParameter)) || !!S.checker.getPropertyOfType(S.checker.getApparentType(x), name));
};
// (lane hs-commute-rung) a computed key that is a symbol by construction: a const (of this module or imported from
// another of the program) bound to `Symbol(…)` or `Symbol.for(…)` of the default library. A symbol key never reads a
// property named by a string, so `component[FILENAME]` on an open value reads no member by its name.
// LEAN_BREAK=hs-commute-symbol-key: such a key may read any name, as before
const symbolKey = (S, k) => {
  k = unparenOnly(k);
  if (broken('hs-commute-symbol-key') || !ts.isIdentifier(k)) return false;
  let sym = S.checker.getSymbolAtLocation(k);
  if (sym && sym.flags & ts.SymbolFlags.Alias) sym = S.checker.getAliasedSymbol(sym);
  const d = sym?.declarations?.length === 1 ? sym.declarations[0] : null;
  if (!d || !ts.isVariableDeclaration(d) || !d.initializer || !ts.isVariableDeclarationList(d.parent) || !(d.parent.flags & ts.NodeFlags.Const)) return false;
  const init = unparenOnly(d.initializer);
  if (!ts.isCallExpression(init) || init.questionDotToken) return false;
  const f = unparenOnly(init.expression), root = ts.isPropertyAccessExpression(f) && !f.questionDotToken && f.name.text === 'for' ? f.expression : f;
  return libGlobal(S, root, 'Symbol');
};
// the key of a changed method: no read of it as a value anywhere in the module
function memberEscape(S, name, decl) {
  let why = null;
  walk(S.sf, n => {
    if (why || n === decl.name) return;
    if (ts.isPropertyAccessExpression(n) && n.name.text === name && !isCallee(n)) why = `member ${name} read as a value`;
    else if (ts.isElementAccessExpression(n)) {
      const k = n.argumentExpression;
      if (ts.isStringLiteralLike(k) || ts.isNumericLiteral(k)) { if (k.text === name && !isCallee(n)) why = `member ${name} read as a value`; }
      else if (!symbolKey(S, k) && !numberKey(S, k, name) && typeHolds(S, S.checker.getTypeAtLocation(n.expression), name)) why = `computed read on a value that may hold ${name}`;
    } else if (ts.isStringLiteralLike(n) && n.text === name && !(ts.isElementAccessExpression(n.parent) && n.parent.argumentExpression === n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n) && !ts.isModuleDeclaration(n.parent) && !(n.parent.moduleSpecifier === n) && !isTypePosition(n)) why = `key ${name} spelled as a string`; // a key handed to the world (a path, a method name) can come back as the member
    else if (ts.isBindingElement(n) && ts.isObjectBindingPattern(n.parent) && ((n.propertyName && memberName({ name: n.propertyName }) === name) || (!n.propertyName && ts.isIdentifier(n.name) && n.name.text === name))) why = `member ${name} destructured`;
  });
  return why;
}
// the class whose source holds a changed member: never a value that module code can coerce
function classEscape(S, cls) {
  if (!ts.isClassDeclaration(cls) || !cls.name) return 'class expression holds a changed member';
  const symbol = S.checker.getSymbolAtLocation(cls.name);
  if (!symbol) return 'class binding unresolved';
  let why = null;
  walk(S.sf, n => {
    if (why) return;
    if (ts.isIdentifier(n) && n !== cls.name && referencedSymbol(S, n) === symbol) {
      const p = n.parent;
      // (review of c3a947d583) a member read of the class, never one that prints its source (`toString`) or hands the
      // function back; LEAN_BREAK=class-reflect: any member read, as before
      const ok = isTypePosition(n) || ts.isNewExpression(p) && p.expression === n || ts.isPropertyAccessExpression(p) && p.expression === n && (broken('class-reflect') || !CTOR_REFLECT.has(p.name.text)) ||
        ts.isBinaryExpression(p) && p.right === n && p.operatorToken.kind === K.InstanceOfKeyword ||
        ts.isExpressionWithTypeArguments(p) && ts.isHeritageClause(p.parent) || ts.isExportSpecifier(p) || ts.isExportAssignment(p) && p.expression === n ||
        ts.isBinaryExpression(p) && p.right === n && p.operatorToken.kind === K.EqualsToken && cjsWriteHead(p.left.expression ?? p.left) ||
        ts.isTypeQueryNode(p) || ts.isQualifiedName(p);
      if (!ok) why = `class ${cls.name.text} used as a value`;
    } else if (((ts.isPropertyAccessExpression(n) && n.name.text === 'constructor') || (ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression) && n.argumentExpression.text === 'constructor')) && !inertCtorUse(S, n)) why = '.constructor read'; // (lane h34-proof) constructor-inert
    else if (n.kind === K.ThisKeyword) { const c = ts.getThisContainer(n, false, false); if (c && c.modifiers?.some(m => m.kind === K.StaticKeyword) || c && ts.isClassStaticBlockDeclaration(c)) why = 'static receiver is the class'; }
    else if (ts.isDecorator(n)) { const e = ts.isCallExpression(n.expression) ? n.expression.expression : n.expression; const id = ts.isIdentifier(e) ? e : ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) ? e.expression : null; const d = id && S.checker.getSymbolAtLocation(id)?.declarations?.[0]; if (!id || d && d.getSourceFile() === S.sf && !ts.isImportSpecifier(d) && !ts.isImportClause(d) && !ts.isNamespaceImport(d)) why = 'decorator declared in this module receives the class'; }
  });
  return why;
}
const isMethodLike = fn => (ts.isMethodDeclaration(fn) || ts.isGetAccessor(fn) || ts.isSetAccessor(fn) || ts.isConstructorDeclaration(fn)) && ts.isClassLike(fn.parent);
// The changed functions, matched by position on the two sides (same count, same nesting order): those whose source
// text differs, outermost first. A function nested in a changed method whose own text also changed is a changed closure.
function changedFunctions(P, C) {
  const functions = S => { const out = []; walk(S.sf, n => { if (ts.isFunctionLike(n) && n.body) out.push(n); }); return out; };
  const ps = functions(P), cs = functions(C);
  if (ps.length !== cs.length) return null;
  const out = [];
  for (let i = 0; i < ps.length; i++) if (ps[i].getText() !== cs[i].getText()) out.push([ps[i], cs[i]]);
  return out;
}
// (lane hs-dead-change) a value handed to the engine's own iteration methods of an array (`xs.map(f)`): the method
// calls it with (element, index, array) and keeps it nowhere, so the function object is invoked, never observed. The
// receiver is an array by its declared type (an array literal is one by construction) and the method resolves to the
// default library's declaration; a receiver of an open type (any) may be anything and is refused.
// LEAN_BREAK=hs-dead-change-callback: such a value is a value, as before.
const ITERATES = new Set(['map', 'forEach', 'filter', 'some', 'every', 'find', 'findIndex', 'findLast', 'findLastIndex', 'flatMap']);
const libDeclared = (S, decls) => !!decls?.length && !!S.program?.isSourceFileDefaultLibrary && decls.every(d => S.program.isSourceFileDefaultLibrary(d.getSourceFile()));
// (lane hs-dead-change) what a value is, read where the code itself fixes it, never from a type a narrowing or a method's
// declaration gave it: a value narrowed from an open input (`Array.isArray(v)` on unknown: a subclass or a Proxy of an
// array passes; `v instanceof Date`: an own `getTime` returning a string passes) holds no declared type. A name holds the
// type of its own declaration (a parameter's annotation, a binding's annotation or initializer), null and undefined
// removed (a nullish check never changes what kind of value is left)
const constituents = (t) => (t.isUnion() ? t.types : [t]);
const declaredType = (S, id) => {
  if (!ts.isIdentifier(id)) return null;
  const sym = S.checker.getSymbolAtLocation(id), d = sym?.valueDeclaration;
  if (!d || !(ts.isParameter(d) || ts.isVariableDeclaration(d)) || !ts.isIdentifier(d.name)) return null;
  return S.checker.getNonNullableType(S.checker.getTypeOfSymbolAtLocation(sym, d));
};
const isArrayLike = (S, t) => constituents(t).every(x => S.checker.isArrayType(x) || S.checker.isTupleType(x));
// an array by construction (a literal) or by the declaration of the name that holds it
const arrayTyped = (S, e) => ts.isArrayLiteralExpression(e) || (() => { const t = declaredType(S, e); return !!t && isArrayLike(S, t); })();
function builtinCallback(S, n, notes) {
  if (broken('hs-dead-change-callback')) return false;
  const call = n.parent;
  if (!ts.isCallExpression(call) || call.arguments[0] !== n || call.questionDotToken || !ts.isPropertyAccessExpression(call.expression)) return false;
  const m = call.expression;
  if (m.questionDotToken || !ITERATES.has(m.name.text) || !arrayTyped(S, m.expression)) return false;
  const d = S.checker.getResolvedSignature(call)?.declaration;
  if (!libDeclared(S, d ? [d] : null)) return false;
  notes?.add(`an array's ${m.name.text} is the engine's (Array.prototype.${m.name.text})`);
  return true;
}
export function sourceGuard(P, C, notes = null) {
  const changed = changedFunctions(P, C);
  if (!changed) return 'function structure changed';
  if (!changed.length) return null;
  for (const pair of changed) {
    for (const [S, fn] of [[P, pair[0]], [C, pair[1]]]) {
      if (ts.isFunctionDeclaration(fn) && ts.isSourceFile(fn.parent) && fn.name) {
        const symbol = S.checker.getSymbolAtLocation(fn.name);
        if (!symbol) return 'function binding unresolved';
        let bad = false;
        walk(S.sf, n => {
          if (!ts.isIdentifier(n) || n === fn.name || referencedSymbol(S, n) !== symbol) return;
          if ((!ts.isCallExpression(n.parent) || n.parent.expression !== n) && !builtinCallback(S, n, notes)) bad = true;
        });
        if (bad) return 'changed function used as a value or reflected';
        // (lane hs-dead-change) an ES module's own function that it does not export is a binding of the module scope,
        // never a property of an object (no global object, no exports object, no namespace: a self import is refused
        // below; an export by name is a use as a value above), so no read by its key can reach it. LEAN_BREAK=hs-dead-change-module-scope: its key is checked as before
        const moduleOwn = ts.isExternalModule(S.sf) && !fn.modifiers?.some(m => m.kind === K.ExportKeyword || m.kind === K.DefaultKeyword) && !broken('hs-dead-change-module-scope');
        const why = moduleOwn ? null : memberEscape(S, fn.name.text, fn); // the same binding as a property of a container
        if (why) return `changed function reachable by its name (${why})`;
      } else if (isMethodLike(fn)) {
        const name = ts.isConstructorDeclaration(fn) ? null : memberName(fn);
        if (!ts.isConstructorDeclaration(fn) && name === null) return 'changed member has a computed name';
        if (name !== null && ts.isMethodDeclaration(fn)) { const why = memberEscape(S, name, fn); if (why) return `changed method escapes (${why})`; }
        const why = classEscape(S, fn.parent);
        if (why) return `changed method escapes through its class (${why})`;
      } else return 'changed function source may escape (closure, function expression or object-literal method)';
    }
  }
  for (const S of [P, C]) { const why = containerHandle(S); if (why) return `changed function reachable through a container (${why})`; }
  return null;
}

export function parsedEqual(P, C, env) {
  const why = common(P, C, env);
  if (why) return no(why);
  const p = tree(P.sf), c = tree(C.sf);
  if (p !== c) return no('parsed module differs');
  const source = sourceGuard(P, C);
  if (source) return no(source);
  return yes('parsed-equal', { moduleTreeSha256: hash(p), environment: env.evidence ?? 'caller-established identical environment', source: 'changed functions are only invoked: no changed function object or class holding one flows as a value', exceptions: 'engine messages are printed from the parsed tree (node ' + process.version + '), never from source spelling' });
}

// A deliberately small total expression language. No property read, callable input, allocation,
// implicit object coercion, write, closure, throw or TDZ can reach a renamed identifier in an error.
const primitive = n => n && [K.NumberKeyword, K.StringKeyword, K.BooleanKeyword].includes(n.kind);
const OPS = new Set([K.PlusToken, K.MinusToken, K.AsteriskToken, K.SlashToken, K.PercentToken,
  K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.LessThanToken, K.LessThanEqualsToken,
  K.GreaterThanToken, K.GreaterThanEqualsToken, K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken]);
function normalForm(S, callees = new Map()) {
  const u = S.unit, fn = u.fn;
  if (!ts.isFunctionDeclaration(fn) || !ts.isSourceFile(fn.parent) || u.isAsync || fn.asteriskToken || fn.typeParameters?.length || !ts.isBlock(u.body)) return null;
  const names = new Map(), bound = new Map(), replacements = new Map(), declarations = [];
  const bind = (id, kind, index) => {
    if (!ts.isIdentifier(id) || names.has(id.text)) return false;
    const sym = S.checker.getSymbolAtLocation(id);
    if (!sym || sym.declarations?.length !== 1) return false;
    names.set(id.text, sym); bound.set(sym, [kind, index]); replacements.set(id, ['binding', kind, index]); return true;
  };
  for (const [i, p] of u.params.entries()) {
    if (!primitive(p.type) || p.initializer || p.questionToken || p.dotDotDotToken || p.modifiers?.length || !bind(p.name, 'parameter', i)) return null;
  }
  const expr = (n, available = bound) => {
    if (ts.isParenthesizedExpression(n)) return expr(n.expression, available);
    if (ts.isNumericLiteral(n) || ts.isStringLiteral(n) || n.kind === K.TrueKeyword || n.kind === K.FalseKeyword) return true;
    if (ts.isIdentifier(n)) {
      const b = available.get(S.checker.getSymbolAtLocation(n));
      if (!b) return false;
      replacements.set(n, ['binding', ...b]); return true;
    }
    if (ts.isPrefixUnaryExpression(n) && [K.PlusToken,K.MinusToken,K.ExclamationToken,K.TildeToken].includes(n.operator)) return expr(n.operand, available);
    if (ts.isBinaryExpression(n) && OPS.has(n.operatorToken.kind)) return expr(n.left, available) && expr(n.right, available);
    if (ts.isConditionalExpression(n)) return expr(n.condition, available) && expr(n.whenTrue, available) && expr(n.whenFalse, available);
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && !n.questionDotToken && !n.typeArguments?.length) {
      const target = callees.get(S.checker.getSymbolAtLocation(n.expression));
      return !!target && n.arguments.length === target.params.length && n.arguments.every(a => expr(a, available));
    }
    return false;
  };
  const sts = [...u.body.statements];
  if (!sts.length || !ts.isReturnStatement(sts.at(-1)) || !sts.at(-1).expression) return null;
  const locals = sts.slice(0,-1);
  // Reorder only an initial block of immutable declarations whose initializers depend on parameters
  // and literals, never on one another. Sorting by binding name happens BEFORE alpha numbering.
  const independent = locals.every(st => ts.isVariableStatement(st) && !st.modifiers?.length && st.declarationList.declarations.length === 1 &&
    st.declarationList.flags & (ts.NodeFlags.Const | ts.NodeFlags.Let) && ts.isIdentifier(st.declarationList.declarations[0].name) &&
    st.declarationList.declarations[0].initializer && expr(st.declarationList.declarations[0].initializer, new Map(bound)));
  const ordered = independent ? [...locals].sort((a,b) => a.declarationList.declarations[0].name.text.localeCompare(b.declarationList.declarations[0].name.text)) : locals;
  for (const [i, st] of ordered.entries()) {
    if (!ts.isVariableStatement(st) || st.modifiers?.length || st.declarationList.declarations.length !== 1 || !(st.declarationList.flags & (ts.NodeFlags.Const | ts.NodeFlags.Let))) return null;
    const d = st.declarationList.declarations[0];
    if (!d.initializer || (d.type && !primitive(d.type)) || d.exclamationToken || !expr(d.initializer) || !bind(d.name, 'local', i)) return null;
    // Replace the declaration list's const/let token only after the no-write grammar was checked.
    for (const child of st.declarationList.getChildren()) if ([K.ConstKeyword,K.LetKeyword].includes(child.kind)) replacements.set(child, ['immutable-lexical']);
    declarations.push(st);
  }
  if (!expr(sts.at(-1).expression)) return null;
  // Signatures preserve type annotations, function name, modifiers, arity and parameter position.
  replacements.set(u.body, ['body', [...declarations, sts.at(-1)].map(st => parsedTree(st, replacements))]);
  return { text: tree(fn, replacements), rules: ['binding-bijection', 'immutable-lexical', ...(independent && locals.length > 1 ? ['independent-declaration-order'] : [])] };
}
// Alpha conversion of the unit's own variable, parameter and catch bindings, in any code. Each renamable binding is
// replaced by its declaration index, so two units with equal canonical trees differ only by a bijection of those
// bindings, and every reference resolves (by the checker's symbol, never by text) to the corresponding binding: a
// capture-changing rename resolves elsewhere and the trees differ. A binding whose NAME is observable keeps its text,
// at that occurrence or everywhere, so a rename there makes the trees differ and the rung undecided:
// - an expression V8 prints in an engine message (`x.y is not a function`, `v is not iterable`, `Cannot destructure
//   ... of 'v'`): callees of calls, `new` and tagged templates, for-of and spread operands, destructuring sources, a
//   heritage clause, a JSX tag; the message is compared (design/stack-text.md);
// - a key: a shorthand property `{ x }` and a shorthand destructuring `{ x } = o` (the checker names the property there);
// - a function's inferred name: a binding initialised or assigned with an anonymous function or class (`.name`);
// - a parameter property (`constructor(private x)`), which is also a field;
// - a lexical binding that may be read before its initialisation (`Cannot access 'x' before initialization`): a
//   reference before the declaration ends, inside a function created before it ends, or a declaration in a switch case.
// The unit's source changes, so the source guard (only invoked, never a value) applies as for parsed correspondence.
const skipWrappers = e => { while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression?.(e) || ts.isNonNullExpression(e) || ts.isTypeAssertionExpression(e))) e = e.expression; return e; };
const anonymousDefinition = e => { e = skipWrappers(e); return !!e && (ts.isArrowFunction(e) || (ts.isFunctionExpression(e) || ts.isClassExpression(e)) && !e.name); };
const printedRoots = n => {
  if ((ts.isCallExpression(n) || ts.isNewExpression(n))) return [n.expression];
  if (ts.isTaggedTemplateExpression(n)) return [n.tag];
  if (ts.isForOfStatement(n) || ts.isSpreadElement(n) || ts.isSpreadAssignment(n) || ts.isYieldExpression(n) && n.asteriskToken) return [n.expression];
  if ((ts.isVariableDeclaration(n) || ts.isBindingElement(n) || ts.isParameter(n)) && n.initializer && !ts.isIdentifier(n.name)) return [n.initializer];
  if (ts.isBinaryExpression(n) && n.operatorToken.kind === K.EqualsToken && (ts.isObjectLiteralExpression(n.left) || ts.isArrayLiteralExpression(n.left))) return [n.right];
  if (ts.isHeritageClause(n)) return [...n.types];
  if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxClosingElement(n)) return [n.tagName];
  return [];
};
function alphaForm(S) {
  const unit = S.unit.node, index = new Map(), keep = new Set(), printed = new Set(), lexicalEnd = new Map();
  const declare = (id, observable) => {
    const sym = S.checker.getSymbolAtLocation(id);
    if (!sym) return false;
    if (!index.has(sym)) index.set(sym, index.size);
    if (observable) keep.add(sym);
    return true;
  };
  let ok = true;
  walk(unit, n => {
    for (const r of printedRoots(n)) walk(r, x => { if (ts.isIdentifier(x)) printed.add(x); });
    if (ts.isParameter(n) && ts.isIdentifier(n.name)) ok = declare(n.name, !!n.modifiers?.some(m => ts.isModifier(m) && m.kind !== K.Decorator) || n.name.text === 'this' || anonymousDefinition(n.initializer)) && ok;
    else if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) {
      const list = n.parent, lexical = ts.isVariableDeclarationList(list) && (list.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const | ts.NodeFlags.Using | ts.NodeFlags.AwaitUsing));
      const inCase = lexical && ts.isVariableStatement(list.parent) && (ts.isCaseClause(list.parent.parent) || ts.isDefaultClause(list.parent.parent));
      ok = declare(n.name, anonymousDefinition(n.initializer) || inCase) && ok;
      const sym = S.checker.getSymbolAtLocation(n.name);
      if (lexical && sym) lexicalEnd.set(sym, n.end);
    } else if (ts.isBindingElement(n) && ts.isIdentifier(n.name)) ok = declare(n.name, ts.isObjectBindingPattern(n.parent) && !n.propertyName || anonymousDefinition(n.initializer)) && ok;
    else if (ts.isBinaryExpression(n) && [K.EqualsToken, K.BarBarEqualsToken, K.AmpersandAmpersandEqualsToken, K.QuestionQuestionEqualsToken].includes(n.operatorToken.kind) && ts.isIdentifier(skipWrappers(n.left)) && anonymousDefinition(n.right)) {
      const sym = S.checker.getSymbolAtLocation(skipWrappers(n.left)); if (sym) keep.add(sym);
    }
  });
  if (!ok) return null;
  // a lexical binding read where it may not be initialised keeps its name
  walk(unit, n => {
    if (!ts.isIdentifier(n)) return;
    const sym = S.checker.getSymbolAtLocation(n), end = sym && lexicalEnd.get(sym);
    if (end === undefined || sym.declarations?.some(d => d.name === n)) return;
    if (n.pos < end) keep.add(sym);
    for (let x = n.parent; x && x !== unit; x = x.parent) if (ts.isFunctionLike(x) && x.pos < end) keep.add(sym);
  });
  const replacements = new Map();
  walk(unit, n => {
    // a shorthand `{ x }` needs no rule: the checker resolves its name to the property, never to the binding
    if (!ts.isIdentifier(n) || printed.has(n)) return;
    const sym = S.checker.getSymbolAtLocation(n);
    if (sym && index.has(sym) && !keep.has(sym)) replacements.set(n, ['binding', index.get(sym)]);
  });
  return { text: tree(unit, replacements), renamable: [...index.keys()].filter(s => !keep.has(s)).length };
}
export function normalised(P, C, env) {
  const why = common(P,C,env) || sourceGuard(P,C);
  if (why) return no(why);
  // Only this unit changes; every other declaration, initializer and import must correspond.
  const context = S => tree(S.sf, new Map([[S.unit.node, ['unit', S.unit.name]]]));
  if (context(P) !== context(C)) return no('module outside the unit differs');
  const a = alphaForm(P), b = alphaForm(C);
  if (a && b && a.text === b.text) return yes('normalised', { normalFormSha256: hash(a.text), rewrites: ['binding-bijection'], environment: env.evidence ?? 'caller-established identical environment', contract: 'renamed bindings never printed by the engine, never a key, never a function name, never read before initialisation' });
  const p = normalForm(P), c = normalForm(C);
  if (!p || !c) return no('alpha forms differ and the primitive rewrite conditions are not established');
  if (p.text !== c.text) return no('certified normal forms differ');
  return yes('normalised', { normalFormSha256: hash(p.text), rewrites: [...new Set([...p.rules,...c.rules])], environment: env.evidence ?? 'caller-established identical environment', contract: 'total primitive expressions; no writes, aliases, callbacks or engine errors' });
}
export function congruence(P, C, env) {
  const why = common(P,C,env) || sourceGuard(P,C);
  if (why) return no(why);
  if (tree(P.unit.node) !== tree(C.unit.node)) return no('caller program points or arguments differ');
  const all = [topLevelFunctions(P.sf), topLevelFunctions(C.sf)];
  const reached = new Set(), visiting = new Set(), proofs = [], masks = [new Map(),new Map()], calls = [new Map(),new Map()];
  function prove(name) {
    if (visiting.has(name)) return false; // no circular summary premises
    if (reached.has(name)) return true;
    const us = all.map(m => m.get(name));
    if (us.some(u => !u || !ts.isFunctionDeclaration(u.fn))) return false;
    visiting.add(name);
    const sub = [];
    for (const [i,S] of [P,C].entries()) walk(us[i].body, n => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
        const g = all[i].get(n.expression.text);
        if (g && S.checker.getSymbolAtLocation(n.expression) === S.checker.getSymbolAtLocation(g.fn.name)) sub.push(g.name);
      }
    });
    for (const g of new Set(sub)) if (!prove(g)) return false;
    const ss = [P,C].map((S,i) => ({ ...S, unit: us[i] }));
    const forms = ss.map((S,i) => normalForm(S,calls[i]));
    if (!forms[0] || !forms[1]) return false; // empty effects, no alias-bearing parameter, no exceptional exit
    let proof;
    if (tree(us[0].node) === tree(us[1].node)) proof = { rung: 'parsed-equal', evidence: { unitTreeSha256: hash(tree(us[0].node)) } };
    else if (!sub.length && forms[0].text === forms[1].text) proof = { rung: 'normalised', evidence: { normalFormSha256: hash(forms[0].text), rewrites: forms[0].rules } };
    else return false;
    if (name !== P.unit.name) proofs.push({ unit: name, provedBy: proof.rung, evidence: proof.evidence, contract: { effects: [], aliases: 'primitive parameters and results only', exceptions: 'total; no exceptional exit' } });
    for (const [i,S] of [P,C].entries()) { masks[i].set(us[i].node,['proved-unit',name]); calls[i].set(S.checker.getSymbolAtLocation(us[i].fn.name),us[i]); }
    visiting.delete(name); reached.add(name); return true;
  }
  if (!prove(P.unit.name) || !proofs.length) return no('callee contract or proof missing (effects, alias, exceptions, recursion)');
  if (tree(P.sf,masks[0]) !== tree(C.sf,masks[1])) return no('unproved module context differs');
  if (!proofs.some(p => p.provedBy !== 'parsed-equal')) return no('no changed callee discharged');
  return yes('congruence', { callees: proofs, callerTreeSha256: hash(tree(P.unit.node)), environment: env.evidence ?? 'caller-established identical environment', contract: 'same ordered call sites and arguments; total primitive callee transitions' });
}
// (lane hs-dead-change, design/hs-dead-change.md) Equal up to local rewrites. The module outside the unit corresponds
// and the unit's two trees are equal except at sites where each side's subtree is one of a pair of forms that agree in
// every state, each pair named by its syntax and holding under the conditions it states:
//   nan-number     `isNaN(e)` / `Number.isNaN(e)`, the same e, typed number on both sides (no union with a non-number,
//                  never any): isNaN converts its argument to a number first, the identity on a number. Both names are
//                  the default library's globals (a local `isNaN` or `Number` is refused).
//   end-iteration  the test `i < X.length` / `i <= X.length` of a `for (let i = <integer literal>; …; i++)` loop, X a
//                  name typed an array, a tuple or a string, i and X assigned nowhere in the body: the second runs one
//                  more iteration, at i === X.length, and the rung reads that iteration's body with `X[i]` undefined
//                  (past the end): it must decide every branch it takes and do nothing (inert: below), so the next test
//                  ends the loop with every cell as the first left it.
// What a proof here assumes, named in its evidence: values hold their declared types (as lane B draws them), and an
// array's element past its length is undefined (no indexed property on Array.prototype or Object.prototype).
// LEAN_BREAK=hs-dead-change-rewrites: the rung decides nothing; hs-dead-change-number: nan-number skips its type
// condition; hs-dead-change-inert: end-iteration skips its body reading.
const TYPE = ts.TypeFlags;
const onlyFlags = (t, f) => constituents(t).every(x => !!(x.flags & f));
const stringTyped = (S, e) => { const t = declaredType(S, e); return !!t && onlyFlags(t, TYPE.String | TYPE.StringLiteral); };
const pastEndUndefined = (S, e) => arrayTyped(S, e) || stringTyped(S, e);
// a number by construction: a numeric literal, `+e` (a number or a throw on both sides alike), a name declared number,
// `X.length` of a name declared an array or a string, arithmetic of such numbers, a call of the default library's own
// function or namespace member (`Number(x)`, `Math.floor(x)`, `Date.now()`) typed number. A method of a value
// (`value.getTime()`) is the value's: an own property may return anything
const numberTyped = (S, e) => {
  while (ts.isParenthesizedExpression(e)) e = e.expression;
  if (ts.isNumericLiteral(e)) return true;
  if (ts.isPrefixUnaryExpression(e)) return e.operator === K.PlusToken || e.operator === K.MinusToken && numberTyped(S, e.operand);
  if (ts.isIdentifier(e)) { const t = declaredType(S, e); return !!t && onlyFlags(t, TYPE.Number | TYPE.NumberLiteral); }
  if (ts.isPropertyAccessExpression(e) && !e.questionDotToken && e.name.text === 'length') return pastEndUndefined(S, e.expression);
  if (ts.isBinaryExpression(e) && [K.MinusToken, K.AsteriskToken, K.SlashToken, K.PercentToken, K.AsteriskAsteriskToken, K.PlusToken].includes(e.operatorToken.kind)) return numberTyped(S, e.left) && numberTyped(S, e.right);
  if (ts.isCallExpression(e) && !e.questionDotToken) {
    const f = e.expression, root = ts.isPropertyAccessExpression(f) && !f.questionDotToken ? f.expression : f;
    const lib = ts.isIdentifier(root) && libDeclared(S, S.checker.getSymbolAtLocation(root)?.declarations) && (root === f || ['Math', 'Number', 'Date'].includes(root.text));
    return lib && onlyFlags(S.checker.getTypeAtLocation(e), TYPE.Number | TYPE.NumberLiteral);
  }
  return false;
};
const libGlobal = (S, id, name) => ts.isIdentifier(id) && id.text === name && libDeclared(S, S.checker.getSymbolAtLocation(id)?.declarations);
const symOf = (S, n) => n && ts.isIdentifier(n) ? S.checker.getSymbolAtLocation(n) : null;
const lineOf = (S, n) => S.sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;
// (lane h34-proof, design/stable-member-reads.md) four readings for a loop's end over a typed array the unit built,
// each naming the ground it stands on:
// - number-key (sound for every input): a computed key that is a number by construction (numberByConstruction) names
//   an index, never a member whose name is no number's text, so memberEscape's refusal of a computed read on an open
//   value does not apply to it. LEAN_BREAK=number-key: such a read refuses, as before
// - constructor-inert (sound for every input): a `.constructor` read whose value is only compared strictly, a `new`
//   target, a member-access base, an `instanceof` right side, a key looked up in a Map or WeakMap the module built and
//   only looks up in, or a const holding it used only so, never flows as a value: these are the uses classEscape allows
//   the class binding itself, plus the lookup. LEAN_BREAK=constructor-inert: every `.constructor` read refuses, as before
// - fresh-typed-end (sound for every input): endIteration's X is a typed array the unit built (`new T(...)`, T a
//   default-library typed array constructor) on every path that reaches the loop (typedFresh, a path model over the
//   unit's own statements), and the loop touches X only by `X.length` and by a number key. Past its length a typed array
//   reads undefined without the prototype chain, and its length is the engine's (the assumption TYPED_FRESH, named).
//   LEAN_BREAK=fresh-typed-end: off
// - stable-member-reads (sound under the assumption STABLE_READS, named in the certificate only when the proof needed
//   it): in the path model two reads of one member of one binding with no write, call or construction between give one
//   value. The model runs first without it; only when that fails does it run with it, and a proof so made lists it.
//   LEAN_BREAK=stable-member-reads: every member read is its own value
export const STABLE_READS = 'stable member reads: a property read of an input gives the same value each time it is read with no write between (no accessor, Proxy or implicitly run code changes a member between two reads)';
export const TYPED_FRESH = 'a typed array the unit built with a default-library constructor reads undefined past its length, and its length is the engine\'s (%TypedArray%.prototype.length)';
const TYPED_CTORS = new Set(['Int8Array', 'Uint8Array', 'Uint8ClampedArray', 'Int16Array', 'Uint16Array', 'Int32Array', 'Uint32Array', 'Float16Array', 'Float32Array', 'Float64Array', 'BigInt64Array', 'BigUint64Array']);
const typedCtor = (S, id) => ts.isIdentifier(id) && TYPED_CTORS.has(id.text) && libDeclared(S, S.checker.getSymbolAtLocation(id)?.declarations);
const ASSIGN = (k) => k >= K.FirstAssignment && k <= K.LastAssignment;
// (review of c3a947d583) the binding a reference names, read the one way for every walk of this lane: a shorthand
// property (`{ out }`, `({ k } = o)`) and an export specifier name the binding, not a property
const refOf = (S, n) => (n && ts.isIdentifier(n) ? referencedSymbol(S, n) : null);
const STEP = (n) => (ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === K.PlusPlusToken || n.operator === K.MinusMinusToken);
// may this reference of a binding write it? false only where the reference is read and nothing else (a context not
// listed counts as a write: a destructuring target, a for-in head, an object literal's value)
const refWritten = (id) => {
  if (isTypePosition(id)) return false;
  let x = id;
  while (ts.isParenthesizedExpression(x.parent) || ts.isAsExpression(x.parent) || ts.isNonNullExpression(x.parent) || ts.isTypeAssertionExpression(x.parent) || ts.isSatisfiesExpression(x.parent)) x = x.parent;
  const p = x.parent;
  if (ts.isBinaryExpression(p)) return p.left === x && ASSIGN(p.operatorToken.kind);
  if (ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) return STEP(p);
  if ((ts.isElementAccessExpression(p) && p.argumentExpression === x) || (ts.isPropertyAccessExpression(p) && p.expression === x) || (ts.isElementAccessExpression(p) && p.expression === x)) return false;
  if (ts.isConditionalExpression(p) || ts.isCallExpression(p) || ts.isNewExpression(p) || ts.isReturnStatement(p) || ts.isIfStatement(p) || ts.isTemplateSpan(p) || ts.isExpressionStatement(p) || ts.isSwitchStatement(p) || ts.isCaseClause(p) || ts.isTypeOfExpression(p) || ts.isVoidExpression(p) || ts.isAwaitExpression(p) || ts.isThrowStatement(p) || ts.isWhileStatement(p) || ts.isDoStatement(p)) return false;
  if (ts.isVariableDeclaration(p) && p.initializer === x) return false;
  if (ts.isForStatement(p) && (p.condition === x || p.incrementor === x)) return false;
  if ((ts.isForOfStatement(p) || ts.isForInStatement(p)) && p.expression === x) return false;
  // (the lead, 30 Nov) in an object or array literal (a property's value, a shorthand, an element, a spread) a reference
  // is written only when the literal is an assignment target: the left of `=`, a for-in or for-of head, or nested in
  // such a pattern (a default `= v` inside it included); in a literal used as a value it is read
  if ((ts.isPropertyAssignment(p) && p.initializer === x) || (ts.isShorthandPropertyAssignment(p) && p.name === x) || ts.isArrayLiteralExpression(p) || ts.isSpreadElement(p) || ts.isSpreadAssignment(p)) {
    const literal = (n) => ts.isObjectLiteralExpression(n) || ts.isArrayLiteralExpression(n);
    let y = x;
    for (;;) {
      const q = y.parent;
      if ((ts.isPropertyAssignment(q) && q.initializer === y) || ts.isShorthandPropertyAssignment(q) || ts.isSpreadElement(q) || ts.isSpreadAssignment(q) || literal(q) || ts.isParenthesizedExpression(q)) { y = q; continue; }
      if (ts.isBinaryExpression(q) && q.operatorToken.kind === K.EqualsToken && q.left === y && literal(y)) return true;
      if ((ts.isForOfStatement(q) || ts.isForInStatement(q)) && q.initializer === y) return true;
      return !literal(y);
    }
  }
  return true;
};
// a number by construction: a numeric literal; a conditional of two; a let or const of this file whose initialiser is
// one and whose every write is ++, --, += or -= of a numeric literal, or = of another (a cycle of such writes keeps
// every value a number, by induction over the run)
const numberByConstruction = (S, e, seen = new Set()) => {
  e = unparenOnly(e);
  if (ts.isNumericLiteral(e)) return true;
  if (ts.isConditionalExpression(e)) return numberByConstruction(S, e.whenTrue, seen) && numberByConstruction(S, e.whenFalse, seen);
  if (!ts.isIdentifier(e)) return false;
  const sym = S.checker.getSymbolAtLocation(e), d = sym?.declarations?.length === 1 ? sym.declarations[0] : null;
  if (!d || d.getSourceFile() !== S.sf || !ts.isVariableDeclaration(d) || !ts.isIdentifier(d.name) || !d.initializer || !ts.isVariableDeclarationList(d.parent) || !(d.parent.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const))) return false;
  if (seen.has(sym)) return true;
  seen.add(sym);
  if (!numberByConstruction(S, d.initializer, seen)) return false;
  let ok = true;
  walk(S.sf, (n) => {
    if (!ok || !ts.isIdentifier(n) || n === d.name || refOf(S, n) !== sym || !refWritten(n)) return;
    let x = n; while (ts.isParenthesizedExpression(x.parent)) x = x.parent;
    const p = x.parent;
    if (STEP(p)) return;
    if (ts.isBinaryExpression(p) && p.left === x) {
      const op = p.operatorToken.kind;
      if ((op === K.PlusEqualsToken || op === K.MinusEqualsToken) && ts.isNumericLiteral(unparenOnly(p.right))) return;
      // (the lead's review, 30 Nov) a `j = v` inside an object or array literal may be a default of a destructuring
      // pattern (`[j = 2] = xs`): the value assigned is then the pattern's, not v
      const inLiteral = ts.isArrayLiteralExpression(p.parent) || ts.isPropertyAssignment(p.parent) || ts.isShorthandPropertyAssignment(p.parent) || ts.isSpreadElement(p.parent) || ts.isSpreadAssignment(p.parent);
      if (op === K.EqualsToken && !inLiteral && numberByConstruction(S, p.right, seen)) return;
    }
    ok = false;
  });
  return ok;
};
// a number's text: digits (with a sign, a point or an exponent), NaN or Infinity; a member named otherwise is never
// the key a number converts to
const NUMBER_TEXT = /^(-?\d|NaN$|-?Infinity$)/;
const numberKey = (S, k, name) => !broken('number-key') && !NUMBER_TEXT.test(name) && numberByConstruction(S, k);
// a const of this file bound to `new Map(...)` or `new WeakMap(...)` of the default library, every reference of which
// is the receiver of its own get, has or set (no own property can shadow them, no entry is ever read out as a key)
const lookupMap = (S, id) => {
  id = unparenOnly(id);
  if (!ts.isIdentifier(id)) return false;
  const sym = S.checker.getSymbolAtLocation(id), d = sym?.declarations?.length === 1 ? sym.declarations[0] : null;
  if (!d || d.getSourceFile() !== S.sf || !ts.isVariableDeclaration(d) || !ts.isIdentifier(d.name) || !d.initializer || !ts.isVariableDeclarationList(d.parent) || !(d.parent.flags & ts.NodeFlags.Const)) return false;
  if ((ts.isVariableStatement(d.parent.parent) && !!d.parent.parent.modifiers?.some((m) => m.kind === K.ExportKeyword))) return false; // an importer may replace its get
  const init = unparenOnly(d.initializer);
  if (!ts.isNewExpression(init) || !(libGlobal(S, unparenOnly(init.expression), 'Map') || libGlobal(S, unparenOnly(init.expression), 'WeakMap'))) return false;
  let ok = true;
  walk(S.sf, (n) => {
    if (!ok || !ts.isIdentifier(n) || n === d.name || refOf(S, n) !== sym || isTypePosition(n)) return;
    const p = n.parent;
    ok = ts.isPropertyAccessExpression(p) && p.expression === n && !p.questionDotToken && ['get', 'has', 'set'].includes(p.name.text) && ts.isCallExpression(p.parent) && p.parent.expression === p && !p.parent.questionDotToken;
  });
  return ok;
};
// a `.constructor` read (or a const holding one, depth 1) whose value is used only where it cannot flow as a value
const CTOR_REFLECT = new Set(['toString', 'toLocaleString', 'valueOf', 'call', 'apply', 'bind', 'constructor', 'caller', 'arguments']);
const inertCtorUse = (S, n, depth = 0) => {
  if (broken('constructor-inert')) return false;
  let x = n; while (ts.isParenthesizedExpression(x.parent)) x = x.parent;
  const p = x.parent;
  if (ts.isBinaryExpression(p) && (p.operatorToken.kind === K.EqualsEqualsEqualsToken || p.operatorToken.kind === K.ExclamationEqualsEqualsToken)) return true;
  if (ts.isBinaryExpression(p) && p.operatorToken.kind === K.InstanceOfKeyword && p.right === x) return true;
  if (ts.isNewExpression(p) && p.expression === x) return true;
  // a member read of it, never one that prints the function's source (`toString`) or hands the function itself back
  if (ts.isPropertyAccessExpression(p) && p.expression === x && !CTOR_REFLECT.has(p.name.text) && !(ts.isBinaryExpression(p.parent) && p.parent.left === p && ASSIGN(p.parent.operatorToken.kind)) && !STEP(p.parent) && !ts.isDeleteExpression(p.parent)) return true;
  if (ts.isCallExpression(p) && !p.questionDotToken && p.arguments.length === 1 && p.arguments[0] === x && ts.isPropertyAccessExpression(p.expression) && !p.expression.questionDotToken && (p.expression.name.text === 'get' || p.expression.name.text === 'has') && lookupMap(S, p.expression.expression)) return true;
  if (depth === 0 && ts.isVariableDeclaration(p) && p.initializer === x && ts.isIdentifier(p.name) && ts.isVariableDeclarationList(p.parent) && (p.parent.flags & ts.NodeFlags.Const) && !(ts.isVariableStatement(p.parent.parent) && !!p.parent.parent.modifiers?.some((m) => m.kind === K.ExportKeyword))) {
    const sym = S.checker.getSymbolAtLocation(p.name);
    let all = true;
    walk(S.sf, (m) => { if (all && ts.isIdentifier(m) && m !== p.name && refOf(S, m) === sym && !isTypePosition(m)) all = inertCtorUse(S, m, 1); });
    return all;
  }
  return false;
};
// the loop touches X only by `X.length` (read) and by a number key (read or write; a typed array's numeric key never
// reaches the prototype chain, and no own `length` or prototype change can be made by them)
const freshLoopUses = (S, X, loop) => {
  let ok = true;
  walk(loop, (n) => {
    if (!ok || !ts.isIdentifier(n) || refOf(S, n) !== X) return;
    let x = n; while (ts.isParenthesizedExpression(x.parent)) x = x.parent;
    const p = x.parent;
    if (ts.isPropertyAccessExpression(p) && p.expression === x && !p.questionDotToken && p.name.text === 'length' && !(ts.isBinaryExpression(p.parent) && p.parent.left === p && ASSIGN(p.parent.operatorToken.kind)) && !STEP(p.parent) && !ts.isDeleteExpression(p.parent)) return;
    if (ts.isElementAccessExpression(p) && p.expression === x && !p.questionDotToken && !ts.isDeleteExpression(p.parent) && numberByConstruction(S, p.argumentExpression)) return;
    ok = false;
  });
  return ok;
};
// The path model (typedFresh): from X's declaration (or the unit's start, X a parameter) to the loop, through the
// blocks and if arms that hold it, the unit's own statements run over a small set of values: the default-library
// typed array constructors the region names, booleans, and atoms (a value the model does not take apart: its class,
// one of those constructors or another value truthy or falsy, is chosen once per atom; every choice is explored).
// A const, or a binding written nowhere, is one atom per run. Under stable reads, `B.m` (B such a binding or X) is one
// atom until a write, call, construction, delete, await or yield runs (the epoch). An expression outside the model is
// an atom; when it names X, a fresh X has escaped. `X = new T(...)` with T a typed array constructor makes X fresh. An
// if decides by its test (both arms when the test is open); a return, throw, break or continue leaves the region. An
// if on the path must take the arm holding the loop. Proved when every explored run that reaches the loop has X fresh,
// and at least one reaches it.
const MODEL_RUNS = 200000;
function explorePaths(S, X, loop, stable) {
  const unit = S.unit.node, d = X.declarations?.length === 1 ? X.declarations[0] : null;
  if (!d || d.getSourceFile() !== S.sf || d.pos < unit.pos || d.end > unit.end || !unit.body || !ts.isBlock(unit.body)) return false;
  const param = ts.isParameter(d);
  let top, start;
  if (param && d.parent === unit && ts.isIdentifier(d.name)) { top = unit.body; start = -1; }
  else if (ts.isVariableDeclaration(d) && ts.isIdentifier(d.name) && ts.isVariableDeclarationList(d.parent) && (d.parent.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const)) && ts.isVariableStatement(d.parent.parent) && ts.isBlock(d.parent.parent.parent)) { top = d.parent.parent.parent; start = top.statements.indexOf(d.parent.parent); }
  else return false;
  let named = false; // a closure of the unit that names X may run at any time
  walk(unit.body, (n) => { if (!named && ts.isIdentifier(n) && n !== d.name && refOf(S, n) === X && ts.findAncestor(n.parent, ts.isFunctionLike) !== unit) named = true; });
  if (named) return false;
  const path = [];
  let x = loop;
  while (x && x !== top) { path.unshift(x); x = x.parent; }
  if (x !== top || top.statements.indexOf(path[0]) <= start) return false;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    if (!(ts.isBlock(a) || (ts.isIfStatement(a) && (a.thenStatement === b || a.elseStatement === b)))) return false;
  }
  const names = new Set();
  walk(top, (n) => { if (ts.isIdentifier(n) && typedCtor(S, n)) names.add(n.text); });
  const classes = [...names, 'OT', 'OF'];
  const symIds = new Map(), sid = (s) => { if (!symIds.has(s)) symIds.set(s, symIds.size); return symIds.get(s); };
  const stableMemo = new Map();
  const stableBinding = (sym) => {
    if (!sym) return false;
    if (stableMemo.has(sym)) return stableMemo.get(sym);
    const dd = sym.declarations?.length === 1 ? sym.declarations[0] : null;
    // (review of c3a947d583) a let or a const only: a var is undefined until its declaration runs, maybe inside code the model
    // does not run, and a parameter may be written through a mapped arguments object
    let ok = !!dd && dd.getSourceFile() === S.sf && ts.isVariableDeclaration(dd) && ts.isVariableDeclarationList(dd.parent) && !!(dd.parent.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const)) && ts.isIdentifier(dd.name);
    if (ok && !(ts.isVariableDeclaration(dd) && ts.isVariableDeclarationList(dd.parent) && (dd.parent.flags & ts.NodeFlags.Const))) walk(S.sf, (n) => { if (ok && ts.isIdentifier(n) && n !== dd.name && refOf(S, n) === sym && refWritten(n)) ok = false; });
    stableMemo.set(sym, ok);
    return ok;
  };
  const BARRIER = (n) => { let b = false; walk(n, (y) => { if (!b && (ts.isCallExpression(y) || ts.isNewExpression(y) || ts.isTaggedTemplateExpression(y) || ts.isDeleteExpression(y) || ts.isAwaitExpression(y) || ts.isYieldExpression(y) || (ts.isBinaryExpression(y) && ASSIGN(y.operatorToken.kind)) || STEP(y))) b = true; }); return b; };
  const run = (choose) => {
    let epoch = 0, version = 0, atoms = 0, xs = param ? { k: 'input', v: 0 } : null;
    const env = new Map(), memo = new Map(), cls = new Map();
    const atom = () => ({ k: 'atom', id: atoms++ });
    const keyed = (key) => { if (!memo.has(key)) memo.set(key, atom()); return memo.get(key); };
    const norm = (v) => {
      if (v.k !== 'atom') return v;
      if (!cls.has(v.id)) cls.set(v.id, classes[choose(classes.length)]);
      const c = cls.get(v.id);
      return c === 'OT' || c === 'OF' ? { k: 'other', t: c === 'OT' } : { k: 'ctor', name: c };
    };
    const truthy = (v) => { v = norm(v); return v.k === 'ctor' ? true : v.k === 'bool' ? v.b : v.t; };
    const eq = (a, b) => {
      a = norm(a); b = norm(b);
      if (a.k === 'ctor' && b.k === 'ctor') return a.name === b.name;
      if (a.k === 'bool' && b.k === 'bool') return a.b === b.b;
      if (a.k === 'ctor' || b.k === 'ctor') return false; // a constructor against a boolean or a value other than every one named
      return choose(2) === 1; // two values the model does not know apart (a NaN is not equal to itself)
    };
    const opaque = (n) => {
      if (BARRIER(n)) epoch++;
      walk(n, (y) => { if (ts.isIdentifier(y) && refOf(S, y) === X) { const p = y.parent; if (!(ts.isPropertyAccessExpression(p) && p.expression === y && !(ts.isBinaryExpression(p.parent) && p.parent.left === p && ASSIGN(p.parent.operatorToken.kind)) && !STEP(p.parent) && !ts.isDeleteExpression(p.parent) && !(ts.isCallExpression(p.parent) && p.parent.expression === p)) || (xs && xs.k === 'fresh' && p.name.text !== 'length')) xs = { k: 'unknown' }; } }); // (review of c3a947d583) a fresh X: its length only
      return atom();
    };
    const read = (base, m) => {
      const s = symOf(S, base);
      if (s === X && xs && xs.k === 'fresh' && m !== 'length') xs = { k: 'unknown' }; // (review of c3a947d583) a fresh X: its length only
      if (s === X) return xs && xs.k === 'input' && stable ? keyed(`x${xs.v}.${m}@${epoch}`) : atom();
      return stable && stableBinding(s) ? keyed(`b${sid(s)}.${m}@${epoch}`) : atom();
    };
    const ev = (e) => {
      e = unparenOnly(e);
      if (e.kind === K.TrueKeyword || e.kind === K.FalseKeyword) return { k: 'bool', b: e.kind === K.TrueKeyword };
      if (ts.isIdentifier(e)) {
        if (typedCtor(S, e)) return { k: 'ctor', name: e.text };
        const s = symOf(S, e);
        if (s === X) { // (review of c3a947d583) a fresh X read as a value other than a truth test or a strict compare escapes
          let t = e; while (ts.isParenthesizedExpression(t.parent)) t = t.parent;
          const q = t.parent, test = (ts.isPrefixUnaryExpression(q) && q.operator === K.ExclamationToken) || (ts.isBinaryExpression(q) && (q.operatorToken.kind === K.EqualsEqualsEqualsToken || q.operatorToken.kind === K.ExclamationEqualsEqualsToken));
          if (xs && xs.k === 'fresh' && !test) xs = { k: 'unknown' };
          return atom();
        }
        if (env.has(s)) return env.get(s);
        return stableBinding(s) ? keyed(`v${sid(s)}`) : atom();
      }
      if (ts.isPropertyAccessExpression(e) && !e.questionDotToken && ts.isIdentifier(e.expression) && ts.isIdentifier(e.name)) return read(e.expression, e.name.text);
      if (ts.isPrefixUnaryExpression(e) && e.operator === K.ExclamationToken) return { k: 'bool', b: !truthy(ev(e.operand)) };
      if (ts.isConditionalExpression(e)) return truthy(ev(e.condition)) ? ev(e.whenTrue) : ev(e.whenFalse);
      if (ts.isBinaryExpression(e)) {
        const op = e.operatorToken.kind;
        if (op === K.AmpersandAmpersandToken || op === K.BarBarToken) { const l = ev(e.left); return truthy(l) === (op === K.AmpersandAmpersandToken) ? ev(e.right) : l; }
        if (op === K.EqualsEqualsEqualsToken || op === K.ExclamationEqualsEqualsToken) { const l = ev(e.left), r = ev(e.right), q = eq(l, r); return { k: 'bool', b: op === K.EqualsEqualsEqualsToken ? q : !q }; }
      }
      return opaque(e);
    };
    const assignX = (rhs) => {
      rhs = unparenOnly(rhs);
      if (ts.isNewExpression(rhs)) {
        const c = norm(ev(rhs.expression));
        for (const a of rhs.arguments ?? []) opaque(a);
        epoch++;
        xs = c.k === 'ctor' ? { k: 'fresh' } : { k: 'unknown' };
        return;
      }
      ev(rhs);
      xs = { k: 'input', v: ++version };
    };
    const EXIT = 'exit', NEXT = 'next';
    const stmt = (s) => {
      if (ts.isBlock(s)) { for (const t of s.statements) if (stmt(t) === EXIT) return EXIT; return NEXT; }
      if (ts.isEmptyStatement(s)) return NEXT;
      if (ts.isVariableStatement(s)) {
        for (const v of s.declarationList.declarations) {
          if (!ts.isIdentifier(v.name)) { opaque(v); continue; }
          const sym = symOf(S, v.name);
          if (sym === X) { if (v.initializer) assignX(v.initializer); else xs = { k: 'input', v: ++version }; continue; }
          const val = v.initializer ? ev(v.initializer) : atom();
          if (stableBinding(sym)) env.set(sym, val);
        }
        return NEXT;
      }
      if (ts.isExpressionStatement(s)) {
        const e = unparenOnly(s.expression);
        if (ts.isBinaryExpression(e) && e.operatorToken.kind === K.EqualsToken && ts.isIdentifier(unparenOnly(e.left)) && symOf(S, unparenOnly(e.left)) === X) { assignX(e.right); return NEXT; }
        opaque(e);
        return NEXT;
      }
      if (ts.isIfStatement(s)) return truthy(ev(s.expression)) ? stmt(s.thenStatement) : s.elseStatement ? stmt(s.elseStatement) : NEXT;
      if (ts.isReturnStatement(s) || ts.isThrowStatement(s)) { if (s.expression) opaque(s.expression); return EXIT; }
      if (ts.isBreakStatement(s) || ts.isContinueStatement(s)) return EXIT;
      opaque(s);
      return NEXT;
    };
    const block = (b, upto, from) => { for (let i = from; i < b.statements.length && b.statements[i] !== upto; i++) if (stmt(b.statements[i]) === EXIT) return false; return true; };
    if (!param && stmt(top.statements[start]) === EXIT) return 'pruned';
    if (!block(top, path[0], start + 1)) return 'pruned';
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i], b = path[i + 1];
      if (ts.isBlock(a)) { if (!block(a, b, 0)) return 'pruned'; continue; }
      if (truthy(ev(a.expression)) !== (a.thenStatement === b)) return 'pruned';
    }
    return xs && xs.k === 'fresh' ? 'fresh' : 'fail';
  };
  const choices = [];
  let runs = 0, reached = 0;
  for (;;) {
    let pos = 0;
    const choose = (n) => { if (pos < choices.length) return choices[pos++].i; choices.push({ i: 0, n }); pos++; return 0; };
    const r = run(choose);
    if (r === 'fail') return false;
    if (r === 'fresh') reached++;
    if (++runs > MODEL_RUNS) return false;
    choices.length = pos;
    while (choices.length && choices[choices.length - 1].i === choices[choices.length - 1].n - 1) choices.pop();
    if (!choices.length) break;
    choices[choices.length - 1].i++;
  }
  return reached > 0;
}
// X is a fresh typed array at the loop: { stable } (whether the proof needed stable member reads), or null
const typedFresh = (S, X, loop) => {
  if (broken('fresh-typed-end')) return null;
  if (explorePaths(S, X, loop, false)) return { stable: false };
  if (!broken('stable-member-reads') && explorePaths(S, X, loop, true)) return { stable: true };
  return null;
};
// nan-number: the parent's site p and the candidate's c, either way round
function nanNumber(P, C, p, c) {
  const form = (S, n) => {
    if (!ts.isCallExpression(n) || n.questionDotToken || n.arguments.length !== 1 || ts.isSpreadElement(n.arguments[0]) || n.typeArguments?.length) return null;
    const f = n.expression;
    if (libGlobal(S, f, 'isNaN')) return 'global';
    if (ts.isPropertyAccessExpression(f) && !f.questionDotToken && f.name.text === 'isNaN' && libGlobal(S, f.expression, 'Number')) return 'number';
    return null;
  };
  const a = form(P, p), b = form(C, c);
  if (!a || !b || a === b || tree(p.arguments[0]) !== tree(c.arguments[0])) return null;
  if (!broken('hs-dead-change-number') && !(numberTyped(P, p.arguments[0]) && numberTyped(C, c.arguments[0]))) return null;
  const e = c.arguments[0].getText();
  return { rule: 'nan-number', line: lineOf(C, c), parent: p.getText(), candidate: c.getText(),
    words: `\`isNaN(${e})\` and \`Number.isNaN(${e})\` agree: \`${e}\` is a number, and isNaN converts its argument to a number first` };
}
// the body of a loop's extra iteration read with X[i] undefined: true when every statement it runs is decided and does
// nothing. Values: U (undefined, known), V (some value, read without effect). An expression is read when it can run no
// code (no call, no write, no getter but an array's own elements and length), a condition decided when its truth is known
function inertBody(S, body, X, I, loop, xFresh = false) {
  const U = 'U', V = 'V', env = new Map();
  const before = n => { const s = symOf(S, n); const d = s?.declarations?.[0]; return !!d && (ts.isParameter(d) || ts.isImportSpecifier(d) || ts.isImportClause(d) || ts.isNamespaceImport(d) || (ts.isVariableDeclaration(d) && d.end <= loop.pos) || ts.isFunctionDeclaration(d)); };
  const value = n => {
    while (ts.isParenthesizedExpression(n)) n = n.expression;
    if (ts.isIdentifier(n)) { const s = symOf(S, n); if (env.has(s)) return env.get(s); if (n.text === 'undefined' && s && !s.declarations?.length) return U; return s === X || s === I || before(n) ? V : null; } // the global undefined has no declaration (a local one has)
    if (ts.isNumericLiteral(n) || ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || n.kind === K.TrueKeyword || n.kind === K.FalseKeyword || n.kind === K.NullKeyword) return { lit: n.kind === K.NullKeyword ? null : n.kind };
    if (ts.isElementAccessExpression(n) && !n.questionDotToken && ts.isIdentifier(n.expression) && symOf(S, n.argumentExpression) === I) {
      if (symOf(S, n.expression) === X) return U;
      return pastEndUndefined(S, n.expression) && value(n.expression) ? V : null;
    }
    if (ts.isPropertyAccessExpression(n) && !n.questionDotToken && n.name.text === 'length' && ts.isIdentifier(n.expression) && (pastEndUndefined(S, n.expression) || (xFresh && symOf(S, n.expression) === X))) return value(n.expression) ? V : null;
    const t = truth(n);
    return t === null ? null : V;
  };
  // the truth of a condition: true, false, '?' (read, unknown) or null (not read)
  const truth = n => {
    while (ts.isParenthesizedExpression(n)) n = n.expression;
    if (ts.isPrefixUnaryExpression(n) && n.operator === K.ExclamationToken) { const t = truth(n.operand); return t === '?' || t === null ? t : !t; }
    if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken.kind;
      if (op === K.AmpersandAmpersandToken || op === K.BarBarToken) {
        const l = truth(n.left);
        if (l === null) return null;
        if (op === K.AmpersandAmpersandToken ? l === false : l === true) return l; // the right side never runs
        const r = truth(n.right);
        return r === null ? null : l === '?' ? (r === (op === K.AmpersandAmpersandToken ? false : true) ? r : '?') : r;
      }
      if ([K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.EqualsEqualsToken, K.ExclamationEqualsToken].includes(op)) {
        const l = value(n.left), r = value(n.right);
        if (l === null || r === null) return null;
        const strict = op === K.EqualsEqualsEqualsToken || op === K.ExclamationEqualsEqualsToken, neg = op === K.ExclamationEqualsEqualsToken || op === K.ExclamationEqualsToken;
        let eq = '?';
        if (l === U && r === U) eq = true;
        else if (l === U || r === U) { const o = l === U ? r : l; if (typeof o === 'object') eq = o.lit === null ? !strict : false; else if (strict) eq = '?'; else eq = '?'; }
        else if (!strict) return null; // a loose compare of two values may convert an object (valueOf)
        return eq === '?' ? '?' : neg ? !eq : eq;
      }
      return null;
    }
    const v = value(n);
    if (v === null) return null;
    if (v === U) return false;
    if (typeof v === 'object') return null;
    return '?';
  };
  // a statement: 'next' (falls through, nothing done), 'end' (continue or break: the iteration ends), null (not inert)
  const stmt = s => {
    if (ts.isBlock(s)) { for (const x of s.statements) { const r = stmt(x); if (r !== 'next') return r; } return 'next'; }
    if (ts.isEmptyStatement(s)) return 'next';
    if ((ts.isContinueStatement(s) || ts.isBreakStatement(s)) && !s.label) return 'end';
    if (ts.isVariableStatement(s)) {
      const list = s.declarationList;
      if (!(list.flags & (ts.NodeFlags.Const | ts.NodeFlags.Let)) || s.modifiers?.length) return null;
      for (const d of list.declarations) { if (!ts.isIdentifier(d.name) || !d.initializer) return null; const v = value(d.initializer); if (v === null) return null; env.set(symOf(S, d.name), v); }
      return 'next';
    }
    if (ts.isIfStatement(s)) {
      const t = truth(s.expression);
      if (t === null) return null;
      if (t === true) return stmt(s.thenStatement);
      if (t === false) return s.elseStatement ? stmt(s.elseStatement) : 'next';
      const a = stmt(s.thenStatement), b = s.elseStatement ? stmt(s.elseStatement) : 'next';
      return a === null || b === null ? null : a === b ? a : null;
    }
    return null;
  };
  return stmt(body) !== null;
}
function endIteration(P, C, p, c) {
  const ops = [p, c].map(n => ts.isBinaryExpression(n) ? n.operatorToken.kind : null);
  if (!(ops[0] === K.LessThanToken && ops[1] === K.LessThanEqualsToken || ops[0] === K.LessThanEqualsToken && ops[1] === K.LessThanToken)) return null;
  if (tree(p.left) !== tree(c.left) || tree(p.right) !== tree(c.right)) return null;
  const read = (S, n) => {
    const loop = n.parent;
    if (!ts.isForStatement(loop) || loop.condition !== n || !loop.initializer || !ts.isVariableDeclarationList(loop.initializer) || !(loop.initializer.flags & ts.NodeFlags.Let)) return null;
    const ds = loop.initializer.declarations;
    if (ds.length !== 1 || !ts.isIdentifier(ds[0].name) || !ds[0].initializer || !ts.isNumericLiteral(ds[0].initializer) || !/^\d+$/.test(ds[0].initializer.text)) return null;
    const I = symOf(S, ds[0].name);
    if (!ts.isIdentifier(n.left) || symOf(S, n.left) !== I || !ts.isPropertyAccessExpression(n.right) || n.right.questionDotToken || n.right.name.text !== 'length' || !ts.isIdentifier(n.right.expression)) return null;
    const X = symOf(S, n.right.expression);
    if (!X) return null;
    // (lane h34-proof) X untyped or a typed array: the unit built it fresh on every path to the loop, touched there only by
    // its length and number keys
    let fresh = null;
    if (!pastEndUndefined(S, n.right.expression)) { if (!freshLoopUses(S, X, loop)) return null; fresh = typedFresh(S, X, loop); if (!fresh) return null; }
    const inc = loop.incrementor;
    const step = inc && ((ts.isPostfixUnaryExpression(inc) || ts.isPrefixUnaryExpression(inc)) && inc.operator === K.PlusPlusToken && symOf(S, inc.operand) === I ||
      ts.isBinaryExpression(inc) && inc.operatorToken.kind === K.PlusEqualsToken && symOf(S, inc.left) === I && ts.isNumericLiteral(inc.right) && inc.right.text === '1');
    if (!step) return null;
    let written = false; // i and X are assigned nowhere in the body (a closure there could run later and is refused by the body reading)
    walk(loop.statement, x => {
      const target = ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment ? x.left : (ts.isPostfixUnaryExpression(x) || ts.isPrefixUnaryExpression(x)) && [K.PlusPlusToken, K.MinusMinusToken].includes(x.operator) ? x.operand : null;
      if (target && [I, X].includes(symOf(S, target))) written = true;
    });
    if (written) return null;
    if (!broken('hs-dead-change-inert') && !inertBody(S, loop.statement, X, I, loop, !!fresh)) return null;
    return { X: n.right.expression.getText(), i: n.left.getText(), fresh };
  };
  const a = read(P, p), b = read(C, c);
  if (!a || !b) return null;
  const fresh = a.fresh || b.fresh, stable = !!(a.fresh?.stable || b.fresh?.stable);
  return { rule: 'end-iteration', line: lineOf(C, c), parent: p.getText(), candidate: c.getText(),
    ...(fresh ? { assumptions: [TYPED_FRESH, ...(stable ? [STABLE_READS] : [])] } : {}),
    ...(stable ? { inputAssumptions: [STABLE_READS] } : {}), // (the lead, 30 Nov) an assumption about inputs, marked as one
    words: fresh ? `the extra iteration at \`${a.i} === ${a.X}.length\` reads \`${a.X}[${a.i}]\` past the end of the typed array the unit built (undefined) and its body does nothing with it${stable ? ' (each path to the loop builds it: two reads of one member with no write between give one value)' : ''}`
      : `the extra iteration at \`${a.i} === ${a.X}.length\` reads \`${a.X}[${a.i}]\` past the end (undefined) and its body does nothing with it` };
}
// null-body-status (lane w9g13, design/w9g13-null-body-status.md): `R.status === L1 ? V : B` and `R.status === L2 ? V : B`
// (`!==` with the arms swapped alike), L1 and L2 numeric literals among the statuses the Fetch standard gives a null body
// (101, 103, 204, 205, 304), R a name typed the default library's Response or a const bound to `await fetch(...)` with
// `fetch` the global (a JS file, a run with no project: the type is unknown there), V and B the same on both sides, B the body
// read `R.json().catch(() => V)` (awaited or not, the handler an arrow returning V). On a null-body response `.json()`
// rejects (an empty body is no JSON text) and the catch yields V, the status arm's own value, so both forms yield V at
// either status and run the same code at every other. The fact assumed is the standard's, named in the evidence.
// LEAN_BREAK=hs-dead-change-null-body: the rewrite is off
const NULL_BODY = new Set(['101', '103', '204', '205', '304']);
const unparenAwait = (n) => { while (n && (ts.isParenthesizedExpression(n) || ts.isAwaitExpression(n))) n = n.expression; return n; };
const unparenOnly = (n) => { while (n && ts.isParenthesizedExpression(n)) n = n.expression; return n; };
// a platform declaration: the default library, or a declaration file installed under node_modules (@types/node's
// undici-types declares the global fetch and Response); the program's own sources declare nothing of it
const ambientDeclared = (S, decls) => !!decls?.length && decls.every(d => { const sf = d.getSourceFile(); return sf.isDeclarationFile && ((S.program?.isSourceFileDefaultLibrary && S.program.isSourceFileDefaultLibrary(sf)) || /[\\/]node_modules[\\/]/.test(sf.fileName)); });
// `fetch` is the global when the program declares it nowhere, or in a platform declaration alone
const fetchGlobal = (S, callee) => { if (!ts.isIdentifier(callee) || callee.text !== 'fetch') return false; const sym = S.checker.getSymbolAtLocation(callee); const decls = (sym && sym.declarations) || []; return !decls.length || ambientDeclared(S, decls); };
// a const bound once to `await fetch(...)` (or `fetch(...)`): a Fetch response whatever the program's library says
const fetchBound = (S, e) => {
  if (!ts.isIdentifier(e)) return false;
  const sym = S.checker.getSymbolAtLocation(e); const d = sym && sym.declarations && sym.declarations.length === 1 ? sym.declarations[0] : null;
  if (!d || !ts.isVariableDeclaration(d) || !d.initializer || !ts.isVariableDeclarationList(d.parent) || !(d.parent.flags & ts.NodeFlags.Const)) return false;
  const init = unparenAwait(d.initializer);
  return !!init && ts.isCallExpression(init) && !init.questionDotToken && fetchGlobal(S, unparenOnly(init.expression));
};
const responseTyped = (S, e) => { const t = declaredType(S, e); const sym = t && (t.getSymbol ? t.getSymbol() : t.symbol); return (!!sym && sym.getName() === 'Response' && ambientDeclared(S, sym.declarations)) || fetchBound(S, e); };
function nullBodyStatus(P, C, p, c) {
  if (broken('hs-dead-change-null-body')) return null;
  const read = (S, n) => {
    if (!ts.isConditionalExpression(n)) return null;
    let t = n.condition; while (ts.isParenthesizedExpression(t)) t = t.expression;
    if (!ts.isBinaryExpression(t)) return null;
    const op = t.operatorToken.kind;
    if (op !== K.EqualsEqualsEqualsToken && op !== K.ExclamationEqualsEqualsToken) return null;
    const [lhs, lit] = ts.isNumericLiteral(t.right) ? [t.left, t.right] : ts.isNumericLiteral(t.left) ? [t.right, t.left] : [null, null];
    if (!lhs || !NULL_BODY.has(lit.text)) return null;
    let s = lhs; while (ts.isParenthesizedExpression(s)) s = s.expression;
    if (!ts.isPropertyAccessExpression(s) || s.questionDotToken || s.name.text !== 'status' || !responseTyped(S, s.expression)) return null;
    const [v, b] = op === K.EqualsEqualsEqualsToken ? [n.whenTrue, n.whenFalse] : [n.whenFalse, n.whenTrue];
    const body = unparenAwait(b);
    if (!body || !ts.isCallExpression(body) || body.questionDotToken || !ts.isPropertyAccessExpression(body.expression) || body.expression.name.text !== 'catch' || body.arguments.length !== 1) return null;
    const inner = unparenAwait(body.expression.expression);
    if (!inner || !ts.isCallExpression(inner) || inner.questionDotToken || inner.arguments.length || !ts.isPropertyAccessExpression(inner.expression) || inner.expression.name.text !== 'json' || tree(inner.expression.expression) !== tree(s.expression)) return null;
    const h = body.arguments[0];
    if (!ts.isArrowFunction(h) || h.parameters.length > 1) return null;
    const hv = ts.isBlock(h.body) ? (h.body.statements.length === 1 && ts.isReturnStatement(h.body.statements[0]) ? h.body.statements[0].expression : null) : h.body;
    if (!hv || tree(hv) !== tree(v)) return null;
    return { status: lit.text, R: s.expression.getText(), V: v.getText(), vTree: tree(v), bTree: tree(b), rTree: tree(s.expression), op };
  };
  const a = read(P, p), b = read(C, c);
  if (!a || !b || a.status === b.status || a.op !== b.op || a.vTree !== b.vTree || a.bTree !== b.bTree || a.rTree !== b.rTree) return null;
  return { rule: 'null-body-status', line: lineOf(C, c), parent: p.getText(), candidate: c.getText(),
    words: `\`${a.R}.status === ${a.status}\` and \`${a.R}.status === ${b.status}\` agree: both are statuses with no body (Fetch: 101, 103, 204, 205, 304), so \`${a.R}.json()\` rejects at either and the catch yields \`${a.V}\`, the status arm's own value; every other status runs the same code` };
}
// commute (lane hs-commute-rung, design/hs-commute-rung.md): a run of a block's statements ordered otherwise on the two
// sides (the same statements, the block's others equal) is equal when every two statements whose order differs commute.
// Any reordering is reached from the other by swapping adjacent statements whose order differs (a bubble sort swaps
// only such pairs), so pairwise commutation of those pairs gives it. Two statements commute when each is a plain write
// `T = E` that runs no code and cannot throw, and neither touches what the other writes:
// - T a binding (a let, a var or a parameter of this file; never a const, an import, a global, a script's top-level var:
//   a host accessor may stand for it) or `X.k` with X a fresh object; E a literal, a binding of this file or an
//   import, or `X.k` with X fresh;
// - X fresh: a binding the code itself last set to an object literal with no accessor and no `__proto__` key, found by
//   walking back from the run through plain writes and the conditions of the `if`s holding it (each a plain read),
//   never written in between: its properties are data on an extensible object, so a write or a read of one runs no
//   code (Object.prototype holding no accessor for the key, the assumption named);
// - locations: a binding by its symbol; `X.k` by X's symbol and the key (two fresh bindings hold two objects); the two
//   writes differ and neither statement reads the other's write.
// A binding declared outside the unit is initialised when the unit runs (no TDZ), named in the evidence.
// LEAN_BREAK=hs-commute-rung: the rewrite is off; hs-commute-fresh: a member write's base is any binding (a setter may
// run); hs-commute-reads: only the writes are compared (a statement may read the other's write)
const unparen = (n) => { while (n && ts.isParenthesizedExpression(n)) n = n.expression; return n; };
const plainKey = (m) => ts.isPropertyAccessExpression(m) ? (!m.questionDotToken && ts.isIdentifier(m.name) ? m.name.text : null)
  : ts.isElementAccessExpression(m) && !m.questionDotToken && (ts.isStringLiteral(m.argumentExpression) || ts.isNumericLiteral(m.argumentExpression)) ? m.argumentExpression.text : null;
const freshLiteral = (e) => { e = unparen(e); return !!e && ts.isObjectLiteralExpression(e) && e.properties.every(p => !ts.isGetAccessor(p) && !ts.isSetAccessor(p) && !(ts.isPropertyAssignment(p) && !ts.isComputedPropertyName(p.name) && memberName(p) === '__proto__')); };
const plainAssign = (s) => { if (!ts.isExpressionStatement(s)) return null; const e = unparen(s.expression); return ts.isBinaryExpression(e) && e.operatorToken.kind === K.EqualsToken ? e : null; };
// a binding of this file: a let, var or const (or a parameter, an import), with its symbol; null when it resolves elsewhere
function fileBinding(S, id, write) {
  const sym = S.checker.getSymbolAtLocation(id), d = sym?.declarations?.length === 1 ? sym.declarations[0] : null;
  if (!d || d.getSourceFile() !== S.sf || d.flags & ts.NodeFlags.Ambient) return null; // a `declare`d name holds no binding at run time
  if (ts.isParameter(d)) return ts.isIdentifier(d.name) ? { sym, d, outside: false } : null;
  if (!write && (ts.isImportSpecifier(d) || ts.isImportClause(d))) return { sym, d, outside: true };
  if (!ts.isVariableDeclaration(d) || !ts.isIdentifier(d.name) || !ts.isVariableDeclarationList(d.parent)) return null;
  const flags = d.parent.flags, top = ts.isVariableStatement(d.parent.parent) && ts.isSourceFile(d.parent.parent.parent);
  if (write && (flags & (ts.NodeFlags.Const | ts.NodeFlags.Using))) return null;
  if (top && !ts.isExternalModule(S.sf) && !(flags & (ts.NodeFlags.Let | ts.NodeFlags.Const))) return null; // a script's var is the global object's
  return { sym, d, outside: true };
}
function commuteRun(P, C, p, c) {
  if (broken('hs-commute-rung') || p.kind !== K.SyntaxList || c.kind !== K.SyntaxList || !p.parent || !ts.isBlock(p.parent) || !c.parent || !ts.isBlock(c.parent)) return null;
  const a = p.getChildren(), b = c.getChildren();
  if (a.length !== b.length) return null;
  let lo = 0, hi = a.length - 1;
  while (lo <= hi && tree(a[lo]) === tree(b[lo])) lo++;
  while (hi >= lo && tree(a[hi]) === tree(b[hi])) hi--;
  if (lo > hi) return null;
  // match the run's statements by their trees, in order: the candidate's j-th is the parent's order[j]
  const used = new Set(), order = [];
  for (let j = lo; j <= hi; j++) { const t = tree(b[j]); let k = lo; while (k <= hi && (used.has(k) || tree(a[k]) !== t)) k++; if (k > hi) return null; used.add(k); order.push(k); }
  const reading = (S, stmts) => {
    const unit = S.unit.node, outside = new Set(), keys = new Set(), freshOf = new Map();
    if (ts.findAncestor(stmts[0].parent, ts.isFunctionLike) !== unit) return null; // a closure's run may run before its outer bindings are set
    // X is fresh before the statement `at` of its block: walk back through plain writes and the `if`s holding it
    const fresh = (sym) => {
      if (freshOf.has(sym)) return freshOf.get(sym);
      let at = stmts[0], found = false;
      for (;;) {
        const list = at.parent && (ts.isBlock(at.parent) ? at.parent.statements : null);
        if (!list) break;
        for (let i = list.indexOf(at) - 1; i >= 0 && !found; i--) {
          const s = list[i], w = plainAssign(s);
          if (w && ts.isIdentifier(unparen(w.left)) && S.checker.getSymbolAtLocation(unparen(w.left)) === sym) { if (!freshLiteral(w.right)) return freshOf.set(sym, false).get(sym); found = true; break; }
          if (ts.isVariableStatement(s)) { const d = s.declarationList.declarations.find(x => ts.isIdentifier(x.name) && S.checker.getSymbolAtLocation(x.name) === sym); if (d) { if (!d.initializer || !freshLiteral(d.initializer)) return freshOf.set(sym, false).get(sym); found = true; break; } }
          if (!w || !statement(s, true)) return freshOf.set(sym, false).get(sym);
        }
        if (found) break;
        const blk = at.parent;
        if (blk === unit.body) break;
        const holder = blk.parent;
        if (ts.isIfStatement(holder) && (holder.thenStatement === blk || holder.elseStatement === blk) && readOf(holder.expression, [])) at = holder;
        else if (ts.isBlock(holder)) at = blk;
        else break;
      }
      return freshOf.set(sym, found).get(sym);
    };
    // the locations an expression reads (pushed to out), or null when it may run code; `!e` of a plain read is one
    const readOf = (e, out, cond = true) => {
      e = unparen(e);
      if (ts.isNumericLiteral(e) || ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e) || [K.TrueKeyword, K.FalseKeyword, K.NullKeyword].includes(e.kind)) return out;
      if (cond && ts.isPrefixUnaryExpression(e) && e.operator === K.ExclamationToken) return readOf(e.operand, out); // ToBoolean runs no code
      if (ts.isIdentifier(e)) { const r = binding(e, false); if (!r) return null; out.push(r); return out; }
      const k = plainKey(e);
      if (k !== null && ts.isIdentifier(unparen(e.expression))) { const base = unparen(e.expression), r = fileBinding(S, base, false); if (!r || !binding(base, false) || !fresh(r.sym)) return null; out.push(`b:${symId(r.sym)}`, `p:${symId(r.sym)}:${k}`); keys.add(k); return out; }
      return null;
    };
    // a binding's location, read or written with no TDZ throw: one of the unit's own declared before the run (a let or
    // const of the unit declared after it may be uninitialised), a parameter or var of the unit, or one declared outside
    // the unit (assumed initialised, named)
    const binding = (id, write) => {
      const r = fileBinding(S, id, write);
      if (!r) return null;
      const own = r.d.pos >= unit.pos && r.d.end <= unit.end;
      if (!own) outside.add(id.text);
      else if (!ts.isParameter(r.d) && (r.d.parent.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const)) && r.d.end > stmts[0].pos) return null;
      return `b:${symId(r.sym)}`;
    };
    // a plain write: { w: location written, r: locations read }, or null
    const statement = (s, quiet = false) => {
      const e = plainAssign(s);
      if (!e) return null;
      const t = unparen(e.left), r = [];
      let w;
      if (ts.isIdentifier(t)) { w = binding(t, true); if (!w) return null; }
      else {
        const k = plainKey(t), base = k !== null ? unparen(t.expression) : null;
        if (!base || !ts.isIdentifier(base)) return null;
        const x = fileBinding(S, base, false);
        if (!x || !binding(base, false) || !broken('hs-commute-fresh') && !fresh(x.sym)) return null;
        w = `p:${symId(x.sym)}:${k}`; r.push(`b:${symId(x.sym)}`); keys.add(k);
      }
      if (!readOf(e.right, r, false)) return null;
      return quiet ? true : { w, r };
    };
    const forms = stmts.map(s => statement(s));
    return forms.every(Boolean) ? { forms, outside, keys } : null;
  };
  const symIds = new Map(), symId = (sym) => { if (!symIds.has(sym)) symIds.set(sym, symIds.size); return symIds.get(sym); };
  const run = a.slice(lo, hi + 1), R = reading(P, run);
  if (!R || !reading(C, b.slice(lo, hi + 1))) return null;
  // every fresh base keeps its object over the run: no statement of the run writes it
  const bases = new Set(R.forms.flatMap(f => [f.w, ...f.r]).filter(x => x.startsWith('p:')).map(x => 'b:' + x.split(':')[1]));
  if (R.forms.some(f => bases.has(f.w))) return null;
  const pairs = [];
  for (let x = 0; x < order.length; x++) for (let y = x + 1; y < order.length; y++) {
    if (order[x] < order[y]) continue; // the same order on both sides
    const u = R.forms[order[y] - lo], v = R.forms[order[x] - lo];
    if (u.w === v.w || !broken('hs-commute-reads') && (v.r.includes(u.w) || u.r.includes(v.w))) return null;
    pairs.push([a[order[y]].getText(), a[order[x]].getText()]);
  }
  return { rule: 'commute', line: lineOf(C, b[lo]), parent: run.map(s => s.getText()).join(' '), candidate: b.slice(lo, hi + 1).map(s => s.getText()).join(' '),
    outside: [...R.outside].sort(), keys: [...R.keys].sort(),
    words: `the statements reordered (${pairs.map(([u, v]) => `\`${u}\` and \`${v}\``).join('; ')}) each write a distinct binding or a data property of a fresh object literal, read none of the other's writes and run no code, so either order leaves the same state` };
}
const REWRITES = [nanNumber, endIteration, nullBodyStatus, commuteRun];
// the sites where the unit's two trees differ, each matched by a rewrite: [site] or null (a difference no rewrite takes)
function rewriteSites(P, C, p, c, out) {
  if (tree(p) === tree(c)) return out;
  for (const r of REWRITES) { const site = r(P, C, p, c); if (site) { out.push(site); return out; } }
  const a = p.getChildren(), b = c.getChildren();
  if (p.kind !== c.kind || a.length !== b.length || !a.length) return null;
  for (let i = 0; i < a.length; i++) if (!rewriteSites(P, C, a[i], b[i], out)) return null;
  return out;
}
// what a commute proof assumes: the keys of fresh objects it writes or reads are no accessor of Object.prototype, and the
// bindings declared outside the unit it touches are initialised (the unit does not run in their TDZ)
const commuteAssumptions = (sites) => {
  const cs = sites.filter(s => s.rule === 'commute'), keys = [...new Set(cs.flatMap(s => s.keys))].sort(), outside = [...new Set(cs.flatMap(s => s.outside))].sort();
  return [...(keys.length ? [`a fresh object literal's properties are data: Object.prototype holds no getter or setter for ${keys.map(k => `\`${k}\``).join(', ')}`] : []),
    ...(outside.length ? [`a binding declared outside the unit is initialised when the unit runs (${outside.map(k => `\`${k}\``).join(', ')})`] : [])];
};
export function rewritten(P, C, env) {
  if (broken('hs-dead-change-rewrites')) return no('rewrites off');
  const notes = new Set();
  const why = common(P, C, env) || sourceGuard(P, C, notes);
  if (why) return no(why);
  const context = S => tree(S.sf, new Map([[S.unit.node, ['unit', S.unit.name]]]));
  if (context(P) !== context(C)) return no('module outside the unit differs');
  const sites = rewriteSites(P, C, P.unit.node, C.unit.node, []);
  if (!sites) return no('the unit differs where no rewrite applies');
  if (!sites.length) return no('no rewrite site');
  return yes('rewritten', { rewrites: sites, environment: env.evidence ?? 'caller-established identical environment',
    assumptions: ['values hold their declared types', ...(sites.some(s => s.rule === 'end-iteration' && !s.assumptions) ? ['an array\'s element past its length is undefined (no indexed property on Array.prototype or Object.prototype)'] : []), ...new Set(sites.flatMap(s => s.assumptions ?? [])), ...(sites.some(s => s.rule === 'null-body-status') ? ['a response whose status is 101, 103, 204, 205 or 304 has a null body (Fetch standard), so its json() rejects'] : []), ...commuteAssumptions(sites), ...notes],
    // (the lead, 30 Nov) the assumptions about inputs the proof used, marked apart from the others (all stay in
    // `assumptions`): present only when one was used, so a reader tells "equal on every input" from "equal under an
    // input assumption" by this field, never by a sentence's words
    ...(sites.some((s) => s.inputAssumptions?.length) ? { inputAssumptions: [...new Set(sites.flatMap((s) => s.inputAssumptions ?? []))] } : {}),
    contract: 'the module outside the unit corresponds; inside it the trees are equal but at the rewritten sites, each pair equal in every state' });
}
export function decideRungs(P,C,env) {
  const attempts = [];
  for (const rung of [parsedEqual,normalised,congruence,rewritten]) {
    const result = rung(P,C,env);
    if (result.status === 'decided-equal') return result;
    attempts.push(result.why);
  }
  return no(attempts.join('; '));
}

// I/O boundary shared by check.mjs and pr.mjs. The three detectors above never read files,
// run code or invoke a solver. Imports on both sides must resolve in the SAME directory with
// identical compiler options, and the complete parsed module context is checked by each rung.
export function certifyCorrespondence({ parent, candidate, unit, project = true, adapters = null }) {
  if (!parent || !candidate || (adapters && Object.keys(adapters).length)) return no('missing side or adapted equality');
  try {
    if (path.dirname(path.resolve(parent)) !== path.dirname(path.resolve(candidate))) return no('different module resolution directories');
    const loaded = [parent,candidate].map(f => loadProgram(f,{project}));
    const [P,C] = loaded.map(S => ({ ...S, unit: topLevelFunctions(S.sf).get(unit) }));
    if (P.projectFile !== C.projectFile || JSON.stringify(P.program.getCompilerOptions()) !== JSON.stringify(C.program.getCompilerOptions())) return no('compiler environment differs');
    // A comment adapter changes the proposition, even though comments are trivia to the parser.
    if ([P,C].some(S => /lean-adapter/.test(S.sf.text))) return no('comment adapter');
    const env = { sameEnvironment: true, evidence: { resolutionDirectory: path.dirname(path.resolve(candidate)), project: P.projectFile, compilerOptionsSha256: hash(JSON.stringify(P.program.getCompilerOptions())) } };
    const result = decideRungs(P,C,env);
    if (result.status !== 'decided-equal') return result;
    return { ...result, certificate: { tool: 'lean-ts v3', unit, provedBy: result.rung,
      parent: { file: parent, sha256: hash(P.sf.text).slice(0,16) }, candidate: { file: candidate, sha256: hash(C.sf.text).slice(0,16) },
      tools: { node: process.version, typescript: ts.version }, lanes: { A: { verdict: 'PASS-proved', provedBy: result.rung, evidence: result.evidence } } } };
  } catch (e) { return no(`correspondence unavailable: ${e.name}: ${e.message}`); }
}
