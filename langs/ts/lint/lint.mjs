#!/usr/bin/env node
import { selfPath } from '../exec/file-url.mjs'; // (lane m-world-restate, design/file-url.md)
import { inlinePromiseStatementKind } from '../lower.mjs';
// lean-ts lint, version 2: refuses any function outside the TypeScript subset (see langs/ts/subset.md).
// Version 2 admits real idioms the translator can model: imports and module constants as externals,
// arrow-const functions, async functions whose awaited calls are externals, null as "absent", literal
// unions, destructuring, switch, optional chaining, template literals, Set and Map as values, the common
// array and string methods, integer division under Math.floor, and `%`. What stays refused is what no
// deterministic translation can model: any, casts, prototype access, dynamic keys, mutation of what the
// function does not own, effects reached through globals, throw, generics on the function itself.
// Usage: node lint.mjs <file.ts> [--changed <ranges.json>] [--json] [--advice] [--any-type] [--project <tsconfig>|--no-project]
// Exit 0: every checked function is inside the subset. Exit 1: violations printed. Exit 2: usage error.
import fs from 'node:fs';
import { mutationAnalysis, parameterMutationConflicts, elementMutation } from '../lower.mjs';
import path from 'node:path';
import { normaliseApplyCalls, applyCall, writtenOffset, varReading } from '../common.mjs';
import { primitiveBrand, readAfterCall } from '../common.mjs';
import { originOf } from '../common.mjs';
import { rawTag } from '../common.mjs'; // String.raw reads the raw parts only (design/heap-stage5.md section 1)
import { ts, loadProgram, lineOf, colOf, overlaps, hintsOf, topLevelFunctions, isArrayLike, unitOf, originOf as sourceOriginOf, RESOLUTION_CODES, classMethodUnits, methodLiteralOf, receiverRecordPath, literalMemberUnits, moduleLiterals, untypedJsUnit, callbackUntypedJsUnit, findingUnit, callbackEnvironment, strictValue, repositoryRaises } from '../common.mjs';
import { fileUsesReals, countedFor, syncLoopCallback, syncLoopCall, localProcedure, bucketMaps, execMatchMember, matchGroups, matchGroupsTested, matchGroupRead, matchGroupsDestructure, matchCapture, matchArrayType, matchItemKind, absenceRead, prototypeMaker, literalProtoMember, thisParamPath, protoKeyWrite, inPrototypeReach } from '../common.mjs';
import { elementWritePath, plainDataRecord, voidReturn } from '../common.mjs';
import { infinitySign } from '../common.mjs';
import { namedPromiseHandler } from '../common.mjs'; // a named then, catch or finally handler: one decision with the translator
import { openRecordType, OPEN_RECORD_WHY, openRecordIn, nonNullOnAbsent, definiteAssignmentRead, forInKeyOrder } from '../common.mjs';
import { absenceCarried, absenceHome, payloadRead, payloadStatement, strandedLetReads } from '../common.mjs'; // a value that may be absent: one test with the translator (design/opaque-values.md)
import { copySourceWhy, copySource } from '../common.mjs'; // a copy of a record's own keys (a spread, Object.assign onto a literal): one test with the value reading and the heap core
import { typeAssertion, erasedReferenceSlot, assertionHeld, nonNullHanded } from '../common.mjs'; // a narrowing `as`: one test with the translator
import { spreadReadWhy, openRecordReadWhy } from '../common.mjs'; // the spreads of a record literal the value reading carries (open-datatype)
import { untypedThisParam } from '../common.mjs'; // a `this` parameter typed any or unknown, or untyped: one test with the translator
// untypedJsUnit (common.mjs): a JavaScript unit whose parameter has no declared type, refused as untyped-js by the lint's unit loop and at the head of the translator's emitUnit
import { moduleState, moduleLoader, inertModuleInit, outsideRoot } from '../module-forms.mjs';
import { promiseForm, promiseConsumed, executorShape, unparen, isNativePromise } from '../promise-forms.mjs';
import { ADVICE, labelTag } from './advice.mjs';
import { broken } from '../break.mjs'; // the one --break convention (A6): LEAN_BREAK=<mechanism> skips that mechanism (tests/break.mjs, tests/w1e-opaque-this-globals.mjs --break)
import { anyTypeFindings } from './any-type.mjs';
// what a built-in call returns, from the library transition table (translate/library.json, its `result` fact, which lane B
// checks on every run): `fresh` is a new object, `receiver` and `element-or-undefined` an object another name may reach
const LIBRARY_RESULT = new Map(JSON.parse(fs.readFileSync(path.join(path.dirname(selfPath(import.meta.url)), '../translate/library.json'), 'utf8')).operations.map((o) => [o.op, o.result]));
// the built-ins the table has no row for yet, by ECMA-262: a new array, record or iterator, or an object the caller may already hold
const LIBRARY_RESULT_MORE = {
  'Array.prototype.flat': 'fresh', 'Array.prototype.flatMap': 'fresh', 'Array.prototype.toSpliced': 'fresh', 'Array.prototype.with': 'fresh',
  'Array.prototype.keys': 'fresh', 'Array.prototype.values': 'fresh', 'Array.prototype.entries': 'fresh', 'Map.prototype.keys': 'fresh', 'Map.prototype.values': 'fresh', 'Map.prototype.entries': 'fresh', 'Set.prototype.keys': 'fresh', 'Set.prototype.values': 'fresh', 'Set.prototype.entries': 'fresh',
  'Array.from': 'fresh', 'Array.of': 'fresh', 'Object.keys': 'fresh', 'Object.values': 'fresh', 'Object.entries': 'fresh', 'Object.fromEntries': 'fresh', 'Object.create': 'fresh', 'JSON.parse': 'fresh', 'Promise.all': 'fresh', 'Promise.allSettled': 'fresh',
  'Array.prototype.find': 'element-or-undefined', 'Array.prototype.at': 'element-or-undefined', 'Array.prototype.reduce': 'element-or-undefined', 'Array.prototype.reduceRight': 'element-or-undefined', 'Promise.resolve': 'element-or-undefined', 'Promise.race': 'element-or-undefined', 'Promise.any': 'element-or-undefined',
};
import { ARRAY_VALUE_MUTATORS, LOCALE_READS, freshArray, unconditionalSite, readsOf, primitiveText, memberRow, freshRegexFlags, regexNeverAdvanced, incompleteType, onWritePath, writesThroughIncomplete, moduleRow } from '../library-rows.mjs';
import { reactHook, arrowOf, closureReads, captureKind, cellWrite } from '../react.mjs';
import { metadataCall, ownKeyTest, plainObjectTest } from '../decorators.mjs';
import { generatorReading, asyncGenerator, immediateGeneratorConsumer } from '../generators.mjs';
import { callsOpaqueSite, opaqueCallsForm, siteKey as callsSiteKey } from './opaque-calls.mjs'; // the opacity ladder for calls, members, syntax and callbacks (design/w1c-opaque-calls.md)
import { ASYNC_OPAQUE, asyncOpaqueSite } from '../opaque-async.mjs'; // the opacity ladder for async, promises and generators (design/w1d-opaque-async.md)
import { optionalCallShape } from '../lower.mjs';
import { lintFindings, lowerFile } from '../lower.mjs'; // the lint reads the lowering's record: one decision with the translator (design/admission-contract.md)
import { installsFunction, INSTALLS_FUNCTION_WHY, loneSurrogate, LONE_SURROGATE_WHY, nullPrototypeCreate, NULL_PROTOTYPE_WHY, valueAssignmentWhy, numberSpecial, nonemptyMathArgs } from '../lower.mjs'; // decisions taken once for the lint and the translator

const K = ts.SyntaxKind;
const TF = ts.TypeFlags;

// globals that are effects or nondeterminism: never externals
// version 3: an effect is a world transition, so I/O, the clock, randomness and the console are admitted as effects;
// what stays out is dynamic code and the prototype chain, which no transition models
const OBJECT_PROTOTYPE_FUNCTIONS = new Set(['getPrototypeOf', 'setPrototypeOf', 'create', 'defineProperty', 'defineProperties', 'getOwnPropertyDescriptor', 'getOwnPropertyDescriptors']);
const unparenX = (x) => { while (ts.isParenthesizedExpression(x)) x = x.expression; return x; };
const EFFECT_GLOBALS = {
  eval: 'dynamic-eval', Function: 'dynamic-eval', Reflect: 'prototype', Proxy: 'prototype',
};
const EFFECT_WORLD = new Set(['globalThis', 'global', 'Date', 'performance', 'console', 'process', 'window', 'document', 'fetch', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'setImmediate', 'clearImmediate', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'localStorage', 'sessionStorage', 'crypto', 'queueMicrotask', 'structuredClone', 'Object', 'Promise', 'Intl', 'TextEncoder', 'TextDecoder', 'URL', 'URLSearchParams', 'AbortController', 'Error', 'TypeError', 'RangeError', 'Symbol']);
// modules whose exports are effects by nature; everything else imported is an uninterpreted external
const EFFECT_MODULES = /^(node:.*|fs|fs\/promises|path|os|http|https|http2|net|dns|tls|child_process|cluster|worker_threads|process|stream|crypto|readline|zlib|util|events|timers|timers\/promises|axios|node-fetch|undici|got|ioredis|redis|pg|mysql2?|mongodb|mongoose|@prisma\/client|knex|typeorm|sequelize|nodemailer|ws|socket\.io|express|fastify|@nestjs\/.*|@aws-sdk\/.*|aws-sdk|@google-cloud\/.*|openai|@anthropic-ai\/.*|stripe|twilio)$/;
// pure library globals the translator models as externals (uninterpreted functions)
const PURE_GLOBALS = new Set(['String', 'Number', 'Boolean', 'Array', 'JSON', 'Buffer', 'Math', 'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'encodeURI', 'decodeURI', 'encodeURIComponent', 'decodeURIComponent', 'structuredClone', 'Set', 'Map', 'BigInt', ...EFFECT_WORLD]);
const ARRAY_METHODS = new Set(['map', 'filter', 'reduce', 'some', 'every', 'find', 'findIndex', 'includes', 'indexOf', 'slice', 'concat', 'join', 'flatMap', 'flat', 'at', 'push', 'sort', 'reverse', 'entries', 'keys', 'values', 'forEach']);
const NUMBER_METHODS = new Set(['toFixed', 'toString', 'toPrecision', 'toExponential']);
const STRING_METHODS = new Set(['includes', 'startsWith', 'endsWith', 'trim', 'trimStart', 'trimEnd', 'toLowerCase', 'toUpperCase', 'slice', 'substring', 'indexOf', 'lastIndexOf', 'split', 'replace', 'replaceAll', 'padStart', 'padEnd', 'charAt', 'charCodeAt', 'codePointAt', 'at', 'localeCompare', 'normalize', 'repeat', 'match', 'test', 'concat']);
const SET_METHODS = new Set(['has', 'add', 'delete', 'size', 'values', 'keys', 'entries', 'forEach', 'clear']);
const MAP_METHODS = new Set(['has', 'get', 'set', 'delete', 'size', 'values', 'keys', 'entries', 'forEach', 'clear']);

// these argument-only library operations can fail even on correctly typed inputs
export function mayFaultPure(n, checker, sf) {
  const f = (ts.isCallExpression(n) || ts.isNewExpression(n)) ? n.expression : null;
  if (!f) return false;
  if (ts.isNewExpression(n)) return ts.isIdentifier(f) && ['URL', 'RegExp'].includes(f.text) && originOf(checker, f, sf, null).kind === 'global';
  if (ts.isIdentifier(f)) return ['BigInt', 'encodeURI', 'encodeURIComponent', 'decodeURI', 'decodeURIComponent'].includes(f.text) && originOf(checker, f, sf, null).kind === 'global';
  return ts.isPropertyAccessExpression(f) && ts.isIdentifier(f.expression) && f.expression.text === 'JSON' && ['parse', 'stringify'].includes(f.name.text) && originOf(checker, f.expression, sf, null).kind === 'global';
}

// a lib or runtime global: a name every declaration of which lives in a default lib file or an @types package (navigator,
// getComputedStyle, AbortSignal, btoa, __dirname); its reads are world reads, its calls transitions. The names with their
// own reading (the tables above), `require` (a module loader) and a name only the project declares stay out.
const LIB_FILE = /[\\/](typescript[\\/]lib[\\/]lib\.[\w.-]+\.d\.ts|node_modules[\\/]@types[\\/].+\.d\.ts)$/;
const globalScope = (c) => !!c && (ts.isSourceFile(c) || (ts.isModuleBlock(c) && ts.isModuleDeclaration(c.parent) && !!(c.parent.flags & ts.NodeFlags.GlobalAugmentation)));
const globalDecl = (d) => globalScope(ts.isVariableDeclaration(d) ? d.parent?.parent?.parent : d.parent) && (ts.isVariableDeclaration(d) || ts.isFunctionDeclaration(d) || ts.isInterfaceDeclaration(d) || ts.isModuleDeclaration(d) || ts.isClassDeclaration(d) || ts.isTypeAliasDeclaration(d));
// A global the checkout does not declare at all (no lib names it, no @types package is installed: `console` without the
// dom lib, `process` without @types/node, `chrome` without @types/chrome) is the same world value: its type is the
// checker's error type, so it is read at Any, the opaque handle keyed by its name. Its meaning is the environment's, as
// a lib global's is; installing the declarations only gives it a type (w1e, design/w1e-opaque-this-globals.md). The
// names with a reading of their own keep it when they resolve; unresolved, no fact of the lib is assumed of them.
export function unresolvedGlobal(checker, n) {
  if (!n || !ts.isIdentifier(n) || broken('unresolved-global') || ['require', 'undefined', 'arguments', 'NaN', 'Infinity'].includes(n.text) || Object.hasOwn(EFFECT_GLOBALS, n.text)) return false;
  const p = n.parent;
  // a value read only: an expression the program evaluates (never a label, a type, a member or property name, a JSX
  // attribute name, a binding or a declared name), and a shorthand property's value
  if (!p || !(ts.isExpressionNode(n) || ts.isShorthandPropertyAssignment(p)) || ts.isPartOfTypeNode(n) || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p) || ts.isJsxAttribute(p) || ts.isQualifiedName(p) || ts.isHeritageClause(p) || ts.isExpressionWithTypeArguments(p) || (ts.isPropertyAccessExpression(p) && p.name === n) || ts.isPropertyAssignment(p) && p.name === n || ts.isBindingElement(p) || ts.isDeclaration(p) && p.name === n) return false;
  if (ts.isShorthandPropertyAssignment(p) ? checker.getShorthandAssignmentValueSymbol(p) : checker.getSymbolAtLocation(n)) return false;
  const t = checker.getTypeAtLocation(n);
  return !!(t.flags & ts.TypeFlags.Any) && t.intrinsicName === 'error';
}
export function libGlobalRoot(checker, n, sf, current) {
  if (unresolvedGlobal(checker, n)) return true;
  if (!n || !ts.isIdentifier(n) || ['require', 'undefined', 'arguments', 'NaN', 'Infinity'].includes(n.text) || PURE_GLOBALS.has(n.text) || Object.hasOwn(EFFECT_GLOBALS, n.text)) return false;
  const o = originOf(checker, n, sf, current);
  const decls = o.sym?.declarations ?? [];
  return o.kind === 'global' && decls.some((d) => ts.isVariableDeclaration(d) || ts.isFunctionDeclaration(d) || ts.isModuleDeclaration(d) || ts.isClassDeclaration(d)) && decls.every((d) => LIB_FILE.test(d.getSourceFile().fileName) && globalDecl(d));
}

// throwing units and their callers share the outcome channel; ordinary callees keep their reading
export function exceptionUnitsOf(sf, checker, units = topLevelFunctions(sf)) {
  const out = new Set();
  const byDecl = new Map([...units.values()].map((u) => [u.fn, u.name]));
  const edges = new Map([...units.keys()].map((name) => [name, new Set()]));
  for (const u of units.values()) {
    if (!u.body) continue;
    const walk = (n) => {
      if (ts.isFunctionLike(n) && !syncLoopCallback(n, checker)) return; // a synchronous array-method callback throws for its unit (stage 5 rank 20)
      if (ts.isThrowStatement(n) || ts.isTryStatement(n) || mayFaultPure(n, checker, sf)) out.add(u.name);
      if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
        const callee = byDecl.get(checker.getResolvedSignature(n)?.declaration);
        if (callee) edges.get(callee).add(u.name);
        { const f = n.expression; if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(f) && (f.name.text === 'call' || f.name.text === 'apply') && ts.isIdentifier(f.expression)) { const d = checker.getSymbolAtLocation(f.expression)?.valueDeclaration; const named = d && byDecl.get(d); if (named) edges.get(named).add(u.name); } } // `h.call(o, a)` / `h.apply(o, [a])` calls h here: its throw is this unit's
        if (syncLoopCall(n, checker)) for (const a of n.arguments) if (ts.isIdentifier(a)) { const d = checker.getSymbolAtLocation(a)?.valueDeclaration; const named = d && byDecl.get(d); if (named) edges.get(named).add(u.name); } // stage 5 rank 20: a throwing unit handed to an array method runs here, so its throw is this unit's
      }
      if (ts.isPropertyAccessExpression(n)) {
        const parent = n.parent;
        const assign = ts.isBinaryExpression(parent) && parent.left === n && parent.operatorToken.kind >= K.FirstAssignment && parent.operatorToken.kind <= K.LastAssignment;
        const update = (ts.isPrefixUnaryExpression(parent) || ts.isPostfixUnaryExpression(parent)) && [K.PlusPlusToken, K.MinusMinusToken].includes(parent.operator);
        for (const decl of checker.getSymbolAtLocation(n.name)?.declarations ?? []) {
          const reads = ts.isGetAccessorDeclaration(decl) && !(assign && parent.operatorToken.kind === K.EqualsToken);
          const writes = ts.isSetAccessorDeclaration(decl) && (assign || update);
          const callee = (reads || writes) && byDecl.get(decl);
          if (callee) edges.get(callee).add(u.name);
        }
      }
      ts.forEachChild(n, walk);
    };
    walk(u.body);
  }
  for (const name of out) for (const adjacent of edges.get(name)) out.add(adjacent);
  return out;
}

// a complex try retains its text-keyed transition; its callers are still admitted
export function opaqueExceptionTry(n, checker) {
  let opaque = false;
  const names = new Set();
  if (ts.isTryStatement(n)) {
    let fn = n.parent;
    while (fn && !ts.isFunctionLike(fn)) fn = fn.parent;
    const outside = (x) => {
      if (x === n || (ts.isFunctionLike(x) && x !== fn)) return;
      if ((ts.isParameter(x) || ts.isVariableDeclaration(x) || ts.isBindingElement(x)) && ts.isIdentifier(x.name)) names.add(x.name.text);
      ts.forEachChild(x, outside);
    };
    if (fn) outside(fn);
  }
  const hasCall = (x) => { let found = false; const w = (a) => { if (ts.isCallExpression(a) || ts.isNewExpression(a) || ts.isAwaitExpression(a) || (ts.isPropertyAccessExpression(a) && a.expression.kind === K.ThisKeyword)) found = true; ts.forEachChild(a, w); }; w(x); return found; };
  const walk = (x) => {
    if (opaque) return;
    if (ts.isIterationStatement(x, false) || ts.isFunctionLike(x)) { opaque = true; return; }
    if (ts.isCallExpression(x)) {
      const f = x.expression;
      if (ts.isPropertyAccessExpression(f) && ['map', 'flatMap', 'filter', 'reduce', 'forEach', 'some', 'every', 'find', 'findIndex', 'sort'].includes(f.name.text) && x.arguments.length) opaque = true;
      const d = checker.getResolvedSignature(x)?.declaration;
      if (d && (ts.isFunctionTypeNode(d) || ts.isCallSignatureDeclaration(d))) opaque = true;
    }
    if ((ts.isVariableDeclaration(x) || ts.isBindingElement(x)) && ts.isIdentifier(x.name)) {
      if (names.has(x.name.text)) opaque = true;
      names.add(x.name.text);
    }
    if ((ts.isConditionalExpression(x) && hasCall(x)) ||
        (ts.isBinaryExpression(x) && [K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken, K.QuestionQuestionEqualsToken, K.BarBarEqualsToken, K.AmpersandAmpersandEqualsToken].includes(x.operatorToken.kind) && hasCall(x)) ||
        (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && x.expression.questionDotToken && x.arguments.some(hasCall)) ||
        ((ts.isSwitchStatement(x) || ts.isCaseClause(x)) && hasCall(x.expression)) ||
        (ts.isBindingElement(x) && x.initializer && hasCall(x.initializer))) opaque = true;
    if (n.finallyBlock && ts.isReturnStatement(x) && x.expression) {
      const t = checker.getTypeAtLocation(x.expression);
      const parts = t.isUnion() ? t.types : [t];
      if (!parts.every((p) => p.flags & (TF.StringLike | TF.NumberLike | TF.BooleanLike | TF.BigIntLike | TF.Null | TF.Undefined | TF.Void | TF.Never))) opaque = true;
    }
    ts.forEachChild(x, walk);
  };
  walk(n);
  return opaque;
}

// a delete in the body of `for (const k in o)` that may remove a key of o other than the current one, or a call of a
// same-file function that deletes and is handed o itself or reads o from outside its own body: the loop then skips the
// deleted key, while the reading holds the keys o had when the loop started. `delete o[k]` of the current key of a
// const k leaves the rest as they were; an element of o handed to a call is another object.
function forInDelete(s, checker, sf) {
  const root = (x) => { x = unparen(x); while (ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x) || ts.isNonNullExpression(x)) x = unparen(x.expression); return x; };
  const r = root(s.expression);
  const sym = ts.isIdentifier(r) ? checker.getSymbolAtLocation(r) : null;
  if (!sym) return null;
  const same = (x) => ts.isIdentifier(x) && checker.getSymbolAtLocation(x) === sym;
  const k = s.initializer.declarations[0].name;
  const kSym = (s.initializer.flags & ts.NodeFlags.Const) ? checker.getSymbolAtLocation(k) : null;
  const sameFileFn = (f) => { f = unparen(f); const d = ts.isIdentifier(f) ? checker.getSymbolAtLocation(f)?.valueDeclaration : null; return d && d.getSourceFile() === sf && (ts.isFunctionDeclaration(d) || (ts.isVariableDeclaration(d) && !!d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer)))) ? d : null; };
  const some = (node, test) => { let found = false; const w2 = (x) => { if (test(x)) found = true; if (!found) ts.forEachChild(x, w2); }; w2(node); return found; };
  const xDecl = sym.valueDeclaration;
  const deletingCall = (call) => {
    const d = sameFileFn(call.expression);
    if (!d || !some(d, ts.isDeleteExpression)) return false;
    if (call.arguments.some((a) => same(unparen(a)))) return true; // o itself, handed over
    const own = !!xDecl && xDecl.pos >= d.pos && xDecl.end <= d.end; // o declared inside the callee: a recursive call's own local
    return !own && some(d, same); // o read from outside the callee's body
  };
  let hit = null;
  const w = (x) => {
    if (hit) return;
    if (ts.isDeleteExpression(x)) {
      const t = unparen(x.expression);
      if ((ts.isElementAccessExpression(t) || ts.isPropertyAccessExpression(t)) && same(root(t))) {
        const current = !!kSym && ts.isElementAccessExpression(t) && same(unparen(t.expression)) && ts.isIdentifier(unparen(t.argumentExpression)) && checker.getSymbolAtLocation(unparen(t.argumentExpression)) === kSym;
        if (!current) hit = x;
      }
    }
    if (!hit && ts.isCallExpression(x) && deletingCall(x)) hit = x;
    if (!hit) ts.forEachChild(x, w);
  };
  w(s.statement);
  return hit;
}

// the lint's findings: the lowering's record of the file (lower.mjs), whose first phase is admissionFindings below and whose
// last is the translator's reading of every unit it admitted, so a unit the translator refuses is never advised as admitted
// ----- the opaque column (W1, the opacity ladder; translate/opaque.mjs, design/w1a-opaque-mutation.md) -----
// How a finding of a rule is graded instead of refused, one row per rule; a rule with no row is `none`:
//   block       the unit's body from the first statement that holds the finding or may touch a reference to its end is
//               one opaque step (opaque.mjs blockStart)
//   statement   the smallest enclosing statement is one opaque step
//   expression  the expression is one opaque value
//   none        a refusal (by design, or until a lane reads it)
// A graded finding keeps its rule and its message and carries `opaque: <grade>`; the lowering (lower.mjs) lets the
// translator decide: the unit enters when the translator emits the step, else the finding refuses it as before. Each W1
// lane fills the rows of its own family only.
export const OPAQUE_ROWS = {
  // w1a-opaque-mutation: the mutation family (subset.md "What is refused")
  'alias-mutation': 'block',
  'closure-mutation': 'block',
  'in-place-mutation': 'block',
  'index-assign': 'block',
  'mutator-value': 'block',
  'object-method-capture': 'block',
  'object-method-mutation': 'block',
  'opaque-mutation': 'block',
  'param-assign': 'block',
  'param-mutation': 'block',
  'property-assign': 'block',
  'receiver-mutation': 'block',
  'receiver-write': 'block',
  // w1g-opaque-handed (design/w1g-opaque-handed.md): each graded slot is one opaque value at the finding's own span, read
  // by the translator; the slots these rules still find are refusals (an expression row makes no block site)
  'read-after-call': 'expression', // a handed object read after the call: ext_now_<T>(wld, x), the handle as the world holds it
  'copied-argument': 'expression', // a new object of existing parts handed to the outside: handed_fresh_<skeleton>_<T>(v, k)
  'type-assertion': 'expression', // a value whose type nothing checked, handed to the outside as it is: ext_<from>_as_<to>(v)
  // w1b-opaque-statements: the statement and expression family (design/w1b-opaque-statements.md); the envelope of each
  // (whether its value can leave the model) is translate/opaque-statements.mjs ENVELOPE
  'assignment-expression': 'statement',
  'bare-return': 'statement',
  'bitwise': 'statement',
  'collection-iterator': 'statement',
  'destructuring': 'statement',
  'division': 'statement',
  'for-in': 'statement',
  'for-of-non-array': 'statement',
  'label': 'statement',
  'loose-equality': 'statement',
  'math-empty': 'statement',
  'mixed-types': 'statement',
  'number-special': 'statement',
  'param-form': 'statement',
  'record-rest': 'statement',
  'reference-key': 'statement',
  'spread': 'statement',
  'string-code-unit': 'statement',
  'string-order': 'statement',
  'template': 'statement',
  'unary-coercion': 'statement',
  'uninitialised': 'statement',
  'update-expression': 'statement',
  // no rule to grade: comma and switch-fallthrough (no lint rule or translator refusal names them: the comma and the
  // fall-through are read, subset.md "Operators as values", "Control"). By design none: break-continue (the jump has no
  // loop or switch around it in its function, so a step has no control result to give it), loop-form (a loop with no
  // measure: an opaque reading would hide the missing measure)
  // w1d-opaque-async: the async family, the construct the finding names (opaque-async.mjs ASYNC_OPAQUE; promise-thenable,
  // promise-all-order and the generator rules stay none, each with its reason there)
  'async': 'expression',
  'async-callback': 'expression',
  'async-predicate': 'expression',
  'async-reduce': 'expression',
  'generator-use': 'expression',
  'promise': 'expression',
  'promise-executor': 'expression',
  'promise-executor-escape': 'expression',
  'promise-handler': 'expression',
  'promise-pending': 'expression',
  'promise-unsettled': 'expression',
};
export const OPAQUE_GRADES = new Set(['block', 'statement', 'expression', 'none']);
for (const [rule, g] of Object.entries(OPAQUE_ROWS)) if (!OPAQUE_GRADES.has(g)) throw new Error(`lint: opaque row ${rule}: ${g} is not a grade`);
export const opaqueGrade = (rule) => OPAQUE_ROWS[rule] ?? 'none';
// the statement family's envelope (design/w1b-opaque-statements.md), one row per rule it grades `statement`: `value` when
// every value the construct can make is a value of the model, `boundary` when it can make one outside it (an astral
// string, NaN or an infinity, a fraction in an integer file, a key compared by reference, a used-up iterator): a
// boundary step may write only the world, else its unit joins the value boundary (translate.mjs numericOpaque)
const BOUNDARY_RULES = new Set(['collection-iterator', 'division', 'math-empty', 'number-special', 'reference-key', 'string-code-unit', 'unary-coercion']);
export const OPAQUE_ENVELOPE = Object.freeze(Object.fromEntries(Object.entries(OPAQUE_ROWS).filter(([, g]) => g === 'statement').map(([r]) => [r, BOUNDARY_RULES.has(r) ? 'boundary' : 'value'])));
for (const r of BOUNDARY_RULES) if (OPAQUE_ENVELOPE[r] !== 'boundary') throw new Error(`lint: boundary rule ${r} is not graded statement`);
for (const [rule, c] of Object.entries(ASYNC_OPAQUE)) if (opaqueGrade(rule) !== c.form) throw new Error(`lint: opaque row ${rule}: ${opaqueGrade(rule)}, opaque-async.mjs says ${c.form}`); // one decision per rule

