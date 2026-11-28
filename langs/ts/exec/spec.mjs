// Lane B input specs: for one unit (a top-level function or Class.method), the shape of each parameter as the
// TypeScript checker sees it, so inputs can be generated without reading the body.
//   {kind:'number'|'string'|'boolean'|'bigint'|'null'|'undefined'|'literal'(values)|'array'(of)|'tuple'(items)
//    |'record'(fields:{name:{spec,optional}})|'union'(options)|'opaque'|'function'(arity)|'set'(of)|'map'(key,value)|'date'|'regexp'}
// Usage: node spec.mjs <file.ts> --unit <name> [--project <tsconfig>|--no-project]   -> JSON on stdout
import { selfPath, isEntry } from './file-url.mjs'; // (lane m-world-restate, design/file-url.md)
import { ts, loadProgram, topLevelFunctions, unitNamed, primitiveBrand, installedDeclaration } from '../common.mjs';
import { hookTable, hookRecordSpec } from '../hooks.mjs';
import { indexSites } from './index-member.mjs';
import { replyUses } from './parsed-reply.mjs';
import { usage, mergeUsage, newNode } from './usage.mjs';
import { valuesOf, searchValuesOf } from './conversions.mjs';
import { recordGuards, GUARD_TARGETS_MAX } from './guard-record.mjs';
import { forInKeys } from './forin.mjs'; // (lane w9bf) the keys a for-in over a drawn object reads
import { decoratorTable, importOf } from '../decorators.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { broken } from '../break.mjs'; // the one --break convention (A6; names in tests/break.mjs)
import { proposeParams, contractOf, withdrawnBy, untypedParams } from './proposed.mjs';
import { writerMeets } from './compared.mjs'; // (lane hs-writer-meets) the values the unit compares a member read with
import { constructedState } from './instances.mjs';
import { importedValues } from './import-binding.mjs'; // (m-merge-lean, design/import-binding.md)
import { sampleRegex } from './regex-sample.mjs';
import { makeRng } from './fake.mjs'; // (lane hs-constructed-receiver)

// (lane w9bm, design/w9bm-world-decided.md) a free function (a declaration or a function expression, never an arrow,
// whose `this` is its module's) that reads `this` in its own body, outside every nested function and class: a handler
// the platform calls with a receiver (an event listener's element, a callback's bound object). Lane B calls it on a
// handle of the world (run.mjs pickUnit), as it calls a class method on one; without, `this` is undefined and its
// first read throws on every input
export function readsOwnThis(fn) {
  if (!fn || !(ts.isFunctionDeclaration(fn) || ts.isFunctionExpression(fn)) || !fn.body) return false;
  let found = false;
  const walk = (n) => {
    if (found) return;
    if (n.kind === ts.SyntaxKind.ThisKeyword) { found = true; return; }
    if (ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isClassLike(n) || ts.isMethodDeclaration(n) || ts.isAccessor(n) || ts.isConstructorDeclaration(n)) return;
    ts.forEachChild(n, walk);
  };
  ts.forEachChild(fn.body, walk);
  return found;
}

// A draw has one slot per declared parameter. Only a rest slot holds the remaining
// call arguments: spread it once at the invocation boundary, leaving defaults,
// optional values and ordinary arrays alone. Preserve element identity and the draw
// itself (witnesses and replay retain the parameter tuple).
export function argsFor(signature, drawn) {
  const rest = signature.params.findIndex((p) => p.rest);
  return rest < 0 || rest >= drawn.length ? drawn : [...drawn.slice(0, rest), ...drawn[rest]];
}