// the lint's calls and the spans they read in this process (the suite's checks that pr.mjs lints only the units it keeps,
// in one call: tests/w9f-n8n-gate.mjs)
export const lintStats = { calls: 0, spans: 0 };
export function lintFile(file, ranges = null, opts = {}) { lintStats.calls++; lintStats.spans += ranges ? ranges.length : 1; return lintFindings(file, ranges, opts); }
export function admissionFindings(file, ranges = null, opts = {}) {
  // opts.loaded: a {sf, checker, diagnostics} already built (a census shares one program across a project)
  const given = opts.loaded ?? loadProgram(file, { project: opts.project ?? true });
  const { sf, checker, diagnostics, program } = normaliseApplyCalls(given); // an exact apply/call is read as the direct call (common.mjs applyCall)
  const ownText = given.sf.text; // what the owner wrote: a finding quotes it at its written positions (writtenOffset: the normalised text keeps its length but where a `var` is hoisted, var-scope.mjs)
  const out = [];
  const units = topLevelFunctions(sf);
  const callbackInputs = new Map([...units.values()].filter(u => u.form === 'callback').map(u => [u.node, callbackEnvironment(checker, u)]));
  const originOf = (checker, id, sf, node) => {
    const o = sourceOriginOf(checker, id, sf, node);
    return callbackInputs.get(node)?.some(c => c.decl === o.decl) ? { ...o, kind: 'local' } : o;
  };
  const unitByNode = new Map([...units.values()].map(u => [u.node, u]));
  // an optional call `f?.(x)` (or `p.f?.(x)`) in a callback unit whose callee `f` (or root `p`) is one of the callback's captured inputs: the input is
  // the callback's own parameter (callbackEnvironment), as a plain call `f(x)` reads it, so optionalCallShape (lower.mjs,
  // which reads locality through common.mjs originOf) is given the function that declares `f` as the scope its locality
  // is read against (design/top-blockers.md, callbacks-function-values)
  const optionalScope = (call, node) => {
    let f = call.expression; // the callee, or the root name of its record path (`p.onDone?.(x)`, `p.cbs.done?.(x)`)
    while (ts.isPropertyAccessExpression(f) && !f.questionDotToken) f = f.expression;
    if (!node || !ts.isIdentifier(f)) return node;
    const o = sourceOriginOf(checker, f, sf, node);
    if (!o.decl || !callbackInputs.get(node)?.some((c) => c.decl === o.decl && !c.mutable)) return node;
    let p = o.decl; while (p && !ts.isFunctionLike(p)) p = p.parent;
    return p ?? node;
  };
  const exceptionUnits = exceptionUnitsOf(sf, checker, units);
  const generators = generatorReading(checker, sf, units);
  let current = null; // current unit's declaration statement, for locality tests
  let currentFn = null;
  // read-after-call (common.mjs readAfterCall, one decision with the translator): the lint's own readings are a subset
  // of the translator's, so it never refuses a unit the translator reads; a call is a method of an any or unknown
  // value, a call of a function-valued parameter or an await; a member of a class instance is read through the world
  const rafHooks = {
    effect: (n) => { if (ts.isAwaitExpression(n)) return true; if (!ts.isCallExpression(n)) return false; const f = n.expression; if ((ts.isPropertyAccessExpression(f) || ts.isElementAccessExpression(f)) && nonNull(tOf(f.expression)).some(isAny)) return true; if (ts.isIdentifier(f)) { const d = checker.getSymbolAtLocation(f)?.valueDeclaration; return !!d && ts.isParameter(d); } return false; },
    typeOf: (n) => tOf(n),
    worldRead: (m) => { const t = tOf(m.expression); return !!t && nonNull(t).some((x) => !!x.symbol && !!(x.symbol.flags & ts.SymbolFlags.Class)); },
    worldName: (x) => ts.isIdentifier(x) && !!moduleState(checker, x, sf),
    quiet: (n) => !!reactHook(checker, n) || /^Promise\.(resolve|reject|all|allSettled|race|any)$/.test(n.expression?.getText?.(sf) ?? ''),
    deferred: (q) => /^use(Layout|Insertion)?Effect$/.test(reactHook(checker, q) ?? ''),
    opaque: (st) => ts.isTryStatement(st) || ts.isSwitchStatement(st) || ts.isLabeledStatement(st) || ts.isIterationStatement(st, false) || callsRecs.some((r) => callsSiteOf(r)?.stmt === st), rebinds: (st) => callsRecs.some((r) => callsSiteOf(r)?.stmt === st), // weaker than the translator's own test: never more refusals; an opaque site's statement is one step (lint/opaque-calls.mjs), as the translator reads it
    freshAlone: (a) => { let e = a; while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e)) e = e.expression; if (ts.isIdentifier(e)) { const d = checker.getSymbolAtLocation(e)?.valueDeclaration; e = d && ts.isVariableDeclaration(d) && d.initializer ? d.initializer : e; while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e)) e = e.expression; } return ts.isObjectLiteralExpression(e) || ts.isArrayLiteralExpression(e); },
  };
  const readAfter = (u) => { if (!u?.fn?.body) return; const rc = readAfterCall(checker, sf, u, rafHooks); if (rc) v(rc.node, 'read-after-call', rc.message); };
  let currentClass = null; // the class whose method is being checked; `this` is its receiver
  let objectMethod = null;
  let literalUnit = null; // the member of a module literal being checked as a unit: `this` is that literal (design/exported-units.md)
  let thisParam = null; // the current free function's declared `this` parameter: its receiver operand, written and read like any parameter
  const RECEIVER_WRITE = 'a write through the declared `this` of a free function rebuilds a nonoptional data record; a class, array, dictionary or optional receiver (or a container on the path) has no such value: take the value as a parameter and return the new one';
  let forEachDepth = 0; // inside a forEach callback read as a loop body: a `return` ends one step
  const indexedForEach = []; // the forEach statements with an index read as their loop: advice only (opts.advisory), the converter's counted for
  let switchDepth = 0;
  let loopDepth = 0;
  const promiseCallbacks = new Set(); // inline promise bodies have their own fault channel
  const callbackStack = []; // the arrow functions being checked, innermost last
  const aliasLocals = new Set(); // declarations of locals bound to another name's object (an alias): never mutated here
  const aliasCalls = new Map(); // alias declarations bound to a call's result or a loop element -> what they hold, for the message
  const aliasMsg = (name, decl, tail = true) => aliasCalls.has(decl) ? `\`${name}\` holds ${aliasCalls.get(decl)}, which may be a field, a parameter, an element or a module object under another name; copy it (return a copy from a same-file callee), or change that object through its own name` : `\`${name}\` is another name for a value this function was handed${tail ? '; change it through that name, or copy it first' : ''}`;
  const MUT_NAMES = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'set', 'add', 'delete', 'clear', 'fill', 'copyWithin']);
  // the receiver rules of a literal method, one node `x` (target: what it assigns, if anything) inside a method of the
  // literal `e`: `this` is read only as a direct scalar data field or a sibling method, and never written. One reading for
  // a method of a local literal and for a unit of a module literal (design/exported-units.md)
  const literalThisRules = (x, target, e) => {
    const rootOf = (y) => { while (ts.isPropertyAccessExpression(y) || ts.isElementAccessExpression(y) || ts.isParenthesizedExpression(y)) y = y.expression; return y; };
    const sibling = (name) => e.properties.some((q) => ts.isMethodDeclaration(q) && q.name?.text === name);
    if (ts.isPropertyAccessExpression(x) && x.expression.kind === K.ThisKeyword && !nonNull(tOf(x)).every(isPrim) && !sibling(x.name.text)) v(x, 'object-method-mutation', 'literal this reads scalar fields; reference-valued receiver state needs a class');
    if (x.kind === K.ThisKeyword && !(x.parent && ts.isPropertyAccessExpression(x.parent) && x.parent.expression === x)) v(x, 'object-method-mutation', 'keep literal this as a direct data-field read; use a class for aliases or rebinding');
    if (target && rootOf(target).kind === K.ThisKeyword) v(target, 'object-method-mutation', 'literal method fields are immutable; use a class for mutable receiver state');
    if (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && MUT_NAMES.has(x.expression.name.text) && rootOf(x.expression.expression).kind === K.ThisKeyword && !(x.expression.expression.kind === K.ThisKeyword && sibling(x.expression.name.text))) v(x, 'object-method-mutation', 'literal method fields are immutable; use a class for mutable receiver state'); // `this.add(x)` naming a sibling method is a call of it, not a mutator on a field
  };
  const handedCallbacks = new Set(); // stage 5 rank 20: arrows handed to an outside call (opaque values)
  const loopCallbacks = new Set(); // stage 5 rank 19: an array-method callback read as a loop body (the array method runs it once per element, in order, before returning): a cell declared outside it is the loop's state, owned by the enclosing function
  const ownedHere = (decl) => { let i = callbackStack.length - 1; while (i >= 0 && loopCallbacks.has(callbackStack[i])) i--; const cb = i >= 0 ? callbackStack[i] : null; return !cb || (decl && decl.pos >= cb.pos && decl.end <= cb.end); };
  // the Rules of React, as refusals: a unit that calls a hook is a render function (a component or a custom hook)
  const unitUsesHooks = () => { if (!currentFn?.body) return false; let found = false; const w = (n) => { if (found) return; if (ts.isCallExpression(n) && reactHook(checker, n)) { found = true; return; } ts.forEachChild(n, w); }; w(currentFn.body); return found; };
  const hasReturn = (n) => { let found = false; const w = (x) => { if (found) return; if (ts.isReturnStatement(x)) { found = true; return; } if (ts.isFunctionLike(x)) return; ts.forEachChild(x, w); }; w(n); return found; };
  // a hook call under a branch, a loop, a logical operator, a nested function, or after an earlier return of the render
  const hookOutOfOrder = (e) => {
    if (!currentFn?.body || !ts.isBlock(currentFn.body)) return false;
    let top = e; while (top.parent && top.parent !== currentFn.body) { const p = top.parent; if (ts.isIfStatement(p) || ts.isConditionalExpression(p) || ts.isForStatement(p) || ts.isForOfStatement(p) || ts.isForInStatement(p) || ts.isWhileStatement(p) || ts.isDoStatement(p) || ts.isSwitchStatement(p) || ts.isCatchClause(p) || ts.isArrowFunction(p) || ts.isFunctionExpression(p) || ts.isFunctionDeclaration(p) || (ts.isBinaryExpression(p) && [K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken].includes(p.operatorToken.kind)) || (ts.isCallExpression(p) && p.questionDotToken)) return true; top = p; }
    for (const st of currentFn.body.statements) { if (st === top) break; if (ts.isReturnStatement(st) || ts.isThrowStatement(st) || (ts.isIfStatement(st) && hasReturn(st))) return true; }
    return false;
  };

  const enclosingOpaqueTry = (n) => {
    for (let p = n.parent; p; p = p.parent) if (ts.isTryStatement(p) && opaqueExceptionTry(p, checker)) return true;
    return false;
  };

  // the Object functions that reach the prototype chain or the property descriptors have no reading (research element 17: a prototype read reached PASS-bounded);
  // Object.assign writes into its first argument while the value reading returns a fresh record and leaves the target unchanged (research element 16); a fresh literal target is a copy and keeps its reading
  const objectCallRefusal = (e, r, name) => {
    if (!(ts.isIdentifier(r) && r.text === 'Object')) return null;
    if (nullPrototypeCreate(checker, e, sf, current)) return v(e, 'prototype', NULL_PROTOTYPE_WHY); // one decision with the translator (lower.mjs)
    if (OBJECT_PROTOTYPE_FUNCTIONS.has(name)) return v(e, 'prototype', `\`Object.${name}\` reaches the prototype chain or the property descriptors; no transition models it`);
    if (name === 'freeze' || name === 'seal' || name === 'preventExtensions') return v(e, 'freeze', `\`Object.${name}\` makes a later write throw in strict code; the value reading has no fault for that write, so no transition models it yet`);
    if (name === 'assign' && !(e.arguments[0] && ts.isObjectLiteralExpression(unparenX(e.arguments[0])))) return v(e, 'assign-target', '`Object.assign` writes into its first argument; pass a fresh literal `{}` as the target or spread the sources into a new object');
    if (name === 'assign') for (const s of e.arguments.slice(1)) { const cs = copySource(checker, s); const why = cs.kind === 'refuse' ? cs.why : null; if (why) return v(e, 'spread-source', `\`Object.assign\` onto a literal copies every own key of \`${s.getText(sf).slice(0, 40)}\`: ${why}; the call is read as a function of its arguments' values, which hold declared fields alone, so write the copy as a spread \`{ ...x }\` (escape spread_source)`); } // the spread's twin: one test (common.mjs copySourceWhy)
    return null;
  };
  // site: the label of the advised rewrite as decided at this site ({ label, precondition }), for the rules that decide it
  const v = (node, rule, msg, site) => {
    const pos = node.getStart(sf), end = node.getEnd();
    out.push({ file, line: lineOf(sf, pos), col: colOf(sf, pos), endLine: lineOf(sf, end), endCol: colOf(sf, end), rule, msg, ...(unitByNode.has(current) ? { unit: unitByNode.get(current).name } : {}), text: ownText.slice(writtenOffset(sf, pos), writtenOffset(sf, end)).slice(0, 200), ...(site ? { site } : {}), ...(opaqueGrade(rule) !== 'none' ? { opaque: opaqueGrade(rule) } : {}) });
    if (opaqueCallsForm(rule)) { const rec = { node, fn: currentFn ?? unitFnOf(node), rule }; callsAt.set(out[out.length - 1], rec); callsRecs.push(rec); } // decided when the walk ends
    if (ASYNC_OPAQUE[rule]) asyncAt.set(out[out.length - 1], { node, fn: currentFn }); // decided when the walk ends (asyncOpaqueSite)
  };
  // a `var` the lowering left as written (var-scope.mjs: every other one is read with its own scope, hoisted, one binding
  // per function): the refusal says which rule of JavaScript's lean does not state (design/w9cn2-var-hoisting.md)
  const varRefusal = (list) => { const k = varReading(sf)?.kept.find((x) => x.at === writtenOffset(sf, list.getStart(sf))); return `\`var\` is outside the subset here: ${k ? k.why : 'it is in a namespace block or a form the hoisted reading does not cover'}; use let or const`; };
  const asyncAt = new WeakMap(); // a finding of the async family -> where it was raised
  const callsAt = new WeakMap(); // a finding of a rule the calls column grades -> where it was raised (lint/opaque-calls.mjs)
  const callsRecs = []; // the same records, in order: the site statements so far (callsSiteOf), for the read-after-call reading
  const callsSiteOf = (rec) => { if (!('site' in rec)) rec.site = callsOpaqueSite(checker, rec.rule, rec.node, rec.fn); return rec.site; };
  // the function of the unit a node sits in, for a finding raised outside the walk of a unit (the finally gate): the
  // innermost enclosing function that is a unit's own
  const unitFns = new Set([...units.values()].map((u) => u.fn).filter(Boolean));
  const unitFnOf = (n) => { for (let p = n; p; p = p.parent) if (unitFns.has(p)) return p; return null; };
  // eqeqeq: `==` is `===` when one side is `typeof x` against a string literal, both sides are literals of one primitive
  // type, or both operands have one static primitive type (a type parameter through its constraint) with no null or
  // undefined: the coercion table's identity row, where the translator writes == and === alike
  const litKind = (x) => { x = unparenX(x); if (ts.isPrefixUnaryExpression(x) && x.operator === K.MinusToken) x = x.operand; return ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x) ? 'string' : ts.isNumericLiteral(x) ? 'number' : (x.kind === K.TrueKeyword || x.kind === K.FalseKeyword) ? 'boolean' : null; };
  const eqKind = (t) => {
    const c = t.flags & TF.TypeParameter ? checker.getBaseConstraintOfType(t) : t;
    if (!c) return null;
    const kinds = new Set((c.flags & TF.Union ? c.types : [c]).map((x) => (x.flags & (TF.BigIntLike | TF.Null | TF.Undefined | TF.Void | TF.Any | TF.Unknown)) ? null : x.flags & TF.NumberLike ? 'number' : x.flags & TF.StringLike ? 'string' : x.flags & TF.BooleanLike ? 'boolean' : null));
    return kinds.size === 1 && !kinds.has(null) ? [...kinds][0] : null;
  };
  const eqeqeqSite = (e) => {
    const l = unparenX(e.left), r = unparenX(e.right);
    const typeofLit = (a, b) => ts.isTypeOfExpression(a) && litKind(b) === 'string';
    const proved = typeofLit(l, r) || typeofLit(r, l) || (!!litKind(l) && litKind(l) === litKind(r)) || (!!eqKind(tOf(l)) && eqKind(tOf(l)) === eqKind(tOf(r)));
    return proved ? { label: 'proved' } : { label: 'conditional', precondition: ADVICE['loose-equality'].precondition };
  };
  // no-useless-call: `f.bind(r, a)(b)` is `f(a, b)` when f is a same-file function with no `this` token (its parameters
  // included) and r is undefined, null or this; a bound value that is held, not called at once, differs from any
  // rewrite in identity, name, length and `new`
  const uselessCallSite = (e, u) => {
    let hasThis = false;
    const w = (x) => { if (hasThis) return; if (x.kind === K.ThisKeyword || (ts.isParameter(x) && ts.isIdentifier(x.name) && x.name.text === 'this')) { hasThis = true; return; } ts.forEachChild(x, w); };
    if (u?.fn) w(u.fn);
    const r = e.arguments[0] && unparenX(e.arguments[0]);
    const unused = !r || r.kind === K.NullKeyword || r.kind === K.ThisKeyword || (ts.isIdentifier(r) && r.text === 'undefined' && declOf(r).kind === 'global');
    let use = e; while (use.parent && ts.isParenthesizedExpression(use.parent)) use = use.parent;
    const calledAtOnce = !!use.parent && ts.isCallExpression(use.parent) && use.parent.expression === use;
    return { label: u?.fn && !hasThis && unused && calledAtOnce ? 'proved' : 'migration' };
  };
  // prefer-rest-params: `arguments` becomes `...args` when every use in its function (arrows inside included) is
  // `arguments.length` or `arguments[<integer literal>]` read as a value, and no parameter is reassigned (a sloppy-mode
  // `arguments` slot aliases its parameter; a rest array never does)
  const restParamsSite = (id) => {
    let fn = id.parent; while (fn && !(ts.isFunctionLike(fn) && !ts.isArrowFunction(fn))) fn = fn.parent;
    if (!fn?.body) return { label: 'migration' };
    const params = new Set(fn.parameters.flatMap((p) => ts.isIdentifier(p.name) ? [p.name.text] : []));
    const target = (x) => { const p = x.parent; return (ts.isBinaryExpression(p) && p.left === x && p.operatorToken.kind >= K.FirstAssignment && p.operatorToken.kind <= K.LastAssignment) || ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && [K.PlusPlusToken, K.MinusMinusToken].includes(p.operator)) || ts.isDeleteExpression(p); };
    let ok = true;
    const w = (x) => {
      if (!ok || (ts.isFunctionLike(x) && !ts.isArrowFunction(x))) return;
      if (ts.isIdentifier(x) && x.text === 'arguments' && !(x.parent && ts.isPropertyAccessExpression(x.parent) && x.parent.name === x)) {
        const p = x.parent;
        const length = ts.isPropertyAccessExpression(p) && p.expression === x && p.name.text === 'length';
        const index = ts.isElementAccessExpression(p) && p.expression === x && ts.isNumericLiteral(p.argumentExpression) && Number.isInteger(Number(p.argumentExpression.text));
        if (!(length || index) || target(p)) ok = false;
      }
      if (ts.isIdentifier(x) && params.has(x.text) && target(x)) ok = false;
      ts.forEachChild(x, w);
    };
    w(fn.body);
    return { label: ok ? 'proved' : 'migration' };
  };
  const tOf = (n) => checker.getTypeAtLocation(n);
  const asInstance = (t) => ((t.flags & TF.TypeParameter) && t.isThisType ? checker.getBaseConstraintOfType(t) ?? t : t); // the polymorphic `this` of a class read as its constraint, the instance type (design/types-inventory.md, form 4)
  const localMethodLiteral = (t) => { const obj = methodLiteralOf(checker, t); return obj?.getSourceFile() === sf ? obj : null; };
  const methodLiteralPath = (n) => { for (;;) { if (localMethodLiteral(tOf(n))) return true; if (!(ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isParenthesizedExpression(n))) return false; n = n.expression; } };
  const fileReal = fileUsesReals(sf); // a real file: `/` is real division, the translator's numbers are reals
  // a union of literals ("" | "-") is as much a string as `string` is
  const isStr = (t) => !!(t.flags & TF.StringLike) || (!!(t.flags & TF.Union) && t.types.length > 0 && t.types.every((x) => x.flags & TF.StringLike));
  const isNum = (t) => !!(t.flags & (TF.NumberLike | TF.BigIntLike)) || (!!(t.flags & TF.Union) && t.types.length > 0 && t.types.every((x) => x.flags & (TF.NumberLike | TF.BigIntLike)));
  const numberOnly = (t) => (t.flags & TF.Union ? t.types : [t]).every((x) => !!(x.flags & TF.NumberLike));
  const isSetT = (t) => t.symbol?.name === 'Set' || t.symbol?.name === 'ReadonlySet';
  const isMapT = (t) => t.symbol?.name === 'Map' || t.symbol?.name === 'ReadonlyMap';
  const isPromiseT = (t) => t.symbol?.name === 'Promise';
  const isAny = (t) => !!(t.flags & (TF.Any | TF.Unknown));
  const isRecordish = (t) => !!(t.flags & (TF.Object | TF.Intersection)) && !isArrayLike(checker, t) && !isSetT(t) && !isMapT(t) && !isPromiseT(t);
  const hasStringIndex = (t) => !!(t.flags & TF.Object) && !!checker.getIndexInfoOfType(t, ts.IndexKind.String);
  const nonNull = (t) => (t.flags & TF.Union ? t.types.filter((x) => !(x.flags & (TF.Undefined | TF.Null))) : [t]);
  // a computed key in a literal whose type has declared keys: why it is refused, or null when the translator reads it as a
  // case split over the key's literal members (one member names the field outright)
  // the record type the translator builds a literal as (translate.mjs objectLit recT): the spread's type when the first
  // property is a spread, else the contextual type without its absent members, else (a union, a non-object) the literal's own type
  const literalRecordType = (lit) => {
    const first = lit.properties[0];
    const ctx = checker.getContextualType(lit);
    let rt = first && ts.isSpreadAssignment(first) ? tOf(first.expression) : ctx ? (nonNull(ctx).length === 1 ? nonNull(ctx)[0] : ctx) : null;
    if (!rt || !(rt.flags & (TF.Object | TF.Intersection))) rt = tOf(lit);
    return rt;
  };
  const literalKeyWhy = (p, lt, lit) => {
    const parts = nonNull(lt);
    if (parts.length !== 1 || !(parts[0].flags & (TF.Object | TF.Intersection))) return `narrow the literal (${checker.typeToString(lt)}) to one record type before a computed key`;
    let keyCall = false; const visitKey = (x) => { if (ts.isCallExpression(x) || ts.isNewExpression(x)) keyCall = true; ts.forEachChild(x, visitKey); }; visitKey(p.name.expression);
    if (keyCall) return 'bind the computed key before the literal; a key call may mutate its receiver';
    const ks = nonNull(tOf(p.name.expression));
    if (!ks.length || !ks.every((t) => t.flags & (TF.StringLiteral | TF.NumberLiteral))) return 'a computed key on a record with declared keys is a literal or a union of literals; give the literal a Record<string, T> type for an open key';
    const names = ks.map((t) => String(t.value));
    if (names.some((k) => ['constructor', 'prototype', '__proto__'].includes(k))) return 'this computed key reaches the prototype chain; name a declared data field';
    const missing = names.filter((k) => !checker.getPropertyOfType(parts[0], k));
    if (missing.length) return `key ${missing.map((k) => JSON.stringify(k)).join(', ')} is not declared on ${checker.typeToString(lt)}`;
    if (lit.properties.some((q) => ts.isMethodDeclaration(q) || ts.isGetAccessorDeclaration(q) || ts.isSetAccessorDeclaration(q))) return 'a computed key needs a data-only literal; use a class for methods';
    const fts = [...new Set(names.map((k) => checker.typeToString(checker.getTypeOfSymbolAtLocation(checker.getPropertyOfType(parts[0], k), p))))];
    if (fts.length > 1) return `the fields of the key union have different types (${fts.join(', ')}); write one literal per key`;
    return null;
  };
  // a type that may hold undefined (void, undefined, any, unknown, or a union with one of them): a default on a value of it may apply
  const typeAdmitsUndefined = (t) => !!(t.flags & (TF.Void | TF.Undefined | TF.Any | TF.Unknown)) || (!!(t.flags & TF.Union) && t.types.some((x) => !!(x.flags & (TF.Void | TF.Undefined | TF.Any | TF.Unknown))));
  // stage 5 rank 13: why an effectful callback's parameter stays out, or null. The element parameter may be an object or
  // array pattern without a rest element (the loop binds it from the element as `for (const { id } of xs)` does), and
  // may carry a default only when the element type never holds undefined (the default then never applies and the
  // reading is the element itself); a rest parameter, an optional marker, a nested rest, or a default the element may
  // take stays refused. The index and reduce's accumulator are plain names.
  const effectfulParamWhy = (p, isElement, method) => {
    if (p.dotDotDotToken) return `a rest parameter of the ${method} callback is outside the subset; name the element`;
    if (p.questionToken) return `an optional parameter of the ${method} callback is outside the subset`;
    if (!isElement) return ts.isIdentifier(p.name) && !p.initializer ? null : `the ${method === 'reduce' ? 'accumulator' : 'index'} of the ${method} callback is a plain name`;
    if (p.initializer && typeAdmitsUndefined(tOf(p.name))) return `a default on the ${method} callback's element applies when the element is undefined; the element type admits it, so the default is not read: destructure with the default inside the pattern, or narrow the array`;
    if (ts.isIdentifier(p.name)) return null;
    const nestedRest = (pat) => (ts.isObjectBindingPattern(pat) || ts.isArrayBindingPattern(pat)) && pat.elements.some((el) => ts.isBindingElement(el) && (el.dotDotDotToken || nestedRest(el.name)));
    if (nestedRest(p.name)) return `a rest element inside the ${method} callback's destructured element is outside the subset; name the fields you read`;
    return null;
  };
  const isArrayExpr = (e) => nonNull(tOf(e)).every((t) => isArrayLike(checker, t));
  // a Map or Set iterator made where it is read (`m.keys()`, `m.values()`, `m.entries()`, the same on a Set)
  const collectionIterator = (e) => { e = unparenX(e); return ts.isCallExpression(e) && !e.arguments.length && ts.isPropertyAccessExpression(e.expression) && ['keys', 'values', 'entries'].includes(e.expression.name.text) && nonNull(tOf(e.expression.expression)).length > 0 && (nonNull(tOf(e.expression.expression)).every(isSetT) || nonNull(tOf(e.expression.expression)).every(isMapT)); };
  // the places that consume such an iterator at once, in order: a spread in an array literal, a for-of, Array.from of it
  // alone, a Map or Set constructor; anywhere else the iterator is a value that its first read uses up
  const iteratorConsumed = (e) => {
    let use = e; while (use.parent && ts.isParenthesizedExpression(use.parent)) use = use.parent;
    const p = use.parent;
    if (!p) return false;
    if (ts.isSpreadElement(p)) return !!p.parent && ts.isArrayLiteralExpression(p.parent);
    if (ts.isForOfStatement(p)) return p.expression === use && !p.awaitModifier;
    if (ts.isCallExpression(p)) return p.arguments.length === 1 && p.arguments[0] === use && ts.isPropertyAccessExpression(p.expression) && ts.isIdentifier(p.expression.expression) && p.expression.expression.text === 'Array' && p.expression.name.text === 'from' && declOf(p.expression.expression).kind === 'global';
    if (ts.isNewExpression(p)) return (p.arguments ?? []).length === 1 && p.arguments[0] === use && ts.isIdentifier(p.expression) && ['Map', 'Set'].includes(p.expression.text);
    return false;
  };
  // what `new Map(x)` and `new Set(x)` read in order: an array, a Map, a Set, one of their iterators, a pure generator,
  // an opaque value (its own iteration, an uninterpreted sequence)
  const orderedSource = (x) => isArrayExpr(x) || nonNull(tOf(x)).every((t) => isSetT(t) || isMapT(t)) || nonNull(tOf(x)).some(isAny) || collectionIterator(x) || generators.pureCall(x);
  const isLitUnion = (t) => !!(t.flags & TF.Union) && nonNull(t).every((x) => x.flags & (TF.StringLiteral | TF.NumberLiteral | TF.BooleanLiteral | TF.StringLike | TF.NumberLike | TF.BooleanLike));

  // ---------- types (as the checker resolved them; syntax matters less in v2) ----------
  const seenTypes = new Set();
  // The checker exposes a graph: intersections can lead through signatures back
  // to the same type. Expand each identity/site/depth once, keeping the existing
  // depth cutoff and the finding's original site. This table dies with this lint.
  const visitedTypes = new Map();
  function checkType(t, n, depth = 0) {
    if (!t || depth > 6) return; // absent checker type: no structural type finding (opaque)
    let sites = visitedTypes.get(t);
    if (!sites) visitedTypes.set(t, sites = new Map());
    const bit = 1 << depth, seen = sites.get(n) ?? 0;
    if (seen & bit) return;
    sites.set(n, seen | bit);
    const f = t.flags;
    if (f & (TF.Any | TF.Unknown)) return; // opaque: every operation on it is an uninterpreted external
    if (f & (TF.NumberLike | TF.BigIntLike | TF.BooleanLike | TF.StringLike | TF.Undefined | TF.Null | TF.Void | TF.Never)) return;
    if (f & TF.Union) {
      const parts = nonNull(t);
      if (isLitUnion(t)) return;
      if (parts.length === 1) return checkType(parts[0], n, depth + 1);
      // a discriminated union of records: each member must be a record
      if (parts.every((x) => (x.flags & (TF.Object | TF.Intersection)) && !isArrayLike(checker, x))) { parts.forEach((x) => checkType(x, n, depth + 1)); return; }
      return; // any other union is opaque (version 3): reads and operations on it are uninterpreted
    }
    if (f & TF.TypeParameter) return; // a type parameter: a value compared only by equality; reads on it go through its constraint
    if (f & (TF.IndexedAccess | TF.Conditional | TF.Substitution | TF.TemplateLiteral | TF.StringMapping | TF.Index | TF.ESSymbol | TF.UniqueESSymbol | TF.NonPrimitive)) return; // no value reading of its own: opaque
    if (f & TF.Intersection) { for (const p of checker.getPropertiesOfType(t)) checkType(checker.getTypeOfSymbolAtLocation(p, n), n, depth + 1); return; }
    if (f & TF.Object) {
      if (checker.isTupleType(t)) { checker.getTypeArguments(t).forEach((a) => checkType(a, n, depth + 1)); return; }
      if (checker.isArrayType(t)) return checkType(checker.getTypeArguments(t)[0], n, depth + 1);
      if (isSetT(t) || isPromiseT(t)) { checker.getTypeArguments(t).forEach((a) => checkType(a, n, depth + 1)); return; }
      if (isMapT(t)) { checker.getTypeArguments(t).forEach((a) => checkType(a, n, depth + 1)); return; }
      if (checker.getSignaturesOfType(t, ts.SignatureKind.Call).length) {
        // a function value: its parameters and result must be translatable; it is called, never inspected
        for (const sg of checker.getSignaturesOfType(t, ts.SignatureKind.Call)) { sg.getParameters().forEach((p) => checkType(checker.getTypeOfSymbolAtLocation(p, n), n, depth + 1)); checkType(sg.getReturnType(), n, depth + 1); }
        return;
      }
      if (checker.getIndexInfoOfType(t, ts.IndexKind.String)) { checkType(checker.getIndexInfoOfType(t, ts.IndexKind.String).type, n, depth + 1); return; } // a dictionary
      const key = checker.typeToString(t);
      if (seenTypes.has(key)) return;
      seenTypes.add(key);
      for (const p of checker.getPropertiesOfType(t)) {
        const pt = checker.getTypeOfSymbolAtLocation(p, n);
        if (checker.getSignaturesOfType(pt, ts.SignatureKind.Call).length) continue; // methods on imported types become accessors the translator ignores
        checkType(pt, n, depth + 1);
      }
      return;
    }
    if (f & TF.EnumLike) return;
    return v(n, 'unsupported-type', `type ${checker.typeToString(t)} is not translatable`);
  }

  // ---------- identifier resolution ----------
  const inFunction = (decl) => { for (let p = decl; p; p = p.parent) if (p === current) return true; return false; };
  function checkIdent(id, asCallee = false) {
    const name = id.text;
    if (name === 'undefined') return;
    if (name === 'arguments' && originOf(checker, id, sf, current).kind === 'global') return v(id, 'arguments', '`arguments` is the actual argument vector, not the declared one; name the parameter, or declare a rest parameter', restParamsSite(id));
    const o = originOf(checker, id, sf, current);
    const viaCall = id.parent && ts.isPropertyAccessExpression(id.parent) && id.parent.expression === id && (id.parent.name.text === 'call' || id.parent.name.text === 'apply') && ts.isCallExpression(id.parent.parent) && id.parent.parent.expression === id.parent; // `h.call(o, a)` / `h.apply(o, [a])` calls h here (ECMA-262 20.2.3.1 and 20.2.3.3): the call of the unit, its fault routed as a direct call's
    if (!asCallee && !viaCall && o.kind === 'unit' && exceptionUnits.has(name) && !enclosingOpaqueTry(id) && !(id.parent && ts.isCallExpression(id.parent) && id.parent.arguments.includes(id))) return v(id, 'exception-callback', 'call the throwing unit directly, or pass it to a call; a stored function value has no fault channel'); // stage 5 rank 20: as a call argument it is an opaque value (outside) or a loop body (array method)
    if (o.kind === 'unit' && units.get(name)?.fn.asteriskToken && !asyncGenerator(units.get(name)) && !(id.parent && ts.isCallExpression(id.parent) && id.parent.expression === id)) return v(id, 'generator-use', 'consume a pure generator directly in for-of, spread, Array.from or yield*');
    if (o.kind === 'local' && localMethodLiteral(tOf(id)) && id.parent && ts.isCallExpression(id.parent) && id.parent.arguments.includes(id)) return v(id, 'object-method-mutation', 'pass a fresh literal handler or keep calls on the local object; sharing a named method object needs a heap');
    if (o.kind === 'local' || o.kind === 'unit') return;
    if (o.kind === 'module' || o.kind === 'import' || o.kind === 'other' || o.kind === 'type') return; // externals
    if (moduleState(checker, id, sf)) {
      // a module let/var is a world field whose value at entry is the world's, never its initializer's (module-forms.md:
      // the starting world is quantified, with no initial-state axiom), and the field is keyed by its declaration text, so
      // a changed initializer is another field: an effectful initializer is the module's load-time effect (the module
      // unit's, w1f), and the unit reads and writes the field as any module let (w1e, design/w1e-opaque-this-globals.md)
      if (broken('effectful-cell') && !(ts.getCombinedNodeFlags(o.decl) & ts.NodeFlags.Const) && !inertModuleInit(o.decl.initializer)) v(id, 'toplevel-effect', 'move the effectful module initializer into a function');
      return;
    }
    if (o.kind === 'module-mutable') return v(id, 'global-read', `\`${name}\` is module state that can change; the subset reads constants only`);
    if (o.kind === 'global' && infinitySign(checker, id, sf, current) > 0) return; // the global Infinity is the value Number.POSITIVE_INFINITY is: a unit naming either is one opaque unit in the translator
    if (numberSpecial('global', name, o.kind)) return v(id, 'number-special', 'the finite number model has no NaN or infinity; use lane B for special-value arithmetic');
    if ((Object.hasOwn(EFFECT_GLOBALS, name) ? EFFECT_GLOBALS[name] : undefined)) return v(id, (Object.hasOwn(EFFECT_GLOBALS, name) ? EFFECT_GLOBALS[name] : undefined), `\`${name}\` is outside the subset`);
    if (PURE_GLOBALS.has(name)) return;
    if (libGlobalRoot(checker, id, sf, current)) return; // a lib or runtime global: a world read
    if (o.kind === 'global') return v(id, 'global-read', `global \`${name}\` is outside the subset`);
    return v(id, 'global-read', `\`${name}\` cannot be resolved`);
  }

  // ---------- class statics ----------
  // `C.m(x)` and `C.K` for a class C declared at the top of this file: the class is named by its declaration, not a
  // module cell. A static method is the unit `C.m`; a static field is a module cell (a constant, or a world cell when it is
  // written or holds an object). Static accessors, function-valued fields, private names and inherited statics stay out.
  function sameFileStatic(e) {
    if (!ts.isPropertyAccessExpression(e) || !ts.isIdentifier(e.expression) || !ts.isIdentifier(e.name)) return null;
    const o = declOf(e.expression);
    if (o.kind !== 'module-mutable' || !o.decl || !ts.isClassDeclaration(o.decl) || o.decl.parent !== sf || !o.decl.name) return null;
    if (o.decl.members.some(ts.isClassStaticBlockDeclaration)) return null; // a static block sets statics on import, outside every unit
    const own = o.decl.members.filter((m) => m.name && ts.isIdentifier(m.name) && m.name.text === e.name.text && m.modifiers?.some((k) => k.kind === K.StaticKeyword));
    if (!own.length) return null;
    if (own.every(ts.isMethodDeclaration)) return units.get(`${o.decl.name.text}.${e.name.text}`)?.isStatic ? { cls: o.decl, member: own.find((m) => m.body) ?? own[0], kind: 'method' } : null;
    if (own.length === 1 && ts.isPropertyDeclaration(own[0]) && !own[0].modifiers?.some((k) => k.kind === K.DeclareKeyword || k.kind === K.AbstractKeyword)) return { cls: o.decl, member: own[0], kind: 'field' };
    return null;
  }
  // `this` and `super` in a static method name whichever class the call went through (a subclass too), not the class
  // that declares the method, so the unit is read as one opaque transition keyed by the file's text; that reading names
  // each parameter, so a destructured parameter beside them is refused. Arrows inherit them, nested functions do not
  function staticThis(body) {
    const w = (x) => {
      if (ts.isFunctionDeclaration(x) || ts.isFunctionExpression(x) || ts.isClassLike(x)) return;
      if (x.kind === K.ThisKeyword || x.kind === K.SuperKeyword) v(x, 'static-this', `\`${x.kind === K.ThisKeyword ? 'this' : 'super'}\` in a static method is the class the call names, a subclass too; name the class itself, or give the method plain parameter names`);
      ts.forEachChild(x, w);
    };
    w(body);
  }
  // a static field read: refused when it holds a function (a call through it has no unit) or is the receiver of an in-place mutator
  function staticFieldRead(e) {
    const t = tOf(e);
    if (nonNull(t).some((x) => checker.getSignaturesOfType(x, ts.SignatureKind.Call).length)) return v(e, 'global-read', `\`${e.getText(sf)}\` holds a function; call a static method of the class instead`);
    const p = e.parent;
    if (p && ts.isPropertyAccessExpression(p) && p.expression === e && MUT_NAMES.has(p.name.text) && p.parent && ts.isCallExpression(p.parent) && p.parent.expression === p) return v(p.parent, 'global-read', `\`.${p.name.text}()\` changes the static \`${e.getText(sf)}\` in place; assign a new value to the field instead`);
    checkType(t, e);
  }

  // ---------- statements ----------
  const isParam = (decl) => !!decl && ts.isParameter(decl);
  // param-rebind: a parameter the unit reassigns in its own body is a local that starts as the argument (modules are
  // strict, so no `arguments` slot aliases it, and the lint refuses `arguments`). Each read sees the latest write before
  // it, as for a `let`. Refused by name (param-assign): a write inside a callback or a local function, the own parameter
  // of a callback or a local function, a rest parameter, a parameter of a generator, a parameter the unit also changes
  // in place (an output: the caller would take back the rebound object), and one a closure reads before a later write
  // or inside a loop that writes it (the closure would keep the old value).
  let parameterMutationRecord = null;
  const parameterMutations = () => parameterMutationRecord ??= mutationAnalysis(checker, sf, units);
  const paramRebindRefusal = (decl) => {
    const name = decl.name.getText(sf);
    if (decl.parent !== currentFn) return `\`${name}\` is a parameter of a callback or a local function; copy it to a local first`;
    if (callbackStack.length || (objectMethod && objectMethod !== literalUnit?.node) || forEachDepth) return `parameter \`${name}\` is assigned inside a callback or a local function; a callback cannot change it`;
    if (decl.dotDotDotToken) return `\`${name}\` is a rest parameter; copy it to a local first`;
    if (currentFn.asteriskToken) return `parameter \`${name}\` of a generator is assigned; copy it to a local first`;
    const u = [...units.values()].find((x) => x.fn === currentFn);
    if (!u || parameterMutationConflicts(parameterMutations().units.get(u.name), 'admissionRisk').includes(decl)) return `parameter \`${name}\` is rebound and also changed in place, which hands the change back to the caller; copy it to a local first`;
    const sym = checker.getSymbolAtLocation(decl.name);
    const symOf = (id) => (id.parent && ts.isShorthandPropertyAssignment(id.parent) && id.parent.name === id ? checker.getShorthandAssignmentValueSymbol(id.parent) : checker.getSymbolAtLocation(id));
    const isTarget = (id) => { let x = id; while (x.parent && ts.isParenthesizedExpression(x.parent)) x = x.parent; const p = x.parent; return !!p && ((ts.isBinaryExpression(p) && p.left === x && p.operatorToken.kind >= K.FirstAssignment && p.operatorToken.kind <= K.LastAssignment) || ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && [K.PlusPlusToken, K.MinusMinusToken].includes(p.operator))); };
    const writes = [], closures = [];
    const w = (n) => {
      if (ts.isFunctionLike(n) && n !== currentFn) { let reads = false; const r = (x) => { if (reads) return; if (ts.isIdentifier(x) && symOf(x) === sym) reads = true; ts.forEachChild(x, r); }; r(n); if (reads) closures.push(n); return; }
      if (ts.isIdentifier(n) && symOf(n) === sym && isTarget(n)) writes.push(n);
      ts.forEachChild(n, w);
    };
    w(currentFn.body);
    const loopHolding = (a, b) => { for (let p = a.parent; p && p !== currentFn; p = p.parent) if (ts.isIterationStatement(p, false) && b.pos >= p.pos && b.end <= p.end) return true; return false; };
    for (const c of closures) for (const x of writes) if (c.getStart(sf) < x.getStart(sf) || loopHolding(c, x)) return `a closure reads parameter \`${name}\` and a later write rebinds it; copy it to a local first`;
    return null;
  };
  const declOf = (id) => originOf(checker, id, sf, current);
  // what a value may be another name for: true (a name, a field, an element, a declared `this`), a description (the result
  // of a call that may return an existing object), or null (a value the function built here)
  function heldBy(x) {
    while (ts.isParenthesizedExpression(x) || ts.isNonNullExpression(x) || ts.isAsExpression(x) || ts.isSatisfiesExpression(x) || ts.isTypeAssertionExpression(x) || (ts.isAwaitExpression(x) && ts.isCallExpression(unparenX(x.expression)))) x = x.expression;
    if (ts.isIdentifier(x) || ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x) || (x.kind === K.ThisKeyword && !!thisParam)) return x.kind === K.ThisKeyword || nonNull(tOf(x)).some((y) => !isPrim(y) && !isAny(y)) ? true : null; // `undefined` or a number names no object
    if (ts.isCallExpression(x)) { const callee = sameFileCallee(x, currentClass); return (callee ? !returnsFresh(callee) : libraryFresh(x) === false) ? `the result of \`${callee ? callee.name : libraryOp(x)}\`` : null; }
    if (ts.isBinaryExpression(x) && [K.QuestionQuestionToken, K.BarBarToken, K.AmpersandAmpersandToken].includes(x.operatorToken.kind)) return heldBy(x.left) ?? heldBy(x.right);
    if (ts.isBinaryExpression(x) && x.operatorToken.kind === K.CommaToken) return heldBy(x.right);
    if (ts.isConditionalExpression(x)) return heldBy(x.whenTrue) ?? heldBy(x.whenFalse);
    return null;
  }
  // an alias local rebound: `let flat = merged; if (g) { flat = []; flat.push(h) }` changes the fresh array, not the
  // value it was handed. A change at a site goes to the alias only when no earlier statement of an enclosing list rebinds
  // the name to a fresh value (a literal, `new`, a fresh call) with nothing in between that writes it again; a rebinding
  // outside a loop the site sits in counts only when the loop never assigns the name
  const freshRebind = (x) => !heldBy(x);
  const assignsName = (node, sym) => { let hit = false; const w = (x) => { if (hit) return; if (ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment) { const l = unparenX(x.left); if ((ts.isIdentifier(l) && checker.getSymbolAtLocation(l) === sym) || ((ts.isArrayLiteralExpression(l) || ts.isObjectLiteralExpression(l)) && l.getText(sf).includes(sym.name))) hit = true; } if ((ts.isPrefixUnaryExpression(x) || ts.isPostfixUnaryExpression(x)) && ts.isIdentifier(unparenX(x.operand)) && checker.getSymbolAtLocation(unparenX(x.operand)) === sym) hit = true; ts.forEachChild(x, w); }; w(node); return hit; };
  const aliasAt = (decl, site) => {
    const sym = decl && ts.isIdentifier(decl.name) ? checker.getSymbolAtLocation(decl.name) : null;
    if (!sym || !site) return true;
    const loops = [];
    for (let child = site, p = site.parent; p; child = p, p = p.parent) {
      if (p === decl || ts.isFunctionLike(p)) return true; // reached the declaration, or a function boundary: the handed value may hold
      if (ts.isIterationStatement(p, false) && child === p.statement) loops.push(p);
      const list = ts.isBlock(p) || ts.isCaseClause(p) || ts.isDefaultClause(p) || ts.isSourceFile(p) ? p.statements : null;
      if (!list) { for (const c of p.getChildren(sf)) { if (c === child || c.pos >= child.pos) break; if (assignsName(c, sym)) return true; } continue; } // a write in a head before the site
      for (let i = list.indexOf(child) - 1; i >= 0; i--) {
        const st = list[i];
        if (st.pos <= decl.pos && decl.end <= st.end) return true; // the declaration itself: the handed value
        if (!assignsName(st, sym)) continue;
        const ex = ts.isExpressionStatement(st) ? unparenX(st.expression) : null;
        const fresh = ex && ts.isBinaryExpression(ex) && ex.operatorToken.kind === K.EqualsToken && ts.isIdentifier(unparenX(ex.left)) && checker.getSymbolAtLocation(unparenX(ex.left)) === sym && freshRebind(ex.right) && !assignsName(ex.right, sym);
        return !fresh || loops.some((L) => assignsName(L, sym));
      }
    }
    return true;
  };
  const aliasHere = (decl, site) => aliasLocals.has(decl) && !bucketMaps(currentFn, checker).locals.has(decl) && aliasAt(decl, site); // a bucket local's push writes its map (common.mjs bucketMaps)

  function stmts(list) { for (const s of list) stmt(s); }
  function stmt(s) {
    switch (s.kind) {
      case K.Block: return stmts(s.statements);
      case K.EmptyStatement: return;
      case K.TypeAliasDeclaration: case K.InterfaceDeclaration: return; // stage 5 rank 16: erased at run time; every use is read through the checker
      case K.VariableStatement: {
        const list = s.declarationList;
        if (!(list.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const))) v(s, 'var', varRefusal(list));
        for (const d of list.declarations) { if (absenceCarried(checker, d) && !absenceHome(checker, d)) v(d, 'definite-assignment', 'this let may be read before its first assignment (a read TypeScript does not check, or a write inside a nested function), and here its absence is not carried (a try, a switch, an async or nested function); assign it where it is declared or give it a start value'); for (const r of strandedLetReads(checker, d)) v(r, 'definite-assignment', `\`${r.text}\` may be read here before its first assignment (TypeScript does not check this read), and lean tests it only in a return, a declaration, an expression statement or an if condition of the function itself, outside loops, try and nested functions; assign it before this read or give it a start value`); varDecl(d); }
        return;
      }
      case K.ExpressionStatement: return exprStmt(s.expression);
      case K.IfStatement:
        expr(s.expression); stmt(s.thenStatement); if (s.elseStatement) stmt(s.elseStatement); return;
      case K.ReturnStatement:
        if (forEachDepth > 0) { if (s.expression) expr(s.expression); return; } // one step of a forEach ends
        if (!s.expression) { if (!returnsVoid()) v(s, 'bare-return', 'return needs a value'); return; }
        if (voidReturn(s) && !callbackStack.length && returnsVoid()) return exprStmt(s.expression); // `return void e;` is `void e;` then a bare return (common.mjs voidReturn)
        return expr(s.expression);
      case K.ForOfStatement: {
        // for-await obtains each next value through the world, then runs one consumer step
        const init = s.initializer;
        if (!ts.isVariableDeclarationList(init) || init.declarations.length !== 1) v(s, 'destructuring', 'for-of binds one name or one pattern');
        const it = nonNull(tOf(s.expression));
        if (!it.every((t) => isArrayLike(checker, t) || isStr(t) || isSetT(t) || isMapT(t) || isAny(t) || isRecordish(t))) v(s.expression, 'for-of-non-array', 'for-of runs over arrays, strings, sets, maps and iterable values');
        { // `for (const r of rs) r.n = 1`: each element is another name for an object the iterated value holds
          const d0 = ts.isVariableDeclarationList(init) ? init.declarations[0] : null;
          if (d0 && ts.isIdentifier(d0.name) && nonNull(tOf(d0.name)).some((x) => !isPrim(x) && !isAny(x))) { aliasLocals.add(d0); aliasCalls.set(d0, `an element of \`${s.expression.getText(sf).slice(0, 40)}\``); }
        }
        expr(s.expression); loopDepth++; stmt(s.statement); loopDepth--; return;
      }
      case K.ForStatement: return forStmt(s);
      case K.WhileStatement: {
        // with a bound it is translated; without one it becomes an opaque block (version 3), so its inside is still checked
        expr(s.expression); loopDepth++; stmt(s.statement); loopDepth--; return;
      }
      case K.DoStatement: { expr(s.expression); loopDepth++; stmt(s.statement); loopDepth--; return; } // `do B while (c)` is B then a while; without a bound it is an opaque block
      case K.ForInStatement: { // `for (const k in o)`: a loop over the keys of o, each a string
        const init = s.initializer;
        if (!(ts.isVariableDeclarationList(init) && init.declarations.length === 1 && ts.isIdentifier(init.declarations[0].name))) return v(s, 'for-in', 'for-in takes `const k`');
        if (!forInKeyOrder(checker, s.expression, currentFn)) v(s.expression, 'key-order', 'a for-in visits the own keys in creation order (ECMA-262 14.7.5.9, 10.1.11), and the order of this object is not fixed in the function (a parameter, a spread, a class instance, an any value, or a local passed elsewhere); loop over a const local a plain literal makes in this function, or over a Record<string, T> dictionary, or name the keys in an array');
        { const del = forInDelete(s, checker, sf); if (del) v(del, 'for-in-delete', 'a for-in skips a key deleted before its visit (ECMA-262 14.7.5.9), and the reading visits the keys the object held at the start; delete only the current key inside the loop, or delete after the loop'); }
        expr(s.expression); loopDepth++; stmt(s.statement); loopDepth--; return;
      }
      case K.BreakStatement: if (switchDepth > 0 || loopDepth > 0) return; return v(s, 'break-continue', 'break outside a loop or switch');
      case K.ContinueStatement: if (loopDepth > 0) return; return v(s, 'break-continue', 'continue outside a loop');
      case K.ThrowStatement:
        if (callbackStack.length && !promiseCallbacks.has(callbackStack[callbackStack.length - 1]) && !loopCallbacks.has(callbackStack.at(-1)) && !handedCallbacks.has(callbackStack.at(-1)) && !callbackStack.at(-1).modifiers?.some((m) => m.kind === K.AsyncKeyword) && !enclosingOpaqueTry(s)) return v(s, 'exception-callback', 'move the throw to a same-file unit and call it directly'); // stage 5 rank 20: a loop callback's throw is the unit's (an opaque block); a handed callback's is the outside's
        return expr(s.expression);
      case K.TryStatement: {
        // an opaque block (version 3): its text names it; what it reads and writes are its inputs and outputs
        stmt(s.tryBlock);
        if (s.catchClause) { if (s.catchClause.variableDeclaration && !ts.isIdentifier(s.catchClause.variableDeclaration.name)) v(s.catchClause, 'destructuring', 'catch binds one name'); stmt(s.catchClause.block); }
        if (s.finallyBlock) stmt(s.finallyBlock);
        return;
      }
      case K.SwitchStatement: return switchStmt(s);
      case K.LabeledStatement: {
        if (!(ts.isForStatement(s.statement) || ts.isForOfStatement(s.statement) || ts.isForInStatement(s.statement) || ts.isWhileStatement(s.statement) || ts.isDoStatement(s.statement))) return v(s, 'label', 'a label must name a loop; replace a labelled block with conditional control');
        return stmt(s.statement);
      }
      case K.FunctionDeclaration: { // a nested function declaration: a local function value, checked as a callback value
        if (s.asteriskToken) return v(s, 'generator', 'generators are outside the subset');
        if (!s.body) return;
        for (const p of s.parameters) { if (p.dotDotDotToken) v(p, 'param-form', 'rest parameters are outside the subset'); checkType(tOf(p.name), p); }
        const proc = localProcedure(s, checker, currentFn);
        if (proc) loopCallbacks.add(s); // stage 5 rank 21: a local procedure's body is the unit's own
        callbackStack.push(s);
        if (proc) for (const p of s.parameters) if (p.initializer) expr(p.initializer); // a default runs at a call that leaves its parameter out
        const savedLoop = loopDepth, savedSwitch = switchDepth, savedEach = forEachDepth; loopDepth = 0; switchDepth = 0; forEachDepth = 0;
        try { const prev = current; stmts(s.body.statements); current = prev; } finally { callbackStack.pop(); loopDepth = savedLoop; switchDepth = savedSwitch; forEachDepth = savedEach; }
        return;
      }
      case K.ClassDeclaration: return v(s, 'class', 'classes are outside the subset');
      default: return v(s, 'unsupported-syntax', `statement ${ts.SyntaxKind[s.kind]} is outside the subset`);
    }
  }
  function returnsVoid() {
    const fn = callbackStack.length ? callbackStack[callbackStack.length - 1] : currentFn; // a bare return inside a callback is the callback's
    const sig = fn && checker.getSignatureFromDeclaration(fn);
    const rt = sig && sig.getReturnType();
    const inner = rt && isPromiseT(rt) ? checker.getTypeArguments(rt)[0] : rt;
    if (fn && ts.isConstructorDeclaration(fn)) return true; // a constructor's bare return ends it; `new` yields the receiver
    // a bare return yields `undefined`, the value every path without a return yields: admitted where the result admits it
    const admitsUndefined = (t) => !!(t.flags & (TF.Void | TF.Undefined | TF.Any | TF.Unknown)) || (!!(t.flags & TF.Union) && t.types.some((x) => !!(x.flags & (TF.Void | TF.Undefined))));
    return !!fn?.asteriskToken || (!!inner && admitsUndefined(inner));
  }
  function switchStmt(s) {
    expr(s.expression);
    switchDepth++;
    for (const c of s.caseBlock.clauses) {
      if (ts.isCaseClause(c)) expr(c.expression);
      const body = c.statements;
      stmts(body);
    }
    switchDepth--;
  }
  // a scalar record rest has no shallow reference aliases or unknown enumerable keys
  function recordRestShape(pattern, rest) {
    const src = tOf(pattern), dst = tOf(rest.name);
    const plain = (t) => !!(t.flags & TF.Object) && !(t.objectFlags & ts.ObjectFlags.Class) && !t.symbol?.declarations?.some((d) => ts.isClassDeclaration(d) || ts.isClassExpression(d)) && !isArrayLike(checker, t) && !checker.getIndexInfosOfType(t).length;
    const scalar = (t) => (t.flags & TF.Union ? t.types : [t]).every((x) => !!(x.flags & (TF.StringLike | TF.NumberLike | TF.BooleanLike | TF.BigIntLike | TF.Null | TF.Undefined)));
    if (!plain(src) || !plain(dst) || !ts.isIdentifier(rest.name)) return false;
    if (!checker.getPropertiesOfType(dst).length) return false;
    if (pattern.elements.some((el) => el.initializer || (!el.dotDotDotToken && (!ts.isIdentifier(el.name) || (el.propertyName && !ts.isIdentifier(el.propertyName) && !ts.isStringLiteral(el.propertyName)))))) return false;
    return checker.getPropertiesOfType(src).every((p) => !p.name.startsWith('__@') && !p.declarations?.some((d) => ts.isGetAccessorDeclaration(d) || ts.isSetAccessorDeclaration(d)) && scalar(checker.getTypeOfSymbolAtLocation(p, pattern)));
  }
  // the record rest of a parameter, any field types: an uninterpreted function of the source record named by the
  // excluded keys; the source is a plain record, an intersection of plain records or untyped, the keys are written names
  function paramRecordRest(pattern, rest) {
    let p = pattern; while (p && (ts.isObjectBindingPattern(p) || ts.isArrayBindingPattern(p) || ts.isBindingElement(p))) p = p.parent;
    if (!p || !ts.isParameter(p) || !ts.isIdentifier(rest.name)) return false;
    const src = tOf(pattern), dst = tOf(rest.name);
    const plain = (t) => !!(t.flags & TF.Object) && !(t.objectFlags & ts.ObjectFlags.Class) && !t.symbol?.declarations?.some((d) => ts.isClassDeclaration(d) || ts.isClassExpression(d)) && !isArrayLike(checker, t) && !checker.getSignaturesOfType(t, ts.SignatureKind.Call).length && !checker.getIndexInfosOfType(t).length;
    const plainAll = (t) => (t.flags & TF.Intersection ? t.types.every(plain) : plain(t));
    const anyT = (t) => !!(t.flags & TF.Any); // an unresolved or untyped source: the remainder is as opaque as the source
    if (!(anyT(src) && anyT(dst)) && (!plainAll(src) || !plain(dst))) return false;
    if (pattern.elements.some((el) => !el.dotDotDotToken && el.propertyName ? !ts.isIdentifier(el.propertyName) && !ts.isStringLiteral(el.propertyName) : !el.dotDotDotToken && !ts.isIdentifier(el.name))) return false;
    return checker.getPropertiesOfType(src).every((q) => !q.name.startsWith('__@') && !q.declarations?.some((d) => ts.isGetAccessorDeclaration(d) || ts.isSetAccessorDeclaration(d)));
  }
  function bindingNames(name, outNames) {
    if (ts.isIdentifier(name)) { outNames.push(name); return; }
    if (ts.isObjectBindingPattern(name) && localMethodLiteral(tOf(name))) v(name, 'object-method-mutation', 'read named fields on the literal object; copying accessors or detached methods needs a receiver');
    if (ts.isArrayBindingPattern(name) && matchArrayType(checker, tOf(name))) { // `const [, a] = m`: item i of the match, a string only when its group takes part in every match (common.mjs matchItemKind)
      const src = ts.isVariableDeclaration(name.parent) ? name.parent.initializer : null;
      name.elements.forEach((el, i) => { if (ts.isOmittedExpression(el)) return; const kind = src ? matchItemKind(src, el.dotDotDotToken ? null : i, checker) : null; if (kind !== 'string') v(el, 'unsupported-member', memberRow('match-captures').message(kind === 'may' ? `a destructured item of this match may be undefined (its group does not take part in every match), and its name would hold it under a string type; read it as \`m[${i}]\` on a const match of a regular expression literal, present or absent` : 'the pattern of this match is not known here (not a regular expression literal or `new RegExp` of written strings, nor a const of this file holding one), so whether a destructured item may be undefined is not known')); });
    }
    for (const el of name.elements) {
      if (ts.isOmittedExpression(el)) continue;
      if (el.dotDotDotToken) { if (!ts.isArrayBindingPattern(name) && !recordRestShape(name, el) && !paramRecordRest(name, el)) { v(el, 'record-rest', 'record rest needs a parameter of a plain record with written keys, or a fixed nonempty scalar record without defaults; copy named fields explicitly'); continue; } if (!ts.isArrayBindingPattern(name) && !recordRestShape(name, el)) aliasLocals.add(el); bindingNames(el.name, outNames); continue; } // `[a, ...rest]`: the tail of the sequence
      if (el.initializer) { expr(el.initializer); } // `{ a = d }` / `[a = d]`: the default applies when the field is absent
      bindingNames(el.name, outNames);
    }
  }
  // a same-file call's result is fresh when no other name can reach it: every return of the callee is a primitive, a
  // literal whose reference parts are fresh, `new` of fresh arguments, a copy whose members are primitives (a spread,
  // `slice`, `filter`, `map`), the fresh result of another same-file call, or a local built that way and never shared.
  // A field, a parameter, an element, an outside call, a generator, a cycle of callees: not fresh (another name may hold it)
  const freshMemo = new Map();
  const membersPrim = (t) => nonNull(t).every((x) => {
    if (isPrim(x)) return true;
    if (isAny(x) || x.flags & TF.TypeParameter) return false;
    if (isArrayLike(checker, x)) { const el = checker.getIndexTypeOfType(x, ts.IndexKind.Number); return !!el && nonNull(el).every(isPrim); }
    if (isSetT(x) || isMapT(x)) { const args = checker.getTypeArguments ? checker.getTypeArguments(x) : (x.typeArguments ?? []); return args.length > 0 && args.every((a) => nonNull(a).every(isPrim)); }
    if (!isRecordish(x) || checker.getSignaturesOfType(x, ts.SignatureKind.Call).length) return false;
    const si = checker.getIndexInfoOfType(x, ts.IndexKind.String);
    if (si && !nonNull(si.type).every(isPrim)) return false;
    return checker.getPropertiesOfType(x).every((p) => nonNull(checker.getTypeOfSymbol(p)).every(isPrim));
  });
  const sameFileCallee = (call, cls) => { // the unit a call names: `this.m()` inside a class, or a same-file function
    const f = unparenX(call.expression);
    if (ts.isPropertyAccessExpression(f) && f.expression.kind === K.ThisKeyword && cls?.name) return units.get(`${cls.name.text}.${f.name.text}`) ?? null;
    if (ts.isIdentifier(f)) { const sym = checker.getSymbolAtLocation(f); const decl = sym?.valueDeclaration ?? sym?.declarations?.[0]; return [...units.values()].find((u) => !u.cls && decl && (u.node === decl || u.fn === decl || (ts.isVariableDeclaration(decl) && decl.initializer === u.fn))) ?? null; }
    return null;
  };
  // a built-in call by its table name (`Array.prototype.find`, `Map.prototype.get`, `Object.assign`, `structuredClone`)
  const libraryOp = (call) => {
    const f = unparenX(call.expression);
    if (ts.isIdentifier(f)) return f.text === 'structuredClone' && declOf(f).kind === 'global' ? f.text : null;
    if (!ts.isPropertyAccessExpression(f)) return null;
    const r = f.expression, name = f.name.text;
    if (ts.isIdentifier(r) && ['Object', 'Array', 'Promise', 'JSON'].includes(r.text) && declOf(r).kind === 'global') return `${r.text}.${name}`;
    const rt = nonNull(tOf(r)); if (!rt.length || rt.some(isAny)) return null;
    const kind = rt.every((x) => isArrayLike(checker, x)) ? 'Array' : rt.every(isSetT) ? 'Set' : rt.every(isMapT) ? 'Map' : rt.every(isStr) ? 'String' : rt.every(isPromiseT) ? 'Promise' : null;
    return kind ? `${kind}.prototype.${name}` : null;
  };
  // true: the call returns a new object no other name reaches (an array copy's elements may be shared, and every change
  // below an element is refused on its own); false: it may return an object the caller can reach; null: not a built-in call
  const libraryFresh = (call) => {
    const op = libraryOp(call); if (!op) return null;
    if (op === 'Promise.resolve') { const a = call.arguments[0] && unparenX(call.arguments[0]); return !!a && (ts.isArrayLiteralExpression(a) || ts.isObjectLiteralExpression(a) || ts.isNewExpression(a)) && freshShallowLiteral(a); }
    const res = LIBRARY_RESULT.get(op) ?? LIBRARY_RESULT_MORE[op] ?? (op.startsWith('String.prototype.') ? 'fresh' : null); // a string method never returns an object the caller holds
    if (res === 'primitive') return true; // a primitive result is no object the caller could hold
    if (res !== 'fresh') return false; // an unknown built-in counts as returning an existing object
    if (op === 'structuredClone' || op === 'JSON.parse' || op === 'Object.create') return true; // a whole new graph; `Object.create(null)` (a prototype argument is refused as `prototype`) an empty object
    const t = checker.getAwaitedType?.(tOf(call)) ?? tOf(call);
    return nonNull(t).every((x) => isPrim(x) || isArrayLike(checker, x)) || membersPrim(t) || /^(Array|Map|Set)\.prototype\.(keys|values|entries)$/.test(op);
  };
  const freshShallowLiteral = (a) => (ts.isArrayLiteralExpression(a) ? a.elements : ts.isObjectLiteralExpression(a) ? a.properties : (a.arguments ?? [])).every((x) => { const v = ts.isPropertyAssignment(x) ? x.initializer : ts.isSpreadElement(x) || ts.isSpreadAssignment(x) ? null : x; return !!v && nonNull(tOf(v)).every(isPrim); });
  function returnsFresh(u) {
    if (freshMemo.has(u)) return freshMemo.get(u) === true; // a callee still being read (a cycle) is unknown: not fresh
    freshMemo.set(u, 'reading');
    let fresh = !u.fn.asteriskToken && !!u.body;
    const inUnit = (decl) => !!decl && decl.pos >= u.fn.pos && decl.end <= u.fn.end;
    const strip = (x) => { while (ts.isParenthesizedExpression(x) || ts.isAsExpression(x) || ts.isNonNullExpression(x) || ts.isSatisfiesExpression(x) || ts.isAwaitExpression(x) || ts.isTypeAssertionExpression(x)) x = x.expression; return x; };
    const localsSeen = new Set();
    const freshLocal = (decl) => {
      if (localsSeen.has(decl)) return false; // a local read again while it is being read: not fresh
      localsSeen.add(decl);
      if (!decl.initializer || !ts.isIdentifier(decl.name) || !freshExpr(decl.initializer)) return false;
      const sym = checker.getSymbolAtLocation(decl.name);
      let ok = true;
      const rootOf = (x) => { while (ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x) || ts.isParenthesizedExpression(x) || ts.isNonNullExpression(x)) x = x.expression; return x; };
      const w = (x) => {
        if (!ok) return;
        if (ts.isIdentifier(x) && x !== decl.name && checker.getSymbolAtLocation(x) === sym && !(x.parent && ts.isPropertyAccessExpression(x.parent) && x.parent.name === x)) {
          let top = x; // the use, widened over the member reads it is the receiver of
          while (top.parent && ((ts.isPropertyAccessExpression(top.parent) && top.parent.expression === top) || (ts.isElementAccessExpression(top.parent) && top.parent.expression === top) || ts.isNonNullExpression(top.parent) || ts.isParenthesizedExpression(top.parent))) top = top.parent;
          const p = top.parent;
          let inReturn = false; for (let q = x.parent; q && q !== u.fn; q = q.parent) { if (ts.isFunctionLike(q)) break; if (ts.isReturnStatement(q)) { inReturn = true; break; } }
          if (top === x && inReturn) return; // returned, or read inside a returned expression the return check reads itself
          if (p && ts.isBinaryExpression(p) && p.left === top && p.operatorToken.kind >= K.FirstAssignment && p.operatorToken.kind <= K.LastAssignment) { if (!(nonNull(tOf(p.right)).every(isPrim) || freshExpr(p.right))) ok = false; return; } // a write into it (or a rebinding) of a fresh value
          if (p && ts.isCallExpression(p) && p.expression === top && top !== x) { if (!p.arguments.every((a) => nonNull(tOf(a)).every(isPrim) || freshExpr(a))) ok = false; return; } // a method call on it with fresh arguments
          if (top !== x && nonNull(tOf(top)).every(isPrim)) return; // a primitive read through it
          if (p && (ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p))) return;
          ok = false; return; // any other use may share it
        }
        ts.forEachChild(x, w);
      };
      w(u.body);
      return ok;
    };
    function freshExpr(e) {
      e = strip(e);
      if (nonNull(tOf(e)).every(isPrim)) return true;
      if (ts.isArrayLiteralExpression(e)) return e.elements.every((x) => ts.isSpreadElement(x) ? membersPrim(tOf(x.expression)) : freshExpr(x));
      if (ts.isObjectLiteralExpression(e)) return e.properties.every((q) => ts.isPropertyAssignment(q) ? freshExpr(q.initializer) : ts.isShorthandPropertyAssignment(q) ? freshExpr(q.name) : ts.isSpreadAssignment(q) ? membersPrim(tOf(q.expression)) : ts.isMethodDeclaration(q) || ts.isAccessor(q));
      if (ts.isNewExpression(e)) return (e.arguments ?? []).every((a) => !ts.isSpreadElement(a) && freshExpr(a));
      if (ts.isConditionalExpression(e)) return freshExpr(e.whenTrue) && freshExpr(e.whenFalse);
      if (ts.isBinaryExpression(e) && [K.QuestionQuestionToken, K.BarBarToken, K.AmpersandAmpersandToken].includes(e.operatorToken.kind)) return freshExpr(e.left) && freshExpr(e.right);
      if (ts.isBinaryExpression(e) && e.operatorToken.kind === K.CommaToken) return freshExpr(e.right);
      if (ts.isCallExpression(e)) {
        const callee = sameFileCallee(e, u.cls);
        if (callee) return returnsFresh(callee);
        const f = unparenX(e.expression);
        return libraryFresh(e) === true; // a built-in: its table row says whether the result is new
      }
      if (ts.isIdentifier(e)) { const sym = checker.getSymbolAtLocation(e); const decl = sym?.valueDeclaration; return !!decl && ts.isVariableDeclaration(decl) && inUnit(decl) && freshLocal(decl); }
      return false;
    }
    if (fresh && !ts.isBlock(u.body)) fresh = freshExpr(u.body); // an expression-bodied arrow returns its body
    else if (fresh) { const w = (x) => { if (!fresh || (ts.isFunctionLike(x) && x !== u.fn)) return; if (ts.isReturnStatement(x) && x.expression && !freshExpr(x.expression)) fresh = false; ts.forEachChild(x, w); }; ts.forEachChild(u.body, w); }
    freshMemo.set(u, fresh);
    return fresh;
  }
  function varDecl(d) {
    const names = [];
    bindingNames(d.name, names);
    if (!d.initializer) {
      // `let x: T;` with a written type: TypeScript proves every read follows an assignment; the value before it is unobservable
      if (!ts.isIdentifier(d.name)) return v(d, 'uninitialised', 'a pattern needs an initial value');
      if (!d.type) return; // `let x;`: the type of its first assignment (an evolving let); TypeScript checks every read follows an assignment
      checkType(tOf(d.name), d.name); return;
    }
    for (const n of names) {
      const t = tOf(n);
      checkType(t, n);
    }
    { // `const u = user`, `const t = user.tags`, `const x = xs[i]`: another name for an object the function did not build
      // `const s = this.held()`, `const t = pick(user)`: the result of a same-file call may be a field, a parameter or a module
      // object under another name, unless the callee is fresh (returnsFresh); a change through it is a change of that object
      // `const t = rs.find(...)`, `m.get(k)`, `Promise.resolve(x)`: a built-in whose table row returns an existing object (libraryFresh)
      // `m.get(k) ?? []`, `a || b`, `c ? a : b`: the value is one of the operands, so it holds what either operand holds
      const objish = (t) => nonNull(t).some((x) => !isPrim(x) && !isAny(x));
      const held = heldBy(d.initializer);
      if (held && ts.isIdentifier(d.name) && objish(tOf(d.name))) { aliasLocals.add(d); if (held !== true) aliasCalls.set(d, held); }
    }
    if (ts.isArrowFunction(d.initializer) && ts.isIdentifier(d.name) && localProcedure(d, checker, currentFn)) { // stage 5 rank 21: a local procedure, its body spliced at each call: checked as the unit's own statements
      const fn = d.initializer; loopCallbacks.add(fn);
      for (const p of fn.parameters) checkType(tOf(p.name), p);
      callbackStack.push(fn);
      for (const p of fn.parameters) if (p.initializer) expr(p.initializer); // a default runs at a call that leaves its parameter out
      const savedLoop = loopDepth, savedSwitch = switchDepth, savedEach = forEachDepth; loopDepth = 0; switchDepth = 0; forEachDepth = 0;
      try { const prev = current; stmts(fn.body.statements); current = prev; } finally { callbackStack.pop(); loopDepth = savedLoop; switchDepth = savedSwitch; forEachDepth = savedEach; }
      return;
    }
    if (ts.isArrowFunction(d.initializer) && ts.isIdentifier(d.name)) return callback(d.initializer, null); // a local function value: a pure lambda, called by name or passed as a callback
    expr(d.initializer);
  }
  const outsideWriteStatement = (e) => { let x = e; while (x.parent && ts.isParenthesizedExpression(x.parent)) x = x.parent; return !!x.parent && ts.isExpressionStatement(x.parent); };
  // heap shapes (translate/heap.mjs, design/heap-stage5.md "Heap shapes"): a write through a node a parameter holds is a
  // step on the explicit object graph, which the heap core reads exactly. A node a parameter holds is reached from a
  // parameter of this unit by field steps only (`p.headers`, `p.a.b`, a `!` on the way); a const local bound to such a
  // path is another name for that node; a same-file call that returns such a path of its own parameters (or of `this`),
  // given the caller's parameter nodes, returns one. The value reading copies a node, so a unit outside the heap core
  // keeps no value-reading lemma for these shapes (heap.mjs guard: its identity shape is unreadable): the proof lane
  // answers through the core or not at all. A node that came from the outside (a module object, an import, a global
  // registry) is no parameter's node and stays refused (escape heap_shapes_outside_node).
  const plainNode = (t) => !!t && !(t.flags & TF.Union) && (plainDataRecord(checker, t) || (checker.isArrayType(t) && ((x) => !!x && (!!(x.flags & (TF.NumberLike | TF.StringLike | TF.BooleanLike)) || plainDataRecord(checker, x)))(checker.getTypeArguments(t)[0]))); // a plain data record, or an array of primitives or of plain data records: the shapes the heap core holds as cells
  const primDict = (t) => !!t && !(t.flags & TF.Union) && !!(t.flags & TF.Object) && !checker.getPropertiesOfType(t).length && !t.getCallSignatures().length && !checker.getIndexInfoOfType(t, ts.IndexKind.Number) && !!checker.getIndexInfoOfType(t, ts.IndexKind.String) && !!(checker.getIndexInfoOfType(t, ts.IndexKind.String).type.flags & (TF.NumberLike | TF.StringLike | TF.BooleanLike)) && !(checker.getIndexInfoOfType(t, ts.IndexKind.String).type.flags & TF.Union && checker.getIndexInfoOfType(t, ts.IndexKind.String).type.types.some((x) => x.flags & (TF.Undefined | TF.Null))); // Record<string, T> of a primitive: the heap core's dictionary cell
  // Record<string, T> of a plain data record: its values are nodes, each reached by its key (DictGet_ then field steps)
  const recDict = (t) => !!t && !(t.flags & TF.Union) && !!(t.flags & TF.Object) && !checker.getPropertiesOfType(t).length && !t.getCallSignatures().length && !checker.getIndexInfoOfType(t, ts.IndexKind.Number) && !!checker.getIndexInfoOfType(t, ts.IndexKind.String) && plainDataRecord(checker, checker.getIndexInfoOfType(t, ts.IndexKind.String).type);
  const quietKey = (k) => { k = unparenX(k); return (ts.isIdentifier(k) || ts.isStringLiteral(k) || ts.isNoSubstitutionTemplateLiteral(k)) && nonNull(tOf(k)).every(isStr); }; // a name or a literal: the key is read once and calls nothing
  const heldNodePath = (x) => { // the parameter of this unit whose node x is, and the field (or dictionary key) steps from it, or null
    let steps = 0; x = unparenX(x);
    for (;;) { if (ts.isNonNullExpression(x) || ts.isParenthesizedExpression(x)) { x = x.expression; continue; } if (ts.isPropertyAccessExpression(x) && !x.questionDotToken) { steps++; x = x.expression; continue; } if (ts.isElementAccessExpression(x) && !x.questionDotToken && recDict(tOf(x.expression)) && quietKey(x.argumentExpression)) { steps++; x = x.expression; continue; } break; }
    if (!ts.isIdentifier(x) || !currentFn) return null;
    const o = declOf(x); if (o.kind !== 'local' || !isParam(o.decl) || o.decl.parent !== currentFn || !ownedHere(o.decl)) return null;
    return { decl: o.decl, steps };
  };
  // an instance of a class of this file: the heap core's cell of its fields (translate/heap.mjs classDeclOf, row 1), held
  // by reference, so a const name for it, the parameter itself included, is the same cell (design/heap-stage5.md 18)
  const fileInstance = (t) => !!t && !(t.flags & TF.Union) && !!(t.flags & TF.Object) && !t.getCallSignatures().length && !!t.symbol?.declarations?.some((d) => ts.isClassDeclaration(d) && !!d.name && d.getSourceFile() === sf);
  const heldAlias = (decl) => !!decl && !!currentFn && ts.isVariableDeclaration(decl) && ts.isIdentifier(decl.name) && !!decl.initializer && !!(ts.getCombinedNodeFlags(decl) & ts.NodeFlags.Const) && !aliasCalls.has(decl) && decl.pos >= currentFn.pos && decl.end <= currentFn.end && ownedHere(decl) && ((h) => !!h && (fileInstance(tOf(decl.name)) || (h.steps >= 1 && plainNode(tOf(decl.name)))))(heldNodePath(decl.initializer)); // `const names = b.names`: another name for a node a parameter holds; `const h = a` of an instance of a class of this file names the parameter's own cell (design/heap-stage5.md 18, the handle held)
  const returnsHeldPath = (u) => { // every return of the unit is a field path of one of its own parameters, or of `this` in a method
    if (!u?.body || u.fn.asteriskToken || u.fn.modifiers?.some((m) => m.kind === K.AsyncKeyword)) return false;
    const held = (x) => { x = unparenX(x); while (ts.isNonNullExpression(x) || ts.isParenthesizedExpression(x)) x = x.expression; if (ts.isConditionalExpression(x)) return held(x.whenTrue) && held(x.whenFalse); let steps = 0; while (ts.isPropertyAccessExpression(x) && !x.questionDotToken) { steps++; x = x.expression; while (ts.isNonNullExpression(x) || ts.isParenthesizedExpression(x)) x = x.expression; } if (!steps) return false; if (x.kind === K.ThisKeyword) return !!u.cls; if (!ts.isIdentifier(x)) return false; const d = checker.getSymbolAtLocation(x)?.valueDeclaration; return !!d && ts.isParameter(d) && d.parent === u.fn; };
    if (!ts.isBlock(u.body)) return held(u.body);
    let ok = true, any = false; const w = (n) => { if (!ok || ts.isFunctionLike(n)) return; if (ts.isReturnStatement(n)) { any = true; if (!n.expression || !held(n.expression)) ok = false; } ts.forEachChild(n, w); }; ts.forEachChild(u.body, w); return ok && any;
  };
  const heldCall = (x) => { // a call whose result is a node the caller's parameters (or its receiver) hold: `pick(b, true)`, `this.current()`
    x = unparenX(x); if (!ts.isCallExpression(x) || x.questionDotToken || !currentFn) return false;
    const callee = sameFileCallee(x, currentClass); if (!callee || !returnsHeldPath(callee) || !plainNode(tOf(x))) return false;
    if (ts.isPropertyAccessExpression(unparenX(x.expression)) && !(currentClass && !thisParam)) return false; // `this.m()` in a method of this file's class
    return x.arguments.every((a) => ts.isSpreadElement(a) ? false : nonNull(tOf(a)).every((t) => !(t.flags & TF.Object)) || !!heldNodePath(a)); // every object handed in is a parameter's node
  };
  // a write through a parameter of a synchronous array-method callback (`rows.forEach((r) => { r.n = 0; })`): that
  // parameter is the array's element at each step, so the write is the heap step `rows[i].n = 0` (common.mjs
  // elementWritePath). The heap core carries it in a `forEach` statement over a plain data record (plainDataRecord); the
  // value reading copies the element and would lose the write, so every other shape is refused here (escape
  // element_write_loop_callback) and the translator refuses a unit outside the heap core
  function loopElementWrite(e) {
    const decision = elementMutation(checker, e, { sf, current, heapSelected: null });
    if (!decision?.admissionRefused) return null;
    const w = decision.target, r = decision.root, d = decision.sourceDecl, call = decision.sourceCall;
    if (call.expression.name.text === 'reduce' && d.parent.parameters[0] === d) return v(w, 'alias-mutation', `\`${r.text}\` is the accumulator \`reduce\` hands its callback: it holds the array's first element when the call passes no initial value, a value the unit was handed, or what a step returned; a write through it is read only when the call passes an initial value it builds itself out of primitives (\`{}\`, \`[]\`, \`new Map()\`), every step returns the accumulator, and the write is one step deep (\`acc[k] = v\`) (escape reduce_accumulator_element)`);
    return v(w, 'alias-mutation', `\`${r.text}\` is the element \`${call.expression.name.text}\` hands its callback; a field written through it (\`=\`, \`+=\`, \`-=\`, \`*=\`, \`++\`, \`--\`) is read only in a \`forEach\` statement of one parameter (and an index) over plain data records; write the element through its array in an index loop, \`for (let i = 0; i < xs.length; i++) xs[i].f = v\` (escape element_write_loop_callback)`);
  }
  function exprStmt(e) {
    if (ts.isYieldExpression(e)) return expr(e);
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (ts.isVoidExpression(e)) { e = e.expression; while (ts.isParenthesizedExpression(e)) e = e.expression; } // `void f()` as a statement is the call f()
    if (ts.isAwaitExpression(e)) return awaitExpr(e, true);
    const assigned = ts.isBinaryExpression(e) && e.operatorToken.kind >= K.FirstAssignment && e.operatorToken.kind <= K.LastAssignment ? e.left : ts.isDeleteExpression(e) ? e.expression : null;
    if (assigned && !ts.isIdentifier(assigned)) { let root = assigned; while (ts.isPropertyAccessExpression(root) || ts.isElementAccessExpression(root) || ts.isParenthesizedExpression(root)) root = root.expression; if (methodLiteralPath(assigned)) return v(assigned, 'object-method-mutation', 'literal method fields are immutable; use a class for mutable receiver state'); }
    { const why = loopElementWrite(e); if (why) return why; } // a write through the element a synchronous array callback receives
    if (ts.isDeleteExpression(e)) return expr(e); // `delete r.f` as a statement
    if (ts.isBinaryExpression(e)) {
      const op = e.operatorToken.kind;
      if (op === K.EqualsToken || op === K.PlusEqualsToken || op === K.MinusEqualsToken || op === K.AsteriskEqualsToken || op === K.QuestionQuestionEqualsToken || op === K.BarBarEqualsToken || op === K.AmpersandAmpersandEqualsToken) {
        const l = e.left;
        if (ts.isIdentifier(l)) {
          const o = declOf(l);
          if (moduleState(checker, l, sf)) checkIdent(l);
          if (o.kind !== 'local' && !moduleState(checker, l, sf)) v(l, 'global-mutation', `assignment to \`${l.text}\`, which this function does not own`);
          else if (o.kind !== 'local' && ownedHere(o.decl) && unitUsesHooks()) v(l, 'render-impure', `a render function writes \`${l.text}\`, a variable outside it; move the write into an event handler or an effect`);
          else if (isParam(o.decl)) { const why = paramRebindRefusal(o.decl); if (why) v(l, 'param-assign', why); }
          else if (!ownedHere(o.decl)) v(l, 'closure-mutation', `\`${l.text}\` is declared outside this callback; a callback cannot change it`);
        } else if (ts.isElementAccessExpression(l) && ts.isIdentifier(l.expression) && (isArrayExpr(l.expression) || nonNull(tOf(l.expression)).every(hasStringIndex))) {
          // an element of a local array, or a key of a local dictionary (a record with a string index): the local is rebuilt
          const dict = !isArrayExpr(l.expression);
          const o = declOf(l.expression);
          if (o.kind !== 'local') v(l, 'index-assign', `index assignment into \`${l.expression.text}\`, which this function does not own`);
          else if (aliasHere(o.decl, l)) v(l, 'alias-mutation', aliasMsg(l.expression.text, o.decl));
          else if (!ownedHere(o.decl)) v(l, 'closure-mutation', `a callback cannot change an outer ${dict ? 'dictionary' : 'array'}`);
          else if (op !== K.EqualsToken) v(l, 'index-assign', 'compound assignment on an element is outside the subset');
          else if (dict && !nonNull(tOf(l.argumentExpression)).every(isStr)) v(l, 'dynamic-key', 'a dictionary key is a string');
          else if (dict && protoKeyWrite(checker, l.argumentExpression, e.right) === 'prototype') v(l, 'prototype', 'a key that may be \'__proto__\' with an object or null value replaces the dictionary\'s prototype (the setter of Object.prototype.__proto__) and makes no key; write `d = { ...d, [k]: v }`, which makes an own key, or use a Map');
          expr(l.argumentExpression);
        } else if (ts.isPropertyAccessExpression(l) && sameFileStatic(l)?.kind === 'field') {
          // a write of a static field of a same-file class: the field is a world cell, written as a module \`let\` is
          if (nonNull(tOf(l)).some((x) => checker.getSignaturesOfType(x, ts.SignatureKind.Call).length)) v(l, 'global-read', `\`${l.getText(sf)}\` holds a function; call a static method of the class instead`);
          else if (op !== K.EqualsToken && op !== K.PlusEqualsToken && op !== K.MinusEqualsToken && op !== K.AsteriskEqualsToken) v(l, 'property-assign', 'only =, +=, -=, *= on a static field');
        } else if (ts.isPropertyAccessExpression(l)) {
          let root = l; while (ts.isPropertyAccessExpression(root)) root = root.expression;
          if (root.kind === K.ThisKeyword && !thisParam) { if (objectMethod) return v(l, 'object-method-mutation', 'literal methods keep immutable data fields; use a class for mutable receiver state'); if (l.expression.kind !== K.ThisKeyword && !receiverRecordPath(checker, l)) return v(l, 'receiver-mutation', 'a receiver path needs nonoptional data records; assign a field itself for class or opaque handles'); if (op !== K.EqualsToken && op !== K.PlusEqualsToken && op !== K.MinusEqualsToken && op !== K.AsteriskEqualsToken) return v(l, 'receiver-mutation', 'only =, +=, -=, *= on a field of `this`'); return expr(e.right); } // a receiver write checks its right side, including exact promise forms
          if (root.kind === K.ThisKeyword && thisParam && !thisParamPath(checker, l)) { v(l, 'receiver-write', RECEIVER_WRITE); return expr(e.right); } // a free function's receiver is written as a parameter is, when it is a data record
          const o = root.kind === K.ThisKeyword && thisParam ? { kind: 'local', decl: thisParam } : ts.isIdentifier(root) ? declOf(root) : { kind: null };
          if (localMethodLiteral(tOf(root))) return v(l, 'object-method-mutation', 'literal method fields are immutable; use a class for mutable receiver state');
          // a field of `process` (`process.exitCode = 1`, `process.env.K = v`): a write to the world, one transition after the
          // receiver and the value, as a read of that path is one; a plain `=` of a data value as a statement. Lane B records
          // these writes on its process fake; the other outside roots (globalThis, window) keep property-assign
          if (ts.isIdentifier(root) && root.text === 'process' && outsideRoot(checker, root, sf, current)) {
            if (op !== K.EqualsToken || !outsideWriteStatement(e)) { v(l, 'property-assign', `a field of \`${root.text}\` is written by a plain \`=\` statement; read the old value into a local first`); return expr(e.right); }
            if (installsFunction(checker, e.right)) { v(l, 'property-assign', INSTALLS_FUNCTION_WHY(root.text)); return expr(e.right); } // one decision with the translator (lower.mjs)
            if (l.expression !== root) expr(l.expression);
            return expr(e.right);
          }
          // a field of an element reached from a parameter through field and element steps (`p[i].f`, `p[i]!.f`,
          // `(p[i] as T).f`, `p.a[i].b`): a heap step on that element, the parameter an output as for `p.f = v`
          const ep = !ts.isIdentifier(root) && root.kind !== K.ThisKeyword ? elementWritePath(checker, l) : null;
          if (ep) {
            const po = declOf(ep.root);
            if (po.kind !== 'local' || !isParam(po.decl) || po.decl.parent !== currentFn) v(l, 'property-assign', `assignment into \`${root.getText(sf)}\`, an element of \`${ep.root.text}\`, which is not a parameter of this function; write an element of a parameter, or build a new record with a spread`);
            else if (aliasHere(po.decl, l)) v(l, 'alias-mutation', aliasMsg(ep.root.text, po.decl));
            else if (!ownedHere(po.decl)) v(l, 'closure-mutation', 'a callback cannot change an outer record');
            else if (op !== K.EqualsToken && op !== K.PlusEqualsToken && op !== K.MinusEqualsToken && op !== K.AsteriskEqualsToken) v(l, 'property-assign', 'only =, +=, -=, *= on a field');
            expr(l.expression);
            return expr(e.right);
          }
          const throughElement = (() => { let x = l.expression; while (ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x) || ts.isParenthesizedExpression(x) || ts.isNonNullExpression(x) || ts.isAsExpression(x)) { if (ts.isElementAccessExpression(x)) return true; x = x.expression; } return false; })();
          if (throughElement && heldNodePath(l.expression)) { if (op !== K.EqualsToken && op !== K.PlusEqualsToken && op !== K.MinusEqualsToken && op !== K.AsteriskEqualsToken) v(l, 'property-assign', 'only =, +=, -=, *= on a field'); expr(l.expression); return expr(e.right); } // a field of a record a dictionary of a parameter's node holds by key (`s.chats[id].unread = 0`): a heap step on that record
          if (!throughElement && heldCall(root)) { if (op !== K.EqualsToken && op !== K.PlusEqualsToken && op !== K.MinusEqualsToken && op !== K.AsteriskEqualsToken) v(l, 'property-assign', 'only =, +=, -=, *= on a field'); expr(l.expression); return expr(e.right); } // a field of the node a same-file call returns (`pick(b, true).status = v`, `this.current().n = 0`): a heap step on that node
          if (throughElement) v(l, 'property-assign', `assignment into \`${root.getText(sf)}\`: a field of an element is written when the path from a parameter takes field and array-element steps only, each index a number that calls nothing (name it first: \`const k = ...\`), and \`!\` or \`as T\` stand only on an element, T its own type`);
          else if (!(ts.isIdentifier(root) || (root.kind === K.ThisKeyword && thisParam)) || o.kind !== 'local') v(l, 'property-assign', `assignment into \`${root.getText(sf)}\`, which this function does not own; records it owns are updated in place`);
          else if (aliasHere(o.decl, l) && !heldAlias(o.decl)) v(l, 'alias-mutation', aliasMsg(root.text, o.decl)); // a const name for a node a parameter holds: the write is a step on that node (heap shapes)
          else if (!ownedHere(o.decl) && !(op === K.EqualsToken && cellWrite(checker, l, currentFn?.body))) v(l, 'closure-mutation', 'a callback cannot change an outer record'); // `r.current = v` in a function React holds is a ref cell step (react.mjs, cellWrite)
          else if (op !== K.EqualsToken && op !== K.PlusEqualsToken && op !== K.MinusEqualsToken && op !== K.AsteriskEqualsToken) v(l, 'property-assign', 'only =, +=, -=, *= on a field');
        }
        else if (ts.isElementAccessExpression(l) && !l.questionDotToken && (heldNodePath(l.expression)?.steps ?? 0) >= 1 && recDict(tOf(l.expression))) { // a record stored under a key of a dictionary of records a parameter's node holds: DictSet_ of the reference; a key that may be `__proto__` would replace the prototype instead
          if (op !== K.EqualsToken) v(l, 'index-assign', 'compound assignment on an element is outside the subset');
          else if (!nonNull(tOf(l.argumentExpression)).every(isStr)) v(l, 'dynamic-key', 'a dictionary key is a string');
          else if (protoKeyWrite(checker, l.argumentExpression, e.right) !== 'free') v(l, 'prototype', 'a key that may be \'__proto__\' with an object value replaces the dictionary\'s prototype (the setter of Object.prototype.__proto__) and makes no key; use a literal key, or a Map');
          expr(l.expression); expr(l.argumentExpression);
        }
        else if (ts.isElementAccessExpression(l) && !l.questionDotToken && (heldNodePath(l.expression)?.steps ?? 0) >= 1 && primDict(tOf(l.expression))) { // a key of a dictionary a parameter's node holds (`r.headers[k] = v`, Record<string, T> of a primitive): DictSet_ on that node (heap.mjs); a primitive written to `__proto__` is ignored by its setter, as the core reads it
          if (op !== K.EqualsToken) v(l, 'index-assign', 'compound assignment on an element is outside the subset');
          else if (!nonNull(tOf(l.argumentExpression)).every(isStr)) v(l, 'dynamic-key', 'a dictionary key is a string');
          expr(l.expression); expr(l.argumentExpression);
        }
        else if (ts.isElementAccessExpression(l)) v(l, 'index-assign', 'write a record field by name, or use a local Record<string, T> dictionary');
        else v(l, 'unsupported-syntax', 'assignment target');
        return expr(e.right);
      }
      if (op === K.SlashEqualsToken || op === K.PercentEqualsToken) return v(e, 'division', 'compound division is outside the subset');
      if (op >= K.FirstAssignment && op <= K.LastAssignment) return v(e, 'unsupported-operator', 'assignment operator is outside the subset');
    }
    if ((ts.isPostfixUnaryExpression(e) || ts.isPrefixUnaryExpression(e)) && (e.operator === K.PlusPlusToken || e.operator === K.MinusMinusToken)) {
      if (ts.isPropertyAccessExpression(e.operand)) { let root = e.operand; while (ts.isPropertyAccessExpression(root)) root = root.expression; if ((root.kind === K.ThisKeyword && objectMethod) || methodLiteralPath(e.operand)) return v(e, 'object-method-mutation', 'literal method fields are immutable; use a class for mutable receiver state'); if (root.kind === K.ThisKeyword && !thisParam && e.operand.expression.kind !== K.ThisKeyword) return receiverRecordPath(checker, e.operand) ? undefined : v(e, 'receiver-mutation', 'a receiver path needs nonoptional data records'); if (root.kind === K.ThisKeyword && thisParam && !thisParamPath(checker, e.operand)) return v(e, 'receiver-write', RECEIVER_WRITE); }
      if (ts.isPropertyAccessExpression(e.operand) && e.operand.expression.kind === K.ThisKeyword && currentClass) return; // a field of the receiver: a world transition
      if (ts.isPropertyAccessExpression(e.operand) && sameFileStatic(e.operand)?.kind === 'field') return; // a static field of a same-file class: a world cell
      if (ts.isPropertyAccessExpression(e.operand) && elementWritePath(checker, e.operand)) { const ep = elementWritePath(checker, e.operand); const po = declOf(ep.root); if (po.kind === 'local' && isParam(po.decl) && po.decl.parent === currentFn && !aliasLocals.has(po.decl) && ownedHere(po.decl)) return expr(e.operand.expression); } // a field of a parameter's element: a heap step on that element
      if (ts.isPropertyAccessExpression(e.operand)) { let r = e.operand; while (ts.isPropertyAccessExpression(r)) r = r.expression; const o = r.kind === K.ThisKeyword && thisParam ? { kind: 'local', decl: thisParam } : ts.isIdentifier(r) ? declOf(r) : { kind: null }; if (o.kind === 'local' && (!aliasHere(o.decl, e) || heldAlias(o.decl)) && ownedHere(o.decl)) return; if (heldCall(r)) return expr(r); if (heldNodePath(e.operand.expression)) return expr(e.operand.expression); return v(e, 'property-assign', `update of a field of \`${r.getText(sf)}\`, which this function does not own`); }
      if (!ts.isIdentifier(e.operand)) return v(e, 'unsupported-syntax', 'increment of a non-name');
      const o = declOf(e.operand);
      if (moduleState(checker, e.operand, sf)) checkIdent(e.operand);
      if (o.kind !== 'local' && !moduleState(checker, e.operand, sf)) v(e, 'global-mutation', `update of \`${e.operand.text}\`, which this function does not own`);
      else if (o.kind !== 'local' && ownedHere(o.decl) && unitUsesHooks()) v(e, 'render-impure', `a render function updates \`${e.operand.text}\`, a variable outside it; move the write into an event handler or an effect`);
      else if (isParam(o.decl)) { const why = paramRebindRefusal(o.decl); if (why) v(e, 'param-assign', why); }
      else if (!ownedHere(o.decl)) v(e, 'closure-mutation', 'a callback cannot change an outer variable');
      return;
    }
    if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression)) {
      const name = e.expression.name.text, r = e.expression.expression;
      const rt = tOf(r);
      if (name === 'assign' && ts.isIdentifier(r) && r.text === 'Object' && e.arguments.length >= 2) { // Object.assign(t, s…) as a statement on a record the function owns: t is rebuilt with every declared field of each source (the ordinary lane) or the Assign_ row (the heap core); a parameter target is an output
        const t0 = unparenX(e.arguments[0]);
        const ownedTarget = ts.isIdentifier(t0) && declOf(t0).kind === 'local' && ownedHere(declOf(t0).decl) && !aliasHere(declOf(t0).decl, e);
        const plainRecord = (x) => { const t = tOf(x); if (!isRecordish(t) || nonNull(t).length !== 1 || t.flags & (TF.Null | TF.Undefined)) return false; return checker.getPropertiesOfType(t).every((p) => !(p.flags & (ts.SymbolFlags.GetAccessor | ts.SymbolFlags.SetAccessor | ts.SymbolFlags.Method))); };
        const targetProps = ownedTarget && plainRecord(t0) ? new Set(checker.getPropertiesOfType(tOf(t0)).map((p) => p.name)) : null;
        // a source's keys must be known exactly: Object.assign copies every own enumerable key of the source, and a value of a
        // declared record type may carry keys its type does not name (structural typing), so only a literal source is read
        const exactSource = (x) => { x = unparenX(x); return ts.isObjectLiteralExpression(x) && x.properties.every((p) => (ts.isPropertyAssignment(p) && ts.isIdentifier(p.name)) || ts.isShorthandPropertyAssignment(p)); };
        const sourcesFit = !!targetProps && e.arguments.slice(1).every((s) => exactSource(s) && plainRecord(s) && checker.getPropertiesOfType(tOf(s)).every((p) => targetProps.has(p.name)));
        if (ownedTarget && targetProps && e.arguments.slice(1).some((s) => !exactSource(s) && isRecordish(tOf(s)))) return v(e, 'assign-target', '`Object.assign` copies every own key of its source, and a value of a record type may carry keys its type does not name; pass a literal of the fields it copies (`Object.assign(t, { a: s.a })`) or write them by name');
        if (ownedTarget && sourcesFit) { checkIdent(t0); return e.arguments.slice(1).forEach((a) => expr(a)); }
        // a node a parameter holds (`p.headers`, or a const name for it) as the target, and literal sources: the copy is a
        // sequence of field writes on that node in the literal's key order, after every value is evaluated (heap.mjs)
        const heldTarget = !ownedTarget && ((heldNodePath(t0)?.steps ?? 0) >= 1 || (ts.isIdentifier(t0) && declOf(t0).kind === 'local' && heldAlias(declOf(t0).decl))) && plainDataRecord(checker, tOf(t0));
        const fields = heldTarget ? new Set(checker.getPropertiesOfType(tOf(t0)).map((p) => p.name)) : null;
        const literalSources = !!fields && e.arguments.slice(1).every((s) => { s = unparenX(s); return ts.isObjectLiteralExpression(s) && s.properties.every((p) => ((ts.isPropertyAssignment(p) && ts.isIdentifier(p.name)) || ts.isShorthandPropertyAssignment(p)) && fields.has(p.name.text)); });
        if (heldTarget && literalSources) { expr(t0); return e.arguments.slice(1).forEach((a) => expr(a)); }
      }
      { const refused = objectCallRefusal(e, r, name); if (refused) return refused; }
      // a Date setter changes the Date in place; the value reading returns the number and leaves the Date unchanged (research element 16)
      // a Date setter is a method call like any other: a world transition (the Date's state lives in the world since the clock-read lane), so no refusal and no rebinding
      if (moduleState(checker, r, sf) && MUT_NAMES.has(name)) { checkIdent(r); return argsOf(e); }
      const heldRow = ts.isIdentifier(r) && declOf(r).kind === 'local' && heldAlias(declOf(r).decl) && ['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse'].includes(name) && isArrayExpr(r); // an in-place row of the library table on a const name for an array a parameter's node holds: a step on that node (heap shapes)
      const localOwned = ts.isIdentifier(r) && declOf(r).kind === 'local' && ownedHere(declOf(r).decl) && (!aliasHere(declOf(r).decl, e) || heldRow);
      if (ts.isIdentifier(r) && declOf(r).kind === 'local' && aliasHere(declOf(r).decl, e) && MUT_NAMES.has(name) && !heldRow) return v(e, 'alias-mutation', aliasMsg(r.text, declOf(r).decl));
      if (ts.isPropertyAccessExpression(r) && r.expression.kind === K.ThisKeyword && currentClass) return argsOf(e); // a field of the receiver: the field lives in the world, the call is a transition
      if (nonNull(rt).some(isAny)) {
        // the call is a transition of the world; a later method call on the receiver is a transition too and sees it, and a
        // later field read of any object the call may reach is a world read (common.mjs readAfterCall decides it for the
        // lint and the translator, design/alias-result.md 2026-10-30 world read): no test by the receiver's text
        if (currentFn) return expr(e);
        return v(e, 'opaque-mutation', `.${name}() as a statement on an opaque value may mutate it; name the receiver first`);
      }
      // a path on a local or a parameter (user.tags): the owner of the root owns the path
      const pathRootOf = (x) => { while (ts.isPropertyAccessExpression(x)) x = x.expression; return x; };
      const pr = pathRootOf(r);
      const pathOwned = (ts.isPropertyAccessExpression(r) && ts.isIdentifier(pr) && declOf(pr).kind === 'local' && ownedHere(declOf(pr).decl) && !aliasHere(declOf(pr).decl, e)) || (ts.isPropertyAccessExpression(r) && pr.kind === K.ThisKeyword && !!thisParam && ownedHere(thisParam) && !!thisParamPath(checker, r)); // a container on a free function's data record receiver is owned as a parameter's is
      if (ts.isPropertyAccessExpression(r) && pr.kind === K.ThisKeyword && thisParam && MUT_NAMES.has(name) && !thisParamPath(checker, r)) return v(e, 'receiver-write', RECEIVER_WRITE);
      if (ts.isPropertyAccessExpression(r) && ts.isIdentifier(pr) && declOf(pr).kind === 'local' && aliasHere(declOf(pr).decl, e) && MUT_NAMES.has(name)) return v(e, 'alias-mutation', aliasMsg(pr.text, declOf(pr).decl));
      if ((name === 'push' || name === 'unshift') && isArrayExpr(r)) {
        const bucket = bucketMaps(currentFn, checker).pushes.has(e); // `m.get(k)?.push(x)` on a map this unit built: a write of the map at k
        if (!localOwned && !pathOwned && !bucket) v(e, 'param-mutation', `${name} on \`${r.getText(sf)}\`, which is not a local array${ts.isCallExpression(unparenX(r)) ? '; a push into an array a Map holds is read on a Map this function builds with `new Map()` and fills with array literals, through `m.get(k)?.push(x)`, while no other name holds its arrays' : ''}`);
        conditionalSpreadArgs(e);
        return e.arguments.forEach((a) => ts.isSpreadElement(a) ? spreadArray(a) : expr(a));
      }
      if ((name === 'shift' || name === 'reverse' || name === 'splice' || name === 'sort' || name === 'pop') && isArrayExpr(r)) { // the in-place rows of the library table, as statements whose result is dropped
        if (!localOwned && !pathOwned) v(e, 'param-mutation', `${name} on \`${r.getText(sf)}\`, which is not a local array`);
        if (name === 'pop' && e.arguments.length) v(e, 'unsupported-call', 'pop takes no argument');
        if (name === 'sort') { const cb = e.arguments[0]; if (e.arguments.length !== 1 || !ts.isArrowFunction(cb) || cb.parameters.length !== 2) return v(e, 'unsupported-call', memberRow('sort-default-statement').message()); return callback(cb, 2); }
        if ((name === 'shift' || name === 'reverse') && e.arguments.length) v(e, 'unsupported-call', `${name} takes no argument`);
        if (name === 'splice' && (e.arguments.length < 2 || e.arguments.some(ts.isSpreadElement))) v(e, 'unsupported-call', 'splice as a statement needs a start, a count and plain items');
        return e.arguments.forEach((a) => expr(a));
      }
      if ((name === 'add' || name === 'delete' || name === 'clear') && nonNull(rt).every(isSetT)) { if (!localOwned && !pathOwned) v(e, 'param-mutation', 'set mutation on a non-local'); return e.arguments.forEach(expr); }
      if ((name === 'set' || name === 'delete' || name === 'clear') && nonNull(rt).every(isMapT)) { if (!localOwned && !pathOwned) v(e, 'param-mutation', 'map mutation on a non-local'); return e.arguments.forEach(expr); }
      return expr(e); // a method call as a statement: a world transition (or a dropped value)
    }
    if (ts.isCallExpression(e) || ts.isNewExpression(e)) return expr(e);
    return v(e, 'unsupported-syntax', 'only assignments, ++/--, calls, and await may stand as statements');
  }
  function forStmt(s) {
    const i = s.initializer, c = s.condition, u = s.incrementor;
    if (!i && !c && !u) { loopDepth++; stmt(s.statement); loopDepth--; return; }
    if (!countedFor(s)) { // stage 5 rank 15: any other header is init; while (cond) { body; step }, continue running the step; the translator derives a bound from the condition and the step, else reads the loop as an opaque block
      if (i) {
        if (ts.isVariableDeclarationList(i)) { if (!(i.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const))) v(s, 'var', varRefusal(i)); for (const d of i.declarations) varDecl(d); }
        else for (const e of commaParts(i)) exprStmt(e);
      }
      if (c) expr(c);
      if (u) for (const e of commaParts(u)) exprStmt(e);
      loopDepth++; stmt(s.statement); loopDepth--; return;
    }
    expr(i.declarations[0].initializer); expr(c.right);
    loopDepth++; stmt(s.statement); loopDepth--;
  }
  const commaParts = (e) => { while (ts.isParenthesizedExpression(e)) e = e.expression; return ts.isBinaryExpression(e) && e.operatorToken.kind === K.CommaToken ? [...commaParts(e.left), ...commaParts(e.right)] : [e]; };

  // ---------- expressions ----------
  const ARITH = new Set([K.PlusToken, K.MinusToken, K.AsteriskToken, K.PercentToken]);
  const CMP = new Set([K.LessThanToken, K.LessThanEqualsToken, K.GreaterThanToken, K.GreaterThanEqualsToken]);
  const EQ = new Set([K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken]);
  const LOGIC = new Set([K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken]);
  const isJsxNode = (x) => { while (ts.isParenthesizedExpression(x)) x = x.expression; return ts.isJsxElement(x) || ts.isJsxSelfClosingElement(x) || ts.isJsxFragment(x); };
  const isPrim = (t) => !!(t.flags & (TF.NumberLike | TF.BigIntLike | TF.StringLike | TF.BooleanLike | TF.Undefined | TF.Null | TF.EnumLike)) || !!primitiveBrand(t); // a branded primitive is its primitive (common.mjs primitiveBrand): no object to alias (=== on it: eqPrim below)

  // the gate selects exact continuations; other existing forms keep their outside-call reading
  const promiseReadings = opts.promiseReadings ?? new Set();
  let opaquePromiseDepth = 0;
  function opaquePromise(read) { opaquePromiseDepth++; try { return read(); } finally { opaquePromiseDepth--; } }
  // a named handler whose value no outside call can take (a function held outside the unit) has one reading, the exact
  // one: its findings stand instead of the outside-call fallback, which the translator cannot read (design/named-then.md)
  const handlerArity = (form) => (form.kind === 'finally' ? 0 : 1);
  const valuelessHandler = (form) => ['then', 'catch', 'finally'].includes(form.kind) && !!form.handler && !namedPromiseHandler(checker, form.handler, sf, current, handlerArity(form)).value;
  function readPromise(e, form) {
    if (valuelessHandler(form)) { const start = out.length; readExactPromise(e, form); if (out.length === start) promiseReadings.add(`${e.pos}:${e.end}`); return true; }
    if (form.kind !== 'executor' && (['race', 'allSettled', 'any'].includes(form.kind) || !promiseConsumed(e, checker, sf))) return false;
    const start = out.length, aliases = new Set(aliasLocals), types = new Set(seenTypes), selected = new Set(promiseReadings);
    readExactPromise(e, form);
    if (out.length === start) { promiseReadings.add(`${e.pos}:${e.end}`); return true; }
    if (form.kind === 'executor') return true; // constructors had no older reading to fall back to
    out.length = start;
    for (const [target, saved] of [[aliasLocals, aliases], [seenTypes, types], [promiseReadings, selected]]) { target.clear(); for (const value of saved) target.add(value); }
    return false;
  }
  function unsafePromiseCallee(u, seen = new Set(), throws = true) { // throws false: a then, catch or finally handler's throw rejects the derived promise (the translator's faultHandlerBody), so only a mutation is unsafe
    if (!u || !u.body || seen.has(u.name)) return false; // a declared function without a body is refused on its own (unsupported-syntax)
    seen.add(u.name); let unsafe = false;
    const w = (x) => {
      if ((throws && ts.isThrowStatement(x)) || (ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment) || (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && MUT_NAMES.has(x.expression.name.text))) unsafe = true;
      if (ts.isCallExpression(x) && ts.isIdentifier(x.expression) && declOf(x.expression).kind === 'unit' && unsafePromiseCallee(units.get(x.expression.text), seen, throws)) unsafe = true;
      ts.forEachChild(x, w);
    };
    w(u.body); return unsafe;
  }
  function promiseCallback(cb) {
    promiseCallbacks.add(cb);
    try { return callback(cb, null); } finally { promiseCallbacks.delete(cb); }
  }
  function promiseHandler(a, arity) {
    if (ts.isIdentifier(a) || !namedPromiseHandler(checker, a, sf, current, arity).value) { // a name, or a member path holding an outside function
      const named = namedPromiseHandler(checker, a, sf, current, arity), u = named.origin === 'unit' ? units.get(a.text) : null;
      if (!named.admit) return v(a, named.rule, named.message);
      if (u) {
        if (unsafePromiseCallee(u, new Set(), false) || u.params.some((p) => p.initializer || p.dotDotDotToken || p.questionToken || !ts.isIdentifier(p.name))) return v(a, 'promise-handler', 'inline a handler that mutates so its state is visible');
      }
      return checkIdent(a, true);
    }
    if (!ts.isArrowFunction(a) || a.typeParameters?.length || a.parameters.length > arity || a.parameters.some((p) => !ts.isIdentifier(p.name) || p.initializer || p.dotDotDotToken || p.questionToken)) return v(a, 'promise-handler', 'use an arrow with plain parameters');
    promiseBody(a.body, true);
    const values = (x) => { if (ts.isFunctionLike(x)) return; if (ts.isReturnStatement(x) && x.expression) promiseValueType(x.expression); ts.forEachChild(x, values); };
    if (ts.isBlock(a.body)) values(a.body); else promiseValueType(a.body);
    promiseCallback(a);
  }
  function promiseBody(body, handler = false) { // handler: a then, catch or finally handler, whose throw rejects the derived promise
    const w = (x) => {
      if (ts.isFunctionLike(x)) return;
      if (ts.isCallExpression(x) && ts.isIdentifier(x.expression) && declOf(x.expression).kind === 'unit' && unsafePromiseCallee(units.get(x.expression.text), new Set(), !handler)) v(x, 'promise-handler', 'inline a same-file call that throws or mutates so its fault and state are visible');
      if (ts.isStatement(x) && !inlinePromiseStatementKind(x)) v(x, 'promise-handler', 'use declarations, conditionals, calls, return and throw in an inline promise body');
      ts.forEachChild(x, w);
    };
    w(body);
  }
  function promiseValueType(e) {
    const t = tOf(e);
    if (isAny(t) || (!isNativePromise(t, checker) && checker.getPropertyOfType(t, 'then'))) v(e, 'promise-thenable', 'use a plain value or a statically typed native Promise; custom thenable adoption is not read');
  }
  function promiseValue(e) { promiseValueType(e); expr(e); }
  function readExactPromise(e, form) {
    if (!promiseConsumed(e, checker, sf)) return v(e, 'promise-pending', 'await or return the promise directly; a dangling or stored continuation leaves observable pending work');
    if (form.kind === 'executor') {
      const shape = executorShape(e, checker, sf);
      if (shape.rule) return v(e, shape.rule, shape.message);
      promiseBody(shape.cb.body);
      if (shape.bridge) {
        const f = shape.bridge.expression;
        if (ts.isIdentifier(f) && declOf(f).kind === 'unit') return v(e, 'promise-executor', 'a callback bridge must call an outside API');
      }
      const scan = (x) => { if (ts.isCallExpression(x)) { const st = shape.settlement(x); if (st?.kind === 'resolve' && x.arguments[0]) promiseValue(x.arguments[0]); } ts.forEachChild(x, scan); };
      scan(shape.cb.body);
      return promiseCallback(shape.cb);
    }
    if (form.kind === 'resolve' || form.kind === 'reject') {
      if (e.arguments.length > 1) return v(e, 'promise-handler', 'Promise.resolve and Promise.reject take at most one value');
      if (e.arguments[0]) return form.kind === 'resolve' ? promiseValue(e.arguments[0]) : expr(e.arguments[0]);
      return;
    }
    if (e.arguments.length !== 1 || !form.handler || e.questionDotToken || e.expression.questionDotToken) return v(e, 'promise-handler', 'use one explicit handler per link; use catch for rejection');
    expr(form.source);
    return promiseHandler(form.handler, form.kind === 'finally' ? 0 : 1);
  }
  function awaitExpr(e, asStatement = false) {
    const fnHere = callbackStack.length ? callbackStack[callbackStack.length - 1] : currentFn;
    if (!fnHere || !fnHere.modifiers?.some((m) => m.kind === K.AsyncKeyword)) return v(e, 'async', '`await` outside an async function');
    const inner = unparen(e.expression);
    const form = promiseForm(inner, checker, sf);
    if (form && !opaquePromiseDepth) { if (readPromise(inner, form)) return; return opaquePromise(() => awaitExpr(e, asStatement)); }
    if (ts.isCallExpression(inner) && ts.isPropertyAccessExpression(inner.expression) && ARRAY_METHODS.has(inner.expression.name.text) && nonNull(tOf(inner.expression.expression)).every((t) => isArrayLike(checker, t))) return call(inner);
    if (!ts.isCallExpression(inner)) return expr(inner); // awaiting a held promise: a transition of the world on that value
    // the awaited call is an external (or a local async unit): its arguments are checked, the call itself is uninterpreted
    if (inner.arguments.some(ts.isSpreadElement)) return call(inner);
    inner.arguments.forEach((a) => ts.isArrowFunction(a) ? callback(a, null) : expr(a));
    if (ts.isPropertyAccessExpression(inner.expression) && !ts.isIdentifier(inner.expression.expression)) { expr(inner.expression.expression); return; }
    const f = inner.expression;
    if (moduleLoader(checker, inner, sf, current)) return;
    if (ts.isIdentifier(f)) return checkIdent(f, true);
    if (ts.isPropertyAccessExpression(f)) return expr(f.expression); // `await a?.m()`: the awaited call happens when a is present
    return v(e, 'async', 'awaited callee form is outside the subset');
  }

  function checkStringLiterals(n) {
    if ((ts.isStringLiteral(n) || ts.isTemplateLiteralToken(n) || ts.isJsxText(n)) && loneSurrogate(n.text)) v(n, 'string-code-unit', LONE_SURROGATE_WHY); // one decision with the translator (lower.mjs)
    ts.forEachChild(n, checkStringLiterals);
  }
  // value steps keep the statement ownership checks and reject conditional execution
  function operatorContext(e) {
    for (let p = e.parent, child = e; p && !ts.isFunctionLike(p); child = p, p = p.parent) {
      const logical = ts.isBinaryExpression(p) && [K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken, K.QuestionQuestionEqualsToken, K.BarBarEqualsToken, K.AmpersandAmpersandEqualsToken].includes(p.operatorToken.kind);
      let closure = false;
      if (ts.isCallExpression(p) || ts.isArrayLiteralExpression(p) || ts.isObjectLiteralExpression(p)) { const w = (n) => { if (ts.isFunctionLike(n)) { closure = true; return; } ts.forEachChild(n, w); }; w(p); }
      const optionalCall = ts.isCallExpression(p) && ts.isPropertyAccessExpression(p.expression) && p.expression.questionDotToken;
      if ((logical && child === p.right) || (ts.isConditionalExpression(p) && child !== p.condition) || p.questionDotToken || optionalCall || closure || (ts.isNewExpression(p) && child === p.expression) || (ts.isTaggedTemplateExpression(p) && child === p.tag) || ts.isBindingElement(p) || ts.isParameter(p) || ts.isCaseClause(p) || ts.isJsxExpression(p) || (ts.isForStatement(p) && child !== p.statement)) {
        v(e, 'operator-value-context', 'move this value step into an explicit statement and conditional branch'); return false;
      }
      if (ts.isStatement(p)) break;
    }
    return true;
  }
  function commaValue(e) {
    if (!operatorContext(e)) return;
    const parts = ts.isCommaListExpression(e) ? e.elements : [e.left, e.right];
    for (const part of parts.slice(0, -1)) {
      let p = part; while (ts.isParenthesizedExpression(p)) p = p.expression;
      if (ts.isCallExpression(p) && ts.isPropertyAccessExpression(p.expression) && MUT_NAMES.has(p.expression.name.text) && (isArrayExpr(p.expression.expression) || nonNull(tOf(p.expression.expression)).some((t) => isSetT(t) || isMapT(t)))) return v(p, 'operator-value-context', 'write this mutating method call as a separate statement');
    }
    parts.forEach(expr);
  }
  function operatorValue(e) {
    if (!operatorContext(e)) return;
    const update = ts.isPrefixUnaryExpression(e) || ts.isPostfixUnaryExpression(e);
    const target = update ? e.operand : e.left;
    const rule = update ? 'update-expression' : 'assignment-expression';
    if (update && !isNum(tOf(target))) return v(e, rule, 'increment a numeric local or numeric field');
    if (!update && valueAssignmentWhy(e.operatorToken.kind)) return v(e, rule, valueAssignmentWhy(e.operatorToken.kind)); // one decision with the translator (lower.mjs)
    if (!update && e.operatorToken.kind !== K.EqualsToken && !isNum(tOf(target)) && !(e.operatorToken.kind === K.PlusEqualsToken && isStr(tOf(target)) && isStr(tOf(e.right)))) return v(e, rule, 'use numeric compound assignment or string += with a string value');
    let root = target;
    while (ts.isPropertyAccessExpression(root) || ts.isElementAccessExpression(root)) root = root.expression;
    if (root !== target && ts.isIdentifier(root)) {
      let conflict = false;
      const w = (n) => {
        if (ts.isFunctionLike(n)) return;
        if (ts.isBinaryExpression(n) && n.operatorToken.kind >= K.FirstAssignment && n.operatorToken.kind <= K.LastAssignment) {
          let r = n.left; while (ts.isPropertyAccessExpression(r) || ts.isElementAccessExpression(r)) r = r.expression;
          if (ts.isIdentifier(r) && r.text === root.text) conflict = true;
        }
        if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && [K.PlusPlusToken, K.MinusMinusToken].includes(n.operator)) {
          let r = n.operand; while (ts.isPropertyAccessExpression(r) || ts.isElementAccessExpression(r)) r = r.expression;
          if (ts.isIdentifier(r) && r.text === root.text) conflict = true;
        }
        ts.forEachChild(n, w);
      };
      if (!update) w(e.right);
      if (ts.isElementAccessExpression(target)) w(target.argumentExpression);
      if (conflict) return v(e, 'operator-value-context', 'keep the target root unchanged while evaluating the assignment reference and right side');
    }
    for (let p = e.parent; p && !ts.isFunctionLike(p); p = p.parent) {
      if (ts.isBinaryExpression(p) && p.operatorToken.kind >= K.FirstAssignment && p.operatorToken.kind <= K.LastAssignment && (ts.isPropertyAccessExpression(p.left) || ts.isElementAccessExpression(p.left))) {
        let r = p.left; while (ts.isPropertyAccessExpression(r) || ts.isElementAccessExpression(r)) r = r.expression;
        if (ts.isIdentifier(r) && ts.isIdentifier(root) && r.text === root.text) return v(e, 'operator-value-context', 'keep the target root unchanged while evaluating an enclosing assignment');
      }
      if (ts.isStatement(p)) break;
    }
    if (ts.isPropertyAccessExpression(target) && root.kind !== K.ThisKeyword) {
      let t = target.expression;
      while (ts.isPropertyAccessExpression(t)) { if (nonNull(tOf(t)).length !== (tOf(t).types?.length ?? 1)) return v(e, rule, 'narrow optional paths before assigning'); t = t.expression; }
    }
    exprStmt(e);
    // the statement receiver rule returns early; a value assignment must still check its right side
    if (!update && ts.isPropertyAccessExpression(target) && root.kind === K.ThisKeyword) expr(e.right);
  }

  function expr(e) {
    { const why = typeAssertion(checker, e); if (why) v(e, 'type-assertion', why); } // a value whose type nothing checked, in a slot that reads it as its declared type
    { const er = erasedReferenceSlot(checker, e); if (er && er.rule === 'reference-equality') v(e, er.rule, er.message); } // a reference whose type an assertion erased, compared by identity (a Map key or a Set item is the translator's reference-key, as for an object-keyed Map: the heap core reads keys by identity)
    switch (e.kind) {
      case K.Identifier: return checkIdent(e);
      case K.NumericLiteral: case K.BigIntLiteral: case K.StringLiteral: case K.TrueKeyword: case K.FalseKeyword: case K.NullKeyword: return;
      case K.JsxElement: case K.JsxSelfClosingElement: case K.JsxFragment: return jsx(e);
      case K.JsxExpression: return e.expression ? expr(e.expression) : undefined;
      case K.NoSubstitutionTemplateLiteral: return;
      case K.TemplateExpression: return e.templateSpans.forEach((sp) => expr(sp.expression));
      case K.TaggedTemplateExpression: { // the call of its tag on the site's strings object (its raw parts) and the holes
        if (ts.isPropertyAccessExpression(e.tag)) expr(e.tag.expression); else if (!ts.isIdentifier(e.tag)) v(e, 'template', 'the tag must be a name');
        { const lits = ts.isNoSubstitutionTemplateLiteral(e.template) ? [e.template] : [e.template.head, ...e.template.templateSpans.map((sp) => sp.literal)]; if (!rawTag(checker, e, sf) && lits.some((l) => (l.templateFlags ?? 0) & ts.TokenFlags.ContainsInvalidEscape)) v(e, 'template', 'an invalid escape under a tag: its cooked part is undefined, which the reading of the strings does not hold; escape the backslash or use String.raw'); }
        if (ts.isTemplateExpression(e.template)) e.template.templateSpans.forEach((sp) => expr(sp.expression));
        return;
      }
      case K.RegularExpressionLiteral: return; // an opaque constant: the same literal on both sides is the same value
      case K.ParenthesizedExpression: return expr(e.expression);
      case K.AsExpression: case K.TypeAssertionExpression: case K.SatisfiesExpression: {
        // `as T` is identity at run time: the translator keeps the value when the types agree and otherwise
        // passes it through an uninterpreted conversion, the same on both sides
        return expr(e.expression);
      }
      case K.NonNullExpression: { // `x!` on a value that may be absent is a payload read: carried where the unit's own flow tests it, refused elsewhere
        const id = payloadRead(checker, e);
        if (id && !payloadStatement(checker, e, id) && !nonNullHanded(checker, e)) v(e, 'non-null-assertion', '`x!` on a value that may be null or undefined checks nothing at run time, and here lean cannot test it first (it reads `x!` only on a parameter or local, in a return, a declaration, an expression statement or an if condition of the function itself, outside loops, try and nested functions); test it (`if (x === undefined) ...`) or give it a default (`x ?? d`)');
        return expr(e.expression);
      }
      case K.PrefixUnaryExpression:
        if (e.operator === K.ExclamationToken || e.operator === K.MinusToken) return expr(e.operand);
        if (e.operator === K.PlusPlusToken || e.operator === K.MinusMinusToken) return operatorValue(e);
        if (e.operator === K.TildeToken) { if (!numberOnly(tOf(e.operand))) return v(e, 'bitwise', 'bitwise operands must be numbers; BigInt and opaque coercions need lane B'); return expr(e.operand); }
        if (e.operator === K.PlusToken && (tOf(e.operand).flags & (TF.NumberLike | TF.StringLike | TF.BooleanLike))) return expr(e.operand);
        return v(e, 'unary-coercion', 'unary + coerces; it is outside the subset');
      case K.PostfixUnaryExpression: return operatorValue(e);
      case K.TypeOfExpression: return expr(e.expression); // an uninterpreted read of the run-time type
      case K.DeleteExpression: {
        // `delete r.f` on an optional field, `delete m[k]` on a dictionary, on a local, a parameter or a field of this
        let t = e.expression; while (ts.isParenthesizedExpression(t)) t = t.expression;
        if (!(e.parent && ts.isExpressionStatement(e.parent))) return v(e, 'delete', '`delete` is a statement, not a value');
        if (ts.isElementAccessExpression(t)) { const r = t.expression; if (r.kind === K.ThisKeyword && thisParam) return v(e, 'receiver-write', RECEIVER_WRITE); if (r.kind === K.ThisKeyword || (ts.isPropertyAccessExpression(r) && r.expression.kind === K.ThisKeyword && currentClass)) { expr(t.argumentExpression); return; } let root = r; while (ts.isPropertyAccessExpression(root)) root = root.expression; const o = ts.isIdentifier(root) ? declOf(root) : { kind: null }; if (o.kind !== 'local') return v(e, 'delete', `delete on \`${root.getText(sf)}\`, which this function does not own`); if (aliasHere(o.decl, e)) return v(e, 'alias-mutation', aliasMsg(root.text, o.decl, false)); if (!nonNull(tOf(t.argumentExpression)).every(isStr)) return v(e, 'dynamic-key', 'a dictionary key is a string'); expr(t.argumentExpression); return; }
        if (ts.isPropertyAccessExpression(t)) { let root = t; while (ts.isPropertyAccessExpression(root)) root = root.expression; if (root.kind === K.ThisKeyword) return v(e, 'delete', 'delete of a field of this is outside the subset; assign undefined'); const o = ts.isIdentifier(root) ? declOf(root) : { kind: null }; if (o.kind !== 'local') return v(e, 'delete', `delete on \`${root.getText(sf)}\`, which this function does not own`); if (aliasHere(o.decl, e)) return v(e, 'alias-mutation', aliasMsg(root.text, o.decl, false)); return; }
        return v(e, 'delete', 'delete of this target is outside the subset');
      }
      case K.VoidExpression: return v(e, 'void', '`void` is outside the subset');
      case K.AwaitExpression: return awaitExpr(e);
      case K.YieldExpression:
        if (currentFn?.asteriskToken && !callbackStack.length && ts.isExpressionStatement(e.parent)) return e.expression ? expr(e.expression) : undefined;
        return v(e, 'generator-use', 'yield is a statement; sent values need a step reading');
      case K.ThisKeyword: if (currentClass || objectMethod || thisParam) return; return v(e, 'this', '`this` outside a class method; a free function declares its receiver as a `this` parameter');
      case K.SuperKeyword: { if (currentClass && e.parent && ts.isPropertyAccessExpression(e.parent) && e.parent.parent && ts.isCallExpression(e.parent.parent) && e.parent.parent.expression === e.parent) return; if (currentClass && currentFn && ts.isConstructorDeclaration(currentFn) && e.parent && ts.isCallExpression(e.parent) && e.parent.expression === e) return; return v(e, 'class', '`super` is read only as `super.m(...)` or `super(...)` in a constructor, a call of the parent\'s method'); }
      case K.ClassExpression: return v(e, 'class', 'classes are outside the subset');
      case K.FunctionExpression: case K.ArrowFunction: return callback(e, null); // a function value anywhere: checked as a callback value (its body in the subset; it may hold effects, then it is an opaque value by its text);
      case K.NewExpression: {
        const n = e.expression.getText(sf);
        if ((n === 'Set' || n === 'Map') && e.arguments?.length && (e.arguments.length > 1 || ts.isSpreadElement(e.arguments[0]) || !orderedSource(e.arguments[0]))) return v(e, 'unsupported-call', `new ${n}(...) reads an array, a Map, a Set or one of their iterators; build the entries as an array first`);
        if (n === 'Set' || n === 'Map' || n === 'RegExp') return e.arguments?.forEach(expr);
        if (n === 'Function') return v(e, 'dynamic-eval', '`new Function` is outside the subset');
        const form = promiseForm(e, checker, sf);
        if (form) { if (opaquePromiseDepth) return v(e, 'async', '`new Promise` inside an opaque promise call has no reading'); return readPromise(e, form); }
        // any other constructor: an uninterpreted value built from its arguments (Error, a class, a library object)
        if (ts.isPropertyAccessExpression(e.expression)) expr(e.expression.expression);
        else if (ts.isIdentifier(e.expression) && (Object.hasOwn(EFFECT_GLOBALS, n) ? EFFECT_GLOBALS[n] : undefined) && (Object.hasOwn(EFFECT_GLOBALS, n) ? EFFECT_GLOBALS[n] : undefined) !== 'global-read') return v(e, (Object.hasOwn(EFFECT_GLOBALS, n) ? EFFECT_GLOBALS[n] : undefined), `\`new ${n}\` is outside the subset`);
        return argsOf(e);
      }
      case K.ConditionalExpression: expr(e.condition); expr(e.whenTrue); return expr(e.whenFalse);
      case K.BinaryExpression: return binary(e);
      case K.CallExpression: return call(e);
      case K.PropertyAccessExpression: return propAccess(e);
      case K.MetaProperty: { // stage 5 rank 16: `import.meta` is a fact of the world (a world read); `import.meta.env` is build-injected and `new.target` reads how the function was called
        if (e.keywordToken !== K.ImportKeyword) return v(e, 'unsupported-syntax', '`new.target` reads how the function was called; it is outside the subset');
        let top = e; while (top.parent && ((ts.isParenthesizedExpression(top.parent) || ts.isAsExpression(top.parent) || ts.isNonNullExpression(top.parent) || ts.isTypeAssertionExpression(top.parent)) && top.parent.expression === top)) top = top.parent; // the access may go through a cast: `(import.meta as { url: string }).url`
        if (top.parent && ts.isPropertyAccessExpression(top.parent) && top.parent.expression === top && top.parent.name.text === 'env') return v(top.parent, 'unsupported-syntax', '`import.meta.env` is injected at build time; read it outside the subset');
        return;
      }
      case K.ElementAccessExpression: return elemAccess(e);
      case K.ArrayLiteralExpression:
        for (const el of e.elements) {
          if (ts.isSpreadElement(el)) { if (!isArrayExpr(el.expression) && !generators.pureCall(el.expression) && !collectionIterator(el.expression) && !nonNull(tOf(el.expression)).every((t) => isSetT(t) || isMapT(t))) v(el, 'spread', 'spread works on arrays, sets, maps and their keys(), values() and entries()'); expr(el.expression); }
          else if (ts.isOmittedExpression(el)) v(el, 'unsupported-syntax', 'array holes are outside the subset');
          else expr(el);
        }
        return;
      case K.ObjectLiteralExpression:
        if (e.properties.some(ts.isGetAccessorDeclaration) && !e.properties.every((p) => (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isGetAccessorDeclaration(p)) && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)))) return v(e, 'unsupported-syntax', 'literal getters need fixed named fields; use a class for spread or computed accessors');
        { const why = spreadReadWhy(checker, e); if (why) v(e, 'spread-source', why); } // common.mjs spreadReadWhy: one spread, carried with its rest (open-datatype)
        e.properties.forEach((p) => {
          if (ts.isSpreadAssignment(p)) { if (localMethodLiteral(tOf(p.expression))) return v(p, 'object-method-mutation', 'spreading a method object rebinds its receiver and evaluates getters; copy data fields explicitly'); const cs = copySource(checker, p.expression, p); if (cs.kind === 'refuse') return v(p, 'spread-source', `\`{ ...${p.expression.getText(sf).slice(0, 40)} }\` copies every own key: ${cs.why} (escape spread_source)`); return expr(p.expression); } // a copy carries everything its source carries: built keys, or an uninterpreted copy of the source (common.mjs copySource)
          if (ts.isShorthandPropertyAssignment(p)) return checkIdent(p.name);
          if (ts.isPropertyAssignment(p)) {
            if (literalProtoMember(p)) return v(p, 'prototype', '`__proto__:` in a literal sets the object\'s prototype, not a key; the value reading has only plain objects (prototype Object.prototype); write the key computed as `[\'__proto__\']` for an own key, or leave it out');
            if (ts.isComputedPropertyName(p.name)) { // a dictionary takes any string key; a record with declared keys takes a literal or a union of literals, read as a case split (translate.mjs objectLit keyMembers)
              const lt = literalRecordType(e); const dict = nonNull(lt).every((t) => !!(t.flags & TF.Object) && !!checker.getIndexInfoOfType(t, ts.IndexKind.String) && !checker.getPropertiesOfType(t).length);
              const why = dict ? (nonNull(tOf(p.name.expression)).every(isStr) ? null : 'a dictionary key is a string') : literalKeyWhy(p, lt, e);
              if (why) v(p, 'dynamic-key', why); else expr(p.name.expression);
            }
            if (ts.isArrowFunction(p.initializer)) return callback(p.initializer, null); // a handler in a record: a callback value
            return expr(p.initializer);
          }
          if (p.name && ts.isComputedPropertyName(p.name) && /^Symbol\.(asyncIterator|iterator)$/.test(p.name.expression.getText(sf))) return v(p, 'iterator-protocol', 'custom iterator protocol methods need a step reading; use a generator or an array');
          if ((ts.isMethodDeclaration(p) || ts.isGetAccessorDeclaration(p)) && p.body && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) {
            // a method is deferred; its body may be opaque, but receiver mutation needs a heap
            const saved = objectMethod; objectMethod = p;
            const rootOf = (x) => { while (ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x) || ts.isParenthesizedExpression(x)) x = x.expression; return x; };
            const scan = (x) => {
              const target = ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment ? x.left : (ts.isPrefixUnaryExpression(x) || ts.isPostfixUnaryExpression(x)) && [K.PlusPlusToken, K.MinusMinusToken].includes(x.operator) ? x.operand : ts.isDeleteExpression(x) ? x.expression : null;
              if (target && ts.isIdentifier(rootOf(target))) { const id = rootOf(target), d = checker.getSymbolAtLocation(id)?.valueDeclaration; if (d && !(d.pos >= p.pos && d.end <= p.end)) v(target, 'closure-mutation', 'a literal method cannot change a captured binding; use a class for shared state'); }
              literalThisRules(x, target, e);
              ts.forEachChild(x, scan);
            };
            scan(p.body);
            for (const id of closureReads(checker, p)) {
              const sym = checker.getSymbolAtLocation(id), d = sym?.valueDeclaration;
              if (d && ts.isVariableDeclaration(d) && !(ts.getCombinedNodeFlags(d) & ts.NodeFlags.Const)) v(id, 'object-method-capture', 'a literal method needs stable captured bindings; use a class for shared changing state');
              let owner = p.parent; while (owner && !ts.isFunctionLike(owner)) owner = owner.parent;
              let changed = false;
              const writesCapture = (x) => {
                const target = ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment ? x.left : (ts.isPrefixUnaryExpression(x) || ts.isPostfixUnaryExpression(x)) && [K.PlusPlusToken, K.MinusMinusToken].includes(x.operator) ? x.operand : ts.isDeleteExpression(x) ? x.expression : ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && MUT_NAMES.has(x.expression.name.text) ? x.expression.expression : null;
                if (target && ts.isIdentifier(rootOf(target)) && checker.getSymbolAtLocation(rootOf(target)) === sym) changed = true;
                ts.forEachChild(x, writesCapture);
              };
              if (owner) writesCapture(owner.body);
              if (changed) v(id, 'object-method-capture', 'a literal method captures an unchanging value; copy mutable data before capturing it');
            }
            objectMethod = saved; return;
          }
          return v(p, 'unsupported-syntax', 'literal setters and computed methods need a class accessor or a named method');
        });
        return;
      case K.SpreadElement: return v(e, 'spread', 'spread is allowed in array and record literals only');
      case K.CommaListExpression: return commaValue(e);
      default: return v(e, 'unsupported-syntax', `expression ${ts.SyntaxKind[e.kind]} is outside the subset`);
    }
  }

  const isFloorDiv = (n) => ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'Math' && (n.expression.name.text === 'floor' || n.expression.name.text === 'trunc');
  let floorDepth = 0;
  function binary(e) {
    const op = e.operatorToken.kind;
    { const po = plainObjectTest(checker, e, sf); if (po) { if (po.refuse) return v(e, 'prototype', po.refuse); return expr(po.subject); } } // the plain-object test on a record value
    if (op === K.EqualsToken || (op >= K.FirstAssignment && op <= K.LastAssignment)) return operatorValue(e);
    if (op === K.SlashToken) {
      const lt = tOf(e.left), rt = tOf(e.right);
      if (floorDepth === 0 && !(lt.flags & TF.BigIntLike) && !fileReal) return v(e, 'division', '`/` on numbers is real division; write Math.floor(a / b) for integer division');
      expr(e.left); return expr(e.right);
    }
    if (op === K.AsteriskAsteriskToken) { expr(e.left); expr(e.right); return; } // a power: an uninterpreted function of both sides
    if ([K.AmpersandToken, K.BarToken, K.CaretToken, K.LessThanLessThanToken, K.GreaterThanGreaterThanToken, K.GreaterThanGreaterThanGreaterThanToken].includes(op)) {
      if (![e.left, e.right].every((x) => numberOnly(tOf(x)))) return v(e, 'bitwise', 'bitwise operands must be numbers; BigInt and opaque coercions need lane B');
      expr(e.left); return expr(e.right);
    }
    if (op === K.EqualsEqualsToken || op === K.ExclamationEqualsToken) {
      const nul = (x) => { while (ts.isParenthesizedExpression(x)) x = x.expression; return x.kind === K.NullKeyword || (ts.isIdentifier(x) && x.text === 'undefined'); };
      if (nul(e.left) || nul(e.right)) { expr(e.left); return expr(e.right); } // loose nullish equality tests both tags; strict equality tests only its own tag
      const prim = (t) => (t.flags & TF.Union ? t.types : [t]).every((x) => !!(x.flags & (TF.NumberLike | TF.StringLike | TF.BooleanLike | TF.Null | TF.Undefined)) && !(x.flags & TF.BigIntLike));
      if (prim(tOf(e.left)) && prim(tOf(e.right))) { expr(e.left); return expr(e.right); } // between primitives == follows the coercion table (number, string, boolean, null, undefined), member by member on a union
      return v(e, 'loose-equality', 'use === and !== with an object, bigint or symbol operand; between primitives == follows the coercion table', eqeqeqSite(e));
    }
    if (op === K.InstanceOfKeyword) {
      expr(e.left);
      if (!ts.isIdentifier(e.right)) return v(e.right, 'instanceof-constructor', 'use a named ordinary constructor for instanceof; dynamic constructors may run effects');
      const symbol = checker.getSymbolAtLocation(e.right);
      const d = (symbol && symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol)?.valueDeclaration;
      if (d && (ts.isParameter(d) || ts.isVariableDeclaration(d)) && !d.getSourceFile().isDeclarationFile) return v(e.right, 'instanceof-constructor', 'use a class declaration for instanceof; a constructor value needs a runtime identity');
      const visited = new Set();
      const custom = (c) => {
        if (!c || !ts.isClassDeclaration(c) || visited.has(c)) return false;
        visited.add(c);
        return c.members.some((m) => m.name && ts.isComputedPropertyName(m.name) && /hasInstance/.test(m.name.getText())) || c.heritageClauses?.some((h) => h.types.some((t) => { const s = checker.getSymbolAtLocation(t.expression); return custom((s && s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s)?.valueDeclaration); }));
      };
      if (custom(d)) v(e.right, 'instanceof-constructor', 'a custom Symbol.hasInstance may run effects; use an ordinary constructor');
      return;
    }
    if (op === K.InKeyword) { // required properties and dictionaries are exact (an own key or a name of Object.prototype); open-record absence stays uninterpreted
      const pr = inPrototypeReach(checker, sf, e); // the made object reaches this unit (common.mjs prototypeReach); other units keep the reading
      if (pr) return v(e, 'prototype', `this file makes an object whose prototype is not Object.prototype (line ${lineOf(sf, pr.maker.getStart(sf))}), and ${pr.why}; \`in\` reads the prototype; test an own key with \`Object.prototype.hasOwnProperty.call(o, k)\``);
      { const why = openRecordIn(checker, e.left, tOf(e.right)); if (why) return v(e, 'dynamic-key', why); } // an open record (common.mjs openRecordIn)
      expr(e.left); expr(e.right); return;
    }
    if (op === K.CommaToken) return commaValue(e);
    if (!(ARITH.has(op) || CMP.has(op) || EQ.has(op) || LOGIC.has(op))) return v(e, 'bitwise', 'bitwise and shift operators are outside the subset');
    expr(e.left); expr(e.right);
    if (LOGIC.has(op) && (isJsxNode(e.left) || isJsxNode(e.right))) return; // `cond && <X/>`: a conditional element
    const lt = tOf(e.left), rt = tOf(e.right);
    if (op === K.PlusToken) {
      const ok = (isNum(lt) && isNum(rt)) || isStr(lt) || isStr(rt) || isAny(lt) || isAny(rt);
      if (!ok) v(e, 'mixed-types', '+ adds two numbers or joins to a string');
    }
    if (CMP.has(op) && (isStr(lt) || isStr(rt)) && !(isStr(lt) && isStr(rt)) && !(isAny(lt) || isAny(rt))) v(e, 'string-order', 'compare two strings, or convert both operands explicitly');
    if (EQ.has(op)) {
      const nul = (x) => { while (ts.isParenthesizedExpression(x)) x = x.expression; return x.kind === K.NullKeyword || (ts.isIdentifier(x) && x.text === 'undefined'); };
      // a branded number stays a reference comparison here: its carrier is opaque with an equality, and === is not reflexive on NaN
      const eqPrim = (x) => { const b = primitiveBrand(x); return isPrim(x) && !(b && b.flags & TF.NumberLike); };
      const prim = (t) => nonNull(t).every((x) => eqPrim(x) || isAny(x) || !!(x.flags & TF.TypeParameter)); // a type parameter is compared by value
      const litSide = (x) => ts.isStringLiteral(x) || ts.isNumericLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x) || x.kind === K.TrueKeyword || x.kind === K.FalseKeyword;
      // a comparison with a primitive on either side is a value comparison; only record against record (or array against array) compares references
      const mixed = (t) => { const ps = nonNull(t); return ps.some((x) => eqPrim(x)) && ps.some((x) => !isPrim(x) && !isAny(x)); };
      // against a literal (a negated number included) === is true only on the literal's primitive arm holding its value
      const eqLit = (x) => { x = unparenX(x); return litSide(x) || (ts.isPrefixUnaryExpression(x) && x.operator === K.MinusToken && ts.isNumericLiteral(x.operand)); };
      if (!nul(e.left) && !nul(e.right) && (mixed(lt) || mixed(rt)) && !eqLit(e.left) && !eqLit(e.right)) v(e, 'mixed-types', 'a value that is sometimes a primitive and sometimes a record or array compares with === only against a literal; narrow it before comparing it with another value');
      else if (!nul(e.left) && !nul(e.right) && !litSide(e.left) && !litSide(e.right) && !prim(lt) && !prim(rt) && !(plainNode(lt) && plainNode(rt))) v(e, 'reference-equality', '=== on arrays and records compares references; compare fields'); // two plain data records or arrays: node identity, which the heap core reads as Ref equality (heap.mjs); outside the core the identity guard withholds the value reading's lemma
    }
  }

  // an optional call `f?.(x)` is `if f is absent then absent else f(x)`: the arguments and the call run only when the
  // callee is present. The callee is a local function value, a function field of a record path rooted at a local (each
  // link a plain record, the last one optional under `?.`), or a function field of `this` in a class; the expression
  // around it holds no assignment, update or comma, whose value reading evaluates every operand before any branch
  function call(e) {
    const generatorDecl = checker.getResolvedSignature(e)?.declaration;
    const producer = [...units.values()].find((u) => u.fn === generatorDecl && u.fn.asteriskToken);
    if (producer) { const shape = generators.shape(producer); if (shape.rule) v(e, shape.rule, shape.message); }
    conditionalSpreadArgs(e);
    if (reactHook(checker, e) && hookOutOfOrder(e)) v(e, 'hook-order', 'a hook is called under a branch, a loop, a nested function or after an early return; hooks run at the top of the render in a fixed order');
    if (['useMemo', 'useCallback', 'useEffect'].includes(reactHook(checker, e))) reactCapture(e.arguments[0]);
    const form = promiseForm(e, checker, sf);
    if (form && !opaquePromiseDepth) { if (readPromise(e, form)) return; return opaquePromise(() => call(e)); }
    const f = e.expression;
    if (moduleLoader(checker, e, sf, current)) return argsOf(e);
    { const md = metadataCall(checker, e, sf); if (md) { if (!(ts.isIdentifier(f.expression) && f.expression.text === 'Reflect')) expr(f.expression); return e.arguments.forEach((a) => expr(a)); } } // a metadata API of the decorator table (translate/decorators.json): the one admitted use of Reflect, a cell of the world
    { const ok = ownKeyTest(checker, e, sf); if (ok) { if (ok.refuse) return v(e, 'prototype', ok.refuse); expr(ok.obj); return expr(ok.key); } } // the own-key test on a dictionary or a record of required fields
    if (e.questionDotToken) { const shape = optionalCallShape(checker, e, sf, { current: optionalScope(e, current), currentClass, objectMethod, thisParam, units }).sourcePathAdmission; if (shape.why) v(e, 'optional-chain', shape.why); }
    if (ts.isIdentifier(f)) {
      checkIdent(f, true);
      const o = declOf(f);
      if (o.kind === 'local') return argsOf(e);
      if (o.kind === 'unit') {
        const u = units.get(f.text);
        if (u && !e.arguments.some(ts.isSpreadElement) && !u.params.some((p) => p.dotDotDotToken)) { const req = u.params.filter((p) => !p.initializer && !p.questionToken && !p.dotDotDotToken).length; if (e.arguments.length < req || e.arguments.length > u.params.length) v(e, 'unsupported-call', `${f.text} takes ${req === u.params.length ? req : `${req} to ${u.params.length}`} arguments`); }
        if (u?.fn.asteriskToken && !u.isAsync && !immediateGeneratorConsumer(e, checker, sf)) v(e, 'generator-use', 'consume a pure generator directly in for-of, spread, Array.from or yield*');
        if (u && u.isAsync && !u.fn.asteriskToken && !(e.parent && ts.isAwaitExpression(e.parent)) && !promiseConsumed(e, checker, sf)) v(e, 'async', 'an async unit is called without await');
      }
      if (o.kind === 'unit') { const uRest = units.get(e.expression.text); const restOk = !!(uRest && uRest.params.some((p) => p.dotDotDotToken)); e.arguments.forEach((a, i) => { if (ts.isSpreadElement(a)) { if (restOk && i === uRest.params.length - 1 && isArrayExpr(a.expression)) expr(a.expression); else v(a, 'spread', 'a spread argument goes to a rest parameter, as the last argument'); } else if (!ts.isArrowFunction(a)) expr(a); else v(a, 'function-value', 'a same-file function takes values, not callbacks'); }); return; }
      return argsOf(e);
    }
    if (ts.isPropertyAccessExpression(f)) {
      // `a?.m()`: the call happens when a is present; the result is an Option (the receiver's type says whether it may be absent)
      const recv = f.expression, name = f.name.text;
      const rt = asInstance(tOf(recv)); // a receiver typed `this` (a fluent call's result) is an instance of the class
      if (recv.kind === K.ThisKeyword) { if (!currentClass && !objectMethod && !thisParam) return v(e, 'this', '`this` outside a class method'); return argsOf(e); }
      if (ts.isIdentifier(recv) && (name === 'call' || name === 'apply' || name === 'bind') && declOf(recv).kind === 'unit') { // `h.call(o, a)` / `h.apply(o, [a])` on a same-file function: the receiver is its first operand (the declared `this` parameter, else ignored); `bind` fixes a receiver for a later call, outside the subset
        if (name === 'bind') return v(e, 'bound-function', '`bind` fixes a receiver for a later call; call the function with its receiver instead', uselessCallSite(e, units.get(recv.text)));
        if (!e.arguments.length) return v(e, 'unsupported-call', '`call` and `apply` take the receiver first');
        if (name === 'apply' && (e.arguments.length > 2 || (e.arguments[1] && !(ts.isArrayLiteralExpression(unparenX(e.arguments[1])) && !unparenX(e.arguments[1]).elements.some(ts.isSpreadElement))))) return v(e, 'unsupported-call', '`apply` takes its arguments as one array literal');
        return argsOf(e);
      } // a method of this class, or a function-typed field
      if (ts.isIdentifier(recv) && recv.text === 'Math' && declOf(recv).kind === 'global') {
        void 0; // Math.random is a world transition (version 3)
        if (name === 'floor' || name === 'trunc') { floorDepth++; e.arguments.forEach(expr); floorDepth--; return; }
        if (name === 'max' || name === 'min') {
          if (!nonemptyMathArgs(checker, e)) v(e, 'math-empty', 'Math.min/max need a nonempty list; use xs.length > 0 ? Math.max(...xs) : a fallback');
          if (e.arguments.some(ts.isSpreadElement) || e.arguments.length !== 2) { const numeric = (a) => { if (ts.isSpreadElement(a) && ts.isArrayLiteralExpression(a.expression)) return a.expression.elements.every(numeric); const t = ts.isSpreadElement(a) ? checker.getTypeArguments(tOf(a.expression))[0] : tOf(a); return !!t && (t.flags & TF.Union ? t.types : [t]).every((x) => !!(x.flags & TF.NumberLike)); }; if (!e.arguments.every(numeric)) v(e, 'spread', 'Math sequence arguments must be numbers; narrow opaque values before spreading'); }
          return e.arguments.forEach((a) => ts.isSpreadElement(a) ? spreadArray(a) : expr(a));
        }
        return argsOf(e);
      }
      if (ts.isIdentifier(recv) && PURE_GLOBALS.has(recv.text) && declOf(recv).kind === 'global') { const refused = objectCallRefusal(e, recv, f.name.text); if (refused) return refused; return argsOf(e); }
      { // `C.m(args)`: a static method of a same-file class is the unit `C.m`, called as a top-level unit is
        const st = sameFileStatic(f);
        if (st?.kind === 'method') {
          const u = units.get(`${st.cls.name.text}.${name}`);
          if (!e.arguments.some(ts.isSpreadElement) && !u.params.some((p) => p.dotDotDotToken)) { const req = u.params.filter((p) => !p.initializer && !p.questionToken && !p.dotDotDotToken).length; if (e.arguments.length < req || e.arguments.length > u.params.length) v(e, 'unsupported-call', `${st.cls.name.text}.${name} takes ${req === u.params.length ? req : `${req} to ${u.params.length}`} arguments`); }
          if (u.fn.asteriskToken) return v(e, 'generator-use', 'consume a static generator through a top-level generator function');
          if (u.isAsync && !(e.parent && ts.isAwaitExpression(e.parent)) && !promiseConsumed(e, checker, sf)) v(e, 'async', 'an async unit is called without await');
          return argsOf(e);
        }
      }
      const parts = nonNull(rt);
      if (parts.some(isAny)) {
        // an opaque receiver: the call is an uninterpreted external of (receiver, arguments); no callbacks, no mutation names
        if (['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'set', 'add', 'delete', 'clear', 'fill', 'copyWithin'].includes(name) && e.parent && !ts.isExpressionStatement(e.parent)) { const own = ts.isIdentifier(recv) && declOf(recv).kind === 'local' && !isParam(declOf(recv).decl); return v(e, own ? 'opaque-mutation' : 'param-mutation', `.${name}() on \`${recv.getText(sf).slice(0, 40)}\`, an opaque value${own ? ' this function holds' : ''}, used as a value: the call may mutate it`); } // as a statement it is a transition (checked above)
        expr(recv);
        return argsOf(e);
      }
      if (parts.every((t) => isArrayLike(checker, t)) && ARRAY_METHODS.has(name)) {
        if (['map', 'filter', 'find', 'findIndex', 'some', 'every', 'flatMap', 'reduce'].includes(name)) {
          const cb = e.arguments[0];
          const sig = cb && checker.getSignaturesOfType(tOf(cb), ts.SignatureKind.Call)[0];
          const asyncCb = !!(cb?.modifiers?.some((m) => m.kind === K.AsyncKeyword) || (sig && nonNull(sig.getReturnType()).some((t) => isPromiseT(t) || t.symbol?.name === 'PromiseLike')));
          if (asyncCb && ['filter', 'find', 'findIndex', 'some', 'every'].includes(name)) return v(e, 'async-predicate', `${name} does not await its predicate: a Promise is truthy even when it resolves false; await values with Promise.all(map(...)), then use a synchronous predicate`);
          if (asyncCb && name === 'reduce') return v(e, 'async-reduce', 'reduce passes a Promise accumulator without waiting; use a for-of loop with await');
          if (asyncCb && !underPromiseAll(e)) return v(e, 'async-callback', `${name} does not await its callbacks; use await Promise.all(xs.${name}(...))`);
          if (e.arguments.length > (name === 'reduce' ? 2 : 1)) return v(e, 'callback-form', 'a callback thisArg is outside the subset; capture the receiver in an arrow');
          if (cb && ts.isIdentifier(cb) && (!['unit', 'local'].includes(declOf(cb).kind) || callbackNeedsLoop(cb))) return namedCallback(e, cb, name, recv, asyncCb); // a body read elsewhere is a transition
          if (cb && ts.isArrowFunction(cb)) {
            if (cb.type && ts.isTypePredicateNode(cb.type) && callbackNeedsLoop(cb)) return v(cb, 'callback-result', 'an effectful type-predicate callback needs an explicit for-of loop with a type guard');
            if (sig.getReturnType().symbol?.name === 'PromiseLike') return v(cb, 'callback-result', 'a thenable callback needs an async arrow with an explicit await');
            if (name === 'flatMap' && !asyncCb && callbackNeedsLoop(cb)) { const parts = nonNull(sig.getReturnType()); if (parts.some((t) => isArrayLike(checker, t)) && !parts.every((t) => isArrayLike(checker, t))) return v(cb, 'callback-result', 'an effectful flatMap callback returns either arrays on every path or scalar values on every path; use a for-of loop for mixed results'); }
            if (callbackNeedsLoop(cb)) { loopCallbacks.add(cb); // stage 5 rank 19: its body is a loop body (outer cells are its state); stage 5 rank 13: the element may be a destructured pattern (no rest) or carry a default the element type never takes; the index and the accumulator stay plain names
              const elemAt = name === 'reduce' ? 1 : 0; const nParams = cb.parameters.length;
              if (nParams < elemAt + 1 || nParams > 2) return v(cb, 'callback-form', 'an effectful array callback takes the element (and an index), or the accumulator and the element; an extra parameter is outside the subset');
              const bad = cb.parameters.map((p, i) => effectfulParamWhy(p, i === elemAt, name)).find(Boolean);
              if (bad) return v(cb, 'callback-form', bad);
            }
            if (asyncCb && !orderedAsyncCallback(cb)) return v(cb, 'promise-all-order', 'Promise.all does not order work after await; use a for-of loop with await for ordered effects');
            checkCallbackControl(cb);
            if (underPromiseAll(e) && ['map', 'flatMap'].includes(name)) {
              if (cb.parameters.length < 1 || cb.parameters.length > 2 || cb.parameters.some((p) => !ts.isIdentifier(p.name) || p.initializer || p.dotDotDotToken || p.questionToken)) return v(cb, 'callback-form', 'Promise.all callback loops take one element name and an optional index name');
              expr(recv);
              callbackStack.push(cb);
              const savedLoop = loopDepth, savedEach = forEachDepth; loopDepth = 0; forEachDepth = 0;
              try { for (const p of cb.parameters) checkType(tOf(p.name), p); if (ts.isBlock(cb.body)) stmts(cb.body.statements); else expr(cb.body); }
              finally { callbackStack.pop(); loopDepth = savedLoop; forEachDepth = savedEach; }
              return;
            }
          }
        }
        if (name === 'forEach') {
          // `xs.forEach((x) => body)` is a loop over xs: the body is checked as a loop body (an outer local may change)
          const cb = e.arguments[0]; const r0 = e.expression.expression; const rt0 = tOf(r0);
          const iterable = isArrayExpr(r0) || nonNull(rt0).every((t) => isSetT(t) || isMapT(t)) || nonNull(rt0).some(isAny);
          if (e.arguments.length === 1 && ts.isArrowFunction(cb) && (cb.modifiers?.some((m) => m.kind === K.AsyncKeyword) || isPromiseT(checker.getSignatureFromDeclaration(cb).getReturnType()))) return v(e, 'foreach', 'forEach does not wait for an async callback: the function returns before the steps finish; write `for (const x of xs)` and await inside');
          // the second parameter, over an array, is the index (ECMA-262 23.1.3.15: the position, 0 below the length read
          // once): a plain name, read as the loop's position; a Set or Map passes another value there, never read here
          const indexed = ts.isArrowFunction(cb) && cb.parameters.length === 2 && isArrayExpr(r0) && ts.isIdentifier(cb.parameters[1].name) && !cb.parameters[1].initializer && !cb.parameters[1].dotDotDotToken && !cb.parameters[1].questionToken;
          if (e.arguments.length === 1 && ts.isArrowFunction(cb) && (cb.parameters.length === 1 || indexed) && ts.isIdentifier(cb.parameters[0].name) && iterable) {
            let use = e; while (use.parent && ts.isParenthesizedExpression(use.parent)) use = use.parent;
            const outer = use.parent;
            if (!(outer && (ts.isExpressionStatement(outer) || (ts.isArrowFunction(outer) && outer.body === use && outer.parent && ts.isCallExpression(outer.parent) && ts.isPropertyAccessExpression(outer.parent.expression) && outer.parent.expression.name.text === 'forEach')))) return v(e, 'foreach', 'forEach is read as a statement; put it in a block before returning a value');
            expr(recv); checkCallbackControl(cb); if (indexed) indexedForEach.push(e);
            checkType(tOf(cb.parameters[0].name), cb.parameters[0]);
            loopDepth++; forEachDepth++;
            try { if (ts.isBlock(cb.body)) stmts(cb.body.statements); else exprStmt(cb.body); } finally { loopDepth--; forEachDepth--; }
            return;
          }
          return v(e, 'foreach', 'forEach runs a callback for its effects; write `for (const x of xs)` so the state comes out of the loop, or pass an arrow with one parameter (and an index, over an array)');
        }
        if (name === 'sort' || name === 'reverse') {
          // in place on a value nobody else holds (a literal, a spread copy, a call result): the result is a new sequence
          if (ts.isIdentifier(recv) || ts.isPropertyAccessExpression(recv) || ts.isElementAccessExpression(recv)) { const own = ts.isIdentifier(recv) && declOf(recv).kind === 'local' && !isParam(declOf(recv).decl); return v(e, own ? 'in-place-mutation' : 'param-mutation', own ? `${name} changes \`${recv.text}\` in place; write \`${recv.text} = [...${recv.text}].${name}(...)\`` : `${name} mutates in place; sort a copy: [...xs].${name}()`); }
          expr(recv); if (e.arguments[0]) callback(e.arguments[0], 2); return;
        }
        if (name === 'push') return v(e, 'param-mutation', 'push is a statement on a local only');
        expr(recv);
        const cbNames = { map: 2, filter: 2, some: 2, every: 2, find: 2, findIndex: 2, flatMap: 2, reduce: 2 }; // the element, and the index when the callback takes two parameters
        if (Object.hasOwn(cbNames, name)) {
          if (!e.arguments.length) return v(e, 'unsupported-call', `${name} needs a callback`);
          callback(e.arguments[0], cbNames[name]);
          // reduce without an initial value (ECMA-262 23.1.3.24): the first element is the accumulator, the fold runs over the
          // rest, and an empty array throws a TypeError; read for an inline pure arrow only (no loop of effects to fault in)
          if (name === 'reduce' && e.arguments.length === 1 && ts.isArrowFunction(e.arguments[0]) && !callbackNeedsLoop(e.arguments[0])) return;
          if (name === 'reduce') { if (e.arguments.length !== 2) return v(e, 'unsupported-call', 'reduce needs a callback and an initial value'); expr(e.arguments[1]); }
          return;
        }
        return e.arguments.forEach((a) => ts.isArrowFunction(a) ? v(a, 'function-value', 'unexpected callback') : expr(a));
      }
      if (parts.every(isStr) && STRING_METHODS.has(name)) { expr(recv); return argsOf(e); }
      if (parts.every((t) => !!(t.flags & TF.NumberLike)) && NUMBER_METHODS.has(name)) { expr(recv); return argsOf(e); } // a formatting of a number: pure
      if (parts.every(isSetT) && SET_METHODS.has(name)) { if (name === 'forEach' || name === 'clear') return v(e, 'unsupported-call', name === 'forEach' ? 'Set.forEach is outside the subset; write for (const x of s)' : 'Set.clear is a statement on a local'); if (['keys', 'values', 'entries'].includes(name) && !iteratorConsumed(e)) return v(e, 'collection-iterator', `s.${name}() is an iterator its first read uses up; spread it, loop over it with for-of or pass it to Array.from where it is made`); expr(recv); return e.arguments.forEach(expr); }
      if (parts.every(isMapT) && MAP_METHODS.has(name)) { if (name === 'forEach' || name === 'clear') return v(e, 'unsupported-call', name === 'forEach' ? 'Map.forEach is outside the subset; write for (const [k, v] of m)' : 'Map.clear is a statement on a local'); if (['keys', 'values', 'entries'].includes(name) && !iteratorConsumed(e)) return v(e, 'collection-iterator', `m.${name}() is an iterator its first read uses up; spread it, loop over it with for-of or pass it to Array.from where it is made`); expr(recv); return e.arguments.forEach(expr); }
      if (libraryRowCall(e, recv, name, rt)) return; // the stage 5 library rows (design/library-rows.md)
      // a method call on an external value (an imported object or a record with methods): uninterpreted
      if (ts.isIdentifier(recv)) { const o = declOf(recv); if (o.kind === 'import' || o.kind === 'other' || o.kind === 'module') return argsOf(e); }
      expr(recv);
      if (parts.every(isPromiseT) && ['then', 'catch', 'finally'].includes(name)) return argsOf(e); // a promise chain: an outside call; its handlers are opaque callbacks
      if (parts.every(isRecordish)) return argsOf(e); // a method of a record type (an interface with methods, a class instance): uninterpreted, keyed by the type
      if (name === 'toString' && !e.arguments.length) return v(e, 'unsupported-call', memberRow('tostring-object').message(checker.typeToString(rt)));
      if (parts.length > 1) return v(e, 'unsupported-call', memberRow('method-on-union').message(name, checker.typeToString(rt)));
      return v(e, 'unsupported-call', `method .${name}() on ${checker.typeToString(rt)} is outside the subset`);
    }
    if (e.expression.kind === K.SuperKeyword && currentClass && currentFn && ts.isConstructorDeclaration(currentFn)) return argsOf(e); // `super(args)` in a constructor: the parent's constructor on this handle, a transition
    { const b = unparenX(f); if (ts.isCallExpression(b) && ts.isPropertyAccessExpression(b.expression) && b.expression.name.text === 'bind' && ts.isIdentifier(b.expression.expression) && declOf(b.expression.expression).kind === 'unit') return call(b); } // `f.bind(r, a)(b)` on a same-file function: the bind is the refusal, and its site decides the label
    return v(e, 'unsupported-call', 'calls through computed callees are outside the subset');
  }
  // the stage 5 library rows (translate/library.json, `lane: ordinary`; design/library-rows.md): true when the call is one
  // of them, admitted or refused by name
  function libraryRowCall(e, recv, name, rt) {
    const parts = nonNull(rt); if (!parts.length) return false;
    const arr = parts.every((t) => isArrayLike(checker, t)), str = parts.every(isStr);
    const isGlobal = (id) => declOf(id).kind === 'global';
    const noSpread = () => !e.arguments.some(ts.isSpreadElement);
    const refuse = (rule, msg) => { v(e, rule, msg); return true; };
    const admit = () => { expr(recv); e.arguments.forEach((a) => expr(a)); return true; };
    if (arr && ARRAY_VALUE_MUTATORS.has(name)) {
      if (!noSpread() || (name !== 'splice' && e.arguments.length)) return refuse('unsupported-call', name === 'splice' ? 'splice as a value takes plain arguments' : `${name} takes no argument`);
      if (e.flags & ts.NodeFlags.OptionalChain) return refuse('unsupported-call', memberRow('optional-chain-mutator').message(name));
      if (freshArray(checker, recv, isGlobal)) return admit(); // nobody else holds the receiver: only the value is read
      const r = unparenX(recv);
      const o = ts.isIdentifier(r) ? declOf(r) : null;
      if (!o || o.kind !== 'local') return refuse('unsupported-call', memberRow('world-field-mutator').message(name, recv.getText(sf).slice(0, 40)));
      if (isParam(o.decl)) return refuse('param-mutation', `.${name}() as a value changes the parameter \`${r.text}\`; copy it to a local first`);
      if (aliasHere(o.decl, e)) return refuse('alias-mutation', `\`${r.text}\` is another name for a value this function was handed; copy it first`);
      if (!ownedHere(o.decl) || callbackStack.length || forEachDepth) return refuse('closure-mutation', `.${name}() as a value inside a callback changes \`${r.text}\`; use a for-of loop`);
      const site = unconditionalSite(e);
      if (!site) return refuse('mutator-value', `.${name}() as a value runs only on some paths here (a condition, a short circuit, a loop header); bind it to a const in its own statement first`);
      if (readsOf(checker, site.scope, checker.getSymbolAtLocation(r)) !== 1) return refuse('mutator-value', `\`${r.text}\` is read again in the statement that calls .${name}() on it; read it in its own statement`);
      return admit();
    }
    if (arr && name === 'fill') {
      if (!noSpread() || !e.arguments.length || e.arguments.length > 3) return refuse('unsupported-call', 'fill takes a value and an optional start and end');
      if (!freshArray(checker, recv, isGlobal)) return refuse('in-place-mutation', 'fill changes its receiver in place and returns it; fill a fresh array (`new Array(n).fill(v)`, `[...xs].fill(v)`)');
      return admit();
    }
    if (arr && (name === 'toSorted' || name === 'toReversed')) {
      if (name === 'toReversed' && e.arguments.length) return refuse('unsupported-call', 'toReversed takes no argument');
      if (e.arguments.length > 1) return refuse('unsupported-call', 'toSorted takes one comparator');
      expr(recv); if (e.arguments[0]) { const cb = e.arguments[0]; if (callbackNeedsLoop(cb)) return refuse('callback-form', 'the comparator of toSorted is a pure function of two elements'); callback(cb, 2); }
      return true;
    }
    if (arr && (name === 'findLast' || name === 'findLastIndex')) {
      const cb = e.arguments[0];
      if (e.arguments.length !== 1 || !(ts.isArrowFunction(cb) || ts.isIdentifier(cb))) return refuse('unsupported-call', `${name} takes one callback`);
      if (ts.isArrowFunction(cb) && (cb.parameters.length !== 1 || cb.modifiers?.some((m) => m.kind === K.AsyncKeyword))) return refuse('callback-form', `the callback of ${name} takes the element only (an index counts from the end); use a for loop over the indices`);
      if (callbackNeedsLoop(cb)) return refuse('callback-form', `the callback of ${name} is a pure predicate; an effect needs a for loop`);
      expr(recv); callback(cb, 1); return true;
    }
    if (arr && name === 'lastIndexOf') {
      if (e.arguments.length !== 1 || !noSpread()) return refuse('unsupported-call', 'lastIndexOf takes one value (a start index stays out)');
      const el = checker.getIndexTypeOfType?.(parts[0], ts.IndexKind.Number);
      if (!el || !nonNull(el).every(isPrim)) return refuse('unsupported-call', 'lastIndexOf compares by identity; on objects it is outside the subset');
      return admit();
    }
    if (arr && name === 'toString') return e.arguments.length ? refuse('unsupported-call', 'toString on an array takes no argument') : admit();
    if (name === 'toString' && primitiveText(rt) && !parts.every((t) => !!(t.flags & TF.NumberLike))) return e.arguments.length ? refuse('unsupported-call', 'toString with a radix is read on numbers only') : admit();
    if (LOCALE_READS.has(name) && (str || parts.every((t) => !!(t.flags & (TF.NumberLike | TF.BigIntLike))))) {
      if (str && name === 'toLocaleString') return false;
      if (!str && name !== 'toLocaleString') return false;
      if (callbackStack.length && !callbackStack.every((c) => loopCallbacks.has(c))) return refuse('unsupported-call', memberRow('locale-in-callback').message(name)); // every enclosing callback is a loop body, so the transitions run in index order
      if (!noSpread()) return refuse('unsupported-call', `.${name}() takes plain arguments`);
      return admit();
    }
    if (str && name === 'substr') return noSpread() && e.arguments.length <= 2 && e.arguments.every((a) => !!(tOf(a).flags & TF.NumberLike)) ? admit() : refuse('unsupported-call', 'substr takes a numeric start and an optional numeric length');
    if (str && name === 'matchAll') { // the matches start at the pattern's lastIndex: a literal (a new object) or a string pattern starts at 0
      const a = e.arguments[0] && unparenX(e.arguments[0]);
      if (e.arguments.length !== 1 || !noSpread()) return refuse('unsupported-call', 'matchAll takes one pattern');
      if (ts.isRegularExpressionLiteral(a)) return a.text.slice(a.text.lastIndexOf('/') + 1).includes('g') ? admit() : refuse('unsupported-call', 'matchAll needs the g flag; without it the call throws a TypeError');
      if (isStr(tOf(a))) return admit();
      const fresh = freshRegexFlags(a, isGlobal); // `new RegExp(source, "g")`: a new object, lastIndex 0
      if (fresh !== null) return fresh.includes('g') && !fresh.includes('y') ? admit() : refuse('unsupported-call', 'matchAll needs the g flag (and not y); without it the call throws a TypeError');
      if (ts.isIdentifier(a) && regexNeverAdvanced(checker, a, sf, isGlobal) !== null) return admit(); // a const g pattern nothing in the file advances: lastIndex stays 0 (library-rows.mjs, row matchall-named)
      return refuse('unsupported-call', memberRow('matchall-named').message());
    }
    if (str && name === 'search') return e.arguments.length === 1 && noSpread() ? admit() : refuse('unsupported-call', 'search takes one pattern');
    return false;
  }
  // `.map(cb)` directly under an awaited `Promise.all(...)`: the callback is a loop body (its returns are collected values)
  const underPromiseAll = (call) => { let arg = call; while (arg.parent && ts.isParenthesizedExpression(arg.parent)) arg = arg.parent; const p = arg.parent; if (!(p && ts.isCallExpression(p) && p.arguments.length === 1 && p.arguments[0] === arg && ts.isPropertyAccessExpression(p.expression) && p.expression.name.text === 'all' && ts.isIdentifier(p.expression.expression) && p.expression.expression.text === 'Promise')) return false; let q = p.parent; while (q && ts.isParenthesizedExpression(q)) q = q.parent; return !!(q && ts.isAwaitExpression(q)); };
  // a named function passed to an array method is the arrow JavaScript calls with (element, index, array), or with the
  // accumulator first for reduce: the translator reads it as that eta-expansion, an effectful callback loop when the
  // call makes a transition. Boolean, String, Number, parseInt and parseFloat read as their direct calls do.
  const NAMED_GLOBALS = new Set(['Boolean', 'String', 'Number', 'parseInt', 'parseFloat']);
  function namedCallback(e, cb, name, recv, asyncCb) {
    const o = declOf(cb);
    if (o.kind === 'global') {
      if (!NAMED_GLOBALS.has(cb.text)) return v(cb, 'callback-form', `${cb.text} is read as a callback only through an arrow; write \`(x) => ${cb.text}(x)\` with the arguments it reads`);
      if (!(name === 'map' || (cb.text === 'Boolean' && ['filter', 'find', 'findIndex', 'some', 'every'].includes(name)))) return v(cb, 'callback-form', `${cb.text} as a callback is read for map${cb.text === 'Boolean' ? ' and the predicate methods' : ''}; write an inline arrow for ${name}`);
      return expr(recv);
    }
    checkIdent(cb, true);
    if (asyncCb) return v(cb, 'async-callback', `Promise.all over the named async function \`${cb.text}\` needs an inline async arrow so its awaits are read in order`);
    const full = name === 'reduce' ? 4 : 3;
    const plain = (ps) => ps.length <= full && ps.every((p) => ts.isIdentifier(p.name) && p.name.text !== 'this' && !p.initializer && !p.dotDotDotToken && !p.questionToken);
    let fn = null;
    if (o.kind === 'unit') {
      const u = units.get(cb.text);
      if (!u) return v(cb, 'callback-form', 'a class method passed as a callback loses its receiver; write an inline arrow');
      if (u.isAsync) return v(cb, 'async', 'an async function cannot be a callback');
      if (u.fn.asteriskToken) return v(cb, 'callback-form', 'a generator passed as a callback returns its iterator; write an inline arrow');
      if (u.generics?.length || u.fn.typeParameters?.length) return v(cb, 'callback-form', `\`${cb.text}\` is generic; pass it through an inline arrow so its type arguments are fixed`);
      if (!plain(u.params)) return v(cb, 'callback-form', `a named effectful callback takes plain parameters, at most ${full} (what ${name} passes); write an inline arrow`);
      if (mutatesParam(u)) return v(cb, 'callback-form', `\`${cb.text}\` changes its argument, which here is the array's element; write an inline arrow that copies it`);
      fn = u.fn;
    } else if (o.kind === 'local' && o.decl && ts.isVariableDeclaration(o.decl) && o.decl.initializer && ts.isArrowFunction(o.decl.initializer)) {
      fn = o.decl.initializer;
      if (!plain(fn.parameters)) return v(cb, 'callback-form', `a named effectful callback takes plain parameters, at most ${full} (what ${name} passes); write an inline arrow`);
    } else if (o.kind === 'local' && !(o.decl && ts.isParameter(o.decl))) return v(cb, 'callback-form', 'an effectful array callback needs an inline arrow so its world transitions are read in array order'); // a local function value built here: its effects are not read by name
    const sig = checker.getSignaturesOfType(tOf(cb), ts.SignatureKind.Call);
    if (fn?.type && ts.isTypePredicateNode(fn.type)) return v(cb, 'callback-result', 'an effectful type-predicate callback needs an explicit for-of loop with a type guard');
    if (name === 'flatMap' && sig.length) { const parts = nonNull(sig[0].getReturnType()); if (parts.some((t) => isArrayLike(checker, t)) && !parts.every((t) => isArrayLike(checker, t))) return v(cb, 'callback-result', 'an effectful flatMap callback returns either arrays on every path or scalar values on every path; use a for-of loop for mixed results'); }
    expr(recv);
    if (name === 'reduce') { if (e.arguments.length !== 2) return v(e, 'unsupported-call', 'reduce needs a callback and an initial value'); expr(e.arguments[1]); }
  }
  // a same-file unit that writes through one of its parameters (the translator returns the new value beside the result)
  function mutatesParam(u, seen = new Set()) {
    if (seen.has(u)) return false; seen.add(u);
    const params = new Set(u.params.filter((p) => ts.isIdentifier(p.name)).map((p) => p.name.text));
    const rootOf = (x) => { while (ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x) || ts.isNonNullExpression(x) || ts.isParenthesizedExpression(x)) x = x.expression; return x; };
    const through = (x) => { const r = rootOf(x); return r !== x && ts.isIdentifier(r) && params.has(r.text); };
    let found = false;
    const w = (n) => {
      if (found || ts.isArrowFunction(n) || ts.isFunctionExpression(n)) return;
      if (ts.isBinaryExpression(n) && n.operatorToken.kind >= K.FirstAssignment && n.operatorToken.kind <= K.LastAssignment && through(n.left)) found = true;
      if ((ts.isPostfixUnaryExpression(n) || ts.isPrefixUnaryExpression(n)) && (n.operator === K.PlusPlusToken || n.operator === K.MinusMinusToken) && through(n.operand)) found = true;
      if (ts.isDeleteExpression(n) && through(n.expression)) found = true;
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) { const r = rootOf(n.expression.expression); if (ts.isIdentifier(r) && params.has(r.text) && MUT_NAMES.has(n.expression.name.text)) found = true; if (ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'Object' && n.expression.name.text === 'assign' && n.arguments[0]) { const t = rootOf(n.arguments[0]); if (ts.isIdentifier(t) && params.has(t.text)) found = true; } }
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && units.has(n.expression.text) && n.arguments.some((a) => ts.isIdentifier(a) && params.has(a.text)) && mutatesParam(units.get(n.expression.text), seen)) found = true;
      ts.forEachChild(n, w);
    };
    if (u.body) w(u.body);
    return found;
  }
  // named effectful callbacks must enter the loop reading through an inline arrow
  // stage 5 rank 19: a callback that assigns, updates or mutates (push, set, delete, ...) a local, an array or a record declared
  // outside it (in the enclosing function) is a loop body threading that cell: the lint reads it as the effectful form
  const writesOuterCell = (cb) => {
    if (!cb || !ts.isArrowFunction(cb) || !currentFn) return false;
    let found = false;
    const rootOf = (x) => { while (ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x) || ts.isParenthesizedExpression(x)) x = x.expression; return x; };
    const outer = (id) => { const o = declOf(id); const d = o.decl; return o.kind === 'local' && d && !(d.pos >= cb.pos && d.end <= cb.end) && d.pos >= currentFn.pos && d.end <= currentFn.end && !isParam(d); };
    const w = (x) => {
      if (found) return;
      if (ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment) { const r = rootOf(x.left); if (ts.isIdentifier(r) && outer(r)) { found = true; return; } }
      if ((ts.isPostfixUnaryExpression(x) || ts.isPrefixUnaryExpression(x)) && (x.operator === K.PlusPlusToken || x.operator === K.MinusMinusToken)) { const r = rootOf(x.operand); if (ts.isIdentifier(r) && outer(r)) { found = true; return; } }
      if (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && MUT_NAMES.has(x.expression.name.text)) { const r = rootOf(x.expression.expression); if (ts.isIdentifier(r) && outer(r)) { found = true; return; } }
      ts.forEachChild(x, w);
    };
    w(cb.body); return found;
  };
  function callbackNeedsLoop(cb, seen = new Set()) {
    if (seen.has(cb)) return false;
    seen.add(cb);
    if (ts.isArrowFunction(cb) && writesOuterCell(cb)) return true; // stage 5 rank 19
    if (ts.isIdentifier(cb)) {
      const d = declOf(cb).decl;
      if (d && ts.isVariableDeclaration(d) && d.initializer) return callbackNeedsLoop(d.initializer, seen);
      if (d && ts.isFunctionDeclaration(d) && d.body) return callbackNeedsLoop(d, seen);
      return true;
    }
    let found = false;
    const w = (n) => {
      if (found) return;
      if (ts.isFunctionLike(n) && n !== cb) return;
      if (ts.isAwaitExpression(n) || ts.isNewExpression(n) || (ts.isPropertyAccessExpression(n) && n.expression.kind === K.ThisKeyword)) { found = true; return; }
      if (ts.isCallExpression(n) && moduleRow(checker, n)) { ts.forEachChild(n, w); return; } // a module row: a pure function of its string arguments, no transition (library-rows.mjs, as the translator reads it)
      if (ts.isCallExpression(n)) {
        const f = n.expression;
        if (ts.isIdentifier(f)) {
          const o = declOf(f);
          if (o.kind === 'unit' || o.kind === 'local') found = callbackNeedsLoop(f, seen);
          else if (!(o.kind === 'global' && ['String', 'Number', 'Boolean', 'parseInt', 'parseFloat', 'isNaN', 'isFinite'].includes(f.text))) found = true;
        } else if (ts.isPropertyAccessExpression(f)) {
          const r = f.expression, t = nonNull(tOf(r));
          if (LOCALE_READS.has(f.name.text) && t.length && t.every((x) => !!(x.flags & (TF.StringLike | TF.NumberLike | TF.BigIntLike)))) { found = true; return; } // a locale read is a world transition: the callback is a loop body (library-rows.mjs, LIBRARY_MEMBER_ROWS)
          const pureGlobal = ts.isIdentifier(r) && ['Math', 'JSON', 'Object', 'Array', 'String', 'Number', 'Boolean'].includes(r.text) && declOf(r).kind === 'global' && !(r.text === 'Math' && f.name.text === 'random');
          if (!pureGlobal && !t.every((x) => isArrayLike(checker, x) || isStr(x) || isNum(x) || isSetT(x) || isMapT(x))) found = true;
          if (['map', 'filter', 'find', 'findIndex', 'some', 'every', 'flatMap', 'reduce', 'forEach'].includes(f.name.text) && n.arguments[0]) found ||= callbackNeedsLoop(n.arguments[0], seen);
        } else found = true;
      }
      ts.forEachChild(n, w);
    };
    w(cb); return found;
  }
  // a single suspension with a pure local continuation has no inter-iteration effect ordering to invent
  function orderedAsyncCallback(cb, seen = new Set()) {
    if (seen.has(cb)) return false;
    seen.add(cb);
    const awaits = []; let bad = false;
    const collect = (n) => {
      if (ts.isFunctionLike(n)) return;
      if (ts.isAwaitExpression(n)) awaits.push(n);
      if (ts.isCallExpression(n)) {
        const f = n.expression, id = ts.isPropertyAccessExpression(f) ? f.name : f;
        let d = checker.getSymbolAtLocation(id)?.valueDeclaration;
        if (d && ts.isVariableDeclaration(d)) d = d.initializer;
        if (d && d.getSourceFile() === sf && ts.isFunctionLike(d) && d.body && d.modifiers?.some((m) => m.kind === K.AsyncKeyword) && !orderedAsyncCallback(d, new Set(seen))) bad = true;
      }
      ts.forEachChild(n, collect);
    };
    collect(cb.body);
    if (bad) return false;
    if (!awaits.length) return true;
    if (awaits.length !== 1) return false;
    const aw = awaits[0];
    for (let p = aw.parent; p && p !== cb; p = p.parent) if (ts.isIterationStatement(p, false) || ts.isTryStatement(p)) return false;
    const w = (n) => {
      if (ts.isFunctionLike(n)) { if (n.end > aw.end) bad = true; return; }
      if (n.end > aw.end) {
        if (ts.isCallExpression(n)) {
          const primitive = ts.isIdentifier(n.expression) && ['String', 'Number', 'Boolean'].includes(n.expression.text) && declOf(n.expression).kind === 'global' && n.arguments.every((a) => nonNull(tOf(a)).every(isPrim));
          if (!primitive) bad = true;
        }
        if (ts.isNewExpression(n) || n.kind === K.ThisKeyword || ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isDeleteExpression(n) || ts.isThrowStatement(n)) bad = true;
        if (ts.isIdentifier(n) && n.pos >= aw.end && !(n.parent && ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) {
          const o = declOf(n); const d = o.decl;
          if (o.kind === 'local' && d && !(d.pos >= cb.pos && d.end <= cb.end) && !(ts.isVariableDeclaration(d) && (ts.getCombinedNodeFlags(d) & ts.NodeFlags.Const) && nonNull(tOf(n)).every(isPrim))) bad = true;
        }
      }
      ts.forEachChild(n, w);
    };
    w(cb.body); return !bad;
  }
  function checkCallbackControl(cb) {
    if (enclosingOpaqueTry(cb)) return; // the enclosing try owns this completion as one opaque transition
    const w = (n, depth = 0) => {
      if (ts.isFunctionLike(n)) return;
      if (ts.isTryStatement(n) || (ts.isThrowStatement(n) && !syncLoopCallback(cb, checker)) || (ts.isReturnStatement(n) && depth > 0)) v(n, 'callback-control', 'try, throw or a return from an inner loop in a callback needs an explicit for-of loop'); // stage 5 rank 20: a throw in a synchronous array callback is the unit's throw (an opaque block)
      const next = depth + (ts.isIterationStatement(n, false) ? 1 : 0);
      ts.forEachChild(n, (c) => w(c, next));
    };
    w(cb.body);
  }
  function callback(a, arity) {
    if (ts.isIdentifier(a)) {
      // a named callback: a same-file function (not async, not a method) or a local function value
      const o = declOf(a); checkIdent(a, true);
      if (o.kind === 'unit') { const u = units.get(a.text); if (!u) return v(a, 'callback-form', 'a class method cannot be passed as a callback'); if (u.isAsync) return v(a, 'async', 'an async function cannot be a callback'); if (arity !== null && u.params.length > arity) return v(a, 'callback-form', `the callback takes at most ${arity} plain parameter(s)`); return; }
      if (o.kind === 'local') return;
      return v(a, 'callback-form', 'a callback is an arrow function, a same-file function or a local function value');
    }
    if (!ts.isArrowFunction(a)) return v(a, 'callback-form', 'the callback must be an arrow function');
    // arity null: a callback handed to an outside call or stored in a record, an opaque value keyed by its text; it may be async
    if (arity !== null && a.modifiers?.some((m) => m.kind === K.AsyncKeyword)) v(a, 'async', 'async callbacks are outside the subset');
    if (arity !== null && (a.parameters.length > arity || a.parameters.some((p) => (p.initializer && typeAdmitsUndefined(tOf(p.name))) || p.dotDotDotToken || p.questionToken))) v(a, 'callback-form', `the callback takes at most ${arity} plain parameter(s); a default is read only where the parameter's type never holds undefined`); // stage 5 rank 13: a default the type never takes is not read
    for (const p of a.parameters) { const names = []; bindingNames(p.name, names); checkType(tOf(p.name), p); }
    if (arity === null) handedCallbacks.add(a); // stage 5 rank 20: an opaque value keyed by its text; a throw inside it happens inside the outside's transition
    callbackStack.push(a);
    const savedLoop = loopDepth, savedSwitch = switchDepth, savedEach = forEachDepth; loopDepth = 0; switchDepth = 0; forEachDepth = 0;
    try {
      if (ts.isBlock(a.body)) { const prev = current; stmts(a.body.statements); current = prev; }
      else expr(a.body);
    } finally { callbackStack.pop(); loopDepth = savedLoop; switchDepth = savedSwitch; forEachDepth = savedEach; }
  }
  // JSX: an element is a value (a tag, a record of attributes, a list of children). A tag names a component or an
  // intrinsic element; a handler attribute is a callback value keyed by its text; every other attribute and every child
  // expression is an ordinary expression
  // a deferred handler captures values; a mutable render binding would need a shared cell. The capture table (react.mjs,
  // captureKind) names the kinds carried as they are: a hook result whose methods are requests, a record read, a ref cell
  function reactCapture(e) {
    const cb = arrowOf(checker, e);
    if (!cb) return;
    for (const id of closureReads(checker, cb)) {
      if (captureKind(checker, id, cb, currentFn?.body)) continue; // a carried capture kind: a hook result's requests, a record read, a ref cell read (react.mjs, the capture table)
      const sym = checker.getSymbolAtLocation(id), d = sym?.valueDeclaration;
      let unsafe = d && (d.pos > cb.pos || (ts.isVariableDeclaration(d) && !(ts.getCombinedNodeFlags(d) & ts.NodeFlags.Const)));
      const root = (n) => { while (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) || ts.isParenthesizedExpression(n)) n = n.expression; return n; };
      const hits = (n) => { const r = root(n); return ts.isIdentifier(r) && checker.getSymbolAtLocation(r) === sym; };
      const walk = (n) => {
        if (ts.isBinaryExpression(n) && n.operatorToken.kind >= K.FirstAssignment && n.operatorToken.kind <= K.LastAssignment && hits(n.left)) unsafe = true;
        if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && [K.PlusPlusToken, K.MinusMinusToken].includes(n.operator) && hits(n.operand)) unsafe = true;
        if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && MUT_NAMES.has(n.expression.name.text) && hits(n.expression.expression)) unsafe = true;
        ts.forEachChild(n, walk);
      };
      if (currentFn?.body) walk(currentFn.body);
      if (unsafe) v(id, 'react-handler-capture', 'a React closure captures a changing local; capture a const value or use a state setter');
    }
  }
  function jsx(e) {
    if (ts.isJsxFragment(e)) return e.children.forEach(jsxChild);
    const open = ts.isJsxSelfClosingElement(e) ? e : e.openingElement;
    const tag = open.tagName;
    if (ts.isIdentifier(tag) && /^[a-z]/.test(tag.text)) { /* an intrinsic element: a string */ }
    else if (ts.isIdentifier(tag)) { const o = declOf(tag); if (o.kind === 'local' && !isParam(o.decl) && !nonNull(tOf(tag)).every(isStr)) v(tag, 'unsupported-syntax', 'a local component value must be a string tag name or a named component'); }
    else if (!ts.isPropertyAccessExpression(tag) && !ts.isJsxNamespacedName(tag)) v(tag, 'unsupported-syntax', `tag form ${ts.SyntaxKind[tag.kind]} is outside the subset`);
    for (const a of open.attributes.properties) {
      if (ts.isJsxSpreadAttribute(a)) { expr(a.expression); continue; }
      const init = a.initializer;
      if (!init || ts.isStringLiteral(init)) continue;
      if (ts.isJsxExpression(init)) { const x = init.expression; if (!x) continue; reactCapture(x); if (ts.isArrowFunction(x) || ts.isFunctionExpression(x)) { if (ts.isArrowFunction(x)) callback(x, null); else v(x, 'callback-form', 'a handler is an arrow function'); } else expr(x); continue; }
      jsx(init);
    }
    if (ts.isJsxElement(e)) e.children.forEach(jsxChild);
  }
  function jsxChild(c) {
    if (ts.isJsxText(c)) return;
    if (ts.isJsxExpression(c)) { if (c.expression) expr(c.expression); return; }
    jsx(c);
  }
  // an argument list of an external, a local function value, a record method or an opaque receiver: values, or callbacks
  const spreadArray = (a) => { if (ts.isArrayLiteralExpression(a.expression)) return a.expression.elements.forEach((el) => ts.isSpreadElement(el) ? spreadArray(el) : expr(el)); const st = tOf(a.expression); if (!checker.isArrayType(st) && !(checker.isTupleType(st) && !st.target?.hasRestElement && st.target?.minLength === st.target?.fixedLength && checker.getTypeArguments(st).length > 0)) v(a, 'spread', 'spread arguments need an ordinary array or a fixed tuple; open tuples and custom iterables are outside the subset'); expr(a.expression); }; // stage 5 rank 18: a fixed tuple spreads as its elements in order
  // conditional expressions do not carry a same-file callee's mutated parameters out of the branch
  function conditionalSpreadArgs(e) {
    const mathSequence = ts.isPropertyAccessExpression(e.expression) && ts.isIdentifier(e.expression.expression) && e.expression.expression.text === 'Math' && ['min', 'max'].includes(e.expression.name.text) && e.arguments.length !== 2;
    if (!e.arguments.some(ts.isSpreadElement) && !mathSequence) return;
    let conditional = false;
    for (let child = e, p = e.parent; p && !ts.isFunctionLike(p); child = p, p = p.parent) {
      if ((ts.isConditionalExpression(p) && p.condition !== child) || (ts.isBinaryExpression(p) && LOGIC.has(p.operatorToken.kind) && p.right === child)) conditional = true;
    }
    if (!conditional) return;
    const w = (n) => { if (ts.isFunctionLike(n)) return; if (ts.isCallExpression(n) && ((ts.isIdentifier(n.expression) && declOf(n.expression).kind === 'unit') || (ts.isPropertyAccessExpression(n.expression) && n.expression.expression.kind === K.ThisKeyword))) v(n, 'spread', 'bind same-file call arguments inside an if statement before spreading; conditional expressions do not return parameter updates'); ts.forEachChild(n, w); };
    e.arguments.forEach(w);
  }
  function outsideSpread(e) {
    if (!ts.isCallExpression(e)) return false;
    const f = e.expression;
    if (e.questionDotToken || f.questionDotToken) return false;
    if (ts.isIdentifier(f)) return !['local', 'unit'].includes(declOf(f).kind);
    if (!ts.isPropertyAccessExpression(f)) return false;
    const r = f.expression;
    if (r.kind === K.ThisKeyword) return !units.has(`${currentClass?.name?.text}.${f.name.text}`);
    if (ts.isIdentifier(r) && r.text === 'Math' && ['floor', 'trunc', 'abs'].includes(f.name.text)) return false;
    return !nonNull(tOf(r)).some((t) => isArrayLike(checker, t) || isStr(t) || isSetT(t) || isMapT(t));
  }
  const argsOf = (e) => (e.arguments ?? []).forEach((a) => ts.isSpreadElement(a) ? (outsideSpread(e) ? spreadArray(a) : v(a, 'spread', 'spread arguments need an outside callee or a supported sequence operation')) : ts.isArrowFunction(a) ? callback(a, null) : expr(a));
  function propAccess(e) {
    const name = e.name.text;
    const obj = localMethodLiteral(tOf(e.expression));
    const method = obj?.properties.find((p) => ts.isMethodDeclaration(p) && p.name?.text === name);
    if (method && !(e.parent && ts.isCallExpression(e.parent) && e.parent.expression === e)) return v(e, 'object-method-mutation', 'call a literal method on its object; detached methods need an explicit receiver');
    if (e.expression.kind === K.ThisKeyword && name === 'constructor') { // the receiver's run-time class: its name, or a value passed on, is opaque; a member read through it is a static of an unknown class
      let u = e; while (u.parent && (ts.isParenthesizedExpression(u.parent) || ts.isAsExpression(u.parent) || ts.isNonNullExpression(u.parent) || ts.isTypeAssertionExpression(u.parent) || ts.isSatisfiesExpression(u.parent))) u = u.parent;
      const p = u.parent;
      if (p && (ts.isPropertyAccessExpression(p) || ts.isElementAccessExpression(p)) && p.expression === u && !(ts.isPropertyAccessExpression(p) && p.name.text === 'name')) return v(p, 'prototype', '`this.constructor` is the run-time class of the receiver, a subclass too; name the class to read its statics');
    }
    if (e.expression.kind === K.ThisKeyword) return; // a field or method of the receiver: read through an accessor
    if (name === 'prototype' || name === '__proto__' || name === 'constructor') return v(e, 'prototype', `\`.${name}\` reaches the prototype chain`);
    { const st = sameFileStatic(e); if (st) { if (st.kind === 'field') return staticFieldRead(e); if (!(e.parent && ts.isCallExpression(e.parent) && e.parent.expression === e)) return v(e, 'global-read', `\`${e.getText(sf)}\` is a static method used as a value; call it, or pass an arrow that calls it`); return; } } // a static of a same-file class
    const rt = tOf(e.expression);
    if (ts.isIdentifier(e.expression)) {
      const o = declOf(e.expression);
      if (o.kind === 'import' || o.kind === 'other' || o.kind === 'module' || (o.kind === 'global' && PURE_GLOBALS.has(e.expression.text))) return; // external member: uninterpreted accessor
      if (o.kind === 'global') return checkIdent(e.expression);
    }
    expr(e.expression);
    const parts = nonNull(rt);
    if (parts.some(isAny)) return; // a read on an opaque value: uninterpreted accessor
    if (!onWritePath(e) && (() => { const h = assertionHeld(checker, e.expression); return !!h && isAny(h); })()) return; // a read on a value held at Any (an assertion, a strict-mode error's value): uninterpreted accessor, one test with the translator's typeOf
    if (name === 'length' && parts.every((t) => isArrayLike(checker, t) || isStr(t))) return;
    if (name === 'size' && parts.every((t) => isSetT(t) || isMapT(t))) return;
    if (execMatchMember(e, checker)) return; // `m.index` / `m.input` of a match of a non-global regular expression literal (common.mjs)
    { const gr = matchGroupRead(e, checker); if (gr) return gr.always || absenceRead(e, checker) ? undefined : v(e, 'unsupported-member', memberRow('match-groups').message(null, gr.key)); } // `m.groups.k`: a group that may not take part read as present or absent (common.mjs)
    if (matchGroupsTested(e, checker) || (matchGroups(e, checker) && matchGroupRead(e.parent, checker)?.recv && e.parent.expression === e)) return; // `m.groups` as a presence or as a group read's receiver (common.mjs)
    { const gd = matchGroupsDestructure(e, checker); if (gd) return gd.refuse === null ? undefined : v(e, 'unsupported-member', memberRow('match-groups').message(gd.refuse)); } // `const { k } = m.groups`: each name a group read (common.mjs)
    for (const t of parts) {
      if (t.flags & TF.Never) continue; // stage 5 rank 17: a read on never is unreachable; any reading is sound
      if (t.flags & TF.IndexedAccess) continue; // an indexed this type (`this["options"]`): an opaque value, read through an uninterpreted accessor (the translator types it Any)
      if (t.flags & TF.TypeParameter) { // a member of a type parameter goes through its declared constraint: one record declaring the member
        const c = checker.getBaseConstraintOfType(t); const cs = c ? nonNull(c) : [];
        if (cs.length === 1 && isRecordish(cs[0]) && (checker.getPropertyOfType(cs[0], name) || hasStringIndex(cs[0]))) continue;
        return v(e, 'unsupported-member', `property .${name} on ${checker.typeToString(t)}: constrain the type parameter to one record declaring it`);
      }
      if (!isRecordish(t)) {
        if (['push', 'unshift', 'pop', 'shift', 'splice'].includes(name) && isArrayLike(checker, t) && e.parent && ts.isPropertyAccessExpression(e.parent) && e.parent.expression === e && ['apply', 'call', 'bind'].includes(e.parent.name.text)) { const a = e.parent.parent && ts.isCallExpression(e.parent.parent) && e.parent.parent.expression === e.parent ? applyCall(e.parent.parent, checker) : null; return v(e, 'unsupported-member', memberRow('push-apply-value').message(name, a?.why ?? null)); } // an exact apply/call was read as the direct call before the lint ran (common.mjs normaliseApplyCalls); what is left is a bound value, a borrowed method on another value, or a list that is not an array
        if ((name === 'index' || name === 'groups') && /^RegExp(Exec|Match)Array$/.test(t.symbol?.name ?? '')) return v(e, 'unsupported-member', memberRow(name === 'index' ? 'match-index' : 'match-groups').message());
        return v(e, 'unsupported-member', `property .${name} on ${checker.typeToString(t)} is outside the subset`);
      }
      if (!checker.getPropertyOfType(t, name) && openRecordType(checker, t) && !worldRootedRead(e)) { const w = onWritePath(e) ? { rule: 'dynamic-key', why: OPEN_RECORD_WHY(checker.typeToString(t)) } : openRecordReadWhy(checker, t, name); if (w) return v(e, w.rule, w.why); return; } // an undeclared name on an open record: a read of its dictionary of undeclared keys (common.mjs openRecordReadWhy); a write stays refused
      if (!checker.getPropertyOfType(t, name) && !hasStringIndex(t) && checker.getPropertiesOfType(t).length && !(incompleteType(checker, t) && !onWritePath(e) && !writesThroughIncomplete(checker, currentFn))) return v(e, 'unsupported-member', memberRow('incomplete-type-member').message(name, checker.typeToString(t))); // a type that reaches an unresolved module has unknown members (library-rows.mjs, incompleteType)
    }
  }
  // a read rooted at an outside or lib global (`process.env[k]`, `process.env.K`): a read of the world, which holds every key
  function worldRootedRead(e) {
    let r = e.expression; while (ts.isPropertyAccessExpression(r) || ts.isElementAccessExpression(r) || ts.isParenthesizedExpression(r) || ts.isAsExpression(r) || ts.isNonNullExpression(r)) r = r.expression;
    return ts.isIdentifier(r) && ((outsideRoot(checker, r, sf, current) && r.text !== 'require') || libGlobalRoot(checker, r, sf, current));
  }
  // an open key (a string, a number, an unknown) on a plain record of data fields, or a number-keyed dictionary, reads as one
  // uninterpreted lookup of the value and the key; a key call, a method, a getter, a class instance or a symbol stays out
  function openKeyRefusal(e, t, at) {
    let keyCall = false;
    const visitKey = (n) => { if (ts.isCallExpression(n) || ts.isNewExpression(n)) keyCall = true; ts.forEachChild(n, visitKey); };
    visitKey(e.argumentExpression);
    if (keyCall) return 'bind the computed key before reading the record; a key call may mutate its receiver';
    if (nonNull(at).some((x) => x.flags & (TF.ESSymbolLike | TF.UniqueESSymbol))) return 'read a symbol-keyed member by a declared string key; a symbol key is outside the open-key reading';
    const props = checker.getPropertiesOfType(t);
    if (!(t.flags & TF.Object) || (!props.length && !checker.getIndexInfoOfType(t, ts.IndexKind.Number))) return 'use a finite union of declared string keys, or a Record<string, T> dictionary';
    const rt = tOf(e); // an absent key reads undefined: the read's type must hold it (any, unknown, or a union with undefined)
    if (!isAny(rt) && !(rt.flags & TF.Unknown) && !(rt.flags & TF.Union ? rt.types : [rt]).some((x) => x.flags & TF.Undefined)) return 'an absent key reads undefined, which this value type leaves out; type the values `T | undefined`, or read a declared key';
    if (t.symbol && (t.symbol.flags & ts.SymbolFlags.Class)) return 'an open key on a class instance may select a prototype member; read a declared field by name';
    if (props.some((p) => nonNull(checker.getTypeOfSymbolAtLocation(p, e)).some((x) => checker.getSignaturesOfType(x, ts.SignatureKind.Call).length))) return 'an open key may select a method; call a method by its declared name, and index records of data fields';
    if (props.some((p) => p.declarations?.some((d) => ts.isGetAccessorDeclaration(d) || ts.isSetAccessorDeclaration(d)))) return 'an open key may run a getter; read an accessor by its declared property name';
    return null;
  }
  function elemAccess(e) {
    if (ts.isIdentifier(e.expression) && e.expression.text === 'arguments' && declOf(e.expression).kind === 'global') { // `arguments[k]` with a literal k below the declared parameters is that parameter; anything else of `arguments` is the actual vector, which the declaration does not fix
      const ps = (currentFn?.parameters ?? []).filter((p) => !(ts.isIdentifier(p.name) && p.name.text === 'this'));
      const k = ts.isNumericLiteral(e.argumentExpression) ? Number(e.argumentExpression.text) : NaN;
      const q = ps[k];
      if (Number.isInteger(k) && q && ts.isIdentifier(q.name) && !q.dotDotDotToken && !q.questionToken && !q.initializer && !ps.slice(0, k).some((x) => x.dotDotDotToken)) return;
      return v(e, 'arguments', '`arguments` is the actual argument vector, not the declared one; name the parameter, or declare a rest parameter', restParamsSite(e.expression));
    }
    expr(e.expression); expr(e.argumentExpression);
    { const mc = matchCapture(e, checker); if (mc?.refuse) return v(e, 'unsupported-member', memberRow('match-captures').message(mc.refuse)); if (mc?.always === false && !absenceRead(e, checker)) return v(e, 'unsupported-member', memberRow('match-captures').message(`item ${mc.index} of this match is undefined when its group does not take part, and it is read here as a string; read it as present or absent (\`m[${mc.index}] ?? d\`, a test)`)); } // an item of a match that may be undefined (common.mjs)
    { const gr = matchGroupRead(e, checker); if (gr && !gr.always && !absenceRead(e, checker)) return v(e, 'unsupported-member', memberRow('match-groups').message(null, gr.key)); } // `m.groups["k"]`
    const rt = tOf(e.expression), at = tOf(e.argumentExpression);
    const parts = nonNull(rt);
    if (parts.every(isStr) && isNum(at)) return; // s[i] is a char
    if (parts.every((t) => isArrayLike(checker, t)) && isNum(at)) return;
    const keyParts = at.flags & TF.Union ? at.types : [at];
    const keys = keyParts.every((x) => x.flags & TF.StringLiteral) ? keyParts.map((x) => x.value) : null;
    if (keys?.some((k) => ['constructor', 'prototype', '__proto__'].includes(k))) return v(e, 'prototype', 'this bracket key reaches the prototype chain; read a declared data field');
    if (parts.some(isAny)) return; // opaque: uninterpreted
    const dict = parts.every((t) => hasStringIndex(t) && !checker.getPropertiesOfType(t).length);
    // a literal key naming a member of Object.prototype (`d["toString"]`) reads that member on a dictionary that does not
    // own it: the translator reads it as a value per name, a function of the key (translate.mjs protoValue), so it is a
    // dictionary key like any other (`constructor` and `__proto__` stay refused above)
    if (dict && (isStr(at) || isAny(at))) return;
    if (parts.every(isRecordish)) {
      if (parts.length !== 1 || parts.length !== (rt.flags & TF.Union ? rt.types.length : 1)) return v(e, 'dynamic-key', 'narrow the record receiver before indexing it');
      // a record that declares fields and an index signature: its value reading holds the declared fields alone, so a key
      // the type does not declare reads an entry the reading dropped (a copy of the declared fields would read alike)
      // (a read rooted at an outside or lib global, `process.env[k]`, is a read of the world, which holds every key)
      const openIndex = !worldRootedRead(e) && openRecordType(checker, parts[0]);
      const INDEX_WHY = OPEN_RECORD_WHY(checker.typeToString(rt));
      if (!keys && openIndex) { const w = onWritePath(e) ? { rule: 'dynamic-key', why: INDEX_WHY } : openRecordReadWhy(checker, parts[0], null) ?? (parts.length !== 1 ? { rule: 'dynamic-key', why: INDEX_WHY } : null); if (w) return v(e, w.rule, w.why); let keyCall = false; const visitKey = (n) => { if (ts.isCallExpression(n) || ts.isNewExpression(n)) keyCall = true; ts.forEachChild(n, visitKey); }; visitKey(e.argumentExpression); if (keyCall) return v(e, 'dynamic-key', 'bind the computed key before reading the record; a key call may mutate its receiver'); return; } // a computed key on an open record: its field by name, else its dictionary of undeclared keys (common.mjs openRecordReadWhy)
      if (!keys) { const why = openKeyRefusal(e, parts[0], at); return why ? v(e, 'dynamic-key', why) : undefined; } // an open key: an uninterpreted lookup of the record value and the key
      let keyCall = false;
      const visitKey = (n) => { if (ts.isCallExpression(n) || ts.isNewExpression(n)) keyCall = true; ts.forEachChild(n, visitKey); };
      visitKey(e.argumentExpression);
      if (keyCall) return v(e, 'dynamic-key', 'bind the computed key before reading the record; a key call may mutate its receiver');
      if (localMethodLiteral(parts[0]) && keys.some((k) => checker.getPropertyOfType(parts[0], k)?.declarations?.some(ts.isGetAccessorDeclaration))) return v(e, 'dynamic-key', 'read a literal getter by its declared property name');
      const missing = keys.filter((k) => !checker.getPropertyOfType(parts[0], k));
      if (missing.length && openIndex && keys.length === 1 && !onWritePath(e)) { const w = openRecordReadWhy(checker, parts[0], keys[0]); return w ? v(e, w.rule, w.why) : undefined; } // one undeclared literal key on an open record: its dictionary of undeclared keys (common.mjs openRecordReadWhy)
      if (missing.length && openIndex) return v(e, 'dynamic-key', INDEX_WHY);
      if (missing.length) return v(e, 'dynamic-key', `key ${missing.map((k) => JSON.stringify(k)).join(', ')} is not declared on ${checker.typeToString(rt)}`);
      if (keys.some((k) => nonNull(checker.getTypeOfSymbolAtLocation(checker.getPropertyOfType(parts[0], k), e)).some((t) => checker.getSignaturesOfType(t, ts.SignatureKind.Call).length))) return v(e, 'dynamic-key', 'call a method by its declared name; computed record reads select data fields');
      return;
    }
    if (isAny(at)) return; // opaque key on a non-record
    return v(e, 'dynamic-key', 'index an array or string by a number, or a record by declared string keys');
  }

  // a promise handle: a non-async unit returns a promise it did not build (an outside call, a Promise static, a chain, a
  // name, a conditional of these); the result is the handle that call returned, a transition's value, never settled here
  function promiseHandle(u, at) {
    const leaves = [];
    const collect = (e) => { e = unparen(e); if (ts.isConditionalExpression(e)) { collect(e.whenTrue); collect(e.whenFalse); } else leaves.push(e); };
    if (!u.body) return;
    if (ts.isBlock(u.body)) { const w = (x) => { if (ts.isFunctionLike(x) || ts.isClassLike(x)) return; if (ts.isReturnStatement(x) && x.expression) collect(x.expression); ts.forEachChild(x, w); }; w(u.body); } else collect(u.body);
    if (!leaves.length) return v(at, 'promise', 'a Promise-returning function must return a promise or be async');
    for (const e of leaves) {
      if (ts.isNewExpression(e)) { v(e, 'promise', 'a promise built with new Promise is not a handle; make the function async'); continue; }
      if (ts.isCallExpression(e)) {
        const d = checker.getSymbolAtLocation(ts.isPropertyAccessExpression(e.expression) ? e.expression.name : e.expression)?.declarations?.[0];
        const fn = d && d.getSourceFile() === sf ? (ts.isVariableDeclaration(d) ? d.initializer : d) : null;
        if (fn && ts.isFunctionLike(fn) && fn.body && fn.modifiers?.some((m) => m.kind === K.AsyncKeyword)) v(e, 'promise', 'a same-file async function runs on after its first await; return it from an async function with await');
        else if (ts.isPropertyAccessExpression(e.expression) && nonNull(tOf(e.expression.expression)).some((t) => isArrayLike(checker, t) || isSetT(t) || isMapT(t) || (t.flags & TF.StringLike))) v(e, 'promise', 'a promise read out of a collection has no identity in the reading; return the call that made it');
        continue;
      }
      if (ts.isIdentifier(e)) {
        const t = checker.getAwaitedType(tOf(e)) ?? tOf(e);
        if (!(t.flags & (TF.String | TF.Number | TF.Boolean | TF.BigInt)) && !isArrayLike(checker, t)) v(e, 'promise', 'a held promise of this result type has no identity in the reading; return the call itself');
        continue;
      }
      v(e, 'promise', 'return the promise from a call, a name or a conditional, or make the function async');
    }
  }

  // ---------- top level ----------
  const checkedDiagSpans = [];
  for (const st of sf.statements) {
    const inScope = overlaps(sf, st, ranges);
    if (ts.isImportDeclaration(st) || ts.isImportEqualsDeclaration(st)) {
      // externals, except modules whose whole purpose is an effect: those cannot be a pure function of their arguments
      const spec = ts.isImportDeclaration(st) ? st.moduleSpecifier.text : (st.moduleReference.expression?.text ?? '');
      const typeOnly = ts.isImportDeclaration(st) && (st.importClause?.isTypeOnly || (st.importClause?.namedBindings && ts.isNamedImports(st.importClause.namedBindings) && st.importClause.namedBindings.elements.every((e) => e.isTypeOnly)));
      void typeOnly; void spec; // version 3: every import is an external; a call into it is a world transition
      continue;
    }
    if (ts.isTypeAliasDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isEnumDeclaration(st)) continue; // types are read through the checker
    const u = unitOf(st);
    if (u) {
      if (!inScope) continue;
      checkedDiagSpans.push(st);
      current = st; currentFn = u.fn; thisParam = (u.params[0] && ts.isIdentifier(u.params[0].name) && u.params[0].name.text === 'this') ? u.params[0] : null; // a free function's declared `this` parameter is its receiver operand
      { const why = untypedThisParam(checker, u.fn); if (why) v(u.params[0], 'this-param', why); } // a free function's receiver is read by its declared type; a `this` that names no type is refused, as the translator refuses it
      { const why = untypedJsUnit(sf, u); if (why) v(u.params.find((p) => !p.type && !ts.getJSDocType(p)) ?? st, 'untyped-js', why); } // a JavaScript unit's untyped input: refused by name, as the translator refuses it
      if (u.fn.asteriskToken) { const shape = generators.shape(u); if (shape.rule) v(st, shape.rule, shape.message); }
      if (!u.body) v(st, 'unsupported-syntax', 'function without a body');
      const sig = checker.getSignatureFromDeclaration(u.fn);
      const rt = sig.getReturnType();
      const inner = isPromiseT(rt) ? checker.getTypeArguments(rt)[0] : rt;
      if (!u.isAsync && isPromiseT(rt)) promiseHandle(u, st);
      checkType(inner, u.typeNode ?? st);
      for (const p of u.params) {
        if (p.dotDotDotToken && !isArrayExpr(p.name)) v(p, 'param-form', 'a rest parameter is an array');
        if (p.initializer) expr(p.initializer);
        const names = []; bindingNames(p.name, names);
        checkType(tOf(p.name), p);
      }
      checkStringLiterals(u.node);
      if (u.body) { if (ts.isBlock(u.body)) stmts(u.body.statements); else expr(u.body); }
      readAfter(u);
      current = null; currentFn = null;
      continue;
    }
    // the members of an exported or module-const object literal are units whose receiver is the literal: checked as a
    // unit is, `this` under the literal receiver's rules (design/exported-units.md); the literal's other values are the
    // module constant's initialiser, read as module constants are
    for (const lu of literalMemberUnits(st)) {
      if (!overlaps(sf, lu.node, ranges)) continue;
      checkedDiagSpans.push(lu.node);
      current = lu.node; currentFn = lu.fn; literalUnit = lu; objectMethod = lu.isArrow ? null : lu.node; currentClass = null; thisParam = null; // an arrow held by a property has no own `this`: `this` in it is the module's, refused as outside a method
      { const why = untypedJsUnit(sf, lu); if (why) v(lu.params.find((p) => !p.type && !ts.getJSDocType(p)) ?? lu.node, 'untyped-js', why); }
      if (lu.fn.asteriskToken) { const shape = generators.shape(lu); if (shape.rule) v(lu.node, shape.rule, shape.message); }
      const sig = checker.getSignatureFromDeclaration(lu.fn);
      const rt = sig.getReturnType();
      const inner = isPromiseT(rt) ? checker.getTypeArguments(rt)[0] : rt;
      if (!lu.isAsync && isPromiseT(rt)) promiseHandle(lu, lu.node);
      checkType(inner, lu.typeNode ?? lu.node);
      for (const p of lu.params) {
        if (p.dotDotDotToken && !isArrayExpr(p.name)) v(p, 'param-form', 'a rest parameter is an array');
        if (p.initializer) expr(p.initializer);
        const names = []; bindingNames(p.name, names);
        checkType(tOf(p.name), p);
      }
      checkStringLiterals(lu.node);
      const scan = (x) => { const target = ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment ? x.left : (ts.isPrefixUnaryExpression(x) || ts.isPostfixUnaryExpression(x)) && [K.PlusPlusToken, K.MinusMinusToken].includes(x.operator) ? x.operand : ts.isDeleteExpression(x) ? x.expression : null; if (!lu.isArrow) literalThisRules(x, target, lu.literal); if (!(ts.isFunctionExpression(x) || ts.isFunctionDeclaration(x) || ts.isMethodDeclaration(x))) ts.forEachChild(x, scan); };
      scan(lu.body);
      if (ts.isBlock(lu.body)) stmts(lu.body.statements); else expr(lu.body);
      current = null; currentFn = null; literalUnit = null; objectMethod = null;
    }
    if (ts.isExportDeclaration(st) || ts.isExportAssignment(st)) continue;
    // `module.exports = {...}` and `exports.x = {...}`: the CommonJS form of exporting the literal, read as `export default`
    // and `export const` are (the literal's values are the module constant's initialiser; its members are units, above)
    if (moduleLiterals(st).some((l) => l.form === 'module-exports' || l.form === 'exports-property')) { if (inScope) checkedDiagSpans.push(st); continue; }
    if (ts.isVariableStatement(st)) {
      if (st.declarationList.flags & ts.NodeFlags.Const) { if (inScope) { checkedDiagSpans.push(st); /* module constants are externals; their initialisers are not checked */ } continue; }
      if (inScope) for (const d of st.declarationList.declarations) {
        if (!ts.isIdentifier(d.name)) v(d, 'toplevel-state', 'bind module state to a plain name');
        else if (!inertModuleInit(d.initializer)) v(d, 'toplevel-effect', 'move the effectful module initializer into a function');
      }
      continue;
    }
    if (!inScope) continue;
    checkedDiagSpans.push(st);
    if (ts.isClassDeclaration(st)) {
      if (!st.name) { v(st, 'class', 'an anonymous class is outside the subset'); continue; }
      // a class that extends another: inherited members are read through opaque accessors; `super` stays refused
      for (const u of classMethodUnits(st)) {
        if (!overlaps(sf, u.node, ranges)) continue;
        if (u.accessor && !opts.accessorBodies) continue; // unreadable accessor bodies retain their opaque unit reading
        checkedDiagSpans.push(u.node);
        current = u.node; currentFn = u.fn; currentClass = st; thisParam = null; // a method's receiver is its class
        { const why = untypedJsUnit(sf, u); if (why) v(u.params.find((p) => !p.type && !ts.getJSDocType(p)) ?? u.node, 'untyped-js', why); }
        if (u.fn.asteriskToken) { const shape = generators.shape(u); if (shape.rule) v(u.node, shape.rule, shape.message); }
        const sig = checker.getSignatureFromDeclaration(u.fn);
        const rt = sig.getReturnType();
        const inner = isPromiseT(rt) ? checker.getTypeArguments(rt)[0] : rt;
        if (!u.isAsync && isPromiseT(rt)) promiseHandle(u, u.node);
        checkType(inner, u.typeNode ?? u.node);
        for (const p of u.params) {
          if (p.dotDotDotToken && !isArrayExpr(p.name)) v(p, 'param-form', 'a rest parameter is an array');
          if (p.initializer) expr(p.initializer);
          const names = []; bindingNames(p.name, names);
          checkType(tOf(p.name), p);
        }
        checkStringLiterals(u.node);
        if (u.isStatic && !u.params.every((p) => ts.isIdentifier(p.name))) staticThis(u.body); // with plain parameters the unit is one opaque transition keyed by the file
        stmts(u.body.statements);
        readAfter(u);
        current = null; currentFn = null; currentClass = null; thisParam = null;
      }
      continue;
    }
    else if (ts.isExpressionStatement(st) && (ts.isStringLiteral(st.expression) || ts.isNoSubstitutionTemplateLiteral(st.expression))) continue; // a directive ("use client", "use strict") is not code
    else v(st, 'toplevel-effect', 'code at module level runs on import; it is outside the subset');
  }
  // Callbacks use the same signature/body checks as other units, including contextual parameter types. An arrow under an
  // instance member of a class (through any arrows between, common.mjs lexicalClass) reads the member's receiver: `this`
  // is a captured input that never changes, the class's receiver as the member reads it, so `this` is checked against
  // that class (the translator gives the unit the member's `self`); under a static member it is the class the call named
  // (static-this), and under any other function the receiver stays refused
  for (const u of units.values()) if (u.form === 'callback' && overlaps(sf, u.node, ranges)) {
    checkedDiagSpans.push(u.node);
    current = u.node; currentFn = u.fn; currentClass = u.cls && !u.isStatic && !broken('lexical-this') ? u.cls : null; literalUnit = null; objectMethod = null; thisParam = null;
    for (const c of callbackInputs.get(u.node) ?? []) if (c.mutable) v(c.use, 'captured-mutable', `captured binding \`${c.use.text}\` may be written after this callback is created; capture a stable value`);
    const why = callbackUntypedJsUnit(sf, u, checker);
    if (why) v(u.node, 'untyped-js', why);
    if (u.fn.asteriskToken) { const shape = generators.shape(u); if (shape.rule) v(u.node, shape.rule, shape.message); }
    const sig = checker.getSignatureFromDeclaration(u.fn), rt = sig.getReturnType();
    if (!u.isAsync && isPromiseT(rt)) promiseHandle(u, u.node);
    checkType(isPromiseT(rt) ? checker.getTypeArguments(rt)[0] : rt, u.typeNode ?? u.node);
    for (const p of u.params) {
      if (p.dotDotDotToken && !isArrayExpr(p.name)) v(p, 'param-form', 'a rest parameter is an array');
      if (p.initializer) expr(p.initializer);
      checkType(tOf(p.name), p);
    }
    checkStringLiterals(u.node);
    if (ts.isBlock(u.body)) stmts(u.body.statements); else expr(u.body);
    current = null; currentFn = null;
  }
  // only a finally that reads an alias or a shadowed binding needs these refusals
  const finallyGate = (n) => {
    if (ts.isTryStatement(n) && n.finallyBlock && overlaps(sf, n, ranges)) {
      const reads = new Map();
      const cleanup = (x) => { if (ts.isIdentifier(x)) reads.set(checker.getSymbolAtLocation(x), x.text); ts.forEachChild(x, cleanup); };
      cleanup(n.finallyBlock);
      const body = (x) => {
        if (ts.isFunctionLike(x)) return;
        if ((ts.isVariableDeclaration(x) || ts.isBindingElement(x)) && ts.isIdentifier(x.name)) {
          const sym = checker.getSymbolAtLocation(x.name);
          if ([...reads].some(([other, name]) => name === x.name.text && other !== sym)) v(x.name, 'exception-binding', 'use a distinct name for a local that shadows a value read by finally');
        }
        if (ts.isReturnStatement(x) && x.expression) {
          let value = x.expression;
          while (ts.isParenthesizedExpression(value) || ts.isAsExpression(value) || ts.isNonNullExpression(value)) value = value.expression;
          if (ts.isIdentifier(value) && !nonNull(tOf(value)).every((t) => isPrim(t)) && reads.has(checker.getSymbolAtLocation(value))) v(value, 'exception-return', 'return a primitive or copy the value; finally can change the returned alias');
        }
        ts.forEachChild(x, body);
      };
      body(n.tryBlock); if (n.catchClause) body(n.catchClause);
    }
    ts.forEachChild(n, finallyGate);
  };
  finallyGate(sf);
  // the implicit-any policy: the codes only the forced strict flags produce for a value TypeScript would otherwise type
  // `any`. Such a value is opaque (an uninterpreted accessor, the same on both sides, never a type the proof relies on),
  // so the code is admitted and the any-type finding proposes the value's type
  const IMPLICIT_ANY = new Set([7005, 7006, 7008, 7010, 7011, 7015, 7018, 7019, 7022, 7023, 7024, 7031, 7034, 7053]);
  const identAt = (pos) => { let hit = null; const w = (n) => { if (pos >= n.getStart(sf) && pos < n.getEnd()) { if (ts.isIdentifier(n)) hit = n; ts.forEachChild(n, w); } }; w(sf); return hit; };
  // an unresolved name the reading holds as an opaque handle (w1e, design/w1e-opaque-this-globals.md): a global read in
  // value position (unresolvedGlobal: the world value keyed by its name, at Any), or a type name in a type annotation
  // (the checker's error type, read as the opaque type Any). The finding stays an environment finding; the unit it sits
  // in is graded on the handle, not set aside. A name in a heritage clause (an unknown base: its members are unknown)
  // or any other place keeps the finding a blocker
  const environmentHandle = (d) => {
    if (broken('environment-handle')) return false;
    const id = identAt(d.start);
    if (!id || id.getStart(sf) !== d.start) return false;
    if (unresolvedGlobal(checker, id)) return true;
    let t = id; while (t.parent && ts.isQualifiedName(t.parent)) t = t.parent;
    if (!t.parent || !(ts.isTypeReferenceNode(t.parent) || ts.isTypeQueryNode(t.parent))) return false;
    for (let p = t.parent; p; p = p.parent) { if (ts.isHeritageClause(p) || ts.isExpressionWithTypeArguments(p)) return false; if (ts.isFunctionLike(p) || ts.isVariableDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isAsExpression(p) || ts.isSatisfiesExpression(p) || ts.isTypeAssertionExpression(p)) break; }
    const ty = checker.getTypeAtLocation(t.parent);
    return !!(ty.flags & ts.TypeFlags.Any) && ty.intrinsicName === 'error';
  };
  // a read of an `unknown` value (TS18046) is the unit's own type error when the unit wrote the keyword `unknown` on the
  // binding and nothing in its function tests the binding with a guard the checkout cannot resolve (an `instanceof` or a
  // call whose callee is typed any): TypeScript without strict reports that read too (TS2339). A catch binding is
  // unknown only under strict; a value typed unknown by its source (a call, a field, a callback, a named type) or
  // narrowed by an unresolved guard is the environment's, and opaque
  const ownUnknown = (d) => {
    const id = identAt(d.start), named = /'([^']+)' is of type 'unknown'/.exec(ts.flattenDiagnosticMessageText(d.messageText, ' '))?.[1];
    if (!id || id.text !== named) return false; // a field path (`r.value`): the unknown comes from the field's source
    const sym = checker.getSymbolAtLocation(id), decl = sym?.valueDeclaration;
    if (!decl || (ts.isVariableDeclaration(decl) && decl.parent && ts.isCatchClause(decl.parent))) return false;
    let written = decl.type; while (written && ts.isParenthesizedTypeNode(written)) written = written.type;
    if (!written || written.kind !== K.UnknownKeyword) return false; // a named type that resolves to unknown is its source's
    let scope = decl.parent; while (scope && !ts.isFunctionLike(scope)) scope = scope.parent;
    const anyT = (x) => !!(checker.getTypeAtLocation(x).flags & TF.Any);
    const same = (x) => { while (ts.isParenthesizedExpression(x)) x = x.expression; return ts.isIdentifier(x) && checker.getSymbolAtLocation(x) === sym; };
    let guarded = false;
    const w = (n) => {
      if (guarded) return;
      if (ts.isBinaryExpression(n) && n.operatorToken.kind === K.InstanceOfKeyword && same(n.left) && anyT(n.right)) guarded = true;
      else if (ts.isCallExpression(n) && n.arguments.some(same) && anyT(n.expression)) guarded = true;
      ts.forEachChild(n, w);
    };
    w(scope ?? sf);
    return !guarded;
  };
  // compiler diagnostics (strict mode) that fall inside a checked region; unresolved-module codes get their own rule
  const strictAdvice = [], beyondRepository = [];
  for (const d of diagnostics) {
    if (d.file !== sf || d.start === undefined) continue;
    const hit = !ranges || checkedDiagSpans.some((n) => d.start >= n.getStart(sf) && d.start <= n.getEnd());
    if (!hit) continue;
    if (d.code === 7029) continue; // switch fall-through is an ordered clause continuation
    if (IMPLICIT_ANY.has(d.code)) continue; // implicit any: opaque, admitted
    if (d.code === 18046 && !ownUnknown(d)) continue; // an unknown the unit did not write: opaque, admitted
    if (strictValue(checker, sf, d)) { strictAdvice.push(d); continue; } // a value whose type the error says nothing checked: held at Any (common.mjs strictValue), advice only
    if (d.code === 2683 || d.code === 7041) { // an implicit receiver: an input the function does not declare, which the translator refuses
      out.push({ file, line: lineOf(sf, d.start), col: colOf(sf, d.start), rule: 'implicit-this', msg: `TS${d.code}: \`this\` the function does not declare; declare the receiver as a \`this\` parameter`, text: ownText.slice(writtenOffset(sf, d.start), writtenOffset(sf, d.start + (d.length ?? 4))) });
      continue;
    }
    if (d.code === 2339 || d.code === 2551) {
      // a property missing on a type that lives in node_modules: the dependency's version may differ from the commit's; the read is opaque
      const at = (function find(n) { if (d.start >= n.getStart(sf) && d.start < n.getEnd()) { let hit = n; ts.forEachChild(n, (c) => { const r = find(c); if (r) hit = r; }); return hit; } return null; })(sf);
      let pa = at; while (pa && !ts.isPropertyAccessExpression(pa)) pa = pa.parent;
      // a property of `import.meta`: the host defines the object's properties (ECMA-262 HostGetImportMetaProperties), and
      // their types come from the host's package (`@types/node`, `vite/client`), so a name the checkout's lib does not
      // declare is the environment's; the translator reads `import.meta.x` as a world read (design/top-blockers.md)
      if (pa) { let m = pa.expression; while (ts.isParenthesizedExpression(m) || ts.isNonNullExpression(m)) m = m.expression; if (ts.isMetaProperty(m) && m.keywordToken === K.ImportKeyword && pa.name.text !== 'env') { out.push({ file, line: lineOf(sf, d.start), col: colOf(sf, d.start), rule: 'unresolved-module', msg: `TS${d.code}: \`import.meta.${pa.name.text}\` is a host-defined property whose type the checkout's lib does not declare`, env: true }); continue; } }
      if (pa) { const rt = checker.getTypeAtLocation(pa.expression); const decl = rt.symbol?.declarations?.[0] ?? rt.aliasSymbol?.declarations?.[0]; if (decl && /node_modules/.test(decl.getSourceFile().fileName)) continue; }
      // a member of a type whose declaration reaches the error type (a base class or interface, an alias argument from a
      // module that does not resolve: `class PrismaService extends PrismaClient` with the client not generated): its
      // members are unknown, not absent. A read is the accessor of the opaque value the member check already admits
      // (library-rows.mjs incompleteType, rule unsupported-member); a write keeps the error (w1e, design/w1e-opaque-this-globals.md)
      if (pa && !broken('incomplete-member') && incompleteType(checker, checker.getTypeAtLocation(pa.expression)) && !onWritePath(pa) && ![...units.values()].some((u) => u.fn.pos <= pa.pos && pa.end <= u.fn.end && writesThroughIncomplete(checker, u.fn))) continue;
    }
    const rule = RESOLUTION_CODES.has(d.code) ? 'unresolved-module' : 'ts-strict';
    if (rule === 'ts-strict' && !repositoryRaises(program, sf, d)) { beyondRepository.push(d); continue; } // (lane w9cr) lean's strictness, not the repository's: advice only
    const msg = `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`;
    if (rule === 'ts-strict' && /JSX\.IntrinsicElements|JSX element implicitly has type 'any'|JSX element type/.test(msg)) continue; // missing React types: one environment cause; the JSX itself is already reported
    out.push({ file, line: lineOf(sf, d.start), col: colOf(sf, d.start), rule, msg, env: rule === 'unresolved-module', ...(rule === 'unresolved-module' && environmentHandle(d) ? { handle: true } : {}) });
  }
  // Optional mechanical advice never enters the proof gate. The editor and --advice ask for it.
  if (opts.advisory) {
    // a strict-mode error the proof reads at Any: advice with the compiler's code, never a refusal
    for (const d of beyondRepository) out.push({ file, line: lineOf(sf, d.start), col: colOf(sf, d.start), rule: 'ts-strict', msg: `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')} (the repository's own compiler options do not raise it: lean's strictness, not a refusal)`, text: ownText.slice(writtenOffset(sf, d.start), writtenOffset(sf, d.start + (d.length ?? 4))), advisory: true });
    for (const d of strictAdvice) out.push({ file, line: lineOf(sf, d.start), col: colOf(sf, d.start), rule: 'ts-strict', msg: `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')} (the value is read at Any: no fact of its type is used; narrow it to give the proof its type)`, text: ownText.slice(writtenOffset(sf, d.start), writtenOffset(sf, d.start + (d.length ?? 4))), advisory: true });
    const note = (node, rule, msg) => {
      if (!overlaps(sf, node, ranges)) return;
      v(node, rule, msg);
      out[out.length - 1].advisory = true;
    };
    const memberName = (node) => {
      node = unparenX(node);
      if (ts.isPropertyAccessExpression(node)) return node.name.text;
      if (ts.isElementAccessExpression(node) && node.argumentExpression) {
        const key = unparenX(node.argumentExpression);
        if (ts.isStringLiteral(key) || ts.isNoSubstitutionTemplateLiteral(key)) return key.text;
      }
      return null;
    };
    const literal = (node) => {
      node = unparenX(node);
      return ts.isLiteralExpression(node) || [K.TrueKeyword, K.FalseKeyword, K.NullKeyword].includes(node.kind);
    };
    const walkAdvice = (node) => {
      if (ts.isConditionalExpression(node) && [node.whenTrue, node.whenFalse].some((branch) => ts.isConditionalExpression(unparenX(branch)))) {
        note(node, 'nested-ternary', 'a branch contains another conditional expression; nested if statements preserve its evaluation order');
      }
      if (ts.isBinaryExpression(node) && node.operatorToken.kind >= K.FirstAssignment && node.operatorToken.kind <= K.LastAssignment && ['innerHTML', 'outerHTML'].includes(memberName(node.left)) && !literal(node.right)) {
        note(node, 'inner-html', 'this HTML property receives a value that is not a literal; use textContent if the intent is plain text');
      }
      if (ts.isCallExpression(node) && memberName(node.expression) === 'write') {
        const receiver = unparenX(unparenX(node.expression).expression);
        if (ts.isIdentifier(receiver) && receiver.text === 'document' && [null, 'global'].includes(originOf(checker, receiver, sf, null).kind)) {
          note(node, 'inner-html', 'document.write parses HTML and changes the document; choose an element for textContent');
        }
      }
      if (ts.isForOfStatement(node) && !node.awaitModifier) {
        const body = ts.isBlock(node.statement) && node.statement.statements.length === 1 ? node.statement.statements[0] : node.statement;
        const value = ts.isExpressionStatement(body) ? unparenX(body.expression) : null;
        if (value && ts.isAwaitExpression(value) && ts.isCallExpression(unparenX(value.expression))) {
          note(node, 'promise-all-order', 'this loop awaits one call per element; Promise.all needs independent calls that commute in the world');
        }
      }
      ts.forEachChild(node, walkAdvice);
    };
    walkAdvice(sf);
    // every `var` read with its own scope (var-scope.mjs, lane w9cn2) stops nothing; its advice is the rewrite to `let`
    // where the declaration stands, which the converter (convert/var.mjs) decides at the site; positions as written
    for (const { start, end } of varReading(sf)?.lowered ?? []) {
      const ws = given.sf, a = ws.getLineAndCharacterOfPosition(start), z = ws.getLineAndCharacterOfPosition(end);
      if (ranges && !ranges.some(([r0, r1]) => r0 <= z.line + 1 && a.line + 1 <= r1)) continue;
      out.push({ file, line: a.line + 1, col: a.character + 1, endLine: z.line + 1, endCol: z.character + 1, rule: 'var', msg: '`var` is read with its function scope: one binding for the whole function, undefined until assigned; `let` states the block scope where the reads allow it', text: ownText.slice(start, end).slice(0, 200), advisory: true });
    }
    // an indexed forEach is read as its loop (heap-stage5.md 11d); the counted for the converter writes (convert/foreach.mjs)
    // names the index as the loop does, a migration a person may take, never a refusal
    for (const c of indexedForEach) note(c, 'foreach', 'forEach with an index is read as the loop over the positions; a counted for states the index and the element');
  }
  // the opacity ladder (design/w1c-opaque-calls.md): a finding of a rule the calls column grades whose holding statement
  // is a step keeps its message, gains the label `opaque`, and refuses nothing; its statement goes to the translator
  // (opts.opaqueSites, by siteKey), which reads it as one opaque step. Where it is no step, the refusal stands with why
  for (const f of out) {
    const at = callsAt.get(f); if (!at || f.advisory) continue;
    const site = callsSiteOf(at);
    if (site?.stmt) { f.opaque = 'statement'; f.advisory = true; f.opaqueSite = callsSiteKey(site.stmt, sf); opts.opaqueSites?.add(f.opaqueSite); }
    else if (site?.why) f.opaqueWhy = site.why;
  }
  // the async family (design/w1d-opaque-async.md): a finding graded `expression` is a step only where its construct is
  // one (asyncOpaqueSite: a call, new or await of the unit's own code, its pending work held to the world, its writes
  // named); elsewhere the grade is withdrawn and the finding refuses as before, with the reason (`opaqueWhy`)
  for (const f of out) {
    const at = asyncAt.get(f); if (!at) continue;
    const site = asyncOpaqueSite(checker, f.rule, at.node, at.fn);
    if (site?.why) { delete f.opaque; f.opaqueWhy = site.why; }
  }
  out.sort((a, b) => a.line - b.line || a.col - b.col);
  for (let i = out.length - 1; i > 0; i--) if (out[i].line === out[i - 1].line && out[i].col === out[i - 1].col && out[i].unit === out[i - 1].unit && out[i].rule === out[i - 1].rule && out[i].msg === out[i - 1].msg) out.splice(i, 1);
  // the unit each finding sits in, and the advice for its rule
  const unitSpans = [...units.values()].map((u) => [u.name, lineOf(sf, u.node.getStart(sf)), lineOf(sf, u.node.getEnd())]);
  for (const st of sf.statements) for (const m of classMethodUnits(st)) unitSpans.push([m.name, lineOf(sf, m.node.getStart(sf)), lineOf(sf, m.node.getEnd())]);
  // the label of the advised rewrite: decided at the site for the three deciding rules (labelDecided), else the rule's own;
  // a rule with no advice entry suggests nothing, so its label is migration
  for (const f of out) {
    f.unit = findingUnit(sf, units, f)?.name ?? null;
    const a = ADVICE[f.rule], site = f.site; delete f.site;
    f.label = site?.label ?? a?.label ?? 'migration'; f.labelDecided = !!site;
    if (f.label === 'conditional') f.precondition = site?.precondition ?? a.precondition;
    f.advice = a ? `${labelTag(f.label, f.precondition)} ${a.text}` : null;
  }
  // any-type, when asked (opts.anyType): every declaration typed any or unknown in the file, with a type proposed from
  // its uses and callers, or a flag; opts.anyTypeSkipped collects the ones another finding owns; an advisory finding beside the refusals, so the gate, the census and the pull-request table never ask for it
  if (opts.anyType) {
    try { out.push(...anyTypeFindings(sf, checker, { file, ranges, unitSpans, skipped: opts.anyTypeSkipped ?? null })); } catch (e) { out.push({ file, line: 1, col: 1, endLine: 1, endCol: 1, rule: 'any-type', msg: `any-type could not read this file: ${String(e.message).slice(0, 160)}`, text: '', unit: null, label: 'flag-only', labelDecided: true, advice: null }); }
    out.sort((a, b) => a.line - b.line || a.col - b.col);
  }
  return out;
}