// (lane hs-typed-world) the project files whose package imports are typed, and the shape nodes they may take
const REACHED_FILES = 200, REACHED_BUDGET = 8000, REACHED_DEPTH = 3, SITES = 24, SITES_BUDGET = 4000; // SITES_BUDGET (the lead, design/tparam-answers-held.md): the shape nodes the sites' walk may read of its own
// (design/search-trace.md) the measuring aid: what the sites' walk of the last spec saw (LEAN_MEASURE_SEARCH=1); no decision reads it
const AID_SITES = process.env.LEAN_MEASURE_SEARCH === '1'; let aidSiteNotes = [];
export const lastSiteNotes = () => aidSiteNotes;
export function specOf(file, unitName, opts = {}) {
  const { sf, checker, program } = opts.loaded ?? loadProgram(file, { project: opts.project ?? true });
  const fns = topLevelFunctions(sf);
  const u = unitNamed(sf, unitName, fns); // (lane q-outside) a class's implicit constructor too
  if (!u) throw new Error(`no unit ${unitName}`);
  let indexReads;
  const TF = ts.TypeFlags;
  const seen = new Map();
  const defs = {};
  // the names the file mentions: a member a file never names is never asked, so only named members of a service are typed
  const named = new Set(); { const w = (n) => { if (ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) named.add(n.text); ts.forEachChild(n, w); }; w(sf); }
  // the keys a record with an index signature is drawn with (recordSpec): member names and string literals of the unit
  let openKeyList = null;
  const openKeys = () => {
    if (openKeyList) return openKeyList;
    const out = []; const proto = new Set(Object.getOwnPropertyNames(Object.prototype));
    const add = (k) => { if (k && k.length <= 40 && !proto.has(k) && !out.includes(k)) out.push(k); };
    const w = (n) => { if (ts.isPropertyAccessExpression(n)) add(n.name.text); else if (ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression)) add(n.argumentExpression.text); else if (ts.isStringLiteralLike(n) && !ts.isImportDeclaration(n.parent) && !ts.isExportDeclaration(n.parent) && !ts.isLiteralTypeNode(n.parent)) add(n.text); ts.forEachChild(n, w); };
    w(u.node ?? sf);
    return (openKeyList = out);
  };
  // the known values of a type name in the project's values file (readValues): a field or a parameter whose declared type
  // names it draws them first (gen.mjs); null when the file names no types
  const vtypes = opts.values?.data?.types; const byType = vtypes && Object.keys(vtypes).length ? (node, t) => { const name = node && ts.isTypeReferenceNode(node) ? node.typeName.getText() : t?.aliasSymbol?.name; return name && Object.hasOwn(vtypes, name) && Array.isArray(vtypes[name]) ? { from: `types.${name}`, values: vtypes[name] } : null; } : null;
  // a primitive spec whose declared type holds only some of the primitive's values (a brand, a template literal type): lane
  // B draws it as the primitive, and the declaration reading (exec/declared.mjs) knows no drawn value is one of it. Not
  // enumerable, so the spec's serialised form is unchanged
  const narrowed = (x) => Object.defineProperty(x, 'narrowed', { value: true });
  let budget = 20000; // shape nodes; a type with a very large closure (a database client) ends in opaque leaves
  // (lane hs-installed, design/hs-installed.md) `packageValues: 'stand-in'` (a unit with no parent, new-unit.mjs): an
  // object type that only the side's install declares (common.mjs installedDeclaration) and that carries behaviour (a
  // method, or a member a call reads) is a value its package makes, and the loader answers the package with lean's handle
  // and never runs its code: it reads as the error type it reads as without the install, so lean's handle stands for it
  // (declared.mjs unresolvedHandle, a stand-in no fact rests on). A class the package declares, handed as a value (its
  // constructor type, `typeof C`), is the package's code itself and reads so too. A plain-data type the package declares
  // (an options record) and a function type (a callback a caller writes) are drawn from their declaration.
  // LEAN_BREAK=hs-installed-package-values: every installed type drawn from its declaration, as before
  const packageValue = opts.packageValues === 'stand-in' && program && !broken('hs-installed-package-values') ? (t) => {
    if (checker.isArrayType(t) || checker.isTupleType(t) || checker.getSignaturesOfType(t, ts.SignatureKind.Call).length) return false;
    const ds = t.symbol?.declarations ?? [];
    if (!ds.length || !ds.every((d) => installedDeclaration(program, d.getSourceFile()))) return false;
    if (checker.getSignaturesOfType(t, ts.SignatureKind.Construct).length) return true;
    return checker.getPropertiesOfType(t).some((p) => (p.flags & ts.SymbolFlags.Method) || checker.getSignaturesOfType(checker.getNonNullableType(checker.getTypeOfSymbol(p)), ts.SignatureKind.Call).length > 0);
  } : null;
  function spec(t, depth = 0) {
    const f = t.flags;
    if (packageValue && (f & TF.Object) && packageValue(t)) return Object.defineProperty({ kind: 'opaque' }, 'unresolved', { value: true });
    if (f & (TF.Any | TF.Unknown)) return t.intrinsicName === 'error' ? Object.defineProperty({ kind: 'opaque' }, 'unresolved', { value: true }) : broken('w9g31-nested-any') ? { kind: 'opaque' } : Object.defineProperty({ kind: 'opaque' }, 'all', { value: true }); // (lane w9av) the checker's error type: a name the program cannot resolve (a package with no declarations in the checkout); not enumerable, so the spec's serialised form is unchanged. (lane w9g31, design/w9g31-nested-any.md) any other `any` or `unknown` admits every value wherever it sits (a dictionary's value, a field, a list's element), as declaredParams marks a whole parameter below: the declaration reading answers 'yes' there (declared.mjs member), so a call on an input the search shaped at such a position closes. LEAN_BREAK=w9g31-nested-any: a nested one stays bare, answered 'unknown', and the shaped input closes no call
    if (f & TF.Null) return { kind: 'null' };
    if (f & (TF.Undefined | TF.Void)) return { kind: 'undefined' };
    if (depth > 5 || budget-- <= 0) return cutSpec(t); // (lane w9av) the bound cuts structure: a leaf past it is still read
    { const p = primitiveBrand(t); if (p) return narrowed(spec(p, depth)); } // a branded primitive (`number & { [brand]: true }`) is drawn as its primitive: no value of it is an object
    if (f & TF.TypeParameter) { // stage 5 rank 17: a type parameter is drawn as its declared constraint (every value of T has the constraint's members); unconstrained (or constrained to unknown, any, {} or object, which name no member) it stays opaque, so equal draws may coincide as before
      const c = checker.getBaseConstraintOfType(t);
      const bare = !c || (c.flags & (TF.Any | TF.Unknown)) || ((c.flags & TF.Object) && !checker.getPropertiesOfType(c).length && !checker.getIndexInfoOfType(c, ts.IndexKind.String) && !checker.isArrayType(c) && !checker.isTupleType(c)) || (c.flags & TF.NonPrimitive);
      if (!bare) return spec(c, depth + 1);
    } // a bare one falls through to the shape it always had (a named opaque, whose draws may coincide)
    if (f & TF.StringLiteral) return { kind: 'literal', values: [t.value] };
    if (f & TF.NumberLiteral) return { kind: 'literal', values: [t.value] };
    if (f & TF.BooleanLiteral) return { kind: 'literal', values: [t.intrinsicName === 'true'] };
    if (f & TF.StringLike) return f & (TF.TemplateLiteral | TF.StringMapping) ? narrowed({ kind: 'string' }) : { kind: 'string' }; // a template literal type or Uppercase<string> holds some strings only
    if (f & TF.NumberLike) return { kind: 'number' };
    if (f & TF.BigIntLike) return { kind: 'bigint' };
    if (f & TF.ESSymbolLike) return symbolSpec(t);
    if (f & TF.BooleanLike) return { kind: 'boolean' };
    if (f & TF.Null) return { kind: 'null' };
    if (f & (TF.Undefined | TF.Void)) return { kind: 'undefined' };
    if (f & TF.EnumLike) { const lits = (t.types ?? [t]).filter((x) => x.flags & (TF.StringLiteral | TF.NumberLiteral)).map((x) => x.value); return lits.length ? { kind: 'literal', values: lits } : { kind: 'number' }; }
    if (f & TF.Union) {
      const parts = t.types;
      const lits = parts.filter((x) => x.flags & (TF.StringLiteral | TF.NumberLiteral | TF.BooleanLiteral));
      if (lits.length === parts.length) return { kind: 'literal', values: lits.map((x) => (x.flags & TF.BooleanLiteral ? x.intrinsicName === 'true' : x.value)) };
      return { kind: 'union', options: parts.map((x) => spec(x, depth + 1)) };
    }
    if (f & (TF.Intersection | TF.Object)) {
      // a callable (also an intersection of callables, as decorators are typed) answers its return type; a class answers an instance
      const csigs = checker.getSignaturesOfType(t, ts.SignatureKind.Call);
      if (csigs.length) return { kind: 'function', arity: csigs[0].getParameters().length, returns: spec(csigs[0].getReturnType(), depth + 1) };
      const nsigs = checker.getSignaturesOfType(t, ts.SignatureKind.Construct);
      if (nsigs.length) return { kind: 'class', instance: spec(nsigs[0].getReturnType(), depth + 1) };
    }
    if (f & TF.Intersection) return recordSpec(t, depth);
    if (f & TF.Object) {
      if (checker.isTupleType(t)) return { kind: 'tuple', items: checker.getTypeArguments(t).map((a) => spec(a, depth + 1)) };
      if (checker.isArrayType(t)) return { kind: 'array', of: spec(checker.getTypeArguments(t)[0], depth + 1) };
      const name = t.symbol?.name;
      if (name === 'Set' || name === 'ReadonlySet') return { kind: 'set', of: spec(checker.getTypeArguments(t)[0], depth + 1) };
      if (name === 'Map' || name === 'ReadonlyMap') { const [k, v] = checker.getTypeArguments(t); return { kind: 'map', key: spec(k, depth + 1), value: spec(v, depth + 1) }; }
      if (['AsyncIterable', 'AsyncIterableIterator', 'AsyncGenerator'].includes(name)) return { kind: 'async-iterable', of: spec(checker.getTypeArguments(t)[0], depth + 1) };
      if (name === 'Date') return { kind: 'date' };
      // (lane hs-cov-newcode, design/hs-cov-newcode.md) the platform's RegExp is a pattern, drawn as one (gen.mjs): read as
      // a record its `exec`/`test` are handles, so no match is ever found or missed. LEAN_BREAK=hs-cov-newcode-regexp: a record
      if (name === 'RegExp' && !broken('hs-cov-newcode-regexp') && (t.symbol?.declarations ?? []).length && t.symbol.declarations.every((d) => d.getSourceFile().isDeclarationFile)) return { kind: 'regexp' };
      if (name === 'Promise') return { kind: 'promise', of: spec(checker.getTypeArguments(t)[0], depth + 1) };
      const sigs = checker.getSignaturesOfType(t, ts.SignatureKind.Call);
      if (sigs.length) return { kind: 'function', arity: sigs[0].getParameters().length, returns: spec(sigs[0].getReturnType(), depth + 1) }; // what a call of it answers
      return recordSpec(t, depth);
    }
    if (f & TF.TypeParameter) return { kind: 'tparam' }; // a value of an unknown type: drawn from a small shared pool so that equal values occur
    return { kind: 'opaque' };
  }
  // (lane w9av, design/w9av-admitted-inputs.md) a type past the depth or budget bound: the bound stops the walk into a
  // structure, and a leaf has none, so a primitive, a literal, an enum or a union of literals is read as it is everywhere
  // else (LEAN_BREAK=w9av-cut-leaves: opaque, as before). Any other type is an opaque lean stopped reading; an object
  // type (not a list), or a union of such and the absent values, is marked `cut` (not enumerable, the serialised spec is
  // unchanged): its value is an object lean reads no member of, which lean's handle stands for (declared.mjs member)
  function cutSpec(t) {
    const f = t.flags;
    if (!broken('w9av-cut-leaves')) {
      if (f & (TF.StringLiteral | TF.NumberLiteral)) return { kind: 'literal', values: [t.value] };
      if (f & TF.BooleanLiteral) return { kind: 'literal', values: [t.intrinsicName === 'true'] };
      if (f & TF.StringLike) return f & (TF.TemplateLiteral | TF.StringMapping) ? narrowed({ kind: 'string' }) : { kind: 'string' };
      if (f & TF.NumberLike) return { kind: 'number' };
      if (f & TF.BigIntLike) return { kind: 'bigint' };
      if (f & TF.BooleanLike) return { kind: 'boolean' };
      if (f & TF.EnumLike) { const lits = (t.types ?? [t]).filter((x) => x.flags & (TF.StringLiteral | TF.NumberLiteral)).map((x) => x.value); return lits.length ? { kind: 'literal', values: lits } : { kind: 'number' }; }
      if ((f & TF.Union) && t.types.every((x) => x.flags & (TF.StringLiteral | TF.NumberLiteral | TF.BooleanLiteral))) return { kind: 'literal', values: t.types.map((x) => (x.flags & TF.BooleanLiteral ? x.intrinsicName === 'true' : x.value)) };
    }
    const objectLike = (x) => !!(x.flags & (TF.Object | TF.Intersection)) && !checker.isArrayType(x) && !checker.isTupleType(x);
    const parts = f & TF.Union ? t.types.filter((x) => !(x.flags & (TF.Null | TF.Undefined | TF.Void))) : [t];
    const o = { kind: 'opaque' };
    if (!(parts.length && parts.every(objectLike))) return o;
    Object.defineProperty(o, 'cut', { value: true });
    // (lane w9ed) a cut type with a call or construct signature is a function: its stand-in stays callable (standInShape)
    if (parts.some((x) => checker.getSignaturesOfType(x, ts.SignatureKind.Call).length || checker.getSignaturesOfType(x, ts.SignatureKind.Construct).length)) Object.defineProperty(o, 'callable', { value: true });
    return o;
  }
  // (lane w9ed, design/w9ed-stand-in-shape.md) what the unit's own code does with a value whose type the program cannot
  // resolve, the one reading lean has of it: `uses` (not enumerable, the serialised spec is unchanged) is 'call' when the
  // unit calls or constructs it (usage.mjs `called`, through aliases and same-file callees, or the parameter named as a
  // callee or constructed), 'value' when it reads it as a primitive or a list (a string or number method, arithmetic,
  // a typeof, a compared constant, an element), else 'members': an object of which it reads members at most, or which it
  // hands on whole. A position reached by two parameters keeps the strongest (call, then value). declared.mjs
  // standInShape reads it
  function standInUses(ps) {
    let found = [];
    // [spec, its usage node, whether it is the parameter itself (through a union), not a member or an element of it]
    const walk = (s, node, top, d) => { if (!s || typeof s !== 'object' || d > 8) return; if (s.kind === 'opaque' && s.unresolved) found.push([s, node, top]); else if (s.kind === 'record') for (const [k, f] of Object.entries(s.fields)) walk(f.spec, node?.fields?.[k] ?? null, false, d + 1); else if (s.kind === 'union') for (const o of s.options) walk(o, node, top, d + 1); else if (s.kind === 'array') walk(s.of, node?.elem ?? null, false, d + 1); };
    for (const p of ps) walk(p.spec, null, true, 0);
    if (!found.length) return;
    found = [];
    let use = null; try { use = usage(sf, unitName, checker); } catch { use = null; }
    const direct = new Set(); // a parameter the unit's own code calls or constructs by its name
    const w = (n) => { if ((ts.isCallExpression(n) || ts.isNewExpression(n)) && ts.isIdentifier(n.expression)) direct.add(n.expression.text); else if (ts.isTaggedTemplateExpression(n) && ts.isIdentifier(n.tag)) direct.add(n.tag.text); ts.forEachChild(n, w); };
    if (u.node) w(u.node);
    ps.forEach((p, k) => { const at = found.length; walk(p.spec, use?.params[k]?.node ?? null, true, 0); if (direct.has(p.name)) for (const x of found.slice(at)) if (x[2]) x[3] = true; });
    const RANK = { members: 0, value: 1, call: 2 };
    for (const [s, n, , called] of found) {
      const v = called || n?.called != null ? 'call' : n && (n.string || n.numeric || n.array || n.elem || n.len || n.typeofs.length || n.includes.length || n.converted || n.converts?.length || n.matches?.length || n.compares.some((c) => c !== null && !(typeof c === 'object' && c?.undefined))) ? 'value' : 'members';
      if (!Object.hasOwn(s, 'uses') || RANK[v] > RANK[s.uses]) Object.defineProperty(s, 'uses', { value: v, writable: true, configurable: true });
    }
  }
  // a symbol: `symbol` holds every symbol value, so one is drawn (gen.mjs); a `unique symbol` holds one value only, the
  // constant it was declared by, drawn as the unit's module exports it (`unique` its export name); one the module does
  // not export stays opaque, as before: no other symbol is a value of its type
  function symbolSpec(t) {
    if (!(t.flags & TF.UniqueESSymbol)) return { kind: 'symbol' };
    const own = checker.getSymbolAtLocation(sf), decl = t.symbol;
    const name = own && decl ? checker.getExportsOfModule(own).find((e) => (e.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(e) : e) === decl)?.name : null;
    return name ? { kind: 'symbol', unique: name } : { kind: 'opaque' };
  }
  // the package that declares a type: the name of the ambient module around its declaration (`declare module 'x'`),
  // else the package folder of its file under node_modules (`@types/` dropped: the types of package x are x's); null
  // for a type of the project's own files
  function declaringModule(t) {
    const d = (t.aliasSymbol ?? t.symbol)?.declarations?.[0]; if (!d) return null;
    for (let p = d.parent; p; p = p.parent) if (ts.isModuleDeclaration(p) && ts.isStringLiteral(p.name)) return p.name.text;
    const m = d.getSourceFile().fileName.match(/\/node_modules\/((?:@[^/]+\/)?[^/]+)\/(?!.*\/node_modules\/)/);
    return m ? m[1].replace(/^@types\//, '') : null;
  }
  // (lane w9ed) whether a type extends (`extends`, `implements`, an intersection's part) a type the program cannot resolve
  function openBase(t, d = 0) {
    if (d > 6) return true;
    if (t.flags & TF.Intersection) return t.types.some((x) => (x.flags & TF.Any) || openBase(x, d + 1));
    for (const decl of (t.aliasSymbol ?? t.symbol)?.declarations ?? []) for (const h of decl.heritageClauses ?? []) for (const e of h.types) {
      let b; try { b = checker.getTypeAtLocation(e); } catch { return true; }
      if (!b || (b.flags & TF.Any) || openBase(b, d + 1)) return true;
    }
    return false;
  }
  function callableType(t) {
    if (checker.getSignaturesOfType(t, ts.SignatureKind.Call).length || checker.getSignaturesOfType(t, ts.SignatureKind.Construct).length) return true;
    const sym = t.aliasSymbol ?? t.symbol;
    return !!sym && ['Function', 'CallableFunction', 'NewableFunction'].includes(sym.name) && !!sym.declarations?.length && sym.declarations.every((d) => d.getSourceFile().isDeclarationFile && /[\\/]lib\.[^\\/]*\.d\.ts$/.test(d.getSourceFile().fileName));
  }
  function recordSpec(t, depth) {
    const key = checker.typeToString(t);
    if (seen.has(key)) return { kind: 'ref', key }; // a recursive shape: the generator unfolds it to a bounded depth
    const props = checker.getPropertiesOfType(t);
    const hasMethods = props.some((p) => checker.getSignaturesOfType(checker.getTypeOfSymbolAtLocation(p, u.node), ts.SignatureKind.Call).length);
    const ix = checker.getIndexInfoOfType(t, ts.IndexKind.String);
    if (!props.length && ix) {
      const dict = { kind: 'dict', value: spec(ix.type, depth + 1) };
      if (opts.indexMembers) {
        indexReads ??= indexSites(u.body, checker);
        const sites = indexReads.get(t);
        if (sites) opts.indexMembers.push([dict, sites]);
      }
      return dict;
    }
    if (!props.length) { const o = { kind: 'opaque', name: key.slice(0, 40) }; seen.set(key, o); return o; }
    if (hasMethods) {
      // a service: a handle whose members are typed, so a call of one of its methods answers a value of the declared
      // return type (an empty list, a record, null) and not a bare handle; the handle itself stays a fake
      const o = { kind: 'service', name: key.slice(0, 40), members: {} };
      // (lane w9ed) every member the type declares (`members` holds the ones the file names), and whether lean reads the
      // type whole: `open` when a base it extends is one the program cannot resolve or an index signature admits any key,
      // so a member the type does not show may still be one of its values'. Not enumerable: the serialised spec is unchanged
      Object.defineProperty(o, 'declares', { value: props.map((x) => x.name) });
      // (lane w9ep, design/w9ep-fake-fidelity.md) a type whose values are functions: one with a call or construct
      // signature, or the language's own function types (lib's `Function`, `CallableFunction`, `NewableFunction`, which
      // declare members and no signature, yet every value of them is callable): its stand-in stays callable (declared.mjs
      // standInShape), so a decorator, a factory's product or a callback typed so is called, never refused as `x is not a
      // function` by lean's own handle. Not enumerable: the serialised spec is unchanged
      if (callableType(t)) Object.defineProperty(o, 'callable', { value: true });
      // (int9, w9ef-open-object) a type whose every member is the platform library's (`Object`, `{}`, `object`, a JSDoc `@type {Object}`:
      // Object.prototype's members and nothing of its own) names no key of its values: it is open, never read whole
      const own = (x) => !(x.declarations?.length && x.declarations.every((d) => d.getSourceFile().isDeclarationFile && /[\\/]lib\.[^\\/]*\.d\.ts$/.test(d.getSourceFile().fileName)));
      if (ix || checker.getIndexInfoOfType(t, ts.IndexKind.Number) || openBase(t) || (!broken('w9ef-open-object') && !props.some(own))) Object.defineProperty(o, 'open', { value: true });
      { const lib = declaringModule(t); if (lib) { o.module = lib; o.symbolName = (t.aliasSymbol ?? t.symbol).name; } } // a library's own type: a model of it may answer (exec/fakes/lib, design/w2d-library-rows.md)
      seen.set(key, o); defs[key] = o;
      // a thenable (a query builder that is awaited): what `await` yields is the argument of its `then` callback
      const thenP = props.find((x) => x.name === 'then');
      if (thenP) { try { const ts0 = checker.getSignaturesOfType(checker.getTypeOfSymbolAtLocation(thenP, u.node), ts.SignatureKind.Call)[0]; const onf = ts0 && ts0.getParameters()[0]; const onfT = onf && checker.getTypeOfSymbolAtLocation(onf, u.node); const cbT = onfT && (onfT.flags & TF.Union ? onfT.types : [onfT]).find((x) => checker.getSignaturesOfType(x, ts.SignatureKind.Call).length); const cb = cbT && checker.getSignaturesOfType(cbT, ts.SignatureKind.Call)[0]; const v = cb && cb.getParameters()[0]; if (v) o.awaits = spec(checker.getTypeOfSymbolAtLocation(v, u.node), depth + 1); } catch {} }
      for (const p of props.filter((x) => named.has(x.name)).slice(0, 80)) {
        const pt = checker.getTypeOfSymbolAtLocation(p, u.node);
        const sigs = checker.getSignaturesOfType(pt, ts.SignatureKind.Call);
        o.members[p.name] = sigs.length ? { kind: 'method', returns: spec(sigs[0].getReturnType(), depth + 1) } : { kind: 'field', spec: spec(pt, depth + 1), optional: !!(p.flags & ts.SymbolFlags.Optional) };
      }
      return o;
    }
    const out = { kind: 'record', fields: {} };
    seen.set(key, out); defs[key] = out;
    for (const p of props) out.fields[p.name] = { spec: spec(checker.getTypeOfSymbolAtLocation(p, u.node), depth + 1), optional: !!(p.flags & ts.SymbolFlags.Optional) };
    if (byType) for (const p of props) { const list = byType(p.valueDeclaration?.type, null); if (list) out.fields[p.name].known = list; } // a field whose declared type is named in the values file
    // a record with an index signature beside its fields holds entries the fields do not name: up to two optional
    // entries of the signature's type, keyed by names the unit reads as members or writes as strings and the type does
    // not declare (a generic key when it names none), never '__proto__' nor another Object.prototype name
    if (ix) {
      const keys = openKeys().filter((k) => !props.some((p) => p.name === k)).slice(0, 2);
      for (const k of keys.length ? keys : ['k0']) out.fields[k] = { spec: spec(ix.type, depth + 1), optional: true };
    }
    // a plain record may carry a key its type does not name (structural typing: a caller passes a wider object), which a
    // spread, Object.assign, `in` and a key enumeration see (design/open-datatype.md): zero or one such entry, a string
    // keyed by a name the unit mentions and the type does not declare (a generic key when it names none), never an
    // Object.prototype name; a literal type of the unit itself is no outside value and draws none
    else if (!props.some((p) => p.valueDeclaration && ts.isObjectLiteralExpression(p.valueDeclaration.parent))) {
      const k = openKeys().find((x) => !props.some((p) => p.name === x)) ?? 'k0';
      out.fields[k] = { spec: { kind: 'string' }, optional: true, extra: true };
    }
    return out;
  }
  // a rest parameter always receives the list of the remaining arguments (ECMA-262 10.2.11 step 26: CreateArrayFromList),
  // whatever type it declares: a declared type that is not a list (any, unknown) is the type of each element, so the
  // plan draws a list and argsFor spreads it; a listed value that is not a list then fails `fits` like any ill-typed one
  const listShaped = (s, d = 0) => !!s && d < 8 && (s.kind === 'array' || s.kind === 'tuple' || (s.kind === 'ref' && listShaped(defs[s.key], d + 1)) || (s.kind === 'union' && s.options.every((o) => listShaped(o, d + 1))));
  const restSpec = (s) => (listShaped(s) ? s : { kind: 'array', of: s });
  // A candidate-only parameter declared as the nonprimitive type accepts a plain
  // object. Required members, type parameters and unresolved types retain their own checks.
  const parameterSpec = (parameter) => {
    const type = checker.getTypeAtLocation(parameter.name);
    if (type.flags === TF.NonPrimitive && opts.packageValues === 'stand-in' && !broken('declared-object'))
      return { kind: 'record', fields: {} };
    return spec(type);
  };
  const params = u.params.map((p) => { const s = parameterSpec(p); return { name: ts.isIdentifier(p.name) ? p.name.text : p.name.getText(sf), optional: !!p.questionToken || !!p.initializer, ...(p.dotDotDotToken ? { rest: true } : {}), spec: p.dotDotDotToken ? restSpec(s) : s }; });
  // the declaration as written, before lane B widens the draw (an Error option, a key list, the reads' shapes): what a
  // unit no parent holds is checked against (exec/declared.mjs, design/w1h-new-units.md). `all`: the declared type is
  // any or unknown, every value is one of it (the checker's error type of an unresolved name is not: it names nothing)
  const declaredParams = params.map((p, i) => { const t = checker.getTypeAtLocation(u.params[i].name); const all = !!(t.flags & TF.Unknown) || (!!(t.flags & TF.Any) && t.intrinsicName !== 'error'); return { name: p.name, optional: p.optional, ...(p.rest ? { rest: true } : {}), spec: all && !p.rest ? Object.defineProperty({ ...p.spec }, 'all', { value: true }) : p.spec }; }); // `all` on a copy: lane B's spec is unchanged
  standInUses(params);
  // (lane w9cl, design/w9cl-untyped-js-parameter.md) a parameter of a JavaScript unit that declares no type: the type its
  // uses, its same-file callers or a sibling's JSDoc propose (exec/proposed.mjs) is the declaration the unit is checked
  // against, in place of `any` (every value admitted), and lane B draws from it beside the handle it drew before. A unit lane
  // B reads against its parent keeps its usage-shaped draw (below), the for-in dictionary a proposal holds added beside it.
  // A parameter nothing grounds has no proposal and stays `any`. LEAN_BREAK=w9cl-proposed-type: no proposal
  const proposed = [];
  // a caller's type written by inference in a JavaScript file holds `any` where the file declares nothing: a leaf of
  // every value there, as the parameter itself was (an unresolved name and a cut type keep their own reading)
  const anyLeaves = (x, d = 0) => { if (!x || typeof x !== 'object' || d > 12) return x; if (x.kind === 'opaque' && !x.unresolved && !x.cut && !x.name) x.all = true; for (const v of Object.values(x)) if (v && typeof v === 'object') anyLeaves(v, d + 1); return x; };
  // (lane hs-newcode-tests, design/hs-newcode-tests.md) a parameter of a JavaScript unit that declares no type but binds a
  // pattern (`{ port, out, raw = false }`): the checker reads the pattern's names as a record of `any` members (a default's
  // own type aside). The file declares nothing at those members, so each admits every value, as an undeclared parameter
  // bound to a name does (declaredParams' `all` above). LEAN_BREAK=hs-newcode-tests-pattern-any: those members stay opaque,
  // every draw 'unknown', and no input of the unit is admitted
  if (!broken('hs-newcode-tests-pattern-any')) for (const i of untypedParams(sf, u)) { if (i < declaredParams.length && !declaredParams[i].rest && !ts.isIdentifier(u.params[i].name)) declaredParams[i] = { ...declaredParams[i], spec: anyLeaves(structuredClone(declaredParams[i].spec)) }; }
  // (lane w9cl2, design/w9cl2-proposal-constraints.md) a proposal never changes what the program declares or accepts: a
  // parameter whose position holds a contract (an overridden or implemented member, a typed slot, a declaration file)
  // takes the contract's type, or keeps its previous reading when the contract declares none (exec/proposed.mjs
  // contractOf); a proposal whose written type adds a diagnostic to the file is withdrawn (withdrawnBy). A withdrawn
  // proposal is recorded with its rule, and the parameter keeps its previous reading
  { let props = []; try { props = proposeParams({ sf, checker, u, unitName, typeSpec: (t) => anyLeaves(spec(t, 1)) }); } catch { props = []; }
    for (const pr of props) {
      if (!pr.spec || pr.index >= params.length || params[pr.index].rest) continue;
      let c = null; try { c = contractOf(checker, sf, u, pr.index); } catch { c = null; }
      if (!c) continue;
      if (c.untyped) { pr.withdrawn = { rule: 'contract', from: c.from, at: c.at, reason: 'the contract declares no type for the parameter: it accepts every value, and the proposal is narrower' }; continue; }
      let cs = null; try { const ss = c.types.map((t) => anyLeaves(spec(t, 1))); cs = ss.length === 1 ? ss[0] : { kind: 'union', options: ss }; } catch { cs = null; }
      if (!cs) { pr.withdrawn = { rule: 'contract', from: c.from, at: c.at, reason: 'the contract\'s type could not be read' }; continue; }
      pr.contract = { from: c.from, at: c.at, was: pr.text }; pr.spec = cs; pr.text = c.text; pr.from = c.from; pr.written = null; // the program's own type: nothing to check
    }
    { let w = new Map(); try { w = withdrawnBy({ program, sf, checker, u, proposals: props.filter((pr) => pr.spec && !pr.withdrawn && pr.written && pr.index < params.length && !params[pr.index].rest) }); } catch { w = new Map(); }
      for (const [i, d] of w) { const pr = props.find((x) => x.index === i); if (pr) pr.withdrawn = { rule: 'diagnostic', code: d.code, message: d.message }; } }
    for (const pr of props) {
      if (pr.withdrawn) { proposed.push({ param: pr.index, name: pr.name, type: null, proposedType: pr.text, from: pr.from, uses: pr.uses, withdrawn: pr.withdrawn }); continue; }
      if (!pr.spec || pr.index >= params.length || params[pr.index].rest) { proposed.push({ param: pr.index, name: pr.name, type: null, uses: pr.uses }); continue; }
      proposed.push({ param: pr.index, name: pr.name, type: pr.text, from: pr.from, uses: pr.uses, ...(pr.contract ? { contract: pr.contract } : {}) });
      declaredParams[pr.index] = { ...declaredParams[pr.index], spec: structuredClone(pr.spec) };
      if (!opts.usage && !opts.usageFrom) params[pr.index].spec = { kind: 'union', options: [...(pr.spec.kind === 'union' ? structuredClone(pr.spec.options) : [structuredClone(pr.spec)]), params[pr.index].spec] }; // the handle lane B drew before stays one of the draws
      else { const d = dictOf(pr.spec); if (d) params[pr.index].lateDict = structuredClone(d); }
    } }
  // the known values of each parameter: the values file's entry for this unit and parameter, else for its declared type's name
  const vfn = opts.values ? unitValues(opts.values.data, file, unitName) : null;
  if (vfn || byType) params.forEach((p, i) => { const list = vfn && Object.hasOwn(vfn.params, p.name) && Array.isArray(vfn.params[p.name]) ? { from: `functions.${vfn.key}.${p.name}`, values: vfn.params[p.name] } : byType ? byType(u.params[i].type, checker.getTypeAtLocation(u.params[i].name)) : null; if (list) p.known = list; });
  // a parameter read as an error: the unit tests `x instanceof C` where C is Error or a class that extends it, and x is the
  // parameter, or a local whose value comes from it or from a `.cause` of such a value (a walk down an error's cause
  // chain, ECMA-262 20.5.6.3 InstallErrorCause). A declared type of unknown, any or Error gives no Error instance to that
  // test (an unknown draws a fake, an Error type a plain record), so such a parameter also draws an Error whose `cause`
  // is another Error, to a drawn depth (gen.mjs 'error'); the declared draw stays one option of the union
  {
    const isErr = (x, d = 0) => { if (!x || d > 8) return false; if (x.symbol?.name === 'Error') return true; const tg = x.target ?? x; if (!(tg.objectFlags & (ts.ObjectFlags.Class | ts.ObjectFlags.Interface))) return false; return checker.getBaseTypes(tg).some((b) => isErr(b, d + 1)); }; // Error, or a class or interface that extends it
    const errorClass = (c) => { if (ts.isIdentifier(c) && c.text === 'Error') return true; let t = null; try { t = checker.getTypeAtLocation(c); } catch { return false; } const sig = t && checker.getSignaturesOfType(t, ts.SignatureKind.Construct)[0]; return !!sig && isErr(sig.getReturnType()); };
    const source = (e, d = 0) => { // the parameter a value comes from, through a local's initializer, its assignments, `.cause` and parentheses
      while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e) || (ts.isPropertyAccessExpression(e) && e.name.text === 'cause'))) e = e.expression;
      if (!e || !ts.isIdentifier(e) || d > 6) return -1;
      const decl = checker.getSymbolAtLocation(e)?.valueDeclaration;
      if (decl && ts.isParameter(decl)) return u.params.indexOf(decl);
      if (decl && ts.isVariableDeclaration(decl) && decl.initializer) return source(decl.initializer, d + 1);
      return -1;
    };
    const errorParams = new Set();
    const walkErr = (n) => { if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.InstanceOfKeyword && errorClass(n.right)) { const i = source(n.left); if (i >= 0) errorParams.add(i); } ts.forEachChild(n, walkErr); };
    if (u.body) walkErr(u.body);
    for (const i of errorParams) { const p = params[i]; if (p && (p.spec.kind === 'opaque' || p.spec.kind === 'record' || p.spec.kind === 'ref')) p.spec = { kind: 'union', options: [{ kind: 'error', chain: 6 }, p.spec] }; }
  }
  // a string parameter used as the key of a record with fields and a string index (`h[k]`, `k in h`): drawn half the
  // time among the keys that record draws (its index entries, its declared fields), so a read of an entry the record
  // holds is met, not left to a free string (design/open-datatype.md)
  if (u.body) {
    const pIndex = (e) => { while (ts.isParenthesizedExpression(e)) e = e.expression; if (!ts.isIdentifier(e)) return -1; const d = checker.getSymbolAtLocation(e)?.valueDeclaration; return d && ts.isParameter(d) ? u.params.indexOf(d) : -1; };
    const keyed = new Map();
    const walkKey = (n) => {
      const pair = ts.isElementAccessExpression(n) ? [n.argumentExpression, n.expression] : ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.InKeyword ? [n.left, n.right] : null;
      if (pair) { const i = pIndex(pair[0]); const rt0 = checker.getTypeAtLocation(pair[1]); const props = rt0 && rt0.flags & TF.Object ? checker.getPropertiesOfType(rt0) : []; if (i >= 0 && params[i]?.spec.kind === 'string' && props.length && checker.getIndexInfoOfType(rt0, ts.IndexKind.String)) { const extra = openKeys().filter((k) => !props.some((p) => p.name === k)).slice(0, 2); keyed.set(i, [...(extra.length ? extra : ['k0']), ...props.map((p) => p.name)]); } }
      ts.forEachChild(n, walkKey);
    };
    walkKey(u.body);
    for (const [i, keys] of keyed) params[i].spec = { kind: 'union', options: [{ kind: 'literal', values: keys }, params[i].spec] };
    // a string parameter the unit uses as a key into an object the caller passes (`p[k]`, `k in p`, Object.hasOwn(p, k),
    // p.hasOwnProperty(k), p a parameter or a member of one): the proto-name-key family draws it as an Object.prototype
    // name (repr.mjs). A key into the module's own table is the unit's domain guard (design/unreached-body.md), where a
    // prototype name stands for no value the table holds, so it keeps its declared draw
    const rootParam = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e))) e = e.expression; return e ? pIndex(e) : -1; };
    const inputKeys = new Set();
    const walkInputKey = (n) => {
      let pair = ts.isElementAccessExpression(n) ? [n.argumentExpression, n.expression] : ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.InKeyword ? [n.left, n.right] : null;
      if (!pair && ts.isCallExpression(n)) { const c = n.expression; if (ts.isPropertyAccessExpression(c) && c.name.text === 'hasOwn' && ts.isIdentifier(c.expression) && c.expression.text === 'Object' && n.arguments.length === 2) pair = [n.arguments[1], n.arguments[0]]; else if (ts.isPropertyAccessExpression(c) && c.name.text === 'hasOwnProperty' && n.arguments.length === 1) pair = [n.arguments[0], c.expression]; }
      if (pair) { const i = pIndex(pair[0]); if (i >= 0 && rootParam(pair[1]) >= 0) inputKeys.add(i); }
      ts.forEachChild(n, walkInputKey);
    };
    walkInputKey(u.body);
    for (const i of inputKeys) if (params[i] && (params[i].spec.kind === 'string' || (params[i].spec.kind === 'union' && params[i].spec.options.some((o) => o && o.kind === 'string')))) params[i].inputKey = true; // a key of a literal type is none of its members' prototype names
  }
  let rt = u.implicit ? checker.getDeclaredTypeOfSymbol(checker.getSymbolAtLocation(u.cls.name)) : checker.getSignatureFromDeclaration(u.fn).getReturnType(); // (lane q-outside) an implicit constructor returns its class's instance
  if (rt.symbol?.name === 'Promise') rt = checker.getTypeArguments(rt)[0];
  const literals = []; const strings = []; const regexes = [];
  // every regular expression of the file (a unit often parses its input with a module-level pattern)
  const walkRe = (n) => { if (ts.isRegularExpressionLiteral(n)) { const m = n.text.match(/^\/(.*)\/[a-z]*$/s); if (m && !regexes.includes(m[1])) regexes.push(m[1]); } ts.forEachChild(n, walkRe); };
  walkRe(sf);
  // (design/import-binding.md) the values of the names the unit reads that its file imports: a pattern joins the unit's
  // patterns, a string and a number its literals, as a constant of its own file would. LEAN_BREAK=import-binding: none
  const patternsNotRead = []; // (design/import-binding.md) an imported pattern the sampler does not read: named, never guessed
  // (the lead's ruling of 24 Nov, design/import-binding.md "Only the names a condition reads") the names are those a condition of
  // the unit reads (an if, a loop's test, a conditional, a switch and its cases): the note's own gap is a guard. Every name the
  // unit reads changed the drawn values of any unit with imported constants. LEAN_BREAK=import-binding-guards: every name, as the merge had it
  if (!broken('import-binding')) { try { const names = new Set(), every = broken('import-binding-guards'); const guardOf = (n) => { const p = n.parent; return !!p && ((ts.isIfStatement(p) && p.expression === n) || (ts.isConditionalExpression(p) && p.condition === n) || ((ts.isWhileStatement(p) || ts.isDoStatement(p)) && p.expression === n) || (ts.isForStatement(p) && p.condition === n) || (ts.isSwitchStatement(p) && p.expression === n) || (ts.isCaseClause(p) && p.expression === n)); }; const walkN = (n, inside) => { const g = inside || guardOf(n); if (g && ts.isIdentifier(n) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) names.add(n.text); ts.forEachChild(n, (c) => walkN(c, g)); }; walkN(u.fn ?? u.node ?? sf, every); for (const name of names) for (const v of importedValues(sf, name)) { if (v.kind === 'regex') { let xs = null; try { xs = sampleRegex(v.value, makeRng(1), 1); } catch { xs = null; } if (!xs || !xs.length) { if (!patternsNotRead.some((p) => p.name === name)) patternsNotRead.push({ name, pattern: `/${v.value}/${v.flags}` }); } else if (!regexes.includes(v.value)) regexes.push(v.value); } else if (v.kind === 'string') { if (!strings.includes(v.value)) strings.push(v.value); } else if (v.kind === 'number' && !literals.includes(v.value)) literals.push(v.value); } } catch { /* a file the reading cannot parse gives none */ } }
  // and of every local file whose function the unit calls (a unit often hands a string to a parser in another file of its
  // package, which matches it against that file's pattern; design/callee-pattern.md): the unit's own file first, so a
  // file with patterns of its own keeps them in front, and a declaration file or a package gives none
  try {
    const calleeFiles = new Set([sf.fileName]);
    const walkCalls = (n) => {
      if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
        const callee = ts.isPropertyAccessExpression(n.expression) ? n.expression.name : n.expression;
        let sym = checker.getSymbolAtLocation(callee); if (sym && (sym.flags & ts.SymbolFlags.Alias)) sym = checker.getAliasedSymbol(sym);
        const f = (sym?.valueDeclaration ?? sym?.declarations?.[0])?.getSourceFile();
        if (f && !f.isDeclarationFile && !calleeFiles.has(f.fileName) && !/[\\/]node_modules[\\/]/.test(f.fileName)) { calleeFiles.add(f.fileName); walkRe(f); }
      }
      ts.forEachChild(n, walkCalls);
    };
    walkCalls(u.body);
  } catch { /* a callee the checker cannot resolve gives no pattern */ }
  // the unit's own literals join the input pools, so a comparison against a constant can go both ways
  // a name bound to a numeric constant outside the unit (a module const, a static readonly field) is a literal of the unit too
  // the literal a name or a `CONST.field` is bound to, when its declaration carries one (a module const, a static field, a
  // property of a const object literal); a number or a string
  const constOf = (n) => { try {
    const sym = checker.getSymbolAtLocation(ts.isPropertyAccessExpression(n) ? n.name : n); const d = sym?.valueDeclaration; if (!d) return null;
    const init = (ts.isVariableDeclaration(d) || ts.isPropertyDeclaration(d) || ts.isPropertyAssignment(d)) ? d.initializer : ts.isEnumMember(d) ? d.initializer : null;
    if (!init) return null;
    let e = init; let neg = false; if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken) { neg = true; e = e.operand; }
    if (ts.isAsExpression(e)) e = e.expression;
    if (ts.isNumericLiteral(e)) return neg ? -Number(e.text) : Number(e.text);
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text;
  } catch {} return null; };
  let usesLength = false;
  const walk = (n) => {
    if (ts.isNumericLiteral(n)) { const v = Number(n.text); if (Number.isFinite(v) && !literals.includes(v)) literals.push(v, v + 1, v - 1); }
    if (ts.isPropertyAccessExpression(n) && n.name.text === 'length') usesLength = true;
    if (ts.isIdentifier(n) || ts.isPropertyAccessExpression(n)) { const v = constOf(n); if (typeof v === 'number' && Number.isFinite(v) && !literals.includes(v)) literals.push(v, v + 1, v - 1); else if (typeof v === 'string' && v.length <= 80 && !strings.includes(v)) strings.push(v); }
    if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && n.text.length <= 80 && !strings.includes(n.text)) strings.push(n.text);
    ts.forEachChild(n, walk);
  };
  walk(u.body);
  // (lane w9al) a unit that hands a value to the platform's URL parser (the global `fetch`, `new URL`, `new Request`, read
  // from the standard library's declarations) meets strings the parser admits, as a unit that matches a pattern meets
  // strings of that pattern: a drawn word is no URL, so the request is refused before it is made and nothing after it runs.
  // LEAN_BREAK=url-strings: no such string
  if (!broken('url-strings')) {
    let parses = false;
    const platform = (id) => { try { const ds = checker.getSymbolAtLocation(id)?.declarations ?? []; return ds.every((d) => d.getSourceFile().isDeclarationFile); } catch { return false; } }; // the standard library's (or no declaration: a script without lib)
    const walkUrl = (n) => { if (parses) return; if (((ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'fetch') || (ts.isNewExpression(n) && ts.isIdentifier(n.expression) && ['URL', 'Request'].includes(n.expression.text))) && platform(n.expression)) parses = true; else ts.forEachChild(n, walkUrl); };
    walkUrl(u.body);
    // (lane hs-cov-newcode, design/hs-cov-newcode.md) or in a function of a local file it calls (a class's own request
    // helper: `this.request(path)` -> `fetch(`${this.baseUrl}${path}`)`), followed as a date string is (sinkLeaves, to
    // PARSED_DEPTH calls, the arguments bound): the string the parser reads is built from the unit's input there just as
    // well. A constructor meets them when a member of its class does: what it is handed is the instance's state those
    // members read (`constructor(readonly baseUrl: string)`, `this.base = base`), and a test builds the receiver by it.
    // LEAN_BREAK=hs-cov-newcode-url-callees: the unit's own body alone, as before
    if (!parses && !broken('hs-cov-newcode-url-callees')) {
      const urlArgs = (n) => ((ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'fetch') || (ts.isNewExpression(n) && ts.isIdentifier(n.expression) && ['URL', 'Request'].includes(n.expression.text))) && platform(n.expression) && n.arguments?.[0] ? [n.arguments[0]] : [];
      const members = u.method === 'constructor' && u.cls ? u.cls.members.filter((m) => m !== u.node && m.body && (ts.isMethodDeclaration(m) || ts.isGetAccessorDeclaration(m) || ts.isSetAccessorDeclaration(m))) : [];
      parses = [u, ...members.map((m) => ({ body: m.body, params: m.parameters, fn: m }))].some((x) => !!sinkLeaves(x, checker, urlArgs));
    }
    if (parses) for (const v of URL_STRINGS) if (!strings.includes(v)) strings.push(v);
  }
  // (lane w9em, design/w9em-send-draws.md) a string the unit hands to the platform's date parser, in its body or in a
  // function of a local file it calls: the leaves it reads it from take the parser's strings (gen.mjs parsedAt)
  const parsed = broken('w9em-parsed-leaves') ? null : parsedLeaves(u, params, checker);
  if (parsed?.loose) for (const v of [...DATE_STRINGS].reverse()) if (!strings.includes(v)) strings.unshift(v); // a value it reads through no member or parameter: every string may be one
  const paths = broken('hs-path-literals') ? null : pathLeaves(u, params, checker);
  const texts = broken('text-leaves') ? null : textLeaves(u, params, checker); // (design/text-leaves.md) the leaves read as texts, with the unit's own texts (search.mjs worldMeetChanges) // (lane hs-path-literals) the path-like leaves (gen.mjs pathAt)
  // a unit that compares lengths meets strings at those lengths: the boundary of a cut-off is where a change shows
  if (usesLength) for (const v of [...literals]) if (Number.isInteger(v) && v >= 0 && v <= 2000) { const str = 'x'.repeat(v); if (!strings.includes(str)) strings.push(str); }
  // the receiver's fields and methods, and every fake module's imported members, typed the same way
  const receiver = u.cls ? spec(checker.getTypeAtLocation(u.cls.name)) : null;
  const imports = {};
  // (lane hs-typed-world, design/hs-typed-world.md) what a call of an imported binding answers: the return type of the
  // signature the checker resolved at the file's first call of it (the overload whose parameters admit the arguments,
  // its generics instantiated by them), else the declared first signature's (a binding the file never calls, or a call
  // the checker cannot resolve). LEAN_BREAK=hs-typed-world-resolved: the declared first signature's, as before.
  // One member called at several places answers each by its own place (`defineStore('ui', setup)` in one store's file and
  // `defineStore('root', setup2)` in another's make two different stores): every call is a `site` of the member,
  // `{ file, args: [[index, value]...], returns }`, its file the calling source file's path (null for the unit's own
  // file, which each side loads under its own name), `args` the arguments the checker types as a literal (a string,
  // number or boolean constant, an enum member). fake.mjs siteReturns answers a call by the sites of the file whose code
  // makes it, the first whose literal arguments the call's own equal, else that file's first; a call from no site's file
  // answers `returns`. At most SITES sites a member, one per file and literal arguments
  const callsIn = new Map(); // a source file -> (a binding's symbol -> its calls in the file, in source order)
  const callsOf = (file, id) => {
    if (!callsIn.has(file)) {
      const m = new Map();
      const w = (n) => { if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) { let s = null; try { s = checker.getSymbolAtLocation(n.expression); } catch { s = null; } if (s) { if (!m.has(s)) m.set(s, []); m.get(s).push(n); } } ts.forEachChild(n, w); };
      w(file); callsIn.set(file, m);
    }
    let s = null; try { s = checker.getSymbolAtLocation(id); } catch { s = null; }
    return s ? callsIn.get(file).get(s) ?? [] : [];
  };
  const resolvedReturn = (call) => { let r = null; try { r = checker.getResolvedSignature(call)?.getReturnType(); } catch { r = null; } return r && !(r.flags & TF.Any && r.intrinsicName === 'error') ? r : null; };
  const literalArgs = (call) => { const out = []; call.arguments.forEach((a, i) => { let t = null; try { t = checker.getTypeAtLocation(a); } catch { t = null; } if (!t) return; if (t.flags & (TF.StringLiteral | TF.NumberLiteral)) out.push([i, t.value]); else if (t.flags & TF.BooleanLiteral) out.push([i, t.intrinsicName === 'true']); }); return out; };
  const callMember = (file, id, sg, depth, member = null) => {
    if (broken('hs-typed-world-resolved')) return member ?? { kind: 'method', returns: spec(sg[0].getReturnType(), depth) };
    const calls = callsOf(file, id);
    const out = member ?? { kind: 'method', returns: spec((calls.length && resolvedReturn(calls[0])) || sg[0].getReturnType(), depth) };
    const at = file === sf ? null : file.fileName;
    for (const call of calls) {
      if ((out.sites?.length ?? 0) >= SITES) break;
      const args = literalArgs(call);
      const key = JSON.stringify(args); if (out.sites?.some((x) => x.file === at && JSON.stringify(x.args) === key)) continue;
      const r = resolvedReturn(call); if (!r) continue;
      (out.sites ??= []).push({ file: at, args, returns: spec(r, depth) });
    }
    return out;
  };
  // the members of a module one file's import declaration binds, typed at that file (its calls, its names)
  const importedMembers = (file, st, members, depth = 1) => {
    const add = (name, node) => { const had = Object.hasOwn(members, name) ? members[name] : null; if (had && (had.kind !== 'method' || had.hook)) return; const row = hookTable().hooks.find((h) => h.package === st.moduleSpecifier.text && h.hook === name); if (row) { if (!had) members[name] = { kind: 'method', returns: hookRecordSpec(row), hook: row.hook }; return; } try { const t = checker.getTypeAtLocation(node); const sg = checker.getSignaturesOfType(t, ts.SignatureKind.Call); if (sg.length) members[name] = callMember(file, node, sg, depth, had); else if (!had) members[name] = { kind: 'field', spec: spec(t, depth), optional: false }; } catch {} }; // a member typed already (a nearer file's, an earlier declaration's) keeps its answer and takes this file's sites
    if (st.importClause.name) add('default', st.importClause.name);
    const nb = st.importClause.namedBindings;
    if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) add((el.propertyName ?? el.name).text, el.name);
  };
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !st.importClause || !ts.isStringLiteral(st.moduleSpecifier)) continue;
    // (lane hs-typed-world) two declarations importing one module (`import { a } from 'm'` and later `import { b } from
    // 'm'`) bind members of the same module: both are typed (LEAN_BREAK=hs-typed-world-merge: the last declaration's only)
    const prior = broken('hs-typed-world-merge') ? null : imports[st.moduleSpecifier.text]?.members;
    const members = prior ?? {};
    importedMembers(sf, st, members);
    if (Object.keys(members).length) imports[st.moduleSpecifier.text] = { kind: 'service', name: st.moduleSpecifier.text, members };
  }
  // (the lead, design/reach-gates.md) a method of an imported binding whose declared answer is a bare type parameter
  // (`Container.get<T>(type: Constructable<T>): T`, `registry.resolve(Token)`, `injector.get(Cls)`): what a call answers
  // is fixed by its arguments at each place, so every call `X.m(...)` in the unit's file is a site of the member, with
  // the return type the checker resolved there. An argument that is a class or a function is part of the site's key as
  // `{ named }` (fake.mjs siteReturns: the argument handed is a function of that name), and such a site answers only a
  // call its key matches (`exact`): another class's answer is not this one's, and a call with no keyed argument is no
  // site. LEAN_BREAK=tparam-answers-sites: none (the member's declared answer, fake.mjs typed)
  if (!broken('tparam-answers-sites')) {
    const byLocal = new Map();
    for (const st of sf.statements) {
      if (!ts.isImportDeclaration(st) || !st.importClause || !ts.isStringLiteral(st.moduleSpecifier)) continue;
      const mem = imports[st.moduleSpecifier.text]?.members; if (!mem) continue;
      if (st.importClause.name) byLocal.set(st.importClause.name.text, mem.default);
      const nb = st.importClause.namedBindings;
      if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) byLocal.set(el.name.text, mem[(el.propertyName ?? el.name).text]);
    }
    const bare = (x) => !!x && (x.kind === 'tparam' || (x.kind === 'promise' && x.of?.kind === 'tparam'));
    const holderOf = (b) => { let h = b?.kind === 'field' ? b.spec : b; if (h?.kind === 'ref') h = defs[h.key]; return h?.kind === 'service' ? h : null; };
    const namedOf = (a) => { // the runtime name of a class or function an argument is, else null
      try {
        const t = checker.getTypeAtLocation(a);
        if (checker.getSignaturesOfType(t, ts.SignatureKind.Construct).length) { const n = t.symbol?.name; return n && !n.startsWith('__') ? n : null; }
        let sy = checker.getSymbolAtLocation(a); if (sy && (sy.flags & ts.SymbolFlags.Alias)) sy = checker.getAliasedSymbol(sy);
        return sy && (sy.flags & ts.SymbolFlags.Function) ? sy.name : null;
      } catch { return null; }
    };
    const keyedArgs = (call) => { const out = literalArgs(call); call.arguments.forEach((a, i) => { if (!ts.isIdentifier(a) || out.some(([j]) => j === i)) return; const n = namedOf(a); if (n) out.push([i, { named: n }]); }); return out.sort((x, y) => x[0] - y[0]); };
    // (the lead, design/tparam-answers-held.md) the holder of a call on a value the unit holds (a member of its receiver, a
    // parameter: `this.client.request<Resp>('update', q)`): the spec of the type of the expression the method is called on.
    // LEAN_BREAK=tparam-answers-held: an imported binding's calls only, as before
    const heldHolder = (X) => { let t = null; try { t = checker.getTypeAtLocation(X); } catch { t = null; } if (!t || (t.flags & (TF.Any | TF.Unknown))) return null;
      if (!broken('sites-own-budget')) { let key = null; try { key = checker.typeToString(t); } catch { key = null; } const known = key === null ? null : seen.get(key) ?? defs[key]; if (known) return holderOf(known); } // (the lead) the spec lean read for the type already: no node of the budget
      let s = null; try { s = spec(t, 1); } catch { s = null; } return holderOf(s); };
    // (the lead, design/tparam-answers-held.md "The declared answer") the answer the resolved signature's DECLARATION names:
    // one of its own type parameters, or a Promise of one. The member's spec may hold an opaque leaf there (the depth or
    // budget bound cut it where lean first met the type). LEAN_BREAK=sites-declared-answer: the spec alone, as before
    const declaredBare = (call) => {
      if (broken('sites-declared-answer')) return false;
      try {
        const d = checker.getResolvedSignature(call)?.declaration; if (!d || !d.typeParameters?.length) return false;
        const own = (x) => !!x && !!(x.flags & TF.TypeParameter) && (x.symbol?.declarations ?? []).some((y) => d.typeParameters.includes(y));
        const rt = checker.getReturnTypeOfSignature(checker.getSignatureFromDeclaration(d)); if (own(rt)) return true;
        const inner = rt?.symbol?.name === 'Promise' ? checker.getTypeArguments(rt) : [];
        return inner.length === 1 && own(inner[0]);
      } catch { return false; }
    };
    const w = (n) => {
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && (ts.isIdentifier(n.expression.expression) || !broken('tparam-answers-held'))) {
        const X = n.expression.expression;
        const m = (ts.isIdentifier(X) && byLocal.has(X.text) ? holderOf(byLocal.get(X.text)) : broken('tparam-answers-held') ? null : heldHolder(X))?.members?.[n.expression.name.text];
        const aidNote = AID_SITES && aidSiteNotes.length < 8 ? (() => { let sig = null, ht = null, key = null; try { sig = checker.getResolvedSignature(n); ht = checker.getTypeAtLocation(X); key = checker.typeToString(ht); } catch { /* the note says what it could read */ } if (!sig?.declaration?.typeParameters?.length) return null; const known = key === null ? null : seen.get(key) ?? defs[key]; const note = { line: sf.getLineAndCharacterOfPosition(n.getStart()).line + 1, member: n.expression.name.text, holder: String(key).slice(0, 60), holderFlags: ht?.flags ?? null, known: known?.kind ?? null, knownMembers: known?.members ? Object.keys(known.members).length : null, memberKind: m?.kind ?? null, returns: m?.returns?.kind ?? null, of: m?.returns?.of?.kind ?? null, sites: null }; aidSiteNotes.push(note); return note; })() : null; // the measuring aid
        if (m && m.kind === 'method' && (bare(m.returns) || (!ts.isIdentifier(X) || !byLocal.has(X.text)) && declaredBare(n)) && (m.sites?.length ?? 0) < SITES) {
          const args = keyedArgs(n), key = JSON.stringify(args), r = args.length ? resolvedReturn(n) : null;
          if (r && !(r.flags & TF.TypeParameter) && !m.sites?.some((x) => x.file === null && JSON.stringify(x.args) === key)) (m.sites ??= []).push({ file: null, args, returns: spec(r, 1), exact: true });
        }
        if (aidNote) { aidNote.sites = m?.sites?.length ?? 0; aidNote.last = m?.sites?.length ? m.sites[m.sites.length - 1].returns?.kind ?? null : null; }
      }
      ts.forEachChild(n, w);
    };
    if (AID_SITES) aidSiteNotes = [];
    { const saved = budget; if (!broken('sites-own-budget')) budget = Math.max(budget, SITES_BUDGET); w(sf); budget = Math.min(saved, budget); } // (the lead, design/tparam-answers-held.md) the sites' return types in a budget of their own: a unit whose own shapes spent the budget still reads them
  }
  const returns = spec(rt);
  // an answer the unit casts: where a callee's declared answer names no shape (any, unknown), the unit's own cast is the
  // best type lane B has for it, so the answer is drawn at the cast type (`(await q()) as Row[]`, `f(x) as T`, a tagged
  // template cast, through `as unknown as T`). The callee is a parameter, a member of a parameter or of the receiver, or
  // an imported function. A callee whose answers the unit casts to two different types keeps the shapeless answer.
  {
    const isShapeless = (x) => !!x && x.kind === 'opaque';
    const loose = (tn) => { try { return !!(checker.getTypeFromTypeNode(tn).flags & (TF.Any | TF.Unknown)); } catch { return false; } };
    const importsByLocal = new Map(); // a local import name -> its module and exported name
    for (const st of sf.statements) {
      if (!ts.isImportDeclaration(st) || !st.importClause || !ts.isStringLiteral(st.moduleSpecifier)) continue;
      if (st.importClause.name) importsByLocal.set(st.importClause.name.text, [st.moduleSpecifier.text, 'default']);
      const nb = st.importClause.namedBindings;
      if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) importsByLocal.set(el.name.text, [st.moduleSpecifier.text, (el.propertyName ?? el.name).text]);
    }
    const recv = receiver?.members ? receiver : receiver?.instance?.members ? receiver.instance : null;
    const paramOf = (id) => { try { const d = checker.getSymbolAtLocation(id)?.valueDeclaration; const i = d ? u.params.indexOf(d) : -1; return i >= 0 ? params[i] : null; } catch { return null; } };
    const callable = (x) => (x && (x.kind === 'function' || x.kind === 'method') ? x : null);
    const calleeSpec = (c) => {
      if (ts.isIdentifier(c)) { const p = paramOf(c); if (p) return callable(p.spec); const imp = importsByLocal.get(c.text); return imp ? callable(imports[imp[0]]?.members?.[imp[1]]) : null; }
      if (ts.isPropertyAccessExpression(c)) {
        const m = c.name.text;
        if (c.expression.kind === ts.SyntaxKind.ThisKeyword) return callable(recv?.members?.[m]);
        if (ts.isIdentifier(c.expression)) { const p = paramOf(c.expression); const sv = p?.spec?.kind === 'ref' ? defs[p.spec.key] : p?.spec; return callable(sv?.members?.[m]); }
      }
      return null;
    };
    const found = new Map(); // a callee spec -> [{ awaited, cast }]
    const visit = (n) => {
      if ((ts.isAsExpression(n) || ts.isTypeAssertionExpression(n)) && !loose(n.type)) {
        let e = n.expression, awaited = false;
        for (;;) {
          if (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e)) e = e.expression;
          else if (ts.isAwaitExpression(e)) { awaited = true; e = e.expression; }
          else if ((ts.isAsExpression(e) || ts.isTypeAssertionExpression(e)) && loose(e.type)) e = e.expression;
          else break;
        }
        const callee = ts.isCallExpression(e) ? e.expression : ts.isTaggedTemplateExpression(e) ? e.tag : null;
        const target = callee ? calleeSpec(callee) : null;
        if (target) { let cast = null; try { cast = spec(checker.getTypeFromTypeNode(n.type)); } catch { cast = null; } if (cast && !isShapeless(cast)) { if (!found.has(target)) found.set(target, []); found.get(target).push({ awaited, cast }); } }
      }
      ts.forEachChild(n, visit);
    };
    if (u.body) visit(u.body);
    for (const [target, casts] of found) {
      if (casts.some((c) => c.awaited !== casts[0].awaited || JSON.stringify(c.cast) !== JSON.stringify(casts[0].cast))) continue; // two readings of one answer: the answer stays shapeless
      const { awaited, cast } = casts[0]; const r = target.returns;
      if (r?.kind === 'promise' && isShapeless(r.of)) { if (awaited) r.of = cast; else if (cast.kind === 'promise') r.of = cast.of; }
      else if (isShapeless(r) && !awaited) target.returns = cast;
    }
  }
  // the receiver's fields declared as a metadata reader of the decorator table (Nest's Reflector): lane B answers them
  // with a reader of the sandbox's metadata store, never with a fake
  const metadataReaders = [];
  if (u.cls) {
    const readerOf = (typeNode) => { if (!typeNode || !ts.isTypeReferenceNode(typeNode) || !ts.isIdentifier(typeNode.typeName)) return false; const imp = importOf(checker, typeNode.typeName); return !!imp && decoratorTable().metadata.some((r) => (r.via ?? []).some((x) => x.package === imp.pkg && x.export === imp.name)); };
    for (const m of u.cls.members) {
      if (ts.isPropertyDeclaration(m) && m.name && ts.isIdentifier(m.name) && readerOf(m.type)) metadataReaders.push(m.name.text);
      if (ts.isConstructorDeclaration(m)) for (const p of m.parameters) if (ts.isIdentifier(p.name) && ts.getModifiers?.(p)?.some((x) => [ts.SyntaxKind.PrivateKeyword, ts.SyntaxKind.PublicKeyword, ts.SyntaxKind.ProtectedKeyword, ts.SyntaxKind.ReadonlyKeyword].includes(x.kind)) && readerOf(p.type)) metadataReaders.push(p.name.text);
    }
  }
  // a class whose chain declares a private name (#x, ECMA-262 7.3.31 PrivateBrandCheck) is nominal: a value of it is an
  // object its constructor made, and a proxy over its prototype holds no brand, so `this.#x` throws there and nowhere on a
  // value of the type. `branded` is the required parameter count of the constructor the chain runs: lane B makes the
  // receiver with that constructor (run.mjs pickUnit), and asks when it takes arguments. A base whose declaration is not
  // seen is no brand lane B can know of: the receiver stays the proxy, as before
  let branded = null;
  if (u.cls && !u.isStatic) {
    let has = false, ctor = null;
    for (let c = u.cls, seen = new Set(); c && !seen.has(c); ) {
      seen.add(c);
      if (c.members.some((m) => m.name && ts.isPrivateIdentifier(m.name) && !m.modifiers?.some((x) => x.kind === ts.SyntaxKind.StaticKeyword))) has = true;
      ctor ??= c.members.find((m) => ts.isConstructorDeclaration(m) && m.body) ?? null;
      const ext = c.heritageClauses?.find((h) => h.token === ts.SyntaxKind.ExtendsKeyword)?.types[0]?.expression;
      let d = null; try { const sym = ext && checker.getSymbolAtLocation(ext); d = sym && (sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym)?.declarations?.find((x) => ts.isClassLike(x)); } catch { d = null; }
      c = d ?? null;
    }
    if (has) branded = { required: ctor ? ctor.parameters.filter((p) => !p.questionToken && !p.initializer && !p.dotDotDotToken).length : 0 };
    // (lane m-tail-proof, design/branded-ctor-args.md) a constructor that takes arguments: their declared types, so lane B
    // makes the receiver with arguments the world answers, as a constructed receiver's are (constructedReceiver)
    if (branded?.required && ctor && !broken('branded-ctor-args')) branded.params = ctor.parameters.filter((p) => !p.dotDotDotToken).map((p) => { let s; try { s = spec(checker.getTypeAtLocation(p), 1); } catch { s = { kind: 'opaque' }; } return { optional: !!(p.questionToken || p.initializer), spec: s }; });
  }
  // (lane hs-typed-world) a package the unit reaches through a project file it loads (the unit's file imports a hook
  // file, which imports `swr`): the loaded file's code calls the package's fake (env.module, keyed by the specifier), so
  // its members are typed at that file's import, as the unit file's own are at its: the files of the project the
  // unit's file reaches by import and re-export declarations, in breadth-first order (at most REACHED_FILES), a member
  // a nearer file typed kept. Only a package specifier (not a relative one, whose meaning is the importing file's) is
  // typed, and only one the checker resolves to declarations outside the project's own sources (a package's, an
  // ambient module's): a specifier that names a project file is loaded as code. Its members' names count as named.
  // LEAN_BREAK=hs-typed-world-reached: the unit file's imports only, as before
  if (!broken('hs-typed-world-reached')) {
    const own = (f) => !!f && !f.isDeclarationFile && !/[\\/]node_modules[\\/]/.test(f.fileName);
    const moduleFile = (spec) => { try { const s = checker.getSymbolAtLocation(spec); const d = s?.valueDeclaration ?? s?.declarations?.[0]; return d ? d.getSourceFile() : null; } catch { return null; } };
    const queue = [sf], reached = new Set([sf]);
    for (let i = 0; i < queue.length && reached.size < REACHED_FILES; i++) for (const st of queue[i].statements) {
      if (!(ts.isImportDeclaration(st) || ts.isExportDeclaration(st)) || !st.moduleSpecifier || !ts.isStringLiteral(st.moduleSpecifier)) continue;
      const f = moduleFile(st.moduleSpecifier);
      if (own(f) && !reached.has(f) && reached.size < REACHED_FILES) { reached.add(f); queue.push(f); }
    }
    const saved = budget; budget = REACHED_BUDGET; // read after every shape of the unit's own (so none of them is a reference into a shape read here), in a budget of their own
    for (const file of queue.slice(1)) {
      let names = false;
      for (const st of file.statements) {
        if (!ts.isImportDeclaration(st) || !st.importClause || st.importClause.isTypeOnly || !ts.isStringLiteral(st.moduleSpecifier)) continue;
        const name = st.moduleSpecifier.text;
        if (/^[./]/.test(name) || own(moduleFile(st.moduleSpecifier))) continue;
        if (!names) { names = true; const w = (n) => { if (ts.isIdentifier(n)) named.add(n.text); ts.forEachChild(n, w); }; w(file); }
        const members = imports[name]?.members ?? {};
        importedMembers(file, st, members, REACHED_DEPTH);
        if (Object.keys(members).length) imports[name] = { kind: 'service', name, members };
      }
      if (budget <= 0) break;
    }
    budget = saved;
  }
  for (const m of Object.values(imports)) for (const x of Object.values(m.members ?? {})) if (x?.sites && x.sites.length < 2) delete x.sites; // one place: its answer is the member's returns
  // (lane hs-constructed-receiver, design/hs-constructed-receiver.md) a method that reads state only its class's
  // constructor builds (instances.mjs constructedState) runs on a receiver the constructor made (run.mjs pickUnit), on
  // arguments drawn by the constructor's declared parameter types; a branded class's receiver is constructed already
  let constructed = null;
  if (u.cls && !u.isStatic && !branded && u.method !== 'constructor') {
    try { constructed = constructedState(sf, u.cls, u.node ?? u.fn); } catch { constructed = null; }
    if (constructed) {
      const ctor = u.cls.members.find((m) => ts.isConstructorDeclaration(m) && m.body);
      constructed.params = (ctor?.parameters ?? []).filter((p) => !p.dotDotDotToken).map((p) => { let s; try { s = spec(checker.getTypeAtLocation(p), 1); } catch { s = { kind: 'opaque' }; } return { name: ts.isIdentifier(p.name) ? p.name.text : null, optional: !!(p.questionToken || p.initializer), spec: s }; });
    }
  }
  // only the shapes a `ref` points at are emitted; a shape is written inline where it first occurs
  const used = new Set(); const mark = (x) => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) return x.forEach(mark); if (x.kind === 'ref' && !used.has(x.key)) { used.add(x.key); mark(defs[x.key]); } for (const v of Object.values(x)) mark(v); };
  mark(params); mark(returns); mark(receiver); mark(imports); mark(constructed); mark(branded);
  const usedDefs = {}; for (const k of used) usedDefs[k] = defs[k];
  // inputs shaped by what the unit reads (usage.mjs), on this file and on the other version's (`usageFrom`): only
  // where the declared type gives no shape, plus the compared literals a declared leaf admits drawn first
  let shaped = false;
  let otherLoaded; const other = () => (otherLoaded ??= loadProgram(opts.usageFrom, { project: false })); // the other version, read once for its reads and its changed comparisons
  if (opts.replyUses && opts.usageFrom) {
    const here = replyUses(u, checker);
    if (here.length) {
      try {
        const peer = other();
        const prior = replyUses(unitNamed(peer.sf, unitName), peer.checker);
        const keys = new Set(prior.map(x => JSON.stringify(x)));
        opts.replyUses.push(...here.filter(x => keys.has(JSON.stringify(x))));
      } catch { /* A missing peer binding supplies no answer. */ }
    }
  }
  if (opts.usageFrom || opts.usage) {
    let use = null;
    try { use = usage(sf, unitName, checker); } catch { use = null; }
    if (opts.usageFrom) { try { const o = other(); use = mergeUsage(use, usage(o.sf, unitName, o.checker)); } catch { /* the other side has no such unit: this side's reads */ } }
    if (use) shaped = shapeByUsage({ params, receiver, defs: usedDefs }, use);
  }
  for (const p of params) if (p.lateDict) { const d = p.lateDict; delete p.lateDict; foldForIn(d, p.spec); p.spec = { kind: 'union', options: [d, p.spec], prefer: 0 }; shaped = true; } // (lane w9cl) the proposal's for-in dictionary beside the usage-shaped draw, drawn first while walking; (lane w9cl3) the reach rule's record of the same loop folded into it
  const known = opts.values ? knownOf({ params, defs: usedDefs }, opts.values, vfn) : null; // the listed values the declared types admit, the rest named
  // the changed-path tier (gen.mjs changedTurn): the comparisons the two versions do not share, as targets on the inputs
  let changed = null;
  if (opts.usageFrom) { try { const o = other(); const up = topLevelFunctions(o.sf).get(unitName); if (up) changed = changedTargets({ sf, checker, unit: u }, { sf: o.sf, checker: o.checker, unit: up }, constOf); } catch { changed = null; } }
  // (design/guard-targets.md) a new unit (opts.guardTargets): its own guards are the tier's targets. LEAN_BREAK=guard-targets: none
  else if (opts.guardTargets && !broken('guard-targets')) { try { changed = guardTargets({ sf, checker, unit: u }, constOf); if (changed && !changed.length) changed = null; } catch { changed = null; } }
  // a target keeps only the values its leaf's declared type admits (a neighbour of a literal type's member is no value
  // of it), and carries its leaf's spec, so a copied value is written only where the type admits it (gen.mjs)
  if (changed) changed = changed.map((tg) => { const leaf = tg.at.length ? null : specAtPath(params[tg.at.param], tg.at.chain, usedDefs); if (!tg.at.length && !leaf) return null; if (tg.values) { const vs = tg.at.length ? tg.values : tg.values.filter((v) => (v && typeof v === 'object' && v.t === 'undefined' ? leaf.optional || admitsUndefined(leaf.spec, usedDefs) : fits(leaf.spec, v, usedDefs))); return vs.length ? { ...tg, values: vs } : null; } return { ...tg, ...(leaf ? { leaf: leaf.spec } : {}) }; }).filter(Boolean);
  if (opts.guardTargets && !opts.usageFrom && !broken('guard-targets') && !broken('guard-record-input')) {
    const records = recordGuards(sf, checker, u, declaredParams, usedDefs, constOf);
    if (records.length) changed = [...records, ...(changed ?? [])].slice(0, GUARD_TARGETS_MAX);
  }
  const timers = /\b(setTimeout|setInterval|setImmediate|requestAnimationFrame|requestIdleCallback)\b/.test(sf.text); // the file arms timers: the timer-order family has ties to reorder
  // (lane w9am, design/w9am-handed-functions.md) the declared parameters of a function the unit hands out, by its route
  // from what the unit returns (awaited): a member name, an element index, or HANDED_CALL (what a call of the function
  // there returns, awaited); each { name, optional, rest, spec } as the unit's own (declaredParams). null: the type at the
  // route has not exactly one call signature, or no member of that name. A test calls a handed-out function only on
  // arguments these admit, as it calls the unit only on arguments its declaration admits
  const awaitedOf = (t) => { try { return checker.getAwaitedType?.(t) ?? t; } catch { return t; } };
  // (lane hs-fn-drive, design/hs-fn-drive.md) a route whose type names no parameters (lib's `Function`, `any`: a JSDoc
  // `@return {Function}`, the result of calling such a value) holds a function the source still declares: the function
  // expressions the unit's return expressions reach by syntax (handedExpressions). A driven function is one of them by its
  // parameter list (`hint`: the function lean drives, or the key its drive recorded, new-unit.mjs drivesOf); the value the
  // unit returns itself, when no expression is that function, is a call that wrapped them (`Fn(arrow)`, `memoize(fn)`),
  // which hands its arguments on: the union of their declarations. LEAN_BREAK=hs-fn-drive: null there, as before
  const openFn = (t) => !!(t.flags & TF.Any) || (!checker.getSignaturesOfType(t, ts.SignatureKind.Call).length && callableType(t));
  const declaredHanded = (route, hint) => {
    if (broken('hs-fn-drive')) return null;
    const xs = handedExpressions(); if (!xs.length) return null;
    const open = (d) => d && Object.defineProperties([...d], { open: { value: true }, ...(d.declared ? { declared: { value: d.declared } } : {}) }); // a value typed Function or any takes any arguments past its declaration (new-test.mjs driveAdmitted)
    const key = typeof hint === 'function' ? functionKey(hint) : typeof hint === 'string' ? hint : null;
    const hit = key === null ? [] : xs.filter((x) => x.key === key && (!route.length || x.wrapped)); // deeper than the returned value: an expression a call wrapped (a returned one is that value)
    if (hit.length) return new Set(hit.map((x) => x.node)).size === 1 ? open(declarationOf(hit[0])) : null; // two expressions with one parameter list: neither
    const ys = xs.filter((x) => !x.chain); if (!ys.length) return null; // a chain's function is picked by its parameter list only
    if (route.length || key !== null && ys.some((x) => !x.wrapped)) return null; // deeper (or a function no expression is): unknown, as before
    return open(ys.length === 1 ? declarationOf(ys[0]) : unionDeclaration(ys.map(declarationOf)));
  };
  let handed = null;
  const handedExpressions = () => (handed ??= (() => { try { return handedFunctionExpressions(u.fn, sf, checker).map((x) => ({ ...x, key: paramsKey(x.node.parameters.map((p) => ({ name: p.name.getText(sf), rest: !!p.dotDotDotToken }))) })); } catch { return []; } })());
  const declarations = new Map();
  const declarationOf = (x) => {
    if (declarations.has(x.node)) return declarations.get(x.node);
    let use = null; // the reads the expression's body makes of its parameters (and its callees', usage.mjs): the open record by reads
    if (!broken('hs-fn-drive-reads')) try { const n = x.node; use = usage(sf, [...topLevelFunctions(sf).values()].find((v) => v.fn === n) ?? { name: '(handed)', node: n, fn: n, params: n.parameters, body: n.body }, checker); } catch { use = null; }
    const out = x.node.parameters.map((p, i) => {
      const pt = checker.getTypeAtLocation(p), rest = !!p.dotDotDotToken, optional = !!(p.questionToken || p.initializer);
      const all = !!(pt.flags & TF.Unknown) || (!!(pt.flags & TF.Any) && pt.intrinsicName !== 'error');
      const sp = spec(pt, 1), node = use?.params[i]?.node;
      // drawn by the reads (a copy: the declared spec and the unit's defs stay as they are; a named type's ref is not refined)
      const drawn = node && !rest ? readsShape(refineSpec(JSON.parse(JSON.stringify(sp)), node, optional, {})) : sp;
      const q = { name: ts.isIdentifier(p.name) ? p.name.text : `arg${i}`, optional, ...(rest ? { rest: true } : {}), spec: all && !rest ? Object.defineProperty({ ...drawn }, 'all', { value: true }) : drawn };
      return Object.defineProperty(q, 'admits', { value: rest ? sp : admitsAll(sp) }); // what a caller may pass there, by the declared types (new-test.mjs driveAdmitted)
    });
    Object.defineProperty(out, 'declared', { value: x.key }); // the key a drive records (new-unit.mjs drivesOf), so the writer reads the same declaration
    declarations.set(x.node, out); return out;
  };
  const unionDeclaration = (ds) => {
    const n = Math.max(...ds.map((d) => d.length));
    return Array.from({ length: n }, (_, i) => {
      const ps = ds.map((d) => d[i] ?? null), here = ps.filter(Boolean), specs = [];
      for (const p of here) if (!specs.some((s) => JSON.stringify(s) === JSON.stringify(p.spec))) specs.push(p.spec);
      const admits = here.map((p) => p.admits ?? p.spec);
      return Object.defineProperty({ name: here[0].name, optional: ps.some((p) => !p || p.optional), spec: specs.length === 1 ? specs[0] : { kind: 'union', options: specs, prefer: 0 } }, 'admits', { value: admits.length === 1 ? admits[0] : { kind: 'union', options: admits } });
    });
  };
  // (lane hs-drive-handed, design/hs-drive-handed.md) one answer per route: `spec` names a type it has read already by
  // its ref, so a second reading of the same route answered `{ kind: 'ref' }` where the first inlined the record, and the
  // side mounted first (the parent) drew a typed value where the other drew a handle: the two sides drove one function
  // on different arguments, a difference of lean's draws and not of the code. LEAN_BREAK=hs-drive-handed-once: each call
  // reads the route again, as before
  const handedAnswers = new Map();
  const handedParams = (route, hint = null) => {
    // (m-hard-ask, design/handed-out.md) HANDED_OWN: the parameters the function declares itself, read at the unit's one
    // expression of it (a function stored by the program, reached by no route of the returned value); none or two: null
    if (route === HANDED_OWN) { if (broken('handed-out-drive') || typeof hint !== 'function') return null; const key = functionKey(hint); const all = []; const w = (n) => { if ((ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && n.parameters) all.push({ node: n, wrapped: true, key: paramsKey(n.parameters.map((q) => ({ name: q.name.getText(sf), rest: !!q.dotDotDotToken }))) }); ts.forEachChild(n, w); }; if (u.fn?.body) ts.forEachChild(u.fn.body, w); const hit = all.filter((x) => x.key === key); return new Set(hit.map((x) => x.node)).size === 1 ? declarationOf(hit[0]) : null; }
    if (broken('hs-drive-handed-once')) return handedRead(route, hint);
    const key = JSON.stringify(route.map((x) => (x === HANDED_CALL ? { call: true } : x))) + '|' + (typeof hint === 'function' ? functionKey(hint) : typeof hint === 'string' ? hint : '');
    if (!handedAnswers.has(key)) handedAnswers.set(key, handedRead(route, hint));
    return handedAnswers.get(key);
  };
  const handedRead = (route, hint = null) => {
    try {
      let t = awaitedOf(u.implicit ? checker.getDeclaredTypeOfSymbol(checker.getSymbolAtLocation(u.cls.name)) : checker.getSignatureFromDeclaration(u.fn).getReturnType());
      for (const step of route) {
        t = checker.getNonNullableType(t);
        if (openFn(t) && !broken('hs-fn-drive')) return declaredHanded(route, hint);
        if (step === HANDED_CALL) { const sg = checker.getSignaturesOfType(t, ts.SignatureKind.Call); if (sg.length !== 1) return null; t = awaitedOf(sg[0].getReturnType()); continue; }
        if (typeof step === 'number' && (checker.isArrayType(t) || checker.isTupleType(t))) { const a = checker.getTypeArguments(t); t = checker.isTupleType(t) ? a[step] : a[0]; if (!t) return null; continue; }
        const p = checker.getPropertyOfType(t, String(step)); if (!p) return null;
        t = checker.getTypeOfSymbolAtLocation(p, u.fn);
      }
      const sg = checker.getSignaturesOfType(checker.getNonNullableType(t), ts.SignatureKind.Call); if (!sg.length && openFn(checker.getNonNullableType(t))) return declaredHanded(route, hint); if (sg.length !== 1) return null;
      return ownWhereOpen(route, hint, sg[0].getParameters().map((ps) => {
        const d = ps.valueDeclaration, pt = checker.getTypeOfSymbolAtLocation(ps, u.fn);
        const rest = !!(d && ts.isParameter(d) && d.dotDotDotToken), optional = !!(d && ts.isParameter(d) && (d.questionToken || d.initializer)) || !!(ps.flags & ts.SymbolFlags.Optional);
        const all = !!(pt.flags & TF.Unknown) || (!!(pt.flags & TF.Any) && pt.intrinsicName !== 'error');
        const sp = spec(pt, 1);
        return { name: ps.name, optional, ...(rest ? { rest: true } : {}), spec: all && !rest ? Object.defineProperty({ ...sp }, 'all', { value: true }) : sp };
      }));
    } catch { return null; }
  };
  // (lane hs-drive-budget, design/hs-drive-handed.md rule 4) a parameter the route types `unknown` or `any` (a registry that
  // keeps its handlers as `(input: unknown, ctx: Ctx) => …`, the cast a builder's build() makes) is drawn by the handed
  // function's own declared parameter at that position, where the unit's source holds that function's expression (the
  // same reading declaredHanded makes for a route typed Function or any): the platform hands the function what it was
  // registered for (a tool's handler its validated input), not any value at all. A parameter its own declaration types
  // any or unknown, or that the route types, stays as the route says. LEAN_BREAK=hs-drive-budget-own: the route's type
  const ownWhereOpen = (route, hint, ps) => {
    if (broken('hs-drive-budget-own') || !ps.some((p) => p.spec?.all && !p.rest)) return ps;
    const key = typeof hint === 'function' ? functionKey(hint) : typeof hint === 'string' ? hint : null; if (key === null) return ps;
    const hit = handedExpressions().filter((x) => x.key === key && (!route.length || x.wrapped));
    if (new Set(hit.map((x) => x.node)).size !== 1) return ps; // none, or two expressions with one parameter list: the route's type
    const own = declarationOf(hit[0]);
    return ps.map((p, i) => (p.spec?.all && !p.rest && own[i] && !own[i].rest && !own[i].spec?.all ? { ...p, spec: own[i].spec } : p));
  };
  // (lane w9bs) a free function whose receiver its JSDoc declares (`@this {T}`, JavaScript's form of a TypeScript `this: T`
  // parameter) draws its receiver from T, as the first slot a `this` parameter takes (run.mjs calls it with that slot as
  // `this`); without it every run has `this` undefined and stops at the first read of it, in both versions alike. Added
  // after the readings above, which index the declared parameters; a changed target's slot moves up by one.
  // LEAN_BREAK=jsdoc-this: the receiver stays undefined
  const tsThis = !!(u.params[0] && ts.isIdentifier(u.params[0].name) && u.params[0].name.text === 'this');
  const jsThis = !u.cls && !tsThis && u.fn && !broken('jsdoc-this') ? ts.getJSDocThisTag(u.fn)?.typeExpression?.type : null;
  // (lane w9bm) a free function reading a `this` it declares nowhere (no `this` parameter, no `@this` tag) is called on a
  // handle of the world (readsOwnThis, run.mjs pickUnit); a `@this` tag is jsdoc-this's ground even under its break
  const freeThis = !u.cls && !tsThis && !(u.fn && ts.getJSDocThisTag(u.fn)) && readsOwnThis(u.node);
  if (jsThis) {
    const s = spec(checker.getTypeFromTypeNode(jsThis)); mark(s); for (const k of used) usedDefs[k] ??= defs[k];
    params.unshift({ name: 'this', optional: false, spec: s }); declaredParams.unshift({ name: 'this', optional: false, spec: s });
    if (changed) changed = changed.map((tg) => ({ ...tg, at: { ...tg.at, param: tg.at.param + 1 } }));
  }
  // (lane hs-writer-meets, design/hs-writer-meets.md) the member reads the unit compares with a literal or looks a key up
  // with (compared.mjs writerMeets): the test writer's draws answer such a read with that value on some inputs (fake.mjs
  // answer). Not enumerable, as `declared` is. LEAN_BREAK=hs-writer-meets: none
  let meets = null; if (!broken('hs-writer-meets') && u.node) try { meets = writerMeets(u.node, checker); if (!meets.size) meets = null; } catch { meets = null; }
  return Object.defineProperty(Object.defineProperty(Object.defineProperty(Object.defineProperty(Object.defineProperty(Object.defineProperty({ unit: unitName, ...(patternsNotRead.length ? { patternsNotRead } : {}), shaped, ...(known ? { known } : {}), ...(changed && changed.length ? { changed } : {}), ...(timers ? { timers } : {}), isMethod: !!u.cls, thisParam: tsThis || !!jsThis, ...(freeThis ? { freeThis: true } : {}), className: u.className ?? null, isStatic: !!u.isStatic, accessor: u.accessor ?? null, member: u.method ?? null, isAsync: !!u.isAsync, params, returns, defs: usedDefs, literals: literals.slice(0, 40), strings: strings.slice(0, 40), regexes: regexes.slice(0, 12), ...(parsed && (parsed.keys.length || parsed.params.length) ? { parsed: { keys: parsed.keys, params: parsed.params, strings: DATE_STRINGS } } : {}), ...(paths ? { paths: { keys: paths.keys, params: jsThis ? paths.params.map((i) => i + 1) : paths.params, strings: PATH_STRINGS } } : {}), receiver, imports, ...(metadataReaders.length ? { metadataReaders } : {}), ...(branded ? { branded } : {}), ...(constructed ? { constructed } : {}) }, 'declared', { value: { params: declaredParams, returns, defs } }), 'handedParams', { value: handedParams }), 'proposed', { value: proposed }), 'meets', { value: meets }), 'jsonTexts', { value: jsonTextsOf(u) }), 'texts', { value: texts }); // texts: not enumerable either // not enumerable: a spec's serialised form (records, caches) is unchanged
}
export const HANDED_CALL = Symbol('a call of the handed-out function'); // a step of a handedParams route
export const HANDED_OWN = Symbol('the handed-out function\'s own declaration'); // (m-hard-ask, design/handed-out.md) handedParams(HANDED_OWN, fn)

// ----- (lane hs-fn-drive, design/hs-fn-drive.md) the function expressions a unit hands out, read by syntax -----
// From each return expression of the unit's own body (not a nested function's; an arrow's expression body): a function
// expression or arrow (`return (x) => ...`), or a call whose argument is one (`return Fn((inputs, builder) => ...)`,
// `memoize((k) => ...)`, `useCallback((e) => ...)`: `wrapped`), through parentheses and casts, both arms of a conditional or
// a logical operator, and a name bound in the file to one of those (`const Filter = Fn(...)`; `return t ? A : B`), at most
// four names deep. A function declaration a name binds is one too.
const unwrapExpr = (e) => { while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e) || ts.isTypeAssertionExpression(e) || (ts.isSatisfiesExpression && ts.isSatisfiesExpression(e)))) e = e.expression; return e; };
const fnExpr = (e) => !!e && (ts.isArrowFunction(e) || ts.isFunctionExpression(e));
export function handedFunctionExpressions(fn, sf, checker) {
  const out = [], seen = new Set();
  const add = (node, wrapped, chain = false) => { if (node.parameters && !seen.has(node)) { seen.add(node); out.push({ node, wrapped, ...(chain ? { chain } : {}) }); } };
  const read = (e, depth, chain = false) => {
    e = unwrapExpr(e); if (!e || depth > 4) return;
    if (fnExpr(e)) return add(e, false, chain);
    if (ts.isConditionalExpression(e)) { read(e.whenTrue, depth); read(e.whenFalse, depth); return; }
    if (ts.isBinaryExpression(e) && [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(e.operatorToken.kind)) { read(e.left, depth); read(e.right, depth); return; }
    if (ts.isCallExpression(e)) {
      const a = e.arguments.map(unwrapExpr).find(fnExpr); if (a) add(a, true, chain);
      // (lane hs-drive-budget) a method chain (`new Tool(n).handler(fn).build()`, a builder): each call of the chain hands its
      // function arguments on to what the chain builds; found as `chain`, so only a driven function's own parameter list
      // picks one (spec.mjs declaredHanded's hit, ownWhereOpen), never the union of an unnamed route. LEAN_BREAK=hs-drive-budget-own: not read
      if (!a && !broken('hs-drive-budget-own')) { let r = unwrapExpr(e.expression); if (ts.isPropertyAccessExpression(r)) { r = unwrapExpr(r.expression); for (let n = 0; r && n < 16 && (ts.isCallExpression(r) || ts.isNewExpression(r)); n++) { const b = (r.arguments ?? []).map(unwrapExpr).find(fnExpr); if (b) add(b, true, true); const c = ts.isCallExpression(r) ? unwrapExpr(r.expression) : null; r = c && ts.isPropertyAccessExpression(c) ? unwrapExpr(c.expression) : null; } } }
      return;
    }
    if (ts.isIdentifier(e)) {
      let sym = checker.getSymbolAtLocation(e); if (sym && (sym.flags & ts.SymbolFlags.Alias)) return; // an import: another file's
      const d = sym?.valueDeclaration; if (!d || d.getSourceFile() !== sf) return;
      if (ts.isFunctionDeclaration(d) && d.body) return add(d, false);
      if (ts.isVariableDeclaration(d) && d.initializer && (d.parent.flags & ts.NodeFlags.Const)) read(d.initializer, depth + 1);
    }
  };
  if (!fn?.body) return out;
  if (!ts.isBlock(fn.body)) read(fn.body, 0);
  else { const w = (n) => { if (ts.isFunctionLike(n)) return; if (ts.isReturnStatement(n) && n.expression) read(n.expression, 0); ts.forEachChild(n, w); }; ts.forEachChild(fn.body, w); }
  return out;
}
// a function's parameter list as a key: each binding as written, without blanks (the loader's emit prints them again, a
// TypeScript annotation is not part of it); a rest one marked. The same key on the source's expression and on the
// function lean drives (functionKey: its own text, parsed), which is how a driven function is known for that expression
export const paramsKey = (ps) => ps.map((p) => `${p.rest ? '...' : ''}${p.name.replace(/\s+/g, '')}`).join(',');
const keyOfText = new Map();
export function functionKey(fn) {
  let src; try { src = Function.prototype.toString.call(fn); } catch { return null; }
  if (/\{\s*\[native code\]\s*\}\s*$/.test(src)) return null;
  if (keyOfText.has(src)) return keyOfText.get(src);
  let key = null;
  for (const text of [`(${src})`, `({ ${src} })`]) {
    const f = ts.createSourceFile('fn.js', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    if (f.parseDiagnostics?.length) continue;
    let node = null; const find = (n) => { if (node) return; if (ts.isFunctionLike(n) && n.parameters) { node = n; return; } ts.forEachChild(n, find); }; find(f);
    if (node) { key = paramsKey(node.parameters.map((p) => ({ name: p.name.getText(f), rest: !!p.dotDotDotToken }))); break; }
  }
  if (keyOfText.size > 5000) keyOfText.clear();
  keyOfText.set(src, key); return key;
}
// a value a caller hands a function expression, drawn by the reads its body makes of it: a union the reads shaped (refineSpec
// on an `any`: [the reads' shape, lean's bare stand-in]) is drawn as the reads' shape, its boundary kept (its falsy values,
// null and undefined, still drawn): lean's stand-in handle is no value of the source, and every read of one is a request of
// lean's world; a member only tested for truth is a boolean. LEAN_BREAK=hs-fn-drive-reads: the declared types alone
const falsyCmp = (x) => x === null || x === false || x === 0 || x === '' || (!!x && typeof x === 'object' && x.t === 'undefined');
function readsShape(s, depth = 0) {
  if (!s || typeof s !== 'object' || depth > 8) return s;
  // a member the body only tests for truth (its boundary: the draw and falsy values): a boolean, both of its values a test writes
  if (s.kind === 'opaque' && !s.name && !s.unresolved && s.boundary?.cmp?.some((x) => x && x.t === 'draw') && s.boundary.cmp.every((x) => (x && x.t === 'draw') || falsyCmp(x))) return { kind: 'boolean', boundary: s.boundary };
  if (s.kind === 'union') {
    const bare = (o) => o && o.kind === 'opaque' && !o.name && !o.unresolved && !o.boundary;
    const kept = s.options.filter((o) => !bare(o)), opts = (kept.length && kept.length < s.options.length ? kept : s.options).map((o) => readsShape(o, depth + 1));
    if (opts.length > 1) return { ...s, options: opts };
    const b = s.boundary ?? opts[0].boundary; return { ...opts[0], ...(b ? { boundary: b } : {}) };
  }
  if (s.kind === 'record') return { ...s, fields: Object.fromEntries(Object.entries(s.fields).map(([k, f]) => [k, { ...f, spec: readsShape(f.spec, depth + 1) }])) };
  if (s.kind === 'array') return { ...s, of: readsShape(s.of, depth + 1) };
  return s;
}
// the declared spec as a caller's argument meets it: a position typed `any` or `unknown` (a plain opaque: no name, not
// unresolved) admits every value there, as the top of a parameter does (`all`); the rest as declared
function admitsAll(s, depth = 0) {
  if (!s || typeof s !== 'object' || depth > 8) return s;
  if (s.kind === 'opaque' && !s.name && !s.unresolved) return Object.defineProperty({ ...s }, 'all', { value: true });
  if (s.kind === 'record') return { ...s, fields: Object.fromEntries(Object.entries(s.fields).map(([k, f]) => [k, { ...f, spec: admitsAll(f.spec, depth + 1) }])) };
  if (s.kind === 'array') return { ...s, of: admitsAll(s.of, depth + 1) };
  if (s.kind === 'union') return { ...s, options: s.options.map((o) => admitsAll(o, depth + 1)) };
  return s;
}

// ---- inputs shaped by usage ------------------------------------------------------------------------------------
// A boundary is attached to a spec as { cmp: [values], falsy: [values], radix }: `cmp` the values a comparison in
// the unit separates at (a compared literal, its integer neighbours, a string of a compared length, a value of a
// `typeof` the unit tests), walked first and in order by gen.mjs; `falsy` the falsy values a truthiness test
// separates at, mixed in. Values are JSON: `{t:'undefined'}`, `{t:'object'}`, `{t:'array'}`, `{t:'fn'}` stand for
// a fresh value of that kind, `{t:'draw'}` for the declared generator's own draw.
const U = { t: 'undefined' }, DRAW = { t: 'draw' };
const isUndef = (v) => v && typeof v === 'object' && v.undefined === true;
const same = (a, b) => (typeof a === 'number' || typeof b === 'number' ? Object.is(a, b) : JSON.stringify(a) === JSON.stringify(b)); // NaN and -0 are values of their own (a conversion's boundary holds both)
function admits(spec, v, optional, defs, d = 0) {
  if (!spec || d > 6) return false;
  if (spec.kind === 'ref') return admits(defs[spec.key], v, optional, defs, d + 1);
  if (v && typeof v === 'object' && v.t === 'undefined') return optional || spec.kind === 'undefined' || spec.kind === 'opaque' || (spec.kind === 'union' && spec.options.some((o) => admits(o, v, false, defs, d + 1)));
  if (v && typeof v === 'object') return v.t === 'draw' || ['opaque', 'record', 'dict'].includes(spec.kind) && v.t === 'object' || (['opaque', 'array'].includes(spec.kind) && v.t === 'array') || (['opaque', 'function'].includes(spec.kind) && v.t === 'fn') || (spec.kind === 'union' && spec.options.some((o) => admits(o, v, false, defs, d + 1)));
  switch (spec.kind) {
    case 'opaque': return true;
    case 'string': return typeof v === 'string';
    case 'number': return typeof v === 'number';
    case 'boolean': return typeof v === 'boolean';
    case 'null': return v === null;
    case 'literal': return spec.values.some((x) => x === v);
    case 'union': return spec.options.some((o) => admits(o, v, false, defs, d + 1));
    default: return false;
  }
}
// the boundaries of a string a unit reads as a number (usage.mjs `converted`, lane w9o): the texts on which Number,
// parseInt and parseFloat answer differently from one another ('' and ' ' are 0 to Number and NaN to the parsers;
// '1.5' and '1e3' lose their fraction and exponent to parseInt; '12px' and '1_000' keep a prefix for the parsers only;
// '0x1A' and '0b11' are numbers to Number alone; 'Infinity' to Number and parseFloat; '.5' to all but parseInt; '-0' is
// a signed zero), so a change of one conversion for another, or of its radix, meets an input that tells them apart.
// LEAN_BREAK=converted-text: a converted leaf draws as before
// (lane w9al) the strings the platform's URL parser admits that a URL-parsing unit meets (spec above): an origin, and a path with a query
// (lane m-hard-ask-next-gates) the JSON texts a unit's own code shapes: for each JSON.parse of its file whose value a
// name holds, the members the function then tests on that name, in the kind the test names (`typeof v.k === 'string'`,
// `Array.isArray(v.k)`, `'k' in v`, a member read of `v.k`); JSON_SHAPED texts at most. The world's answer handed to
// the parser takes them first (search.mjs PARSERS, parseMeetOf). Read from the unbuilt json-parse-shapes attempt.
// LEAN_BREAK=parser-texts: none
export const JSON_SHAPED = 2;
export function jsonTextsOf(u) {
  if (broken('parser-texts')) return [];
  const sf = u?.body?.getSourceFile?.(); if (!sf) return [];
  const KIND = { string: 'x', number: 1, boolean: true, object: {} }, texts = [];
  const shapeOf = (call) => {
    let p = call.parent; while (p && (ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isNonNullExpression(p) || ts.isAwaitExpression(p))) p = p.parent;
    const target = p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name) ? p.name.text : p && ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(p.left) ? p.left.text : null;
    let fn = call.parent; while (fn && !ts.isFunctionLike(fn)) fn = fn.parent;
    if (!target || !fn) return null;
    // (lane m-hard-ask-shape-gaps) a member chain rooted at the parsed value (`v.a.b`, `v?.a?.b`): its keys, at most 4 deep
    const chain = (e) => { const ks = []; while (e && (ts.isPropertyAccessExpression(e) || ts.isNonNullExpression(e) || ts.isParenthesizedExpression(e))) { if (ts.isPropertyAccessExpression(e)) ks.unshift(e.name.text); e = e.expression; } return e && ts.isIdentifier(e) && e.text === target && ks.length && ks.length <= 4 ? ks : null; };
    const shape = {}, put = (ks, leaf) => { let o = shape; for (let i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object' || Array.isArray(o[ks[i]])) o[ks[i]] = {}; o = o[ks[i]]; } const k = ks.at(-1); if (!Object.hasOwn(o, k) || (leaf !== undefined && typeof o[k] === 'object' && o[k] !== null && !Object.keys(o[k]).length)) o[k] = leaf ?? (Object.hasOwn(o, k) ? o[k] : {}); };
    const visit = (n) => {
      if (ts.isBinaryExpression(n) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken].includes(n.operatorToken.kind)) for (const [a, b] of [[n.left, n.right], [n.right, n.left]]) if (ts.isTypeOfExpression(a) && ts.isStringLiteralLike(b) && Object.hasOwn(KIND, b.text)) { const ks = chain(a.expression); if (ks) put(ks, KIND[b.text]); }
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'isArray' && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'Array' && n.arguments[0]) { const ks = chain(n.arguments[0]); if (ks) put(ks, []); }
      if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.InKeyword && ts.isStringLiteralLike(n.left) && ts.isIdentifier(n.right) && n.right.text === target) put([n.left.text], 'x');
      if (ts.isPropertyAccessExpression(n) && !ts.isPropertyAccessExpression(n.parent)) { const ks = chain(n); if (ks && ks.length > 1) put(ks.slice(0, -1), undefined); }
      ts.forEachChild(n, visit);
    };
    visit(fn);
    return Object.keys(shape).length ? JSON.stringify(shape) : null;
  };
  // the parses: JSON.parse(x), and (lane m-hard-ask-shape-gaps) the json() of an awaited reply body (PARSERS json)
  const isParse = (n) => ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ((ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'JSON' && n.expression.name.text === 'parse' && n.arguments.length) || (n.expression.name.text === 'json' && !n.arguments.length && ts.isAwaitExpression(n.parent) && !broken('reply-body-moves')));
  const walk = (n) => {
    if (texts.length >= JSON_SHAPED) return;
    if (isParse(n)) { const t = shapeOf(n); if (t && !texts.includes(t)) texts.push(t); }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return texts;
}
export const URL_STRINGS = ['https://example.com/', 'https://example.com/a/b?c=1'];
// (lane w9em, design/w9em-send-draws.md) the strings a date parser meets: a day far in the past and one far in the future
// (each stays on its side of every clock a test runs under: the real one, lean's CLOCK_EPOCH, a runner's fake timers),
// and one no parser reads (NaN)
export const DATE_STRINGS = ['1970-01-02T00:00:00.000Z', '2999-12-31T00:00:00.000Z', 'not a date'];
const PARSED_DEPTH = 3; // the calls through which a parsed value is followed: the unit's own body, then local callees
// the leaves of a unit's input a date parser reads (`Date.parse(e)`, `new Date(e)` with one string argument, `Date` the
// platform's): a member's name (`Date.parse(record.expiredAt)` -> expiredAt, in any record the input holds), a parameter
// of the unit by its index, `loose` when the value comes from neither (a callee's parameter, a computed string). The unit's
// body is read, and the bodies of the functions of local files it calls (not a declaration file, not a package), to
// PARSED_DEPTH calls (cline#13857 send hands record.expiredAt to Date.parse in isExpiredRecord, a function of its file)
export function parsedLeaves(u, params, checker) {
  const platformDate = (id) => { try { if (!ts.isIdentifier(id) || id.text !== 'Date') return false; const ds = checker.getSymbolAtLocation(id)?.declarations ?? []; return ds.every((d) => d.getSourceFile().isDeclarationFile); } catch { return false; } };
  return sinkLeaves(u, checker, (n) => {
    const parse = ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'parse' && platformDate(n.expression.expression);
    const make = ts.isNewExpression(n) && platformDate(n.expression) && n.arguments?.length === 1;
    return (parse || make) && n.arguments?.[0] ? [n.arguments[0]] : [];
  });
}
// the leaves of a unit's input a sink reads (`argsOf(node)`: the expressions the node hands to the sink, read when the
// checker types them a string), followed through the unit's body and its local callees as parsedLeaves follows them
function sinkLeaves(u, checker, argsOf) {
  const keys = [], ps = [], seen = new Set(); let loose = false;
  if (!u.body) return null;
  const stringy = (e) => { try { const t = checker.getTypeAtLocation(e); return [t, ...(t.isUnion() ? t.types : [])].some((x) => x.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.Any | ts.TypeFlags.Unknown)); } catch { return false; } };
  // the leaf an expression reads, `bind` the parameters of the function it is in bound to the call's arguments (each with
  // its caller's bindings); the unit's own parameters end the walk at their index
  const leaf = (e, bind, d = 0) => {
    while (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)) e = ts.isBinaryExpression(e) ? e.left : e.expression;
    if (ts.isPropertyAccessExpression(e)) { if (!keys.includes(e.name.text)) keys.push(e.name.text); return; }
    if (ts.isElementAccessExpression(e) && ts.isStringLiteralLike(e.argumentExpression)) { if (!keys.includes(e.argumentExpression.text)) keys.push(e.argumentExpression.text); return; }
    if (ts.isIdentifier(e) && d < 6) {
      let decl = null; try { decl = checker.getSymbolAtLocation(e)?.valueDeclaration ?? null; } catch { decl = null; }
      const i = decl ? u.params.indexOf(decl) : -1;
      if (i >= 0) { if (!ps.includes(i)) ps.push(i); return; }
      if (decl && bind.has(decl)) { const b = bind.get(decl); return b.expr ? leaf(b.expr, b.bind, d + 1) : undefined; } // a callee's parameter: the argument its call passed (none passed: no value)
      if (decl && ts.isVariableDeclaration(decl) && decl.initializer) return leaf(decl.initializer, bind, d + 1); // `const s = record.expiredAt`
    }
    loose = true;
  };
  const walk = (body, bind, depth) => {
    const visit = (n) => {
      for (const a of argsOf(n)) if (stringy(a)) leaf(a, bind);
      if ((ts.isCallExpression(n) || ts.isNewExpression(n)) && depth < PARSED_DEPTH && !seen.has(n)) {
        seen.add(n);
        try {
          let sym = checker.getSymbolAtLocation(ts.isPropertyAccessExpression(n.expression) ? n.expression.name : n.expression); if (sym && (sym.flags & ts.SymbolFlags.Alias)) sym = checker.getAliasedSymbol(sym);
          const d = sym?.valueDeclaration; const f = d?.getSourceFile();
          const fn = d && (ts.isFunctionDeclaration(d) || ts.isMethodDeclaration(d) || ts.isFunctionExpression(d) || ts.isArrowFunction(d)) ? d : d && ts.isVariableDeclaration(d) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer)) ? d.initializer : null;
          if (fn?.body && f && !f.isDeclarationFile && !/[\\/]node_modules[\\/]/.test(f.fileName) && fn !== u.fn) walk(fn.body, new Map(fn.parameters.map((p, k) => [p, { expr: n.arguments?.[k] ?? null, bind }])), depth + 1);
        } catch { /* a callee the checker cannot resolve is not read */ }
      }
      ts.forEachChild(n, visit);
    };
    visit(body);
  };
  walk(u.body, new Map(), 0);
  return keys.length || ps.length || loose ? { keys, params: ps, loose } : null;
}
// (lane hs-path-literals, design/hs-path-literals.md) the path model's distinguished values (fakes/path.mjs): the root,
// the current and the parent folder, one segment with a trailing separator, and that segment in an absolute and a
// relative form. A drawn word is a relative path of one segment, so a guard that compares a path with the root, tests
// its absoluteness or walks it up to the root (`dirname(p) === p`) meets none of them without these
export const PATH_STRINGS = ['/', '.', '..', 'lean/', '/lean', 'lean'];
const PATH_FNS = new Set(['join', 'resolve', 'relative', 'dirname', 'basename', 'normalize', 'isAbsolute', 'extname', 'parse', 'toNamespacedPath']);
const PATH_TEXTS = new Set(['/', '.', '..', './', '../']);
// the leaves of a unit's input that are paths by their reads: handed to a member of Node's path module (`path.join(p)`,
// `resolve(p)` imported from 'node:path', `path.posix.dirname(p)`, a `require('path')`), compared with the root, `.`,
// `..` or the separator (`p === '/'`, `p === path.sep`), or tested for a start or an end there (`p.startsWith('/')`,
// `p.endsWith(sep)`); followed through local callees as parsedLeaves follows a date string (`isPathWithin(root, p)`
// hands both to `relative`). LEAN_BREAK=hs-path-literals: none
export function pathLeaves(u, params, checker) {
  const moduleOf = (id) => { // the module specifier an identifier is bound to by an import or a `require`, else null
    try {
      const sym = checker.getSymbolAtLocation(id); const d = sym?.declarations?.[0]; if (!d) return null;
      let n = d; while (n && !ts.isImportDeclaration(n) && !ts.isSourceFile(n)) { if (ts.isVariableDeclaration(n)) break; n = n.parent; }
      if (n && ts.isImportDeclaration(n)) return { spec: n.moduleSpecifier.text, member: ts.isImportSpecifier(d) ? (d.propertyName ?? d.name).text : null };
      if (n && ts.isVariableDeclaration(n) && n.initializer && ts.isCallExpression(n.initializer) && ts.isIdentifier(n.initializer.expression) && n.initializer.expression.text === 'require' && n.initializer.arguments[0] && ts.isStringLiteralLike(n.initializer.arguments[0])) return { spec: n.initializer.arguments[0].text, member: ts.isObjectBindingPattern(n.name) && ts.isBindingElement(d) ? (d.propertyName ?? d.name).getText() : null };
    } catch { /* an unresolvable name binds no module */ }
    return null;
  };
  const isPathModule = (m) => !!m && /^(node:)?path(\/posix)?$/.test(m.spec);
  const pathNs = (e) => (ts.isIdentifier(e) && (() => { const m = moduleOf(e); return isPathModule(m) && !m.member; })()) || (ts.isPropertyAccessExpression(e) && e.name.text === 'posix' && pathNs(e.expression));
  const isSep = (e) => (ts.isPropertyAccessExpression(e) && e.name.text === 'sep' && pathNs(e.expression)) || (ts.isIdentifier(e) && (() => { const m = moduleOf(e); return isPathModule(m) && m.member === 'sep'; })());
  const isText = (e) => (ts.isStringLiteralLike(e) && PATH_TEXTS.has(e.text)) || isSep(e);
  const EQ = new Set([ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken]);
  const r = sinkLeaves(u, checker, (n) => {
    if (ts.isCallExpression(n)) {
      const e = n.expression;
      if (ts.isPropertyAccessExpression(e) && PATH_FNS.has(e.name.text) && pathNs(e.expression)) return [...n.arguments];
      if (ts.isIdentifier(e) && (() => { const m = moduleOf(e); return isPathModule(m) && PATH_FNS.has(m.member); })()) return [...n.arguments];
      if (ts.isPropertyAccessExpression(e) && (e.name.text === 'startsWith' || e.name.text === 'endsWith') && n.arguments[0] && isText(n.arguments[0])) return [e.expression];
    }
    if (ts.isBinaryExpression(n) && EQ.has(n.operatorToken.kind)) return isText(n.right) ? [n.left] : isText(n.left) ? [n.right] : [];
    return [];
  });
  return r && (r.keys.length || r.params.length) ? r : null;
}
// (design/text-leaves.md) the leaves of a unit's input that are texts by their reads: a member or a parameter that the
// unit, or a function of a local file it is handed to, reads as a text: a method only a string has (`startsWith`,
// `charCodeAt`, ...), or an index, `.slice`, `.indexOf` and the like on a value the checker types a string. Followed
// through local callees as parsedLeaves follows a date string. The texts such a leaf takes are the unit's own string
// literals, shortest first (TEXT_SINGLES), then two of them joined (TEXT_JOINS): a drawn text holds none of the
// delimiters a callee scans it for, so every run leaves at the callee's refusal. LEAN_BREAK=text-leaves: none
const TEXT_ONLY = new Set(['startsWith', 'endsWith', 'charAt', 'charCodeAt', 'codePointAt', 'substring', 'substr', 'trim', 'trimStart', 'trimEnd', 'toLowerCase', 'toUpperCase', 'padStart', 'padEnd', 'localeCompare', 'normalize', 'split', 'match', 'matchAll', 'replace', 'replaceAll', 'search', 'repeat']);
const TEXT_SHARED = new Set(['slice', 'indexOf', 'lastIndexOf', 'includes', 'at', 'concat']); // a list has these too: read as a text only on a value typed a string
const TEXT_SINGLES = 8, TEXT_JOINS = 8, TEXT_PARTS = 4, TEXT_LONGEST = 24;
export function textLeaves(u, params, checker) {
  if (!u.body) return null;
  const strict = (e) => { try { const t = checker.getTypeAtLocation(e); if (t.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) return false; return [t, ...(t.isUnion() ? t.types : [])].some((x) => x.flags & ts.TypeFlags.StringLike); } catch { return false; } };
  const r = sinkLeaves(u, checker, (n) => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) { const m = n.expression.name.text, o = n.expression.expression; if (TEXT_ONLY.has(m) || (TEXT_SHARED.has(m) && strict(o))) return [o]; }
    if (ts.isElementAccessExpression(n) && !ts.isStringLiteralLike(n.argumentExpression) && strict(n.expression)) return [n.expression];
    return [];
  });
  if (!r || (!r.keys.length && !r.params.length)) return null;
  const own = [];
  const walk = (n) => { if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && n.text.length <= TEXT_LONGEST && !own.includes(n.text)) own.push(n.text); ts.forEachChild(n, walk); };
  walk(u.body);
  if (!own.length) return null;
  const singles = own.map((t, i) => [t, i]).sort((a, b) => a[0].length - b[0].length || a[1] - b[1]).map(([t]) => t).slice(0, TEXT_SINGLES);
  const parts = singles.filter((t) => t.length).slice(0, TEXT_PARTS), joins = [];
  for (const a of parts) for (const b of parts) if (a !== b && joins.length < TEXT_JOINS && !singles.includes(a + b) && !joins.includes(a + b)) joins.push(a + b);
  return { keys: r.keys, params: r.params, strings: [...singles, ...joins] };
}
export const CONVERTED_TEXT = ['', ' ', '1.5', '12px', '0x1A', '1e3', 'Infinity', '0b11', '.5', '-0', '1_000'];
// (lane w9cl3, design/w9cl3-forin-reach.md) one reading of a for-in over a parameter: the reach rule's record of the
// parameter (shapeOpaque, `forIn`: the keys the loop reads, each field optional) and the proposal's dictionary (the same
// keys, exec/proposed.mjs, each with the value its branch reads) are one draw. The record's keys join the dictionary's
// (a key the other version's reads add), the record leaves the usage-shaped union, and the dictionary carries `forIn`:
// the search keeps each key it holds alone and adds an absent one last (search.mjs changesOf), as it did the record's.
// Beside it, the record drew every key at once while walking, so a key whose value tells the versions apart ran beside
// one whose value swamps it (`'1e+21'` in a sum), and the dictionary's keys were never kept alone.
// LEAN_BREAK=w9cl3-forin-reach: the record stays beside the dictionary
function foldForIn(dict, spec) {
  if (!dict || dict.kind !== 'dict' || !dict.keys || broken('w9cl3-forin-reach')) return;
  const recs = spec?.kind === 'union' ? spec.options.filter((o) => o && o.kind === 'record' && o.forIn) : [];
  for (const rec of recs) for (const k of rec.forIn) if (!dict.keys.includes(k)) dict.keys.push(k);
  if (recs.length) { const prefer = spec.prefer != null ? spec.options[spec.prefer] : null; spec.options = spec.options.filter((o) => !recs.includes(o)); if (prefer && recs.includes(prefer)) delete spec.prefer; else if (prefer) spec.prefer = spec.options.indexOf(prefer); }
  dict.forIn = true;
}
// (lane w9cl) the for-in dictionary of a proposed spec (exec/proposed.mjs), itself or as an option, or null
const dictOf = (s) => (!s ? null : s.kind === 'dict' && s.keys ? s : s.kind === 'union' ? s.options.find((o) => o.kind === 'dict' && o.keys) ?? null : null);
// the boundary of one usage node against a spec: the compared values the spec admits, then a draw, then the falsy
function boundaryOf(node, spec, optional, defs) {
  const cmp = [], falsy = [];
  const add = (xs, v) => { if (xs.length < 24 && admits(spec, v, optional, defs) && !xs.some((x) => same(x, v))) xs.push(v); };
  for (const c of node.compares) {
    if (isUndef(c)) add(cmp, U);
    else if (typeof c === 'number') { add(cmp, c); if (Number.isInteger(c)) { add(cmp, c + 1); add(cmp, c - 1); } }
    else if (typeof c === 'boolean') { add(cmp, c); add(cmp, !c); }
    else add(cmp, c);
  }
  for (const s of node.includes) if (typeof s === 'string') add(cmp, s);
  if (node.converted && !broken('converted-text')) for (const s of CONVERTED_TEXT) add(cmp, s); // a string read as a number: the texts the conversions disagree on
  // a leaf a numeric conversion takes (usage.mjs `converts`, lane w9aj): the values its family's members disagree on
  // (exec/conversions.mjs FAMILY_VALUES), the ones its type admits
  for (const f of node.converts ?? []) for (const v of valuesOf(f)) { if (f === 'parse' && typeof v === 'string' && broken('converted-text')) continue; add(cmp, v); }
  const conv = node.converts?.length ? { conv: searchValuesOf(node.converts), convTier: node.convChanged ? 0 : 1 } : {}; // the search's leaf changes of this leaf (search.mjs leafValues)
  const rep = { object: [{ t: 'object' }, null], string: [''], number: [0], boolean: [true, false], undefined: [U], function: [{ t: 'fn' }] };
  for (const t of node.typeofs) for (const v of rep[t] ?? []) add(cmp, v);
  if (node.len) for (const c of node.len.compares) if (typeof c === 'number' && Number.isInteger(c)) for (const L of [c, c + 1, c - 1]) if (L >= 0 && L <= 2000) add(cmp, 'x'.repeat(L));
  // a set of values that is not exhaustive also walks the declared draw, so the other branch runs too
  const draw = cmp.length && !(cmp.every((v) => typeof v === 'boolean') && cmp.length === 2) && !cmp.every((v) => typeof v === 'number');
  if (node.truthy) for (const v of [null, U, false, 0, '']) add(falsy, v);
  // a compared leaf also walks the falsy values its truthiness test separates at; a leaf only tested for truthiness
  // walks the declared draw first and turns after every compared leaf (rank 1)
  if (cmp.length) { for (const v of falsy) add(cmp, v); if (draw) add(cmp, DRAW); return { cmp, falsy, rank: 0, ...conv }; }
  return falsy.length ? { cmp: [DRAW, ...falsy], falsy, rank: 1, ...conv } : null;
}
// the lengths a `.length` comparison separates at, for an array
function lengthsOf(node) {
  const out = [];
  if (node && node.len) for (const c of node.len.compares) if (typeof c === 'number' && Number.isInteger(c)) for (const L of [c, c + 1, c - 1]) if (L >= 0 && L <= 256 && !out.includes(L)) out.push(L);
  return out.length ? { cmp: out, falsy: [] } : null;
}
// (lane hs-constructed-receiver) a member the reads only call (usage.mjs `called`, never tested, compared, `typeof`d or
// read for members): present in every draw of a record the reads shape, as a function is on the value the program was
// written for; a record whose members are each left out three times in ten leaves one of ten calls absent on nearly
// every input. LEAN_BREAK=hs-called-members: optional as every shaped member
const calledOnly = (n) => !!n && n.called != null && !n.truthy && !n.typeofs.length && !n.compares.length && !n.inTested && !Object.keys(n.fields).length && !n.elem && !n.len && !n.string && !n.numeric && !n.array && !n.includes.length && !n.keys && !broken('hs-called-members');
// an input whose declared type gives no shape (any, unknown, an unresolved import): the shape its reads give it,
// beside the original handle
function shapeOpaque(node, base, defs, depth) {
  if (!node || depth > 6) return base;
  const options = [];
  const fields = Object.keys(node.fields);
  const keys = forInKeys(node).filter((k) => !fields.includes(k)); // (lane w9bf) the keys its for-in reads, each holding a value of the value node's shape
  const arrayish = (node.elem || node.array) && !node.string && !keys.length;
  if (keys.length) { const rec = { kind: 'record', refined: true, fields: {} }; for (const k of fields) rec.fields[k] = { spec: shapeOpaque(node.fields[k], { kind: 'opaque' }, defs, depth + 1), optional: !calledOnly(node.fields[k]) }; for (const k of keys) rec.fields[k] = { spec: shapeOpaque(node.value ?? newNode(), { kind: 'opaque' }, defs, depth + 1), optional: true }; rec.forIn = keys; options.push(rec); }
  else if (arrayish) options.push({ kind: 'array', of: shapeOpaque(node.elem ?? newNode(), { kind: 'opaque' }, defs, depth + 1), ...(lengthsOf(node) ? { lengths: lengthsOf(node) } : {}) });
  else if (fields.length) { const rec = { kind: 'record', refined: true, fields: {} }; for (const k of fields) rec.fields[k] = { spec: shapeOpaque(node.fields[k], { kind: 'opaque' }, defs, depth + 1), optional: !calledOnly(node.fields[k]), ...(node.fields[k].inTested ? { presence: true } : {}) }; options.push(rec); }
  const lit = (t) => node.compares.some((c) => typeof c === t);
  if (!arrayish && (node.string || lit('string') || node.includes.length || node.len || node.typeofs.includes('string'))) options.push({ kind: 'string' });
  if (node.numeric || lit('number') || node.typeofs.includes('number')) options.push({ kind: 'number' });
  if (lit('boolean') || node.typeofs.includes('boolean')) options.push({ kind: 'boolean' });
  // (lane hs-constructed-receiver, design/hs-constructed-receiver.md) a value the reads call (usage.mjs `called`:
  // `gl.texParameteri(...)`, through aliases and the callees) is a function in the world the program was written for:
  // drawn as one, whose call the world answers, never an opaque leaf's draw (a handed input, a special number) that the
  // call throws on as `x is not a function`, on the world's account. A value the reads also test (`if (o.m) o.m()`,
  // `typeof`, a comparison) or read members of keeps the other draws beside it. LEAN_BREAK=hs-called-members: an
  // opaque leaf as before
  const calledFn = node.called != null && !broken('hs-called-members') ? { kind: 'function', returns: { kind: 'opaque' } } : null;
  if (calledFn && calledOnly(node)) { const b = boundaryOf(node, calledFn, true, defs); return b ? { ...calledFn, boundary: b } : calledFn; }
  if (calledFn) options.unshift(calledFn);
  options.push(base);
  const out = options.length === 1 ? { ...base } : { kind: 'union', options, prefer: 0 };
  const b = boundaryOf(keys.length ? { ...node, typeofs: node.typeofs.filter((t) => t !== 'object') } : node, out, true, defs); if (b) out.boundary = b; // (lane w9bf) an object whose keys a for-in reads is drawn with those keys, never as the bare `{}` the typeof tag stands for
  return out;
}
function refineSpec(spec, node, optional, defs, depth = 0, visiting = new Set()) {
  if (!spec || !node || depth > 8) return spec;
  switch (spec.kind) {
    case 'ref': { const d = defs[spec.key]; if (d && !visiting.has(spec.key)) { visiting.add(spec.key); defs[spec.key] = refineSpec(d, node, optional, defs, depth + 1, visiting); visiting.delete(spec.key); } return spec; }
    case 'opaque': return shapeOpaque(node, spec, defs, depth);
    case 'dict': {
      if (node.value && !broken('reach-for-in')) spec.value = refineSpec(spec.value, node.value, false, defs, depth + 1, visiting); // (lane w9bf) the value read at a key the for-in reads
      const keys = forInKeys(node).filter((k) => !Object.hasOwn(node.fields, k));
      if (keys.length) { const rec = { kind: 'record', refined: true, fields: {} }; for (const k of Object.keys(node.fields)) rec.fields[k] = { spec: refineSpec(JSON.parse(JSON.stringify(spec.value)), node.fields[k], true, defs, depth + 1, visiting), optional: true }; for (const k of keys) rec.fields[k] = { spec: JSON.parse(JSON.stringify(spec.value)), optional: true }; rec.forIn = keys; return { kind: 'union', options: [rec, spec], prefer: 0 }; }
      const fields = Object.keys(node.fields); if (!fields.length) return spec;
      const rec = { kind: 'record', refined: true, fields: {} };
      for (const k of fields) rec.fields[k] = { spec: refineSpec(JSON.parse(JSON.stringify(spec.value)), node.fields[k], true, defs, depth + 1, visiting), optional: !(calledOnly(node.fields[k]) && spec.value?.kind === 'opaque'), ...(node.fields[k].inTested ? { presence: true } : {}) };
      return { kind: 'union', options: [rec, spec], prefer: 0 };
    }
    case 'record': {
      const undeclared = [];
      for (const [k, child] of Object.entries(node.fields)) { if (spec.fields[k]) spec.fields[k].spec = refineSpec(spec.fields[k].spec, child, spec.fields[k].optional, defs, depth + 1, visiting); else if (child.truthy && !Object.hasOwn(Object.prototype, k)) undeclared.push(k); }
      // (lane hs-truth-keys, design/hs-truth-keys.md) the members the unit tests for truth that the declared record does
      // not declare (a subclass's discriminant on its base type: `if ((s as any).isRound)`): never drawn, the search may
      // set them (search.mjs changesOf `truths`). Not enumerable: the spec's serialised form and its draws are unchanged
      if (undeclared.length && !broken('hs-truth-keys')) Object.defineProperty(spec, 'undeclaredTruths', { value: [...new Set([...(spec.undeclaredTruths ?? []), ...undeclared])], configurable: true });
      break;
    }
    case 'array': { spec.of = refineSpec(spec.of, node.elem, false, defs, depth + 1, visiting); const L = lengthsOf(node); if (L) spec.lengths = L; return spec; }
    case 'union': spec.options = spec.options.map((o) => (['record', 'ref', 'array', 'dict', 'opaque'].includes(o.kind) ? refineSpec(o, node, false, defs, depth + 1, visiting) : o)); break;
    case 'string': case 'number': case 'boolean': case 'literal': case 'null': case 'undefined': break;
    default: return spec;
  }
  if (['union', 'string', 'number', 'boolean', 'literal'].includes(spec.kind)) { const b = boundaryOf(node, spec, optional, defs); if (b) spec.boundary = b; }
  return spec;
}
// refine the parameters and the receiver's fields in place; give every walked boundary its place in the walk (an
// odometer: the first boundary turns fastest); answers whether any input was shaped
function shapeByUsage(sp, use) {
  const { params, receiver, defs } = sp;
  params.forEach((p, i) => { const node = use.params[i]?.node; if (node) p.spec = refineSpec(p.spec, node, p.optional, defs); });
  if (receiver && receiver.kind === 'service' && use.this) for (const [k, child] of Object.entries(use.this.fields)) { const m = receiver.members[k]; if (m && m.kind === 'field') m.spec = refineSpec(m.spec, child, m.optional, defs); }
  // during the walk an optional field that leads to a boundary is present, and a union draws the option that leads to
  // one, so the compared leaves are reached; leaving them out stays one of the boundary's own values when compared
  const memo = new Map();
  const leads = (x, d = 0) => {
    if (!x || typeof x !== 'object' || d > 12) return false;
    if (memo.has(x)) return memo.get(x); memo.set(x, false);
    let r = !!(x.boundary || x.lengths || x.refined);
    if (x.kind === 'ref') r = leads(defs[x.key], d + 1);
    if (x.kind === 'record') for (const f of Object.values(x.fields)) { if (leads(f.spec, d + 1)) { f.shaped = true; r = true; } }
    if (x.kind === 'union') x.options.forEach((o, j) => { if (leads(o, d + 1)) { if (x.prefer == null) x.prefer = j; r = true; } });
    if (x.kind === 'array' && leads(x.of, d + 1)) r = true;
    memo.set(x, r); return r;
  };
  params.forEach((p) => leads(p.spec)); if (receiver && receiver.members) for (const m of Object.values(receiver.members)) if (m.kind === 'field') leads(m.spec);
  let any = false; const seen = new Set(); const order = [];
  const visit = (x, d = 0) => {
    if (!x || typeof x !== 'object' || d > 40 || seen.has(x)) return; seen.add(x);
    if (Array.isArray(x)) { x.forEach((y) => visit(y, d + 1)); return; }
    for (const key of ['boundary', 'lengths']) if (x[key] && x[key].cmp && !order.includes(x[key])) { any = true; order.push(x[key]); }
    if (x.prefer != null || x.refined) any = true;
    for (const [k, v] of Object.entries(x)) if (k !== 'boundary' && k !== 'lengths') visit(v, d + 1);
    if (x.kind === 'ref' && defs[x.key]) visit(defs[x.key], d + 1);
  };
  visit(params.map((p) => p.spec)); visit(receiver);
  let radix = 1;
  for (const rank of [0, 1]) for (const b of order) if ((b.rank ?? 0) === rank && b.cmp.length) { b.radix = radix; radix = Math.min(radix * b.cmp.length, 1e9); }
  return any;
}