// A work list for a person or a coding agent: per function, every finding with the rule, the line, the text and what
// to write instead; then the order to take them in. Markdown.
export function agentReport(file, findings) {
  const byUnit = new Map();
  for (const f of findings) { const k = f.unit ?? '(module level)'; if (!byUnit.has(k)) byUnit.set(k, []); byUnit.get(k).push(f); }
  const lines = [`# lean: what keeps ${file} from being proved`, '', `${findings.length} finding(s) in ${byUnit.size} place(s). Each item is one construct the proof lane refuses; fix the item, rerun \`node langs/ts/lint/lint.mjs ${file} --agent\`, and the function is provable when its list is empty.`, ''];
  for (const [unit, fs] of byUnit) {
    lines.push(`## ${unit}`, '');
    for (const f of fs) {
      lines.push(`- [ ] line ${f.line}, \`${f.rule}\`: ${f.msg}`);
      if (f.text) lines.push(`      code: \`${f.text.replace(/\s+/g, ' ').slice(0, 120)}\``);
      if (f.advice) lines.push(`      do: ${f.advice}`);
    }
    lines.push('');
  }
  lines.push('## Order', '', '1. Mutations first (`param-mutation`, `closure-mutation`, `receiver-mutation`, `property-assign`, `index-assign`): they change the shape of the function.', '2. Then equality and arithmetic (`reference-equality`, `division`, `loose-equality`): local rewrites.', '3. Then anything the project cannot resolve (`ts-strict`, `unresolved-module`, `global-read`): types the proof needs.', '4. Rerun `node langs/ts/check.mjs --parent <old> --candidate <new> --unit <name>` and read the verdict, not the lint, as the result.', '');
  return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}` || path.resolve(process.argv[1] ?? '') === selfPath(import.meta.url)) {
  const args = process.argv.slice(2);
  // candidate-only admission is an execution reading, not admission to a proof
  if (args.includes('--candidate')) {
    const opt = (k, d) => args.includes(k) ? args[args.indexOf(k) + 1] : d;
    const { runPair } = await import('../exec/run.mjs');
    const result = await runPair({ parent: opt('--parent'), candidate: opt('--candidate'), unit: opt('--unit'), n: Number(opt('--n', 30)), seed: Number(opt('--seed', 1)), project: args.includes('--no-project') ? false : opt('--project', true) });
    if (args.includes('--json')) console.log(JSON.stringify(result, null, 2));
    else console.log(`${opt('--candidate')}:1:1  ${result.kind ?? result.verdict}  ${result.reason ?? 'candidate-only execution; no equality claim'}`);
    process.exit(result.verdict === 'NEW' ? 0 : result.verdict === 'REFUSE' ? 1 : 2);
  }

  const file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--changed' && args[i - 1] !== '--project');
  if (!file) { console.error('usage: lint.mjs <file.ts> [--changed <ranges.json>] [--json | --agent] [--advice] [--opaque-refuses] [--any-type] [--project <tsconfig>|--no-project]'); process.exit(2); }
  const ci = args.indexOf('--changed');
  let ranges = null;
  if (ci >= 0) {
    if (!args[ci + 1]) { console.error('--changed needs a file'); process.exit(2); }
    ranges = (await import('../common.mjs')).readRanges(fs, args[ci + 1]);
  }
  const pi = args.indexOf('--project');
  const project = args.includes('--no-project') ? false : pi >= 0 ? args[pi + 1] : true;
  const res = lintFile(file, ranges, { project, advisory: args.includes('--advice'), anyType: args.includes('--any-type') });
  // with --advice the findings the opaque column graded are listed too (`graded`, lintFindings); they never refuse, except
  // under --opaque-refuses (the reading before the opacity ladder: every graded finding refuses, as the escapes need)
  const strict = args.includes('--opaque-refuses');
  if (strict && !args.includes('--advice')) res.push(...(lowerFile(file, ranges, { project, anyType: args.includes('--any-type') }).graded ?? []));
  const refusals = strict ? res : res.filter((r) => r.graded === undefined);
  if (args.includes('--json')) console.log(JSON.stringify(res, null, 2));
  else if (args.includes('--agent')) console.log(agentReport(file, refusals));
  else for (const r of refusals) console.log(`${r.file}:${r.line}:${r.col}  ${r.rule}  ${r.msg}`);
  // the findings the opaque column graded in units the translator read: each keeps its rule and message, labelled with its
  // grade; they refuse nothing (design/w1a-opaque-mutation.md)
  if (!strict && !args.includes('--json') && !args.includes('--agent')) { const all = lowerFile(file, ranges, { project }).units.flatMap((u) => (u.opaque ?? []).map((o) => ({ ...o, unit: u.unit }))); const graded = all.filter((o) => o.graded); for (const o of all) console.log(`${file}:${o.line}:${o.col}  ${o.rule}  [opaque: ${o.grade}${o.graded ? '' : '; the unit stops on another refusal'}] ${o.msg}`); if (graded.length) console.log(`${graded.length} graded opaque (the unit is read with an opaque step)`); }
  if (refusals.length) { if (!args.includes('--json')) console.log(`${refusals.length} violation(s)`); }
  else if (!args.includes('--json')) console.log(`${file}: inside the subset`);
  // the exit waits for stdout to drain: process.exit right after a large write to a pipe ends the process before the
  // output is written out, and a reader gets a cut JSON (lane w9aq, tests/w9aq-lint-flush.mjs; LEAN_BREAK=lint-flush exits at once)
  const code = refusals.length ? 1 : 0;
  if (broken('lint-flush')) process.exit(code);
  process.stdout.write('', () => process.exit(code));
}
export { directiveRecords, directivesOf } from './directives.mjs'; // directive comments a change adds or removes: rule records (design/w1f-module-units.md)