// ---- known values: the project's values file ------------------------------------------------------------------
// `.lean/values.json` holds, per unit and parameter or per type name, values the project knows its inputs take (the keys
// of a table, the plans a database holds): { "functions": { "<unit>" | "<file>:<unit>": { "<param>": [v, ...] } },
// "types": { "<TypeName>": [v, ...] } }, each value JSON (a string, a number, a boolean, null, a small record or list).
// Lane B draws them first (gen.mjs); a listed value is one more input, it never changes what a verdict says.
export const VALUES_FILE = path.join('.lean', 'values.json');
// the values file of a source file: the nearest `.lean/values.json` in its folder or above it, up to the project root
// (the first folder holding a package.json or a .git), or null
export function findValues(file) {
  if (!file) return null;
  let d = path.dirname(path.resolve(file));
  for (let i = 0; i < 40; i++) {
    const f = path.join(d, VALUES_FILE);
    if (fs.existsSync(f)) return f;
    if (fs.existsSync(path.join(d, 'package.json')) || fs.existsSync(path.join(d, '.git'))) return null;
    const up = path.dirname(d); if (up === d) return null; d = up;
  }
  return null;
}
// the values file read: its path, its sha256 (the first 16 hex digits, as check.mjs hashes the source files) and its
// data; a file that is not JSON, or not of the shape above, throws naming what is wrong
export function readValues(file) {
  const text = fs.readFileSync(file);
  let data; try { data = JSON.parse(text.toString('utf8')); } catch (e) { throw new Error(`values file ${file}: not JSON: ${e.message}`); }
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  if (!isObj(data)) throw new Error(`values file ${file}: not an object`);
  for (const k of Object.keys(data)) if (k !== 'functions' && k !== 'types' && !k.startsWith('$')) throw new Error(`values file ${file}: unknown key ${k} (functions, types)`);
  if (data.functions !== undefined && (!isObj(data.functions) || Object.entries(data.functions).some(([, v]) => !isObj(v) || Object.values(v).some((l) => !Array.isArray(l))))) throw new Error(`values file ${file}: functions maps a unit to { parameter: [values] }`);
  if (data.types !== undefined && (!isObj(data.types) || Object.values(data.types).some((l) => !Array.isArray(l)))) throw new Error(`values file ${file}: types maps a type name to [values]`);
  return { file: path.resolve(file), sha256: createHash('sha256').update(text).digest('hex').slice(0, 16), data };
}
// a unit's entry: the key `<unit>`, or `<file>:<unit>` where the source path ends with <file> (pr.mjs's dotted copies of a
// file read as the file); the file-qualified key wins
function unitValues(data, file, unit) {
  const fns = data?.functions; if (!fns) return null;
  const src = path.resolve(file).split(path.sep).join('/').replace(/(^|\/)\.lean_(?:head|base)_\d+_/, '$1');
  for (const key of Object.keys(fns)) { const i = key.lastIndexOf(':'); if (i > 0 && key.slice(i + 1) === unit) { const f = key.slice(0, i).replace(/^\.\//, ''); if (src === f || src.endsWith('/' + f)) return { key, params: fns[key] }; } }
  return Object.hasOwn(fns, unit) ? { key: unit, params: fns[unit] } : null;
}
// whether a JSON value is a value of a spec: a string of a string, a member of a literal, a record with its required
// fields and no other key, a list of its element, an option of a union; anything of an unread type (any, unknown, an
// unresolved import); never a Date, a Map, a function or a handle, which JSON cannot state
// open: a record may hold keys its type does not name (a value with more properties is still of the type, as TypeScript's
// structural typing reads it); the default reads the fields exactly
export function fits(spec, v, defs, d = 0, open = false) {
  if (!spec || d > 12) return false;
  const isObj = v !== null && typeof v === 'object' && !Array.isArray(v);
  switch (spec.kind) {
    case 'ref': return fits(defs?.[spec.key], v, defs, d + 1, open);
    case 'opaque': case 'tparam': return true;
    case 'string': return typeof v === 'string';
    case 'number': return typeof v === 'number';
    case 'boolean': return typeof v === 'boolean';
    case 'symbol': return typeof v === 'symbol';
    case 'null': return v === null;
    case 'literal': return spec.values.some((x) => x === v);
    case 'union': return spec.options.some((o) => fits(o, v, defs, d + 1, open));
    case 'array': return Array.isArray(v) && v.every((x) => fits(spec.of, x, defs, d + 1, open));
    case 'tuple': return Array.isArray(v) && v.length === spec.items.length && v.every((x, i) => fits(spec.items[i], x, defs, d + 1, open));
    case 'dict': return isObj && Object.values(v).every((x) => fits(spec.value, x, defs, d + 1, open));
    case 'record': return isObj && Object.keys(v).every((k) => Object.hasOwn(spec.fields, k) ? fits(spec.fields[k].spec, v[k], defs, d + 1, open) : open) && Object.entries(spec.fields).every(([k, f]) => f.optional || Object.hasOwn(v, k));
    default: return false;
  }
}
// keep, on every parameter and record field, the listed values its declared type admits; the summary names what was
// listed, what was drawn and what was left out
function knownOf(sp, values, vfn) {
  const listed = [], rejected = [];
  const keep = (holder, where, spec) => { const l = holder.known; if (!l) return; const ok = l.values.filter((v) => fits(spec, v, sp.defs)); for (const v of l.values) if (!ok.includes(v)) rejected.push({ at: where, from: l.from, value: v, why: 'not a value of the declared type' }); if (ok.length) { holder.known = ok; listed.push({ at: where, from: l.from, values: ok.length }); } else delete holder.known; };
  for (const p of sp.params) keep(p, p.name, p.spec);
  const seen = new Set();
  const visit = (x, at, d = 0) => { if (!x || typeof x !== 'object' || d > 12 || seen.has(x)) return; seen.add(x); if (x.kind === 'ref') return visit(sp.defs[x.key], at, d + 1); if (x.kind === 'record') for (const [k, f] of Object.entries(x.fields)) { keep(f, `${at}.${k}`, f.spec); visit(f.spec, `${at}.${k}`, d + 1); } for (const k of ['of', 'value']) if (x[k]) visit(x[k], `${at}[]`, d + 1); for (const o of x.options ?? x.items ?? []) visit(o, at, d + 1); };
  for (const p of sp.params) visit(p.spec, p.name);
  const unmatched = vfn ? Object.keys(vfn.params).filter((k) => !sp.params.some((p) => p.name === k)) : [];
  return { file: values.file, sha256: values.sha256, listed, ...(rejected.length ? { rejected } : {}), ...(unmatched.length ? { unmatched } : {}) };
}

// ---- the changed-path tier: inputs that reach each changed branch ------------------------------------------------
// The comparisons (<, <=, >, >=, ===, !==, ==, !=) one version holds and the other does not, read by their text, and
// every comparison inside a condition (if, while, for, a conditional, an operand of && or ||) whose text changed: a
// negated, swapped or rewritten condition. A side of such a comparison that is a path from a parameter (`p`, `p.a.b`,
// `p.items.length`, or a local const holding one) is a target; the other side gives its values: a constant (a literal,
// a module constant, a static field) gives itself and, for an integer, its two neighbours; another parameter path gives
// a copy of that path's drawn value, and its neighbours. Comparisons of both versions are read, so the constants on both
// sides of a changed one are drawn. Syntax only: a side computed by a call, an arithmetic expression or the receiver is
// no target (design/lane-b-reach.md, "Tier 2").
const COMPARE = new Set([ts.SyntaxKind.LessThanToken, ts.SyntaxKind.LessThanEqualsToken, ts.SyntaxKind.GreaterThanToken, ts.SyntaxKind.GreaterThanEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken]);
// the spec of a leaf a target names: a parameter, then record fields through references and union options; with
// `optional` when the last step is an optional field or parameter; null when the path leaves the declared shape
function specAtPath(param, chain, defs) {
  if (!param) return null;
  let cur = { spec: param.spec, optional: !!param.optional };
  const resolve = (s, d = 0) => (s && s.kind === 'ref' && d < 8 ? resolve(defs[s.key], d + 1) : s);
  for (const name of chain) {
    const s = resolve(cur.spec); // a step through a union is no target: a write there may leave the value matching no option (a discriminant set on another option's record)
    if (!s || s.kind !== 'record' || !s.fields?.[name]) return null;
    cur = { spec: s.fields[name].spec, optional: !!s.fields[name].optional };
  }
  return cur;
}
const admitsUndefined = (s, defs, d = 0) => !!s && d < 8 && (s.kind === 'undefined' || s.kind === 'opaque' || (s.kind === 'ref' && admitsUndefined(defs[s.key], defs, d + 1)) || (s.kind === 'union' && s.options.some((o) => admitsUndefined(o, defs, d + 1))));
// (m-merge-lean, design/guard-targets.md, the lead's ruling of 23 Nov) THE GUARD TARGETS: `par` null reads a NEW unit,
// whose guards are every comparison inside a condition of its own body (an if, a loop's test, a conditional), the
// conditions that guard its statements; with `par`, the comparisons and conditions the two versions do not share, as
// before. One reading, one tier (gen.mjs changedTurn) and one set of search moves for both paths
export function guardTargets(cand, constOf) { return changedTargets(cand, null, constOf); }
// (m-hard-ask, design/drive-boundaries.md) the state a component's command sets from its event, compared with a constant:
// `const [S, setS] = useState(...)`, a comparison of S with a numeric or string literal anywhere in the component (the
// comparisons of COMPARE, as the changed-path tier reads them), and `setS(<p.a.b>)` inside a function expression whose
// first parameter is p: [{ chain: ['a', 'b'], values }], the values a constant's and, for an integer, its two neighbours
// (the tier's values). Syntax only, one component. LEAN_BREAK=rendered-state-meets: none
export function stateMeetsOf(fn) {
  if (!fn?.body || broken('rendered-state-meets')) return [];
  const states = new Map(); // setter name -> state name
  const walk = (n, f) => { f(n); ts.forEachChild(n, (c) => walk(c, f)); };
  walk(fn.body, (n) => { if (ts.isVariableDeclaration(n) && n.name && ts.isArrayBindingPattern(n.name) && n.initializer && ts.isCallExpression(n.initializer) && /(^|\.)useState$/.test(n.initializer.expression.getText())) { const [a, b] = n.name.elements; if (a && b && !ts.isOmittedExpression(a) && !ts.isOmittedExpression(b) && ts.isIdentifier(a.name) && ts.isIdentifier(b.name)) states.set(b.name.text, a.name.text); } });
  if (!states.size) return [];
  const consts = new Map(); // state name -> values
  const lit = (e) => (ts.isNumericLiteral(e) ? Number(e.text) : ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(e.operand) ? -Number(e.operand.text) : ts.isStringLiteral(e) ? e.text : undefined);
  const stateNames = new Set(states.values());
  walk(fn.body, (n) => { if (ts.isBinaryExpression(n) && COMPARE.has(n.operatorToken.kind)) { for (const [x, y] of [[n.left, n.right], [n.right, n.left]]) if (ts.isIdentifier(x) && stateNames.has(x.text)) { const v = lit(y); if (v !== undefined) { const vs = consts.get(x.text) ?? []; for (const w of typeof v === 'number' && Number.isInteger(v) ? [v, v - 1, v + 1] : [v]) if (!vs.includes(w)) vs.push(w); consts.set(x.text, vs); } } } });
  const out = [];
  walk(fn.body, (n) => {
    if (!(ts.isCallExpression(n) && ts.isIdentifier(n.expression) && states.has(n.expression.text) && n.arguments.length === 1)) return;
    const values = consts.get(states.get(n.expression.text)); if (!values?.length) return;
    let h = n.parent; while (h && !(ts.isArrowFunction(h) || ts.isFunctionExpression(h))) h = h.parent;
    const p = h?.parameters?.[0]; if (!p || !ts.isIdentifier(p.name)) return;
    const chain = []; let e = n.arguments[0]; while (ts.isPropertyAccessExpression(e)) { chain.unshift(e.name.text); e = e.expression; }
    if (ts.isIdentifier(e) && e.text === p.name.text && chain.length && !out.some((o) => o.chain.join('.') === chain.join('.'))) out.push({ chain, values });
  });
  return out;
}
export function changedTargets(cand, par, constOf) {
  const textOf = (side, n) => n.getText(side.sf).replace(/\s+/g, ' ');
  if (par && textOf(cand, cand.unit.node) === textOf(par, par.unit.node)) return [];
  const collect = (side) => { // comparisons and conditions of one version, by text
    const comps = [], conds = [];
    const isCond = (n) => { const q = n.parent; return !!q && ((ts.isIfStatement(q) || ts.isWhileStatement(q) || ts.isDoStatement(q)) && q.expression === n || ts.isForStatement(q) && q.condition === n || ts.isConditionalExpression(q) && q.condition === n || ts.isBinaryExpression(q) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken].includes(q.operatorToken.kind)); };
    const walk = (n) => { if (ts.isBinaryExpression(n) && COMPARE.has(n.operatorToken.kind)) comps.push(n); if (isCond(n)) conds.push(n); ts.forEachChild(n, walk); };
    if (side.unit.body) walk(side.unit.body);
    return { comps, conds };
  };
  const C = collect(cand), P = par ? collect(par) : null;
  const count = (side, xs) => { const m = new Map(); for (const x of xs) { const t = textOf(side, x); m.set(t, (m.get(t) ?? 0) + 1); } return m; };
  const picked = [];
  if (!par) for (const c of C.conds) { const w = (n) => { if (ts.isBinaryExpression(n) && COMPARE.has(n.operatorToken.kind)) picked.push([cand, n]); ts.forEachChild(n, w); }; w(c); } // a new unit: its own guards
  if (par) for (const [side, mine, theirs] of [[cand, C, P], [par, P, C]]) {
    const cm = count(theirs === P ? par : cand, theirs.comps), dm = count(theirs === P ? par : cand, theirs.conds);
    const usedC = new Map(), usedD = new Map();
    const unmatched = (m, used, t) => { const k = (used.get(t) ?? 0) + 1; used.set(t, k); return k > (m.get(t) ?? 0); };
    for (const n of mine.comps) if (unmatched(cm, usedC, textOf(side, n))) picked.push([side, n]);
    for (const c of mine.conds) if (unmatched(dm, usedD, textOf(side, c))) { const w = (n) => { if (ts.isBinaryExpression(n) && COMPARE.has(n.operatorToken.kind)) picked.push([side, n]); ts.forEachChild(n, w); }; w(c); }
  }
  const candParams = cand.unit.params.map((x) => (ts.isIdentifier(x.name) ? x.name.text : null));
  // a parameter path of one version, as an index into the candidate's parameters and a chain of names
  const pathOf = (side, e, d = 0) => {
    while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e))) e = e.expression;
    const chain = [];
    while (e && ts.isPropertyAccessExpression(e)) { chain.unshift(e.name.text); e = e.expression; while (e && (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e))) e = e.expression; }
    if (!e || !ts.isIdentifier(e) || d > 3) return null;
    let decl = null; try { decl = side.checker.getSymbolAtLocation(e)?.valueDeclaration ?? null; } catch { decl = null; }
    if (decl && ts.isParameter(decl) && side.unit.params.includes(decl)) { const i = candParams.indexOf(e.text); if (i < 0) return null; const length = chain.at(-1) === 'length'; return { param: i, chain: length ? chain.slice(0, -1) : chain, length }; }
    if (decl && ts.isVariableDeclaration(decl) && decl.initializer && decl.parent && (decl.parent.flags & ts.NodeFlags.Const)) { const inner = pathOf(side, decl.initializer, d + 1); if (inner && !inner.length) { const all = [...inner.chain, ...chain]; const length = all.at(-1) === 'length'; return { param: inner.param, chain: length ? all.slice(0, -1) : all, length }; } }
    return null;
  };
  const valueOf = (side, e) => {
    while (e && (ts.isParenthesizedExpression(e) || ts.isAsExpression(e))) e = e.expression;
    if (!e) return { none: true };
    if (ts.isNumericLiteral(e)) return { v: Number(e.text) };
    if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(e.operand)) return { v: -Number(e.operand.text) };
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return { v: e.text };
    if (e.kind === ts.SyntaxKind.NullKeyword) return { v: null };
    if (e.kind === ts.SyntaxKind.TrueKeyword || e.kind === ts.SyntaxKind.FalseKeyword) return { v: e.kind === ts.SyntaxKind.TrueKeyword };
    if (ts.isIdentifier(e) && e.text === 'undefined') return { v: { t: 'undefined' } };
    if ((ts.isIdentifier(e) || ts.isPropertyAccessExpression(e)) && side === cand) { const c = constOf(e); if (c !== null && c !== undefined) return { v: c }; } // a module constant: the candidate's checker reads its declaration
    return { none: true };
  };
  const targets = new Map();
  const keyOf = (at) => JSON.stringify(at);
  const add = (at, vals, from) => { const k = keyOf(at) + (from ? '<-' + keyOf(from) : ''); const t = targets.get(k) ?? (targets.set(k, { at, ...(from ? { from, deltas: [0, 1, -1] } : { values: [] }) }), targets.get(k)); if (!from) for (const v of vals) if (!t.values.some((x) => JSON.stringify(x) === JSON.stringify(v)) && t.values.length < 12) t.values.push(v); };
  const neighbours = (v, length) => (typeof v === 'number' && Number.isInteger(v) ? [v, v + 1, v - 1].filter((x) => !length || x >= 0) : typeof v === 'string' && !length ? [v, v + 'x', ''] : [v]);
  for (const [side, n] of picked) {
    const L = pathOf(side, n.left), R = pathOf(side, n.right);
    // (design/guard-targets.md) the guard's own line, kept on the target: an input made from it says where
    const ln = side === cand ? side.sf.getLineAndCharacterOfPosition(n.getStart(side.sf)).line + 1 : null;
    const mark = (at, from) => { const t = targets.get(keyOf(at) + (from ? '<-' + keyOf(from) : '')); if (t && ln && !broken('guard-targets')) t.lines = [...new Set([...(t.lines ?? []), ln])]; };
    if (L && R) { add(L, [], R); mark(L, R); continue; }
    for (const [at, other] of [[L, n.right], [R, n.left]]) {
      if (!at) continue; const c = valueOf(side, other); if (c.none) continue;
      if (at.length && typeof c.v !== 'number') continue;
      add(at, neighbours(c.v, at.length)); mark(at);
    }
  }
  return [...targets.values()].slice(0, GUARD_TARGETS_MAX);
}

if (isEntry(import.meta.url)) {
  const a = process.argv.slice(2);
  const file = a[0]; const unit = a[a.indexOf('--unit') + 1];
  const project = a.includes('--no-project') ? false : a.includes('--project') ? a[a.indexOf('--project') + 1] : true;
  console.log(JSON.stringify(specOf(file, unit, { project, usage: a.includes('--usage'), usageFrom: a.includes('--usage-from') ? a[a.indexOf('--usage-from') + 1] : undefined }), null, 1));
}
