#!/usr/bin/env node
import { selfPath } from '../exec/file-url.mjs'; // (lane m-world-restate, design/file-url.md)
import { inlinePromiseStatementKind } from '../lower.mjs';
// lean-ts translate, version 2: turns the functions of a TypeScript file into Dafny, the shared core form.
//
// What is new in version 2 (the real-code idioms the first trial refused, 0 of 27 functions):
//   externals   an imported value, a module constant, a value from another file, a pure library global:
//               an uninterpreted Dafny function in the PRELUDE, identical for parent and candidate.
//               Equality outside the scope then means: the same calls, the same results.
//   arrows      `export const f = (a: T): R => ...` is a function.
//   async       an async unit returns T, not Promise<T>; `await call(...)` is an external call.
//   null        single-absence unions use Option<T>; unions allowing both use Nullish<T> with distinct tags.
//   records     any object type the checker can list, from any file, becomes a datatype in the prelude;
//               a type with methods becomes an opaque type with accessor externals.
//   strings     seq<char>: concat, length, index, slice, includes, startsWith, endsWith, indexOf,
//               template literals; trim, case changes, split, replace stay externals.
//   sets, maps  ordered carriers OSet<T>(items) and OMap<K,V>(keys, m): insertion order is a fact of the value;
//               add/delete/set/clear on locals as functional updates.
//   arrays      includes, some, every, find, findIndex, indexOf, slice, concat, join, flat, flatMap, at.
//   division    Math.floor(a / b) and a % b on integers through JavaScript-faithful helpers.
//   switch      an if/else chain; destructuring becomes field reads; literal unions become their base type.
//
// Output: the main file (functions of this file; loops as private recursive helpers) and a prelude
// (datatypes, opaque types, helpers with bodies, bodiless externals) written with --prelude. The gate
// merges the parent's and the candidate's preludes; a declaration that differs between them is refused.
//
// Usage: node translate.mjs <file.ts> --core --out <file.dfy> [--prelude <file.dfy>] [--suffix parent|candidate]
//          [--real] [--only f,g] [--project <tsconfig>|--no-project]
//        node translate.mjs <file.ts> --fn <name> --out <file.dfy> [--real] [--requires E]... [--ensures E]...
//          [--invariant [N:]E]...      (proof shape: one function, loops as a Dafny method; kept for the fixtures)
// Exit 0: file written. Exit 1: outside the subset, or not covered by the translator.
import { faithfulNumbers } from './faithful.mjs';
import fs from 'node:fs';
import { mutationAnalysis, parameterMutationConflicts, loopElementBinding, firstElementMutation, sharedMutation, carriedAliases } from '../lower.mjs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { normaliseApplyCalls, applyCall, faithfulOp, templateRaws, templateHoles, rawTag, matchGroups, matchGroupRead, matchCapture, matchGroupsDestructure, heldRegexLiteral } from '../common.mjs';
import { colOf, argumentsIndexParam } from '../common.mjs';
import { ts, loadProgram, classFieldsDefine, lineOf, hintsOf, topLevelFunctions, isArrayLike, unitOf, originOf as sourceOriginOf, fileUsesReals, methodLiteralOf, receiverRecordPath, thisParamPath, untypedThisParam, untypedJsUnit, countedFor, syncLoopCallback, localProcedure, bucketMaps, execMatchMember } from '../common.mjs';
import { moduleState, moduleLoader, outsideRoot, worldRead } from '../module-forms.mjs';
import { libraryHook, hookDatatype, fieldKind, valueHook } from '../hooks.mjs';
import { metadataCall, ownKeyTest, plainObjectTest, routeWrapper, decorationTable, recordKeys, isDictionary } from '../decorators.mjs';
import { OBJECT_PROTO_NAMES, prototypeMaker, literalProtoMember, protoKeyWrite, inPrototypeReach } from '../common.mjs';
import { primitiveBrand } from '../common.mjs';
import { importIdentity } from '../common.mjs'; // an imported name is the binding it denotes, re-exports read through (design/heap-stage5.md section 9, 2026-10-31)
import { openRecordType, OPEN_RECORD_WHY, openRecordIn, openRecordReadWhy } from '../common.mjs';
import { infinitySign } from '../common.mjs';
import { namedPromiseHandler } from '../common.mjs'; // a named then, catch or finally handler: one decision with the lint
import { forInKeyOrder, typeReaches } from '../common.mjs'; // the key order of a for-in: one test with the lint
import { spreadReadWhy } from '../common.mjs'; // the spreads of a record literal the value reading carries: one test with the lint (open-datatype)
import { syncLoopCall, voidReturn } from '../common.mjs'; // a throwing unit named as an array-method callback (loopFaults)
import { admissionFindings, exceptionUnitsOf, mayFaultPure, opaqueExceptionTry, libGlobalRoot } from '../lint/lint.mjs';
import { optionalCallShape } from '../lower.mjs';
import { admitUnits, measureLowering } from '../lower.mjs'; // the gate: the lowering's admission of the units (design/admission-contract.md)
import { installsFunction, INSTALLS_FUNCTION_WHY, loneSurrogate, LONE_SURROGATE_WHY, nullPrototypeCreate, NULL_PROTOTYPE_WHY, valueAssignmentWhy, numberSpecial, nonemptyMathArgs } from '../lower.mjs'; // decisions taken once for the lint and the translator
import { promiseForm, promiseConsumed, executorShape, unparen } from '../promise-forms.mjs';
import { reactHook, exactReactHook, closureReads, renderPure, arrowOf } from '../react.mjs';
import { readHandler, mentionsParam, localsOf } from '../handlers.mjs';
import { cellWrite, captureKind, heldFunction } from '../react.mjs'; import { mentions } from '../handlers.mjs'; // a ref cell write in a held function: a cell step of the handler (design/ref-cell.md)
import { generatorReading, asyncGenerator, steppedAsyncLoop } from '../generators.mjs';
import { makeHeap } from './heap.mjs';
import { identityReading, objectTyped } from './identity.mjs'; // the value reading's identity tests, decided from origins (design/model-identity.md)
import { opaqueGrade, gradedRule, opaqueText, opaqueKey, opaqueForm, opaqueEntry, opaqueLine, statementCount, isReference, blockStart, heapOperation } from './opaque.mjs';
import { broken } from '../break.mjs'; // the opacity ladder (design/w1a-opaque-mutation.md)
import { ASYNC_OPAQUE, stepWrites, reachedFunctions } from '../opaque-async.mjs'; // the async family's expression steps (design/w1d-opaque-async.md)
import { makeReach } from '../reach.mjs'; // the code a unit reaches: the opaque module identity and the heap core's transition key read one reach
import { ARRAY_VALUE_MUTATORS, LOCALE_READS, freshArray, moduleRow, primitiveText, pureLibraryCall } from '../library-rows.mjs';
import { opaqueCallsForm, callsRefusalRule, callsOpaqueSite, nodeAt, reachWrites, heldDecls, calleeTexts } from './opaque-calls.mjs'; // its statement form for the calls, members, syntax and callbacks rules (design/w1c-opaque-calls.md)
import { withOpaqueHeld, holdOpaque } from '../common.mjs'; // a name a boundary step writes is read at Any (design/w1c-opaque-calls.md)
import { statementSite, statementRefusalRule, siteStatement, patternTargets, boundNames, namedDefinitions, reachedUnitTexts, stepHazard, sharedBefore } from './opaque-statements.mjs'; // the opacity ladder of the statement and expression rules (design/w1b-opaque-statements.md)

const K = ts.SyntaxKind;
const TF = ts.TypeFlags;

class Unsupported extends Error {}

import { dn, stableKey } from '../common.mjs';
import { unitTypeParameters } from '../common.mjs'; // a unit's type parameters: its own and the enclosing declarations' it reads (types-inventory.md, form 2)
import { elementWritePath } from '../common.mjs'; // a field write through a parameter's element path: the lint and this translator read one path // a unit's, a local's and a field's Dafny identifier: one rule, shared with check.mjs and the suite
import { nonNullOnAbsent } from '../common.mjs'; // `x!` on a type that admits absence: one test with the lint
import { absenceCarried, absenceHome, payloadRead, payloadStatement } from '../common.mjs'; // a value that may be absent: an option, its payload read only where a statement test reaches it; one test with the lint (design/opaque-values.md)
import { copySourceWhy, copySource } from '../common.mjs'; // a copy of a record's own keys: one test with the lint and the heap core
import { sealedMember } from '../common.mjs';
import { decoratorMayReplace, replacinglyDecorated } from '../decorators.mjs'; // step 20: a member a decorator may replace, one test with the heap core // `this.m()` is the class's own m only when no subclass can hold another: one test with the heap core
import { factDecider, readFacts } from '../callee-facts.mjs'; // the per-callee fact checked by lane B's record (lane w8e)
import { nonNullHanded, typeAssertion, outsideSlot, assertionHeld, erasedReferenceSlot, readAfterCall, heldRecord, heldField, heldCall, withHeldParams } from '../common.mjs'; // a value whose type nothing checked: read with its real type, one test with the lint; the read-after-call decision shared with the lint
const PROMISE_COMBINATORS = new Set(['Promise.resolve', 'Promise.reject', 'Promise.all', 'Promise.allSettled', 'Promise.race', 'Promise.any']), EFFECT_HOOKS = new Set(['useEffect', 'useLayoutEffect', 'useInsertionEffect']); // read-after-call: calls that run no outside code while the unit runs, and hooks whose callback runs after the render // a value whose type nothing checked: read with its real type, one test with the lint
import { callbackEnvironment, callbackUntypedJsUnit, findingUnit, parseUnitList, formatUnitList } from '../common.mjs'; // a callback unit's captured inputs and its contextual types; a finding's unit; the one unit-list parser and its inverse
const snake = (n) => n.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2').toLowerCase();
const mangle = (t) => t.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
const indentBlock = (s, n = 1) => s.split('\n').map((l) => '  '.repeat(n) + l).join('\n');
const wrapLet = (s) => (/^\s*var /.test(s) ? `(\n${indentBlock(s)}\n)` : s);
const hash = (s) => { let h = 5381; for (const c of s) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };

// A context belongs to one loaded source/checker and project setting. It carries only
// file analyses; ordering, effects, heap planning and emitted declarations stay per call.
const ANALYSIS_CONTEXT = Symbol('translation source');
export function translate(file, fnName, opts = {}) {
  // the faithful reading first (lane A's equivalence path); when its rewritten text does not translate (a closure the
  // translator reads only in its exact form, say), the exact text is translated and every unit is marked unplaced, so
  // a number-bearing unit is not proved through it and a unit with no number operation keeps its reading
  if (opts.core && !opts.exactNumbers && !opts.faithfulFailed) {
    try { return translateGraded(file, fnName, opts); }
    catch (e) { if (process.env.LEAN_FAITHFUL_STRICT === '1') throw e; return translateGraded(file, fnName, { ...opts, exactNumbers: true, faithfulFailed: `${e instanceof Unsupported ? '' : `${e?.name ?? 'Error'}: `}${String(e?.message ?? e).split('\n')[0].slice(0, 200)}` }); } // any failure of the faithful attempt: the exact text, every unit unplaced (the conservative reading); an error of the exact text itself still escapes
  }
  return translateGraded(file, fnName, opts);
}
// the opacity ladder (design/w1a-opaque-mutation.md, design/w1b-opaque-statements.md): a translator refusal of a rule the
// opaque column grades, raised at a node, is a site of the unit that holds it; the translation is read again with the
// site (the outputs of the unit and of its callers change with it, so the whole file is read again, as a pair side is).
// A refusal of an opaque site itself (siteFail) says how it is taken: `final` refuses; `boundaryUnit` puts that unit in
// the value boundary (a statement-family construct whose value would leave its step); `toBlock` reads the site in its
// unit's block instead of its statement (a step whose reads are not its state, w1b). Each round adds one site or one
// unit, so the rounds are bounded by the file's nodes; the bound only caps the cost
function translateGraded(file, fnName, opts = {}) {
  let sites = opts.opaqueSites ?? [], boundary = opts.boundaryUnits ?? [];
  for (let round = 0; ; round++) {
    try { return translateSites(file, fnName, { ...opts, opaqueSites: sites, boundaryUnits: boundary }); } // each round through the calls column's own loop (translateSites, below)
    catch (e) {
      if (!(e instanceof Unsupported) || e.final || round >= 64) throw e;
      if (e.boundaryUnit) { if (boundary.includes(e.boundaryUnit)) throw e; boundary = [...boundary, e.boundaryUnit]; continue; }
      if (e.toBlock) { const k = sites.findIndex((x) => x.pos === e.toBlock.pos && x.form !== 'block'); if (sites.some((x) => x.pos === e.toBlock.pos && x.form === 'block')) throw e; sites = k >= 0 ? sites.map((x, i) => (i === k ? { ...x, form: 'block' } : x)) : [...sites, { ...e.toBlock, form: 'block' }]; continue; }
      const graded = opts.core && e.at ? gradedRule(e.message) : null, rule = graded && opaqueGrade(graded) !== 'expression' ? graded : null; // an expression row (w1g) grades its own slots; what it still refuses stays refused
      if (!rule || sites.some((x) => x.pos === e.at.pos)) throw e;
      sites = [...sites, { ...e.at, rule, msg: String(e.message).split('\n')[0].replace(/^(?:(?!: )[^\n])*?\.(?:[cm]?[jt]sx?):\d+: /, '') }];
    }
  }
}
// the opacity ladder's statement form (design/w1c-opaque-calls.md): a refusal the translator raises for a rule the column
// (lint/opaque-calls.mjs) grades `statement` names the node it stopped at; the translation runs again with that node an
// opaque site (the statement of its unit's own body that holds it is one opaque step, decided by callsOpaqueSite as the
// lint decides), until it ends or stops at a node already a site, at a node no step can hold, or for another rule. Each
// run adds one site, so the runs are bounded by the file's nodes; the cap bounds the cost
const SITE_RUNS = 24;
function translateSites(file, fnName, opts) {
  if (!opts.core) return translateOnce(file, fnName, opts);
  const sites = [...(opts.opaqueSites ?? [])];
  for (let run = 0; ; run++) {
    try { return withOpaqueHeld(() => translateOnce(file, fnName, { ...opts, opaqueSites: sites })); }
    catch (e) {
      if (!(e instanceof Unsupported) || e.noSite || run >= SITE_RUNS) throw e;
      const rule = e.at ? callsRefusalRule(e.message) : null;
      if (!rule || sites.some((x) => x.start === e.at.start && x.end === e.at.end)) throw e;
      sites.push({ ...e.at, rule, msg: String(e.message).split('\n')[0].replace(/^[^\n]*?:\d+: [a-z][a-z0-9-]*: /, ''), by: 'translate' });
    }
  }
}
function translateOnce(file, fnName, opts = {}) {
  const { real: realFlag = false, requires = [], ensures = [], invariants = [], core = false, suffix = '', only = null, project = true, effectful = [], tolerant = false, reportOut = null, heap = false, heapUnits = null } = opts;
  const sfx = core && suffix ? `_${suffix}` : '';
  const given = opts.loaded ?? loadProgram(file, { project });
  const exact = !core || !!opts.exactNumbers; // the faithful rewrite (doubles) gives --core translations another program: one context per reading
  // (lane hs-pre-unit, design/hs-pre-unit.md) the shared map keeps the analyses of every reading context it has seen, each
  // under its own (analysisContext, at the end of this file): a unit whose faithful reading is refused is read again
  // exactly (translate, above), and the next unit's faithful reading found the map cleared and built the file's admission
  // and faithful rewrite again. LEAN_BREAK=hs-pre-contexts: one context, cleared when the next translation reads another
  const fileAnalysis = analysisContext(opts.fileAnalysis ?? new Map(), given, project, exact);
  const analyze = (name, build) => {
    if (!fileAnalysis.has(name)) fileAnalysis.set(name, measureLowering(`analysis ${name}`, () => { opts.onAnalysis?.(name); return build(); }));
    return fileAnalysis.get(name);
  };
  // (doubles) the faithful number reading: lane A's equivalence translations (--core) read the source rewritten in memory
  // (faithful.mjs, design/doubles.md: a number the model does not hold exactly passes through uninterpreted operations); a
  // proof of one program against its own ensures (no --core, or --exact-numbers as the conformance runner passes it) keeps the exact reading
  const normalised = analyze('normalization', () => opts.normalized ?? normaliseApplyCalls(given)); // a same-receiver apply/call is read as the direct call (common.mjs applyCall)
  // the statements the lint reads as opaque steps (the calls column's sites, lint/opaque-calls.mjs callsOpaqueSite: each
  // finding's f.opaqueSite, in the text as written) are known before the rewrite: the faithful reading copies each as written
  // and finds no reason inside it (faithful.mjs steps), since the step is one uninterpreted transition whatever its numbers
  // are (design/w1c-opaque-calls.md, open). The admission that names them reads every unit of the file (the rewrite is one
  // per file, shared by every unit asked of it), and is the gate below when the translation's order reads every unit.
  // The async family's steps (opaque-async.mjs, w1d) are the same: the construct its finding names (`fill(st, xs, k++)`,
  // an async unit called without await) is one transition (gate below, expressionSites), so no reason is found inside it
  // either. A construct read as no step after all keeps its finding, a refusal, so its placement decides nothing.
  // tests/break.mjs faithful-steps: the rewrite reads every statement, a site's too
  const early = core && !opts.exactNumbers ? analyze('site-steps', () => {
    const ranges = [...topLevelFunctions(normalised.sf).values()].map((u) => [lineOf(normalised.sf, u.node.getStart(normalised.sf)), lineOf(normalised.sf, u.node.getEnd())]);
    const readings = new Set();
    const findings = wholeAdmission(opts, normalised, project, readings, (out) => admitUnits(file, ranges, { project, promiseReadings: out, ...(opts.loaded ? { loaded: opts.loaded } : {}) }, normalised)); // (lane hs-pre-unit) one admission of every unit per written reading, the exact reading's gate's too (gateAdmission)
    const at = (line, col) => normalised.sf.getPositionOfLineAndCharacter(line - 1, col - 1);
    const asyncConstruct = (g) => (g.opaque === 'expression' && ASYNC_OPAQUE[g.rule] ? `${at(g.line, g.col)}:${at(g.endLine ?? g.line, g.endCol ?? g.col)}` : null);
    const steps = broken('faithful-steps') ? [] : [...new Set(findings.map((g) => (g.opaque && g.opaqueSite) || asyncConstruct(g)).filter(Boolean))].map((k) => k.split(':').map(Number));
    return { ranges, findings, readings, steps };
  }) : null;
  const faithful = core && !opts.exactNumbers ? analyze('faithful', () => faithfulNumbers(normalised, { steps: early.steps })) : { loaded: normalised, units: new Map() };
  const loaded = faithful.loaded;
  const { sf, checker } = loaded;
  let real = realFlag || analyze('number-mode', () => fileUsesReals(normalised.sf)); // read on the file as written: the faithful rewrite replaces a float literal or a `/` on one side and not the other, and the two sides must share one number type // a file with a float literal or a bare `/` is a real file (see common.mjs); under --only the units it reads decide (below)
  // the units, with a callback unit's captured inputs appended to its parameters: once per analysis context, since a
  // cached inventory must not gain them a second time (callback-units; lowering-cache's shared file analyses)
  const { fns, callbackInputs } = analyze('units', () => {
    const fns = topLevelFunctions(sf);
    const callbackInputs = new Map();
    for (const u of fns.values()) if (u.form === 'callback') {
      const captures = callbackEnvironment(checker, u);
      callbackInputs.set(u.node, captures);
      // Declaration identifiers keep the checker's exact type; captured inputs have no default or optional marker.
      u.params = [...u.params, ...captures.map(c => Object.assign(Object.create(c.decl), { name: c.decl.name, initializer: undefined, questionToken: undefined, dotDotDotToken: undefined, modifiers: undefined }))];
    }
    return { fns, callbackInputs };
  });
  const originOf = (checker, id, sf, node) => {
    const o = sourceOriginOf(checker, id, sf, node);
    return callbackInputs.get(node)?.some(c => c.decl === o.decl) ? { ...o, kind: 'local' } : o;
  };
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
  const exceptionUnits = analyze('exceptions', () => exceptionUnitsOf(sf, checker, fns));
  const generators = analyze('generators', () => generatorReading(checker, sf, fns));
  let yieldState = null;
  const target = fnName ? fns.get(fnName) : null;
  if (fnName && !target) throw new Unsupported(`no top-level function named ${fnName} in ${file}`);
  if (!fnName && !core) throw new Unsupported('--fn is required unless --core is given');

  const where = (n) => `${path.basename(file)}:${lineOf(sf, n.getStart(sf))}`;
  // the refusal of an opaque site of the statement family (design/w1b-opaque-statements.md): the site's own rule and
  // message; `extra` says how translateGraded takes it (final, boundaryUnit, toBlock)
  const siteFail = (n, rule, msg, extra = {}) => { const e = new Unsupported(`${where(n)}: ${rule}: ${msg}`); Object.assign(e, extra); throw e; };
  const fail = (n, msg) => { const e = new Unsupported(`${where(n)}: ${msg}`); if (n && n.kind !== K.SourceFile && typeof n.getStart === 'function') { try { const a = n.getStart(sf), z = n.getEnd(); e.at = { pos: a, start: a, end: z, line: lineOf(sf, a), col: colOf(sf, a), endLine: lineOf(sf, z), endCol: colOf(sf, z), unit: currentUnit?.name ?? null }; } catch { /* a synthetic node: no site */ } } throw e; }; // where: a refusal the opaque column grades becomes a site of its unit (translateGraded for OPAQUE_ROWS, translateSites for OPAQUE_CALLS)

  // ----- which units to emit: the target (or all / --only), plus same-file callees, callees first -----
  const classDecls = analyze('classes', () => { const classDecls = new Map(); for (const st of sf.statements) if (ts.isClassDeclaration(st) && st.name) classDecls.set(st.name.text, st); return classDecls; }); // the file's own classes, by name
  const classOfType = (t) => { const sym = t && t.symbol; const d = sym?.declarations?.[0]; return d && ts.isClassDeclaration(d) && d.getSourceFile() === sf && d.name ? (classDecls.get(d.name.text) ?? null) : null; };
  // accessors retain an opaque unit when their body is outside the subset
  const accessorOpaque = analyze('accessors', () => {
  const accessorOpaque = new Set();
  // a static method whose body names `this` or `super` (the class the call went through, a subclass too) is one opaque
  // unit keyed by the file's text, as a static accessor naming `this` is; arrows inherit `this`, nested functions do not
  const staticReceiver = (u) => { let found = false; const walk = (n) => { if (ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isClassLike(n)) return; if (n.kind === K.ThisKeyword || n.kind === K.SuperKeyword) found = true; ts.forEachChild(n, walk); }; walk(u.body); return found; };
  for (const u of fns.values()) if (u.isStatic && !u.accessor && u.params.every((p) => ts.isIdentifier(p.name)) && staticReceiver(u)) accessorOpaque.add(u.name);
  if ([...fns.values()].some((u) => u.accessor)) {
    const findings = admissionFindings(file, null, { project, loaded, accessorBodies: true }).filter((g) => !g.env);
    for (const u of fns.values()) if (u.accessor) { let staticThis = false; const walk = (n) => { if (u.isStatic && n.kind === K.ThisKeyword) staticThis = true; ts.forEachChild(n, walk); }; walk(u.body); if (staticThis || findings.some((g) => g.line >= lineOf(sf, u.node.getStart(sf)) && g.line <= lineOf(sf, u.node.getEnd()))) accessorOpaque.add(u.name); }
  }
    return accessorOpaque;
  });
  function accessorOf(n, kind, owner = currentUnit) {
    if (!ts.isPropertyAccessExpression(n)) return null;
    const cls = n.expression.kind === K.ThisKeyword ? owner?.cls : classOfType(checker.getTypeAtLocation(n.expression));
    const u = cls && fns.get(`${cls.name.text}.${kind}_${n.name.text}`);
    return u?.accessor === kind ? u : null;
  }
  const propertyWrite = (n) => n.parent && ((ts.isBinaryExpression(n.parent) && n.parent.left === n && n.parent.operatorToken.kind >= K.FirstAssignment && n.parent.operatorToken.kind <= K.LastAssignment) || ((ts.isPrefixUnaryExpression(n.parent) || ts.isPostfixUnaryExpression(n.parent)) && [K.PlusPlusToken, K.MinusMinusToken].includes(n.parent.operator)));
  let order = [];
  const visiting = new Set();
  const visitStack = [];
  const recursiveUnits = new Set();
  const FUEL = 'fuel';
  let currentUnit = null;
  const heldVariants = new Set(); // the names of the units read once more at Any (heldVariantCall)
  let variantMode = null; // { u, held: Set of parameter declarations, result, suffix } while such a reading is emitted
  function collect(u) {
    if (order.includes(u)) return;
    if (visiting.has(u)) { for (let i = visitStack.lastIndexOf(u); i < visitStack.length; i++) recursiveUnits.add(visitStack[i].name); return; } // a cycle: every unit on it takes fuel
    visiting.add(u); visitStack.push(u);
    const walk = (n) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression)) {
        const callee = fns.get(n.expression.text);
        if (callee && originOf(checker, n.expression, sf, null).kind === 'unit') collect(callee);
      } else if (ts.isIdentifier(n) && fns.has(n.text) && !(n.parent && ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(n.parent && (ts.isJsxOpeningElement(n.parent) || ts.isJsxSelfClosingElement(n.parent) || ts.isJsxClosingElement(n.parent)))) {
        // a same-file function named as a value (a callback): emitted like a callee
        const callee = fns.get(n.text);
        if (callee && originOf(checker, n, sf, null).kind === 'unit') collect(callee);
      }
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.expression.kind === K.ThisKeyword && u.cls) {
        const callee = fns.get(`${u.className}.${n.expression.name.text}`);
        if (callee) collect(callee);
      }
      if (ts.isNewExpression(n) && ts.isIdentifier(n.expression) && classDecls.has(n.expression.text)) { const ctor = fns.get(`${n.expression.text}.constructor`); if (ctor) collect(ctor); } // `new C()`: the constructor runs
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.expression.kind !== K.ThisKeyword && n.expression.expression.kind !== K.SuperKeyword) {
        const sfc = (ts.isIdentifier(n.expression.expression) && classDecls.has(n.expression.expression.text)) ? classDecls.get(n.expression.expression.text) : classOfType(checker.getTypeAtLocation(n.expression.expression));
        if (sfc) { const callee = fns.get(`${sfc.name.text}.${n.expression.name.text}`); if (callee) collect(callee); }
      }
      if (ts.isPropertyAccessExpression(n)) {
        const get = accessorOf(n, 'get', u), set = propertyWrite(n) && accessorOf(n, 'set', u);
        if (get && !(propertyWrite(n) && ts.isBinaryExpression(n.parent) && n.parent.operatorToken.kind === K.EqualsToken)) collect(get);
        if (set) collect(set);
      }
      ts.forEachChild(n, walk);
    };
    if (u.body && !asyncGenerator(u) && !accessorOpaque.has(u.name)) walk(u.body); // a bodiless declaration still reaches the subset gate, but has no callees to walk
    visiting.delete(u); visitStack.pop();
    order.push(u);
  }
  if (target) collect(target);
  else if (only) { for (const name of only) { const u = fns.get(name); if (!u) fail(sf, `no top-level function or class method named ${name}`); collect(u); } }
  else for (const u of fns.values()) collect(u);

  // numbers are read per unit: a unit translated alone (--only) is a real unit when its own text, a callee it reaches or the
  // file outside its units has a float literal or a bare `/`; a sibling it does not reach is no part of the reading, so
  // adding or deleting that sibling leaves the unit's numbers, signature and prelude as they were (design/prelude-unit.md)
  if (only && !target && !realFlag && real) { const reached = new Set(order.map((u) => u.node)), own = new Set([...fns.values()].map((u) => u.node)); real = fileUsesReals(sf, (n) => own.has(n) && !reached.has(n)); }

  // ----- the subset gate: refuse before translating -----
  const promiseReadings = new Set(), lintReadings = new Set();
  // the admission reads the file as written (the lint never sees the faithful rewrite); a finding's unit is found on the written
  // units, and the promise readings' offsets move with the rewrite
  const fnsAsWritten = faithful.mapOffset ? analyze('units-as-written', () => topLevelFunctions(normalised.sf)) : fns;
  const unitOfFinding = (g) => findingUnit(normalised.sf, fnsAsWritten, g)?.name ?? null;
  const orderRanges = order.map((u) => [lineOf(sf, u.node.getStart(sf)), lineOf(sf, u.node.getEnd())]);
  const sameRanges = (a, b) => { const k = (r) => [...new Set(r.map((x) => x.join(':')))].sort().join(','); return k(a) === k(b); };
  const reuse = early && sameRanges(early.ranges, orderRanges); // the admission of the same units (the one above): read once
  if (reuse) for (const k of early.readings) lintReadings.add(k);
  let gate0 = (reuse ? early.findings : gateAdmission(opts, normalised, project, orderRanges, lintReadings, (readings, ranges = orderRanges) => admitUnits(file, ranges, { project, promiseReadings: readings, ...(opts.loaded ? { loaded: opts.loaded } : {}) }, normalised), () => [...topLevelFunctions(normalised.sf).values()].map((u) => [lineOf(normalised.sf, u.node.getStart(normalised.sf)), lineOf(normalised.sf, u.node.getEnd())]))).filter((g) => !g.env && order.some((u) => u.name === unitOfFinding(g))); // a finding stops the unit it belongs to, never a neighbour; an unresolved module is the checkout's finding, not the code's
  // a nested unit the lint refuses (a callback that writes a cell its enclosing function owns, say) is read inside that
  // function only, as the loop body it is: it leaves the emission, and its finding stops nothing while the enclosing unit is
  // emitted; asked alone, it is refused as any unit is (lower.mjs: a callback's refusal never stops its enclosing unit)
  const refusedNested = new Set(gate0.map(unitOfFinding).filter((n) => { const u = n && fnsAsWritten.get(n); return u?.enclosingUnit && order.some((p) => p.name === u.enclosingUnit.name); }));
  if (refusedNested.size) { order = order.filter((u) => !refusedNested.has(u.name)); gate0 = gate0.filter((g) => !refusedNested.has(unitOfFinding(g))); }
  // the opacity ladder (translate/opaque.mjs, design/w1a-opaque-mutation.md): a finding the opaque column grades stops
  // nothing; it is a site of its unit, whose block (from the first body statement that holds a site or may touch a
  // reference, to the end of the body) is one opaque step. A translator refusal the column grades adds a site at emission.
  const opaqueSites = new Map(), tails = new Map(), opaqueRows = new Map(); // unit name -> [{ pos, rule, line, msg }]; the unit's block; its certificate rows
  const gradableUnit = (u) => core && !!u?.body && !u.fn?.asteriskToken && (!u.accessor || accessorOpaque.has(u.name)); // a unit read whole as one opaque transition keyed by the file's text (accessorOpaque) holds its sites in that one step
  const addSite = (name, pos, rule, line, msg, span = null) => { const l = opaqueSites.get(name) ?? []; if (l.some((x) => x.pos === pos)) return false; l.push({ pos, rule, line, msg, span }); opaqueSites.set(name, l); tails.delete(name); return true; };
  const expressionSites = new Map(), expressionUnits = new Set(); // the async family's steps (design/w1d-opaque-async.md): `${start}:${end}` of the construct -> { rule, span }; the units holding one
  gate0 = gate0.filter((g) => {
    // the async family (w1d) grades by the finding's own grade: the lint withdraws it where the construct is no step
    // (opaque-async.mjs). Its rows share the `expression` grade with w1g's, whose findings here are refusals: each column
    // reads its own rules only
    const asyncStep = g.opaque === 'expression' && !!ASYNC_OPAQUE[g.rule];
    if (!asyncStep && opaqueGrade(g.rule) !== 'block') return true; // an expression row's finding is a refusal its reading did not grade (w1g); a statement-family finding is read below (w1b)
    const name = unitOfFinding(g), u = name && fns.get(name);
    if (!gradableUnit(u)) return true;
    if (asyncStep) {
      // the construct the finding names, as written, mapped through the faithful rewrite; a construct the rewrite does not
      // copy whole has no node here and keeps its refusal
      const a = normalised.sf.getPositionOfLineAndCharacter(g.line - 1, g.col - 1), z = normalised.sf.getPositionOfLineAndCharacter((g.endLine ?? g.line) - 1, (g.endCol ?? g.col) - 1);
      const a2 = faithful.mapOffset ? faithful.mapOffset(a) : a, z2 = faithful.mapOffset ? faithful.mapOffset(z) : z;
      if (!(a2 >= 0 && z2 >= 0)) return true;
      { const k = `${a2}:${z2}`, had = expressionSites.get(k); if (had) { if (!had.rules.includes(g.rule)) had.rules.push(g.rule); } else expressionSites.set(k, { rules: [g.rule], span: [g.line, g.col, g.endLine ?? g.line, g.endCol ?? g.col] }); } expressionUnits.add(name); // two rules may name one construct (async and promise): one step, both rules
      return false;
    }
    const at = normalised.sf.getPositionOfLineAndCharacter(g.line - 1, g.col - 1);
    let pos = faithful.mapOffset ? faithful.mapOffset(at) : at;
    // inside text the faithful reading rewrote (`a + f()` becomes a call of its number operation): the site is the start
    // of the nearest enclosing node the rewrite copied; a site only names the statement that holds it (tailOf)
    if (!(pos >= 0) && faithful.mapOffset) { const chain = []; const down = (n) => { chain.push(n); ts.forEachChild(n, (c) => { if (c.getStart(normalised.sf) <= at && at < c.getEnd() && chain[chain.length - 1] === n) down(c); }); }; down(normalised.sf); for (let i = chain.length - 1; i > 0 && !(pos >= 0); i--) pos = faithful.mapOffset(chain[i].getStart(normalised.sf)); } // the nodes holding the site, innermost first
    if (!(pos >= 0)) return true;
    addSite(name, pos, g.rule, g.line, g.msg, [g.line, g.col, g.endLine ?? g.line, g.endCol ?? g.col]); return false;
  });
  // a translator refusal read again as a site (translateGraded): the innermost unit holding its node
  for (const x of opts.opaqueSites ?? []) {
    if (opaqueGrade(x.rule) === 'none') continue; // a site of the calls column (translateSites): read below
    if (statementSite(x.rule) && x.form !== 'block') continue; // a statement-family site is read below (w1b)
    // the unit being emitted when the refusal was raised (its body holds the node, a nested callback's included), else
    // the innermost unit holding it
    const holds = (u) => !!u?.node && u.node.getStart(sf) <= x.pos && x.end <= u.node.getEnd();
    let best = x.unit && holds(fns.get(x.unit)) ? fns.get(x.unit) : null;
    if (!best) for (const u of fns.values()) if (holds(u) && (!best || u.node.getStart(sf) >= best.node.getStart(sf))) best = u;
    if (gradableUnit(best)) addSite(best.name, x.pos, x.rule, x.line, x.msg, [x.line, x.col, x.endLine, x.endCol]);
  }
  // ----- the opacity ladder, statement form (design/w1c-opaque-calls.md): a finding of a rule the calls column grades
  // (lint/opaque-calls.mjs) whose site the lint decided is a statement (f.opaqueSite) stops nothing under --core: that
  // statement of its unit's own body is read as one opaque step. A refusal the translator raises for such a rule comes back
  // as a site too (translateSites), decided by the same callsOpaqueSite. A site whose statement this text does not hold (the
  // faithful rewrite moved it) keeps its refusal; a site no step emitted fails the translation with its finding (below)
  const callSites = new Map(); // `${start}:${end}` of a site statement of sf -> its findings [{ rule, msg, line, col, endLine, endCol, by }]
  const callSiteUnits = new Map(); // the same key -> the unit (its function node) whose own body holds the statement
  const callSiteNodes = new Map(); // the same key -> the statement
  if (core) {
    const stmts = new Map(); // every statement of sf by its key
    const unitOfStmt = (st) => { for (let p = st.parent; p; p = p.parent) { const u = order.find((x) => (x.fn ?? x.node) === p); if (u) return u; if (ts.isFunctionLike(p) || ts.isClassLike(p)) return null; } return null; };
    const walkS = (n) => { if (ts.isStatement(n) && !ts.isBlock(n) && n.pos >= 0) stmts.set(`${n.getStart(sf)}:${n.getEnd()}`, n); ts.forEachChild(n, walkS); };
    walkS(sf);
    const mapO = (x) => (faithful.mapOffset ? faithful.mapOffset(x) : x);
    const take = (key, row) => {
      const st = stmts.get(key), u = st && unitOfStmt(st);
      if (!u) return false;
      if (!callSites.has(key)) callSites.set(key, []);
      callSites.get(key).push(row); callSiteUnits.set(key, u); callSiteNodes.set(key, st);
      return true;
    };
    gate0 = gate0.filter((g) => {
      if (!g.opaque || !g.opaqueSite) return true;
      const [a, z] = g.opaqueSite.split(':').map(Number);
      return !take(`${mapO(a)}:${mapO(z)}`, { rule: g.rule, msg: g.msg, line: g.line, col: g.col, endLine: g.endLine ?? g.line, endCol: g.endCol ?? g.col, by: 'lint' }); // taken: it stops nothing; else its refusal stands
    });
    for (const x of opts.opaqueSites ?? []) { // a translator refusal of a graded rule, by the node it named (translateSites)
      if (!opaqueCallsForm(x.rule)) continue; // a site of the opaque column (translateGraded): read above
      const node = nodeAt(sf, x.start, x.end);
      const u = order.find((y) => { const f = y.fn ?? y.node; return f.getStart(sf) <= x.start && x.end <= f.getEnd(); });
      const site = u ? callsOpaqueSite(checker, x.rule, node, u.fn ?? u.node) : null;
      if (site?.stmt) take(`${site.stmt.getStart(sf)}:${site.stmt.getEnd()}`, { rule: x.rule, msg: x.msg, line: lineOf(sf, x.start), col: colOf(sf, x.start), endLine: lineOf(sf, x.end), endCol: colOf(sf, x.end), by: 'translate' });
    }
    // a boundary site (its rule's envelope is boundary): every name its step may write is a handle read at Any (common.mjs
    // holdOpaque), decided before any unit is read, so every read of the name, before the step or after it, takes Any
    for (const [key, rows] of callSites) if (rows.some((r) => opaqueCallsForm(r.rule)?.envelope === 'boundary')) { const u = callSiteUnits.get(key); for (const d of heldDecls(checker, callSiteNodes.get(key), u.fn ?? u.node)) holdOpaque(d); }
  }
  const callSiteKey = (x) => { if (!callSites.size || !x || x.pos < 0 || !ts.isStatement(x) || x.getSourceFile?.() !== sf) return null; const k = `${x.getStart(sf)}:${x.getEnd()}`; return callSites.has(k) ? k : null; };
  const emittedSites = new Set(); // the site keys a step was emitted for
  const siteHere = (x) => !!currentUnit && callSiteKey(x) !== null && callSiteUnits.get(callSiteKey(x)) === currentUnit;
  // ----- the opacity ladder (design/w1b-opaque-statements.md): a finding whose rule's column is opaque (lower.mjs tags it)
  // stops nothing here under --core. Its site is the innermost statement of its unit's own body that holds it, read as one
  // opaque step; where none holds it, its unit is one opaque function; a boundary rule's unit with no statement joins the
  // value boundary (numericOpaque). The translator's own refusals of those rules come back as sites (translateOpaque).
  // After a unit is emitted, a site its emission did not cover refuses it with the site's rule (coverage, below)
  const statementSites = []; // { pos, end, rule, msg, line, span, unit, envelope } in sf's offsets
  const designated = new Map(); // unit name -> Map(statement -> its sites)
  const unitOpaque = new Set(), boundaryOpaque = new Set(opts.boundaryUnits ?? []);
  if (core) {
    const offsetOf = (line, col) => { let o = normalised.sf.getPositionOfLineAndCharacter(line - 1, (col ?? 1) - 1); if (faithful.mapOffset) o = faithful.mapOffset(o); return o; };
    gate0 = gate0.filter((g) => {
      if (!statementSite(g.rule)) return true; // another family's grade is read above, an ungraded rule refuses
      let a2 = offsetOf(g.line, g.col), z2 = offsetOf(g.endLine ?? g.line, g.endCol ?? g.col);
      // a finding inside an expression the faithful rewrite replaced (`u + m` read as `Math.__lean_add(u, m)`) has no
      // place in the rewritten text: its site is the innermost node around it that has one, inside the same statement
      if (faithful.mapOffset && !(a2 >= 0 && z2 >= a2)) {
        const line0 = (l, c) => normalised.sf.getPositionOfLineAndCharacter(l - 1, (c ?? 1) - 1);
        for (let n = nodeAt(normalised.sf, line0(g.line, g.col), line0(g.endLine ?? g.line, g.endCol ?? g.col)); n && n.kind !== K.SourceFile; n = n.parent) {
          const p = faithful.mapOffset(n.getStart(normalised.sf)), q = faithful.mapOffset(n.getEnd());
          if (p >= 0 && q >= p) { a2 = p; z2 = q; break; }
          if (ts.isStatement(n) || ts.isFunctionLike(n)) break; // never wider than the statement that holds it
        }
      }
      const unit = unitOfFinding(g);
      if (!(a2 >= 0) || z2 < a2 || !unit || !fns.has(unit)) return true; // a site the rewrite moved out of reach, or no unit of the translation holds: it keeps its refusal
      if ((opts.opaqueSites ?? []).some((x) => x.form === 'block' && x.pos === a2)) return false; // read in its unit's block (a step whose reads are not its state, translateGraded toBlock)
      statementSites.push({ pos: a2, end: z2, rule: g.rule, msg: g.msg, line: g.line, span: [g.line, g.col, g.endLine ?? g.line, g.endCol ?? g.col], unit });
      return false;
    });
    for (const x of opts.opaqueSites ?? []) {
      if (!statementSite(x.rule) || x.form === 'block') continue; // read above, in its unit's block
      const inUnits = [...fns.values()].filter((u) => u.node.getStart(sf) <= x.pos && x.end <= u.node.getEnd()).sort((p, q) => (p.node.getEnd() - p.node.getStart(sf)) - (q.node.getEnd() - q.node.getStart(sf)));
      statementSites.push({ ...x, msg: String(x.msg).replace(/^[a-z][a-z0-9-]*: /, ''), span: [x.line, x.col, x.endLine, x.endCol], unit: inUnits[0]?.name ?? null });
    }
    // a unit that holds a block (w1a) reads its statement-family sites in it: the block starts at the first statement
    // that holds a site, so it covers them, and its argument (no sharing before it) is the one a statement step needs
    for (let i = statementSites.length - 1; i >= 0; i--) { const x = statementSites[i]; if (x.unit && opaqueSites.has(x.unit) && gradableUnit(fns.get(x.unit))) { addSite(x.unit, x.pos, x.rule, x.line, x.msg, x.span); statementSites.splice(i, 1); } }
    for (const x of statementSites) {
      const u = x.unit && fns.get(x.unit);
      x.envelope = statementSite(x.rule).envelope;
      if (!u) continue; // no unit holds it: coverage refuses below if a unit in the order reaches it
      const node = nodeAt(sf, x.pos, x.end);
      const st = siteStatement(ts, node, u.fn ?? u.node);
      x.node = node;
      if (!st) { (x.envelope === 'boundary' ? boundaryOpaque : unitOpaque).add(u.name); continue; }
      if (!designated.has(u.name)) designated.set(u.name, new Map());
      const m = designated.get(u.name); if (!m.has(st)) m.set(st, []); m.get(st).push(x);
    }
  }
  const designatedHere = (x) => !!currentUnit && !!designated.get(currentUnit.name)?.has(x);
  const coveredStatements = new Set(); // the designated statements an opaque step was emitted for
  // a number operation inside an opaque step a site was read as needs no faithful placement: the step is one uninterpreted
  // transition on both sides whatever the numbers inside it are (design/w1b-opaque-statements.md); its reason is dropped
  const opaquePlacement = (v) => {
    if (!v?.spans || !coveredStatements.size) { const { spans, ...rest } = v ?? {}; return v ? rest : v; }
    const covered = [...coveredStatements].map((st) => [st.getStart(sf), st.getEnd()]);
    const inside = (sp) => { const a = faithful.mapOffset ? faithful.mapOffset(sp.start) : sp.start, z = faithful.mapOffset ? faithful.mapOffset(sp.end) : sp.end; return a >= 0 && z >= 0 && covered.some(([p, q]) => p <= a && z <= q); };
    const kept = v.spans.filter((sp) => !inside(sp)).map((sp) => sp.reason);
    const reasons = v.reasons.filter((r) => kept.includes(r));
    return { placed: reasons.length === 0, congruence: v.congruence, reasons };
  };
  for (const k of lintReadings) { const [a, z] = k.split(':').map(Number); const a2 = faithful.mapOffset ? faithful.mapOffset(a) : a, z2 = faithful.mapOffset ? faithful.mapOffset(z) : z; if (a2 >= 0 && z2 >= 0) promiseReadings.add(`${a2}:${z2}`); }
  const report = { lintedOut: [], translated: [], failed: [] }; // --tolerant: per-unit outcomes for a census
  const failedUnits = new Set();
  let gate = gate0;
  if (tolerant) {
    for (const u of order) {
      const hits = gate0.filter((g) => findingUnit(sf, fns, g)?.name === u.name);
      if (hits.length) { report.lintedOut.push({ unit: u.name, rule: hits[0].rule, msg: String(hits[0].msg).slice(0, 140) }); failedUnits.add(u.name); }
    }
    order = order.filter((u) => !failedUnits.has(u.name));
    gate = [];
  }
  if (gate.length) {
    throw new Unsupported(`outside the subset:\n${gate.map((g) => `  ${g.file}:${g.line}:${g.col}  ${g.rule}  ${g.msg}`).join('\n')}`);
  }
  // ----- references, layer 2: the heap core (heap.mjs) is planned over the final order; its units are emitted there -----
  const reachOf = analyze('reach', () => makeReach(checker, sf));
  const identity = identityReading(checker, sf); // object identity in the value reading: an identity test is decided from the operands' origins, never their contents
  const heapT = core ? makeHeap({ ts, checker, sf, fns, dn, fname: (n) => fname(n), isReal: real, recursive: recursiveUnits, typeOf: (n) => typeOf(n), suffix: sfx, helper: (k, t) => helper(k, t), bitwise: (n, ex) => bitwiseOf(n, ex), external: (n, ps, r) => external(n, ps, r), defineFields: classFieldsDefine(given.program.getCompilerOptions()), keyOrder: (a, u) => heapKeyOrder(a, u) }) : null; // every unit's identity guard (layer 1) is read through the heap translator; its core is planned only under --heap
  const heapHyps = [];
  const superObligations = new Set(); // `<unit>\u0000<method>`: a `super.m()` whose base code may change the receiver behind its transition: an obligation (design/inherited-method.md)
  const inheritedReads = new Set(); // `<unit>\u0000<method>`: an inherited method the unit reads through its keyed transition (design/inherited-method.md)
  const cellLines = []; // `// CELLS <unit>: <json>`: the persistent cells the unit touches (module cells, fields of this, outside roots), each read or written, each matched against the transition the emitted text carries; a touched cell with no transition is an obligation, and lane A says ASK:obligation
  // the state-completeness audit (research 14 design (c)): what a unit reads and writes outside its own frame. A module
  // cell is a module-level `let` or an object-valued const (moduleState); a field of `this` is a class method's world;
  // an outside root is globalThis, process, window. A use is modelled when the emitted Dafny names its transition
  // (Module_file_get_/set_, the class's _get_/_set_ accessors or the heap core's Get_/Set_, global_handle_/global_get_);
  // a module object changed through a mutator (cache.set) is an effect the unit carries as a whole, counted as modelled.
  const MUTATOR_NAMES = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin', 'set', 'add', 'delete', 'clear']);
  const cellsOf = (u, text) => {
    const cells = new Map();
    const touch = (kind, name, how) => { const key = `${kind}:${name}`; const c = cells.get(key) ?? { kind, name, read: false, write: false, mutator: false }; c[how] = true; cells.set(key, c); };
    const isWrite = (n) => { const p = n.parent; if (!p) return false; if (ts.isBinaryExpression(p) && p.left === n && p.operatorToken.kind >= K.FirstAssignment && p.operatorToken.kind <= K.LastAssignment) return true; if ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && (p.operator === K.PlusPlusToken || p.operator === K.MinusMinusToken)) return true; return ts.isDeleteExpression(p); };
    const isMutated = (n) => !!(n.parent && ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n && n.parent.parent && ts.isCallExpression(n.parent.parent) && n.parent.parent.expression === n.parent && MUTATOR_NAMES.has(n.parent.name.text));
    const constantField = (name) => !!(u.cls && u.cls.members.some((m) => ts.isPropertyDeclaration(m) && ts.isIdentifier(m.name) && m.name.text === name && (ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Readonly) && m.initializer && (ts.isLiteralExpression(m.initializer) || [K.TrueKeyword, K.FalseKeyword].includes(m.initializer.kind)))); // a readonly field with a literal initializer is a constant the translator folds, not a cell
    const walk = (n) => {
      if (ts.isIdentifier(n) && !(n.parent && ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(n.parent && ts.isPropertyAssignment(n.parent) && n.parent.name === n)) {
        if (moduleState(checker, n, sf)) touch('module', n.text, isWrite(n) ? 'write' : isMutated(n) ? 'mutator' : 'read');
        else if (outsideRoot(checker, n, sf, u.node) && n.text !== 'require') touch('outside', n.text, isWrite(n) ? 'write' : 'read');
      }
      if (ts.isPropertyAccessExpression(n) && staticCell(n)) touch('module', `${n.expression.text}_${n.name.text}`, isWrite(n) ? 'write' : isMutated(n) ? 'mutator' : 'read'); // a static cell of a same-file class
      if (ts.isPropertyAccessExpression(n) && n.expression.kind === K.ThisKeyword && u.cls && !constantField(n.name.text) && !(n.parent && ts.isCallExpression(n.parent) && n.parent.expression === n && fns.get(`${u.className}.${n.name.text}`)?.method === n.name.text)) touch('this', n.name.text, isWrite(n) ? 'write' : isMutated(n) ? 'mutator' : 'read');
      ts.forEachChild(n, walk);
    };
    walk(u.body ?? u.fn);
    // a local bound to a same-file call's result is another name for the cells the callee returns (`return this.items`,
    // `return cache`, through further same-file calls); a change through the local is a write of those cells, modelled
    // only where the unit reads one heap (the heap core: the change reaches the cell); elsewhere it is an obligation
    const strip = (x) => { while (x && (ts.isParenthesizedExpression(x) || ts.isAsExpression(x) || ts.isNonNullExpression(x) || ts.isAwaitExpression(x) || ts.isSatisfiesExpression(x))) x = x.expression; return x; };
    const calleeOf = (call, cls) => { const f = strip(call.expression); if (ts.isPropertyAccessExpression(f) && f.expression.kind === K.ThisKeyword && cls?.name) return fns.get(`${cls.name.text}.${f.name.text}`) ?? null; if (ts.isIdentifier(f)) { const d = checker.getSymbolAtLocation(f)?.valueDeclaration; return [...fns.values()].find((x) => !x.cls && d && (x.node === d || x.fn === d || (ts.isVariableDeclaration(d) && d.initializer === x.fn))) ?? null; } return null; };
    const returnedCells = (callee, seen = new Set()) => {
      if (seen.has(callee)) return []; seen.add(callee);
      const out = [];
      const of = (e) => {
        e = strip(e); if (!e) return;
        if (ts.isConditionalExpression(e)) { of(e.whenTrue); of(e.whenFalse); return; }
        if (ts.isBinaryExpression(e) && [K.QuestionQuestionToken, K.BarBarToken, K.AmpersandAmpersandToken].includes(e.operatorToken.kind)) { of(e.left); of(e.right); return; }
        let r = e; while (ts.isPropertyAccessExpression(r) || ts.isElementAccessExpression(r) || ts.isNonNullExpression(r)) { if ((ts.isPropertyAccessExpression(r)) && r.expression.kind === K.ThisKeyword && callee.cls) { out.push(['this', r.name.text]); return; } r = r.expression; }
        if (ts.isIdentifier(r) && moduleState(checker, r, sf)) { out.push(['module', r.text]); return; }
        if (ts.isCallExpression(e)) { const c = calleeOf(e, callee.cls); if (c) out.push(...returnedCells(c, seen)); }
      };
      const body = callee.body ?? callee.fn?.body;
      if (body && !ts.isBlock(body)) of(body);
      else if (body) { const w = (x) => { if (ts.isFunctionLike(x)) return; if (ts.isReturnStatement(x) && x.expression) of(x.expression); ts.forEachChild(x, w); }; ts.forEachChild(body, w); }
      return out;
    };
    const aliasWalk = (n) => {
      if (ts.isFunctionLike(n) && n !== u.fn) return;
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && ts.isCallExpression(strip(n.initializer))) {
        const callee = calleeOf(strip(n.initializer), u.cls);
        const sym = callee && checker.getSymbolAtLocation(n.name);
        let changed = false;
        const uses = (x) => { if (changed) return; if (ts.isIdentifier(x) && x !== n.name && checker.getSymbolAtLocation(x) === sym) { let top = x; while (top.parent && (ts.isPropertyAccessExpression(top.parent) || ts.isElementAccessExpression(top.parent)) && top.parent.expression === top) top = top.parent; if (isMutated(x) || (top !== x && isWrite(top)) || (top !== x && top.parent && ts.isCallExpression(top.parent) && top.parent.expression === top && ts.isPropertyAccessExpression(top) && MUTATOR_NAMES.has(top.name.text))) changed = true; } ts.forEachChild(x, uses); };
        if (callee && sym) { uses(u.body ?? u.fn); if (changed) for (const [kind, name] of returnedCells(callee)) touch(kind, name, 'alias'); }
      }
      ts.forEachChild(n, aliasWalk);
    };
    aliasWalk(u.body ?? u.fn);
    for (const k of superObligations) if (k.startsWith(`${u.name}\u0000`)) touch('super', k.slice(u.name.length + 1), 'read'); // a super call whose base code may change the receiver
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const has = (re) => re.test(text);
    const modelled = (c) => {
      if (c.alias && !/\bHWorld\b/.test(text)) return false; // a change through a call result reaches the cell only in the heap core
      if (/_block_/.test(text)) return true; // an opaque unit: one uninterpreted transition of the world, every cell inside it rides in that transition
      if (c.kind === 'module') return (!c.read || has(new RegExp(`Module_file_get_${esc(c.name)}_`))) && (!c.write || has(new RegExp(`Module_file_set_${esc(c.name)}_`))) && (!c.mutator || /\bWorld\b/.test(text));
      if (c.kind === 'super') return false;
      if (c.kind === 'this' && c.read && !c.write && !c.mutator && !c.alias && inheritedReads.has(`${u.name}\u0000${c.name}`)) return true; // an inherited method read through its keyed transition (design/inherited-method.md)
      if (c.kind === 'this') return (!c.read || has(new RegExp(`(_get_${esc(c.name)}(_|\\()|Get_\\w+_${esc(c.name)}\\(|\\.${esc(c.name)}_f\\b|_${esc(c.name)}_Ext_\\w+\\(self\\))`))) && (!c.write || has(new RegExp(`(_set_${esc(c.name)}(_|\\()|Set_\\w+_${esc(c.name)}\\(|${esc(c.name)}_f :=)`))) && (!c.mutator || /\bH?World\b/.test(text)); // a heap-core method's mutator is a heap write of its HWorld
      return (!c.read || has(/(global_handle_|global_get_|module_require|module_import)/)) && !c.write;
    };
    const list = [...cells.values()].map((c) => ({ ...c, modelled: modelled(c) }));
    return { cells: list, obligations: list.filter((c) => !c.modelled).map((c) => `${c.kind} ${c.name}: ${[c.read && 'read', c.write && 'write', c.mutator && 'mutator', c.alias && 'changed through a call result'].filter(Boolean).join('+')} without a transition`) };
  };
  const fnIdsOf = new Map(); // unit name -> the code ids of the function values it emits (`// FN <unit>: [...]`)
  const fnLines = [];
  const calleeFacts = factDecider(checker, sf, opts.calleeFacts ?? null); // the per-callee fact "writes none of its arguments" (callee-facts.mjs): 'pending' under admission, the facts lane B's record of this side confirms under check.mjs, else none
  const assumeLines = new Set(); // `// ASSUME <unit>: sealed receiver <Class>.<m> (<why>)`: a `this.m()` read as the class's own m on a fact the file declares and TypeScript does not check (common.mjs sealedMember)
  const decoLines = []; // `// DECORATORS <unit>: <row ids>`: the decorator-table rows a unit's reading used (check.mjs withholds the proof when the framework contradicts one)
  const sigLines = []; // `// SIG <unit>: <json>`: the TypeScript signature a caller sees (the method's decorators, the `this` type if declared, per position the parameter's decorators, type, optionality, rest-ness and default, the return type); the theorem compares it across the two sides before writing a lemma. Parameter names sit in `names`, which the theorem never compares: a caller passes by position
  const fold = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
  const sigOf = (u) => { const fn = u.fn; const decs = (n) => (ts.canHaveDecorators && ts.canHaveDecorators(n) ? (ts.getDecorators(n) ?? []) : []).map((d) => fold(d.getText(sf))); const isThis = (p) => ts.isIdentifier(p.name) && p.name.text === 'this'; const thisP = fn.parameters.find(isThis); const ps = (u.form === 'callback' ? u.params : fn.parameters).filter((p) => !isThis(p)); return JSON.stringify({ decorators: decs(fn), ...(thisP ? { this: thisP.type ? fold(thisP.type.getText(sf)) : null } : {}), params: ps.map((p) => ({ decorators: decs(p), type: p.type ? fold(p.type.getText(sf)) : null, optional: !!p.questionToken, rest: !!p.dotDotDotToken, init: p.initializer ? fold(p.initializer.getText(sf)) : null })), ret: fn.type ? fold(fn.type.getText(sf)) : null, names: ps.map((p) => fold(p.name.getText(sf))), ...(promiseHandleUnit(u) ? { handle: true } : {}) }); };
  // a promise handle unit returns the promise an outside call returned, unsettled: a caller sees another interface than an async unit's adopted result
  // a unit that builds the promise it returns (`Promise.reject(e)`, `Promise.resolve(v)`, `new Promise(...)`, a `.then`
  // chain) returns no handle: the term that names the object is made inside, and the reader lowers the form to its
  // settlement (promiseExpression); a `.finally` callback returning `Promise.reject(n + 1)` is read as the rejection
  const returnsPromiseForm = (u) => { const out = []; if (ts.isBlock(u.fn.body)) { const w = (x) => { if (ts.isFunctionLike(x)) return; if (ts.isReturnStatement(x) && x.expression) out.push(x.expression); ts.forEachChild(x, w); }; w(u.fn.body); } else out.push(u.fn.body); return out.some((e) => !!promiseForm(e, checker, sf)); };
  const promiseHandleUnit = (u) => !u.isAsync && !u.isCtor && !u.accessor && !!u.fn.body && isPromiseT(checker.getSignatureFromDeclaration(u.fn).getReturnType()) && !returnsPromiseForm(u);
  // its result is a handle: the term of the outside transition (or the input) that produced it names that one object, so
  // equal terms are the same promise; the lint keeps out the handles whose term could not tell two objects apart
  const promiseHandleGuard = (u, g) => promiseHandleUnit(u) ? { ...g, exposed: g.exposed.filter((r) => r !== 'result may carry an input or shared reference') } : g;
  const heapGuards = []; // layer-1 units: exposure and identity skeleton, for the theorem's identity guard

  // ----- the world: every effectful call is a transition of an explicit world token -----
  // An effect is any call that may depend on or change something outside the function: an imported function, an
  // awaited call, a method of an opaque or record value, a constructor of an unknown class. It takes the current
  // world and returns the next one with its result. Two calls of the same operation are two transitions: a clock read
  // twice may differ. A pure library call (strings, arrays, Math, JSON) and a module constant stay world-free.
  const WORLD = 'wld';
  let pending = []; // hoisted `var (wld, tN) := ...;` lines of the statement being translated, in source order
  let rebound = null; // inside a conditional's operand: the names a same-file call rebinds there (the arguments it changes), by their declarations
  let tempCount = 0;
  let faultMode = false;
  let completionMode = false;
  const FAULT_CHECK = '// fault checkpoint';
  const effectfulUnits = new Set(); // same-file units that take and return the world
  // ----- hook slots: a plain unit whose top-level statements call React's useState, and that no other unit of the
  // file calls, is read as a function of its props AND its slots (one per useState call, in order): the render reads
  // slot i, a handler's setter call becomes a ReactSet step carrying the next value of slot i, and the unit also
  // returns its initial slots. Equal renders for every slots value, equal next slots for every handler and equal
  // initial slots make every click sequence equal (the induction is in design/moonshots/02-step-lemma). A unit called
  // by another unit (a custom hook) keeps the world reading: its slots would belong to its caller's list.
  const { slotUnits, slotOfCall } = analyze('react-slots', () => {
  const slotUnits = new Map(); // unit name -> [{ call, index }]
  const slotOfCall = new Map(); // useState call node -> { unit, index }
  {
    const calledUnits = new Set();
    for (const [, u] of fns) { const w = (n) => { if (ts.isIdentifier(n) && fns.has(n.text) && n.text !== u.name) { const d = checker.getSymbolAtLocation(n)?.declarations?.[0]; if (d && d.getSourceFile() === sf) calledUnits.add(n.text); } ts.forEachChild(n, w); }; if (u.body) w(u.body); }
    for (const [name, u] of fns) {
      if (!u.body || !ts.isBlock(u.body) || u.cls || u.fn.asteriskToken || calledUnits.has(name)) continue;
      const calls = [];
      for (const st of u.body.statements) if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) { const init = d.initializer; if (init && ts.isCallExpression(init) && reactHook(checker, init) === 'useState' && ts.isArrayBindingPattern(d.name)) calls.push(init); }
      if (!calls.length || calls.some((c) => { const st = checker.getTypeArguments(checker.getTypeAtLocation(c))[0]; return !st || !!(st.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)); })) continue; // a state type the reader cannot see keeps the world reading
      slotUnits.set(name, calls.map((call, index) => ({ call, index })));
      calls.forEach((call, index) => slotOfCall.set(call, { unit: name, index }));
    }
  }
    return { slotUnits, slotOfCall };
  });
  const setterSlot = new Map(); // the setter local's symbol -> slot index (filled when the call is translated)
  let currentSlots = null; // while a slot unit is emitted: { T: the Slots datatype, n: slot count, types: [D] }
  const PURE_RECEIVERS = new Set(['Math', 'JSON', 'String', 'Number', 'Boolean', 'Buffer', 'Array', 'BigInt', 'Symbol', 'Object']); // Object.keys/values/entries/assign/fromEntries: pure functions of their arguments (the lint refuses the prototype ones)
  const PURE_CTORS = new Set(['Set', 'Map', 'RegExp', 'Error', 'TypeError', 'RangeError', 'Date', 'URL', 'Uint8Array', 'Array']);
  const localEffectScan = new Set();
  // an arrow handed to a pure package call (library-rows.mjs pureLibraryCall) that the package may run: it makes no
  // transition, cannot throw (no throw or try inside, no call of a unit that throws), is not async and writes no cell;
  // any other callback keeps the call an outside transition, whose throw and effects are the transition's
  function quietCallback(a) {
    while (ts.isParenthesizedExpression(a) || ts.isAsExpression(a)) a = a.expression;
    if (!ts.isArrowFunction(a)) return true;
    if (a.modifiers?.some((m) => m.kind === K.AsyncKeyword) || containsEffect(a.body) || cellWriter(a)) return false;
    let loud = false;
    const w = (x) => { if (loud) return; if (ts.isThrowStatement(x) || ts.isTryStatement(x) || ts.isAwaitExpression(x)) { loud = true; return; } if (ts.isCallExpression(x) || ts.isNewExpression(x)) { const c = x.expression; const name = ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) ? c.name.text : null; if (name && [...exceptionUnits].some((u) => u === name || u.endsWith(`.${name}`))) { loud = true; return; } } ts.forEachChild(x, w); };
    w(a.body);
    return !loud;
  }
  function isEffectCall(n) {
    if (faithfulOp(n)) return false; // an uninterpreted number operation (translate/faithful.mjs): the operator it stands for, no transition
    if (n.__namedStep) return true; // one step of a named callback loop calls a function that makes a transition
    if (mayFaultPure(n, checker, sf)) return true;
    if (ts.isCallExpression(n) && ownKeyTest(checker, n, sf)?.kind) return false; // the own-key test reads its operands only
    if (ts.isPropertyAccessExpression(n)) {
      const literal = literalGetter(n); if (literal) return !exactObjectMethod(literal);
      const get = accessorOf(n, 'get'), set = propertyWrite(n) && accessorOf(n, 'set');
      if (set || (get && (accessorOpaque.has(get.name) || effectfulUnits.has(get.name) || heldAccess(get, n)))) return true; // a get on a receiver this file did not make is a request (accessorCall)
    }
    if (ts.isAwaitExpression(n) || (ts.isForOfStatement(n) && n.awaitModifier)) return true;
    if (asyncOpaqueAt(n)) return true; // an opaque step is a transition of the world (opaque-async.mjs)
    if (ts.isNewExpression(n)) { const c = n.expression.getText(sf); if (c === 'Date' && !(n.arguments && n.arguments.length)) return true; return !PURE_CTORS.has(c); } // `new Date()` with no argument reads the clock
    if (ts.isTaggedTemplateExpression(n) && rawTag(checker, n, sf)) return false; // String.raw: its raw parts and ToString of its holes
    if (!ts.isCallExpression(n) && !ts.isTaggedTemplateExpression(n)) return false;
    if (ts.isCallExpression(n) && exactReactHook(checker, n)) return false;
    if (moduleRow(checker, n)) return false; // a module row (library-rows.mjs, translate/library.json `receiver: module`): a pure function of its string arguments, no transition
    if (ts.isCallExpression(n) && pureLibraryCall(checker, n) && n.arguments.every(quietCallback)) return false; // a package export the library table reads as a function of its arguments (library.json `packages`, design/w2d-library-rows.md)
    const f = ts.isTaggedTemplateExpression(n) ? n.tag : n.expression; // a tagged template is the call of its tag (common.mjs templateRaws)
    if (ts.isIdentifier(f)) {
      const o = originOf(checker, f, sf, currentUnit?.node ?? null);
      if (o.kind === 'unit') return effectfulUnits.has(f.text);
      if (o.kind === 'global') return !PURE_RECEIVERS.has(f.text) && !['parseInt', 'parseFloat', 'isNaN', 'isFinite', 'encodeURIComponent', 'decodeURIComponent', 'String', 'Number', 'Boolean', 'structuredClone'].includes(f.text);
      { const pd = o.kind === 'local' && o.decl ? procOf(o.decl) : null; if (pd) { if (localEffectScan.has(o.decl)) return true; localEffectScan.add(o.decl); try { return containsEffect(pd.fn.body); } finally { localEffectScan.delete(o.decl); } } } // stage 5 rank 21: a local procedure's call has its body's effects
      // a local bound to an arrow literal is a pure lambda (an effect inside it is refused by lambda()); any other local function value is opaque
      if (o.kind === 'local' && o.decl && ts.isVariableDeclaration(o.decl) && o.decl.initializer && ts.isArrowFunction(o.decl.initializer)) {
        if (localEffectScan.has(o.decl)) return true;
        localEffectScan.add(o.decl);
        try { return containsEffect(o.decl.initializer.body); } finally { localEffectScan.delete(o.decl); }
      }
      return true; // an import, a value from another file, a module const holding a function, a function-typed parameter
    }
    if (ts.isPropertyAccessExpression(f)) {
      const recv = f.expression;
      if (namedCallbackShape(n)) return true; // an array method over a named callback whose call makes a transition
      // clock methods read the world even when their result is a primitive
      if (ts.isIdentifier(recv) && ((recv.text === 'Date' || recv.text === 'performance') && f.name.text === 'now' || recv.text === 'process' && f.name.text === 'hrtime') && originOf(checker, recv, sf, currentUnit?.node ?? null).kind === 'global') return true;
      const om = literalMethod(f);
      if (om) return !exactObjectMethod(om);
      if (recv.kind === K.SuperKeyword) return true; // the parent's method: a transition on the receiver
      if (ts.isIdentifier(recv) && (f.name.text === 'call' || f.name.text === 'apply') && fns.has(recv.text) && originOf(checker, recv, sf, currentUnit?.node ?? null).kind === 'unit') return effectfulUnits.has(recv.text); // `h.call(o, a)` on a same-file function is the call of h: its own unit's flag
      if (recv.kind === K.ThisKeyword && (currentUnit?.cls || literalOf(currentUnit))) { const callee = ownUnit(currentUnit, f.name.text); if (callee && !thisRequest(currentUnit, f.name.text)) return effectfulUnits.has(callee.name); return true; } // a this call a subclass may override is a request of the world
      if (moduleState(checker, recv, sf) && MUTATORS.has(f.name.text)) return true;
      if (isWorldField(recv)) return true; // the field lives in the world; a method on it may change it
      if (ts.isIdentifier(recv) && recv.text === 'Object' && originOf(checker, recv, sf, currentUnit?.node ?? null).kind === 'global' && ['keys', 'values', 'entries'].includes(f.name.text) && ts.isCallExpression(n) && n.arguments.length === 1 && enumerationRecord(n.arguments[0])) return !recordEnumerationLiteral(n.arguments[0]);
      if (ts.isIdentifier(recv) && PURE_RECEIVERS.has(recv.text) && originOf(checker, recv, sf, currentUnit?.node ?? null).kind === 'global') return !(recv.text !== 'Math' || f.name.text !== 'random'); // Math.random reads the world
      { const sfc = classRef(recv) ?? sameFileClassOf(typeOf(recv)); if (sfc) { const callee = fns.get(`${sfc.name.text}.${f.name.text}`); if (callee && !callee.isCtor && ((classRef(recv) && !staticReplaced(sfc, callee)) || madeDispatch(recv, sfc, f.name.text))) return effectfulUnits.has(callee.name); return true; } } // a same-file class: its own unit's flag on a receiver this file made (design/conformance-readings.md); any other receiver, or an inherited method, is a transition
      const t = baseOf(typeOf(recv));
      if (f.name.text === 'toString' && ts.isCallExpression(n) && !n.arguments.length && primitiveText(typeOf(recv))) return false; // ToString of a primitive (design/library-rows.md)
      if (LOCALE_READS.has(f.name.text) && (t.flags & (TF.StringLike | TF.NumberLike | TF.BigIntLike))) return true; // the host's locale data decides the text: a world read (design/library-rows.md)
      if (isArrayLike(checker, t) || (t.flags & TF.StringLike) || isSetT(t) || isMapT(t) || (t.flags & (TF.NumberLike | TF.BooleanLike))) return false;
      return true; // opaque, record method, imported object, any
    }
    return true;
  }
  // try/catch, exact: an effect inside the body may fault; the fault is a flag on the world, checked after each statement
  // of the body that makes a transition (or throws); the catch path binds the fault value and runs with the flag cleared.
  // complex try statements keep their text-keyed opaque transition; the gate is local to the statement.
  const loopsOverEffect = (node) => { let f = false; const w = (x) => { if (f) return; if ((ts.isArrowFunction(x) || ts.isFunctionExpression(x)) && !isLoopCallback(x)) return; if ((isLoopCallback(x) || ts.isForOfStatement(x) || ts.isForStatement(x) || ts.isWhileStatement(x) || ts.isForInStatement(x)) && containsEffect(x)) { f = true; return; } ts.forEachChild(x, w); }; w(node); return f; };
  const exactTry = (x) => core && ts.isTryStatement(x) && !opaqueExceptionTry(x, checker) && !escapingLabels(x).length;
  const emptyFor = (s) => ts.isForStatement(s) && !s.initializer && !s.condition && !s.incrementor;
  // stage 5 rank 15: a for header outside the counted form is `init; while (cond) { body; step }`: the init statements run
  // before the loop, the step is the body's last statement and what `continue` runs; the loop takes the while reading
  // (a derived bound, a @decreases hint, else an opaque block holding the whole statement)
  const generalFor = (s) => ts.isForStatement(s) && !emptyFor(s) && !countedFor(s);
  // `return void e;` where a bare return is admitted (the lint's reading, common.mjs voidReturn): `void e;` then `return;`
  const voidSplit = (s) => { if (!s.__void) { const st = ts.setTextRange(ts.factory.createExpressionStatement(s.expression), s); st.parent = s.parent; const r = ts.setTextRange(ts.factory.createReturnStatement(), s); r.parent = s.parent; s.__void = [st, r]; } return s.__void; };
  const forStep = (s) => { if (!s.__step) { const st = ts.setTextRange(ts.factory.createExpressionStatement(s.incrementor), s.incrementor); st.parent = s; s.__step = st; } return s.__step; };
  const forInit = (s) => { if (!s.initializer) return []; if (!s.__init) { const st = ts.isVariableDeclarationList(s.initializer) ? ts.factory.createVariableStatement(undefined, s.initializer) : ts.factory.createExpressionStatement(s.initializer); ts.setTextRange(st, s.initializer); st.parent = s; s.__init = st; } return [s.__init]; };
  // stage 5 rank 21: a local procedure (common.mjs localProcedure) is spliced at each call statement; its declaration emits nothing
  const procCache = new Map();
  const procOf = (decl) => { if (!decl) return null; if (!procCache.has(decl)) procCache.set(decl, localProcedure(decl, checker, currentUnit?.node ?? null)); return procCache.get(decl); };
  const inlineCall = (s) => {
    if (!ts.isExpressionStatement(s)) return null;
    let e = s.expression; while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (!ts.isCallExpression(e) || !ts.isIdentifier(e.expression)) return null;
    const proc = procOf(checker.getSymbolAtLocation(e.expression)?.valueDeclaration);
    if (!proc) return null;
    const binds = proc.fn.parameters.map((p, i) => { const value = i < e.arguments.length ? e.arguments[i] : p.initializer; const st = ts.setTextRange(ts.factory.createVariableStatement(undefined, ts.factory.createVariableDeclarationList([ts.factory.createVariableDeclaration(p.name, undefined, undefined, value)], ts.NodeFlags.Const)), value); st.parent = s; return st; }); // a parameter the call leaves out binds its default
    // the call is a new environment: a parameter or a body declaration named like a unit binding ends with the call
    const saves = scopeFor(s, [...proc.fn.parameters.map((p) => p.name), ...topDecls(proc.fn.body.statements)], s, s.end);
    return saves ? [scopeMark('save', saves, s), ...binds, ...proc.fn.body.statements, scopeMark('restore', saves, s)] : [...binds, ...proc.fn.body.statements];
  };
  const procDecl = (s) => (ts.isVariableStatement(s) && s.declarationList.declarations.length === 1 && procOf(s.declarationList.declarations[0])) || (ts.isFunctionDeclaration(s) && procOf(s));
  const procCall = (x) => (ts.isCallExpression(x) && ts.isIdentifier(x.expression) ? procOf(checker.getSymbolAtLocation(x.expression)?.valueDeclaration) : null);
  // a declaration inside a local procedure's body (its parameters, its locals): the body's own, never a loop's state nor a free variable
  const insideProc = (d, node = null) => { for (let q = d?.parent; q; q = q.parent) { if (ts.isFunctionLike(q)) { if (q === currentUnit?.node) return false; const decl = ts.isFunctionDeclaration(q) ? q : (ts.isArrowFunction(q) && q.parent && ts.isVariableDeclaration(q.parent) ? q.parent : null); return !!(decl && procOf(decl)) && !(node && node.pos >= q.pos && node.end <= q.end); } } return false; }; // a loop inside the procedure reads its parameters and locals as any loop reads the unit's
  const initDecls = (s) => new Set(generalFor(s) && s.initializer && ts.isVariableDeclarationList(s.initializer) ? s.initializer.declarations : []);
  const boundCache = new WeakMap();
  // a bound is derived only when every next iteration moves one integer local toward a stable limit
  function derivedBound(s) {
    if (boundCache.has(s)) return boundCache.get(s);
    boundCache.set(s, null);
    if (real || !(ts.isWhileStatement(s) || emptyFor(s) || generalFor(s))) return null;
    const unwrap = (e) => { while (e && ts.isParenthesizedExpression(e)) e = e.expression; return e; };
    const gf = generalFor(s);
    let condition = gf ? (s.condition ? unwrap(s.condition) : null) : emptyFor(s) ? null : unwrap(s.expression), negate = false;
    let body = ts.isBlock(s.statement) ? [...s.statement.statements] : [s.statement];
    if (gf && s.incrementor) body = [...body, forStep(s)]; // the step is the body's last statement
    if (!condition || condition.kind === K.TrueKeyword) {
      const first = body[0];
      if (!first || !ts.isIfStatement(first) || first.elseStatement) return null;
      const exit = ts.isBlock(first.thenStatement) ? first.thenStatement.statements : [first.thenStatement];
      if (exit.length !== 1 || !ts.isBreakStatement(exit[0]) || (exit[0].label && !(ts.isLabeledStatement(s.parent) && s.parent.label.text === exit[0].label.text))) return null;
      condition = unwrap(first.expression); negate = true; body = body.slice(1);
    }
    while (condition && ts.isPrefixUnaryExpression(condition) && condition.operator === K.ExclamationToken) { negate = !negate; condition = unwrap(condition.operand); }
    if (!condition || !ts.isBinaryExpression(condition) || !ts.isIdentifier(condition.left)) return null;
    const inverse = { [K.LessThanToken]: K.GreaterThanEqualsToken, [K.LessThanEqualsToken]: K.GreaterThanToken, [K.GreaterThanToken]: K.LessThanEqualsToken, [K.GreaterThanEqualsToken]: K.LessThanToken };
    const kind = negate ? inverse[condition.operatorToken.kind] : condition.operatorToken.kind;
    const op = { [K.LessThanToken]: '<', [K.LessThanEqualsToken]: '<=', [K.GreaterThanToken]: '>', [K.GreaterThanEqualsToken]: '>=' }[kind];
    if (!op) return null;
    const counter = condition.left, sym = checker.getSymbolAtLocation(counter), decl = sym?.valueDeclaration;
    if (!decl || !ts.isVariableDeclaration(decl) || (decl.end > s.pos && !initDecls(s).has(decl)) || originOf(checker, counter, sf, currentUnit?.node).kind !== 'local' || !(checker.getTypeAtLocation(counter).flags & TF.NumberLike)) return null; // the counter is declared before the loop, or in a general for's own init
    const limit = unwrap(condition.right), boundNames = new Set();
    const integer = (e) => ts.isNumericLiteral(e) && Number.isSafeInteger(Number(e.text)) || ts.isPrefixUnaryExpression(e) && e.operator === K.MinusToken && ts.isNumericLiteral(e.operand) && Number.isSafeInteger(Number(e.operand.text));
    if (ts.isIdentifier(limit)) {
      const d = checker.getSymbolAtLocation(limit)?.valueDeclaration;
      if (!d || !ts.isVariableDeclaration(d) || !(ts.getCombinedNodeFlags(d) & ts.NodeFlags.Const) || !d.initializer || !integer(d.initializer)) return null;
      boundNames.add(limit.text);
    } else if (ts.isPropertyAccessExpression(limit) && limit.name.text === 'length' && ts.isIdentifier(limit.expression)) {
      const t = checker.getTypeAtLocation(limit.expression);
      if (!(isArrayLike(checker, t) || t.flags & TF.StringLike) || originOf(checker, limit.expression, sf, currentUnit?.node).kind !== 'local') return null;
      boundNames.add(limit.expression.text);
    } else if (!integer(limit)) return null;
    const last = body[body.length - 1];
    if (!last || !ts.isExpressionStatement(last)) return null;
    const step = last.expression; const down = kind === K.GreaterThanToken || kind === K.GreaterThanEqualsToken;
    let target, delta;
    if ((ts.isPostfixUnaryExpression(step) || ts.isPrefixUnaryExpression(step)) && [K.PlusPlusToken, K.MinusMinusToken].includes(step.operator)) { target = step.operand; delta = step.operator === K.PlusPlusToken ? 1 : -1; }
    else if (ts.isBinaryExpression(step) && [K.PlusEqualsToken, K.MinusEqualsToken].includes(step.operatorToken.kind) && ts.isNumericLiteral(step.right)) { target = step.left; delta = Number(step.right.text) * (step.operatorToken.kind === K.PlusEqualsToken ? 1 : -1); }
    else if (ts.isBinaryExpression(step) && step.operatorToken.kind === K.EqualsToken && ts.isIdentifier(step.left) && ts.isBinaryExpression(unwrap(step.right)) && [K.PlusToken, K.MinusToken].includes(unwrap(step.right).operatorToken.kind) && ts.isIdentifier(unwrap(step.right).left) && unwrap(step.right).left.text === step.left.text && ts.isNumericLiteral(unwrap(step.right).right)) { const r = unwrap(step.right); target = step.left; delta = Number(r.right.text) * (r.operatorToken.kind === K.PlusToken ? 1 : -1); } // `i = i + k`, `i = i - k`
    if (!target || !ts.isIdentifier(target) || checker.getSymbolAtLocation(target) !== sym || !Number.isSafeInteger(delta) || (down ? delta >= 0 : delta <= 0)) return null;
    let safe = true;
    const scan = (n) => {
      if (!safe || n === step) return;
      if (ts.isCallExpression(n) || ts.isNewExpression(n) || ts.isFunctionLike(n) || ts.isIterationStatement(n, false) || ts.isTryStatement(n) || (ts.isContinueStatement(n) && !(gf && jumpTarget(n) === s))) { safe = false; return; } // a general for's own continue runs the step, so the bound holds
      let lhs = ts.isBinaryExpression(n) && n.operatorToken.kind >= K.FirstAssignment && n.operatorToken.kind <= K.LastAssignment ? n.left : (ts.isPostfixUnaryExpression(n) || ts.isPrefixUnaryExpression(n)) && [K.PlusPlusToken, K.MinusMinusToken].includes(n.operator) ? n.operand : null;
      while (lhs && (ts.isPropertyAccessExpression(lhs) || ts.isElementAccessExpression(lhs))) lhs = lhs.expression;
      if (lhs && ts.isIdentifier(lhs) && (lhs.text === counter.text || boundNames.has(lhs.text))) { safe = false; return; }
      ts.forEachChild(n, scan);
    };
    body.forEach(scan);
    if (!safe) return null;
    const result = { counter, limit, op, down, body };
    boundCache.set(s, result); return result;
  }
  const opaqueSwitch = (s) => { const t = checker.getTypeAtLocation(s.expression); return (t.flags & TF.Union ? t.types : [t]).some((p) => !(p.flags & (TF.StringLike | TF.NumberLike | TF.BooleanLike | TF.BigIntLike | TF.Null | TF.Undefined | TF.Never))); };
  const asyncOpaqueAt = (x) => !!expressionSites.size && !!x && typeof x.getStart === 'function' && x.pos >= 0 && !ts.isStatement(x) && x.kind !== K.SourceFile && expressionSites.has(`${x.getStart(sf)}:${x.getEnd()}`); // a synthetic node (a loop the translator builds) is no site
  const stepWritesMemo = new Map(); const stepWritesOf = (n) => { if (!stepWritesMemo.has(n)) stepWritesMemo.set(n, stepWrites(checker, n, currentUnit.node).writes ?? []); return stepWritesMemo.get(n); }; // one decision per step, read by its emission and by the constructs around it
  const isOpaqueStmt = (x) => siteHere(x) || designatedHere(x) || (ts.isForOfStatement(x) && x.awaitModifier && !steppedAsyncLoop(x, checker)) || (ts.isSwitchStatement(x) && opaqueSwitch(x)) || (ts.isTryStatement(x) && !exactTry(x)) || ((ts.isWhileStatement(x) || ts.isDoStatement(x) || emptyFor(x) || generalFor(x)) && (!hintsOf(sf, x).decreases && !derivedBound(x)));
  // `xs.forEach((x) => body)` as a statement: a loop over xs whose body is the callback's body, each iteration's transitions
  // in order. The callback takes one plain parameter and returns nothing (a `return` inside it would end one step).
  const forEachShape = (st) => {
    if (!ts.isExpressionStatement(st)) return null;
    let e = st.expression; while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (!ts.isCallExpression(e) || !ts.isPropertyAccessExpression(e.expression) || e.expression.name.text !== 'forEach' || e.arguments.length !== 1) return null;
    if (asyncOpaqueAt(e)) return null; // an opaque step is no loop (opaque-async.mjs)
    const cb = e.arguments[0];
    if (!ts.isArrowFunction(cb) || cb.parameters.length < 1 || cb.parameters.length > 2 || !ts.isIdentifier(cb.parameters[0].name) || cb.modifiers?.some((m) => m.kind === K.AsyncKeyword)) return null; // an async callback is not awaited by forEach: not a loop
    let recvT; try { recvT = baseOf(typeOf(e.expression.expression)); } catch { return null; }
    if (!(isArrayLike(checker, recvT) || isSetT(recvT) || isMapT(recvT) || isAny(recvT))) return null;
    // a second parameter over an array is the index (ECMA-262 23.1.3.15: the position), bound to the loop's counter (coreLoop);
    // a Set or a Map passes another value there, and a receiver of type any may be either: no loop
    if (cb.parameters.length === 2) { const ix = cb.parameters[1]; if (!isArrayLike(checker, recvT) || isAny(recvT) || !ts.isIdentifier(ix.name) || ix.initializer || ix.dotDotDotToken || ix.questionToken) return null; }
    return { call: e, cb };
  };
  // an inline array callback is a loop body; its return supplies the method's result
  const typeAdmitsUndefined = (t) => !!(t.flags & (TF.Void | TF.Undefined | TF.Any | TF.Unknown)) || (!!(t.flags & TF.Union) && t.types.some((x) => !!(x.flags & (TF.Void | TF.Undefined | TF.Any | TF.Unknown)))); // a default on such a value may apply
  const callbackMethods = new Set(['map', 'filter', 'find', 'findIndex', 'some', 'every', 'flatMap', 'reduce']);
  const arrayCallbackShape = (e0) => {
    let e = e0; while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (!ts.isCallExpression(e) || !ts.isPropertyAccessExpression(e.expression) || !callbackMethods.has(e.expression.name.text)) return null;
    if (asyncOpaqueAt(e)) return null; // an opaque step is no loop (opaque-async.mjs)
    const method = e.expression.name.text, cb = e.arguments[0];
    // stage 5 rank 13: the element parameter may be an object or array pattern without a rest element (the loop binds it from
    // the element, as a for-of does), and may carry a default the element type never holds (never read); the index and
    // reduce's accumulator stay plain names; a rest or optional parameter leaves the shape (the lint refuses it by name)
    const elemAt = method === 'reduce' ? 1 : 0;
    const nestedRest = (pat) => (ts.isObjectBindingPattern(pat) || ts.isArrayBindingPattern(pat)) && pat.elements.some((el) => ts.isBindingElement(el) && (el.dotDotDotToken || nestedRest(el.name)));
    const paramOk = (p, i) => !p.dotDotDotToken && !p.questionToken && (i === elemAt ? (ts.isIdentifier(p.name) || !nestedRest(p.name)) && (!p.initializer || !typeAdmitsUndefined(typeOf(p.name))) : ts.isIdentifier(p.name) && !p.initializer);
    if (!cb || !ts.isArrowFunction(cb) || cb.parameters.length < elemAt + 1 || cb.parameters.length > 2 || !cb.parameters.every(paramOk)) return null;
    if (e.arguments.length !== (method === 'reduce' ? 2 : 1) || !isArrayLike(checker, baseOf(typeOf(e.expression.expression)))) return null;
    return { call: e, cb, method };
  };
  // a named function passed to an array method is the arrow JavaScript calls: `xs.map(f)` is `xs.map((x, i, a) => f(x, i, a))`,
  // and `reduce` passes the accumulator first. A body read here (a same-file unit, a local arrow) takes the arguments its
  // declared parameters name (it cannot read `arguments`); a body read nowhere (an import, a function-typed value) takes
  // every argument JavaScript passes. Five globals have the reading of their direct call and make no transition.
  const NAMED_GLOBALS = new Set(['Boolean', 'String', 'Number', 'parseInt', 'parseFloat']);
  function namedCallee(cb, method) {
    const full = method === 'reduce' ? 4 : 3;
    const o = originOf(checker, cb, sf, currentUnit?.node ?? null);
    if (o.kind === 'global') return NAMED_GLOBALS.has(cb.text) ? { kind: 'global', count: cb.text === 'parseInt' ? 2 : 1, effect: false } : null;
    if (o.kind === 'unit') {
      const u = fns.get(cb.text); if (!u) return null;
      return { kind: 'unit', u, count: Math.min(u.params.length, full), effect: effectfulUnits.has(u.name), ret: () => checker.getSignatureFromDeclaration(u.fn).getReturnType() };
    }
    const d = o.decl;
    if (o.kind === 'local' && d && ts.isVariableDeclaration(d) && d.initializer && ts.isArrowFunction(d.initializer)) {
      const init = d.initializer; let effect = true;
      if (!localEffectScan.has(d)) { localEffectScan.add(d); try { effect = containsEffect(init.body); } finally { localEffectScan.delete(d); } }
      return { kind: 'local', count: Math.min(init.parameters.length, full), effect, ret: () => checker.getSignatureFromDeclaration(init).getReturnType() };
    }
    if (o.kind === 'local') return d && ts.isParameter(d) ? { kind: 'local', count: full, effect: true, ret: null } : null; // a function-typed parameter: a body read nowhere
    return { kind: 'outside', count: full, effect: true, ret: null };
  }
  const namedCallbackShape = (e0) => {
    let e = e0; while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (!ts.isCallExpression(e) || !ts.isPropertyAccessExpression(e.expression) || !callbackMethods.has(e.expression.name.text)) return null;
    if (asyncOpaqueAt(e)) return null; // an opaque step is no loop (opaque-async.mjs)
    const method = e.expression.name.text, cb = e.arguments[0];
    if (!cb || !ts.isIdentifier(cb) || e.arguments.length !== (method === 'reduce' ? 2 : 1)) return null;
    let recvT; try { recvT = baseOf(typeOf(e.expression.expression)); } catch { return null; }
    if (!isArrayLike(checker, recvT)) return null;
    const named = namedCallee(cb, method);
    if (!named || !named.effect) return null;
    return { call: e, cb, method, named };
  };
  // the result type of a named callback: its own declared result, or the one the array method's signature instantiates
  function namedResult(shape) {
    const { named, cb, call } = shape;
    if (named.ret) return named.ret();
    const sigs = checker.getSignaturesOfType(typeOf(cb), ts.SignatureKind.Call);
    if (sigs.length === 1 && !sigs[0].typeParameters?.length) return sigs[0].getReturnType();
    const rs = checker.getResolvedSignature(call), p = rs?.getParameters()[0];
    const cs = p && checker.getSignaturesOfType(checker.getTypeOfSymbolAtLocation(p, call), ts.SignatureKind.Call)[0];
    if (!cs) fail(cb, `${cb.text} has no call signature to read as a callback`);
    return cs.getReturnType();
  }
  // the loop over a named callback: the element takes the name the callee gives its parameter (so `xs.map(f)` and
  // `xs.map((x) => f(x))` with f's own parameter name read as the same loop), the body one step that calls the function
  function namedElementName(fe) {
    const { named, cb, method } = fe, k = method === 'reduce' ? 1 : 0;
    const o = originOf(checker, cb, sf, currentUnit?.node ?? null);
    let p = null;
    if (named.kind === 'unit') p = named.u.params[k]?.name;
    else if (o.kind === 'local' && o.decl && ts.isVariableDeclaration(o.decl) && o.decl.initializer && ts.isArrowFunction(o.decl.initializer)) p = o.decl.initializer.parameters[k]?.name;
    const text = p ? (ts.isIdentifier(p) ? p.text : null) : checker.getSignaturesOfType(typeOf(cb), ts.SignatureKind.Call)[0]?.getParameters()[k]?.name ?? null;
    return text && /^[A-Za-z]\w*$/.test(text) && text !== cb.text && text !== 'this' ? text : 'el_';
  }
  function namedForOf(st, fe, collect) {
    const { call, cb } = fe;
    const name = { kind: K.Identifier, text: namedElementName(fe), escapedText: '', pos: cb.pos, end: cb.pos, parent: null, __type: elemType(call.expression.expression), getText: () => '', getStart: () => cb.getStart(sf), getEnd: () => cb.getStart(sf) };
    name.escapedText = name.text;
    const body = { kind: K.ReturnStatement, expression: cb, parent: cb.parent, pos: cb.pos, end: cb.end, getStart: () => cb.getStart(sf), getEnd: () => cb.getEnd(), getText: () => cb.getText(sf), getFullStart: () => cb.getFullStart(), __namedStep: true };
    const decl = { kind: K.VariableDeclaration, name, pos: name.pos, end: name.end, parent: null };
    name.parent = decl;
    const list = { kind: K.VariableDeclarationList, declarations: [decl], flags: ts.NodeFlags.Const, pos: name.pos, end: name.end, parent: null };
    decl.parent = list;
    const fake = { kind: K.ForOfStatement, expression: call.expression.expression, initializer: list, statement: body, parent: st.parent, pos: st.pos, end: st.end, getStart: () => st.getStart(sf), getEnd: () => st.getEnd(), getText: () => st.getText(sf), getFullStart: () => st.getFullStart(), __forEach: true, __collect: collect, __named: fe };
    list.parent = fake;
    return fake;
  }
  // one step of a named callback loop: the call with the arguments JavaScript passes, cut to what the callee reads
  function namedStepCall(c) {
    const shape = c.named, { named, cb, method } = shape;
    const ix = c.index, sq = ix.replace(/^idx/, 'seq'); // the loop's sequence and index share its id
    const numT = checker.getNumberType();
    const passed = [...(method === 'reduce' ? [[dn(c.name), c.resultType]] : []), [c.element, c.elementType], [real ? `(${ix} as real)` : ix, numT], [sq, typeOf(shape.call.expression.expression)]].slice(0, named.count);
    const ret = namedResult(shape);
    if (isPromiseT(ret)) fail(cb, `${cb.text} returns a promise; an async callback needs an inline arrow under Promise.all`);
    const rd = dtype(ret, cb);
    if (named.kind === 'unit') {
      const u = named.u;
      if (failedUnits.has(u.name)) fail(cb, `callee ${u.name} was not translated`);
      if (mutatedOf(u).length) fail(cb, `${cb.text} changes its argument; a callback's argument is the array's element`);
      if (u.generics?.length) fail(cb, `${cb.text} is generic; pass it through an inline arrow`);
      const args = passed.map(([code, t], i) => convert(code, t, typeOf(u.params[i].name), cb));
      const value = hoist(`${fname(u.name)}(${[WORLD, ...fuelArg(u), ...args].join(', ')})`, rd);
      if (!faultMode && completionMode && exceptionUnits.has(u.name)) pending.push(FAULT_CHECK);
      return { code: value, type: ret };
    }
    addPrelude('World', 'type World');
    const argDs = passed.map(([, t]) => dtype(t, cb));
    if (named.kind === 'local') {
      const FD = dtype(typeOf(cb), cb);
      return { code: hoist(`${external('call_args_invoke', ['World', FD, ...argDs], `(World, ${rd})`)}(${[WORLD, ident(cb), ...passed.map(([code]) => code)].join(', ')})`, rd), type: ret };
    }
    const reach = reachOf.reachesFile(cb) ? `_${hash(reachOf.keyText(cb))}` : ''; // a binding of this file (a constant holding a function value) is named by the code it reaches, never by its name alone (design/reach-keys.md)
    return { code: hoist(`${external(`call_args_${outsideName(cb)}${reach}`, ['World', ...argDs], `(World, ${rd})`)}(${[WORLD, ...passed.map(([code]) => code)].join(', ')})`, rd), type: ret };
  }
  // a pure named global as a callback: the reading its direct call has, of the element (and the index for parseInt)
  function namedGlobalLambda(cb, arity, paramTypes) {
    const et = paramTypes[0] ?? checker.getAnyType(), D = dtype(et, cb), numT = checker.getNumberType();
    const names = [`a0_: ${D}`]; for (let i = 1; i < arity; i++) names.push(`a${i}_: ${dtype(paramTypes[i] ?? numT, cb)}`);
    const prim = et.flags & (TF.StringLike | TF.NumberLike | TF.BooleanLike);
    let body;
    switch (cb.text) {
      case 'Boolean': body = `${external('call_args_Boolean', [D], 'bool')}(a0_)`; break;
      case 'String': body = !prim ? `${external('call_args_String', [D], 'string')}(a0_)` : et.flags & TF.StringLike ? 'a0_' : et.flags & TF.BooleanLike ? '(if a0_ then "true" else "false")' : `${external('to_string', [D], 'string')}(a0_)`; break;
      case 'Number': body = et.flags & TF.NumberLike ? 'a0_' : et.flags & TF.BooleanLike ? `(if a0_ then ${real ? '1.0' : '1'} else ${real ? '0.0' : '0'})` : `${external('call_args_Number', [D], NUM)}(a0_)`; break;
      case 'parseFloat': body = `${external('call_args_parseFloat', ['string'], NUM)}(${convertToD('a0_', et, 'string', cb)})`; break;
      case 'parseInt': if (arity < 2) fail(cb, 'parseInt reads the index JavaScript passes as its radix'); body = `${external('call_args_parseInt', ['string', NUM], NUM)}(${convertToD('a0_', et, 'string', cb)}, a1_)`; break;
      default: fail(cb, `${cb.text} has no reading as a callback`);
    }
    return `((${names.join(', ')}) => ${body})`;
  }
  // a named callback that reads the index JavaScript passes
  const namedTakesIndex = (cb) => { if (!ts.isIdentifier(cb)) return false; const o = originOf(checker, cb, sf, currentUnit?.node ?? null); if (o.kind === 'global') return cb.text === 'parseInt'; if (o.kind === 'unit') return (fns.get(cb.text)?.params.length ?? 0) >= 2; return !!(o.kind === 'local' && o.decl && ts.isVariableDeclaration(o.decl) && o.decl.initializer && ts.isArrowFunction(o.decl.initializer) && o.decl.initializer.parameters.length >= 2); };
  // Promise.all collects results by index; the lint excludes observable work after suspension
  const promiseAllMapShape = (e0) => {
    let e = e0; while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (!ts.isAwaitExpression(e) || asyncOpaqueAt(e)) return null; e = e.expression; while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (asyncOpaqueAt(e)) return null; // an opaque step is no loop (opaque-async.mjs)
    if (!ts.isCallExpression(e) || !ts.isPropertyAccessExpression(e.expression) || e.expression.name.text !== 'all' || !ts.isIdentifier(e.expression.expression) || e.expression.expression.text !== 'Promise' || e.arguments.length !== 1) return null;
    const shape = arrayCallbackShape(e.arguments[0]);
    if (!shape || !['map', 'flatMap'].includes(shape.method)) return null;
    // flatMap does not flatten a promise; its resolved array remains one collected element
    const rt = checker.getSignatureFromDeclaration(shape.cb).getReturnType();
    if (shape.method === 'flatMap' && !isPromiseT(rt)) return null;
    return { ...shape, method: 'map', all: e };
  };
  const cellCallback = (cb) => !!cb && assignedOutside(cb).some((m) => !m.synthetic); // stage 5 rank 19: a callback writing a local, an array or a record declared outside it is a loop body threading that cell
  const isLoopCallback = (x) => !!(x && x.parent && ts.isCallExpression(x.parent) && x.parent.arguments[0] === x && (arrayCallbackShape(x.parent) || forEachShape({ kind: K.ExpressionStatement, expression: x.parent })));
  // a callback that may throw into its loop: a throw or a call of a throwing same-file unit in its body (a nested
  // synchronous array callback's included), or a throwing unit named as the callback. The method runs the callback per
  // element in order and a throw ends the method there (ECMA-262 23.1.3.15 Array.prototype.forEach step 6.c.ii: the
  // abrupt completion of Call returns at once), so the loop over it exits at the first fault with what it has done.
  function loopFaults(fe) {
    if (fe.named) return fe.named.kind === 'unit' && exceptionUnits.has(fe.named.u.name);
    if (!fe.cb || fe.cb.modifiers?.some((m) => m.kind === K.AsyncKeyword)) return false; // an async callback's throw rejects its own promise
    let f = false;
    const w = (x) => { if (f) return; if (ts.isFunctionLike(x) && !syncLoopCallback(x, checker)) return; if (ts.isThrowStatement(x) || ((ts.isCallExpression(x) || ts.isNewExpression(x)) && exceptionUnits.has(unitNameOfCall(x))) || (syncLoopCall(x, checker) && x.arguments.some((a) => ts.isIdentifier(a) && originOf(checker, a, sf, currentUnit?.node ?? null).kind === 'unit' && exceptionUnits.has(a.text)))) { f = true; return; } ts.forEachChild(x, w); };
    w(fe.cb.body); return f;
  }
  // the route a throwing callback's loop exits by, set by faultTr (a forEach statement: the enclosing fault path after
  // the loop) or callbackValue (a hoisted loop value: a fault checkpoint after it), taken by the next loop built here
  let loopFault = null;
  // the type an opaque block's return has while a throwing callback's or handler's body is read: the callback's value
  let opaqueRet = null;
  function fakeForOf(st, fe, collect = null) {
    const faults = loopFault; loopFault = null;
    if (fe.named) return Object.assign(namedForOf(st, fe, collect), { __faults: faults });
    const { call, cb } = fe; const name = cb.parameters[fe.method === 'reduce' ? 1 : 0].name;
    const body = ts.isBlock(cb.body) ? cb.body : { kind: collect ? K.ReturnStatement : K.ExpressionStatement, expression: cb.body, parent: cb, pos: cb.body.pos, end: cb.body.end, getStart: () => cb.body.getStart(sf), getEnd: () => cb.body.getEnd(), getText: () => cb.body.getText(sf), getFullStart: () => cb.body.getFullStart() };
    const decl = { kind: K.VariableDeclaration, name, pos: name.pos, end: name.end, parent: null };
    const list = { kind: K.VariableDeclarationList, declarations: [decl], flags: ts.NodeFlags.Const, pos: name.pos, end: name.end, parent: null };
    decl.parent = list;
    const fake = { kind: K.ForOfStatement, expression: call.expression.expression, initializer: list, statement: body, parent: st.parent, pos: st.pos, end: st.end, getStart: () => st.getStart(sf), getEnd: () => st.getEnd(), getText: () => st.getText(sf), getFullStart: () => st.getFullStart(), __forEach: true, __collect: collect, __callback: fe };
    list.parent = fake;
    fake.__faults = faults;
    return fake;
  }
  // the innermost exact try whose BODY holds the statement, within the same function
  const tryOf = (st) => { let n = st; let child = null; while (n && !ts.isFunctionLike(n)) { if (ts.isTryStatement(n) && exactTry(n) && child === n.tryBlock) return n; child = n; n = n.parent; } return null; };
  const faultPreds = () => {
    addPrelude('World', 'type World');
    const defs = [
      ['faulted', ['World'], 'bool', 'a0.fault.Some?'],
      ['fault_value', ['World'], anyType(), 'if a0.fault.Some? then a0.fault.value else ext_no_fault_value()'],
      ['clear_fault', ['World'], 'World', 'World(a0.history, None)'],
      ['raise', ['World', anyType()], 'World', 'World(a0.history, Some(a1))'],
    ];
    external('no_fault_value', [], anyType());
    const ids = defs.map(([name, ps, ret, body]) => { const id = external(name, ps, ret); if (!prelude.get(id).includes('{')) prelude.set(id, `${prelude.get(id)} { ${body} }`); return id; });
    return { faulted: ids[0], value: ids[1], clear: ids[2], raise: ids[3] };
  };
  // a lib or runtime global read as a value (not a callee, not the receiver of a called method, not a type): a world read
  const libValueRead = (x) => { if (!ts.isIdentifier(x) || !x.parent || ts.isTypeNode(x.parent) || ts.isQualifiedName(x.parent)) return false; const p = x.parent; if ((ts.isCallExpression(p) || ts.isNewExpression(p)) && p.expression === x) return false; if (ts.isPropertyAccessExpression(p) && p.expression === x && p.parent && ts.isCallExpression(p.parent) && p.parent.expression === p) return false; if (ts.isBinaryExpression(p) && p.right === x && p.operatorToken.kind === K.InstanceOfKeyword) return false; return libGlobalRoot(checker, x, sf, currentUnit?.node ?? null); };
  const libWorldRead = (n) => { if (!n || !(ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n))) return false; let root = n; while (ts.isPropertyAccessExpression(root) || ts.isElementAccessExpression(root) || ts.isParenthesizedExpression(root) || ts.isAsExpression(root) || ts.isNonNullExpression(root)) root = root.expression; return libGlobalRoot(checker, root, sf, currentUnit?.node ?? null); };
  // (a read after a call that may change what it reads, recorded in worldAfter, reads the world: a loop holding one takes it)
  const containsEffect = (node) => { let f = false; const w = (x) => { if (f) return; if (faithfulOp(x)) { for (const a of x.arguments) w(a); return; } if ((ts.isArrowFunction(x) || ts.isFunctionExpression(x) || ts.isMethodDeclaration(x) || ts.isGetAccessorDeclaration(x) || ts.isSetAccessorDeclaration(x)) && !isLoopCallback(x)) return; if (isEffectCall(x) || worldAfter?.has(x) || isOpaqueStmt(x) || isWorldField(x) || isInstanceWorldField(x) || moduleState(checker, x, sf) || staticCell(x) || (outsideRoot(checker, x, sf, currentUnit?.node) && x.text !== 'require') || worldRead(checker, x, sf, currentUnit?.node) || libValueRead(x) || (ts.isMetaProperty(x) && x.keywordToken === K.ImportKeyword) || (ts.isTryStatement(x) && exactTry(x))) { f = true; return; } ts.forEachChild(x, w); }; w(node); return f; };
  const unitEffectful = () => !!currentUnit && effectfulUnits.has(currentUnit.name);
  // ----- references, layer 1: a parameter the function mutates is an OUTPUT of the function -----
  // A parameter whose field, slot or contents the function assigns (p.f = v, p[i] = v, p.push(x), p.f.g = v) is read as a
  // local that starts as the argument; the function returns its final value beside the result, and a caller that passed
  // a name takes the new value back into that name. Two parameters are distinct objects (the stated axiom; the lint
  // refuses a mutation through a local alias). A parameter passed to a same-file function that mutates it is mutated too.
  let mutatedByUnit = new Map(); // unit name -> [param names] in parameter order
  const MUTATORS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'set', 'add', 'delete', 'clear', 'fill', 'copyWithin']);
  let parameterMutationRecord = null;
  function computeMutations() {
    parameterMutationRecord = mutationAnalysis(checker, sf, fns, { isLoopCallback, receiverCallArgs }); // a unit with an opaque block keeps the outputs its text gives (its interface is the exact reading's); what else the block changes in a handed object its callers read through the world (reachesOutside, design/w1a-opaque-mutation.md)
    for (const u of fns.values()) mutatedByUnit.set(u.name, u.params.filter(p => ts.isIdentifier(p.name) && parameterMutationRecord.units.get(u.name).valueOutputs.has(p.name.text)).map(p => p.name.text));
  }
  const mutatedOf = (u) => mutatedByUnit.get(u.name) ?? [];
  // `h.call(o, a)` and `h.apply(o, [a])` on a same-file function: the callee and the argument nodes in its parameter order
  // (the receiver first when the callee declares `this`, else dropped), as the call reading binds them
  function receiverCallArgs(n) {
    const f = n.expression;
    if (!ts.isPropertyAccessExpression(f) || !ts.isIdentifier(f.expression) || (f.name.text !== 'call' && f.name.text !== 'apply') || !fns.has(f.expression.text) || originOf(checker, f.expression, sf, null).kind !== 'unit') return null;
    const callee = fns.get(f.expression.text);
    let arr = n.arguments[1]; while (arr && ts.isParenthesizedExpression(arr)) arr = arr.expression;
    const args = f.name.text === 'call' ? [...n.arguments] : [n.arguments[0], ...(arr && ts.isArrayLiteralExpression(arr) ? arr.elements : [])];
    return { callee, args: thisParamOf(callee) ? args : args.slice(1) };
  }
  // the final value of a unit: the result, with the world first when effectful, and the mutated parameters after it
  let callbackBody = 0; // while a pure callback's block body is read
  function wrapRet(code) {
    if (callbackBody) return code; // a callback's return is its own value: the unit's world, mutated parameters and slots stay outside it, read by the closure as they are when the callback runs
    const outs = currentUnit ? mutatedOf(currentUnit).map((m) => { if (!worldEnd?.has(m)) return dn(m); const pr = currentUnit.params.find((p) => ts.isIdentifier(p.name) && p.name.text === m); return worldNow(dn(m), dtype(typeOf(pr.name), pr)); }) : []; // an output a call may reach leaves as the world holds it
    const parts = [...(unitEffectful() ? [WORLD] : []), outerParens(code), ...outs, ...(currentSlots ? [`${currentSlots.T}(${Array.from({ length: currentSlots.n }, (_, i) => `init${i}_`).join(', ')})`] : [])];
    return parts.length === 1 ? code : `(${parts.join(', ')})`;
  }
  // ----- world fields: a field of `this` that a method of the class assigns, updates, or mutates through a method-call
  // statement lives in the world. Every read is a transition (ext_<C>_get_<f>(wld, self)), every write a transition
  // (ext_<C>_set_<f>(wld, self, v)); the method becomes effectful. A field no method changes stays a pure accessor of self.
  const mutatedByClass = analyze('class-field-index', () => new Map()); // class declaration -> Set of field names
  function mutatedFields(cls) {
    if (mutatedByClass.has(cls)) return mutatedByClass.get(cls);
    const out = new Set(); mutatedByClass.set(cls, out);
    const thisField = (x) => { while (ts.isPropertyAccessExpression(x) && ts.isPropertyAccessExpression(x.expression)) x = x.expression; return ts.isPropertyAccessExpression(x) && x.expression.kind === K.ThisKeyword ? x.name.text : null; };
    const walk = (n) => {
      if (ts.isBinaryExpression(n) && n.operatorToken.kind >= K.FirstAssignment && n.operatorToken.kind <= K.LastAssignment) { const f = thisField(n.left); if (f) out.add(f); }
      if ((ts.isPostfixUnaryExpression(n) || ts.isPrefixUnaryExpression(n)) && (n.operator === K.PlusPlusToken || n.operator === K.MinusMinusToken)) { const f = thisField(n.operand); if (f) out.add(f); }
      if (ts.isExpressionStatement(n)) { let e = n.expression; while (ts.isParenthesizedExpression(e) || ts.isAwaitExpression(e) || ts.isVoidExpression(e)) e = e.expression; if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && MUTATORS.has(e.expression.name.text)) { const f = thisField(e.expression.expression); if (f) out.add(f); } } // this.items.push(x): the field's contents change; a service call on a field is a transition of the world, not of the field
      if (ts.isDeleteExpression(n)) { let t = n.expression; while (ts.isParenthesizedExpression(t)) t = t.expression; if (ts.isElementAccessExpression(t)) { const f = thisField(t.expression); if (f) out.add(f); } }
      ts.forEachChild(n, walk);
    };
    for (const m of cls.members) if (!ts.isConstructorDeclaration(m)) walk(m);
    // a decorated field lives in the world whether or not a method writes it: its decorator may install an accessor on the
    // prototype (step 20), so each read and write runs code the field's text does not show
    for (const m of cls.members) if (ts.isPropertyDeclaration(m) && ts.isIdentifier(m.name) && !m.modifiers?.some((x) => x.kind === K.StaticKeyword) && replacinglyDecorated(checker, m)) out.add(m.name.text);
    return out;
  }
  const isWorldField = (n) => !!(ts.isPropertyAccessExpression(n) && n.expression.kind === K.ThisKeyword && currentUnit?.cls && !accessorOf(n, 'get') && !accessorOf(n, 'set') && !fns.has(`${currentUnit.className}.${n.name.text}`) && (mutatedFields(currentUnit.cls).has(n.name.text) || currentUnit.isCtor)); // in a constructor every field of this is written through the world: that is what the constructor does
  // `a.f` where a is typed by a same-file class and f is a field one of its methods assigns: the field lives in the world
  const isInstanceWorldField = (n) => { if (!ts.isPropertyAccessExpression(n) || n.expression.kind === K.ThisKeyword || n.expression.kind === K.SuperKeyword) return false; let t; try { t = typeOf(n.expression); } catch { return false; } if (isOptional(t)) return false; const cls = sameFileClassOf(t); return !!(cls && !accessorOf(n, 'get') && !accessorOf(n, 'set') && !fns.has(`${cls.name.text}.${n.name.text}`) && mutatedFields(cls).has(n.name.text)); };
  const worldFieldAccessor = (n, kind, extra = []) => { const T = selfType(currentUnit); addPrelude('World', 'type World'); return external(`${T}_${kind}_${n.name.text}`, kind === 'get' ? ['World', T] : ['World', T, ...extra.map((e) => e.d)], kind === 'get' ? `(World, ${extra[0].d})` : '(World, Unit)'); };
  // one logical file is paired by the theorem; declaration fingerprints preserve initializer changes
  function moduleAccessor(n, kind, d) {
    const decl = moduleState(checker, n, sf);
    addPrelude('World', 'type World');
    const tag = hash(reachOf.keyText(decl.parent.parent)); // the declaration and the code its initializer reaches (design/reach-keys.md): `const CFG = make(1)` is another cell when `make` changes
    // LEAN_BREAK=cell-key drops the declaration from the cell's name (tests/w1e-opaque-this-globals.mjs --break: a unit
    // reading a cell whose initializer changed, its own text unchanged, must then be proved falsely)
    if (broken('cell-key')) return external(`Module_file_${kind}_${n.text}`, kind === 'get' ? ['World'] : ['World', d], `(World, ${kind === 'get' ? d : 'Unit'})`);
    return external(`Module_file_${kind}_${n.text}_${tag}`, kind === 'get' ? ['World'] : ['World', d], `(World, ${kind === 'get' ? d : 'Unit'})`);
  }
  function globalRead(n) {
    const recv = n.expression;
    const root = outsideRoot(checker, recv, sf, currentUnit?.node) || libGlobalRoot(checker, recv, sf, currentUnit?.node ?? null);
    const rd = dtype(typeOf(n), n);
    const rt = root ? anyType() : dtype(typeOf(recv), recv);
    const value = root ? `${external(`global_handle_${recv.text}`, [], rt)}()` : expr(recv);
    const key = ts.isPropertyAccessExpression(n) ? strEsc(n.name.text) : expr(n.argumentExpression, anyTarget());
    const kt = ts.isPropertyAccessExpression(n) ? 'string' : anyType();
    addPrelude('World', 'type World');
    return hoist(`${external(`global_get_${mangle(rd)}`, ['World', rt, kt], `(World, ${rd})`)}(${WORLD}, ${value}, ${key})`, rd);
  }
  // `process.exitCode = v`: a write to a field of `process` is a transition of the world, after the receiver (a world
  // read for a deeper path) and the value, in that order; the same handle and key a read of the path names
  function globalWrite(e) {
    const n = e.left, recv = n.expression;
    const root = outsideRoot(checker, recv, sf, currentUnit?.node);
    const rt = root ? anyType() : dtype(typeOf(recv), recv);
    const handle = root ? `${external(`global_handle_${recv.text}`, [], rt)}()` : expr(recv);
    const target = typeOf(n);
    if (installsFunction(checker, e.right)) { let r = recv; while (ts.isPropertyAccessExpression(r)) r = r.expression; fail(e, `property-assign: ${INSTALLS_FUNCTION_WHY(r.getText(sf))}`); } // one decision with the lint (lower.mjs), named by the root as the lint names it
    let d; try { d = isAny(target) ? anyType() : dtype(target, n); } catch (x) { if (!(x instanceof Unsupported)) throw x; d = anyType(); }
    const value = outerParens(d === 'Any' ? expr(e.right, anyTarget()) : expr(e.right, target));
    addPrelude('World', 'type World');
    hoist(`${external(`global_set_${mangle(d)}`, ['World', rt, 'string', d], '(World, Unit)')}(${WORLD}, ${handle}, ${strEsc(n.name.text)}, ${value})`, 'Unit');
  }
  function hoist(code, rd) {
    // the call text already takes the world first; bind the next world and the result, return the result name
    const t = valueOperands ? valueName() : `t${tempCount++}_`;
    pending.push(`var (${WORLD}, ${t}) := ${code};`);
    if (faultMode) pending.push(FAULT_CHECK);
    return t;
  }
  // run `f` and return its text with the effects it hoisted placed before it
  function capture(f) {
    const saved = pending; pending = [];
    let text;
    try { text = f(); } finally { const h = pending; pending = saved; text = h.length ? `${h.join('\n')}\n${text}` : text; }
    return text;
  }
  function captureParts(f) {
    const saved = pending; pending = [];
    let text, lines;
    try { text = f(); } finally { lines = pending; pending = saved; }
    return { lines, text };
  }
  // a branch with transitions inside, as one Dafny expression of type (World, T): the hoisted lines, then the pair
  // `x ?? d` with x of type any: an opaque value may be null or undefined, so the left is tested, never read alone
  function anyNullishOr(n) {
    const t = typeOf(n), td = isAny(t) ? anyType() : dtype(t, n);
    const l = `na${tempCount++}_`, left = expr(n.left, anyTarget());
    const N = external('is_null_Any', ['Any'], 'bool'), U = external('is_undefined_Any', ['Any'], 'bool');
    const test = `(${N}(${l}) || ${U}(${l}))`, chosen = convert(l, anyTarget(), t, n);
    const world = containsEffect(n.right), pr = rightParts(() => expr(n.right, t), !world && !!valueOperands);
    if (pr.names.size) { pending.push(`var ${l} := ${left};`); return shortCircuit(n, test, true, chosen, pr, world); }
    if (world) return hoist(`(var ${l} := ${left}; if ${test} then ${worldArm(pr)} else (${WORLD}, ${chosen}))`, td);
    if (valueOperands) return `(var ${l} := ${left}; if ${test} then ${valueArm(pr)} else ${chosen})`;
    pending.push(...pr.lines); // no name rebound: the lines stay where they were hoisted
    return `(var ${l} := ${left}; if ${test} then ${pr.text} else ${chosen})`;
  }
  function branchWithWorld(f, d) {
    const { lines, text } = captureParts(f);
    const body = `(${WORLD}, ${outerParens(text)})`;
    return lines.length ? `(\n${indentBlock(`${lines.join('\n')}\n${body}`)}\n)` : body;
  }
  // one operand of a conditional, its hoisted lines apart, with the names a same-file call rebinds in it (the arguments
  // it changes); a rebinding inside a nested operand rebinds the name in this operand too
  function operandParts(f) {
    const outer = rebound; rebound = new Map();
    try { return { ...captureParts(f), names: rebound }; } finally { const inner = rebound; rebound = outer; if (outer) for (const [k, v] of inner) outer.set(k, v); }
  }
  // the declaration a rebound argument name stands for (null for `this`)
  function nameDecl(callee, argNodes, m) {
    const a = stripParens(argNodes[callee.params.findIndex((p) => ts.isIdentifier(p.name) && p.name.text === m)]);
    return ts.isIdentifier(a) ? checker.getSymbolAtLocation(a)?.valueDeclaration ?? null : null;
  }
  // `c ? a : b` whose operands rebind names (design/heap-stage5.md section 3, as the heap core threads its world): the
  // condition, then the selected operand only, its lines inside its arm; each arm returns its value, the world when an
  // operand has transitions, and every name either operand rebinds, so the values the arm taken left are the ones read
  // after it. A name declared inside the conditional (a callback's local) is not carried: it is out of scope after it.
  function carried(n, cond, pa, pb, world) {
    const names = [...new Set([...pa.names, ...pb.names].filter(([, decl]) => !decl || decl.pos < n.pos || decl.pos >= n.end).map(([k]) => k))];
    const arm = (p) => { const body = `(${[...(world ? [WORLD] : []), outerParens(p.text), ...names].join(', ')})`; return p.lines.length ? `(\n${indentBlock(`${p.lines.join('\n')}\n${body}`)}\n)` : body; };
    const tv = valueOperands ? valueName() : `t${tempCount++}_`;
    pending.push(`var (${[...(world ? [WORLD] : []), tv, ...names].join(', ')}) := if ${cond} then ${arm(pa)} else ${arm(pb)};`);
    return tv;
  }
  // the right operand of `&&`, `||`, `??`, translated once as a conditional's operand is (operandParts); `own` gives it
  // its own copy of the value operands, as valueBranch does
  function rightParts(f, own) {
    const saved = valueOperands;
    if (own) valueOperands = saved ? new Map(saved) : null;
    try { return operandParts(f); } finally { valueOperands = saved; }
  }
  const worldArm = (p) => { const body = `(${WORLD}, ${outerParens(p.text)})`; return p.lines.length ? `(\n${indentBlock(`${p.lines.join('\n')}\n${body}`)}\n)` : body; }; // branchWithWorld's text
  const valueArm = (p) => wrapLet(p.lines.length ? `${p.lines.join('\n')}\n${p.text}` : p.text); // valueBranch's text
  // `l && r`, `l || r`, `l ?? r` whose right operand rebinds names: the conditional it is (ECMA-262 13.13, the right
  // operand evaluated only when the left does not decide), read by carried. `cond` holds when the right operand runs
  // (`rightOnTrue`) or when it does not; the other arm is the left's value, every rebound name unchanged.
  function shortCircuit(n, cond, rightOnTrue, left, pr, world) {
    const pl = { lines: [], text: left, names: new Map() };
    return rightOnTrue ? carried(n, cond, pr, pl, world) : carried(n, cond, pl, pr, world);
  }

  // (effectful units are computed after the subset gate, below)
  // ----- prelude registry (shared declarations) -----
  const prelude = new Map(); // name -> text
  const recordByShape = new Map(); // 'a: int, b: string' -> datatype name
  const recordAlias = new Map(); // a name folded into another datatype with the same fields
  const recordTParams = new Map(); // a record datatype generic in a unit's type parameters (its fields name them) -> those parameters, in order
  const addPrelude = (name, text) => {
    if (name === 'World') {
      usesOption = true;
      if (!prelude.has('WorldHistory')) prelude.set('WorldHistory', 'type WorldHistory');
      if (!prelude.has('Any')) prelude.set('Any', 'type Any(==)');
      text = 'datatype World = World(history: WorldHistory, fault: Option<Any>)';
    }
    if (!prelude.has(name)) prelude.set(name, text); return name;
  };
  let usesOption = false;
  let usesNullish = false;
  const NUM = real ? 'real' : 'int';
  const curUnitName = () => (currentUnit ? dn(snake(currentUnit.name)) : 'g');
  let loopCount = 0;
  const intVars = new Set();
  const fname = (tsName) => (core ? dn(snake(tsName.replace('.', '_'))) + sfx : dn(tsName.replace('.', '_')));
  const SELF = 'self';
  const classOf = (u) => (u && u.cls ? u : null);
  // a unit of an exported or module-const object literal (common.mjs literalMemberUnits): its receiver is the literal, read
  // as a class method's receiver is read: a self operand of the literal's type, `this.m()` the sibling unit <binding>.m
  // (design/exported-units.md)
  const literalOf = (u) => (u && u.literal && !u.isArrow ? u : null); // an arrow held by a property has no own `this`: the literal is not its receiver
  // a literal unit takes the self operand only when its code reads `this` (a nested function other than an arrow binds its
  // own): one that never reads it is a plain function of its parameters, as a free function is
  const readsThisMemo = new Map();
  const readsThis = (u) => { if (!readsThisMemo.has(u)) { let found = false; const w = (n) => { if (found) return; if (n.kind === K.ThisKeyword) { found = true; return; } if (ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) || ts.isClassLike(n) || ts.isGetAccessorDeclaration(n) || ts.isSetAccessorDeclaration(n)) return; ts.forEachChild(n, w); }; ts.forEachChild(u.fn, w); readsThisMemo.set(u, found); } return readsThisMemo.get(u); };
  const hasSelf = (u) => !!u && ((!!u.cls && !u.isStatic) || (!!literalOf(u) && readsThis(u))); // the unit takes the self operand
  // `this.m()` in an instance method or constructor of a class of this file: the class's own unit only when sealedMember
  // says no subclass can hold another m; otherwise the receiver may be an instance of a subclass another file declares,
  // and the call is a request of the world named by the code of every class of this file the receiver's type admits
  // (heldKey), exactly as a call on a receiver this file did not make (design/conformance-readings.md)
  const thisRequest = (u, name) => {
    const callee = ownUnit(u, name);
    if (!callee || !u?.cls || callee.isStatic || u.isStatic || callee.accessor) return false;
    if (decoratorMayReplace(checker, u.cls, name)) return true; // the property the chain finds is a decorator's result, not the class's text (step 20)
    const s = sealedMember(checker, sf, u.cls, name);
    if (s) { if (s.assumed) assumeLines.add(`// ASSUME ${fname(u.name)}: sealed receiver ${u.className}.${name} (${s.why})`); return false; }
    return true;
  };
  const ownUnit = (u, name) => (u && (u.cls || literalOf(u)) ? fns.get(`${u.cls ? u.className : u.binding}.${name}`) ?? null : null); // `this.name()` inside u: the sibling unit of its class or literal
  // the receiver's Dafny type: the class instance type, opaque (its methods make it so); a free function's declared `this`
  // parameter (TypeScript's this parameter) is its receiver, so its self type is that parameter's type, read as the
  // parameter list reads it; a unit with neither has no receiver and `this` in it is refused by name
  const selfType = (u) => {
    if (u?.cls) return dtype(checker.getTypeAtLocation(u.cls.name), u.node);
    if (literalOf(u)) return dtype(checker.getTypeAtLocation(u.literal), u.literal);
    const tp = thisParamOf(u);
    if (tp) { const why = untypedThisParam(checker, u.fn); if (why) fail(tp, `this-param: ${why}`); return dtype(typeOf(tp.name), tp); }
    return fail(u?.node ?? sf, 'this: `this` outside a class method; a free function declares its receiver as a `this` parameter');
  };
  // the receiver's Dafny value: `self` in a class method, the declared `this` parameter in a free function
  const selfValue = (u) => (!u?.cls && thisParamOf(u) ? dn('this') : SELF);
  // ----- same-file classes: an instance built here (`new C(args)`) is a fresh handle from the world; its methods are the
  // file's own units, its fields live in the world (get/set transitions), as for `this` inside the class -----
  const sameFileClassOf = (t) => (t ? classOfType(isOptional(t) ? baseOf(t) : t) : null);
  const classRef = (e) => (ts.isIdentifier(e) && classDecls.has(e.text) && originOf(checker, e, sf, currentUnit?.node ?? null).kind !== 'local' ? classDecls.get(e.text) : null); // the class itself, named (a static call, `new`)
  const classTypeD = (cls) => dtype(checker.getTypeAtLocation(cls.name), cls);
  // ----- class statics: `C.K` for a static field of a same-file class is a module cell of the field's declaration. It is a
  // world cell, as a module `let` is, when the file writes it (`C.K = v`, `this.K = v` in a static member, a mutator on
  // it), when it holds an object, or when it is not readonly and code outside the file may reach the class (exported, or
  // the class used as a value); otherwise a constant of its initializer. A static method `C.m` is the unit `C.m` -----
  const staticOf = (n) => {
    if (!n || !ts.isPropertyAccessExpression(n) || !ts.isIdentifier(n.name)) return null;
    const cls = classRef(n.expression); if (!cls || cls.members.some(ts.isClassStaticBlockDeclaration)) return null;
    const own = cls.members.filter((m) => m.name && ts.isIdentifier(m.name) && m.name.text === n.name.text && m.modifiers?.some((k) => k.kind === K.StaticKeyword));
    return own.length === 1 && ts.isPropertyDeclaration(own[0]) ? { cls, decl: own[0] } : null;
  };
  const staticCellMemo = analyze('static-cell-index', () => new Map());
  function staticCellDecl(cls, decl) {
    const name = decl.name.text, sym = checker.getSymbolAtLocation(cls.name);
    const t = checker.getTypeAtLocation(decl.name);
    if (nonNull(t).some((p) => p.flags & (TF.Object | TF.Any | TF.Unknown | TF.NonPrimitive))) return true; // an object: its contents change in place
    let written = false, escapes = false;
    const inStatic = (x) => { for (let p = x.parent; p; p = p.parent) { if (p.parent === cls) return !!p.modifiers?.some((k) => k.kind === K.StaticKeyword) && !ts.isPropertyDeclaration(p); if (ts.isFunctionDeclaration(p) || ts.isFunctionExpression(p) || ts.isClassDeclaration(p) || ts.isClassExpression(p)) return false; } return false; };
    const walk = (x) => {
      if (ts.isPropertyAccessExpression(x) && x.name.text === name && ((ts.isIdentifier(x.expression) && checker.getSymbolAtLocation(x.expression) === sym) || (x.expression.kind === K.ThisKeyword && inStatic(x)))) {
        const p = x.parent;
        if (propertyWrite(x) || (p && ts.isDeleteExpression(p)) || (p && ts.isPropertyAccessExpression(p) && p.expression === x && MUTATORS.has(p.name.text))) written = true;
      }
      if (ts.isIdentifier(x) && x !== cls.name && checker.getSymbolAtLocation(x) === sym) {
        const p = x.parent;
        const named = (p && ts.isPropertyAccessExpression(p) && p.expression === x) || (p && ts.isNewExpression(p) && p.expression === x) || (p && (ts.isTypeReferenceNode(p) || ts.isTypeQueryNode(p) || ts.isQualifiedName(p) || (ts.isExpressionWithTypeArguments(p) && p.parent && ts.isHeritageClause(p.parent))));
        if (!named) escapes = true;
      }
      ts.forEachChild(x, walk);
    };
    walk(sf);
    if (written) return true;
    const readonly = !!(ts.getCombinedModifierFlags(decl) & ts.ModifierFlags.Readonly);
    const exported = !!(ts.getCombinedModifierFlags(cls) & ts.ModifierFlags.Export);
    return !readonly && (exported || escapes);
  }
  const staticCell = (n) => { const st = staticOf(n); if (!st) return null; if (!staticCellMemo.has(st.decl)) staticCellMemo.set(st.decl, staticCellDecl(st.cls, st.decl)); return staticCellMemo.get(st.decl) ? st : null; };
  function staticAccessor(st, kind, d) {
    addPrelude('World', 'type World');
    return external(`Module_file_${kind}_${st.cls.name.text}_${st.decl.name.text}_${hash(iteratorProgram(st.decl))}`, kind === 'get' ? ['World'] : ['World', d], `(World, ${kind === 'get' ? d : 'Unit'})`);
  }
  // a read of a static field: the world cell's getter, or the constant (its literal, else a bodiless constant named by the
  // declaration and its same-file dependencies, so a changed initializer is another constant)
  function staticRead(n, st) {
    const dt = checker.getTypeAtLocation(st.decl.name);
    if (staticCell(n)) {
      if (!unitEffectful()) fail(n, 'internal: a static cell read in a pure unit');
      const d = dtype(dt, n);
      const code = hoist(`${staticAccessor(st, 'get', d)}(${WORLD})`, d);
      if (heldAtAny(dt, typeOf(n))) return convert(code, dt, typeOf(n), n);
      return isOptional(dt) && !isOptional(typeOf(n)) && !isNullish(typeOf(n)) ? `${code}.value` : code;
    }
    const init = st.decl.initializer;
    if (init && (ts.isLiteralExpression(init) || [K.TrueKeyword, K.FalseKeyword].includes(init.kind) || (ts.isPrefixUnaryExpression(init) && init.operator === K.MinusToken && ts.isNumericLiteral(init.operand)))) return expr(init, typeOf(n));
    const d = dtype(typeOf(n), n);
    return `${external(`Static_${st.cls.name.text}_${st.decl.name.text}_${hash(iteratorProgram(st.decl))}`, [], d)}()`;
  }
  const fieldAccessor = (Tn, field, kind, d) => { addPrelude('World', 'type World'); return external(`${Tn}_${kind}_${field}`, kind === 'get' ? ['World', Tn] : ['World', Tn, d], kind === 'get' ? `(World, ${d})` : '(World, Unit)'); };

  // ----- types -----
  const isSetT = (t) => !!t.symbol && (t.symbol.name === 'Set' || t.symbol.name === 'ReadonlySet');
  const isMapT = (t) => !!t.symbol && (t.symbol.name === 'Map' || t.symbol.name === 'ReadonlyMap');
  const isPromiseT = (t) => !!t.symbol && t.symbol.name === 'Promise';
  // a Map and a Set are ordered collections (ECMA-262 24.1, 24.2): a Map is its keys in insertion order beside its
  // entries, a Set its items in insertion order. `set` appends a new key and keeps the place of an old one, `delete`
  // removes it from both, `new Map(es)` and `new Set(xs)` fold `set` and `add` over the sequence. Two collections that
  // received the same entries in another order are two values, as JavaScript observes them.
  const orderedCarrier = (kind) => {
    addPrelude('SeqRemove', 'function SeqRemove<T(==)>(s: seq<T>, x: T): seq<T> decreases |s| { if |s| == 0 then [] else (if s[0] == x then [] else [s[0]]) + SeqRemove(s[1..], x) }');
    if (kind === 'map') addPrelude('OMap', [
      'datatype OMap<K(==), V> = OMap(keys: seq<K>, m: map<K, V>)',
      'function OMapPut<K(==), V>(o: OMap<K, V>, k: K, v: V): OMap<K, V> { if k in o.m then OMap(o.keys, o.m[k := v]) else OMap(o.keys + [k], o.m[k := v]) }',
      'function OMapDel<K(==), V>(o: OMap<K, V>, k: K): OMap<K, V> { if k in o.m then OMap(SeqRemove(o.keys, k), o.m - {k}) else o }',
      'function {:fuel 3} OMapVals<K(==), V>(ks: seq<K>, m: map<K, V>): seq<V> decreases |ks| { if |ks| == 0 then [] else (if ks[0] in m then [m[ks[0]]] else []) + OMapVals(ks[1..], m) }',
      'function {:fuel 3} OMapEnts<K(==), V>(ks: seq<K>, m: map<K, V>): seq<(K, V)> decreases |ks| { if |ks| == 0 then [] else (if ks[0] in m then [(ks[0], m[ks[0]])] else []) + OMapEnts(ks[1..], m) }',
      'function OMapValues<K(==), V>(o: OMap<K, V>): seq<V> { OMapVals(o.keys, o.m) }',
      'function OMapEntries<K(==), V>(o: OMap<K, V>): seq<(K, V)> { OMapEnts(o.keys, o.m) }',
      'function {:fuel 3} OMapFrom<K(==), V>(o: OMap<K, V>, es: seq<(K, V)>): OMap<K, V> decreases |es| { if |es| == 0 then o else OMapFrom(OMapPut(o, es[0].0, es[0].1), es[1..]) }',
    ].join('\n'));
    else addPrelude('OSet', [
      'datatype OSet<T(==)> = OSet(items: seq<T>)',
      'function OSetAdd<T(==)>(s: OSet<T>, x: T): OSet<T> { if x in s.items then s else OSet(s.items + [x]) }',
      'function OSetDel<T(==)>(s: OSet<T>, x: T): OSet<T> { OSet(SeqRemove(s.items, x)) }',
      'function {:fuel 3} OSetFrom<T(==)>(s: OSet<T>, xs: seq<T>): OSet<T> decreases |xs| { if |xs| == 0 then s else OSetFrom(OSetAdd(s, xs[0]), xs[1..]) }',
      'function {:fuel 3} OSetPairs<T>(xs: seq<T>): seq<(T, T)> decreases |xs| { if |xs| == 0 then [] else [(xs[0], xs[0])] + OSetPairs(xs[1..]) }',
    ].join('\n'));
  };
  // a Map key or a Set item the value reading compares as JavaScript does: a primitive, a literal union or an enum of
  // them, absent, a type parameter (the proof is generic in it) or a branded primitive (common.mjs primitiveBrand: its
  // value is the primitive; its carrier is opaque, compared by equality as a type parameter is); an object is compared
  // by reference (SameValueZero)
  const keyByValue = (t) => (t.flags & TF.Union ? t.types : [t]).every((x) => !!(x.flags & (TF.NumberLike | TF.BigIntLike | TF.StringLike | TF.BooleanLike | TF.EnumLike | TF.Undefined | TF.Null | TF.TypeParameter)) || !!primitiveBrand(x));
  const omapT = (Kd, Vd) => { orderedCarrier('map'); return `OMap<${Kd}, ${Vd}>`; };
  // a dictionary (a plain object with a string index signature and no declared key) is the same ordered carrier, its
  // keys held in property order (ECMA-262 10.1.11 OrdinaryOwnPropertyKeys: every array index first, ascending, then
  // the other string keys in creation order). A new key takes its place in that order when it is created, an existing
  // one keeps its place (10.1.9 OrdinarySet), a deleted one leaves it. Object.keys, Object.values, Object.entries, for-in
  // and a spread read the keys as they are held, so two dictionaries written in another order are two values exactly
  // when JavaScript can tell them apart
  const dictOrder = () => {
    orderedCarrier('map');
    addPrelude('DictPut', [
      'function {:fuel 11} DictDigits(s: string): bool decreases |s| { |s| == 0 || (\'0\' <= s[0] <= \'9\' && DictDigits(s[1..])) }',
      'function {:fuel 11} DictValue(s: string, acc: int): int decreases |s| { if |s| == 0 then acc else DictValue(s[1..], acc * 10 + (s[0] as int - \'0\' as int)) }',
      'predicate DictIndex(s: string) { 0 < |s| <= 10 && DictDigits(s) && (s[0] != \'0\' || |s| == 1) && DictValue(s, 0) <= 4294967294 }',
      'predicate DictBefore(k: string, x: string) { DictIndex(k) && (!DictIndex(x) || DictValue(k, 0) < DictValue(x, 0)) }',
      'function {:fuel 5} DictIns(k: string, xs: seq<string>): seq<string> decreases |xs| { if |xs| == 0 then [k] else if DictBefore(k, xs[0]) then [k] + xs else [xs[0]] + DictIns(k, xs[1..]) }',
      'function DictPut<V>(o: OMap<string, V>, k: string, v: V): OMap<string, V> { if k in o.m then OMap(o.keys, o.m[k := v]) else OMap(DictIns(k, o.keys), o.m[k := v]) }',
      'function {:fuel 3} DictFrom<V>(o: OMap<string, V>, es: seq<(string, V)>): OMap<string, V> decreases |es| { if |es| == 0 then o else DictFrom(DictPut(o, es[0].0, es[0].1), es[1..]) }',
      'function DictMerge<V>(o: OMap<string, V>, src: OMap<string, V>): OMap<string, V> { DictFrom(o, OMapEntries(src)) }',
    ].join('\n'));
  };
  const dictT = (Vd) => { dictOrder(); return omapT('string', Vd); };
  const isDictD = (d) => /^OMap<string, /.test(d); // a dictionary's Dafny type (a Map keyed by strings shares it; the TypeScript type says which one is read)
  // a dictionary operand: its carrier code when its Dafny type is the ordered carrier, else null (a name bound to a
  // listed hook keeps the table's map, and its order stays an uninterpreted read of that map)
  const dictCarrier = (node) => { const t = baseOf(typeOf(node)); if (isAny(t) || !isDictionary(checker, t)) return null; let D; try { D = dtype(typeOf(node), node); } catch { return null; } return isDictD(D) ? D : null; };
  const dictOperand = (node) => { const D = dictCarrier(node); return D ? { code: expr(node), D } : null; };
  // Object.keys, Object.values, Object.entries of a dictionary (20.1.2.18, 20.1.2.23, 20.1.2.6, through
  // EnumerableOwnProperties): the own keys as the carrier holds them, in property order, with each key's value
  const dictEnumeration = (n, name) => {
    if (n.arguments.length !== 1 || ts.isSpreadElement(n.arguments[0])) return null;
    const o = dictOperand(n.arguments[0]); if (!o) return null;
    dictOrder();
    return name === 'keys' ? member(o.code, 'keys') : `${name === 'values' ? 'OMapValues' : 'OMapEntries'}(${outerParens(o.code)})`;
  };
  const osetT = (A) => { orderedCarrier('set'); return `OSet<${A}>`; };
  const member = (code, field) => `${/^[\w.']+$/.test(code) ? code : `(${code})`}.${field}`; // a destructor read on a carrier value
  const emptyMap = (Kd, Vd) => `(var m0: ${omapT(Kd, Vd)} := OMap([], map[]); m0)`;
  const emptySet = (A) => `(var s0: ${osetT(A)} := OSet([]); s0)`;
  // a Map or Set iterator read where it is made (`m.keys()`, `m.values()`, `m.entries()`, the same on a Set): the
  // carrier's sequence in insertion order; the lint admits it only where it is consumed at once (a spread, a for-of,
  // Array.from, a Map or Set constructor), since an iterator held in a name is used up by its first read
  const collectionIterator = (e) => {
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (!ts.isCallExpression(e) || e.arguments.length || !ts.isPropertyAccessExpression(e.expression) || !['keys', 'values', 'entries'].includes(e.expression.name.text)) return null;
    const t = baseOf(typeOf(e.expression.expression));
    if (isMapT(t)) { const [kt, vt] = checker.getTypeArguments(t); dtype(t, e); return { kind: 'map', method: e.expression.name.text, elem: (n) => e.expression.name.text === 'keys' ? dtype(kt, n) : e.expression.name.text === 'values' ? dtype(vt, n) : `(${dtype(kt, n)}, ${dtype(vt, n)})` }; }
    if (isSetT(t)) { const at = checker.getTypeArguments(t)[0]; dtype(t, e); return { kind: 'set', method: e.expression.name.text, elem: (n) => e.expression.name.text === 'entries' ? `(${dtype(at, n)}, ${dtype(at, n)})` : dtype(at, n) }; }
    return null;
  };
  // a promise whose value reads with no identity (void, undefined, null, never, or a Unit reading): two such promises
  // would read as one value, so a held one is a handle, an opaque value of its own named by the term that produced it
  const identityFreeT = (t) => !!t && (t.flags & TF.Union ? t.types.every(identityFreeT) : !!(t.flags & (TF.Void | TF.Undefined | TF.Null | TF.Never)));
  const isHandleT = (t) => !!t && isPromiseT(t) && (identityFreeT(checker.getTypeArguments(t)[0]) || dtype(checker.getTypeArguments(t)[0], currentUnit?.node ?? sf) === 'Unit');
  const nonNull = (t) => (t.flags & TF.Union ? t.types.filter((x) => !(x.flags & (TF.Undefined | TF.Null))) : [t]);
  const nonUndefined = (t) => { const parts = nonNull(t); return parts.length === 1 ? parts[0] : t; }; // the type with undefined and null removed, when that leaves one
  const isOptional = (t) => !!(t.flags & TF.Union) && t.types.some((x) => x.flags & (TF.Undefined | TF.Null));
  const isNullish = (t) => !!(t.flags & (TF.Undefined | TF.Null));
  const hasAbsence = (t, flag) => (t.flags & TF.Union ? t.types : [t]).some((x) => x.flags & flag);
  const bothAbsent = (t) => hasAbsence(t, TF.Null) && hasAbsence(t, TF.Undefined);
  const optionalD = (d) => d.startsWith('Option<') || d.startsWith('Nullish<');
  const nullishType = (inner) => { usesNullish = true; usesOption = true; return `Nullish<${inner}>`; };
  const absentType = () => { addPrelude('Absent', 'datatype Absent = Null | Undef'); return 'Absent'; };
  const absentValue = (t) => { absentType(); return t.flags & TF.Null ? 'Absent.Null' : 'Absent.Undef'; };
  const missingD = (d, kind = 'Undef') => d.startsWith('Nullish<') ? `Nullish.${kind}` : 'None';
  // the absent value of a Dafny type D: `any` holds undefined and null itself, so absence in Any is Any_undefined() or
  // Any_null(), never None; every other type with absence is an Option or a Nullish (branch-types)
  const absentInD = (d, kind = 'Undef') => d === 'Any' ? `${external(kind === 'Null' ? 'Any_null' : 'Any_undefined', [], anyType())}()` : missingD(d, kind);
  // an Option<Any> slot (an optional field or parameter declared `any`) read as the value TypeScript types `any`:
  // Some(v) is v, None is undefined, so both branches are Any
  const lowerOptionAny = (code) => { const v = `oa${tempCount++}_`; return `(var ${v} := ${code}; if ${v}.Some? then ${v}.value else ${absentInD('Any')})`; };
  // an Any value put in an Option<T> or Nullish<T> slot: the value may be undefined (or null), which is absence, so the
  // lift tests for each absence the slot's type admits before it claims a present value (Some of the value read as T)
  function liftAny(code, td, undef = true, nul = false) {
    usesOption = true;
    const v = `la${tempCount++}_`, some = someD(convertD(v, 'Any', innerOf(td)), td);
    const U = external('is_undefined_Any', ['Any'], 'bool'), N = external('is_null_Any', ['Any'], 'bool');
    if (td.startsWith('Nullish<')) return `(var ${v} := ${code}; if ${U}(${v}) then Nullish.Undef else if ${N}(${v}) then Nullish.Null else ${some})`;
    const tests = [undef && `${U}(${v})`, nul && `${N}(${v})`].filter(Boolean);
    return tests.length ? `(var ${v} := ${code}; if ${tests.join(' || ')} then None else ${some})` : some;
  }
  // a value stored as Any read where a guard narrowed its type: one uninterpreted cast to the narrowed type, an absence
  // the narrowed type admits tested first, so every narrowed read of one stored value is a function of that value
  function narrowAny(code, here, n) {
    if (isAny(here)) return code;
    const hereD = dtype(here, n);
    if (optionalD(hereD)) return liftAny(code, hereD, hasAbsence(here, TF.Undefined), hasAbsence(here, TF.Null));
    return hereD === 'Any' ? code : convertD(code, 'Any', hereD);
  }
  const someD = (code, d) => `${d.startsWith('Nullish<') ? 'Nullish.' : ''}Some(${code})`;
  const inputType = (p) => checker.getUnionType([typeOf(p.name), checker.getUndefinedType()]);
  // a read typeOf holds at Any (an assertion, a strict-mode error's value) of storage declared another type: the stored
  // value as it is, boxed; never its payload, which only a guard that narrowed it may take (common.mjs assertionHeld)
  const heldAtAny = (declared, here) => !!declared && !!here && isAny(here) && !isAny(declared);
  // the type of storage before a flow guard narrows a read
  function storedType(n) {
    while (ts.isParenthesizedExpression(n)) n = n.expression;
    if (ts.isIdentifier(n)) { const o = originOf(checker, n, sf, currentUnit?.node ?? null); if (o.kind === 'local' && o.sym) return symType(o.sym, n); }
    if (ts.isPropertyAccessExpression(n)) { const p = checker.getPropertyOfType(baseOf(typeOf(n.expression)), n.name.text); if (p) return checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? n); }
    return typeOf(n);
  }
  function narrowed(code, declared, here, n) {
    if (heldAtAny(declared, here)) return convert(code, declared, here, n);
    if (isNullish(here)) return absentValue(here);
    if (isOptional(declared) && !isOptional(here)) return `${code}.value`;
    if (bothAbsent(declared) && !bothAbsent(here)) return convert(code, declared, here, n);
    return code;
  }

  const baseOf = (t) => { const p = nonNull(t); if (p.length === 1) return p[0]; if (p.every((x) => x.flags & TF.BooleanLiteral)) return checker.getBooleanType ? checker.getBooleanType() : p[0]; return t; };
  const isCallable = (t) => checker.getSignaturesOfType(t, ts.SignatureKind.Call).length > 0;
  const recursOpaque = new Set(); // the types read opaque because they recur on their own descent (dtype, design/types-depth.md)
  const isAny = (t) => !!(t.flags & (TF.Any | TF.Unknown)) || recursOpaque.has(t); // a type read opaque is read as any is: each read an uninterpreted function of the value
  const isRecordish = (t) => !!(t.flags & (TF.Object | TF.Intersection)) && !isArrayLike(checker, t) && !isSetT(t) && !isMapT(t) && !isPromiseT(t);
  const fixedTuple = (t) => checker.isTupleType(t) && !t.target?.hasRestElement && t.target?.minLength === t.target?.fixedLength && checker.getTypeArguments(t).length > 0; // a tuple with a fixed number of required elements
  const stringIndex = (t) => (t.flags & TF.Object ? checker.getIndexInfoOfType(t, ts.IndexKind.String) : null);
  const anyType = () => { addPrelude('Any', 'type Any(==)'); return 'Any'; };
  // JSX: an element is a value. JsxElem(tag, props, children): the tag name, the attributes as a string-keyed map of
  // boxed values (including deferred handler values), the children in order. A string child is
  // JsxText; false, null and undefined render nothing; an array child is JsxList.
  const jsxType = () => { anyType(); addPrelude('JsxNode', 'datatype JsxNode = JsxElem(tag: string, props: map<string, Any>, children: seq<JsxNode>) | JsxText(s: string) | JsxNothing | JsxList(items: seq<JsxNode>)'); return 'JsxNode'; };
  const isElementSym = (sym) => { if (!sym) return false; const nm = sym.name; if (!['ReactElement', 'Element', 'ReactPortal', 'JSXElementConstructor'].includes(nm)) return false; if (sym.parent && sym.parent.name === 'JSX') return true; const f = sym.declarations?.[0]?.getSourceFile().fileName ?? ''; return /react|jsx/i.test(f); };
  const isNodeT = (t) => ((t.flags & TF.Union) ? t.types : [t]).some((p) => isElementSym(p.symbol) || (p.aliasSymbol && ['ReactNode', 'ReactElement', 'JSX.Element'].includes(p.aliasSymbol.name)));

  // the descent path (design/types-depth.md): one frame per type dtype is inside, outermost first. A type is read as it
  // is at any depth; the one descent that would not end is a type met again on its own path. A record reserves its
  // datatype's name before its fields (`reserves`), so meeting it again reads that name; any other type met again with
  // no reserving record between its two meetings recurs, and so does every type on that loop: each is opaque (Any), in
  // every place it is read. An instance of a generic met inside one of its own instances, an argument of the inner
  // grown from an argument of the outer (`Nest<T>` holding `Nest<T[]>`), names a new type at every level: the outer is
  // opaque. `recursOpaque` keeps the decision, so one TypeScript type is one Dafny type in the whole file.
  class Recurs extends Error { constructor(frame, loop) { super('a type recurs on its own descent'); this.frame = frame; this.loop = loop; } }
  const descent = [];
  const genericOf = (t) => (t.aliasSymbol && t.aliasTypeArguments?.length ? t.aliasSymbol : (t.flags & TF.Object) && (t.objectFlags & ts.ObjectFlags.Reference) && t.target && t.target !== t ? t.target : null);
  const genericArgs = (t) => (t.aliasSymbol && t.aliasTypeArguments?.length ? t.aliasTypeArguments : checker.getTypeArguments(t) ?? []);
  // b is a proper part of a: an argument of a's generic, a member of its union or intersection, at any depth
  const holds = (a, b, seen = new Set()) => {
    if (seen.has(a)) return false; seen.add(a);
    const parts = [...(genericOf(a) ? genericArgs(a) : []), ...(a.flags & (TF.Union | TF.Intersection) ? a.types : [])];
    return parts.some((p) => p === b || holds(p, b, seen));
  };
  const grownFrom = (t) => { const g = genericOf(t); if (!g) return null; const mine = genericArgs(t); return descent.find((fr) => fr.t !== t && genericOf(fr.t) === g && mine.some((a) => genericArgs(fr.t).some((b) => a !== b && holds(a, b)))) ?? null; };
  function dtype(t, n) {
    { const id = n && ts.isIdentifier(n) ? n : n && ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) ? n.name : null; const hb = id && hookBinding(id); if (hb && !hb.field) return hookDatatype(hb.row, NUM).name; } // a name bound to a hook result: the table's datatype, whatever the checker says
    if (recursOpaque.has(t)) return anyType();
    const at = descent.findLastIndex((fr) => fr.t === t);
    if (at >= 0 && !descent.slice(at).some((fr) => fr.reserves)) throw new Recurs(descent[at], true);
    const grown = grownFrom(t); if (grown) throw new Recurs(grown, false);
    const frame = { t, reserves: false };
    descent.push(frame);
    try { return dtypeOf(t, n); } catch (e) {
      if (!(e instanceof Recurs)) throw e;
      if (e.frame === frame || (e.loop && !frame.reserves)) recursOpaque.add(t); // the type that recurs, and each type on its loop
      if (e.frame === frame) return anyType();
      throw e;
    } finally { descent.pop(); }
  }
  function dtypeOf(t, n) {
    const f = t.flags;
    if (f & (TF.Any | TF.Unknown)) return anyType();
    if (isNodeT(t)) return jsxType();
    if (f & (TF.NumberLike)) return NUM;
    if (f & TF.BigIntLike) { addPrelude('BigInt', 'type BigInt = int'); return 'BigInt'; } // an integer, named apart from a number read as int: a conversion is named by its Dafny type, so 0n and 0 put into an opaque value or a sum stay two values
    if (f & TF.BooleanLike) return 'bool';
    if (f & TF.StringLike) return 'string';
    if (f & TF.EnumLike) return (t.flags & TF.NumberLike) ? 'int' : 'string';
    if (f & (TF.Undefined | TF.Null)) return absentType();
    if (f & TF.Void) return 'Unit';
    // the polymorphic `this` of a class or interface (form 4, design/types-inventory.md): read as its constraint, the
    // instance type. A subclass instance carries more than that type names; a record's open rest holds it, and a class
    // with methods is opaque already, so nothing a proof could use is dropped. A `this` with no constraint is opaque.
    if ((f & TF.TypeParameter) && t.isThisType) { const c = checker.getBaseConstraintOfType(t); return c && c !== t && !(c.flags & TF.TypeParameter) ? dtype(c, n) : anyType(); }
    if (f & TF.TypeParameter) { // the unit's own type parameters and those of the declarations around it that it reads (unitTypeParameters): one Dafny type parameter each; two of one name (an inner T hiding an outer T) would read two types as one
      const nm = t.symbol?.name ?? checker.typeToString(t), tps = currentUnit ? unitTypeParameters(checker, currentUnit) : [];
      // a call signature's own type parameter met in a value's type (a generic function held as a value, `<O>(x: O) =>
      // R`, from this file or a library) neither is the unit's nor encloses it: each call fixes it where the call is
      // written, and the checker reads that call instantiated; the value itself has no Dafny type (no polymorphic
      // arrows), so the parameter is read opaque, its values uninterpreted as every opaque value is
      const decl = t.symbol?.declarations?.[0];
      const around = (d) => !!currentUnit && d.getSourceFile().fileName === sf.fileName && d.pos <= currentUnit.fn.pos && currentUnit.fn.end <= d.end; // by position: a reparsed file keeps them
      if (!t.isThisType && decl && ts.isTypeParameterDeclaration(decl) && ts.isFunctionLike(decl.parent) && !around(decl.parent)) return anyType();
      if (!tps.some((g) => g.name.text === nm)) fail(n, `type parameter ${nm} is not one of this function's`);
      if (tps.filter((g) => g.name.text === nm).length > 1) fail(n, `type parameter ${nm} hides another of the same name`);
      return dn(nm);
    }
    if (f & TF.Union) {
      const parts = nonNull(t);
      if (parts.length !== t.types.length) {
        usesOption = true;
        if (!parts.length) return bothAbsent(t) ? nullishType('Unit') : 'Option<Unit>';
        const inner = parts.every((x) => x.flags & TF.BooleanLiteral) ? 'bool' : parts.length === 1 ? dtype(parts[0], n) : unionType(parts, n);
        return bothAbsent(t) ? nullishType(inner) : `Option<${inner}>`;
      }
      return unionType(parts, n);
    }
    if (f & TF.Intersection) return recordType(t, n);
    if (f & TF.Object) {
      if (isSetT(t) || isMapT(t)) {
        // A spelling is not a library type: local classes can be named Set or Map, with no type arguments at all.
        // Until those names have a distinct reading at every dispatch site, refuse instead of inventing a carrier.
        const arity = isMapT(t) ? 2 : 1;
        if (!t.symbol.declarations?.some((d) => loaded.program.isSourceFileDefaultLibrary(d.getSourceFile())) || checker.getTypeArguments(t).length !== arity)
          fail(n, `builtin-type: ${t.symbol.name} needs a standard-library declaration and ${arity} type argument(s) for its collection reading`);
      }
      if (checker.isTupleType(t)) {
        const ds = checker.getTypeArguments(t).map((a) => dtype(a, n));
        const lit = checker.getTypeArguments(t).every((a) => a.flags & (TF.StringLiteral | TF.NumberLiteral | TF.BooleanLiteral));
        const rest = !!t.target?.hasRestElement;
        const ro = !!t.target?.readonly;
        if (ds.length && (lit || rest || (ro && ds.length >= 2 && !/^(int|real|bool|string|char|BigInt)$/.test(ds[0]))) && ds.every((d) => d === ds[0])) return `seq<${ds[0]}>`; // a literal list (`as const`), a readonly table or an open tuple [T, ...T[]]: a sequence
        return `(${ds.join(', ')})`;
      }
      if (isArrayLike(checker, t)) { const et = checker.getTypeArguments(t)[0] ?? checker.getIndexTypeOfType(t, ts.IndexKind.Number); if (!et) fail(n, `array-like type ${checker.typeToString(t)} has no element type`); return `seq<${dtype(et, n)}>`; } // arrays, tuples and interfaces that extend an array (a match result)
      if ((isSetT(t) || isMapT(t)) && checker.getTypeArguments(t)[0] && !keyByValue(checker.getTypeArguments(t)[0])) fail(n, `reference-key: a ${isMapT(t) ? 'Map keyed' : 'Set'} by ${checker.typeToString(checker.getTypeArguments(t)[0])} compares by reference (SameValueZero); the value reading would equate two objects with the same fields (the heap core reads it by identity)`);
      if (isSetT(t)) return osetT(dtype(checker.getTypeArguments(t)[0], n));
      if (isMapT(t)) { const [k, vv] = checker.getTypeArguments(t); return omapT(dtype(k, n), dtype(vv, n)); }
      if (isPromiseT(t)) { const inner = dtype(checker.getTypeArguments(t)[0], n); if (!isHandleT(t)) return inner; addPrelude('PromiseHandle', 'type PromiseHandle(==)<T>'); return `PromiseHandle<${inner}>`; } // a held promise of a value with no identity is a handle
      if (isCallable(t)) {
        const sg = checker.getSignaturesOfType(t, ts.SignatureKind.Call)[0];
        const ps = sg.getParameters().map((p) => dtype(checker.getTypeOfSymbolAtLocation(p, n), n));
        let rt = sg.getReturnType(); if (isPromiseT(rt)) rt = checker.getTypeArguments(rt)[0];
        return `(${ps.join(', ')}) -> ${dtype(rt, n)}`;
      }
      const ix = stringIndex(t);
      if (ix && !checker.getPropertiesOfType(t).length) return dictT(dtype(ix.type, n)); // a dictionary: keys in creation order beside the entries
      return recordType(t, n);
    }
    // a type with no value reading of its own: an indexed access on a type parameter, a conditional or mapped form, a
    // symbol, `object`, `never`: opaque, every operation on it an uninterpreted function
    if (f & (TF.IndexedAccess | TF.Conditional | TF.Substitution | TF.TemplateLiteral | TF.StringMapping | TF.Index | TF.ESSymbol | TF.UniqueESSymbol | TF.NonPrimitive | TF.Never)) return anyType();
    return fail(n, `type ${checker.typeToString(t)} is not translatable`);
  }
  // disjoint runtime alternatives retain their member values instead of erasing to Any
  const sums = new Map();
  const opaqueSums = new Set();
  const literalValue = (t) => t.flags & TF.StringLiteral ? JSON.stringify(t.value) : t.flags & TF.NumberLiteral ? (real && Number.isInteger(t.value) ? `${t.value}.0` : String(t.value)) : t.flags & TF.BooleanLiteral ? t.intrinsicName : null;
  const arrayBrand = (t) => checker.isArrayType(t) || checker.isTupleType(t) || t.symbol?.name === 'ReadonlyArray';
  const runtimeTag = (t) => { const f = t.flags; if (f & TF.StringLike) return 'string'; if (f & TF.NumberLike) return 'number'; if (f & TF.BigIntLike) return 'bigint'; if (f & TF.BooleanLike) return 'boolean'; if (f & TF.Undefined) return 'undefined'; if (f & TF.Null) return 'object'; if (f & TF.ESSymbolLike) return 'symbol'; if (f & TF.Object) return isCallable(t) ? 'function' : 'object'; return null; };
  function disjointTags(a, b, n) {
    return checker.getPropertiesOfType(a).some((p) => {
      const q = checker.getPropertyOfType(b, p.name);
      if (!q || (p.flags | q.flags) & ts.SymbolFlags.Optional) return false;
      const x = literalValue(checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? n));
      const y = literalValue(checker.getTypeOfSymbolAtLocation(q, q.valueDeclaration ?? n));
      return x !== null && y !== null && x !== y;
    });
  }
  function sumType(parts, n) {
    if (parts.filter((t) => t.flags & TF.BooleanLike).length > 1) parts = [...parts.filter((t) => !(t.flags & TF.BooleanLike)), checker.getBooleanType()];
    const category = (t) => arrayBrand(t) ? 'array' : t.flags & (TF.StringLike | TF.NumberLike | TF.BooleanLike | TF.BigIntLike | TF.ESSymbolLike) ? runtimeTag(t) : null; // a symbol arm is one `typeof` result of its own (ECMA-262 13.5.3), its value opaque (dtype): every operation on it uninterpreted
    const records = parts.every(isRecordish) && parts.every((t) => checker.getPropertiesOfType(t).length && !checker.getPropertiesOfType(t).some((p) => isCallable(checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? n))));
    const cats = parts.map(category);
    if (!(records && parts.every((t, i) => parts.slice(i + 1).every((u) => disjointTags(t, u, n)))) && !(cats.every(Boolean) && new Set(cats).size === cats.length)) return null;
    const ordered = [...parts].sort((a, b) => checker.typeToString(a).localeCompare(checker.typeToString(b)));
    const name = `Union_${hash(ordered.map((t) => checker.typeToString(t)).join('|'))}`;
    if (opaqueSums.has(name)) return null;
    if (sums.has(name)) return name;
    // a union whose members cannot be represented keeps its prior opaque reading
    const saved = [prelude, sums, recordAlias, recordByShape].map((m) => new Map(m));
    const optionBefore = usesOption, nullishBefore = usesNullish;
    const restore = () => { [prelude, sums, recordAlias, recordByShape].forEach((m, i) => { m.clear(); for (const [k, v] of saved[i]) m.set(k, v); }); usesOption = optionBefore; usesNullish = nullishBefore; };
    try {
      const members = ordered.map((t, i) => ({ t, ctor: `${name}_${i}`, field: `item${i}`, d: dtype(t, n) }));
      if (opaqueSums.has(name)) { restore(); return null; }
      sums.set(name, members);
      addPrelude(name, `datatype ${name} = ${members.map((m) => `${m.ctor}(${m.field}: ${m.d})`).join(' | ')}`);
      return name;
    } catch (e) {
      if (e instanceof Recurs) { restore(); throw e; } // a loop through the sum: the frame of the type that recurs decides
      if (!(e instanceof Unsupported)) throw e;
      restore(); opaqueSums.add(name); return null;
    }
  }
  function sumCases(code, members, read) {
    const v = `u_${hash(code)}`;
    let out = read(members[members.length - 1], v);
    for (let i = members.length - 2; i >= 0; i--) out = `(if ${v}.${members[i].ctor}? then ${read(members[i], v)} else ${out})`;
    return `(var ${v} := ${code}; ${out})`;
  }
  function sumTruth(code, members) {
    return sumCases(code, members, (m, v) => {
      const value = `${v}.${m.field}`;
      if (m.t.flags & TF.BooleanLike) return value;
      if (m.t.flags & TF.StringLike) return `|${value}| > 0`;
      if (m.t.flags & (TF.NumberLike | TF.BigIntLike)) return `${value} != 0`;
      return 'true';
    });
  }
  // assertions change a static type without establishing a runtime tag
  const assertionWrites = new Map();
  const assertionRoot = (n) => { while (ts.isParenthesizedExpression(n) || ts.isNonNullExpression(n) || ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) n = n.expression; return ts.isIdentifier(n) ? checker.getSymbolAtLocation(n) : null; };
  const assertionWrite = (n, value) => { if (ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n)) { for (const e of n.elements) if (ts.isBindingElement(e)) assertionWrite(e.name, value); return; } const sym = assertionRoot(n); if (sym) { if (!assertionWrites.has(sym)) assertionWrites.set(sym, []); assertionWrites.get(sym).push(value); } };
  function collectAssertionWrites(n) {
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= K.FirstAssignment && n.operatorToken.kind <= K.LastAssignment) assertionWrite(n.left, n.right);
    if (ts.isVariableDeclaration(n) && n.initializer && ts.isIdentifier(n.name) && ts.isIdentifier(n.initializer)) assertionWrite(n.initializer, n.name);
    if (ts.isCallExpression(n)) {
      if (ts.isPropertyAccessExpression(n.expression) && ['push', 'unshift', 'splice', 'set', 'add', 'fill'].includes(n.expression.name.text)) for (const arg of n.arguments) assertionWrite(n.expression.expression, arg);
      if (n.expression.getText(sf) === 'Object.assign' && n.arguments.length >= 2) for (const arg of n.arguments.slice(1)) assertionWrite(n.arguments[0], arg); // the target holds what the sources held
      const callee = checker.getResolvedSignature(n)?.declaration;
      // a JSDoc function type (`@return {function(number): number}`) declares parameters that bind no name: an argument
      // handed to one is written to nothing of this file
      if (callee?.getSourceFile() === sf) for (let i = 0; i < callee.parameters.length; i++) { const p = callee.parameters[i]; if (!p.name && !broken('jsdoc-unnamed-param')) continue; for (const arg of p.dotDotDotToken ? n.arguments.slice(i) : n.arguments.slice(i, i + 1)) assertionWrite(p.name, arg); }
    }
    ts.forEachChild(n, collectAssertionWrites);
  }
  collectAssertionWrites(sf);
  function assertionDerived(n, seen = new Set()) {
    if (!n || seen.has(n)) return false;
    seen.add(n);
    if (ts.isAsExpression(n) || ts.isTypeAssertionExpression(n)) return true;
    if (ts.isIdentifier(n)) {
      let sym = checker.getSymbolAtLocation(n);
      if (sym && sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym);
      if ((assertionWrites.get(sym) ?? []).some((v) => assertionDerived(v, seen))) return true;
      for (let d of sym?.declarations ?? []) {
        if (ts.isBindingElement(d)) { while (d.parent && !ts.isVariableDeclaration(d) && !ts.isParameter(d)) d = d.parent; }
        if (d.initializer && assertionDerived(d.initializer, seen)) return true;
        if (ts.isFunctionLike(d) && d.body) {
          const returnsAssertion = (b) => ts.isReturnStatement(b) ? assertionDerived(b.expression, seen) : ts.isFunctionLike(b) ? false : !!ts.forEachChild(b, returnsAssertion);
          if (ts.isBlock(d.body) ? returnsAssertion(d.body) : assertionDerived(d.body, seen)) return true;
        }
      }
    }
    return !!ts.forEachChild(n, (c) => !ts.isTypeNode(c) && assertionDerived(c, seen));
  }
  function staticTest(node, decide, fallback) {
    const t = typeOf(node), d = dtype(t, node), members = sums.get(d);
    if (assertionDerived(node)) return fallback(expr(node), d);
    if (members) return sumCases(expr(node), members, (m, v) => decide(m.t) ?? fallback(`${v}.${m.field}`, m.d));
    if (isOptional(t) && optionalD(d)) {
      const absent = t.types.filter(isNullish).map((t) => ({ t, value: decide(t) }));
      if (absent.every((a) => a.value !== null)) {
        const v = `test_${hash(node.getText(sf))}`, inner = innerOf(d), choices = sums.get(inner);
        const decisions = nonNull(t).map(decide);
        const known = decisions.length && decisions[0] !== null && decisions.every((x) => x === decisions[0]) ? decisions[0] : null;
        const present = choices ? sumCases(`${v}.value`, choices, (m, u) => decide(m.t) ?? fallback(`${u}.${m.field}`, m.d)) : known ?? fallback(`${v}.value`, inner);
        const missing = d.startsWith('Nullish<') ? `(if ${v}.Null? then ${absent.find((a) => a.t.flags & TF.Null).value} else ${absent.find((a) => a.t.flags & TF.Undefined).value})` : absent[0].value;
        return `(var ${v} := ${expr(node)}; if ${v}.Some? then ${present} else ${missing})`;
      }
    }
    const decisions = t.flags & TF.Union ? t.types.map(decide) : [];
    const decision = decisions.length && decisions[0] !== null && decisions.every((d) => d === decisions[0]) ? decisions[0] : decide(t);
    if (decision !== null) { expr(node); return decision; }
    return fallback(expr(node), d);
  }
  // a literal operand of ===: its primitive kind and value (a negated number literal included)
  function eqLiteral(x) {
    while (ts.isParenthesizedExpression(x)) x = x.expression;
    let sign = 1;
    if (ts.isPrefixUnaryExpression(x) && x.operator === K.MinusToken && ts.isNumericLiteral(x.operand)) { sign = -1; x = x.operand; }
    if (ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x)) return { kind: 'string', value: x.text };
    if (ts.isNumericLiteral(x)) return { kind: 'number', value: sign * Number(x.text) };
    if (x.kind === K.TrueKeyword || x.kind === K.FalseKeyword) return { kind: 'boolean', value: x.kind === K.TrueKeyword };
    return null;
  }
  // a union that is sometimes a primitive and sometimes a record, array or function (the lint's mixed-types)
  const primMember = (t) => !!(t.flags & (TF.NumberLike | TF.BigIntLike | TF.StringLike | TF.BooleanLike | TF.Undefined | TF.Null | TF.EnumLike));
  const mixedUnion = (t) => { const ps = nonNull(t); return ps.some(primMember) && ps.some((x) => !primMember(x) && !isAny(x)); };
  // a mixed union against a literal: === is true only on the primitive arm of the literal's kind holding the literal's
  // value; a record, array, function, null or undefined arm is false (strict equality never coerces). A represented arm is
  // compared exactly, an opaque value through its typeof tag and its conversion, an asserted sum through one
  // uninterpreted predicate of the value and the literal
  function mixedVsLiteral(other, litNode) {
    const lit = eqLiteral(litNode), code = outerParens(expr(litNode));
    const kd = lit.kind === 'string' ? 'string' : lit.kind === 'number' ? NUM : 'bool';
    const kindOf = (t) => t.flags & TF.StringLike ? 'string' : t.flags & TF.NumberLike ? 'number' : t.flags & TF.BooleanLike ? 'boolean' : null;
    const decide = (t) => {
      const k = kindOf(t);
      if (!k) return t.flags & (TF.Object | TF.NonPrimitive | TF.Null | TF.Undefined | TF.Void | TF.BigIntLike | TF.ESSymbolLike) ? 'false' : null;
      if (k !== lit.kind) return 'false';
      if (t.flags & TF.BooleanLiteral) return (t.intrinsicName === 'true') === lit.value ? 'true' : 'false';
      if (t.flags & TF.StringLiteral) return t.value === lit.value ? 'true' : 'false';
      if (t.flags & TF.NumberLiteral && Number.isFinite(lit.value)) return t.value === lit.value ? 'true' : 'false';
      return null;
    };
    const compare = (v, d) => {
      if (d === kd) return `(${v} == ${code})`;
      if (d === 'Any') return `(${external('typeof', ['Any'], 'string')}(${v}) == ${strEsc(lit.kind)} && ${convertD(v, 'Any', kd)} == ${code})`;
      return `${external(`strict_eq_${mangle(d)}_${mangle(kd)}`, [d, kd], 'bool')}(${v}, ${code})`;
    };
    if (mixedUnion(typeOf(other))) return staticTest(other, decide, compare);
    // a read a guard narrowed to a primitive: the stored value compared, the same predicate a guard and its branch share
    const stored = dtype(storedType(other), other), raw = rawOperand(other);
    const test = (v, d) => { const members = sums.get(d); return members && !assertionDerived(other) ? sumCases(v, members, (m, u) => decide(m.t) ?? compare(`${u}.${m.field}`, m.d)) : compare(v, d); };
    if (!optionalD(stored)) return test(raw, stored);
    const v = `ml${tempCount++}_`;
    return `(var ${v} := ${raw}; ${v}.Some? && ${test(`${v}.value`, innerOf(stored))})`;
  }
  function nominalClass(t) {
    const d = t.symbol?.declarations?.find(ts.isClassDeclaration);
    if (!d) return null;
    const nominal = checker.getPropertiesOfType(t).some((p) => p.declarations?.some((v) => (v.name && ts.isPrivateIdentifier(v.name)) || v.modifiers?.some((m) => m.kind === K.PrivateKeyword || m.kind === K.ProtectedKeyword)));
    return nominal ? d : null;
  }
  // ----- provenance (design/conformance-readings.md): the same-file classes whose `new` made every value an expression
  // can hold, or null when a value may come from anywhere else (a parameter, a field, `this`, an outside call, an
  // assertion). `instanceof` walks the value's prototype chain (ECMA-262 13.10.2, 7.3.22) and a method call runs what
  // the lookup along that chain finds (10.1.8.1); the chain is fixed by the constructor that made the object. A static
  // type is a claim about shape only: TypeScript's assignability is structural, so any object of that shape passes for
  // it (lane B draws a plain record). Followed: parentheses, a conditional's two arms, a variable of this file through
  // its initializer and every plain `=` that writes it (any other write is unknown), the returns of a same-file
  // function it calls (the reached code). Anything else is unknown.
  // a name of one of this file's top-level classes, by the symbol it resolves to (a local of that name is not the class)
  function fileClass(e) { while (ts.isParenthesizedExpression(e)) e = e.expression; if (!ts.isIdentifier(e) || !classDecls.has(e.text)) return null; const c = classDecls.get(e.text); return checker.getSymbolAtLocation(e)?.valueDeclaration === c ? c : null; }
  function madeBy(e, seen = new Set()) {
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (ts.isNewExpression(e)) { const c = fileClass(e.expression); return c ? [c] : null; }
    if (ts.isConditionalExpression(e)) { const a = madeBy(e.whenTrue, seen), b = a && madeBy(e.whenFalse, seen); return a && b ? [...new Set([...a, ...b])] : null; }
    if (ts.isCallExpression(e) && ts.isIdentifier(e.expression) && !e.questionDotToken) {
      const f = checker.getSymbolAtLocation(e.expression)?.valueDeclaration;
      if (!f || !ts.isFunctionDeclaration(f) || !f.body || f.asteriskToken || f.modifiers?.some((m) => m.kind === K.AsyncKeyword) || f.getSourceFile() !== sf || seen.has(f)) return null;
      seen.add(f);
      const rets = []; let bare = false;
      const w = (x) => { if (ts.isFunctionLike(x)) return; if (ts.isReturnStatement(x)) { if (x.expression) rets.push(x.expression); else bare = true; } ts.forEachChild(x, w); };
      ts.forEachChild(f.body, w);
      if (bare || !rets.length) return null;
      const all = []; for (const r of rets) { const m = madeBy(r, seen); if (!m) return null; all.push(...m); }
      return [...new Set(all)];
    }
    if (!ts.isIdentifier(e)) return null;
    const sym = checker.getSymbolAtLocation(e), d = sym?.valueDeclaration;
    if (!d || !ts.isVariableDeclaration(d) || !ts.isIdentifier(d.name) || !d.initializer || d.getSourceFile() !== sf || seen.has(d)) return null;
    seen.add(d);
    const sources = [d.initializer]; let ok = true;
    const w = (x) => {
      if (!ok) return;
      if (ts.isIdentifier(x) && x !== d.name && checker.getSymbolAtLocation(x) === sym) {
        let c = x, p = x.parent; // climb a destructuring target to its assignment
        while (p && (ts.isParenthesizedExpression(p) || ts.isArrayLiteralExpression(p) || ts.isObjectLiteralExpression(p) || ts.isShorthandPropertyAssignment(p) || (ts.isPropertyAssignment(p) && p.initializer === c) || ts.isSpreadElement(p) || ts.isSpreadAssignment(p))) { c = p; p = p.parent; }
        if (p && ts.isBinaryExpression(p) && p.left === c && p.operatorToken.kind >= K.FirstAssignment && p.operatorToken.kind <= K.LastAssignment) { if (c === x && p.operatorToken.kind === K.EqualsToken) sources.push(p.right); else ok = false; }
        else if (p && (ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && p.operand === c && (p.operator === K.PlusPlusToken || p.operator === K.MinusMinusToken)) ok = false;
        else if (p && (ts.isForOfStatement(p) || ts.isForInStatement(p)) && p.initializer === c) ok = false;
      }
      ts.forEachChild(x, w);
    };
    w(sf);
    if (!ok) return null;
    const all = []; for (const s0 of sources) { const m = madeBy(s0, seen); if (!m) return null; all.push(...m); }
    return [...new Set(all)];
  }
  // a same-file class and the same-file classes above it, nearest first; `complete` when the chain ends in this file
  // (no extends), so a class outside it is known not to be on it
  function chainOf(c) {
    const out = []; let cur = c;
    while (cur && !out.includes(cur)) {
      out.push(cur);
      const ext = cur.heritageClauses?.find((h) => h.token === K.ExtendsKeyword)?.types[0]?.expression;
      if (!ext) return { classes: out, complete: true };
      cur = fileClass(ext);
    }
    return { classes: out, complete: false };
  }
  // `v instanceof T` for v made by `new C`: true when T is on C's chain, false when the chain is complete without it, else
  // unknown; a class declaring `static [Symbol.hasInstance]` answers the test itself (13.10.2 step 2), never decided here
  const hasInstanceHook = (c) => c.members.some((m) => m.name && ts.isComputedPropertyName(m.name) && /^Symbol\.hasInstance$/.test(m.name.expression.getText(sf)));
  function madeInstanceOf(made, target) {
    if (!made || !target || hasInstanceHook(target)) return null;
    const vs = made.map((c) => { const ch = chainOf(c); return ch.classes.includes(target) ? true : ch.complete ? false : null; });
    return vs.every((v) => v === true) ? 'true' : vs.every((v) => v === false) ? 'false' : null;
  }
  // a method call `r.m(args)` runs the class's own unit only when every value r can hold was made by `new` of a class
  // whose lookup of m finds that class's member: the nearest class on its chain declaring an instance member named m
  const staticReplaced = (cls, callee) => !!callee.isStatic && !callee.accessor && decoratorMayReplace(checker, cls, callee.fn.name?.text ?? '', true); // `C.m()` of a static m a decorator may replace
  function madeDispatch(recv, cls, name) {
    const made = madeBy(recv);
    if (!made) return false;
    if (made.some((c) => decoratorMayReplace(checker, c, name))) return false; // an instance made here holds what a decorator returned (decorators.mjs decoratorMayReplace): a request, as on any receiver
    return made.every((c) => { const ch = chainOf(c); const owner = ch.classes.find((k) => k.members.some((m) => m.name && !ts.isComputedPropertyName(m.name) && m.name.text === name && !m.modifiers?.some((x) => x.kind === K.StaticKeyword))); return owner === cls; });
  }
  // the name of a request on a held receiver carries the code a made instance of its type would run: the reach of every
  // class of this file whose instances its type admits (a subclass overriding the member included), never the call
  // site's own text, so two sides reaching the receiver by other locals name one request
  // an instance method a same-file class inherits: the nearest same-file class above c declaring a non-static method
  // named name (the chain's first declaring class), or null when c declares it, or no same-file base does
  // a member call read as an external because lane A holds no unit for the member (a #m method, a field holding a
  // function, a class member of another source file): named by the code the class declares for it (reach.mjs
  // memberKeyText), so a changed member under an unchanged caller is another external; '' for a member of a type alone
  function memberCode(f) { const k = reachOf.memberKeyText(f); return k ? `_code_${hash(k)}` : ''; }
  function inheritedSameFileMethod(c, name) {
    const ch = chainOf(c); const owner = ch.classes.find((k) => k.members.some((m) => ts.isMethodDeclaration(m) && m.name && !ts.isComputedPropertyName(m.name) && m.name.text === name && !m.modifiers?.some((x) => x.kind === K.StaticKeyword)));
    return owner && owner !== c ? owner : null;
  }
  function heldKey(t) {
    if (isOptional(t)) t = baseOf(t);
    const cs = [...classDecls.values()].filter((c) => { try { return checker.isTypeAssignableTo(checker.getTypeAtLocation(c.name), t); } catch { return false; } });
    // LEAN_BREAK=held-key drops the classes' code from the request's name (tests/w1e-opaque-this-globals.mjs --break: a
    // callback whose text is unchanged, calling a method changed only at one input, must then be proved falsely)
    return cs.length && !broken('held-key') ? `_${hash(cs.map((c) => reachOf.keyText(c)).join('\n\u0001'))}` : '';
  }
  function instanceDecision(t, target, n, made = false) {
    if (t.flags & (TF.StringLike | TF.NumberLike | TF.BigIntLike | TF.BooleanLike | TF.ESSymbolLike | TF.Null | TF.Undefined)) return 'false';
    if (!nominalClass(t)) return null;
    const ancestry = (a, b) => a.symbol === b.symbol || (a.getBaseTypes?.() ?? []).some((v) => ancestry(v, b));
    if (ancestry(t, target)) return made ? 'true' : null; // the type says the shape; only a value made by `new` here has the chain
    if (ancestry(target, t)) return null;
    return disjointTags(t, target, n) ? 'false' : null;
  }
  function unionType(parts, n) {
    if (parts.every((x) => x.flags & (TF.StringLiteral | TF.StringLike))) return 'string';
    if (parts.every((x) => x.flags & (TF.NumberLiteral | TF.NumberLike))) return NUM;
    if (parts.every((x) => x.flags & TF.BooleanLike)) return 'bool';
    if (parts.some(isAny)) return anyType();
    const sum = sumType(parts, n); if (sum) return sum;
    // overlapping unions and unions without a runtime discriminator stay opaque. Every read on it is an
    // uninterpreted accessor, every construction an uninterpreted injection; the proof asks the same calls on both sides
    if (parts.every((x) => isRecordish(x) || isArrayLike(checker, x) || isSetT(x) || isMapT(x) || isPromiseT(x) || !!(x.flags & (TF.StringLike | TF.NumberLike | TF.BigIntLike | TF.BooleanLike | TF.ESSymbolLike | TF.EnumLike | TF.Null | TF.Undefined | TF.Void | TF.TypeParameter | TF.IndexedAccess | TF.Conditional | TF.Index | TF.NonPrimitive | TF.Never)))) return anyType();
    return fail(n, `union type ${parts.map((x) => checker.typeToString(x)).join(' | ')} is not translatable`);
  }
  // the one copy reading (design/conformance-readings.md): a copy of a record the unit did not build (common.mjs copySource
  // 'copy'; a spread first in its literal, Object.assign onto an empty literal, structuredClone) is its source's value
  // whole, the rest slot included, inside Copy_T, whose body is the identity: every field and the rest read through it as
  // the source's, so a copy never equals the declared fields by hand. Its text says a new object was made, so a copy and
  // its source are two texts and the identity guard, not the text, decides when the result is compared as a graph
  function copyOf(src, code, d, site = null) {
    if (copySource(checker, src, site).kind !== 'copy') return code;
    return `${helper('Copy', [d])}(${outerParens(code)})`;
  }
  // the array twin of the one copy reading: an array-making form whose reading is its source's text (`[...x]`,
  // `x.concat()`) is that text inside Copy_<seq<A>>, the identity on values, so the copy keeps every element and the
  // order while its text is not its source's: theorem.py treats equal texts as one function (equal by identity) and
  // skips the identity guard, and a new array is another object (a push on it does not show on x, `===` differs).
  // A form whose reading already differs from its source's text (`x.slice()`, `x.map(...)`, `[...x, y]`) needs no mark.
  function arrayCopyOf(src, code, n) {
    const d = dtype(typeOf(n), n);
    if (!d.startsWith('seq<') || !checker.isArrayType(baseOf(typeOf(src)))) return code; // a source that is no array (a Set's items, a Map's entries, an Any) is read through a conversion, already another text
    return `${helper('Copy', [d])}(${outerParens(code)})`;
  }
  // the open record's two slots and the rest's carrier: MoreBuilt for a value a literal made (no key beyond the declared
  // ones), MoreFrom for a value from the outside, its source a name standing for the keys and values its type does not name
  const OPEN_REST = 'open_rest_', OPEN_INDEX = 'open_index_';
  const openSlots = (d) => { const text = d ? prelude.get(`datatype ${recordAlias.get(d) ?? d}`) ?? '' : ''; return [OPEN_INDEX, OPEN_REST].filter((x) => text.includes(`${x}: `)); }; // the open slots a record datatype declares
  const moreType = () => { addPrelude('More', 'datatype More = MoreBuilt | MoreFrom(src: int)'); return 'More'; }; // the source is a name only compared, an int so that a differential run compiles it
  const typeNameOf = (t) => t.aliasSymbol?.name ??(t.symbol && t.symbol.name !== '__type' && t.symbol.name !== '__object' ? t.symbol.name : null);
  function recordType(t, n) {
    const props = checker.getPropertiesOfType(t);
    const hasMethods = props.some((p) => isCallable(checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? n)));
    let name = typeNameOf(t);
    if (name && /^(Pick|Omit|Partial|Required|Readonly|Record|__type|__object|type|default)$/.test(name)) name = null;
    if ((hasMethods && !literalRecord(t)) || !props.length || t.symbol?.declarations?.some((d) => ts.isClassDeclaration(d) && d.members.some((m) => ts.isGetAccessorDeclaration(m) || ts.isSetAccessorDeclaration(m)))) {
      // opaque: values pass through untouched; reads become accessor externals
      const base = mangle(name ?? checker.typeToString(t));
      name = `Ext_${base || 'T' + hash(checker.typeToString(t))}`;
      addPrelude(name, primitiveBrand(t) ? `type ${name}(==)` : `type ${name}`); // a branded primitive's value is the primitive: equality is its own
      return name;
    }
    const heldLit = heldRecord(checker, t); // a literal holding a held value: each held field at its real type (Any for an opaque one), so no field converts it to the declared type
    const fields = props.map((p) => { const real = heldLit ? heldField(checker, p) : null; return { name: stableKey(p.name), type: real ?? checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? n), optional: !!(p.flags & ts.SymbolFlags.Optional), held: !!real }; }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    if (heldLit) name = `Held_${hash(fields.map((f) => `${f.name}:${f.held ? '!' + dtype(f.type, n) : checker.typeToString(f.type)}`).join(','))}`; // named by its real field types: never one datatype with a literal of the same declared fields
    if (t.symbol?.declarations?.some((d) => ts.isBindingElement(d) && d.dotDotDotToken)) name = `Rest_${hash(fields.map((f) => `${f.name}:${checker.typeToString(f.type)}`).join(','))}`;
    if (literalRecord(t)) name = `Literal_${hash(fields.map((f) => f.name + ':' + checker.typeToString(f.type)).join(','))}`;
    // a record's name carries its field types as well as their names (as Literal_ and Rest_ do): two records with the
    // same keys and different values (`useRef(0)` and `useRef("")`, both `{current}`) are two datatypes; a generic
    // record's name carries its type arguments, one datatype per instantiation (`Box<number>`, `Box<string>`)
    const typeArgs = (t.flags & TF.Object) && (t.objectFlags & ts.ObjectFlags.Reference) ? (checker.getTypeArguments(t) ?? []) : [];
    if (name && typeArgs.length) name = `${name}_${hash(typeArgs.map((x) => checker.typeToString(x)).join(','))}`;
    if (!name) name = `Rec_${hash(fields.map((f) => `${f.name}:${checker.typeToString(f.type)}`).join(','))}`;
    name = dn(mangle(name));
    // a record whose fields mention a unit's type parameter (`Holder<D>` in a unit generic in D) is a datatype generic
    // in it: the datatype declares the parameters its fields name, and every reference to it passes them
    const applied = (nm) => recordTParams.has(nm) ? `${nm}<${recordTParams.get(nm).join(', ')}>` : nm;
    if (recordAlias.has(name)) return applied(recordAlias.get(name));
    const key = `datatype ${name}`;
    if (!prelude.has(key)) {
      prelude.set(key, ''); // reserve for nested use
      descent[descent.length - 1].reserves = true; // a descent meeting this record again reads its name (design/types-depth.md)
      let fs_, ix, open;
      try {
        fs_ = fields.map((f) => {
          let d = dtype(f.type, n);
          if (literalRecord(t)?.properties.some((p) => ts.isGetAccessorDeclaration(p) && p.name.text === f.name)) d = `() -> ${d}`;
          if (f.optional && !optionalD(d)) { usesOption = true; d = `Option<${d}>`; }
          return `${dn(f.name)}: ${d}`;
        });
        // a record value may carry what its type does not name (open-datatype.md): an index signature beside the fields
        // holds the undeclared keys of the index type as a dictionary, and every record ends with its rest, the keys its
        // type does not name; a literal builds the empty dictionary and MoreBuilt (constructor defaults), a value from the
        // outside holds them as it came, so a copy of the declared fields by hand never equals the value it copies
        if (fields.some((f) => dn(f.name) === OPEN_REST || dn(f.name) === OPEN_INDEX)) fail(n, `a field named ${OPEN_REST} or ${OPEN_INDEX} is the open record's own slot`);
        ix = checker.getIndexInfoOfType(t, ts.IndexKind.String);
        open = [...(ix ? [`${OPEN_INDEX}: ${dictT(dtype(ix.type, n))} := OMap([], map[])`] : []), `${OPEN_REST}: ${moreType()} := MoreBuilt`];
      } catch (e) { if (e instanceof Recurs && prelude.get(key) === '') prelude.delete(key); throw e; } // a growing instance above it unwinds: the reservation goes with the reading
      // two types with the same fields are one datatype: a structural literal is an Account when Account has its fields
      const shape = fs_.join(', ');
      const canonKey = ix ? `${shape} | ${open[0]}` : shape;
      const canon = recordByShape.get(canonKey);
      if (canon && canon !== name && prelude.get(key) === '') { prelude.delete(key); recordAlias.set(name, canon); return applied(canon); }
      recordByShape.set(canonKey, name);
      const tps = unitTParams().filter((p) => [shape, ...open].some((x) => new RegExp(`\\b${p}\\b`).test(x)));
      if (tps.length) recordTParams.set(name, tps);
      prelude.set(key, `datatype ${name}${tps.length ? `<${tps.map((p) => `${p}(==)`).join(', ')}>` : ''} = ${name}(${[shape, ...open].filter(Boolean).join(', ')})`);
    }
    return applied(name);
  }
  // two explicit operands read with the type the program gives them, not the `any` the checker reports: `arguments[k]`
  // with a literal k below the declared parameters is the k-th parameter; `Object.create(null)` typed as a dictionary
  // (a string index and no declared field) is the empty dictionary
  const argumentsParam = (n) => { const q = argumentsIndexParam(n, currentUnit?.params); if (!q) return null; return originOf(checker, n.expression, sf, currentUnit.node ?? null).kind === 'global' ? q : null; }; // common.mjs argumentsIndexParam: one reading with the faithful number reading
  const isNullCreate = (n) => nullPrototypeCreate(checker, n, sf, currentUnit?.node ?? null); // one decision with the lint (lower.mjs)
  const dictionaryT = (t) => !!t && !!(t.flags & TF.Object) && !!checker.getIndexInfoOfType(t, ts.IndexKind.String) && checker.getPropertiesOfType(t).length === 0;
  // the hook table (moonshot 8): a listed library hook call is a transition of the world returning the table's record;
  // the names bound to its result (a variable, a destructured field) carry the fields' kinds, which the type reading
  // below answers where the checker says any
  const { hookBound, hookResultOf } = analyze('hook-bindings', () => {
  const hookBound = new Map(); // symbol -> { row, field | null }
  const hookResultOf = new Map(); // call node -> row
  { const walk = (n) => { if (ts.isVariableDeclaration(n) && n.initializer) { let init = n.initializer; while (ts.isParenthesizedExpression(init) || ts.isAsExpression(init) || ts.isNonNullExpression(init)) init = init.expression; const h = libraryHook(checker, init); if (h) { hookResultOf.set(init, h.row); if (ts.isIdentifier(n.name)) { const sy = checker.getSymbolAtLocation(n.name); if (sy) hookBound.set(sy, { row: h.row, field: null }); } else if (ts.isObjectBindingPattern(n.name)) for (const el of n.name.elements) { if (!ts.isIdentifier(el.name) || el.dotDotDotToken) continue; const prop = el.propertyName ? el.propertyName.getText(sf) : el.name.text; const sy = checker.getSymbolAtLocation(el.name); if (sy && Object.hasOwn(h.row.result, prop)) hookBound.set(sy, { row: h.row, field: prop }); } } } ts.forEachChild(n, walk); }; walk(sf); }
    return { hookBound, hookResultOf };
  });
  const hookTsType = (row, field) => { const k = fieldKind(row.result[field] ?? ''); return k === 'boolean' ? checker.getBooleanType() : k === 'string' ? checker.getStringType() : k === 'number' ? checker.getNumberType() : null; };
  // the decorator contract table (decorators.mjs, translate/decorators.json): the rows each unit's reading used (the
  // header's DECORATORS line, so that a row the framework contradicts withholds the proof), and the file's decoration
  // (every decorator site and load-time statement of the file, by text and same-file closure), an argument of every
  // metadata read: a decorator changed anywhere in the file changes what a reader of the file reads
  const decoRows = new Map(); // unit name -> Set of row ids
  const useRow = (id) => { if (!currentUnit) return; const s = decoRows.get(currentUnit.name) ?? new Set(); s.add(id); decoRows.set(currentUnit.name, s); };
  let decorationLit = null;
  const decorationOf = () => decorationLit ??= (() => { const es = analyze('decorations', () => decorationTable(checker, sf)); return es.length ? `map[${es.map(([k, v]) => `${strEsc(k)} := ${strEsc(v)}`).join(', ')}]` : 'map[]'; })();
  // a metadata API: a read is a transition of the world and the file's decoration returning the cell (key, target); a
  // write is a transition of the world. No axiom links a write to a later read: a read after a write reads the world
  // the write returned, so the same writes and reads in the same order give the same values, and nothing else is claimed
  function metadataApi(n, md) {
    useRow(md.row.id);
    if (!unitEffectful()) fail(n, `${md.api} reads or writes a metadata cell of the world in a unit not marked effectful`);
    addPrelude('World', 'type World');
    const asAny = (x) => { const t = typeOf(x); return isAny(t) ? expr(x, anyTarget()) : convertToD(expr(x, t), t, anyType(), x); };
    const [k, ...rest] = md.args;
    const kString = !!(typeOf(k).flags & TF.StringLike);
    const kt = kString ? 'string' : anyType(); const key = kString ? expr(k, typeOf(k)) : asAny(k);
    if (md.op === 'write') { const [value, target] = rest; return hoist(`${external('md_define', ['World', kt, anyType(), anyType()], '(World, Unit)')}(${WORLD}, ${key}, ${asAny(value)}, ${asAny(target)})`, 'Unit'); }
    const target = asAny(rest[0]);
    const r = hoist(`${external(md.exact === false ? `md_${md.method}` : 'md_get', ['World', 'map<string, string>', kt, anyType()], '(World, Any)')}(${WORLD}, ${decorationOf()}, ${key}, ${target})`, 'Any');
    const rt = typeOf(n); let want = 'Any'; try { want = isAny(rt) ? 'Any' : dtype(rt, n); } catch (e) { if (!(e instanceof Unsupported)) throw e; }
    return want === 'Any' ? r : convertD(r, 'Any', want);
  }
  const hookBinding = (n) => { if (!ts.isIdentifier(n)) return null; const sy = checker.getSymbolAtLocation(n); return sy && hookBound.get(sy) || null; };
  const hookType = (n) => { // the table's type for a name bound to a hook result, or a field read on one
    const b = hookBinding(n); if (b && b.field) return hookTsType(b.row, b.field);
    if (ts.isPropertyAccessExpression(n)) { const rb = hookBinding(n.expression); if (rb && !rb.field && Object.hasOwn(rb.row.result, n.name.text)) return hookTsType(rb.row, n.name.text); }
    return null;
  };
  const anyRetype = (n) => { // an any-typed expression whose operands the program types (an `arguments[k]` read among them): typed by its operator
    const anyT = (t) => !!(t.flags & (TF.Any | TF.Unknown));
    if (ts.isParenthesizedExpression(n)) return typeOf(n.expression);
    if (ts.isBinaryExpression(n)) {
      const op = n.operatorToken.kind; const L = typeOf(n.left), R = typeOf(n.right); if (anyT(L) || anyT(R)) return null;
      if ([K.LessThanToken, K.LessThanEqualsToken, K.GreaterThanToken, K.GreaterThanEqualsToken, K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.EqualsEqualsToken, K.ExclamationEqualsToken].includes(op)) return checker.getBooleanType();
      if (op === K.PlusToken) return (L.flags & TF.StringLike) || (R.flags & TF.StringLike) ? checker.getStringType() : (L.flags & TF.NumberLike) && (R.flags & TF.NumberLike) ? checker.getNumberType() : null;
      if ([K.MinusToken, K.AsteriskToken, K.SlashToken, K.PercentToken, K.AsteriskAsteriskToken].includes(op)) return (L.flags & TF.NumberLike) && (R.flags & TF.NumberLike) ? checker.getNumberType() : null;
      return null;
    }
    if (ts.isPrefixUnaryExpression(n)) { const T = typeOf(n.operand); if (anyT(T)) return null; if (n.operator === K.ExclamationToken) return checker.getBooleanType(); if (n.operator === K.MinusToken || n.operator === K.PlusToken) return (T.flags & TF.NumberLike) ? checker.getNumberType() : null; }
    return null;
  };
  // an empty `new Map()` or `new Set()` written without type arguments: MapConstructor's overload `new (): Map<any, any>`
  // types it Map<any, any> whatever its slot declares, and a Set's T defaults to any. It holds no value, so its type is
  // the one its slot gives it (the declaration, the return type, the parameter), when that is a Map (or a Set) with type
  // arguments of its own
  const emptyCollectionT = (n) => {
    if (!ts.isNewExpression(n) || n.typeArguments || (n.arguments && n.arguments.length) || !ts.isIdentifier(n.expression) || !['Map', 'Set'].includes(n.expression.text)) return null;
    const t = checker.getTypeAtLocation(n); const args = t && t.objectFlags & ts.ObjectFlags.Reference ? checker.getTypeArguments(t) : [];
    if (!args.some((a) => a.flags & TF.Any)) return null;
    let ct = null; try { ct = checker.getContextualType(n); } catch { return null; }
    if (!ct || ct.flags & TF.Union) return null;
    const name = ct.symbol?.name; const want = n.expression.text;
    if (name !== want || !(ct.objectFlags & ts.ObjectFlags.Reference)) return null;
    const cargs = checker.getTypeArguments(ct);
    return cargs.length === args.length && !cargs.some((a) => a.flags & (TF.Any | TF.Unknown)) ? ct : null;
  };
  // an empty array or object literal (heap-stage5.md section 2): `[]` has no element type of its own (never[]) and `{}`
  // no key (the type {}), so its type is the one its place gives it (the contextual type: a declaration, a parameter,
  // the return type, a field, or the left operand of `??` and `||`), less null and undefined, when that is one array
  // type of a known element, or one record or dictionary every key of which may be missing. An operand of `??`, `||`
  // or `?:` whose contextual type is none of those (`Object.keys(d ?? {})`: the parameter's `{}`) is in the place of
  // the expression it is an operand of, whose type the checker gives (the union of its operands, never[] and {}
  // absorbed), read by the same rule. An empty array holds no element, so any element type describes it; an empty
  // object holds no key, so it is every type that requires none.
  // Out: a place of a union of such types, of any or unknown, of a record with a required key (`{}` does not hold it)
  const emptyLiteralT = (n) => {
    const arr = ts.isArrayLiteralExpression(n); if (arr ? n.elements.length : !(ts.isObjectLiteralExpression(n) && !n.properties.length)) return null;
    const own = checker.getTypeAtLocation(n);
    if (arr ? !(checker.isArrayType(own) && (checker.getTypeArguments(own)[0]?.flags & TF.Never)) : (own.flags & TF.Object) === 0 || checker.getPropertiesOfType(own).length || checker.getIndexInfosOfType(own).length) return null;
    const known = (t) => !!t && !(t.flags & (TF.Any | TF.Unknown | TF.Never));
    const fits = (pt) => {
      if (!pt) return null; const ct = checker.getNonNullableType(pt);
      if (ct.flags & (TF.Union | TF.Any | TF.Unknown | TF.TypeParameter) || !(ct.flags & TF.Object)) return null;
      if (arr) return checker.isArrayType(ct) && known(checker.getTypeArguments(ct)[0]) ? ct : null;
      if (checker.isArrayType(ct) || checker.isTupleType(ct) || ct.getCallSignatures().length || ct.getConstructSignatures().length) return null;
      const props = checker.getPropertiesOfType(ct), idx = checker.getIndexInfosOfType(ct);
      if (!props.length && !idx.length) return null;
      return props.every((p) => p.flags & ts.SymbolFlags.Optional) && idx.every((i) => known(i.type)) ? ct : null;
    };
    let ct = null; try { ct = checker.getContextualType(n); } catch { return null; }
    { const t = fits(ct); if (t) return t; }
    let op = n; while (ts.isParenthesizedExpression(op.parent)) op = op.parent;
    const p = op.parent;
    const operand = (ts.isBinaryExpression(p) && [K.QuestionQuestionToken, K.BarBarToken].includes(p.operatorToken.kind) && p.right === op) || (ts.isConditionalExpression(p) && (p.whenTrue === op || p.whenFalse === op));
    return operand ? fits(checker.getTypeAtLocation(p)) : null;
  };
  const typeOf = (n) => { const held = assertionHeld(checker, n); if (held) return held; { const c = maybeCapture(n); if (c) return c; } { const e = emptyCollectionT(n) ?? emptyLiteralT(n); if (e) return e; } const u = generators.pureCall(n); if (u) return checker.createArrayType(generators.shape(u).element); const q = argumentsParam(n); if (q) return checker.getTypeAtLocation(q.name); if (isNullCreate(n)) { const ct = checker.getContextualType(n); if (dictionaryT(ct)) return ct; } const t = checker.getTypeAtLocation(n); if (t.flags & TF.Any) { const ht = hookType(n); if (ht) return ht; const r = anyRetype(n); if (r) return r; } { const d = heldAtTypeParameter(n, t); if (d) return d; } return t; };
  // a capture of a match whose group may not take part (common.mjs matchCapture, matchGroupRead): undefined when the group
  // does not take part, whatever TypeScript says, so its type is the string or undefined
  const maybeCaptureT = new Map();
  function maybeCapture(n) {
    if (!ts.isElementAccessExpression(n) && !ts.isPropertyAccessExpression(n)) return null;
    if (maybeCaptureT.has(n)) return maybeCaptureT.get(n);
    const c = matchCapture(n, checker) ?? matchGroupRead(n, checker);
    const t = c && c.always === false ? checker.getUnionType([checker.getStringType(), checker.getUndefinedType()]) : null;
    maybeCaptureT.set(n, t);
    return t;
  }
  // a name declared at a type parameter (`const y: T`, `x: T`) is held at it, while the checker may type its read at the
  // parameter's constraint (`T extends "a" | "b"` read where a literal union is expected): the read is the held value,
  // so its type is the parameter, and a conversion to the constraint is written where one is expected (convertD's cast)
  // the same for a field read through `this` (`this.kind`, declared `kind: TKind`): the field's own symbol, read on the
  // class's own instance, declares the parameter (an instantiated receiver's symbol declares the instance's type)
  const heldAtTypeParameter = (n, t) => {
    if (t.flags & TF.TypeParameter) return null;
    const name = ts.isIdentifier(n) ? n : ts.isPropertyAccessExpression(n) && n.expression.kind === ts.SyntaxKind.ThisKeyword ? n.name : null;
    if (!name) return null;
    const sym = checker.getSymbolAtLocation(name), vd = sym?.valueDeclaration;
    if (!vd || !(ts.isVariableDeclaration(vd) || ts.isParameter(vd) || ts.isPropertyDeclaration(vd)) || !(ts.isIdentifier(vd.name) || ts.isPrivateIdentifier(vd.name))) return null;
    const d = checker.getTypeOfSymbol(sym);
    return (d.flags & TF.TypeParameter) && !d.isThisType ? d : null;
  };
  // the sign of zero is read exactly by the doubles reading (design/doubles.md): a number-bearing unit is decided over
  // binary64, so no unit is made opaque for a -0 it may produce (the opaque reading of design/signed-zero.md is lifted)
  { const siteUnits = new Set([...opaqueSites.keys(), ...[...callSiteUnits.values()].map((u) => u.name), ...expressionUnits]); // a unit with an opaque block (w1a), an opaque statement step (w1c) or an async-family expression step (w1d) is read by the value translator, which emits the step; the heap core's reader has no step
    if (heapT && heap) heapT.plan(order, siteUnits.size ? (heapUnits ?? order.map((u) => u.name)).filter((n) => !siteUnits.has(n)) : heapUnits, new Set([...designated.keys(), ...unitOpaque, ...boundaryOpaque])); } // an opaque site's step (w1b) keeps the value reading too, its callers and callees with it // after the type reading it relies on exists
  const anyTarget = () => checker.getAnyType();
  // a parameter held under a second reading of its callee (withHeldParams) is Any to its declaration as to its reads: the
  // storage type and the read type come from one decision (assertionHeld), so no read converts between them
  // an untyped `let x;` of the unit is held at its first assigned type, absent until then: the Option its declaration
  // writes (firstAssignedType). The checker types the symbol any, so without this a read of it would take the stored
  // value for an opaque one (design/types-inventory.md, form 7)
  const untypedLetHeldT = new Map(); // symbol -> { unit, t }
  const untypedLetHeld = (sym) => {
    const vd = sym?.valueDeclaration;
    if (!vd || !currentUnit?.body || !ts.isVariableDeclaration(vd) || vd.type || vd.initializer || !ts.isIdentifier(vd.name) || !ts.isVariableStatement(vd.parent?.parent)) return null;
    if (vd.getSourceFile() !== currentUnit.body.getSourceFile() || vd.pos < currentUnit.body.pos || vd.end > currentUnit.body.end) return null;
    const had = untypedLetHeldT.get(sym); if (had && had.unit === currentUnit) return had.t;
    const at = firstAssignedType(vd.name);
    const t = at && !isAny(at) ? checker.getUnionType([at, checker.getUndefinedType()]) : null;
    untypedLetHeldT.set(sym, { unit: currentUnit, t });
    return t;
  };
  const symType = (sym, n) => { const vd = sym?.valueDeclaration, held = vd && (ts.isVariableDeclaration(vd) || ts.isParameter(vd)) && ts.isIdentifier(vd.name) ? assertionHeld(checker, vd.name) : null; if (held) return held; { const lt = untypedLetHeld(sym); if (lt) return lt; } return checker.getTypeOfSymbol ? checker.getTypeOfSymbol(sym) : checker.getTypeOfSymbolAtLocation(sym, sym.valueDeclaration ?? n); }; // a local holding a value whose type nothing checked has its real type, as typeOf reads it

  // ----- externals -----
  const unitTParams = () => (currentUnit ? unitTypeParameters(checker, currentUnit) : []).map((g) => dn(g.name.text));
  const tclause = (types) => { const ps = unitTParams().filter((p) => types.some((t) => new RegExp(`\\b${p}\\b`).test(t))); return ps.length ? `<${ps.map((p) => `${p}(==)`).join(', ')}>` : ''; };
  // the name an external takes for an identifier: an imported name is the binding it denotes (the declaring module and
  // its name there, common.mjs importIdentity), never its local name, so `{ A as N }` and `{ B as N }` are two
  // externals and one declaration reached through a re-export is one; any other name is its text
  const outsideName = (id) => { const ident = importIdentity(checker, id); return ident === null ? id.text : `${id.text}_Imp_${createHash('sha256').update(ident).digest('hex').slice(0, 16)}`; };
  function external(name, paramTypes, retType) {
    let id = `ext_${mangle(name)}${paramTypes.length ? '_' + paramTypes.map(mangle).join('_') : ''}`;
    const ps = paramTypes.map((t, i) => `a${i}: ${t}`).join(', ');
    { const had = prelude.get(id); if (had && had.startsWith('function ') && !had.endsWith(`): ${retType}`) && !had.includes(`): ${retType} {`)) id = `${id}_to_${mangle(retType)}`; } // one name read at two types (a field narrowed in one branch, not in the other): one function per result type, so both branches keep their own type
    // the faithful reading's commutative operations (translate/faithful.mjs: Math.__lean_add, __lean_mul, __lean_eq, __lean_min2,
    // __lean_max2, __lean_imul2): IEEE-754 binary64 addition and multiplication commute for every pair of operands (NaN
    // payloads are not observable in JavaScript), equality is symmetric, and Math.min, Math.max and Math.imul of two
    // arguments are symmetric (a NaN wins either way; -0 loses to +0 in max and wins in min either way). The uninterpreted
    // operation is declared over the canonical order of its two arguments, so `a + b` and `b + a` are one term and the
    // lemma proves what the standard guarantees, nothing more (design/doubles.md, "Commutative operations")
    const commutative = /_lean_(add|mul|eq|min2|max2|imul2)$/.test(id.replace(/_to_\w+$/, '').replace(new RegExp(`_${paramTypes.map(mangle).join('_')}$`), '')) && paramTypes.length === 2 && paramTypes[0] === paramTypes[1] && (paramTypes[0] === 'int' || paramTypes[0] === 'real');
    if (commutative) {
      addPrelude(`${id}_raw`, `function ${id}_raw(${ps}): ${retType}`);
      addPrelude(id, `function ${id}(${ps}): ${retType} { if a0 <= a1 then ${id}_raw(a0, a1) else ${id}_raw(a1, a0) }`);
      return id;
    }
    addPrelude(id, `function ${id}${tclause([...paramTypes, retType])}(${ps}): ${retType}`); // generic when a type parameter of the unit appears
    // a type parameter only its result names (`this.kind` of a field `kind: TKind` read on an opaque receiver) is not
    // inferred from the arguments: the call, written inside the unit that declares it, names the unit's parameters
    const tc = tclause([...paramTypes, retType]);
    if (tc && tclause([retType]) && tclause(paramTypes) !== tc) return `${id}${tc.replace(/\(==\)/g, '')}`;
    return id;
  }
  function externalValue(id) {
    const t = typeOf(id);
    { const form = id.parent && promiseForm(id.parent, checker, sf); if (form?.handler === id && isCallable(t)) { const named = namedPromiseHandler(checker, id, sf, currentUnit?.node ?? null, form.kind === 'finally' ? 0 : 1); if (!named.admit) fail(id, `${named.rule}: ${named.message}`); } } // a named handler the shared decision refuses is refused by its name, as the lint names it
    if (isCallable(t)) fail(id, `${id.text} is a function value; call it`);
    const rt = dtype(t, id);
    return `${external(outsideName(id), [], rt)}()`;
  }
  // A fresh object handed to a call that threads the world (design/alias-result.md, 2026-10-30, copied argument). The
  // value reading reads a copy as its source (`Copy_Box(x) { x }`), so `g({ ...p })` and `g(p)` hand the outside one
  // term, while JavaScript hands a new object in one and p itself in the other: a write the call makes reaches p in one
  // only (SEMANTICS.md, reachable mutation), and a kept reference tells them apart. A handed object is classified by its
  // identity: existing (a parameter, this, a module or imported value, a member or element read, a name bound to one,
  // the result of an outside call) is handed as itself; fresh (a literal, `new`, a copy or a table row that makes a
  // new object) is handed as `handed_fresh_<T>(v, k)`, k its allocation site's order among the sites the unit hands,
  // uninterpreted, so it equals no existing object and two sites are two objects; anything else (a same-file call's
  // result, a name written twice, a choice of both kinds) is refused. A fresh object is read so only when its fields or
  // elements are primitives (an object inside it is an identity this reading does not hold) and its site is not
  // repeated by a loop of the unit (every pass makes another object): else refused
  let handedSites = new Map();
  // A field read after a transition is a world read (design/alias-result.md, 2026-10-30 world read). common.mjs
  // readAfterCall puts each occurrence of an object a call before it may reach, in a world form, into worldAfter: a read
  // `x.f` reads `ext_now_<T>(wld, x)`, the object as the world holds it at that point of the run, bound in the run's
  // order (pending); a write `x.f = v` rebuilds that object with the new field; an output parameter a call may reach
  // leaves as the world holds it (worldEnd). x names the object: a parameter, `this`, an alias of one, the answer of an
  // outside call, as identityOf names an existing object handed to a call. Every recorded form is read here (worldUsed)
  let worldAfter = null, worldEnd = null, worldUsed = null, worldWrites = null; // worldWrites: the writes through an object the world may hold (common.mjs readAfterCall), each a transition
  function worldNow(code, d) {
    addPrelude('World', 'type World');
    if (d.startsWith('Option<') && d.endsWith('>')) { const inner = d.slice(7, -1); return `(if ${code}.Some? then Some(${external('now', ['World', inner], inner)}(${WORLD}, ${code}.value)) else None)`; } // an absent value stays absent
    return `${external('now', ['World', d], d)}(${WORLD}, ${code})`;
  }
  // A new object a name of the unit holds (design/w1g-opaque-handed.md, 2026-11-01): `const xs = []`, `new C()`, bound once
  // to a site that runs once per run of the unit (in no loop of it), is named by that site, as handed_fresh_<T>(v, k)
  // names one handed to a call: k is the site's order among the sites the unit names. Its state after a call that may
  // reach it is a function of the world, its value when the call ran (every write after the call is refused) and k.
  const siteOnce = (site) => {
    const body = currentUnit?.fn?.body ?? currentUnit?.node?.body;
    for (let p = site.parent; p && p !== body; p = p.parent) {
      if (ts.isFunctionLike(p)) break;
      const within = (y) => !!y && y.pos <= site.pos && site.end <= y.end;
      if (ts.isIterationStatement(p, false) && (within(p.statement) || (ts.isForStatement(p) && (within(p.condition) || within(p.incrementor))) || ((ts.isWhileStatement(p) || ts.isDoStatement(p)) && within(p.expression)))) return false;
    }
    return true;
  };
  const namedSite = (x) => { const id = ts.isIdentifier(x) ? identityOf(x) : null; return id?.kind === 'fresh' && siteOnce(id.site) ? id.site : null; };
  function nowOf(x) { // the object x names, as the world holds it now, bound to a fresh name in the run's order
    let name, d;
    if (x.kind === K.ThisKeyword) { name = SELF; d = selfType(currentUnit); }
    else { const sym = checker.getSymbolAtLocation(x); name = dn(x.text); d = letTypeOf(sym) ?? dtype(symType(sym, x), x); }
    const t = `nw${tempCount++}_`;
    const site = namedSite(x);
    if (site && !broken('fresh-site')) { if (!handedSites.has(site)) handedSites.set(site, handedSites.size); addPrelude('World', 'type World'); return { name, t, d, line: `var ${t} := ${external('now_fresh', ['World', d, 'int'], d)}(${WORLD}, ${name}, ${handedSites.get(site)});` }; }
    return { name, t, d, line: `var ${t} := ${worldNow(name, d)};` };
  }
  const renameIn = (code, from, to) => code.replace(new RegExp(`(?<![\\w.'?])${from.replace(/[$]/g, '\\$&')}(?![\\w'?])`, 'g'), to);
  const worldBase = (n) => { let e = n.expression; while (ts.isParenthesizedExpression(e) || ts.isNonNullExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e)) e = e.expression; return e; };
  const FRESH_CALLS = new Set(['structuredClone', 'JSON.parse', 'Array.from', 'Array.of', 'Object.fromEntries', 'Object.keys', 'Object.values', 'Object.entries']);
  const FRESH_METHODS = new Set(['slice', 'map', 'filter', 'concat', 'flat', 'flatMap', 'toSorted', 'toReversed', 'toSpliced', 'with', 'split']);
  const EXISTING_METHODS = new Set(['find', 'findLast', 'at', 'get', 'pop', 'shift']);
  function identityOf(e, seen = new Set()) {
    while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e) || ts.isSatisfiesExpression(e) || ts.isTypeAssertionExpression(e)) e = e.expression;
    if (ts.isAwaitExpression(e)) return ts.isCallExpression(e.expression) ? { kind: 'existing' } : identityOf(e.expression, seen);
    if (ts.isObjectLiteralExpression(e) || ts.isArrayLiteralExpression(e) || ts.isNewExpression(e)) return { kind: 'fresh', site: e };
    if (e.kind === K.ThisKeyword || ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) return { kind: 'existing' };
    if (ts.isCallExpression(e)) {
      const f = e.expression, text = f.getText(sf);
      if (FRESH_CALLS.has(text) || (text === 'Object.assign' && e.arguments[0] && ts.isObjectLiteralExpression(e.arguments[0]) && !e.arguments[0].properties.length)) return { kind: 'fresh', site: e };
      if (ts.isPropertyAccessExpression(f) && f.name.text === 'get' && !isAny(typeOf(f.expression)) && nonNull(typeOf(f.expression)).every((y) => isMapT(y))) return { kind: 'existing' }; // an element a Map holds (or undefined), as `find` and `at` of an array
      if (ts.isPropertyAccessExpression(f) && !isAny(typeOf(f.expression)) && isArrayLike(checker, baseOf(typeOf(f.expression)))) {
        if (FRESH_METHODS.has(f.name.text)) return { kind: 'fresh', site: e };
        if (EXISTING_METHODS.has(f.name.text)) return { kind: 'existing' };
      }
      const sameFile = (ts.isIdentifier(f) && originOf(checker, f, sf, currentUnit?.node ?? null).kind === 'unit') || (ts.isPropertyAccessExpression(f) && f.expression.kind === K.ThisKeyword && !!currentUnit && !!ownUnit(currentUnit, f.name.text));
      if (sameFile) return { kind: 'unknown', why: `the result of the same-file call \`${text.slice(0, 40)}\`, which may be a new object or one the caller holds`, call: e };
      if (ts.isPropertyAccessExpression(f) && !isAny(typeOf(f.expression)) && !isEffectCall(e)) return { kind: 'unknown', why: `the result of \`${text.slice(0, 40)}\`, a built-in that may return a new object or one it was given` };
      return { kind: 'existing' }; // an outside call's answer: the object the outside gave
    }
    if (ts.isIdentifier(e)) {
      const sym = checker.getSymbolAtLocation(e), d = sym?.valueDeclaration ?? sym?.declarations?.[0];
      if (!d || seen.has(d)) return { kind: 'unknown', why: `\`${e.text}\`, a name read while it is being read` };
      const body = currentUnit?.fn?.body ?? currentUnit?.node?.body;
      const local = body && d.getSourceFile() === sf && d.pos >= body.pos && d.end <= body.end;
      if (!local || ts.isParameter(d) || ts.isBindingElement(d) || !ts.isVariableDeclaration(d)) return { kind: 'existing' }; // a parameter, an element a loop binds, a module or imported value
      seen.add(d);
      const ws = []; const w = (x) => { if (ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment && ts.isIdentifier(x.left) && checker.getSymbolAtLocation(x.left) === sym) ws.push(x.right); ts.forEachChild(x, w); }; w(body);
      if (ts.isForOfStatement(d.parent?.parent) || ts.isForInStatement(d.parent?.parent)) return { kind: 'existing' };
      if (!d.initializer && ws.length === 1) return identityOf(ws[0], seen); // `let x; ... x = v` once: the identity v names (a new object there is its site's, which namedSite takes only outside a loop)
      if (!d.initializer) return ws.length ? { kind: 'unknown', why: `\`${e.text}\`, a name written later` } : { kind: 'existing' };
      if (ws.length) return { kind: 'unknown', why: `\`${e.text}\`, a name written more than once` };
      return identityOf(d.initializer, seen);
    }
    if (ts.isConditionalExpression(e) || (ts.isBinaryExpression(e) && [K.QuestionQuestionToken, K.BarBarToken, K.AmpersandAmpersandToken].includes(e.operatorToken.kind))) {
      const a = identityOf(ts.isConditionalExpression(e) ? e.whenTrue : e.left, seen), b = identityOf(ts.isConditionalExpression(e) ? e.whenFalse : e.right, seen);
      return a.kind === 'existing' && b.kind === 'existing' ? a : { kind: 'unknown', why: 'a choice between objects of different identities' };
    }
    return { kind: 'unknown', why: `\`${e.getText(sf).slice(0, 40)}\`, an object this reading cannot name` };
  }
  const primT = (t) => !!t && (t.flags & TF.Union ? t.types : [t]).every((x) => !!(x.flags & (TF.NumberLike | TF.StringLike | TF.BooleanLike | TF.BigIntLike | TF.EnumLike | TF.Undefined | TF.Null | TF.Void | TF.ESSymbolLike)) || !!primitiveBrand(x));
  // what a new object holds where it is made: an empty `{}` holds no key there, so its own type ({}) is read, as before
  // typeOf gave it its place (heap-stage5.md 2b); an empty `[]` keeps its place's element type, which bounds every
  // element it can be given (its own never[] says nothing)
  const madeT = (site) => (ts.isObjectLiteralExpression(site) && !site.properties.length ? checker.getTypeAtLocation(site) : typeOf(site));
  const partsPrim = (t) => (t.flags & TF.Union ? t.types : [t]).every((x) => primT(x) || (isArrayLike(checker, x) ? primT(checker.getTypeArguments(x)[0] ?? checker.getIndexTypeOfType(x, ts.IndexKind.Number)) : (isMapT(x) || isSetT(x)) ? checker.getTypeArguments(x).every(primT) : checker.getPropertiesOfType(x).every((s) => { const pt = checker.getTypeOfSymbolAtLocation(s, sf); return primT(pt) || isCallable(pt); }) && [checker.getIndexTypeOfType(x, ts.IndexKind.String)].every((it) => !it || primT(it))));
  // a new object whose every object part is itself a literal written inside it, down to primitive or function leaves
  // (`{ sha, SKILLS: {}, SKILL_LIST: [] }`): no name of the unit holds an inner object and no inner object is another's,
  // so the tree's identities are its site's, which handed_fresh_<T>(v, k) names (design/census-reach-2026-10-31.md)
  const freshTree = (e) => {
    while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e)) e = e.expression;
    const leaf = (v) => { const t = typeOf(v); return !!t && !isAny(t) && (primT(t) || isCallable(t)); };
    const part = (v) => { let x = v; while (ts.isParenthesizedExpression(x) || ts.isAsExpression(x) || ts.isSatisfiesExpression(x)) x = x.expression; return ts.isObjectLiteralExpression(x) || ts.isArrayLiteralExpression(x) ? freshTree(x) : leaf(x); };
    if (ts.isObjectLiteralExpression(e)) return e.properties.every((m) => (ts.isPropertyAssignment(m) && !ts.isComputedPropertyName(m.name) && part(m.initializer)) || (ts.isShorthandPropertyAssignment(m) && leaf(m.name)));
    if (ts.isArrayLiteralExpression(e)) return e.elements.every((x) => !ts.isSpreadElement(x) && !ts.isOmittedExpression(x) && part(x));
    return false;
  };
  // A new object holding objects the caller already holds (design/w1g-opaque-handed.md, 2026-11-01): `g({ data: r.data,
  // at: new Date(), tags: [] })`. The skeleton is the literal's shape with each part written by its kind, and with the
  // handed value it names every identity of the handed graph (which object is new, which is whose), so a new part and an
  // existing part of equal value are two terms, and one object in two slots is the value convention's, as for two
  // arguments. A part is:
  //   V        a leaf: a primitive, a function, an any value, a promise (no identity of its own, or its own handle);
  //   E        an existing object (identityOf: a parameter, a member read, an outside answer, `this`, an alias of one),
  //            named by its value as when it is handed alone;
  //   { ... }  a literal written in place, read part by part;
  //   new(t)   a new object made in place whose inner identities its text and its value fix: an element-keeping copy
  //            (`slice`, `filter`, `concat`, ...: its elements are the source's), `map` or `flatMap` with an inline
  //            callback that calls nothing, `JSON.parse`, `structuredClone`, `Object.entries` and the rest of the fresh
  //            calls, `new` of a library class; t is its text (a same-file callee inside could change what it makes);
  //   site(k)  a name bound once to a new object made in no loop (namedSite), numbered as handed_fresh numbers sites, whose
  //            own interior holds no named part (so two named parts are one object exactly when they are one site).
  // Every part sits at a key the text fixes (no computed or repeated key, no hole), so the value holds it at its path. A
  // spread copies its source's fields, each an existing object or a leaf (its source is existing or holds no object):
  // allowed before every new part, which then keeps its key (a later key wins) or its place counted from the end; a
  // spread after a new part may replace it, refused. null when a part is none of these, `bad` naming it
  const FIXED_COPIES = new Set(['slice', 'filter', 'concat', 'flat', 'toSorted', 'toReversed', 'toSpliced', 'with', 'split']);
  const callsNothing = (f) => { let hit = false; const w = (x) => { if (hit) return; if (ts.isCallExpression(x) || ts.isNewExpression(x) || ts.isTaggedTemplateExpression(x)) { hit = true; return; } ts.forEachChild(x, w); }; w(f.body); return !hit; };
  const fixedFresh = (x) => {
    if (ts.isNewExpression(x)) { let d = null; try { d = checker.getResolvedSignature(x)?.declaration ?? null; } catch { /* none */ } const dsf = d?.getSourceFile?.(); return !!dsf && dsf.hasNoDefaultLib; } // a library class
    if (!ts.isCallExpression(x)) return false;
    const f = x.expression, text = f.getText(sf);
    if (FRESH_CALLS.has(text)) return !(text === 'Array.from' && x.arguments.length > 1);
    if (!ts.isPropertyAccessExpression(f)) return false;
    if (FIXED_COPIES.has(f.name.text)) return true;
    if (['map', 'flatMap'].includes(f.name.text)) { const cb = x.arguments[0]; return !!cb && (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb)) && callsNothing(cb); }
    return false;
  };
  // `new C(...)` of a class another module declares (an import resolved to another file, a declaration file's class, an
  // unresolved import): the outside constructor's object. What it holds inside is the outside's function of the world and
  // of the arguments, and the constructor is an effect call that hands each argument through handedArg (its identity
  // term: an existing object, a fresh copy, a named site), so the value of the `new` names every identity inside it. Its
  // part is the class, named by the binding it denotes (common.mjs importIdentity), not by its text. A class of this file
  // (its constructor is this program's), a library class (fixedFresh) and a constructor read without its world are not
  // this form. tests/break.mjs outside-new-parts refuses it again (pair handed_outside_new)
  const outsideClassNew = (x) => {
    if (!ts.isNewExpression(x) || broken('outside-new-parts')) return null;
    const c = x.expression;
    if (!ts.isIdentifier(c) || !isEffectCall(x) || quietCall(x)) return null;
    const o = originOf(checker, c, sf, currentUnit?.node ?? null);
    if (o.kind !== 'import' && o.kind !== 'other') return null;
    const decl = classDeclOf(c);
    if (decl && (decl.getSourceFile() === sf || decl.getSourceFile().hasNoDefaultLib)) return null;
    return `new ${JSON.stringify(importIdentity(checker, c) ?? `${o.kind}:${c.text}`)}`;
  };
  const mixedTree = (e, bad = {}, inner = false) => {
    while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isSatisfiesExpression(e)) e = e.expression;
    if (!ts.isObjectLiteralExpression(e) && !ts.isArrayLiteralExpression(e)) { if (fixedFresh(e)) return `new(${e.getText(sf)})`; const nw = outsideClassNew(e); if (nw) return nw; bad.part = e; bad.why = 'a new object whose inner identities this reading does not fix'; return null; }
    const keys = new Set(); let hasNew = false; const spreads = [];
    const part = (v) => {
      let x = v; while (ts.isParenthesizedExpression(x) || ts.isAsExpression(x) || ts.isSatisfiesExpression(x) || ts.isNonNullExpression(x)) x = x.expression;
      if (ts.isObjectLiteralExpression(x) || ts.isArrayLiteralExpression(x)) { hasNew = true; return mixedTree(x, bad, inner); }
      const t = typeOf(x);
      if (!t || primT(t) || isAny(t) || (isCallable(t) && !isAny(t)) || nonNull(t).every((y) => isPromiseT(y))) return 'V'; // its value is the handed value's at this path
      const id = identityOf(x);
      if (id.kind === 'existing') return 'E';
      if (id.kind === 'fresh' && id.site === x) { if (fixedFresh(x)) { hasNew = true; return `new(${x.getText(sf)})`; } { const nw = outsideClassNew(x); if (nw) { hasNew = true; return nw; } } bad.part = x; bad.why = `\`${x.getText(sf).slice(0, 40)}\`, a new object whose inner identities this reading does not fix`; return null; }
      if (id.kind === 'fresh' && !inner && namedSite(x)) { // a name of the unit holding a new object: its site
        const site = namedSite(x);
        if (!(partsPrim(madeT(site)) || freshTree(site) || mixedTree(site, bad, true) !== null)) { bad.part = x; bad.why ??= `\`${x.getText(sf).slice(0, 40)}\`, a new object holding a named one`; return null; }
        if (!handedSites.has(site)) handedSites.set(site, handedSites.size);
        hasNew = true; return `site(${handedSites.get(site)})`;
      }
      bad.part = x; bad.why = id.kind === 'fresh' ? `\`${x.getText(sf).slice(0, 40)}\`, a new object a name holds` : id.why;
      return null;
    };
    const out = [];
    if (ts.isObjectLiteralExpression(e)) {
      for (const m of e.properties) {
        if (ts.isSpreadAssignment(m)) { if (hasNew) { bad.part = m.expression; bad.why = 'a spread after a new part (it may replace it)'; return null; } spreads.push(m.expression); out.push('...E'); continue; }
        const key = (ts.isPropertyAssignment(m) || ts.isShorthandPropertyAssignment(m)) && !ts.isComputedPropertyName(m.name) ? m.name.getText(sf) : null;
        if (key === null || keys.has(key)) { bad.part = m; bad.why = 'a computed or repeated key, or an accessor'; return null; }
        keys.add(key);
        const s = part(ts.isPropertyAssignment(m) ? m.initializer : m.name);
        if (s === null) return null;
        out.push(`${key}: ${s}`);
      }
    } else {
      for (const x of e.elements) {
        if (ts.isSpreadElement(x)) { if (hasNew) { bad.part = x.expression; bad.why = 'a spread after a new part (its place is not fixed)'; return null; } spreads.push(x.expression); out.push('...E'); continue; }
        if (ts.isOmittedExpression(x)) { bad.part = x; bad.why = 'a hole'; return null; }
        const s = part(x);
        if (s === null) return null;
        out.push(s);
      }
    }
    if (spreads.length) { // a spread's fields are existing objects or leaves; every new part comes after the last spread (a later key wins; a later element sits at a place counted from the end)
      for (const sp of spreads) { const id = identityOf(sp); if (!(id.kind === 'existing' || partsPrim(typeOf(sp)))) { bad.part = sp; bad.why = `a spread of \`${sp.getText(sf).slice(0, 40)}\`, which may hold new objects`; return null; } }
    }
    return ts.isObjectLiteralExpression(e) ? `{ ${out.join(', ')} }` : `[ ${out.join(', ')} ]`;
  };
  function handedArg(a, code, d) {
    const t = typeOf(a);
    if (!t || primT(t) || (isCallable(t) && !isAny(t)) || isAny(t) || nonNull(t).every((y) => isPromiseT(y))) return code; // no identity, a function value (its code and cells), an opaque value or a promise (its own handle)
    const id = identityOf(a);
    if (id.kind === 'existing') return code;
    // a same-file call's result: which object it is (new, or one of the caller's) is fixed by the code the callee reaches
    // and its arguments, so it is handed keyed by that code and named by its call site (design/w1g-opaque-handed.md;
    // amendment A3: a changed callee is another term)
    if (id.kind === 'unknown' && id.call) {
      let decl = null; try { decl = checker.getResolvedSignature(id.call)?.declaration ?? null; } catch { decl = null; }
      if (decl && decl.getSourceFile() === sf && siteOnce(id.call)) {
        if (!handedSites.has(id.call)) handedSites.set(id.call, handedSites.size);
        gradedStep('copied-argument', a, 'handed_call', [code.slice(0, 80)]);
        return `${external(`handed_call_${broken('handed-call') ? 'unkeyed' : createHash('sha1').update(reachOf.keyText(decl)).digest('hex').slice(0, 16)}_${mangle(d)}`, [d, 'int'], d)}(${code}, ${handedSites.get(id.call)})`;
      }
    }
    if (id.kind === 'unknown') fail(a, `copied-argument: this call may write or keep the object it is handed, and its argument is ${id.why}; bind it to a name of one kind (a parameter, or a new literal or copy) first`);
    const bad = {};
    const skeleton = partsPrim(madeT(id.site)) || freshTree(id.site) ? null : mixedTree(id.site, bad);
    if (!partsPrim(madeT(id.site)) && !freshTree(id.site) && skeleton === null) fail(a, `copied-argument: a new object holding objects is handed to a call that may write or keep it, and ${bad.why ? `its part ${bad.part && ts.isExpression(bad.part) ? `\`${bad.part.getText(sf).slice(0, 40)}\` is ` : 'is '}${bad.why}` : 'this reading does not hold the identities inside it'}: hand the objects themselves, or a literal of them`);
    const body = currentUnit?.fn?.body ?? currentUnit?.node?.body;
    for (let p = id.site.parent; p && p !== body; p = p.parent) {
      if (ts.isFunctionLike(p)) break;
      const within = (y) => !!y && y.pos <= id.site.pos && id.site.end <= y.end;
      if (ts.isIterationStatement(p, false) && (within(p.statement) || (ts.isForStatement(p) && (within(p.condition) || within(p.incrementor))) || ((ts.isWhileStatement(p) || ts.isDoStatement(p)) && within(p.expression)))) fail(a, 'copied-argument: a new object made in a loop is handed to a call that may keep it; every pass makes another object, which this reading does not count: make it outside the loop, or hand its primitive fields');
    }
    if (!handedSites.has(id.site)) handedSites.set(id.site, handedSites.size);
    if (skeleton !== null) gradedStep('copied-argument', a, `handed_fresh_${skeleton}`, [code.slice(0, 80)]);
    const shape = skeleton !== null && !broken('handed-skeleton') ? `_${createHash('sha1').update(skeleton).digest('hex').slice(0, 16)}` : ''; // which parts are new and which existing: one more handed function per skeleton (tests/break.mjs handed-skeleton drops it)
    return `${external(`handed_fresh${shape}_${mangle(d)}`, [d, 'int'], d)}(${code}, ${handedSites.get(id.site)})`;
  }
  // The key order of a record handed to an outside call (design/handed-key-order.md). The outside reads an object's own
  // keys in property order (ECMA-262 10.1.11: array indexes ascending, then creation order): JSON.stringify writes them in
  // it, a library walks them. A record datatype forgets that order, so `g({ a: x, b: y })` and `g({ b: y, a: x })` handed
  // the outside one term. A handed value holding a record is now read with its order beside it:
  // - an object the unit did not build (a parameter, a field, an outside call's answer, a module value) is handed as
  //   itself: its order is its own, the same object on both sides (`own`);
  // - a tree the unit builds where it hands it (literals, a const local a literal initialises whose every use keeps its
  //   keys) is handed as `key_order_<T>(v, sig)`, sig its keys in property order, nested parts included;
  // - anything else (a record a same-file call or a class of the file builds, a choice of two orders, an object a write
  //   reordered) is refused (key-order): two orders would read alike.
  // An `own` object stays own only while no code of the unit (or of a same-file function it calls) stores a record it
  // built, adds a key (an optional field written) or deletes one in an object of a type the handed value can reach.
  const libraryOwned = (t) => { const sym = t.getSymbol?.(); const ds = sym?.declarations ?? []; return !!sym && !!(sym.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.Class)) && ds.length > 0 && ds.every((d) => d.getSourceFile().hasNoDefaultLib); }; // a built-in (RegExp, Date, Error, URL): the engine makes its own keys, in its order
  const orderRecord = (t) => !libraryOwned(t) && !!(t.flags & (TF.Object | TF.Intersection)) && !isAny(t) && !isArrayLike(checker, t) && !isCallable(t) && !isMapT(t) && !isSetT(t) && !isPromiseT(t) && checker.getPropertiesOfType(t).some((p) => !(p.flags & (ts.SymbolFlags.Method | ts.SymbolFlags.GetAccessor | ts.SymbolFlags.SetAccessor)));
  const orderBearing = (t, depth = 0, seen = new Set()) => { // may a value of type t hold a record (through arrays, tuples, Map and Set items, dictionary values, fields)?
    if (!t || isAny(t) || depth > 6 || seen.has(t)) return false;
    seen.add(t);
    if (t.flags & TF.Union) return t.types.some((x) => orderBearing(x, depth, seen));
    if (primT(t) || isCallable(t) || isPromiseT(t)) return false;
    if (orderRecord(t)) return true;
    const inner = [...(checker.getTypeArguments?.(t) ?? []), ...[ts.IndexKind.String, ts.IndexKind.Number].map((k) => checker.getIndexTypeOfType(t, k)).filter(Boolean)];
    return inner.some((x) => orderBearing(x, depth + 1, seen));
  };
  const literalKey = (m) => { // a member's own key as ToPropertyKey gives it, or null (a computed or private name)
    const nm = m.name;
    if (ts.isIdentifier(nm) || ts.isStringLiteral(nm) || ts.isNoSubstitutionTemplateLiteral(nm)) return nm.text;
    if (ts.isNumericLiteral(nm) && !Number.isNaN(Number(nm.text))) return String(Number(nm.text));
    return null;
  };
  const isIndexKey = (k) => /^(0|[1-9][0-9]*)$/.test(k) && Number(k) < 4294967295;
  const OWN = { k: 'own' }, NONE = { k: 'none' };
  const orderWhy = (why) => ({ k: 'why', why });
  const unwrapE = (e) => { while (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e) || ts.isSatisfiesExpression(e) || ts.isTypeAssertionExpression(e)) e = e.expression; return e; };
  const assignOp = (k) => k >= K.FirstAssignment && k <= K.LastAssignment;
  // a const local a literal tree initialises keeps its keys when every use reads it, writes a field of a primitive value the
  // literal made, hands it to an outside call, enumerates or spreads it, or returns it; a delete, a store into another
  // object, an alias or a same-file call may reorder or rebuild it
  function keptKeys(sym, d, tree, body) {
    const subTree = (path) => { let cur = tree; for (const k of path) { if (!cur || cur.k !== 'obj') return null; const hit = cur.keys.find(([n]) => n === k); cur = hit ? hit[1] : null; } return cur; };
    const cls = sameFileClassOf(typeOf(d.name));
    let ok = true;
    const use = (x) => {
      let top = x; const path = [];
      for (;;) { const p = top.parent; if (p && (ts.isParenthesizedExpression(p) || ts.isNonNullExpression(p) || ts.isAsExpression(p) || ts.isSatisfiesExpression(p))) { top = p; continue; } if (p && ts.isPropertyAccessExpression(p) && p.expression === top && !ts.isPrivateIdentifier(p.name)) { path.push(p.name.text); top = p; continue; } if (p && ts.isElementAccessExpression(p) && p.expression === top) { const a = unwrapE(p.argumentExpression); path.push(ts.isStringLiteralLike(a) || ts.isNumericLiteral(a) ? String(ts.isNumericLiteral(a) ? Number(a.text) : a.text) : null); top = p; continue; } break; }
      const p = top.parent;
      if (!p) return false;
      if (path.length) {
        if (ts.isDeleteExpression(p)) return false;
        if ((ts.isBinaryExpression(p) && p.left === top && assignOp(p.operatorToken.kind)) || ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && [K.PlusPlusToken, K.MinusMinusToken].includes(p.operator))) { // a write: of a key the tree made, holding a primitive, keeps its place
          if (path.includes(null)) return false;
          const owner = subTree(path.slice(0, -1));
          return !!owner && owner.k === 'obj' && owner.keys.some(([n]) => n === path[path.length - 1]) && primT(typeOf(top));
        }
        if (ts.isCallExpression(p) && p.expression === top) { // a method runs with `this` the object: one of its own class that reorders nothing keeps the keys
          if (!(cls && path.length === 1 && path[0] !== null)) return false;
          const m = fns.get(`${cls.name?.text}.${path[0]}`);
          return !!m && !reorderedTypes(m.fn ?? m.node).some((t) => typeReachesT(typeOf(d.name), t));
        }
        if (!primT(typeOf(top)) && !keptPart(top)) return false; // a part of it, an object, handed on: the same test for the part
        return true;
      }
      return keptPart(top);
    };
    const keptPart = (x) => { // x is the local or a part of it: kept by a read, a test, an outside call, a spread copy, an enumeration, a return
      const p = x.parent;
      if (!p) return false;
      if (ts.isPropertyAccessExpression(p) || ts.isElementAccessExpression(p)) return true;
      if (ts.isReturnStatement(p) || (ts.isArrowFunction(p) && p.body === x) || ts.isTypeOfExpression(p) || ts.isTypeQueryNode(p) || (ts.isPrefixUnaryExpression(p) && p.operator === K.ExclamationToken)) return true;
      if ((ts.isIfStatement(p) || ts.isConditionalExpression(p)) && (p.expression ?? p.condition) === x) return true;
      if (ts.isBinaryExpression(p) && [K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.EqualsEqualsToken, K.ExclamationEqualsToken].includes(p.operatorToken.kind)) return true;
      if (ts.isForInStatement(p) && p.expression === x) return true;
      if (ts.isSpreadAssignment(p)) return true; // `{ ...r }` copies its keys in its order: the copy's own order is read where it is handed
      if (ts.isCallExpression(p) && p.arguments.includes(x)) {
        const f = p.expression;
        if (ts.isPropertyAccessExpression(f) && ts.isIdentifier(f.expression) && f.expression.text === 'Object' && ['keys', 'values', 'entries'].includes(f.name.text) && originOf(checker, f.expression, sf, currentUnit?.node ?? null).kind === 'global') return true;
        if (sameFileCallUnit(p)) return false; // a same-file function may store it or add a key
        if (ts.isPropertyAccessExpression(f) && !isAny(typeOf(f.expression)) && (isArrayLike(checker, baseOf(typeOf(f.expression))) || isMapT(baseOf(typeOf(f.expression))) || isSetT(baseOf(typeOf(f.expression))))) return false; // stored into a container the unit holds
        if (ts.isIdentifier(f) && f.text === 'structuredClone') return true;
        return true; // an outside call: the order it is handed is read there; what the outside does with it is the world's
      }
      return false;
    };
    const walk = (x) => { if (!ok) return; if (ts.isIdentifier(x) && x !== d.name && checker.getSymbolAtLocation(x) === sym && !(x.parent && ts.isShorthandPropertyAssignment(x.parent) && x.parent.name === x && false) && !use(x)) ok = false; ts.forEachChild(x, walk); };
    walk(body);
    return ok;
  }
  // the order of a part `key` of a value whose order is `base` (e: the part's expression, for an own part's reading)
  function partOrder(base, k, e, opts) {
    if (base.k === 'own' || base.k === 'why' || base.k === 'needs') return base;
    if (base.k === 'none') return own(e, opts); // a part of a value that holds no record the unit built: the outside's or the receiver's own
    if (base.k === 'each') return base.of;
    if (base.k === 'obj') { const hit = k !== null && base.keys.find(([n]) => n === k); return hit ? hit[1] : orderWhy('a part of a built record read by a key this reading does not name'); }
    if (base.k === 'arr') { const plain = base.items.filter((x) => x.k !== 'spread'); return base.items.every((x) => x.k !== 'spread') && plain.length && plain.every((x) => sigText(x) === sigText(plain[0])) ? plain[0] : orderWhy('an element of a built array whose records differ in key order'); }
    return orderWhy(`\`${e.getText(sf).slice(0, 40)}\`, a part of a value this reading cannot name`);
  }
  const partKey = (e) => (ts.isPropertyAccessExpression(e) ? e.name.text : (ts.isStringLiteralLike(unwrapE(e.argumentExpression)) ? unwrapE(e.argumentExpression).text : null));
  // (lane w9dd) the result of a same-file call whose every return hands back a parameter, a path of named fields of one,
  // or a copy `{ ...x }` of either (`return p`, `return p.owner`, `return { ...p }`): the records it answers are the
  // caller's argument's, so the order is that argument's as the caller reads it (an own object as itself, a built record
  // with its order), down the same path. A callee that builds a record, writes or reorders what it is handed, rebinds the
  // parameter, or is handed no argument for it keeps the refusal (null) (tests/break.mjs callee-return-order)
  function calleeReturnOrder(call, opts, seen) {
    const u = sameFileCallUnit(call), fnNode = u?.fn ?? u?.node, body = fnNode?.body;
    if (!body || !fnNode.parameters || seen.has(fnNode) || call.arguments.some(ts.isSpreadElement)) return null;
    const params = [...fnNode.parameters];
    const outs = [];
    if (!ts.isBlock(body)) outs.push(body);
    else { let bare = false; const w = (n) => { if (bare || (n !== body && ts.isFunctionLike(n))) return; if (ts.isReturnStatement(n)) { if (n.expression) outs.push(n.expression); else bare = true; } ts.forEachChild(n, w); }; w(body); if (bare) return null; }
    if (!outs.length) return null;
    const syms = new Set(params.map((q) => (ts.isIdentifier(q.name) ? checker.getSymbolAtLocation(q.name) : null)).filter(Boolean));
    let rebound = false; const rb = (n) => { if (rebound) return; if (ts.isBinaryExpression(n) && assignOp(n.operatorToken.kind) && ts.isIdentifier(unwrapE(n.left)) && syms.has(checker.getSymbolAtLocation(unwrapE(n.left)))) rebound = true; ts.forEachChild(n, rb); }; rb(body);
    if (rebound) return null;
    if (reorderedTypes(fnNode).length) return null; // the callee writes or deletes a key of something (its own or what it is handed): the order it answers is not the argument's as handed
    seen.add(fnNode);
    try {
      let got = null;
      for (let x of outs) {
        x = unwrapE(x);
        if (ts.isObjectLiteralExpression(x) && x.properties.length === 1 && ts.isSpreadAssignment(x.properties[0])) x = unwrapE(x.properties[0].expression); // a copy keeps the source's order
        const path = [];
        while (ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x)) { const k = partKey(x); if (k === null || (ts.isPropertyAccessExpression(x) && ts.isPrivateIdentifier(x.name))) return null; path.unshift(x); x = unwrapE(x.expression); }
        if (!ts.isIdentifier(x)) return null;
        const i = params.findIndex((q) => ts.isIdentifier(q.name) && !q.dotDotDotToken && checker.getSymbolAtLocation(q.name) === checker.getSymbolAtLocation(x));
        if (i < 0 || i >= call.arguments.length) return null;
        let o = keyOrderOf(call.arguments[i], opts, seen);
        for (const p of path) o = partOrder(o, partKey(p), call, opts);
        if (o.k === 'why' || o.k === 'needs') return null;
        if (got && sigText(got) !== sigText(o)) return null; // two returns answering records of two orders
        got ??= o;
      }
      return got;
    } finally { seen.delete(fnNode); }
  }
  function keyOrderOf(e, opts = {}, seen = new Set()) {
    e = unwrapE(e);
    if (ts.isAwaitExpression(e)) { const x = unwrapE(e.expression); return ts.isCallExpression(x) && !sameFileCallUnit(x) ? OWN : keyOrderOf(x, opts, seen); }
    if (e.kind === K.ThisKeyword) return own(e, opts); // the receiver: an object the unit did not build (its type may be the class's `this` type)
    if (ts.isObjectLiteralExpression(e) && !e.properties.length) return { k: 'obj', keys: [] }; // `{}`: no key (its type names no field)
    const t = typeOf(e);
    if (!t || isAny(t) || !orderBearing(t)) return NONE;
    if (ts.isObjectLiteralExpression(e)) {
      const keys = [], subs = new Map(); let described = false, spreads = 0;
      for (const m of e.properties) {
        if (ts.isSpreadAssignment(m)) {
          const src = keyOrderOf(m.expression, opts, seen);
          if (src.k === 'why' || src.k === 'needs') return src;
          if (src.k === 'own' && e.properties.length === 1) return src; // `{ ...p }`: every own key of p in p's order, p's own order
          if (src.k === 'own') { described = true; keys.push(`...${spreads}`); subs.set(`...${spreads++}`, OWN); continue; } // the keys of an own object: the members are described in their order, the order a function of them
          if (src.k !== 'obj') return orderWhy(`a spread of \`${m.expression.getText(sf).slice(0, 40)}\`, whose keys this reading does not know`);
          for (const [k, s] of src.keys) { if (!subs.has(k) || described) keys.push(k); subs.set(k, s); }
          continue;
        }
        if (!(ts.isPropertyAssignment(m) || ts.isShorthandPropertyAssignment(m))) return orderWhy('a literal with a method or an accessor member');
        const k = literalKey(m);
        if (k === null) return orderWhy('a literal with a computed key');
        if (k === '__proto__' && ts.isPropertyAssignment(m)) return orderWhy('a literal that sets its prototype');
        const v = ts.isPropertyAssignment(m) ? m.initializer : m.name;
        const s = keyOrderOf(v, opts, seen);
        if (s.k === 'why' || s.k === 'needs') return s;
        if (!subs.has(k) || described) keys.push(k); // a repeated key keeps its first place (10.1.9) and takes the last value
        subs.set(k, s);
      }
      if (described) return { k: 'obj', described: true, keys: keys.map((k) => [k, subs.get(k)]) }; // the members in source order with an own object's keys among them: the order is a function of that text and the object
      const ordered = [...keys.filter(isIndexKey).sort((a, b) => Number(a) - Number(b)), ...keys.filter((k) => !isIndexKey(k))];
      return { k: 'obj', keys: ordered.map((k) => [k, subs.get(k)]) };
    }
    if (ts.isArrayLiteralExpression(e)) {
      const items = [];
      for (const x of e.elements) {
        if (ts.isOmittedExpression(x)) { items.push(NONE); continue; }
        const s = keyOrderOf(ts.isSpreadElement(x) ? x.expression : x, opts, seen);
        if (s.k === 'why' || s.k === 'needs') return s;
        if (ts.isSpreadElement(x)) { if (s.k === 'arr') items.push(...s.items); else items.push({ k: 'spread', of: s }); } else items.push(s);
      }
      return { k: 'arr', items };
    }
    if (ts.isIdentifier(e)) {
      const sym = checker.getSymbolAtLocation(e), d = sym?.valueDeclaration ?? sym?.declarations?.[0];
      if (!d) return own(e, opts);
      const body = currentUnit?.fn?.body ?? currentUnit?.node?.body;
      const local = body && d.getSourceFile() === sf && d.pos >= body.pos && d.end <= body.end;
      if (ts.isParameter(d) && opts.params?.has(d)) { const po = opts.params.get(d); return po ?? keyOrderOf(d.initializer, opts, seen); } // a callee's parameter read for its result (calleeKeyOrder): the caller's argument, or the default the callee makes
      if (!local || ts.isParameter(d) || ts.isBindingElement(d) || !ts.isVariableDeclaration(d) || ts.isForOfStatement(d.parent?.parent) || ts.isForInStatement(d.parent?.parent)) return own(e, opts);
      if (seen.has(d)) return orderWhy(`\`${e.text}\`, a name read while it is being read`);
      seen.add(d);
      let written = false; const w = (x) => { if (ts.isBinaryExpression(x) && assignOp(x.operatorToken.kind) && ts.isIdentifier(unwrapE(x.left)) && checker.getSymbolAtLocation(unwrapE(x.left)) === sym) written = true; ts.forEachChild(x, w); }; w(body);
      if (written || !d.initializer) return orderWhy(`\`${e.text}\`, a name written after its declaration`);
      const s = keyOrderOf(d.initializer, opts, seen);
      if (s.k === 'obj' || s.k === 'arr' || s.k === 'each') return keptKeys(sym, d, s, body) ? s : orderWhy(`\`${e.text}\`, a record the unit builds and then passes, stores, aliases or reorders`);
      return s;
    }
    if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) return partOrder(keyOrderOf(e.expression, opts, seen), partKey(e), e, opts);
    if (ts.isConditionalExpression(e) || (ts.isBinaryExpression(e) && [K.QuestionQuestionToken, K.BarBarToken, K.AmpersandAmpersandToken].includes(e.operatorToken.kind))) {
      if (opts.pick?.has(e)) return keyOrderOf(opts.pick.get(e) ? e.whenTrue : e.whenFalse, opts, seen); // a choice the order term decides (keyOrderTop)
      const a = keyOrderOf(ts.isConditionalExpression(e) ? e.whenTrue : e.left, opts, seen), b = keyOrderOf(ts.isConditionalExpression(e) ? e.whenFalse : e.right, opts, seen);
      if (a.k === 'why' || a.k === 'needs') return a; if (b.k === 'why' || b.k === 'needs') return b;
      const nullish = (x) => { x = unwrapE(x); return x.kind === K.NullKeyword || (ts.isIdentifier(x) && x.text === 'undefined'); };
      const [ae, be] = ts.isConditionalExpression(e) ? [e.whenTrue, e.whenFalse] : [e.left, e.right];
      if (a.k === 'none' && b.k === 'obj' && nullish(ae)) return !b.keys.length ? b : ts.isConditionalExpression(e) && plainTest(e.condition) && !opts.noChoice ? { k: 'needs', c: e } : orderWhy('a choice between a record and no record'); // a spread of nothing adds no key: one order only when the other branch adds none either
      if (b.k === 'none' && a.k === 'obj' && nullish(be)) return !a.keys.length ? a : ts.isConditionalExpression(e) && plainTest(e.condition) && !opts.noChoice ? { k: 'needs', c: e } : orderWhy('a choice between a record and no record');
      if (a.k === 'none') return b; if (b.k === 'none') return a;
      if (sigText(a) === sigText(b)) return a;
      return ts.isConditionalExpression(e) && plainTest(e.condition) && !opts.noChoice ? { k: 'needs', c: e } : orderWhy('a choice between records of different key orders'); // two orders: the order term chooses as the value does
    }
    if (ts.isCallExpression(e)) {
      const f = e.expression, text = f.getText(sf);
      if (sameFileCallUnit(e) && !broken('callee-return-order')) { const r = calleeReturnOrder(e, opts, seen); if (r) return r; }
      if (sameFileCallUnit(e) || (ts.isIdentifier(f) && originOf(checker, f, sf, currentUnit?.node ?? null).kind === 'unit')) { const r = calleeKeyOrder(e, opts, seen); if (r) return r; return orderWhy(`the result of the same-file call \`${text.slice(0, 40)}\`, a record it builds in an order this reading does not hold`); }
      if (text === 'structuredClone' && e.arguments.length >= 1) return keyOrderOf(e.arguments[0], opts, seen); // a copy keeps the source's order
      if (ts.isPropertyAccessExpression(f) && !isAny(typeOf(f.expression)) && isArrayLike(checker, baseOf(typeOf(f.expression)))) {
        const m = f.name.text;
        if (['slice', 'filter', 'concat', 'toSorted', 'toReversed', 'find', 'findLast', 'at', 'pop', 'shift', 'reverse', 'sort'].includes(m) && e.arguments.every((a) => !orderBearing(typeOf(a)))) { const r = keyOrderOf(f.expression, opts, seen); return r.k === 'own' || r.k === 'why' || r.k === 'needs' ? r : orderWhy(`\`${text.slice(0, 40)}\` of a built array`); } // its elements are the receiver's own
        if (m === 'map' && e.arguments.length >= 1 && ts.isArrowFunction(e.arguments[0])) { // each element is the callback's value: a tree it builds has one order for every element
          const cb = e.arguments[0];
          const out = ts.isBlock(cb.body) ? (cb.body.statements.length === 1 && ts.isReturnStatement(cb.body.statements[0]) ? cb.body.statements[0].expression : null) : cb.body;
          if (out) { const r = keyOrderOf(out, { ...opts, noChoice: true }, seen); if (r.k === 'why') return r; if (r.k !== 'needs') return { k: 'each', of: r }; }
        }
        return orderWhy(`the result of \`${text.slice(0, 40)}\`, which may build records`);
      }
      if (ts.isPropertyAccessExpression(f) && !isAny(typeOf(f.expression)) && (isMapT(baseOf(typeOf(f.expression))) || isSetT(baseOf(typeOf(f.expression))) || primT(typeOf(f.expression)))) { const r = keyOrderOf(f.expression, opts, seen); return r.k === 'own' ? r : orderWhy(`the result of \`${text.slice(0, 40)}\` on a built value`); }
      return own(e, opts); // an outside call's answer: the object the outside gave, in its own order
    }
    if (ts.isNewExpression(e)) {
      const c = e.expression; const decl = ts.isIdentifier(c) ? classDeclOf(c) : null;
      if (decl && decl.getSourceFile() === sf) { const keys = ts.isClassDeclaration(decl) || ts.isClassExpression(decl) ? classKeyOrder(decl) : null; return keys ? { k: 'obj', keys: keys.map((k) => [k, NONE]) } : orderWhy(`a \`new ${c.getText(sf).slice(0, 30)}\`, whose constructor makes its keys in an order this reading does not hold`); }
      return own(e, opts); // an outside class: the instance the outside's constructor made
    }
    return orderWhy(`\`${e.getText(sf).slice(0, 40)}\`, a value whose records this reading cannot name`);
  }
  // The result of a same-file call `f(a, b)` or `this.m(a)`: the record its body returns, in the order the body builds
  // it (design/w9cu-language-coverage.md, 7). Read in the callee (currentUnit the callee), every return giving one order
  // (a choice is not resolved there: its test is the callee's), each plain parameter standing for the caller's argument,
  // read in the caller; `this` is the caller's receiver (a this-call). An own part read in the callee is the caller's
  // own object only where the caller reorders nothing its type reaches before the hand (own, in the caller). null where
  // this reading does not apply: a this-call a subclass may replace, a call through `.call`/`.apply`, a generator, a
  // callee being read already, a destructured or rest parameter handed a record the caller built. A changed callee is
  // another term besides (copied-argument's handed_call names the result by the code its callee reaches), so this reading
  // admits; tests/break.mjs callee-result-order refuses the result again (pair key_order_callee_result: no theorem)
  function calleeKeyOrder(e, opts, seen) {
    const f = e.expression;
    if (!(ts.isIdentifier(f) || (ts.isPropertyAccessExpression(f) && f.expression.kind === K.ThisKeyword && !thisRequest(currentUnit, f.name.text)))) return null;
    const cu = sameFileCallUnit(e); const fn = cu?.fn ?? cu?.node;
    if (!fn || !fn.body || fn.asteriskToken || seen.has(fn) || broken('callee-result-order')) return null;
    const params = new Map();
    for (const [i, p] of (fn.parameters ?? []).entries()) {
      const a = e.arguments[i];
      const ao = a && !ts.isSpreadElement(a) ? keyOrderOf(a, opts, seen) : a ? orderWhy('a spread argument of a same-file call whose result is handed') : NONE;
      if (ao.k === 'why' || ao.k === 'needs') return ao.k === 'why' ? ao : orderWhy(`\`${a.getText(sf).slice(0, 40)}\`, a choice of orders handed to a same-file call whose result is handed`);
      if (!a && p.initializer) { params.set(p, null); continue; } // a default: read in the callee
      if ((!ts.isIdentifier(p.name) || p.dotDotDotToken) && ao.k !== 'none' && ao.k !== 'own') return orderWhy(`a record handed to the destructured or rest parameter of \`${f.getText(sf).slice(0, 40)}\`, whose result is handed`);
      if (ts.isIdentifier(p.name)) params.set(p, ao);
    }
    const rets = [];
    if (!ts.isBlock(fn.body)) rets.push(fn.body);
    else { const w = (x) => { if (ts.isFunctionLike(x) || ts.isClassLike(x)) return; if (ts.isReturnStatement(x)) rets.push(x.expression ?? null); ts.forEachChild(x, w); }; w(fn.body); }
    const saved = currentUnit; currentUnit = cu;
    const inner = new Set([...seen, fn]);
    let out = null;
    try {
      for (const r of rets) {
        const o = r ? keyOrderOf(r, { ...opts, noChoice: true, at: opts.at ?? e, pick: undefined, params }, inner) : NONE; // the hand is the caller's: every reordering in the callee runs before it
        if (o.k === 'why') return o;
        if (o.k === 'needs') return orderWhy(`the result of the same-file call \`${f.getText(sf).slice(0, 40)}\`, whose key order depends on a choice in its body`);
        if (o.k === 'none') continue; // no record (absent, a primitive, an any value): handed bare whatever the order beside it, as a choice reads it
        if (out !== null && sigText(out) !== sigText(o)) return orderWhy(`the result of the same-file call \`${f.getText(sf).slice(0, 40)}\`, whose returns build records of different key orders`);
        out = o;
      }
    } finally { currentUnit = saved; }
    out ??= NONE;
    if (sigText(out).includes('*')) { const o = own(e, opts); if (o.k === 'why') return o; } // an own part inside: the caller's own test, at the hand
    return out.k === 'own' ? OWN : out;
  }
  // the declaration a `new C(...)` constructs: an imported name is the binding it denotes (its import specifier, the
  // first declaration of the alias, is in this file but declares no class), so an imported class is another module's
  // and its instance the outside's own object (own); an unresolved import has none. tests/break.mjs import-new-class
  // takes the alias's own first declaration again (pair key_order_imported_class)
  function classDeclOf(c) {
    let sym = checker.getSymbolAtLocation(c);
    if (sym && sym.flags & ts.SymbolFlags.Alias && !broken('import-new-class')) { try { sym = checker.getAliasedSymbol(sym); } catch { return null; } }
    return sym?.valueDeclaration ?? sym?.declarations?.[0] ?? null;
  }
  // the own keys a `new C(...)` of a class of this file makes, in creation order, when its text fixes them: no base class,
  // fields of primitive types, the parameter properties and the initialised fields in the order the file's emit stores
  // them (common.mjs classFieldsDefine: under define every declared field first, then the parameter properties; else the
  // parameter properties, then the initialised fields), then each unconditional `this.f = v` statement at the top of the
  // constructor's body; any other write of a key the instance has not made yet, or a body that hands `this` on, is null
  function classKeyOrder(decl) {
    if (decl.heritageClauses?.some((h) => h.token === K.ExtendsKeyword)) return null;
    const define = classFieldsDefine(given.program.getCompilerOptions());
    const ctor = decl.members.find((m) => ts.isConstructorDeclaration(m) && m.body);
    const paramProps = (ctor?.parameters ?? []).filter((q) => ts.getModifiers?.(q)?.some((md) => [K.PublicKeyword, K.PrivateKeyword, K.ProtectedKeyword, K.ReadonlyKeyword].includes(md.kind)) && ts.isIdentifier(q.name)).map((q) => q.name.text);
    const fields = decl.members.filter((m) => ts.isPropertyDeclaration(m) && !ts.getModifiers?.(m)?.some((md) => md.kind === K.StaticKeyword || md.kind === K.DeclareKeyword) && ts.isIdentifier(m.name));
    if (fields.some((m) => orderBearing(typeOf(m.name))) || (ctor?.parameters ?? []).some((q) => ts.isIdentifier(q.name) && paramProps.includes(q.name.text) && orderBearing(typeOf(q.name)))) return null; // a field holding a record: its own order is another's
    const keys = define ? [...fields.map((m) => m.name.text), ...paramProps] : [...paramProps, ...fields.filter((m) => m.initializer).map((m) => m.name.text)];
    const made = (k) => { if (!keys.includes(k)) keys.push(k); };
    let ok = true;
    const thisWrites = (n, top) => { if (!ok) return; if (ts.isBinaryExpression(n) && assignOp(n.operatorToken.kind) && ts.isPropertyAccessExpression(unwrapE(n.left)) && unwrapE(n.left).expression.kind === K.ThisKeyword && !keys.includes(unwrapE(n.left).name.text)) { if (top) made(unwrapE(n.left).name.text); else ok = false; } if (n.kind === K.ThisKeyword && !(n.parent && ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n)) ok = false; if (ts.isElementAccessExpression(n) && n.expression.kind === K.ThisKeyword) ok = false; if (ts.isDeleteExpression(n)) ok = false; ts.forEachChild(n, (c) => thisWrites(c, false)); };
    for (const st of ctor?.body?.statements ?? []) {
      const top = ts.isExpressionStatement(st) && ts.isBinaryExpression(st.expression) && st.expression.operatorToken.kind === K.EqualsToken;
      if (top) { thisWrites(st.expression.right, false); const l = unwrapE(st.expression.left); if (ts.isPropertyAccessExpression(l) && l.expression.kind === K.ThisKeyword) made(l.name.text); else thisWrites(st.expression.left, false); }
      else thisWrites(st, false);
      if (!ok) return null;
      if (ts.isExpressionStatement(st) && ts.isCallExpression(st.expression) && st.expression.expression.kind === K.SuperKeyword) return null;
    }
    return keys;
  }
  // a test of names the unit never rebinds (a const, a parameter it does not assign), negated or compared with a
  // literal: evaluated again where the record is handed, it gives what it gave where the record was built
  function plainTest(c) {
    c = unwrapE(c);
    const body = currentUnit?.fn?.body ?? currentUnit?.node?.body;
    const fixed = (id) => { const sym = checker.getSymbolAtLocation(id); const d = sym?.valueDeclaration; if (!d) return false; if (ts.isVariableDeclaration(d)) return !!(ts.getCombinedNodeFlags(d) & ts.NodeFlags.Const); if (!ts.isParameter(d) || !body) return false; let w = false; const go = (x) => { if (ts.isBinaryExpression(x) && assignOp(x.operatorToken.kind) && ts.isIdentifier(unwrapE(x.left)) && checker.getSymbolAtLocation(unwrapE(x.left)) === sym) w = true; ts.forEachChild(x, go); }; go(body); return !w; };
    const lit = (x) => { x = unwrapE(x); return ts.isStringLiteralLike(x) || ts.isNumericLiteral(x) || [K.NullKeyword, K.TrueKeyword, K.FalseKeyword].includes(x.kind) || (ts.isIdentifier(x) && x.text === 'undefined'); };
    if (ts.isIdentifier(c)) return fixed(c);
    if (ts.isPrefixUnaryExpression(c) && c.operator === K.ExclamationToken) return plainTest(c.operand);
    if (ts.isBinaryExpression(c) && [K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.EqualsEqualsToken, K.ExclamationEqualsToken].includes(c.operatorToken.kind)) return (ts.isIdentifier(unwrapE(c.left)) && fixed(unwrapE(c.left)) && lit(c.right)) || (ts.isIdentifier(unwrapE(c.right)) && fixed(unwrapE(c.right)) && lit(c.left));
    return false;
  }
  // the order of a handed argument, its choices resolved: a choice between two orders (at most three per argument) is
  // read once per branch and becomes { k: 'cond' }, which orderCode writes as the value's own test
  function keyOrderTop(x, opts = {}, pick = new Map()) {
    const r = keyOrderOf(x, { ...opts, pick });
    if (r.k !== 'needs') return r;
    if (pick.size >= 3) return orderWhy('a record whose key order depends on more than three choices');
    const a = keyOrderTop(x, opts, new Map([...pick, [r.c, true]])), b = keyOrderTop(x, opts, new Map([...pick, [r.c, false]]));
    if (a.k === 'why') return a; if (b.k === 'why') return b;
    return { k: 'cond', c: r.c, a, b };
  }
  const orderCode = (o) => (o.k === 'cond' ? `(if ${outerParens(truthy(o.c.condition))} then ${orderCode(o.a)} else ${orderCode(o.b)})` : strEsc(o.k === 'own' || o.k === 'none' ? '*' : sigText(o)));
  const sigText = (s) => s.k === 'none' ? '' : s.k === 'own' ? '*' : s.k === 'spread' ? `...${sigText(s.of)}` : s.k === 'obj' ? `${s.described ? '~' : ''}{${s.keys.map(([k, x]) => (s.described && /^\.\.\.\d+$/.test(k) ? '...*' : JSON.stringify(k) + (x.k === 'none' ? '' : `:${sigText(x)}`))).join(',')}}` : s.k === 'arr' ? `[${s.items.map(sigText).join(',')}]` : s.k === 'each' ? `[*${sigText(s.of)}]` : '?';
  // the record types the code of fn (and of the same-file functions it calls) may reorder: a record it built stored into
  // another object, an optional key written, a key deleted, an object handed to Object.assign
  const reorderMemo = new Map();
  function reorderedTypes(fnNode, visiting = new Set()) {
    if (!fnNode) return [];
    if (reorderMemo.has(fnNode)) return reorderMemo.get(fnNode);
    if (visiting.has(fnNode)) return [];
    visiting.add(fnNode);
    const out = []; const at = (t, node) => out.push({ t, node }); // each reordering with where it runs
    const built = (v) => { const o = keyOrderOf(v, { bare: true }); return o.k !== 'none' && o.k !== 'own'; };
    const optionalKey = (pa) => { const bt = typeOf(pa.expression); if (!bt || isAny(bt)) return false; return nonNull(bt).some((x) => orderRecord(x) && (() => { const p = checker.getPropertyOfType(x, pa.name.text); return !p || !!(p.flags & ts.SymbolFlags.Optional); })()); };
    const w = (n) => {
      if (ts.isBinaryExpression(n) && assignOp(n.operatorToken.kind)) {
        const l = unwrapE(n.left);
        if ((ts.isPropertyAccessExpression(l) || ts.isElementAccessExpression(l)) && orderBearing(typeOf(n.right)) && built(n.right)) at(typeOf(n.right), n);
        if (ts.isPropertyAccessExpression(l) && optionalKey(l)) at(typeOf(l.expression), n);
        if (ts.isElementAccessExpression(l) && nonNull(typeOf(l.expression)).some(orderRecord)) at(typeOf(l.expression), n);
      }
      if (ts.isDeleteExpression(n)) { const x = unwrapE(n.expression); if ((ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x)) && nonNull(typeOf(x.expression)).some(orderRecord)) at(typeOf(x.expression), n); }
      if (ts.isCallExpression(n) || ts.isNewExpression(n)) {
        const f = n.expression;
        const callee = ts.isCallExpression(n) ? sameFileCallUnit(n) : null;
        if (callee) { const cf = callee.fn ?? callee.node; for (const en of reorderedTypes(cf, visiting)) at(en.t, n); for (const a of n.arguments ?? []) if (orderBearing(typeOf(a)) && built(a)) at(typeOf(a), n); } // a callee's reordering happens at its call
        else if (ts.isNewExpression(n) && ts.isIdentifier(f) && (checker.getSymbolAtLocation(f)?.valueDeclaration?.getSourceFile?.() === sf)) { for (const a of n.arguments ?? []) if (orderBearing(typeOf(a)) && built(a)) at(typeOf(a), n); }
        else if (ts.isPropertyAccessExpression(f) && !isAny(typeOf(f.expression)) && (isArrayLike(checker, baseOf(typeOf(f.expression))) || isMapT(baseOf(typeOf(f.expression))) || isSetT(baseOf(typeOf(f.expression))))) { for (const a of n.arguments ?? []) if (!ts.isFunctionLike(a) && orderBearing(typeOf(ts.isSpreadElement(a) ? a.expression : a)) && built(ts.isSpreadElement(a) ? a.expression : a)) at(typeOf(ts.isSpreadElement(a) ? a.expression : a), n); }
        else if (f.getText(sf) === 'Object.assign' && n.arguments?.length) { const tgt = n.arguments[0]; if (nonNull(typeOf(tgt)).some(orderRecord)) at(typeOf(tgt), n); }
      }
      ts.forEachChild(n, w);
    };
    w(fnNode.body ?? fnNode);
    visiting.delete(fnNode);
    reorderMemo.set(fnNode, out);
    return out;
  }
  const typeReachesT = (h, o) => typeReaches(checker, h, o, currentUnit?.fn?.body ?? currentUnit?.node?.body ?? sf);
  // may the reordering at `node` run before the hand at `hand`? Not when it comes later in the unit's text, outside
  // every loop holding the hand, and inside no function the unit makes before the hand (which an earlier call could run);
  // a hand inside a function the unit makes may run at any time
  function mayRunBefore(node, hand, unitFn) {
    const body = unitFn?.body; if (!body || !(body.pos <= hand.pos && hand.end <= body.end) || !(body.pos <= node.pos && node.end <= body.end)) return true;
    const fnsOf = (x) => { const out = []; for (let p = x.parent; p && p !== body; p = p.parent) if (ts.isFunctionLike(p)) out.push(p); return out; };
    if (fnsOf(hand).length) return true;
    if (node.pos < hand.end) return true;
    for (let p = hand.parent; p && p !== body; p = p.parent) if (ts.isIterationStatement(p, false) && p.pos <= node.pos && node.end <= p.end) return true;
    return fnsOf(node).some((f) => f.pos < hand.pos);
  }
  function own(e, opts) {
    if (opts.bare) return OWN;
    const unitFn = currentUnit?.fn ?? currentUnit?.node ?? null;
    const t = typeOf(e);
    const hand = opts.at ?? e;
    const hit = reorderedTypes(unitFn).find((en) => mayRunBefore(en.node, hand, unitFn) && typeReachesT(t, en.t));
    if (hit) return orderWhy(`\`${e.getText(sf).slice(0, 40)}\`, an object of a type (${checker.typeToString(hit.t).slice(0, 40)}) whose keys this unit may reorder before it is handed (a record it built stored in it, a key written or deleted)`);
    return OWN;
  }
  // the heap core's question at an outside call it emits: the order text of a record the unit built, null for an own
  // object, a refusal where no text names it (the same reading as orderedArg)
  function heapKeyOrder(a, u) {
    const saved = currentUnit; currentUnit = u;
    try {
      const o = keyOrderTop(a, { at: a });
      if (o.k === 'none' || o.k === 'own') return null;
      if (o.k === 'cond') fail(a, 'key-order: a record whose key order depends on a choice, handed to an outside call in the heap core, which writes no test into an order text; build it without the choice, or hand its parts');
      if (o.k === 'why') fail(a, `key-order: a record handed to an outside call is read with its key order, which the outside may observe (JSON.stringify writes the keys in it); here it is ${o.why}: hand a literal the call itself holds, a const local a literal initialises, or an object the unit did not build`);
      return sigText(o);
    } finally { currentUnit = saved; }
  }
  // the argument as handed: an own object or no record as it is; a built tree with its key order beside it
  function orderedArg(a, code, d) {
    if (broken('handed-key-order')) return code;
    if (a.__tupleElem || ts.isArrowFunction(a) || ts.isFunctionExpression(a)) return code;
    const x = ts.isSpreadElement(a) ? a.expression : a;
    const t = typeOf(x);
    if (!t || isAny(t) || !orderBearing(t)) return code;
    const o = keyOrderTop(x, { at: x });
    if (o.k === 'none' || o.k === 'own') return code;
    if (o.k === 'why') fail(a, `key-order: a record handed to an outside call is read with its key order, which the outside may observe (JSON.stringify writes the keys in it); here it is ${o.why}: hand a literal the call itself holds, a const local a literal initialises, or an object the unit did not build`);
    if (ts.isSpreadElement(a)) fail(a, 'key-order: a spread of records the unit builds, handed to an outside call: their key order is not read in a spread; hand the array itself');
    return `${external(`key_order_${mangle(d)}`, [d, 'string'], d)}(${code}, ${orderCode(o)})`;
  }
  // A record handed to a same-file function reaches every reader of its parameter: `enc({ a, b })` with `enc(o)` calling
  // `JSON.stringify(o)` hands the outside the caller's literal, while enc's own reading takes o as an object it did not
  // build (own: no order beside it). So the order is handed at the same-file call when the callee's parameter may reach
  // one (paramReadsOrder): any use of it but a field read whose value holds no record (the callee may hand it on, store,
  // return, spread, enumerate or call a method of it). The argument is then read as orderedArg reads one handed to the
  // outside, its refusals included (design/handed-key-order.md, lane w9y; tests/break.mjs same-file-key-order)
  const paramOrderCache = new Map();
  function paramReadsOrder(callee, p) {
    if (paramOrderCache.has(p)) return paramOrderCache.get(p);
    paramOrderCache.set(p, true); // a cycle of same-file calls handing the parameter on reads it (conservative), until decided below
    const body = callee.body ?? callee.fn?.body ?? callee.node?.body;
    const names = []; let rest = false;
    const bind = (n) => { if (ts.isIdentifier(n)) names.push(n); else for (const el of n.elements) { if (ts.isOmittedExpression(el)) continue; if (el.dotDotDotToken) rest = true; bind(el.name); } };
    bind(p.name);
    let reads = rest || !body;
    const fieldOnly = (x) => { // a path of named fields from x (x.f.g, x['f'].g) read for a value that holds no record, or written; never called
      const member = (c, e) => c && ((ts.isPropertyAccessExpression(c) && c.expression === e && !ts.isPrivateIdentifier(c.name)) || (ts.isElementAccessExpression(c) && c.expression === e && ts.isStringLiteralLike(c.argumentExpression)));
      let top = x;
      while (member(top.parent, top)) top = top.parent;
      if (top === x) return false;
      const c = top.parent;
      if (c && ts.isCallExpression(c) && c.expression === top) return false; // a method of a part runs with it as `this`
      if (c && ((ts.isBinaryExpression(c) && c.left === top && c.operatorToken.kind >= K.FirstAssignment && c.operatorToken.kind <= K.LastAssignment) || ((ts.isPrefixUnaryExpression(c) || ts.isPostfixUnaryExpression(c)) && [K.PlusPlusToken, K.MinusMinusToken].includes(c.operator)) || ts.isDeleteExpression(c))) return true; // a write of a field hands nothing on (its reordering is the caller's to read at its own hands: reorderedTypes reads the callee's writes at the call)
      const ft = typeOf(top);
      return broken('param-path-order') || (!!ft && !isAny(ft) && !orderBearing(ft)); // tests/break.mjs param-path-order: a path read for a record taken as order-free (the hole the type test closes)
    };
    for (const nm of names) {
      if (reads) break;
      const t = typeOf(nm);
      if (!t || isAny(t) || !orderBearing(t)) continue;
      const sym = checker.getSymbolAtLocation(nm);
      const handedOn = (x) => { // an argument of a same-file call whose own parameter reads no order (this test, again, for that callee)
        const c = x.parent;
        if (!c || !ts.isCallExpression(c) || !c.arguments.includes(x)) return false;
        const u = sameFileCallUnit(c), q = u?.params?.[c.arguments.indexOf(x)];
        return !!q && !q.dotDotDotToken && !paramReadsOrder(u, q);
      };
      // (lane w9dd) a destructuring of the parameter into names whose values hold no record (`const { a, b = 1 } = o`):
      // the field reads it is, each by its name, no rest copying the keys (tests/break.mjs param-pattern-order)
      const patternOnly = (x) => {
        const d = x.parent;
        if (broken('param-pattern-order') || !d || !ts.isVariableDeclaration(d) || d.initializer !== x || !ts.isObjectBindingPattern(d.name)) return false;
        const leaves = (pat) => pat.elements.every((el) => !el.dotDotDotToken && (!el.propertyName || ts.isIdentifier(el.propertyName) || ts.isStringLiteralLike(el.propertyName)) && (ts.isIdentifier(el.name) ? (() => { const t = typeOf(el.name); return !!t && !isAny(t) && !orderBearing(t); })() : ts.isObjectBindingPattern(el.name) && leaves(el.name)));
        return leaves(d.name);
      };
      // (lane w9dd) a method of a built-in container (an array, a Map, a Set) on the parameter or a field path of it,
      // handed no function and answering a value that holds no record (`xs.push(r)`, `xs.length`, `m.has(k)`): it stores
      // or tests, never shows a key order (a record it stores is the callee's own, read at the call by reorderedTypes);
      // a callback (it is handed the elements) or an answer that holds a record reads (tests/break.mjs param-container-order)
      const containerOnly = (x) => {
        if (broken('param-container-order')) return false;
        let top = x;
        while (top.parent && ((ts.isPropertyAccessExpression(top.parent) && top.parent.expression === top && !ts.isPrivateIdentifier(top.parent.name)) || (ts.isElementAccessExpression(top.parent) && top.parent.expression === top && ts.isStringLiteralLike(top.parent.argumentExpression))) && !(top.parent.parent && ts.isCallExpression(top.parent.parent) && top.parent.parent.expression === top.parent)) top = top.parent;
        const m = top.parent, c = m?.parent;
        if (!m || !ts.isPropertyAccessExpression(m) || m.expression !== top || !c || !ts.isCallExpression(c) || c.expression !== m) return false;
        const rt = typeOf(top); if (!rt || isAny(rt)) return false;
        const b = baseOf(rt);
        if (!(isArrayLike(checker, b) || isMapT(b) || isSetT(b))) return false;
        if (c.arguments.some((a) => ts.isFunctionLike(a) || ts.isSpreadElement(a) || (() => { const t = typeOf(a); return !t || isAny(t) || t.getCallSignatures().length > 0; })())) return false;
        const out = typeOf(c);
        return !!out && !isAny(out) && !orderBearing(out);
      };
      const walk = (x) => { if (reads) return; if (ts.isIdentifier(x) && x !== nm && checker.getSymbolAtLocation(x) === sym && !fieldOnly(x) && !handedOn(x) && !patternOnly(x) && !containerOnly(x)) reads = true; ts.forEachChild(x, walk); };
      if (body) walk(body);
    }
    paramOrderCache.set(p, reads);
    return reads;
  }
  const unitArgOrdered = (callee, p, a, code, d) => broken('same-file-key-order') || !a || ts.isSpreadElement(a) || !paramReadsOrder(callee, p) ? code : orderedArg(a, code, d);
  function externalCall(calleeName, n, args, recvCode = null, recvType = null, eff = null, cond = null) {
    const isEff = eff ?? isEffectCall(n);
    if (isEff && !unitEffectful()) fail(n, `internal: an effect in a unit not marked effectful (${calleeName})`);
    const sig = checker.getResolvedSignature(n);
    const params = sig ? sig.getParameters() : [];
    const loose = !sig || (recvType === 'Any');
    const ptype = (a, i) => {
      const p = params[Math.min(i, params.length - 1)]; if (loose || !p) return undefined;
      if (a.__tupleElem) { const t0 = checker.getTypeOfSymbolAtLocation(p, a.node); return isAny(t0) ? a.type : t0; } // an element of a spread tuple (stage 5 rank 18)
      if (ts.isObjectLiteralExpression(a)) return typeOf(a); // a literal argument is typed by its own fields, not by a generic parameter's instantiation
      let t = checker.getTypeOfSymbolAtLocation(p, a);
      const decl = p.valueDeclaration;
      if (decl && ts.isParameter(decl) && decl.dotDotDotToken && (checker.isArrayType(t) || checker.isTupleType(t))) t = checker.getTypeArguments(t)[0] ?? t; // a rest parameter: each extra argument has the element type
      return isAny(t) && !isAny(typeOf(a)) ? typeOf(a) : t;
    };
    // stage 5 rank 18: a spread of a fixed tuple into an outside call is its elements in order, positional arguments, the tuple read once
    if (args.some((a) => ts.isSpreadElement(a) && fixedTuple(typeOf(a.expression)))) {
      const xargs = [];
      for (const a of args) {
        if (!(ts.isSpreadElement(a) && fixedTuple(typeOf(a.expression)))) { xargs.push(a); continue; }
        const t = typeOf(a.expression), td = dtype(t, a), v = `st${tempCount++}_`;
        pending.push(`var ${v}: ${td} := ${outerParens(expr(a.expression))};`);
        checker.getTypeArguments(t).forEach((et, j) => xargs.push({ __tupleElem: true, type: et, code: td.startsWith('seq<') ? `${v}[${j}]` : `${v}.${j}`, node: a }));
      }
      args = xargs;
    }
    const spread = args.some(ts.isSpreadElement);
    if (spread && recvCode !== null) { const v = `sr${tempCount++}_`; pending.push(`var ${v}: ${recvType} := ${recvCode};`); recvCode = v; }
    // an outside method is looked up before its arguments; a throwing argument still observes that lookup
    if (faultMode && isEff && ts.isPropertyAccessExpression(ts.isTaggedTemplateExpression(n) ? n.tag : n.expression)) { // a tagged template is the call of its tag (common.mjs templateRaws)
      const ps = ['World', ...(recvCode !== null ? [recvType] : [])];
      const args = [WORLD, ...(recvCode !== null ? [recvCode] : [])];
      const lookup = `${external(`lookup_${calleeName}`, ps, '(World, Unit)')}(${args.join(', ')})`;
      hoist(cond ? `(if ${cond} then ${lookup} else (${WORLD}, Unit))` : lookup, 'Unit');
    }
    if (spread) for (const a of args) if (!a.__tupleElem) { const x = ts.isSpreadElement(a) ? a.expression : a; const t = typeOf(x); if (t && !isAny(t) && orderBearing(t) && !broken('handed-key-order')) { const o = keyOrderTop(x, { at: x }); if (o.k !== 'none' && o.k !== 'own') fail(a, `key-order: a record handed to an outside call through a spread call is read without its key order; here it is ${o.k === 'why' ? o.why : 'a record the unit builds'}: hand the records as their own arguments, or objects the unit did not build`); } } // a spread call's arguments are one sequence: no order beside a built record
    const sequence = spread ? callSequence(args) : null;
    const pts = spread ? [sequence.type] : args.map((a, i) => { const t = ptype(a, i); return t ? dtype(t, a.__tupleElem ? a.node : a) : dtype(a.__tupleElem ? a.type : typeOf(a), a.__tupleElem ? a.node : a); });
    let rt = n.__plainReturn ?? (sig && !isAny(typeOf(n)) ? sig.getReturnType() : typeOf(n)); // an optional call's present branch returns what the callee returns; a call typeOf holds at Any (on a held receiver) returns Any, as its uses read it
    if (isPromiseT(rt) && !(isHandleT(rt) && !calleeName.startsWith('await_'))) rt = checker.getTypeArguments(rt)[0]; // an awaited call yields the value; a held one of a value with no identity yields the handle
    else if (calleeName.startsWith('await_') || calleeName.includes('await_')) { const aw = checker.getAwaitedType ? checker.getAwaitedType(rt) : null; if (aw) rt = aw; }
    let rd = dtype(rt, n);
    const chainedType = cond ? typeOf(n) : null; // the signature result excludes absence introduced by the call chain
    calleeName = `${spread ? 'call_seq' : 'call_args'}_${calleeName}`; // disjoint call forms: f(...xs) never collides with a function named f_seq(xs)
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && calleeName.endsWith(`_${n.expression.text}`) && reachOf.reachesFile(n.expression)) calleeName += `_${hash(reachOf.keyText(n.expression))}`; // a binding of this file called by name (a constant holding a function value) is named by the code it reaches (design/reach-keys.md)
    const throwingUnitValue = (a) => ts.isIdentifier(a) && originOf(checker, a, sf, currentUnit?.node ?? null).kind === 'unit' && (exceptionUnits.has(a.text) || effectfulUnits.has(a.text)); // stage 5 rank 20: handed to an outside call, an opaque value named by its text
    const codes = spread ? [sequence.code] : args.map((a, i) => a.__tupleElem ? convertToD(a.code, a.type, pts[i], a.node) : throwingUnitValue(a) ? opaqueFn(fns.get(a.text)?.fn ?? a) : (reactHook(checker, n) === 'useEffect' && i === 0 && ts.isArrowFunction(a)) ? (cellWriter(a) && reactHandler(a)) || opaqueFn(a) : (ts.isArrowFunction(a) || ts.isFunctionExpression(a)) ? (ts.isArrowFunction(a) ? lambda(a, a.parameters.length, [], true) : opaqueFn(a)) : (ts.isIdentifier(a) && a.text === 'undefined' && pts[i] === 'Unit') ? 'Unit' : isEff && !quietCall(n) ? handedArg(a, orderedArg(a, expr(a, ptype(a, i)), pts[i]), pts[i]) : orderedArg(a, expr(a, ptype(a, i)), pts[i]));
    if (!isEff) {
      let code;
      if (recvCode !== null) { const id = external(calleeName, [recvType, ...pts], rd); code = `${id}(${[recvCode, ...codes].join(', ')})`; }
      else { const id = external(calleeName, pts, rd); code = `${id}(${codes.join(', ')})`; }
      if (cond) { usesOption = true; return `(if ${cond} then ${convert(code, rt, chainedType, n)} else ${absentIn(chainedType, n)})`; } // an optional call: the value when the receiver is present; absent in the result's own type (a void call is Unit either way)
      return code;
    }
    addPrelude('World', 'type World');
    const ptsW = recvCode !== null ? ['World', recvType, ...pts] : ['World', ...pts];
    const argsW = recvCode !== null ? [WORLD, recvCode, ...codes] : [WORLD, ...codes];
    const id = external(calleeName, ptsW, `(World, ${rd})`);
    if (cond) { usesOption = true; const w = `w${tempCount}_`, x = `x${tempCount}_`, D = dtype(chainedType, n); return hoist(`(if ${cond} then (var (${w}, ${x}) := ${id}(${argsW.join(', ')}); (${w}, ${convert(x, rt, chainedType, n)})) else (${WORLD}, ${absentIn(chainedType, n)}))`, D); } // an optional call: the transition happens only when the receiver is present
    return hoist(`${id}(${argsW.join(', ')})`, rd);
  }

  // a call's complete argument list: spread segments and singleton values in source order
  function callSequence(args, element = null) {
    const flatten = (a) => ts.isSpreadElement(a) && ts.isArrayLiteralExpression(a.expression) ? a.expression.elements.flatMap(flatten) : [a];
    args = args.flatMap(flatten);
    const types = args.map((a) => {
      if (a.__tupleElem) return a.type;
      if (!ts.isSpreadElement(a)) return typeOf(a);
      const t = typeOf(a.expression);
      if (!checker.isArrayType(t)) fail(a, 'spread arguments need an ordinary array');
      return checker.getTypeArguments(t)[0];
    });
    const ds = types.map((t, i) => dtype(t, args[i].__tupleElem ? args[i].node : args[i]));
    const A = element ?? (ds.length && ds.every((d) => d === ds[0]) ? ds[0] : anyType());
    const pieces = args.map((a, i) => captureParts(() => {
      let code;
      if (ts.isSpreadElement(a)) {
        code = seqOf(a.expression);
        if (ds[i] !== A) {
          const v = `sa${tempCount++}_`;
          code = `(var ${v} := ${code}; seq(|${v}|, (i: int) requires 0 <= i < |${v}| => ${convertToD(`${v}[i]`, types[i], A, a)}))`;
        }
      } else { const raw = a.__tupleElem ? a.code : expr(a); const value = convertToD(raw, types[i], A, a.__tupleElem ? a.node : a); code = `[${value}]`; }
      return code;
    }));
    // a later argument can rebind a parameter via a same-file call; freeze earlier values first
    const snapshots = args.length > 1 && pieces.slice(1).some((p) => p.lines.length); // one argument, or no later argument with a transition, needs no freezing
    const parts = pieces.map(({ lines, text }) => {
      pending.push(...lines);
      if (!snapshots) return text;
      const v = `sa${tempCount++}_`; pending.push(`var ${v}: seq<${A}> := ${text};`); return v;
    });
    return { type: `seq<${A}>`, code: parts.length === 1 ? parts[0] : parts.length ? `(${parts.join(' + ')})` : `([] : seq<${A}>)` }; // a single piece keeps its own text, so `out.push(v)` reads as `out + [v]`, the same as a collecting loop
  }

  // ----- prelude helpers with bodies -----
  function helper(kind, types) {
    const name = `${kind}_${types.map(mangle).join('_')}`;
    if (prelude.has(name)) return name;
    const [A, B] = types;
    let text;
    switch (kind) {
      case 'Filter': text = `function ${name}(s: seq<${A}>, p: ${A} -> bool): (r: seq<${A}>)
  ensures |r| <= |s|
  ensures forall i :: 0 <= i < |r| ==> p(r[i])
  decreases |s|
{ if |s| == 0 then [] else (if p(s[0]) then [s[0]] else []) + ${name}(s[1..], p) }
// two predicates that agree on every element keep the same elements (the theorem states it where both sides filter)
lemma ${name}_same(s: seq<${A}>, p: ${A} -> bool, q: ${A} -> bool)
  requires forall i :: 0 <= i < |s| ==> p(s[i]) == q(s[i])
  ensures ${name}(s, p) == ${name}(s, q)
  decreases |s|
{ if |s| > 0 { ${name}_same(s[1..], p, q); } }`; break;
      case 'MapIdx': text = `function ${name}(s: seq<${A}>, f: (${A}, int) -> ${B}, i: int): (r: seq<${B}>)
  ensures |r| == |s|
  decreases |s|
{ if |s| == 0 then [] else [f(s[0], i)] + ${name}(s[1..], f, i + 1) }`; break;
      case 'FilterIdx': text = `function ${name}(s: seq<${A}>, p: (${A}, int) -> bool, i: int): (r: seq<${A}>)
  decreases |s|
{ if |s| == 0 then [] else (if p(s[0], i) then [s[0]] else []) + ${name}(s[1..], p, i + 1) }`; break;
      case 'FindIdx': usesOption = true; text = `function ${name}(s: seq<${A}>, p: (${A}, int) -> bool, i: int): Option<${A}>
  decreases |s|
{ if |s| == 0 then None else if p(s[0], i) then Some(s[0]) else ${name}(s[1..], p, i + 1) }`; break;
      case 'FindIndexIdx': text = `function ${name}(s: seq<${A}>, p: (${A}, int) -> bool, i: int): int
  decreases |s|
{ if |s| == 0 then -1 else if p(s[0], i) then i else ${name}(s[1..], p, i + 1) }`; break;
      case 'Map': text = `function ${name}(s: seq<${A}>, f: ${A} -> ${B}): (r: seq<${B}>)
  ensures |r| == |s|
  ensures forall i :: 0 <= i < |s| ==> r[i] == f(s[i])
  decreases |s|
{ if |s| == 0 then [] else [f(s[0])] + ${name}(s[1..], f) }`; break;
      case 'Fold': text = `function ${name}(s: seq<${A}>, f: (${B}, ${A}) -> ${B}, init: ${B}): ${B}
  decreases |s|
{ if |s| == 0 then init else ${name}(s[1..], f, f(init, s[0])) }`; break;
      case 'Find': usesOption = true; text = `function ${name}(s: seq<${A}>, p: ${A} -> bool): Option<${A}>
  decreases |s|
{ if |s| == 0 then None else if p(s[0]) then Some(s[0]) else ${name}(s[1..], p) }`; break;
      case 'FindIndex': text = `function ${name}(s: seq<${A}>, p: ${A} -> bool): int
  decreases |s|
{ if |s| == 0 then -1 else if p(s[0]) then 0 else (var r := ${name}(s[1..], p); if r < 0 then -1 else r + 1) }`; break;
      case 'IndexOf': text = `function ${name}(s: seq<${A}>, x: ${A}): int
  decreases |s|
{ if |s| == 0 then -1 else if s[0] == x then 0 else (var r := ${name}(s[1..], x); if r < 0 then -1 else r + 1) }`; break;
      case 'Slice': text = `function ${name}(s: seq<${A}>, a: int, b: int): seq<${A}>
{ var n := |s|; var lo := if a < 0 then (if n + a < 0 then 0 else n + a) else (if a > n then n else a);
  var hi := if b < 0 then (if n + b < 0 then 0 else n + b) else (if b > n then n else b);
  if lo < hi then s[lo..hi] else [] }`; break;
      case 'At': usesOption = true; text = `function ${name}(s: seq<${A}>, i: int): Option<${A}>
{ var j := if i < 0 then |s| + i else i; if 0 <= j < |s| then Some(s[j]) else None }`; break;
      case 'Join': text = `function ${name}(s: seq<string>, sep: string): string
  decreases |s|
{ if |s| == 0 then "" else if |s| == 1 then s[0] else s[0] + sep + ${name}(s[1..], sep) }`; break;
      case 'Flat': text = `function ${name}(s: seq<seq<${A}>>): seq<${A}>
  decreases |s|
{ if |s| == 0 then [] else s[0] + ${name}(s[1..]) }`; break;
      case 'StrSpace': text = `function ${name}(c: char): bool
{ var n := c as int; 9 <= n <= 13 || n in {32, 160, 5760, 8232, 8233, 8239, 8287, 12288, 65279} || 8192 <= n <= 8202 }`; break;
      case 'TrimStart': text = `function ${name}(s: string): string decreases |s|
{ if |s| > 0 && ${helper('StrSpace', ['char'])}(s[0]) then ${name}(s[1..]) else s }`; break;
      case 'TrimEnd': text = `function ${name}(s: string): string decreases |s|
{ if |s| > 0 && ${helper('StrSpace', ['char'])}(s[|s| - 1]) then ${name}(s[..|s| - 1]) else s }`; break;
      case 'Trim': text = `function ${name}(s: string): string
{ ${helper('TrimEnd', ['string'])}(${helper('TrimStart', ['string'])}(s)) }`; break;
      case 'IsAscii': text = `function ${name}(s: string): bool
{ forall c :: c in s ==> (c as int) < 128 }`; break;
      case 'AsciiLower': case 'AsciiUpper': {
        const lower = kind === 'AsciiLower';
        text = `function ${name}(s: string): string decreases |s|
{ if |s| == 0 then "" else [if '${lower ? 'A' : 'a'}' <= s[0] <= '${lower ? 'Z' : 'z'}' then ((s[0] as int) ${lower ? '+' : '-'} 32) as char else s[0]] + ${name}(s[1..]) }`; break;
      }
      case 'Lower': case 'Upper': text = `function ${name}(s: string): string
{ if ${helper('IsAscii', ['string'])}(s) then ${helper(kind === 'Lower' ? 'AsciiLower' : 'AsciiUpper', ['string'])}(s) else ${external(kind === 'Lower' ? 'str_toLowerCase' : 'str_toUpperCase', ['string'], 'string')}(s) }`; break;
      case 'StrLt': text = `function ${name}(s: string, t: string): bool decreases |s| + |t|
{ if |t| == 0 then false else if |s| == 0 then true else if s[0] == t[0] then ${name}(s[1..], t[1..]) else (s[0] as int) < (t[0] as int) }`; break;
      case 'StrClamp': text = `function ${name}(p: int, n: nat): (r: nat)
  ensures r <= n
{ if p < 0 then 0 else if p > n then n else p }`; break;
      case 'StrFind': text = `function ${name}(s: string, t: string, p: nat): (r: int)
  ensures r == -1 || p <= r <= |s| - |t|
  decreases |s| - p
{ if p + |t| > |s| then -1 else if s[p..p + |t|] == t then p else ${name}(s, t, p + 1) }`; break;
      case 'StrLast': text = `function ${name}(s: string, t: string, p: int): (r: int)
  requires p <= |s|
  ensures r == -1 || (0 <= r <= p && r + |t| <= |s|)
  decreases p
{ if p < 0 then -1 else if p + |t| <= |s| && s[p..p + |t|] == t then p else ${name}(s, t, p - 1) }`; break;
      case 'StrEnds': text = `function ${name}(s: string, t: string, p: int): bool
{ var e := ${helper('StrClamp', ['int'])}(p, |s|); |t| <= e && s[e - |t|..e] == t }`; break;
      case 'StrSplit': text = `function ${name}(s: string, sep: string): seq<string> decreases |s|
{ if |sep| == 0 then seq(|s|, (i: int) requires 0 <= i < |s| => [s[i]])
  else var p := ${helper('StrFind', ['string'])}(s, sep, 0);
    if p < 0 then [s] else [s[..p]] + ${name}(s[p + |sep|..], sep) }`; break;
      case 'PadFill': text = `function ${name}(pad: string, n: nat): (r: string)
  requires |pad| > 0
  ensures |r| == n
{ seq(n, (i: int) requires 0 <= i < n => pad[i % |pad|]) }`; break;
      case 'PadStart': case 'PadEnd': {
        const fill = `${helper('PadFill', ['string'])}(pad, target - |s|)`;
        text = `function ${name}(s: string, n: int, pad: string): string
{ var target := if n > 9007199254740991 then 9007199254740991 else n; if target <= |s| || |pad| == 0 then s else ${kind === 'PadStart' ? `${fill} + s` : `s + ${fill}`} }`; break;
      }
      case 'StrSubstitution': text = `function ${name}(s: string, p: nat, width: nat, r: string): string
  requires p + width <= |s|
  decreases |r|
{ if |r| == 0 then "" else if |r| >= 2 && r[0] == '$' && (r[1] as int) in {36, 38, 96, 39} then
    (if r[1] == '$' then "$" else if r[1] == '&' then s[p..p + width] else if (r[1] as int) == 96 then s[..p] else s[p + width..]) + ${name}(s, p, width, r[2..])
  else [r[0]] + ${name}(s, p, width, r[1..]) }`; break;
      case 'StrReplace': text = `function ${name}(s: string, pat: string, r: string, start: nat, all: bool): string
  requires start <= |s|
  decreases |s| - start
{ var p := ${helper('StrFind', ['string'])}(s, pat, start); if p < 0 then s[start..] else s[start..p] + ${helper('StrSubstitution', ['string'])}(s, p, |pat|, r) + (if !all then s[p + |pat|..] else if |pat| > 0 then ${name}(s, pat, r, p + |pat|, all) else if p == |s| then "" else [s[p]] + ${name}(s, pat, r, p + 1, all)) }`; break;
      case 'StrSubstring': text = `function ${name}(s: string, a: int, b: int): string
{ var lo := ${helper('StrClamp', ['int'])}(a, |s|); var hi := ${helper('StrClamp', ['int'])}(b, |s|);
  if lo <= hi then s[lo..hi] else s[hi..lo] }`; break;
      case 'StrSubstr': text = `function ${name}(s: string, a: int, len: int): string
{ var lo := if a < 0 then (if |s| + a < 0 then 0 else |s| + a) else (if a > |s| then |s| else a);
  var l := if len < 0 then 0 else if len > |s| then |s| else len;
  var hi := if lo + l > |s| then |s| else lo + l;
  s[lo..hi] }`; break;
      case 'StrCharAt': text = `function ${name}(s: string, p: int): string
{ if 0 <= p < |s| then [s[p]] else "" }`; break;
      case 'StrAt': usesOption = true; text = `function ${name}(s: string, p: int): Option<string>
{ var i := if p < 0 then |s| + p else p; if 0 <= i < |s| then Some([s[i]]) else None }`; break;
      case 'Includes': text = `function ${name}(s: string, t: string): bool
{ exists i :: 0 <= i <= |s| - |t| && s[i..i + |t|] == t }`; break;
      case 'IndexOfStr': text = `function ${name}(s: string, t: string): int
{ if exists i :: 0 <= i <= |s| - |t| && s[i..i + |t|] == t then (var i :| 0 <= i <= |s| - |t| && s[i..i + |t|] == t && forall j :: 0 <= j < i ==> s[j..j + |t|] != t; i) else -1 }`; break;
      case 'FloorDiv': text = `function ${name}(a: int, b: int): int
  requires b != 0
{ var q := ${helper('TruncDiv', ['int'])}(a, b); if a - b * q != 0 && (a < 0) != (b < 0) then q - 1 else q }`; break;
      case 'TruncDiv': text = `function ${name}(a: int, b: int): int
  requires b != 0
{ var q := (if a >= 0 then a else -a) / (if b >= 0 then b else -b); if (a >= 0) == (b >= 0) then q else -q }`; break;
      // a remainder of two naturals is Dafny's (Euclidean) remainder: the reading of `%` meets the low-bits lemma below
      case 'JsRem': text = `function ${name}(a: int, b: int): (r: int)
  requires b != 0
  ensures 0 <= a && 0 < b ==> r == a % b
{ a - b * ${helper('TruncDiv', ['int'])}(a, b) }`; break;
      case 'JsTrunc': text = `function ${name}(a: real): int
{ if a < 0.0 then -(-a).Floor else a.Floor }`; break;
      case 'JsRealRem': { const nat = helper('JsRemNat', ['real']); text = `function ${name}(a: real, b: real): (r: real)
  requires b != 0.0
  ensures 0.0 <= a && a == a.Floor as real && 0.0 < b && b == b.Floor as real ==> r == (a.Floor % b.Floor) as real
{ if 0.0 <= a && a == a.Floor as real && 0.0 < b && b == b.Floor as real then ${nat}(a.Floor, b.Floor); a - b * (${helper('JsTrunc', ['real'])}(a / b) as real) else a - b * (${helper('JsTrunc', ['real'])}(a / b) as real) }`; break; }
      case 'JsRemNat': text = `// the remainder of two naturals read as reals (the truncated quotient a real division's floor) is their remainder
lemma {:isolate_assertions} ${name}(n: int, d: int)
  requires 0 <= n && 0 < d
  ensures (n as real) - (d as real) * (${helper('JsTrunc', ['real'])}((n as real) / (d as real)) as real) == (n % d) as real
{
  var q := n / d; var r := n % d; assert n == q * d + r && 0 <= r < d;
  var D := d as real; var R := r as real; var Q := q as real;
  assert (n as real) == Q * D + R;
  var x := (n as real) / D;
  assert x * D == n as real;
  assert (Q + R / D) * D == Q * D + R;
  assert x == Q + R / D by { assert x * D == (Q + R / D) * D; }
  assert 0.0 <= R / D < 1.0;
  assert x.Floor == q;
}`; break;
      // ToUint32 and ToInt32 between an integer and its 32 bits (design/bitwise-lemmas.md): a real is truncated first, so
      // the real conversion is the integer one of its truncation; each conversion back carries the round trip as a
      // postcondition (the bits of the integer it gives are the bits it was given), proved once here, so a query never
      // needs Z3 to reason through int2bv and bv2int (Z3 4.12 stops there)
      case 'JsUint32': text = A === 'real' ? `function ${name}(a: real): bv32
{ ${helper('JsUint32', ['int'])}(${helper('JsTrunc', ['real'])}(a)) }` : `function ${name}(a: int): bv32
{ (a % 4294967296) as bv32 }`; break;
      case 'JsBitFacts': { const U = helper('JsUint32', ['int']); text = `lemma JsUint32Of(x: int, y: int) requires 0 <= y < 4294967296 && x % 4294967296 == y ensures ${U}(x) == y as bv32 {}
lemma JsBitsInt(v: bv32) ensures (v as int) as bv32 == v {}
lemma JsModWrap(u: int) requires 0 <= u < 4294967296 ensures (if u < 2147483648 then u else u - 4294967296) % 4294967296 == u {}`; break; }
      case 'JsSigned': { helper('JsBitFacts', []); const U = helper('JsUint32', ['int']); text = `function ${name}(a: bv32): (r: int)
  ensures -2147483648 <= r < 2147483648 && ${U}(r) == a
{ ${name}_bits(a); var u := a as int; if u < 2147483648 then u else u - 4294967296 }
lemma ${name}_bits(a: bv32)
  ensures var u := a as int; var r := if u < 2147483648 then u else u - 4294967296; -2147483648 <= r < 2147483648 && ${U}(r) == a
{ var u := a as int; assert 0 <= u < 4294967296; var r := if u < 2147483648 then u else u - 4294967296; JsModWrap(u); JsUint32Of(r, u); JsBitsInt(a); }`; break; }
      case 'JsUnsigned': { helper('JsBitFacts', []); const U = helper('JsUint32', ['int']); text = `function ${name}(a: bv32): (r: int)
  ensures 0 <= r < 4294967296 && ${U}(r) == a
{ var u := a as int; assert 0 <= u < 4294967296; JsUint32Of(u, u); JsBitsInt(a); u }`; break; }
      case 'JsInt32': text = `function ${name}(a: ${A}): ${A}
{ ${helper('JsSigned', ['bv32'])}(${helper('JsUint32', [A])}(a))${A === 'real' ? ' as real' : ''} }`; break;
      // the operator helpers, each over the bits of its operands (bitwiseOf writes a chain inline; these stay for a caller
      // that names one operator): a shift count is its low five bits taken in bv32, `>>` the arithmetic shift written
      // without a branch (a branch on the sign over two shifts by a variable count stalls Z3)
      case 'JsBitAnd': case 'JsBitOr': case 'JsBitXor': case 'JsBitNot': case 'JsShl': case 'JsShr': case 'JsUshr': {
        const uint = helper('JsUint32', [A]);
        const op = { JsBitAnd: '&', JsBitOr: '|', JsBitXor: '^' }[kind];
        const value = op ? `(u ${op} v)` : kind === 'JsBitNot' ? '(!u)' : kind === 'JsShl' ? '(u << k)' : kind === 'JsUshr' ? '(u >> k)' : '((u >> k) | ((0 - (u >> 31)) & !(0xFFFFFFFF >> k)))';
        const result = `${helper(kind === 'JsUshr' ? 'JsUnsigned' : 'JsSigned', ['bv32'])}(${value})`;
        text = `function ${name}(a: ${A}${kind === 'JsBitNot' ? '' : `, b: ${A}`}): ${A}
{ var u := ${uint}(a); ${kind === 'JsBitNot' ? '' : op ? `var v := ${uint}(b); ` : `var k := ${uint}(b) & 31; `}${result}${A === 'real' ? ' as real' : ''} }`; break;
      }
      // the low bits of an integer and its remainder (design/bitwise-lemmas.md): for every integer a and 0 <= k <= 31,
      // ToInt32(a) & (2^k - 1) is a % 2^k. JsLowBitsNat proves it for a bounded natural by induction on k, from facts Z3
      // proves one at a time (the low bit, the half, the remainder of a remainder); the conversions are hidden where they
      // would stall the query. JsLowBits_<A>_<k> is the lemma at one literal mask, the form bitwiseOf calls
      case 'JsLowBitsLib': { const U = helper('JsUint32', ['int']), S = helper('JsSigned', ['bv32']); text = `function JsPow2(k: nat): (p: nat) ensures p >= 1 { if k == 0 then 1 else 2 * JsPow2(k - 1) }
// opaque: Dafny unrolls a recursive function at a literal argument by itself, and k unfoldings of bit terms in one
// query stall Z3; JsMaskStep is its one unfolding
opaque function JsMask(k: nat): bv32 { if k == 0 then 0 else (JsMask(k - 1) << 1) | 1 }
// one unfolding each; at a literal k, one lemma per step
lemma JsPow2Step(k: nat) ensures JsPow2(k) == if k == 0 then 1 else 2 * JsPow2(k - 1) {}
${Array.from({ length: 33 }, (_, i) => `lemma JsPow2At_${i}() ensures JsPow2(${i}) == ${2 ** i} { JsPow2Step(${i}); ${i ? `JsPow2At_${i - 1}();` : ''} }`).join('\n')}
lemma JsMaskStep(k: nat) ensures JsMask(k) == if k == 0 then 0 else (JsMask(k - 1) << 1) | 1 { reveal JsMask(); }
opaque function JsBits(y: int): bv32 { (y % 4294967296) as bv32 }
lemma JsBitsOf(y: int) ensures JsBits(y) == ${U}(y) { reveal JsBits(); }
lemma JsHalfBitsNat(y: int) requires 0 <= y < 4294967296 ensures ((y / 2) as bv32) == (y as bv32) >> 1 {}
lemma JsLowBitNat(y: int) requires 0 <= y < 4294967296 ensures ((y % 2) as bv32) == (y as bv32) & 1 {}
lemma JsHalfBits(y: int) requires 0 <= y < 4294967296 ensures JsBits(y / 2) == JsBits(y) >> 1 { reveal JsBits(); assert y % 4294967296 == y && (y / 2) % 4294967296 == y / 2; JsHalfBitsNat(y); }
lemma JsLowBit(y: int) requires 0 <= y < 4294967296 ensures JsBits(y % 2) == JsBits(y) & 1 { reveal JsBits(); }
lemma JsMaskJoin(u: bv32, m: bv32, lo: bv32, hi: bv32) requires u & 1 == lo && (u >> 1) & m == hi ensures u & ((m << 1) | 1) == lo | (hi << 1) {}
lemma JsBitsSplit(v: bv32, lo: bv32, hi: bv32) requires v & 1 == lo && v >> 1 == hi ensures v == lo | (hi << 1) {}
lemma JsDivModUnique(y: int, d: int, q: int, r: int) requires 0 < d && y == q * d + r && 0 <= r < d ensures y / d == q && y % d == r
{ var q2 := y / d; var r2 := y % d; assert y == q2 * d + r2 && 0 <= r2 < d; if q2 > q { assert q2 * d >= (q + 1) * d == q * d + d; } else if q2 < q { assert q * d >= (q2 + 1) * d == q2 * d + d; } }
lemma JsModHalf(y: int, p: int) requires 0 <= y && 1 <= p ensures (y % (2 * p)) % 2 == y % 2 && (y % (2 * p)) / 2 == (y / 2) % p
{
  var q := y / (2 * p); var z := y % (2 * p);
  assert y == q * (2 * p) + z && 0 <= z < 2 * p;
  var h := z / 2; var b := z % 2; assert z == h * 2 + b && 0 <= b < 2;
  assert y == (q * p + h) * 2 + b by { assert q * (2 * p) == (q * p) * 2; }
  JsDivModUnique(y, 2, q * p + h, b);
  assert 0 <= h < p;
  JsDivModUnique(y / 2, p, q, h);
}
lemma JsModBound(x: int, p: int) requires 0 <= x && 1 <= p ensures 0 <= x % p <= x {}
// for 0 <= y < 2^32: the low k bits of y are y's remainder by 2^k
lemma {:isolate_assertions} JsLowBitsNat(y: int, k: nat) requires 0 <= y < 4294967296 ensures JsBits(y) & JsMask(k) == JsBits(y % JsPow2(k))
  decreases k
{
  JsMaskStep(k); JsPow2Step(k);
  if k == 0 { reveal JsBits(); } else {
    var m := JsMask(k - 1); var p := JsPow2(k - 1);
    var h := y / 2; var z := y % (2 * p); var c := h % p;
    JsModHalf(y, p); JsModBound(h, p); JsModBound(y, 2 * p);
    JsLowBitsNat(h, k - 1);
    JsLowBit(y); JsHalfBits(y); JsLowBit(z); JsHalfBits(z);
    JsMaskJoin(JsBits(y), m, JsBits(y % 2), JsBits(c));
    JsBitsSplit(JsBits(z), JsBits(y % 2), JsBits(c));
  }
}
// int2bv is one to one below 2^32
lemma JsBitsInjective(x: int, y: int) requires 0 <= x < 4294967296 && 0 <= y < 4294967296 && x as bv32 == y as bv32 ensures x == y
  decreases x + y
{
  if x + y > 0 {
    JsLowBitNat(x); JsLowBitNat(y); JsHalfBitsNat(x); JsHalfBitsNat(y);
    assert (x % 2) as bv32 == (y % 2) as bv32;
    assert x % 2 == y % 2;
    JsBitsInjective(x / 2, y / 2);
  }
}
lemma JsPow2Add(i: nat, j: nat) ensures JsPow2(i) * JsPow2(j) == JsPow2(i + j) decreases i { JsPow2Step(i); JsPow2Step(i + j); JsPow2Step(0); if i > 0 { JsPow2Add(i - 1, j); } }
lemma JsPow2Top() ensures JsPow2(31) == 2147483648 && JsPow2(32) == 4294967296 { JsPow2At_31(); JsPow2At_32(); }
lemma JsModMod(a: int, p: int, q: int) requires 1 <= p && 1 <= q ensures (a % (p * q)) % p == a % p
{
  var t := a / (p * q); var z := a % (p * q); assert a == t * (p * q) + z;
  var s := z / p; var c := z % p; assert z == s * p + c && 0 <= c < p;
  assert a == (t * q + s) * p + c by { assert t * (p * q) == (t * q) * p; }
  JsDivModUnique(a, p, t * q + s, c);
}
// the remainder of an integer by 2^k (k <= 31) is its remainder's remainder, below 2^31
lemma JsLowRem(a: int, k: nat) requires k <= 31 ensures 0 <= a % JsPow2(k) < 2147483648 && (a % 4294967296) % JsPow2(k) == a % JsPow2(k)
{ JsPow2Top(); JsPow2Add(k, 32 - k); JsModMod(a, JsPow2(k), JsPow2(32 - k)); JsPow2Add(k, 31 - k); }
lemma JsBitsInj(x: int, y: int) requires ${U}(x) == ${U}(y) ensures x % 4294967296 == y % 4294967296
{ hide *; var p := x % 4294967296; var q := y % 4294967296; JsUint32Of(x, p); JsUint32Of(y, q); JsBitsInjective(p, q); }
// ToInt32 of an integer in [0, 2^31) is itself
lemma JsSignedSmall(c: int) requires 0 <= c < 2147483648 ensures ${S}(${U}(c)) == c
{
  hide *;
  var r := ${S}(${U}(c)); JsBitsInj(r, c);
  if r < 0 { assert r % 4294967296 == r + 4294967296; }
}
lemma JsUint32Mod(a: int) ensures ${U}(a % 4294967296) == ${U}(a) {}
// for every integer a and 0 <= k <= 31: ToInt32(a) & (2^k - 1) is a's remainder by 2^k
lemma {:isolate_assertions} JsLowBitsInt(a: int, k: nat) requires k <= 31 ensures ${S}(${U}(a) & JsMask(k)) == a % JsPow2(k)
{
  hide *;
  JsLowRem(a, k); var y := a % 4294967296; var c := a % JsPow2(k);
  JsUint32Mod(a); JsLowBitsNat(y, k); JsBitsOf(y); JsBitsOf(c); JsSignedSmall(c);
  assert y % JsPow2(k) == c;
  assert JsBits(y % JsPow2(k)) == ${U}(c);
  assert ${U}(a) == JsBits(y);
  assert ${U}(a) & JsMask(k) == ${U}(c);
}
// the same in bits, at a power p given with it (an instance states its literal divisor: Z3 does not relate a remainder
// by a literal to the remainder by a term equal to it)
lemma {:isolate_assertions} JsLowBitsBv(a: int, k: nat, p: int) requires k <= 31 && p == JsPow2(k) ensures ${U}(a) & JsMask(k) == ${U}(a % p) && 0 <= a % p < 2147483648
{
  hide *;
  JsLowRem(a, k); var y := a % 4294967296; var c := a % JsPow2(k);
  JsUint32Mod(a); JsLowBitsNat(y, k); JsBitsOf(y); JsBitsOf(c);
  assert y % JsPow2(k) == c;
  assert JsBits(y % JsPow2(k)) == ${U}(c);
  assert ${U}(a) == JsBits(y);
}
lemma JsMaskJoinEq(u: bv32, m: bv32) ensures u & ((m << 1) | 1) == (u & 1) | (((u >> 1) & m) << 1) {}`; break; }
      case 'JsLowBits': { // types: [A, k]: ToInt32(a) & (2^k - 1), its value the remainder a % 2^k as a postcondition
        // the literal mask meets JsMask(k) in bits only (`u & JsMask(i)` against `u & m`, one step per lemma): Z3 4.12 does
        // not relate ToInt32 of two bit terms whose equality needs the bits, so ToInt32 meets only terms proved equal
        const k = Number(B), m = 2 ** k - 1, p = 2 ** k; helper('JsLowBitsLib', []);
        const U = helper('JsUint32', ['int']), S = helper('JsSigned', ['bv32']), at = `JsLowBitsAt_${k}`;
        for (let i = 0; i <= k; i++) if (!prelude.has(`JsMaskAnd_${i}`)) addPrelude(`JsMaskAnd_${i}`, `lemma {:isolate_assertions} JsMaskAnd_${i}(u: bv32) ensures u & JsMask(${i}) == u & ${2 ** i - 1}
{ JsMaskStep(${i}); ${i ? `JsMaskAnd_${i - 1}(u >> 1); JsMaskJoinEq(u, JsMask(${i - 1})); assert (u >> 1) & JsMask(${i - 1}) == (u >> 1) & ${2 ** (i - 1) - 1}; assert (u & 1) | (((u >> 1) & ${2 ** (i - 1) - 1}) << 1) == u & ${2 ** i - 1};` : ''} }`);
        if (!prelude.has(at)) addPrelude(at, `lemma {:isolate_assertions} ${at}(a: int)
  ensures ${S}(${U}(a) & ${m}) == a % ${p}
{ hide *; JsPow2At_${k}(); JsLowBitsBv(a, ${k}, ${p}); JsMaskAnd_${k}(${U}(a)); assert ${U}(a) & ${m} == ${U}(a % ${p}); JsSignedSmall(a % ${p}); }`);
        text = A === 'real' ? `function ${name}(a: real): (r: real)
  ensures r == (${helper('JsTrunc', ['real'])}(a) % ${p}) as real
{ ${at}(${helper('JsTrunc', ['real'])}(a)); (${S}(${helper('JsUint32', ['real'])}(a) & ${m}) as real) }` : `function ${name}(a: int): (r: int)
  ensures r == a % ${p}
{ ${at}(a); ${S}(${U}(a) & ${m}) }`; break;
      }
      case 'JsCeil': case 'JsRound': case 'JsSign': {
        const zero = A === 'real' ? '0.0' : '0', one = A === 'real' ? '1.0' : '1';
        const value = kind === 'JsSign' ? `if a < ${zero} then -${one} else if a > ${zero} then ${one} else ${zero}` : A === 'int' ? 'a' : kind === 'JsCeil' ? '(-(-a).Floor) as real' : '((a + 0.5).Floor as real)';
        text = `function ${name}(a: ${A}): ${A} { ${value} }`; break;
      }
      case 'MinSeq': case 'MaxSeq': text = `function ${name}(s: seq<${A}>): ${A}
  requires |s| > 0
  decreases |s|
{ if |s| == 1 then s[0] else ${helper(kind === 'MinSeq' ? 'Min' : 'Max', [A])}(s[0], ${name}(s[1..])) }`; break;
      case 'Min': text = `function ${name}(a: ${A}, b: ${A}): ${A} { if a < b then a else b }`; break;
      case 'Max': text = `function ${name}(a: ${A}, b: ${A}): ${A} { if a > b then a else b }`; break;
      case 'Abs': text = `function ${name}(a: ${A}): ${A} { if a < ${A === 'real' ? '0.0' : '0'} then -a else a }`; break;
      case 'Repeat': text = `function ${name}(s: string, n: int): string decreases n { if n <= 0 then "" else s + ${name}(s, n - 1) }`; break;
      case 'Reverse': text = `function ${name}(s: seq<${A}>): seq<${A}> decreases |s| { if |s| == 0 then [] else ${name}(s[1..]) + [s[0]] }`; break;
      case 'Copy': text = `function ${name}(x: ${A}): ${A} { x }`; break; // a new object holding what its source holds (copyOf)
      case 'ObjectProtoNames': text = `const ${name}: set<string> := {${OBJECT_PROTO_NAMES.map((x) => JSON.stringify(x)).join(', ')}}`; break; // Object.getOwnPropertyNames(Object.prototype): the names \`in\` finds on every plain object
      default: fail(sf, `no helper ${kind}`);
    }
    // a helper over a unit's type parameter (`Slice_T` in `f<T>`) is generic in it, as an external is (tclause): each
    // function and lemma it declares takes the parameter, and every call infers it from its arguments
    const tc = tclause(types);
    if (tc) text = text.replace(new RegExp(`(^|\\n)((?:ghost )?(?:function|lemma|predicate)(?: \\{[^}]*\\})* ${name}\\w*)\\(`, 'g'), `$1$2${tc}(`);
    prelude.set(name, text);
    return name;
  }

  // ----- literals / coercion -----
  function numLit(text, n) {
    const v = Number(text);
    if (numberSpecial('literal', text)) fail(n, 'number-special: a non-finite literal needs the opaque numeric reading');
    if (Number.isInteger(v)) return BigInt(v).toString() + (real ? '.0' : '');
    if (!real) fail(n, `number literal ${text} is not an integer; use --real`);
    const [mantissa, exponent] = String(v).split('e');
    if (exponent === undefined) return mantissa;
    const digits = mantissa.replace('.', ''), point = (mantissa.indexOf('.') < 0 ? mantissa.length : mantissa.indexOf('.')) + Number(exponent);
    return point <= 0 ? '0.' + '0'.repeat(-point) + digits : point >= digits.length ? digits + '0'.repeat(point - digits.length) + '.0' : digits.slice(0, point) + '.' + digits.slice(point);
  }
  function numberOf(n) {
    const t = typeOf(n), code = expr(n);
    if (t.flags & TF.NumberLike) return code;
    if (t.flags & TF.BooleanLike) return `(if ${code} then ${real ? '1.0' : '1'} else ${real ? '0.0' : '0'})`;
    return `${external('number_of', [dtype(t, n)], NUM)}(${code})`;
  }
  const outerParens = (s) => {
    if (!s.startsWith('(') || !s.endsWith(')')) return s;
    let d = 0;
    for (let i = 0; i < s.length; i++) { if (s[i] === '(') d++; else if (s[i] === ')') d--; else if (s[i] === ',' && d === 1) return s; if (d === 0 && i < s.length - 1) return s; } // a top-level comma: a tuple, whose parentheses are its own
    if (/^\(map\[\] : /.test(s) || /^\(var \w+: (set|OSet|OMap)</.test(s)) return s; // a typed empty literal keeps its parentheses
    return s.slice(1, -1);
  };
  const isLiteralish = (node) => { while (ts.isParenthesizedExpression(node)) node = node.expression; return ts.isArrayLiteralExpression(node) || ts.isObjectLiteralExpression(node) || ts.isNumericLiteral(node) || ts.isStringLiteral(node) || ts.isTemplateExpression(node) || ts.isNoSubstitutionTemplateLiteral(node) || node.kind === K.TrueKeyword || node.kind === K.FalseKeyword; };
  function coerce(code, node, expected) {
    if (!expected) return code;
    const sourceT = typeOf(node), nt = isPromiseT(sourceT) && !(isHandleT(sourceT) && isPromiseT(baseOf(expected))) ? promiseResultType(node) : sourceT; // a handle into a promise slot stays the handle, and so does a handle into its optional slot (`Promise<X> | null`): Some(handle), never the absent constant its settled value would read as
    if (nt === sourceT && isPromiseT(sourceT) && isHandleT(sourceT)) { // a call of a same-file async unit reads its settled value, so no term names the promise it made: a handle slot cannot hold it
      let c = node; while (ts.isParenthesizedExpression(c)) c = c.expression;
      const d = ts.isCallExpression(c) ? checker.getResolvedSignature(c)?.declaration : null, u = d && [...fns.values()].find((x) => x.fn === d);
      if (u && u.isAsync) fail(node, 'a promise a same-file async unit returns, stored as a handle: the call reads its settled value, so no term names that promise; hold a promise an outside call returns, or await it');
    }
    const members = sums.get(dtype(expected, node));
    if (members && dtype(nt, node) !== dtype(expected, node)) {
      const matches = members.filter((m) => checker.isTypeAssignableTo(nt, m.t));
      if (matches.length === 1) { const m = matches[0]; return `${m.ctor}(${convertD(code, dtype(nt, node), m.d)})`; }
    }
    if (isNullish(nt)) return convert(code, nt, expected, node);
    if ((expected.flags & TF.Void) && !(expected.flags & TF.Union)) return 'Unit'; // a void slot takes Unit, whatever was written
    if (isLiteralish(node)) {
      // a literal is already built in the expected shape; only absence needs lifting
      if (isOptional(expected) && !isOptional(nt) && !isNullish(nt)) { usesOption = true; return someD(convertD(code, dtype(nt, node), innerOf(dtype(expected, node))), dtype(expected, node)); }
      if (dtype(expected, node) === 'Any' && dtype(nt, node) !== 'Any') return convert(code, nt, expected, node);
      return code;
    }
    if (isOptional(expected)) {
      if (isOptional(nt)) return convert(code, nt, expected, node);
      if (isNullish(nt)) return missingD(dtype(expected, node), nt.flags & TF.Null ? 'Null' : 'Undef');
      if (isAny(nt)) return liftAny(code, dtype(expected, node), hasAbsence(expected, TF.Undefined), hasAbsence(expected, TF.Null)); // an any value may be the absence the slot admits
      usesOption = true;
      return someD(convertD(code, dtype(nt, node), innerOf(dtype(expected, node))), dtype(expected, node)); // the union may flatten several literals beside null
    }
    return convert(code, nt, expected, node);
  }
  // a value of type `from` where a value of type `to` is expected: identity when the Dafny types agree,
  // otherwise an uninterpreted conversion (opaque in or out of Any, a cast between record shapes)
  function convert(code, from, to, node) {
    if (!from || !to) return code;
    return convertToD(code, from, dtype(to, node), node);
  }
  // a Dafny target still needs the source type to identify Option.None
  function convertToD(code, from, td, node) {
    const fd = dtype(from, node);
    if (node && fd !== td) { const why = typeAssertion(checker, node); if (why) fail(node, `type-assertion: ${why}`); } // a value whose type nothing checked, converted where its reading does not carry it: the lint's test on the same node
    if (node && fd !== td && (assertionHeld(checker, node) || isAny(from)) && outsideSlot(checker, node)) gradedStep('type-assertion', node, `as_${fd}_${td}`, [code.slice(0, 80)]); // handed to the outside as it is (common.mjs outsideSlot)
    if (node && fd !== td && broken('assertion-read') && (assertionHeld(checker, node) || isAny(from)) && outsideSlot(checker, node)) return `${external(`as_${mangle(td)}_unread`, [], td)}()`; // tests/break.mjs assertion-read: the handed conversion stops reading its value
    if (node && optionalD(fd) && !optionalD(td) && td !== 'Any') { let c = node; while (ts.isParenthesizedExpression(c)) c = c.expression; if (maybeCapture(c)) fail(node, 'a capture of a group that may not take part (undefined when it does not, whatever TypeScript says) is read where a string is expected; read it as present or absent (`?? d`, a test)'); } // common.mjs matchCapture, matchGroupRead
    if (isNullish(from)) {
      if (optionalD(td)) return missingD(td, from.flags & TF.Null ? 'Null' : 'Undef');
      if (td === 'Any') return `${external(from.flags & TF.Null ? 'Any_null' : 'Any_undefined', [], anyType())}()`;
      if (td === 'Absent') return absentValue(from);
    }
    if (fd.startsWith('Option<') && td.startsWith('Nullish<')) {
      const v = `no_${hash(code).slice(0, 4)}`;
      return `(var ${v} := ${code}; if ${v}.Some? then Nullish.Some(${convertD(`${v}.value`, innerOf(fd), innerOf(td))}) else Nullish.${hasAbsence(from, TF.Null) ? 'Null' : 'Undef'})`;
    }
    return convertD(code, fd, td);
  }
  const innerOf = (d) => d.slice(d.indexOf('<') + 1, -1);
  function convertD(code, fd, td) {
    if (fd === td) return code;
    const targetMembers = sums.get(td);
    const sourceMembers = sums.get(fd);
    if (sourceMembers && targetMembers && sourceMembers.every((m) => targetMembers.filter((v) => v.d === m.d).length === 1)) return sumCases(code, sourceMembers, (m, v) => convertD(`${v}.${m.field}`, m.d, td));
    if (targetMembers) { const matches = targetMembers.filter((m) => m.d === fd); if (matches.length === 1) return `${matches[0].ctor}(${code})`; }
    if (fd === 'Absent' && optionalD(td)) return td.startsWith('Nullish<') ? `(if (${code}).Null? then Nullish.Null else Nullish.Undef)` : 'None';
    if (fd === 'Any' && td.startsWith('Nullish<')) return `${external(`Any_as_${mangle(td)}`, ['Any'], td)}(${code})`;
    if (td.startsWith('Nullish<')) {
      if (optionalD(fd)) { const v = `no_${hash(code).slice(0, 4)}`; return `(var ${v} := ${code}; if ${v}.Some? then Nullish.Some(${convertD(`${v}.value`, innerOf(fd), innerOf(td))}) else ${fd.startsWith('Nullish<') ? `if ${v}.Null? then Nullish.Null else Nullish.Undef` : 'Nullish.Undef'})`; }
      return `Nullish.Some(${convertD(code, fd, innerOf(td))})`;
    }
    if (fd.startsWith('Nullish<') && td.startsWith('Option<')) {
      const v = `no_${hash(code).slice(0, 4)}`;
      return `(var ${v} := ${code}; if ${v}.Some? then Some(${convertD(`${v}.value`, innerOf(fd), innerOf(td))}) else None)`;
    }
    if (td === 'JsxNode') {
      jsxType();
      if (fd === 'string') return `JsxText(${code})`;
      if (fd === 'int' || fd === 'real' || fd === 'BigInt') return `JsxText(${external('text_of_number', [fd], 'string')}(${code}))`;
      if (fd === 'bool' || fd === 'Unit' || fd === 'Absent') return 'JsxNothing';
      if (fd === 'Any') return `${external('node_of_Any', ['Any'], 'JsxNode')}(${code})`;
      if (optionalD(fd)) { usesOption = true; const v = `jn_${hash(code).slice(0, 4)}`; return `(var ${v} := ${code}; if ${v}.Some? then ${convertD(`${v}.value`, innerOf(fd), 'JsxNode')} else JsxNothing)`; }
      if (fd.startsWith('seq<')) { const el = fd.slice(4, -1); if (el === 'JsxNode') return `JsxList(${code})`; const v = `js_${hash(code).slice(0, 4)}`; return `(var ${v} := ${code}; JsxList(seq(|${v}|, (i: int) requires 0 <= i < |${v}| => ${convertD(`${v}[i]`, el, 'JsxNode')})))`; }
    }
    if (td === 'Unit') return 'Unit';
    if (td === 'Any' && code === 'None') return `${external('Any_undefined', [], 'Any')}()`; // `undefined` as an opaque value
    if (td === 'Any') return `${external(`Any_of_${fd.includes('->') ? 'fn_' : ''}${mangle(fd)}`, [fd], 'Any')}(${code})`;
    if (fd === 'Any') return `${external(`Any_as_${td.includes('->') ? 'fn_' : ''}${mangle(td)}`, ['Any'], td)}(${code})`;
    if (td.startsWith('Option<') && !fd.startsWith('Option<')) { usesOption = true; return `Some(${convertD(code, fd, innerOf(td))})`; }
    if (td.startsWith('Option<') && fd.startsWith('Option<')) { usesOption = true; const v = `o_${hash(code).slice(0, 4)}`; return `(var ${v} := ${code}; if ${v}.Some? then Some(${convertD(`${v}.value`, innerOf(fd), innerOf(td))}) else None)`; }
    if (isDictD(td) && !isDictD(fd)) return `${external(`cast_${mangle(fd)}_${mangle(td)}_source_${hash(sf.text)}`, [fd], td)}(${code})`; // a record read as a dictionary: its key order is the order its fields were created in, which the record value does not hold, so the conversion is named by the source text (two files that differ never share it)
    return `${external(`cast_${mangle(fd)}_${mangle(td)}`, [fd], td)}(${code})`;
  }
  const strEsc = (s) => {
    if (loneSurrogate(s)) fail(sf, `string-code-unit: ${LONE_SURROGATE_WHY}`); // one decision with the lint (lower.mjs)
    return '"' + Array.from(s, (c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) > 126 ? `\\U{${c.charCodeAt(0).toString(16)}}` : JSON.stringify(c).slice(1, -1)).join('') + '"';
  };

  // JavaScript truthiness of a value used as a condition, by its static type
  function truthy(n) {
    while (ts.isParenthesizedExpression(n)) n = n.expression;
    if (containsValueStep(n) || (containsEffect(n) && !isAny(typeOf(n)))) return valueTruth(expr(n), dtype(typeOf(n), n));
    if (ts.isBinaryExpression(n) && (n.operatorToken.kind === K.AmpersandAmpersandToken || n.operatorToken.kind === K.BarBarToken)) {
      const and = n.operatorToken.kind === K.AmpersandAmpersandToken, l = truthy(n.left), pr = rightParts(() => truthy(n.right), false);
      if (pr.names.size) return shortCircuit(n, outerParens(l), and, and ? 'false' : 'true', pr, false);
      pending.push(...pr.lines); // no name rebound: the lines stay where they were hoisted
      return `(${l} ${and ? '&&' : '||'} ${pr.text})`;
    }
    if (ts.isPrefixUnaryExpression(n) && n.operator === K.ExclamationToken) return `!(${outerParens(truthy(n.operand))})`;
    const t = typeOf(n);
    { // the truth of a dictionary read typed without absence: an owned key the truth of its value, a prototype name a
      // function or the prototype object (true), any other key undefined (false)
      const src = !isOptional(t) && !isNullish(t) && !isAny(t) ? dictSource(n) : null, dict = src ? dictRead(src) : null;
      if (dict && !isOptional(dict.valueType) && !isNullish(dict.valueType) && !isAny(dict.valueType)) {
        const vt = dict.valueType, v = `${dict.map}[${dict.key}]`, ms = sums.get(dtype(vt, n));
        const present = ms ? sumTruth(v, ms) : vt.flags & TF.BooleanLike ? v : vt.flags & TF.StringLike ? `(|${v}| > 0)` : vt.flags & (TF.NumberLike | TF.BigIntLike) ? `(${v} != ${real ? '0.0' : '0'})` : 'true';
        return `(if ${dict.key} in ${dict.map} then ${present} else ${missingKey(dict, n, () => 'true', 'false')})`;
      }
      if (!src && !isOptional(t) && !isNullish(t) && !isAny(t)) untracedDictValue(n, n, 'a truth test');
    }
    if (isOptional(t)) {
      const inner = baseOf(t);
      const v = rawOperand(n);
      const choices = sums.get(innerOf(dtype(t, n)));
      if (choices) return `(${v}.Some? && ${sumTruth(`${v}.value`, choices)})`;
      if (inner.flags & TF.BooleanLike) return `(${v}.Some? && ${v}.value)`;
      if (inner.flags & TF.StringLike) return `(${v}.Some? && |${v}.value| > 0)`;
      if (inner.flags & TF.NumberLike) return `(${v}.Some? && ${v}.value != ${real ? '0.0' : '0'})`;
      return `${v}.Some?`;
    }
    if (isAny(t)) {
      // `a?.b` whose field is `any`: TypeScript collapses the type to any, the translation still lifts the chain to an Option
      const chained = (() => { let e = n; while (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e) || ts.isCallExpression(e)) { if (e.questionDotToken) return true; e = e.expression; } return false; })();
      if (chained) { usesOption = true; const v = `ot_${hash(n.getText(sf)).slice(0, 4)}`; return `(var ${v} := ${expr(n)}; ${v}.Some? && ${external('truthy_Any', ['Any'], 'bool')}(${v}.value))`; }
      return `${external('truthy_Any', ['Any'], 'bool')}(${expr(n)})`;
    }
    const members = sums.get(dtype(t, n));
    if (members) return sumTruth(expr(n), members);
    if (t.flags & TF.BooleanLike) return expr(n);
    if (t.flags & TF.StringLike) return `(|${expr(n)}| > 0)`;
    if (t.flags & (TF.NumberLike | TF.BigIntLike)) return `(${expr(n)} != ${real ? '0.0' : '0'})`;
    if (isNullish(t)) return 'false';
    // a value read opaque though its type is no `any` (a union no sum reads, holding 0, 0n or ""; a type parameter) has
    // the opaque truth valueTruth gives it, uninterpreted: no static truth holds of every one of its values
    { const d = dtype(t, n); if (d === 'Any' || unitTParams().includes(d)) return valueTruth(expr(n), d); }
    return 'true';
  }

  // ----- expressions -----
  // a value step fixes the evaluation point of every operand in its enclosing expression
  let valueOperands = null;
  let valueNames = null;
  function valueName() {
    if (!valueNames) {
      valueNames = analyze('value-names', () => {
      const valueNames = new Set();
      const walk = (n) => { if (ts.isIdentifier(n)) { const name = dn(n.text); valueNames.add(name.match(/^ov[0-9]+_/)?.[0] ?? name); } ts.forEachChild(n, walk); };
      walk(sf);
      return valueNames;
      });
    }
    let name;
    do { name = `ov${tempCount++}_`; } while (valueNames.has(name));
    return name;
  }
  function containsValueStep(n) {
    if (!n || ts.isFunctionLike(n)) return false;
    if (isAssign(n) || isUpdate(n) || ts.isCommaListExpression(n) || (ts.isBinaryExpression(n) && n.operatorToken.kind === K.CommaToken)) return true;
    let found = false; ts.forEachChild(n, (c) => { if (containsValueStep(c)) found = true; }); return found;
  }
  // truthiness uses the captured value, including the union reading's member tags
  function valueTruth(value, d) {
    if (optionalD(d)) return `(${value}.Some? && ${valueTruth(`${value}.value`, innerOf(d))})`;
    const members = sums.get(d);
    if (members) return sumTruth(value, members);
    if (d === 'bool') return value;
    if (d === 'string') return `(|${value}| > 0)`;
    if (d === 'int' || d === 'real' || d === 'BigInt') return `(${value} != ${d === 'real' ? '0.0' : '0'})`; // 0n is falsy as 0 is
    if (d === 'Unit' || d === 'Absent') return 'false';
    if (d === 'Any' || unitTParams().includes(d)) return `${external(`truthy_${mangle(d)}`, [d], 'bool')}(${value})`;
    return 'true';
  }
  // unknown truthiness keeps the source text in its uninterpreted predicate
  function logicalTruth(value, d, node) {
    if (optionalD(d)) return `(${value}.Some? && ${logicalTruth(`${value}.value`, innerOf(d), node)})`;
    if (d === 'Any' || d.startsWith('Ext_') || unitTParams().includes(d)) return `${external(`logic_truth_${hash(node.getText(sf))}`, [d], 'bool')}(${value})`;
    return valueTruth(value, d);
  }
  function valueBranch(read) {
    const saved = valueOperands;
    valueOperands = saved ? new Map(saved) : null;
    try { return wrapLet(capture(read)); } finally { valueOperands = saved; }
  }
  function valueBind(code) {
    const name = valueName();
    pending.push(`var ${name} := ${outerParens(code)};`);
    return name;
  }
  // a compound write `t op= v` to a local whose real type is Any (common.mjs assertionHeld: a held value reaches it):
  // the operation on the real values, the uninterpreted operator over Any the binary form reads (`t + v` on Any); null
  // for any other compound write, read by the target's own operator
  function heldCompound(e) {
    if (!ts.isIdentifier(e.left) || !isAny(typeOf(e.left))) return null;
    const names = { [K.PlusEqualsToken]: 'plus', [K.MinusEqualsToken]: 'minus', [K.AsteriskEqualsToken]: 'times' }, nm = names[e.operatorToken.kind];
    if (!nm) fail(e, 'type-assertion: a compound write other than +=, -=, *= to a local holding a value whose type nothing checked is not translated'); // the rule prefix joins this site to its reading (lower.mjs auditSites)
    return (cur, right) => { const A = anyType(); return `${external(`op_${nm}_Any`, [A, A], A)}(${cur}, ${expr(right, anyTarget())})`; };
  }
  function operatorValue(n) {
    if (!core) fail(n, 'value updates need --core');
    const update = isUpdate(n), target = update ? n.operand : n.left;
    const op = update ? n.operator : n.operatorToken.kind;
    const world = isWorldField(target) || isInstanceWorldField(target);
    const setter = accessorOf(target, 'set');
    // a receiver path captures its record before the right side can make transitions
    if (ts.isPropertyAccessExpression(target) && receiverRecordPath(checker, target) && !thisParamOf(currentUnit)) {
      let field = target; while (field.expression.kind !== K.ThisKeyword) field = field.expression;
      expr(field);
    }
    if (setter && !setter.isStatic && target.expression.kind !== K.ThisKeyword) expr(target.expression);
    let key = null, receiver = null;
    if (ts.isElementAccessExpression(target)) {
      if (!ts.isIdentifier(target.expression)) fail(target, 'assignment value needs a named array or dictionary');
      receiver = valueBind(expr(target.expression));
      key = valueBind(isArrayLike(checker, baseOf(typeOf(target.expression))) ? index(target.argumentExpression) : expr(target.argumentExpression));
    } else if (world) receiver = target.expression.kind === K.ThisKeyword ? SELF : valueBind(expr(target.expression));
    const old = update || op !== K.EqualsToken ? valueBind(expr(target)) : null;
    const rhs = update ? (typeOf(target).flags & TF.BigIntLike ? '1' : one()) : expr(n.right);
    const symbol = update ? (op === K.PlusPlusToken ? '+' : '-') : op === K.PlusEqualsToken ? '+' : op === K.MinusEqualsToken ? '-' : op === K.AsteriskEqualsToken ? '*' : null;
    if (!update && valueAssignmentWhy(op)) fail(n, `assignment-expression: ${valueAssignmentWhy(op)}`); // one decision with the lint (lower.mjs)
    const value = valueBind(!update && heldCompound(n) ? heldCompound(n)(old, n.right) : symbol ? `${old} ${symbol} ${rhs}` : rhs);
    const storedAs = (d) => convertToD(value, typeOf(n), d, n);
    const moduleDecl = moduleState(checker, target, sf), staticDecl = staticCell(target);
    if (moduleDecl) {
      const d = dtype(typeOf(moduleDecl.name), target);
      hoist(`${moduleAccessor(target, 'set', d)}(${WORLD}, ${storedAs(d)})`, 'Unit');
    } else if (staticDecl) { // a static field of a same-file class: its world cell's setter
      const d = dtype(checker.getTypeAtLocation(staticDecl.decl.name), target);
      hoist(`${staticAccessor(staticDecl, 'set', d)}(${WORLD}, ${storedAs(d)})`, 'Unit');
    } else if (setter) {
      accessorCall(setter, target, [storedAs(dtype(typeOf(setter.params[0].name), target))]);
    } else if (world) {
      const onThis = isWorldField(target), cls = onThis ? currentUnit.cls : sameFileClassOf(typeOf(target.expression));
      const p = checker.getPropertyOfType(checker.getTypeAtLocation(cls.name), target.name.text);
      const dt = p ? checker.getTypeOfSymbolAtLocation(p, target) : typeOf(target), d = dtype(dt, target);
      const stored = storedAs(d);
      hoist(`${onThis ? worldFieldAccessor(target, 'set', [{ d }]) : fieldAccessor(classTypeD(cls), target.name.text, 'set', d)}(${WORLD}, ${receiver}, ${stored})`, 'Unit');
    } else {
      let binding;
      if (ts.isElementAccessExpression(target)) {
        const root = target.expression;
        const ix = !isArrayLike(checker, baseOf(typeOf(root))) ? stringIndex(baseOf(typeOf(root))) : null;
        if (ix && dictCarrier(root)) { // a dictionary entry written in a value (`(acc[k] = v), acc`): the statement's reading, DictPut on the ordered carrier, a primitive written to '__proto__' ignored
          const pw = update ? null : protoKeyWrite(checker, target.argumentExpression, n.right);
          if (pw === 'prototype') fail(n, 'prototype: a key that may be \'__proto__\' with an object or null value replaces the prototype');
          const put = (k) => `DictPut(${receiver}, ${k}, ${outerParens(storedAs(dtype(ix.type, target)))})`;
          binding = [root.text, pw === 'free' ? put(key) : `(if ${key} == ${strEsc('__proto__')} && ${key} !in ${receiver}.m then ${receiver} else ${put(key)})`, root];
        } else
        binding = [root.text, `${receiver}[${key} := ${storedAs(dtype(typeOf(target), target))}]`, root];
      } else binding = pathUpdate(target, (cur, p, ft) => storedAs(dtype(ft, target)));
      if (!binding) return update && ts.isPostfixUnaryExpression(n) ? old : value;
      const [name, code, root] = binding, sym = checker.getSymbolAtLocation(root);
      const d = letTypeOf(sym) ?? dtype(symType(sym, root), root);
      const from = ts.isIdentifier(target) ? dtype(typeOf(n), n) : d;
      pending.push(`var ${dn(name)}: ${d} := ${ts.isIdentifier(target) ? storedAs(d) : convertD(code, from, d)};`);
    }
    return update && ts.isPostfixUnaryExpression(n) ? old : value;
  }
  const templateStrings = new Map(); // a tagged template's literal node -> the code of its strings object, its tag's first argument
  function expr(n, expected) {
    if (asyncOpaqueAt(n)) return opaqueExpression(n, expected); // the async family's opaque step (opaque-async.mjs)
    if (templateStrings.has(n)) return templateStrings.get(n);
    { const er = erasedReferenceSlot(checker, n); if (er) fail(n, `${er.rule}: ${er.message}`); } // a reference whose type an assertion erased, where it is compared by identity: one test with the lint
    const start = !valueOperands && containsValueStep(n);
    if (start) valueOperands = new Map();
    try {
      if (!valueOperands) return expressionValue(n, expected);
      if (ts.isParenthesizedExpression(n)) return expr(n.expression, expected);
      const cached = valueOperands.get(n);
      const d = dtype(expected ?? typeOf(n), n);
      if (cached) return convertToD(cached.code, cached.t, d, n);
      // eager binary operands are captured in source order, even when a specialised rule reuses them
      if (ts.isBinaryExpression(n) && !isAssign(n) && ![K.AmpersandAmpersandToken, K.BarBarToken, K.QuestionQuestionToken, K.InstanceOfKeyword].includes(n.operatorToken.kind)) {
        expr(n.left); expr(n.right);
      }
      if (ts.isObjectLiteralExpression(n) && n.properties.some(ts.isSpreadAssignment)) {
        for (const p of n.properties) {
          if (ts.isSpreadAssignment(p)) expr(p.expression);
          else if (ts.isShorthandPropertyAssignment(p)) expr(p.name);
          else if (ts.isPropertyAssignment(p)) { if (ts.isComputedPropertyName(p.name)) expr(p.name.expression); expr(p.initializer); }
        }
      }
      let code = isAssign(n) || isUpdate(n) ? coerce(operatorValue(n), n, expected) : expressionValue(n, expected);
      // null literals carry their enclosing target type; None alone has no inferable type
      if (n.kind !== K.NullKeyword && !(ts.isIdentifier(n) && n.text === 'undefined')) code = valueBind(code);
      valueOperands.set(n, { code, d, t: expected ?? typeOf(n) });
      return code;
    } finally { if (start) valueOperands = null; }
  }
  function expressionValue(n, expected) {
    switch (n.kind) {
      case K.ParenthesizedExpression: return expr(n.expression, expected);
      case K.ConditionalExpression: {
        const tt = expected ?? typeOf(n);
        if (containsEffect(n.whenTrue) || containsEffect(n.whenFalse)) {
          // `cond ? await a() : b`: the branch's transitions happen only when it is taken; the world and the value come out as one pair
          if (!unitEffectful()) fail(n, 'internal: an effect in a conditional branch of a pure unit');
          if (!isAny(tt)) dtype(tt, n); // the result's type is read first, as it always was
          const cond = outerParens(truthy(n.condition));
          const pa = operandParts(() => expr(n.whenTrue, tt)), pb = operandParts(() => expr(n.whenFalse, tt));
          if (pa.names.size || pb.names.size) return carried(n, cond, pa, pb, true);
          const arm = (p) => { const body = `(${WORLD}, ${outerParens(p.text)})`; return p.lines.length ? `(\n${indentBlock(`${p.lines.join('\n')}\n${body}`)}\n)` : body; }; // branchWithWorld's pair
          const tv = valueOperands ? valueName() : `t${tempCount++}_`;
          pending.push(`var (${WORLD}, ${tv}) := if ${cond} then ${arm(pa)} else ${arm(pb)};`);
          return tv;
        }
        if (valueOperands) {
          const cond = truthy(n.condition);
          const saved = valueOperands, branch = (e) => { valueOperands = new Map(saved); try { return operandParts(() => expr(e, tt)); } finally { valueOperands = saved; } }; // valueBranch's own operand map
          const pa = branch(n.whenTrue), pb = branch(n.whenFalse);
          if (pa.names.size || pb.names.size) return carried(n, cond, pa, pb, false);
          const arm = (p) => wrapLet(p.lines.length ? `${p.lines.join('\n')}\n${p.text}` : p.text); // valueBranch's text
          return `(if ${cond} then ${arm(pa)} else ${arm(pb)})`;
        }
        const cond = outerParens(truthy(n.condition));
        const pa = operandParts(() => expr(n.whenTrue, tt)), pb = operandParts(() => expr(n.whenFalse, tt));
        if (pa.names.size || pb.names.size) return carried(n, cond, pa, pb, false);
        pending.push(...pa.lines, ...pb.lines); // no name rebound: the lines stay where they were hoisted
        return `(if ${cond} then ${outerParens(pa.text)} else ${outerParens(pb.text)})`;
      }
      default: return coerce(rawExpr(n, expected), n, expected);
    }
  }
  // a module const initializer built from literals and other such consts with + - * (unary minus, parentheses): read as
  // its value, so the dependency is in the proof and a refactor of the expression with the same value is proved
  function constArithmetic(e, seen) {
    if (ts.isParenthesizedExpression(e)) return constArithmetic(e.expression, seen);
    if (ts.isNumericLiteral(e) || ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e) || [K.TrueKeyword, K.FalseKeyword].includes(e.kind)) return !(ts.isNumericLiteral(e) && /[.eE]/.test(e.text) && !/^0[xXoObB]/.test(e.text));
    if (ts.isPrefixUnaryExpression(e) && e.operator === K.MinusToken) return constArithmetic(e.operand, seen);
    if (ts.isBinaryExpression(e) && [K.PlusToken, K.MinusToken, K.AsteriskToken].includes(e.operatorToken.kind)) return constArithmetic(e.left, seen) && constArithmetic(e.right, seen);
    if (ts.isIdentifier(e)) {
      const o = originOf(checker, e, sf, null);
      if (o.kind !== 'module' || !o.decl || !ts.isVariableDeclaration(o.decl) || !o.decl.initializer || seen.has(o.decl) || moduleState(checker, e, sf)) return false;
      return constArithmetic(o.decl.initializer, new Set([...seen, o.decl]));
    }
    return false;
  }
  // a shorthand property `{ x }` reads the local x: its storage is the local's declared type, not the property's type
  // (the property takes the type a guard narrowed x to), so a narrowed read of a local that may be absent unwraps it
  function readOrigin(n) {
    const o = originOf(checker, n, sf, currentUnit?.node ?? null);
    const p = n.parent;
    if (!p || !ts.isShorthandPropertyAssignment(p) || p.name !== n) return o;
    const vs = checker.getShorthandAssignmentValueSymbol(p);
    if (!vs) return o;
    const vc = Object.create(checker); vc.getSymbolAtLocation = () => vs;
    const vo = originOf(vc, n, sf, currentUnit?.node ?? null);
    return vo.kind === 'local' ? vo : o;
  }
  // the certificate row of a slot an expression row grades (lint.mjs OPAQUE_ROWS; amendment A5): its span is the
  // occurrence's own, and it covers the statements wholly inside that span (opaque.mjs statementCount): an opaque value
  // inside a statement leaves the statement's own reading exact
  const gradedSeen = new Set();
  function gradedStep(rule, node, id, reads) {
    const u = currentUnit; if (!u || !node?.getStart) return;
    const k = `${u.name}:${rule}:${node.getStart(sf)}:${node.getEnd()}`; if (gradedSeen.has(k)) return; gradedSeen.add(k);
    const a = sf.getLineAndCharacterOfPosition(node.getStart(sf)), z = sf.getLineAndCharacterOfPosition(node.getEnd());
    const rows = opaqueRows.get(u.name) ?? []; rows.push(opaqueEntry({ rule, line: a.line + 1, id, reads, writes: [], construct: 'expression', span: [a.line + 1, a.character + 1, z.line + 1, z.character + 1], statements: statementCount([node]) })); opaqueRows.set(u.name, rows);
  }
  // any other read of an object after a call that may change it (common.mjs worldForm 'value', design/w1g-opaque-handed.md):
  // the object as the world holds it now, read exactly from there (a copy, an element, a library read, the result)
  function handleNow(n, read) {
    worldUsed.add(n);
    if (broken('handle-value')) { n.__worldNow = true; try { return read(); } finally { n.__worldNow = false; } } // tests/break.mjs handle-value: the read takes the object as it was before the call
    const now = nowOf(n);
    n.__worldNow = true; let parts; try { parts = captureParts(read); } finally { n.__worldNow = false; }
    const lines = parts.lines.map((l) => renameIn(l, now.name, now.t)), text = renameIn(parts.text, now.name, now.t);
    if (![...lines, text].some((x) => x.includes(now.t))) fail(n, `read-after-call: \`${n.getText(sf).slice(0, 60)}\` is read after a call that may change it, and this reading holds the object under another name here, so it cannot read it as the world holds it`);
    pending.push(now.line, ...lines);
    gradedStep('read-after-call', n, now.line.match(/:= (\w+)\(/)?.[1] ?? 'now', ['world', now.name]);
    return text;
  }
  function ident(n) {
    if (worldAfter?.get(n) === 'value' && !n.__worldNow) return handleNow(n, () => ident(n));
    if (n.text === 'undefined') return absentValue(typeOf(n));
    { let u = n; while (ts.isParenthesizedExpression(u.parent)) u = u.parent; const lit = !(ts.isPropertyAccessExpression(u.parent) && u.parent.name.text === 'lastIndex') && n.getSourceFile() === sf ? heldRegexLiteral(n, checker) : null; if (lit) return expr(lit); } // a pattern held in a const nothing changes, run by a call that ignores lastIndex: its literal (common.mjs heldRegexLiteral)
    const o = readOrigin(n);
    const state = moduleState(checker, n, sf);
    if (state) {
      const dt = checker.getTypeAtLocation(state.name), d = dtype(dt, n);
      const code = hoist(`${moduleAccessor(n, 'get', d)}(${WORLD})`, d);
      if (heldAtAny(dt, typeOf(n))) return convert(code, dt, typeOf(n), n);
      return isOptional(dt) && !isOptional(typeOf(n)) && !isNullish(typeOf(n)) ? `${code}.value` : code;
    }
    if (outsideRoot(checker, n, sf, currentUnit?.node) && n.text !== 'require') { const d = dtype(typeOf(n), n); addPrelude('World', 'type World'); return hoist(`${external(`global_read_${n.text}`, ['World'], `(World, ${d})`)}(${WORLD})`, d); }
    if (libGlobalRoot(checker, n, sf, currentUnit?.node ?? null)) { if (isCallable(typeOf(n))) fail(n, `${n.text} is a function value; call it`); const d = dtype(typeOf(n), n); addPrelude('World', 'type World'); return hoist(`${external(`global_read_${n.text}`, ['World'], `(World, ${d})`)}(${WORLD})`, d); } // a lib or runtime global: a world read
    if (o.kind === 'module' && o.decl?.initializer && (ts.isLiteralExpression(o.decl.initializer) || [K.TrueKeyword, K.FalseKeyword].includes(o.decl.initializer.kind) || (ts.isPrefixUnaryExpression(o.decl.initializer) && o.decl.initializer.operator === K.MinusToken && ts.isNumericLiteral(o.decl.initializer.operand))) && !(typeOf(n).flags & TF.Object)) return expr(o.decl.initializer);
    if (o.kind === 'module' && o.decl?.initializer && !(typeOf(n).flags & TF.Object) && constArithmetic(o.decl.initializer, new Set([o.decl]))) return `(${expr(o.decl.initializer, typeOf(n))})`; // literals and other such consts under + - *: the value itself
    // any other module const: a bodiless constant keyed by its declaration and the same-file declarations it reads, so a
    // changed dependency (\`const B = A + 1\` when A changes) is another constant
    if (o.kind === 'module' && o.decl?.initializer && !isCallable(typeOf(n))) return `${external(`${n.text}_${hash(iteratorProgram(o.decl))}`, [], dtype(typeOf(n), n))}()`;
    if (o.kind === 'import' || o.kind === 'other' || o.kind === 'module') return externalValue(n);
    if (o.kind === 'global') return externalValue(n);
    let code = dn(n.text);
    const LT = letTypeOf(o.sym);
    if (LT) { if (payloadRead(checker, n) === n && !guardedReads.has(n)) fail(n, 'definite-assignment: a read TypeScript does not check, of a let that may be unassigned here'); if (optionalD(LT) && !isOptional(typeOf(n)) && !isNullish(typeOf(n))) code += '.value'; return code; } // an absent let is an option; a plain read is its payload where TypeScript checked a write or the statement's test did
    if (o.sym && o.sym.valueDeclaration && o.kind === 'local') {
      const dt = symType(o.sym, n);
      if (optionalAnyParam(o.sym, n)) return lowerOptionAny(code);
      code = narrowed(code, dt, typeOf(n), n);
      if (isNullish(typeOf(n)) || heldAtAny(dt, typeOf(n))) return code; // a held read is the stored value boxed whole (narrowed)
      const declaredD = dtype(dt, n);
      const members = sums.get(optionalD(declaredD) ? innerOf(declaredD) : declaredD);
      const valueD = optionalD(declaredD) && !isOptional(typeOf(n)) && !isNullish(typeOf(n)) ? innerOf(declaredD) : declaredD;
      if (members && dtype(typeOf(n), n) !== valueD) {
        const matches = members.filter((m) => checker.isTypeAssignableTo(m.t, typeOf(n)));
        if (matches.length === 1) return `${code}.${matches[0].field}`;
        return convertD(code, valueD, dtype(typeOf(n), n));
      }
      if (valueD === 'Any' && !hookBinding(n) && !isAny(typeOf(n))) return narrowAny(code, typeOf(n), n); // a value stored as Any read where a guard narrowed it
      if (optionalD(valueD) && innerOf(valueD) === 'Any' && !hookBinding(n) && !isAny(typeOf(n))) { const hereD = dtype(typeOf(n), n); if (optionalD(hereD) && hereD !== valueD) return convertD(code, valueD, hereD); } // an optional Any narrowed to an optional T: the absence kept, the value cast
    }
    if (real && intVars.has(n.text)) return `(${code} as real)`;
    return code;
  }
  function index(arg) {
    if (ts.isIdentifier(arg) && intVars.has(arg.text)) return dn(arg.text);
    return real ? `(${expr(arg)}).Floor` : outerParens(expr(arg));
  }
  const lenOf = (s) => (real ? `(|${s}| as real)` : `|${s}|`);
  // ToString of a primitive value given as Dafny text: what stringOf reads, for a value already bound (an optional call's present receiver)
  function textOf(code, t, node) {
    if ((t.flags & TF.StringLike) || ((t.flags & TF.Union) && t.types.length > 0 && t.types.every((x) => x.flags & TF.StringLike))) return code;
    if (t.flags & TF.BooleanLike) return `(if ${code} then "true" else "false")`;
    return `${external('to_string', [dtype(t, node)], 'string')}(${code})`;
  }
  function stringOf(e) {
    const t = typeOf(e);
    if ((t.flags & TF.StringLike) || ((t.flags & TF.Union) && t.types.length > 0 && t.types.every((x) => x.flags & TF.StringLike))) return expr(e);
    if (t.flags & TF.BooleanLike) return `(if ${expr(e)} then "true" else "false")`;
    let lit = e; while (ts.isParenthesizedExpression(lit)) lit = lit.expression;
    if (ts.isNumericLiteral(lit)) return strEsc(String(Number(lit.text)));
    if (ts.isPrefixUnaryExpression(lit) && lit.operator === K.MinusToken && ts.isNumericLiteral(lit.operand)) return strEsc(String(-Number(lit.operand.text)));
    const id = external('to_string', [dtype(t, e)], 'string');
    return `${id}(${expr(e)})`;
  }

  function rawExpr(n, expected) {
    switch (n.kind) {
      case K.Identifier: return ident(n);
      case K.NumericLiteral: return numLit(n.text, n);
      case K.BigIntLiteral: return n.text.replace(/n$/, '');
      case K.StringLiteral: case K.NoSubstitutionTemplateLiteral: return strEsc(n.text);
      case K.TemplateExpression: {
        const parts = [strEsc(n.head.text)];
        for (const sp of n.templateSpans) { parts.push(stringOf(sp.expression)); if (sp.literal.text) parts.push(strEsc(sp.literal.text)); }
        return `(${parts.join(' + ')})`;
      }
      case K.TrueKeyword: return 'true';
      case K.FalseKeyword: return 'false';
      case K.NullKeyword: return absentValue(typeOf(n));
      case K.ThisKeyword: if (worldAfter?.get(n) === 'value' && !n.__worldNow) return handleNow(n, () => rawExpr(n, expected)); if (thisParamOf(currentUnit)) return dn('this'); if (!classOf(currentUnit) && !literalOf(currentUnit)) fail(n, '`this` outside a class method'); return SELF; // a free function's declared `this` parameter is its receiver operand, an ordinary first parameter
      case K.SatisfiesExpression: return expr(n.expression, expected);
      case K.AsExpression: case K.TypeAssertionExpression: {
        // identity at run time; the types may differ, so the value is converted (opaque when they do)
        const tn = n.type;
        if (tn && ts.isTypeReferenceNode(tn) && tn.typeName.getText(sf) === 'const') return expr(n.expression, expected);
        { const real = assertionHeld(checker, n); if (real) return convert(expr(n.expression), typeOf(n.expression), real, n); } // a narrowing assertion: the value keeps its run-time type (the source's, or Any for an any or unknown source)
        const from = typeOf(n.expression), to = typeOf(n), code = expr(n.expression);
        if (bothAbsent(from) && !bothAbsent(to) && isOptional(to)) { const fd = dtype(from, n), td = dtype(to, n); return `${external(`cast_${mangle(fd)}_${mangle(td)}`, [fd], td)}(${code})`; }
        return convert(code, from, to, n);
      }
      case K.AwaitExpression: return awaitExpr(n);
      case K.ArrowFunction: case K.FunctionExpression: {
        if (n.modifiers?.some((m) => m.kind === K.AsyncKeyword)) return opaqueFn(n);
        // a pure lambda when the body is in the subset without effects; otherwise an opaque value keyed by its text (a
        // handler, a thunk with calls inside): the same text on both sides is the same value, a changed one differs
        if (cellWriter(n)) return reactHandler(n) ?? opaqueFn(n); // a held function writing a ref cell: its statements as steps, the write a cell step (design/ref-cell.md); unread, one value keyed by its text
        try { return lambda(n, n.parameters.length); } catch (e) { if (!(e instanceof Unsupported)) throw e; return reactHandler(n) ?? opaqueFn(n); }
      }
      case K.TaggedTemplateExpression: {
        // tag`a${x}b` is the call tag(strings, x) (common.mjs templateRaws): strings is the site's strings object, a
        // bodiless function of its raw parts; String.raw is the template of its raw parts, each hole by ToString
        const raws = templateRaws(n.template), holes = templateHoles(n.template);
        if (!raws) fail(n, 'a tagged template whose raw parts the parser did not keep');
        if (rawTag(checker, n, sf)) { const parts = [strEsc(raws[0])]; holes.forEach((h, i) => { parts.push(stringOf(h)); if (raws[i + 1]) parts.push(strEsc(raws[i + 1])); }); return `(${parts.join(' + ')})`; }
        const lits = ts.isNoSubstitutionTemplateLiteral(n.template) ? [n.template] : [n.template.head, ...n.template.templateSpans.map((sp) => sp.literal)];
        if (lits.some((l) => (l.templateFlags ?? 0) & ts.TokenFlags.ContainsInvalidEscape)) fail(n, 'a tagged template with an invalid escape (its cooked part is undefined, which a string sequence does not hold)');
        const strings = `${external('template_strings', ['seq<string>'], 'seq<string>')}([${raws.map(strEsc).join(', ')}])`;
        const tag = n.tag, o = ts.isIdentifier(tag) ? originOf(checker, tag, sf, currentUnit?.node ?? null) : null;
        if (o?.kind === 'unit' && fns.has(tag.text)) { templateStrings.set(n.template, strings); return unitCall(tag, fns.get(tag.text), n, [n.template, ...holes], checker.getResolvedSignature(n), 0); } // a tag of this file: the call of its unit, its writes and its world as any call's
        const eff = isEffectCall(n);
        const recv = ts.isPropertyAccessExpression(tag) && !tag.questionDotToken ? tag.expression : null;
        const named = recv && ts.isIdentifier(recv) && ['import', 'global'].includes(originOf(checker, recv, sf, currentUnit?.node ?? null).kind); // a namespace, an imported object or a lib global: its name keys the tag
        if (!ts.isIdentifier(tag) && !recv) fail(n, 'a tagged template whose tag is not a name or a member');
        if (!eff && o?.kind !== 'global' && holes.some((h) => !primT(typeOf(h)))) fail(n, 'a tagged template whose tag may write an object it is handed, read without the world');
        if (!eff && recv && !named) fail(n, 'a tagged template whose tag is a method that may write its receiver, read without the world');
        const tsa = checker.resolveName?.('TemplateStringsArray', n, ts.SymbolFlags.Type, false);
        if (!tsa) fail(n, 'a tagged template without the TemplateStringsArray type');
        const arg = { __tupleElem: true, type: checker.getDeclaredTypeOfSymbol(tsa), code: strings, node: n.template };
        const reach = reachOf.reachesFile(tag) ? `_${hash(reachOf.keyText(tag))}` : ''; // a tag of this file is named by the code it reaches (design/reach-keys.md)
        const name = `tag_${mangle(tag.getText(sf))}${reach}_${holes.length}`;
        return recv && !named ? externalCall(name, n, [arg, ...holes], expr(recv, anyTarget()), anyType(), eff) : externalCall(name, n, [arg, ...holes], null, null, eff);
      }
      case K.RegularExpressionLiteral: { addPrelude('Ext_RegExp', 'type Ext_RegExp'); return `${external(`regex_${hash(n.text)}`, [], 'Ext_RegExp')}()`; }
      case K.TypeOfExpression: {
        { let g = n.expression; while (ts.isParenthesizedExpression(g)) g = g.expression; if (libGlobalRoot(checker, g, sf, currentUnit?.node ?? null)) { addPrelude('World', 'type World'); return hoist(`${external(`global_typeof_${g.text}`, ['World'], '(World, string)')}(${WORLD})`, 'string'); } } // whether a lib global exists is a fact of the world, never of its declaration
        { const dt = dictTypeof(n.expression, n); if (dt) return dt; untracedDictValue(n.expression, n, 'typeof'); } // a dictionary read typed without its absence
        // represented alternatives decide the tag; assertion-derived values stay uninterpreted
        return staticTest(n.expression, (t) => { const tag = runtimeTag(t); return tag ? strEsc(tag) : null; }, (v, d) => `${external('typeof', [d], 'string')}(${v})`);
      }
      case K.NonNullExpression: {
        const t = typeOf(n.expression);
        // on a value that may be absent `x!` checks nothing: the absent value flows on or the read through it throws. It is
        // the option's payload where the statement's test (absenceGuard) showed it present; anywhere else refused
        const id = payloadRead(checker, n);
        if ((id ? !guardedReads.has(n) : (nonNullOnAbsent(checker, n) || isOptional(t))) && nonNullHanded(checker, n)) { // handed to the outside as it is (common.mjs nonNullHanded): a function of the option, absent or present
          const fd = dtype(t, n), td = dtype(typeOf(n), n);
          if (fd === td) return expr(n.expression);
          if (broken('nonnull-read')) return `${external(`nonnull_${mangle(td)}_unread`, [], td)}()`; // tests/break.mjs: the handed value stops reading x
          return `${external(`nonnull_${mangle(fd)}_as_${mangle(td)}`, [fd], td)}(${expr(n.expression)})`;
        }
        if (id) {
          if (!guardedReads.has(n)) fail(n, 'non-null-assertion: `x!` on a value that may be null or undefined, outside a statement lean tests first');
          return `${operandNames.get(n) ?? absenceBinding(id)}.value`; // a read operand (m.get(k), xs.find(p)) was bound before the test
        }
        if (nonNullOnAbsent(checker, n) || isOptional(t)) fail(n, 'non-null-assertion: `x!` on a value that may be null or undefined');
        return expr(n.expression);
      }
      case K.PrefixUnaryExpression:
        if (n.operator === K.ExclamationToken) return `!(${outerParens(truthy(n.operand))})`;
        if (n.operator === K.PlusToken) return numberOf(n.operand);
        if (n.operator === K.TildeToken) return bitwiseOf(n, expr);
        return `(-${expr(n.operand)})`;
      case K.CommaListExpression: { let value; for (const e of n.elements) value = expr(e); return value; }
      case K.BinaryExpression: return binary(n);
      case K.JsxElement: case K.JsxSelfClosingElement: case K.JsxFragment: { const code = jsxNode(n); return isAny(typeOf(n)) ? convertD(code, 'JsxNode', 'Any') : code; }
      case K.PropertyAccessExpression: {
        const metaRoot = (x) => { while (ts.isParenthesizedExpression(x) || ts.isAsExpression(x) || ts.isNonNullExpression(x) || ts.isTypeAssertionExpression(x)) x = x.expression; return ts.isMetaProperty(x) && x.keywordToken === K.ImportKeyword; };
        if (metaRoot(n.expression)) { const d = dtype(typeOf(n), n); addPrelude('World', 'type World'); return hoist(`${external(`global_read_import_meta_${n.name.text}`, ['World'], `(World, ${d})`)}(${WORLD})`, d); } // stage 5 rank 16: `import.meta.x` is a world read
        return propAccess(n);
      }
      case K.MetaProperty: { if (n.keywordToken !== K.ImportKeyword) fail(n, 'new.target is not translated'); const d = dtype(typeOf(n), n); addPrelude('World', 'type World'); return hoist(`${external('global_read_import_meta', ['World'], `(World, ${d})`)}(${WORLD})`, d); }
      case K.ElementAccessExpression: return elemAccess(n);
      case K.ArrayLiteralExpression: {
        const ctx = expected ?? checker.getContextualType(n) ?? typeOf(n);
        if ((checker.isTupleType(typeOf(n)) || checker.isTupleType(ctx)) && !dtype(checker.isTupleType(ctx) ? ctx : typeOf(n), n).startsWith('seq<')) {
          const targs = checker.isTupleType(ctx) ? checker.getTypeArguments(ctx) : [];
          const parts = n.elements.flatMap((e) => ts.isSpreadElement(e) ? tupleParts(e.expression) : [e]); // `[...t, x]`: a fixed tuple's elements spread in order (13.2.4.1), a new tuple: its text is never t's
          return `(${parts.map((e, i) => typeof e === 'string' ? e : expr(e, targs[i])).join(', ')})`;
        }
        const base = baseOf(ctx);
        const et = checker.isArrayType(base) ? checker.getTypeArguments(base)[0] : checker.isTupleType(base) ? checker.getTypeArguments(base)[0] : undefined;
        const segs = []; let cur = [];
        for (const e of n.elements) {
          if (ts.isSpreadElement(e)) { if (cur.length) segs.push(`[${cur.join(', ')}]`); cur = []; segs.push(seqOf(e.expression)); }
          else cur.push(expr(e, et));
        }
        if (cur.length || !segs.length) segs.push(`[${cur.join(', ')}]`);
        if (n.elements.length === 1 && ts.isSpreadElement(n.elements[0])) return arrayCopyOf(n.elements[0].expression, segs[0], n); // `[...x]`: a new array (13.2.4.1 ArrayCreate) whose text would be its source's
        return segs.length === 1 ? segs[0] : `(${segs.join(' + ')})`;
      }
      case K.ObjectLiteralExpression: return objectLit(n, expected);
      case K.CallExpression: return call(n);
      case K.NewExpression: return newExpr(n);
      default: return fail(n, `expression ${ts.SyntaxKind[n.kind]} is not translated`);
    }
  }
  // an iterable as a sequence: an array stays; a Set is its items and a Map its entries, in insertion order; a Map or
  // Set iterator is already the sequence it yields
  function seqOf(e) {
    const t = baseOf(typeOf(e));
    if (checker.isTupleType(t) && dtype(t, e).startsWith('(')) { const ds = checker.getTypeArguments(t).map((a) => dtype(a, e)); if (!ds.every((d) => d === ds[0])) fail(e, `a tuple of ${ds.join(', ')} read as a sequence needs one element type`); return `[${tupleParts(e).join(', ')}]`; } // a fixed tuple where a sequence is asked (`[...t]` into an array, `t.concat()`): its elements in order, a new sequence
    if (isAny(t)) return `${external('Any_to_seq', [anyType()], 'seq<Any>')}(${expr(e, anyTarget())})`;
    if (isSetT(t)) { dtype(t, e); return member(expr(e), 'items'); }
    if (isMapT(t)) { dtype(t, e); return `OMapEntries(${outerParens(expr(e))})`; }
    return expr(e);
  }
  // the elements of a fixed tuple, each its projection (a Dafny tuple's `.i`); a tuple with an optional or rest element
  // has no fixed list of elements here and stays refused
  function tupleParts(e) {
    const t = baseOf(typeOf(e));
    if (!fixedTuple(t) || !dtype(t, e).startsWith('(')) return fail(e, `expression SpreadElement is not translated`);
    const code = expr(e), k = checker.getTypeArguments(t).length;
    const base = /^[A-Za-z_][\w']*$/.test(code) ? code : `(${code})`;
    return Array.from({ length: k }, (_, i) => `${base}.${i}`);
  }
  // a write in place (pop, splice, reverse, ...) through a tuple read as a Dafny tuple: the write's result is a sequence,
  // which the tuple-typed name cannot hold (a length-changing write leaves the tuple's type behind as well); refused
  function tupleWrite(recv, name) {
    const t = baseOf(typeOf(recv));
    if (checker.isTupleType(t) && dtype(t, recv).startsWith('(')) fail(recv, `.${name}() on a tuple writes it in place; the tuple is read as a Dafny tuple of its positions, which a sequence cannot replace: copy it first ([...t])`);
  }
  const exactPromiseForm = (n) => promiseReadings.has(`${unparen(n).pos}:${unparen(n).end}`) ? promiseForm(unparen(n), checker, sf) : null;
  // an opaque promise call evaluates its receiver and arguments, then records one outside transition
  function promiseOutsideCall(n, form, awaited) {
    if (!unitEffectful()) fail(n, 'an opaque promise call requires an effectful unit');
    const R = !awaited && isHandleT(typeOf(n)) ? dtype(typeOf(n), n) : dtype(promiseResultType(n), n), types = [], values = [], spread = n.arguments.some(ts.isSpreadElement); // an unconsumed chain of a value with no identity is a handle
    if (form.source) {
      const D = dtype(typeOf(form.source), form.source); let value = expr(form.source);
      if (spread) { const saved = `pr${tempCount++}_`; pending.push(`var ${saved}: ${D} := ${value};`); value = saved; }
      types.push(D); values.push(value);
    }
    if (spread) { const sequence = callSequence([...n.arguments]); types.push(sequence.type); values.push(sequence.code); }
    else for (const a of n.arguments) {
      types.push(dtype(typeOf(a), a));
      values.push(ts.isArrowFunction(a) || ts.isFunctionExpression(a) ? opaqueFn(a) : expr(a));
    }
    // captures and same-file dependencies remain observable when a handler body is opaque
    const free = freeVars(n, null), calls = new Set(); let usesSelf = false;
    const scan = (x) => {
      if (x.kind === K.ThisKeyword) usesSelf = true;
      if (ts.isIdentifier(x) && originOf(checker, x, sf, currentUnit?.node ?? null).kind === 'unit' && fns.has(x.text)) calls.add(x.text);
      if (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && x.expression.expression.kind === K.ThisKeyword && ownUnit(currentUnit, x.expression.name.text)) calls.add(ownUnit(currentUnit, x.expression.name.text).name);
      ts.forEachChild(x, scan);
    };
    scan(n);
    if (usesSelf) { types.push(selfType(currentUnit)); values.push(selfValue(currentUnit)); }
    for (const v of free) { types.push(dtype(symType(v.sym, v.node), v.node)); values.push(dn(v.name)); }
    const callees = [...calls].sort().map((c) => fname(c).replace(new RegExp(`${sfx}$`), ''));
    const name = external(`${spread ? 'call_seq' : 'call_args'}_${awaited ? 'await_' : ''}promise_${form.kind}_${mangle(R)}${callees.length ? '_calls_' + callees.join('_') : ''}`, ['World', ...types], `(World, ${R})`);
    if (calls.size) prelude.set(name, `${prelude.get(name)}\n// CALLS: ${callees.join(',')}`);
    return hoist(`${name}(${[WORLD, ...values].join(', ')})`, R);
  }
  // promise reactions are continuations of the settled source, sharing the exact try fault channel
  const promiseResultType = (n) => checker.getAwaitedType(typeOf(n)) ?? typeOf(n);
  const promiseFailure = (R) => { const P = faultPreds(); return `${external(`throw_${mangle(R)}`, [anyType()], R)}(${P.value}(${WORLD}))`; };
  const promisePair = (v) => `(${WORLD}, ${outerParens(v)})`;
  const promiseGuard = (code, R) => `if ${faultPreds().faulted}(${WORLD}) then ${promisePair(promiseFailure(R))} else ${wrapLet(code)}`;
  function promiseAbsent(rt, n) {
    const R = dtype(rt, n);
    if (R === 'Unit') return 'Unit';
    const missing = checker.getUndefinedType();
    return convert(absentValue(missing), missing, rt, n);
  }
  function promiseValueCode(n, rt) {
    if (!isPromiseT(typeOf(n)) && !exactPromiseForm(n)) {
      return expr(n, rt);
    }
    return convert(settledPromise(n), promiseResultType(n), rt, n);
  }
  function settledPromise(n) {
    n = unparen(n);
    const form = exactPromiseForm(n);
    if (form) return promiseExpression(n, form);
    if (!isPromiseT(typeOf(n))) return expr(n);
    if (ts.isCallExpression(n)) return call(n, true);
    const R = dtype(promiseResultType(n), n), D = dtype(typeOf(n), n);
    const value = expr(n);
    return hoist(`${external('await_value', ['World', D], `(World, ${R})`)}(${WORLD}, ${value})`, R);
  }
  function promiseStatements(list, rt, done, settlement = null) {
    const R = dtype(rt, list[0] ?? currentUnit.node);
    if (!list.length) return done();
    const [s, ...rest] = list;
    const statementKind = inlinePromiseStatementKind(s);
    const more = () => promiseStatements(rest, rt, done, settlement);
    const after = (lines) => `${lines}${lines ? '\n' : ''}${containsEffect(s) ? promiseGuard(more(), R) : more()}`;
    const resolveCall = (e) => settlement && settlement(unparen(e));
    const end = (e) => {
      const st = e && resolveCall(e);
      if (st?.kind === 'reject') return rejectedPromise(st.call.arguments[0], R);
      const value = st ? st.call.arguments[0] : e;
      return capture(() => {
        const code = value ? promiseValueCode(value, rt) : promiseAbsent(rt, s);
        return value && containsEffect(value) ? promiseGuard(promisePair(code), R) : promisePair(code);
      });
    };
    if (statementKind === 'block') return promiseStatements([...scopedList(s, [...s.statements]), ...rest], rt, done, settlement);
    if (statementKind === 'empty') return more();
    if (statementKind === 'return') return end(s.expression);
    if (statementKind === 'throw') return rejectedPromise(s.expression, R);
    if (statementKind === 'if') return capture(() => {
      const cond = truthy(s.expression);
      const yes = promiseStatements([...sflatten(s.thenStatement), ...rest], rt, done, settlement);
      const no = promiseStatements([...(s.elseStatement ? sflatten(s.elseStatement) : []), ...rest], rt, done, settlement);
      const branch = `if ${cond} then ${wrapLet(yes)} else ${wrapLet(no)}`;
      return containsEffect(s.expression) ? promiseGuard(branch, R) : branch;
    });
    if (statementKind === 'variable') {
      const decls = [...s.declarationList.declarations];
      const bind = (i) => {
        if (i === decls.length) return more();
        const d = decls[i];
        return capture(() => {
          if (absenceCarried(checker, d)) fail(d, 'definite-assignment: a let that may be read unassigned, in a promise handler'); const t = typeOf(d.name), D = dtype(t, d);
          const value = d.initializer ? outerParens(expr(d.initializer, t)) : `${external(`uninit_${mangle(D)}`, [], D)}()`;
          const line = ts.isIdentifier(d.name) ? `var ${dn(d.name.text)}${hookResultOf.has(d.initializer) ? '' : `: ${D}`} := ${value};` : destructure(d.name, value, typeOf(d.initializer), hookResultOf.get(d.initializer) ?? null).join('\n');
          return `${line}\n${d.initializer && containsEffect(d.initializer) ? promiseGuard(bind(i + 1), R) : bind(i + 1)}`;
        });
      };
      return bind(0);
    }
    if (statementKind === 'expression') {
      if (resolveCall(s.expression)) return end(s.expression);
      const line = capture(() => {
        const nv = newValue(s.expression);
        return nv ? `var ${dn(nv[0])} := ${nv[1]};${partnerSync(nv[0])}` : '';
      });
      return after(line);
    }
    return fail(s, statementKind === null ? 'promise-handler: this statement has no inline continuation reading' : 'internal: missing inline promise statement dispatch');
  }
  function rejectedPromise(e, R) {
    return capture(() => {
      const value = e ? expr(e, anyTarget()) : `${external('Any_undefined', [], anyType())}()`;
      return `var ${WORLD} := ${faultPreds().raise}(${WORLD}, ${value});\n${promisePair(promiseFailure(R))}`;
    });
  }
  // an inline handler that calls a throwing same-file unit: the throw inside a reaction rejects the derived promise
  // (ECMA-262 27.2.2.1 NewPromiseReactionJob: an abrupt handler completion rejects it), so the handler's statements are
  // read by faultTr, a fault leaving the handler at once as the rejection, its value the fulfilment
  const handlerFaults = (cb) => { let f = false; const w = (x) => { if (f || ts.isFunctionLike(x)) return; if ((ts.isCallExpression(x) || ts.isNewExpression(x)) && exceptionUnits.has(unitNameOfCall(x))) { f = true; return; } ts.forEachChild(x, w); }; w(cb.body); return f; };
  function faultHandlerBody(cb, outputT, R, done) {
    const list = ts.isBlock(cb.body) ? [...cb.body.statements] : [{ kind: K.ReturnStatement, expression: cb.body, parent: cb, pos: cb.body.pos, end: cb.body.end, getStart: () => cb.body.getStart(sf), getEnd: () => cb.body.getEnd(), getText: () => cb.body.getText(sf), getFullStart: () => cb.body.getFullStart() }];
    const ownT = checker.getSignatureFromDeclaration(cb).getReturnType();
    const ctx = { ret: (code) => (isPromiseT(ownT) ? fail(cb, 'promise-handler: a promise returned from an opaque block of a throwing handler is not read') : promisePair(convert(code, ownT, outputT, cb))), fault: () => promisePair(promiseFailure(R)), check: false };
    ctx.step = (s) => faultEval(() => (s.expression ? promiseValueCode(s.expression, outputT) : promiseAbsent(outputT, s)), (code) => promisePair(code), ctx);
    const savedRet = opaqueRet; opaqueRet = isPromiseT(ownT) ? R : dtype(ownT, cb); // a return is the handler's value
    try { return faultTr(list, done, currentUnit, ctx); } finally { opaqueRet = savedRet; }
  }
  function promiseHandlerBody(cb, argument, argumentD, outputT, argumentT = null, arity = 1) {
    const R = dtype(outputT, cb);
    const argumentAs = (D) => argumentT ? convertToD(argument, argumentT, D, cb) : convertD(argument, argumentD, D);
    if (!ts.isArrowFunction(cb)) { // a named handler: the decision the lint took (common.mjs namedPromiseHandler)
      const named = namedPromiseHandler(checker, cb, sf, currentUnit?.node ?? null, arity);
      if (!named.admit) fail(cb, `${named.rule}: ${named.message}`);
      const sg = named.sig;
      const params = sg.getParameters();
      const args = params.map((p) => argumentAs(dtype(checker.getTypeOfSymbolAtLocation(p, cb), cb)));
      const u = fns.get(cb.text), origin = { kind: named.origin };
      const ownR = dtype(checker.getAwaitedType(sg.getReturnType()) ?? sg.getReturnType(), cb);
      return capture(() => {
        let value;
        if (u && origin.kind === 'unit') {
          if (mutatedOf(u).length) fail(cb, 'promise-handler: a named handler mutates its argument');
          const eff = effectfulUnits.has(u.name);
          const callCode = `${fname(u.name)}(${[...(eff ? [WORLD] : []), ...fuelArg(u), ...args].join(', ')})`;
          value = eff ? hoist(callCode, ownR) : callCode;
        } else value = hoist(`${external(`call_args_${isPromiseT(sg.getReturnType()) ? 'await_' : ''}${outsideName(cb)}${reachOf.reachesFile(cb) ? `_${hash(reachOf.keyText(cb))}` : ''}`, ['World', ...params.map((p) => dtype(checker.getTypeOfSymbolAtLocation(p, cb), cb))], `(World, ${ownR})`)}(${[WORLD, ...args].join(', ')})`, ownR);
        return promiseGuard(promisePair(convert(value, checker.getAwaitedType(sg.getReturnType()) ?? sg.getReturnType(), outputT, cb)), R);
      });
    }
    const bindings = cb.parameters.map((p) => `var ${dn(p.name.text)}: ${dtype(typeOf(p.name), p)} := ${argumentAs(dtype(typeOf(p.name), p))};`).join('\n');
    const done = () => promisePair(promiseAbsent(outputT, cb));
    const body = handlerFaults(cb) ? faultHandlerBody(cb, outputT, R, done) : ts.isBlock(cb.body) ? promiseStatements([...cb.body.statements], outputT, done) : capture(() => {
      const value = promiseValueCode(cb.body, outputT);
      return containsEffect(cb.body) ? promiseGuard(promisePair(value), R) : promisePair(value);
    });
    return `${bindings}${bindings ? '\n' : ''}${body}`;
  }
  function opaquePromiseExecutor(n, rt) {
    // an outside callback controls settlement and pending work; captures are arguments, never hidden constants
    const R = dtype(rt, n), free = freeVars(n, null);
    const types = free.map((v) => dtype(symType(v.sym, v.node), v.node));
    let usesSelf = false; const calls = new Set();
    const scan = (x) => {
      if (x.kind === K.ThisKeyword) usesSelf = true;
      if (ts.isIdentifier(x) && originOf(checker, x, sf, currentUnit?.node ?? null).kind === 'unit' && fns.has(x.text)) calls.add(x.text);
      if (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && x.expression.expression.kind === K.ThisKeyword && ownUnit(currentUnit, x.expression.name.text)) calls.add(ownUnit(currentUnit, x.expression.name.text).name);
      ts.forEachChild(x, scan);
    };
    scan(n);
    const tag = [...calls].sort().map((c) => fname(c).replace(new RegExp(`${sfx}$`), '')).join('_');
    const name = external(`block_promise_${iteratorProgram(n)}${tag ? '_calls_' + tag : ''}`, ['World', ...(usesSelf ? [selfType(currentUnit)] : []), ...types], `(World, ${R})`);
    if (calls.size) prelude.set(name, `${prelude.get(name)}\n// CALLS: ${[...calls].sort().map((c) => fname(c).replace(new RegExp(`${sfx}$`), '')).join(',')}`);
    return hoist(`${name}(${[WORLD, ...(usesSelf ? [selfValue(currentUnit)] : []), ...free.map((v) => dn(v.name))].join(', ')})`, R);
  }
  function promiseExpression(n, form) {
    if (!promiseConsumed(n, checker, sf)) fail(n, 'promise-pending: await or return the promise directly');
    if (!core || !unitEffectful()) fail(n, 'promise forms require an effectful core unit');
    const rt = promiseResultType(n), R = dtype(rt, n), P = faultPreds();
    // a chain handles its own faults before the enclosing try observes its final outcome
    if (faultMode || completionMode) {
      const savedFault = faultMode, savedCompletion = completionMode;
      faultMode = false; completionMode = false;
      let body;
      try { body = capture(() => promisePair(promiseExpression(n, form))); }
      finally { faultMode = savedFault; completionMode = savedCompletion; }
      const value = hoist(`(${body})`, R);
      if (!faultMode && completionMode) pending.push(FAULT_CHECK);
      return value;
    }
    if (form.kind === 'resolve') return n.arguments[0] ? promiseValueCode(n.arguments[0], rt) : promiseAbsent(rt, n);
    if (form.kind === 'reject') return hoist(`(${rejectedPromise(n.arguments[0], R)})`, R);
    if (form.kind === 'executor') {
      const shape = executorShape(n, checker, sf);
      if (shape.rule) fail(n, `${shape.rule}: ${shape.message}`);
      if (shape.bridge) return opaquePromiseExecutor(n, rt);
      const body = ts.isBlock(shape.cb.body) ? [...shape.cb.body.statements] : [{ kind: K.ExpressionStatement, expression: shape.cb.body }];
      return hoist(`(${promiseStatements(body, rt, () => fail(n, 'promise-unsettled: an executor path does not settle'), shape.settlement)})`, R);
    }
    if (!form.source) fail(n, 'promise-combinator: completion order is not read');
    const sourceT = promiseResultType(form.source), source = settledPromise(form.source), D = dtype(sourceT, form.source);
    const cb = form.handler;
    if (form.kind === 'then') return hoist(`(${promiseGuard(promiseHandlerBody(cb, source, D, rt, sourceT), R)})`, R);
    if (form.kind === 'catch') {
      const caught = `err${tempCount++}_`;
      const body = `var ${caught} := ${P.value}(${WORLD});\nvar ${WORLD} := ${P.clear}(${WORLD});\n${promiseHandlerBody(cb, caught, 'Any', rt)}`;
      return hoist(`(if ${P.faulted}(${WORLD}) then (${body}) else ${promisePair(convert(source, sourceT, rt, n))})`, R);
    }
    const old = `pw${tempCount++}_`, was = `pf${tempCount++}_`, error = `pe${tempCount++}_`;
    const sg = checker.getSignaturesOfType(typeOf(cb), ts.SignatureKind.Call)[0];
    const ownT = checker.getAwaitedType(sg.getReturnType()) ?? sg.getReturnType();
    const body = promiseHandlerBody(cb, 'Unit', 'Unit', ownT, null, 0);
    return hoist(`(var ${old} := ${WORLD}; var ${was} := ${P.faulted}(${old}); var ${error} := ${P.value}(${old});\nvar ${WORLD} := if ${was} then ${P.clear}(${WORLD}) else ${WORLD};\nvar (${WORLD}, ignored${tempCount++}_) := (${body});\nif ${P.faulted}(${WORLD}) then ${promisePair(promiseFailure(R))} else (var ${WORLD} := if ${was} then ${P.raise}(${WORLD}, ${error}) else ${WORLD}; ${promisePair(convert(source, sourceT, rt, n))}))`, R);
  }
  // an async await exits on a fault before its following statements, just like a promise reaction
  const awaitsHere = (n) => { let found = false; const w = (x) => { if (ts.isFunctionLike(x)) return; if (ts.isAwaitExpression(x) || exactPromiseForm(x) || asyncOpaqueAt(x)) found = true; if (!found) ts.forEachChild(x, w); }; w(n); return found; }; // an opaque step takes an await's fault check (opaque-async.mjs)
  const asyncFailure = (u) => retIn(promiseFailure(dtype(retType(u), u.node)));
  // an await at n leaves the unit on a rejection (the unit's statement flow, outside a loop, whose own exit routes it);
  // (tests/break.mjs async-branch-exit merges the branches as values again: the fault exit read as a branch's state)
  const awaitExits = (u, n) => u.isAsync && awaitsHere(n) && (loopCtx.length ? !!loopCtx[loopCtx.length - 1].faultExit : !broken('async-branch-exit'));
  // an await inside a loop of an async unit leaves the loop on a rejection (coreLoop faultExit: the loop's own exit, and
  // after the loop the enclosing loop's, or the unit's rejected promise), as JavaScript leaves it: the pass, the passes
  // after it and a `return` inside the loop do not run on the faulted world (lane w9y; tests/break.mjs async-loop-exit)
  const awaitLeaves = (u, n) => u.isAsync && awaitsHere(n) && (!loopCtx.length || !!loopCtx[loopCtx.length - 1].faultExit);
  const asyncExit = (u) => loopCtx.length ? loopCtx[loopCtx.length - 1].faultBrk() : asyncFailure(u);
  function awaitExpr(n) {
    if (asyncOpaqueAt(unparen(n.expression))) return heldAwait(n, unparen(n.expression)); // an opaque step's promise, awaited as a held one
    const shape = promiseAllMapShape(n);
    if (shape) return callbackValue(n, shape);
    let inner = n.expression; while (ts.isParenthesizedExpression(inner)) inner = inner.expression;
    const form = exactPromiseForm(inner);
    if (form) return promiseExpression(inner, form);
    if (ts.isCallExpression(inner) && ts.isPropertyAccessExpression(inner.expression) && ts.isIdentifier(inner.expression.expression) && inner.expression.expression.text === 'Promise' && inner.expression.name.text === 'all' && inner.arguments.length === 1) {
      let arr = inner.arguments[0]; while (ts.isParenthesizedExpression(arr)) arr = arr.expression;
      if (ts.isArrayLiteralExpression(arr) && arr.elements.every((el) => !ts.isSpreadElement(el))) {
        // the awaited values in array order: each element is awaited as a transition, the result is the sequence
        const vals = arr.elements.map((el) => { let x = el; while (ts.isParenthesizedExpression(x)) x = x.expression; if (ts.isCallExpression(x)) return outerParens(call(x, true)); if (!unitEffectful()) fail(n, 'internal: await in a unit not marked effectful'); addPrelude('World', 'type World'); const pt = typeOf(x); const aw = checker.getAwaitedType ? checker.getAwaitedType(pt) : null; const rd = aw ? (isAny(aw) ? anyType() : dtype(aw, n)) : anyType(); const pd = (() => { try { return dtype(pt, n); } catch { return anyType(); } })(); return hoist(`${external('await_value', ['World', pd], `(World, ${rd})`)}(${WORLD}, ${expr(x)})`, rd); });
        const awAll = checker.getAwaitedType ? checker.getAwaitedType(typeOf(inner)) : null;
        if (awAll && checker.isTupleType(baseOf(awAll)) && vals.length >= 2 && !dtype(baseOf(awAll), n).startsWith('seq<')) { const tv = `t${tempCount++}_`; pending.push(`var ${tv} := (${vals.join(', ')});`); return tv; } // a tuple when the elements differ in type, bound to a name (a bare tuple loses its parentheses in a pattern)
        return `[${vals.join(', ')}]`;
      }
    }
    if (!ts.isCallExpression(inner)) return heldAwait(n, inner);
    return call(inner, true);
  }
  function heldAwait(n, inner) {
    {
      // awaiting a held promise: a transition of the world on that value, returning the awaited type
      if (!unitEffectful()) fail(n, 'internal: await in a unit not marked effectful');
      addPrelude('World', 'type World');
      const pt = typeOf(inner); const aw = checker.getAwaitedType ? checker.getAwaitedType(pt) : null; const rd = aw ? dtype(aw, n) : anyType();
      const pd = (() => { try { return dtype(pt, n); } catch { return anyType(); } })();
      const id = external('await_value', ['World', pd], `(World, ${rd})`);
      return hoist(`${id}(${WORLD}, ${expr(inner)})`, rd);
    }
  }
  // the bitwise reading both lanes share (the heap core receives it; design/bitwise-lemmas.md). A chain of bitwise
  // operators is one bv32 term, written inline, with one conversion back at its top (ToInt32, or ToUint32 for `>>>`):
  // an operand that is not itself bitwise enters as ToUint32 of its value (`ex` writes it), a literal as its 32 bits, a
  // shift count as its low five bits, `>>` as the arithmetic shift without a branch. `x | 0`, `0 | x`, `x ^ 0`, `0 ^ x`,
  // `~~x` and a shift by a literal count of low five bits 0 are the bits of x, so the same forms meet in one term on
  // both sides. The term is inline because Dafny boxes a bv32 literal passed to a function, and Z3 4.12 then does not see
  // that two such terms are equal. `x & m` at the top, m a literal 2^k - 1 and x not bitwise, is JsLowBits_<A>_<k>(x):
  // the same chain, with the lemma that the low bits of an integer are its remainder by 2^k as its postcondition (a
  // postcondition reaches the unit's callers; a lemma called inside the unit's body does not). Under the faithful reading
  // an operand the model does not hold arrives as `Math.__lean_int32(x)` (faithful.mjs): its ToUint32 is the same on both
  // sides
  let bitsLet = 0;
  function bitwiseOf(n, ex) {
    const BIT = new Set([K.AmpersandToken, K.BarToken, K.CaretToken, K.LessThanLessThanToken, K.GreaterThanGreaterThanToken, K.GreaterThanGreaterThanGreaterThanToken]);
    const strip = (e) => { while (ts.isParenthesizedExpression(e)) e = e.expression; return e; };
    const isBit = (e) => (ts.isPrefixUnaryExpression(e) && e.operator === K.TildeToken) || (ts.isBinaryExpression(e) && BIT.has(e.operatorToken.kind));
    const lit = (v) => ({ code: String(v >>> 0), lit: v >>> 0, conv: null });
    const simple = (c) => /^[A-Za-z0-9_]+$/.test(c) || c.length <= 160;
    // the bits of e: { code, lit (its uint32 when constant), conv (the operand's own text when e is not bitwise) }
    const bits = (e0) => {
      const e = strip(e0);
      const c = finiteLiteral(e);
      if (c !== null && Number.isFinite(c)) return lit(c);
      if (!isBit(e)) { const t = ex(e); return { code: `${helper('JsUint32', [NUM])}(${t})`, lit: null, conv: t }; }
      if (ts.isPrefixUnaryExpression(e)) {
        const inner = strip(e.operand);
        if (ts.isPrefixUnaryExpression(inner) && inner.operator === K.TildeToken) return bits(inner.operand); // ~~x: ToInt32(x)
        const u = bits(e.operand); return u.lit !== null ? lit(~u.lit) : { code: `(!${u.code})`, lit: null, conv: null };
      }
      const op = e.operatorToken.kind;
      const zero = (x) => { const v = finiteLiteral(strip(x)); return v !== null && Number.isFinite(v) && (v >>> 0) === 0; };
      if ((op === K.BarToken || op === K.CaretToken) && (zero(e.right) || zero(e.left))) return bits(zero(e.right) ? e.left : e.right); // x | 0 is ToInt32(x)
      const count = finiteLiteral(strip(e.right));
      const k = count !== null && Number.isFinite(count) ? (count >>> 0) & 31 : null;
      if ((op === K.LessThanLessThanToken || op === K.GreaterThanGreaterThanToken) && k === 0) return bits(e.left); // a shift by 0: ToInt32 of the left
      const l = bits(e.left);
      if (op === K.AmpersandToken || op === K.BarToken || op === K.CaretToken) {
        const r = bits(e.right), o = ts.tokenToString(op);
        if (l.lit !== null && r.lit !== null) return lit(op === K.AmpersandToken ? l.lit & r.lit : op === K.BarToken ? l.lit | r.lit : l.lit ^ r.lit);
        return { code: `(${l.code} ${o} ${r.code})`, lit: null, conv: null, and: op === K.AmpersandToken ? [l, r] : null };
      }
      const K5 = k !== null ? String(k) : `(${bits(e.right).code} & 31)`;
      if (op === K.LessThanLessThanToken) return l.lit !== null && k !== null ? lit(l.lit << k) : { code: `(${l.code} << ${K5})`, lit: null, conv: null };
      if (op === K.GreaterThanGreaterThanGreaterThanToken) return l.lit !== null && k !== null ? lit(l.lit >>> k) : { code: `(${l.code} >> ${K5})`, lit: null, conv: null };
      if (l.lit !== null && k !== null) return lit(l.lit >> k);
      const sign = k !== null ? String((~(0xFFFFFFFF >>> k)) >>> 0) : `!(4294967295 >> ${K5})`; // the bits the sign fills
      const shr = (u) => `((${u} >> ${K5}) | ((0 - (${u} >> 31)) & ${sign}))`;
      if (simple(l.code)) return { code: shr(l.code), lit: null, conv: null };
      const v = `bits${bitsLet++}_`; return { code: `(var ${v} := ${l.code}; ${shr(v)})`, lit: null, conv: null };
    };
    const top = strip(n);
    const unsigned = ts.isBinaryExpression(top) && top.operatorToken.kind === K.GreaterThanGreaterThanGreaterThanToken;
    const b = bits(top);
    if (b.lit !== null) { const v = numLit(String(unsigned ? b.lit : b.lit | 0), n); return v.startsWith('-') ? `(${v})` : v; } // a constant chain: its value
    const back = (code) => (real ? `(${helper(unsigned ? 'JsUnsigned' : 'JsSigned', ['bv32'])}(${code}) as real)` : `${helper(unsigned ? 'JsUnsigned' : 'JsSigned', ['bv32'])}(${code})`);
    if (b.and) { // the low bits of an operand: ToInt32(x) & (2^k - 1) is x % 2^k (JsLowBits)
      const [l, r] = b.and, [x, m] = l.lit !== null ? [r, l] : [l, r];
      const kk = m.lit !== null ? Math.log2(m.lit + 1) : NaN;
      if (x.conv !== null && Number.isInteger(kk) && kk >= 1 && kk <= 31) return `${helper('JsLowBits', [NUM, String(kk)])}(${x.conv})`;
    }
    return back(b.code);
  }
  function binary(n) {
    const op = n.operatorToken.kind;
    if (op === K.CommaToken) { expr(n.left); return expr(n.right); }
    { const po = plainObjectTest(checker, n, sf); if (po) { if (po.refuse) fail(n, po.refuse); return po.value ? 'true' : 'false'; } } // the plain-object test on a record value: a record is a plain object (lean's record invariant), so its prototype is Object.prototype
    const bit = { [K.AmpersandToken]: 'JsBitAnd', [K.BarToken]: 'JsBitOr', [K.CaretToken]: 'JsBitXor', [K.LessThanLessThanToken]: 'JsShl', [K.GreaterThanGreaterThanToken]: 'JsShr', [K.GreaterThanGreaterThanGreaterThanToken]: 'JsUshr' }[op];
    if (bit) return bitwiseOf(n, expr);
    if (op === K.AsteriskAsteriskToken) return `${external('pow', [NUM, NUM], NUM)}(${expr(n.left)}, ${expr(n.right)})`; // a power: uninterpreted, the same on both sides
    const isNul = (e) => { while (ts.isParenthesizedExpression(e)) e = e.expression; return e.kind === K.NullKeyword || (ts.isIdentifier(e) && e.text === 'undefined'); };
    const eqOps = new Set([K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.EqualsEqualsToken, K.ExclamationEqualsToken]);
    if (eqOps.has(op) && (isNul(n.left) || isNul(n.right))) {
      const other = isNul(n.left) ? n.right : n.left, absent = isNul(n.left) ? n.left : n.right;
      const neg = op === K.ExclamationEqualsEqualsToken || op === K.ExclamationEqualsToken;
      const loose = op === K.EqualsEqualsToken || op === K.ExclamationEqualsToken;
      const kind = typeOf(absent).flags & TF.Null ? 'Null' : 'Undef';
      const t = typeOf(other), dt = storedType(other);
      let test;
      const dsrc = dictSource(other), dict = dsrc ? dictRead(dsrc) : null;
      if (!dsrc) untracedDictValue(other, n, 'an absence test');
      if (dict) {
        const present = `${dict.key} in ${dict.map}`, value = `${dict.map}[${dict.key}]`;
        const vt = dict.valueType;
        let hit = 'false';
        if (isAny(vt)) { const N = external('is_null_Any', ['Any'], 'bool'), U = external('is_undefined_Any', ['Any'], 'bool'); hit = loose ? `(${N}(${value}) || ${U}(${value}))` : `${kind === 'Null' ? N : U}(${value})`; }
        else if (isNullish(vt)) hit = loose || hasAbsence(vt, kind === 'Null' ? TF.Null : TF.Undefined) ? 'true' : 'false';
        else if (bothAbsent(vt)) hit = loose ? `!${value}.Some?` : `${value}.${kind}?`;
        else if (isOptional(vt) && (loose || hasAbsence(vt, kind === 'Null' ? TF.Null : TF.Undefined))) hit = `${value}.None?`;
        // a key the dictionary does not own reads through Object.prototype: a name of it is a function (or the prototype itself for __proto__), neither undefined nor null; a unit a made prototype reaches keeps the own-key reading
        const inherited = !inPrototypeReach(checker, sf, n) && (loose || kind === 'Undef') ? ` && !(${dict.key} in ${helper('ObjectProtoNames', [])})` : '';
        test = `(if ${present} then ${hit} else ${loose || kind === 'Undef'}${inherited})`;
      } else if (isAny(t) || isAny(dt)) {
        let o = other; while (ts.isParenthesizedExpression(o)) o = o.expression;
        if (isAny(dt)) o.__storedAny = true;
        let value; try { value = isAny(dt) ? rawOperand(other) : expr(other); } finally { o.__storedAny = false; }
        const id = `na${tempCount++}_`;
        const N = external('is_null_Any', ['Any'], 'bool'), U = external('is_undefined_Any', ['Any'], 'bool');
        test = `(var ${id} := ${value}; ${loose ? `${N}(${id}) || ${U}(${id})` : `${kind === 'Null' ? N : U}(${id})`})`;
      } else if (isNullish(t)) { expr(other); test = loose || !!(t.flags & (kind === 'Null' ? TF.Null : TF.Undefined)) ? 'true' : 'false'; }
      else if (bothAbsent(dt)) { const value = rawOperand(other); test = loose ? `!${value}.Some?` : `${value}.${kind}?`; }
      else if (isOptional(t)) { const value = rawOperand(other); test = loose || hasAbsence(t, kind === 'Null' ? TF.Null : TF.Undefined) ? `${value}.None?` : 'false'; }
      else { expr(other); test = 'false'; }
      return neg ? `!(${test})` : test;
    }
    if (op === K.QuestionQuestionToken && !bothAbsent(storedType(n.left)) && !isNullish(typeOf(n.left)) && !isNullish(typeOf(n.right)) && !containsEffect(n.right)) {
      const lt = typeOf(n.left);
      if (isAny(lt)) return anyNullishOr(n);
      { // `d[k] ?? r` on a dictionary typed without absence: an owned key its value, a prototype name the member the
        // prototype holds (protoValue, as the read reads it), any other key r
        const src = !isOptional(lt) ? dictSource(n.left) : null, dict = src ? dictRead(src) : null;
        if (!src && !isOptional(lt)) untracedDictValue(n.left, n, 'a nullish default');
        if (dict && !isOptional(dict.valueType) && !isNullish(dict.valueType) && !isAny(dict.valueType)) { const V = dtype(dict.valueType, n); const r = outerParens(expr(n.right, lt)); return `(if ${dict.key} in ${dict.map} then ${dict.map}[${dict.key}] else ${unownedRead(dict.key, V, n, r)})`; }
      }
      if (!isOptional(lt)) return expr(n.left);
      const l = rawOperand(n.left);
      const t = typeOf(n); const td = isAny(t) ? anyType() : dtype(t, n); const inner = isAny(baseOf(lt)) ? anyType() : dtype(baseOf(lt), n); const rtp = typeOf(n.right); const rd = isAny(rtp) ? anyType() : dtype(rtp, n);
      const some = valueOperands || td !== inner || td !== rd ? convertD(`${l}.value`, inner, td) : `${l}.value`;
      if (valueOperands) { const pr = rightParts(() => expr(n.right, t), true); return pr.names.size ? shortCircuit(n, `${l}.Some?`, false, some, pr, false) : `(if ${l}.Some? then ${some} else ${valueArm(pr)})`; }
      const pr = rightParts(() => td !== inner || td !== rd ? convert(outerParens(expr(n.right)), typeOf(n.right), t, n) : outerParens(expr(n.right, baseOf(lt))), false); // `x ?? "none"` with x: number | undefined: both sides lifted to the result type
      if (pr.names.size) return shortCircuit(n, `${l}.Some?`, false, some, pr, false);
      pending.push(...pr.lines); // no name rebound: the lines stay where they were hoisted
      return `(if ${l}.Some? then ${some} else ${pr.text})`;
    }
    if (op === K.QuestionQuestionToken) {
      const lt = typeOf(n.left), t = typeOf(n);
      if (isNullish(lt)) { expr(n.left); return expr(n.right, t); }
      if (isAny(lt)) return anyNullishOr(n);
      if (!isOptional(lt)) return expr(n.left, t);
      if (valueOperands) {
        const left = expr(n.left), chosen = dtype(lt, n) === dtype(t, n) ? left : convert(`${left}.value`, baseOf(lt), t, n);
        const world = containsEffect(n.right), pr = rightParts(() => expr(n.right, t), !world);
        if (pr.names.size) return shortCircuit(n, `${left}.Some?`, false, chosen, pr, world);
        if (!world) return `(if ${left}.Some? then ${chosen} else ${valueArm(pr)})`;
        const right = worldArm(pr), value = valueName();
        pending.push(`var (${WORLD}, ${value}) := if ${left}.Some? then (${WORLD}, ${chosen}) else ${right};`);
        return value;
      }
      const l = `nc${tempCount++}_`, left = expr(n.left);
      const chosen = convert(`${l}.value`, baseOf(lt), t, n);
      const world = containsEffect(n.right), pr = rightParts(() => expr(n.right, t), false);
      if (pr.names.size) { pending.push(`var ${l} := ${left};`); return shortCircuit(n, `${l}.Some?`, false, chosen, pr, world); }
      if (world) return hoist(`(var ${l} := ${left}; if ${l}.Some? then (${WORLD}, ${chosen}) else ${worldArm(pr)})`, dtype(t, n));
      pending.push(...pr.lines); // no name rebound: the lines stay where they were hoisted
      return `(var ${l} := ${left}; if ${l}.Some? then ${chosen} else ${pr.text})`;
    }
    if (op === K.AmpersandAmpersandToken || op === K.BarBarToken) {
      const t = typeOf(n);
      if (!containsEffect(n) && !valueOperands && (isNodeT(t) || isJsxLit(n.left) || isJsxLit(n.right))) return jsxChild(n);
      const lt = typeOf(n.left), ld = dtype(lt, n), td = dtype(t, n);
      // the deciding operand is evaluated once, before either branch is translated
      const saved = valueName(), first = expr(n.left);
      const and = op === K.AmpersandAmpersandToken;
      let cond = logicalTruth(saved, ld, n);
      { // a dictionary read typed without absence decides by its key: an owned key by its value's truth, a prototype name
        // truthy, any other key (undefined) falsy
        const src = !isOptional(lt) && !isNullish(lt) && !isAny(lt) ? dictSource(n.left) : null, dict = src ? dictRead(src) : null;
        if (dict && !isOptional(dict.valueType) && !isNullish(dict.valueType) && !isAny(dict.valueType)) cond = `(if ${dict.key} in ${dict.map} then ${cond} else ${missingKey(dict, n, () => 'true', 'false')})`;
        else if (!src && !isOptional(lt) && !isNullish(lt) && !isAny(lt)) untracedDictValue(n.left, n, 'a logical operand');
      }
      const left = !and && isOptional(lt) ? convertD(`${saved}.value`, innerOf(ld), td) : convert(saved, lt, t, n);
      const choose = (right) => and ? `if ${cond} then ${right} else ${left}` : `if ${cond} then ${left} else ${right}`;
      if (containsEffect(n.right)) {
        if (!unitEffectful()) fail(n, 'conditional-effect: move the effect into an explicit if statement');
        pending.push(`var ${saved}: ${ld} := ${first};`);
        const pr = rightParts(() => expr(n.right, t), false);
        if (pr.names.size) return shortCircuit(n, cond, and, left, pr, true);
        const right = worldArm(pr);
        return hoist(and ? `(if ${cond} then ${right} else (${WORLD}, ${left}))` : `(if ${cond} then (${WORLD}, ${left}) else ${right})`, td);
      }
      const pr = rightParts(() => expr(n.right, t), true);
      if (pr.names.size) { pending.push(`var ${saved}: ${ld} := ${first};`); return shortCircuit(n, cond, and, left, pr, false); }
      return `(var ${saved}: ${ld} := ${first}; ${choose(valueArm(pr))})`;
    }
    if (op === K.InstanceOfKeyword) {
      const decl = checker.getSymbolAtLocation(n.right)?.valueDeclaration;
      const target = decl && ts.isClassDeclaration(decl) ? checker.getTypeAtLocation(decl.name) : null;
      const reach = reachOf.reachesFile(n) ? `_${hash(reachOf.keyText(n))}` : ''; // the classes of this file the test can meet, the right's and every class the left may be an instance of, with their heritage (design/reach-keys.md)
      // decided only for a value this file made by `new` (design/conformance-readings.md); any other value is the opaque test of the value
      const made = assertionDerived(n.left) ? null : madeBy(n.left), madeVerdict = madeInstanceOf(made, decl && ts.isClassDeclaration(decl) && decl.getSourceFile() === sf ? decl : null);
      if (madeVerdict !== null) { expr(n.left); return madeVerdict; }
      return staticTest(n.left, (t) => target && !hasInstanceHook(decl) ? instanceDecision(t, target, n, !!made) : null, (v, d) => `${external(`instanceof_${mangle(n.right.getText(sf))}${reach}`, [d], 'bool')}(${v})`);
    }
    if (op === K.InKeyword) {
      { const pr = inPrototypeReach(checker, sf, n); if (pr) fail(n, `prototype: this file makes an object whose prototype is not Object.prototype (line ${lineOf(sf, pr.maker.getStart(sf))}), and ${pr.why}; \`in\` reads the prototype; test an own key with Object.prototype.hasOwnProperty.call(o, k)`); }
      { const why = openRecordIn(checker, n.left, typeOf(n.right)); if (why) fail(n, `dynamic-key: ${why}`); } // an open record: the datatype holds no index entry
      const rt0 = typeOf(n.right); const rd = (() => { try { return isAny(rt0) ? 'Any' : dtype(rt0, n); } catch { return 'Any'; } })();
      if (assertionDerived(n.left) || assertionDerived(n.right)) return `${external('in_Any', [anyType(), anyType()], 'bool')}(${expr(n.left, anyTarget())}, ${expr(n.right, anyTarget())})`;
      if ((rd.startsWith('map<string') || (isDictD(rd) && isDictionary(checker, baseOf(rt0)))) && (typeOf(n.left).flags & TF.StringLike)) {
        // a key test on a dictionary (a plain object): an own key, or a name of Object.prototype; a Map's entries are no properties, so `in` on a Map is an uninterpreted test of the Map and the key
        if (!isDictionary(checker, baseOf(rt0))) return `${external('in_object', ['string', rd], 'bool')}(${expr(n.left)}, ${expr(n.right)})`;
        const k = `ik${tempCount++}_`;
        return `(var ${k} := ${expr(n.left)}; ${k} in ${isDictD(rd) ? member(expr(n.right), 'm') : expr(n.right)} || ${k} in ${helper('ObjectProtoNames', [])})`;
      }
      if (ts.isStringLiteral(n.left)) {
        const key = n.left.text;
        // a declared required key, or a name of Object.prototype on a plain object (a record or a dictionary), is present
        return staticTest(n.right, (t) => { const p = checker.getPropertyOfType(t, key); if (p && !(p.flags & ts.SymbolFlags.Optional)) return 'true'; return OBJECT_PROTO_NAMES.includes(key) && (recordKeys(checker, t) || isDictionary(checker, t)) ? 'true' : null; }, (v, d) => `${external('in_record', [d, 'string'], 'bool')}(${v}, ${strEsc(key)})`);
      }
      return `${external('in_Any', [anyType(), anyType()], 'bool')}(${expr(n.left, anyTarget())}, ${expr(n.right, anyTarget())})`;
    }
    if (op === K.PercentToken) {
      if (real && !(typeOf(n.left).flags & TF.BigIntLike)) return `${helper('JsRealRem', ['real'])}(${expr(n.left)}, ${expr(n.right)})`;
      return `${helper('JsRem', ['int'])}(${expr(n.left)}, ${expr(n.right)})`;
    }
    if (op === K.SlashToken) {
      const lt = typeOf(n.left);
      if (lt.flags & TF.BigIntLike) return `${helper('TruncDiv', ['int'])}(${expr(n.left)}, ${expr(n.right)})`;
      if (real) return `(${expr(n.left)} / ${expr(n.right)})`;
      // reached only under Math.floor / Math.trunc (the lint refuses bare `/` on numbers)
      return `__DIV__(${expr(n.left)}, ${expr(n.right)})`;
    }
    const mixedOperand = (x) => mixedUnion(typeOf(x)) || mixedUnion(storedType(x));
    if ((op === K.EqualsEqualsEqualsToken || op === K.ExclamationEqualsEqualsToken) && ((eqLiteral(n.left) && mixedOperand(n.right)) || (eqLiteral(n.right) && mixedOperand(n.left)))) {
      const test = eqLiteral(n.left) ? mixedVsLiteral(n.right, n.left) : mixedVsLiteral(n.left, n.right);
      return op === K.ExclamationEqualsEqualsToken ? `!${test}` : test;
    }
    const map = { [K.EqualsEqualsEqualsToken]: '==', [K.ExclamationEqualsEqualsToken]: '!=', [K.EqualsEqualsToken]: '==', [K.ExclamationEqualsToken]: '!=' };
    const o = map[op] ?? n.operatorToken.getText(sf);
    const lt0 = typeOf(n.left), rt0 = typeOf(n.right);
    if (map[op] && objectTyped(checker, lt0) && objectTyped(checker, rt0) && !broken('model-identity')) return identityTest(n, o === '!='); // two objects: identity (7.2.15 IsStrictlyEqual; 7.2.14 == on two objects is the same test), never their contents
    if ((op === K.EqualsEqualsToken || op === K.ExclamationEqualsToken) && !(isAny(lt0) || isAny(rt0))) { // loose equality between primitives: the ECMAScript coercion table (7.2.14), member by member on a union, with the one uninterpreted ToNumber that Number(s) uses
      const dl = dtype(lt0, n.left), dr = dtype(rt0, n.right);
      if (dl !== dr || isOptional(lt0) || isOptional(rt0) || sums.has(dl)) {
        const kindOfT = (t) => (t.flags & TF.NumberLike ? 'number' : t.flags & TF.StringLike ? 'string' : t.flags & TF.BooleanLike ? 'boolean' : (t.flags & (TF.Null | TF.Undefined)) ? 'absent' : null);
        const toNum = (code, t) => (t.flags & TF.NumberLike ? code : t.flags & TF.BooleanLike ? `(if ${code} then ${real ? '1.0' : '1'} else ${real ? '0.0' : '0'})` : `${external('number_of', [dtype(t, n)], NUM)}(${code})`);
        const absentOf = (code, t) => (isOptional(t) ? `!${code}.Some?` : kindOfT(t) === 'absent' ? 'true' : 'false');
        const cmp = (a, ta, b, tb) => {
          if (isOptional(ta)) return `(if ${a}.Some? then ${cmp(`${a}.value`, baseOf(ta), b, tb)} else ${absentOf(b, tb)})`;
          if (isOptional(tb)) return `(if ${b}.Some? then ${cmp(a, ta, `${b}.value`, baseOf(tb))} else ${absentOf(a, ta)})`;
          const ma = sums.get(dtype(ta, n)); if (ma) return sumCases(a, ma, (m, v) => cmp(`${v}.${m.field}`, m.t, b, tb));
          const mb = sums.get(dtype(tb, n)); if (mb) return sumCases(b, mb, (m, v) => cmp(a, ta, `${v}.${m.field}`, m.t));
          const ka = kindOfT(ta), kb = kindOfT(tb);
          if (!ka || !kb) fail(n, 'loose equality on a non-primitive operand is not translated');
          if (ka === 'absent' || kb === 'absent') return ka === kb ? 'true' : 'false';
          if (ka === kb) return `(${a} == ${b})`;
          return `(${toNum(a, ta)} == ${toNum(b, tb)})`;
        };
        const l = `le${tempCount++}_`, r = `re${tempCount++}_`;
        const code = `(var ${l} := ${expr(n.left)}; var ${r} := ${expr(n.right)}; ${cmp(l, lt0, r, rt0)})`;
        return op === K.ExclamationEqualsToken ? `!${code}` : code;
      }
    }
    if ((isAny(lt0) || isAny(rt0)) && !map[op]) {
      // arithmetic or ordering on an opaque value: an uninterpreted operator over Any, typed by the result
      const names = { '+': 'plus', '-': 'minus', '*': 'times', '<': 'lt', '<=': 'le', '>': 'gt', '>=': 'ge' };
      const rd = (o === '+' || o === '-' || o === '*') ? (isAny(typeOf(n)) ? anyType() : dtype(typeOf(n), n)) : 'bool';
      const A = anyType();
      return `${external(`op_${names[o] ?? mangle(o)}_Any`, [A, A], rd)}(${expr(n.left, anyTarget())}, ${expr(n.right, anyTarget())})`;
    }
    const strT = (t) => !!(t.flags & TF.StringLike) || (!!(t.flags & TF.Union) && t.types.length > 0 && t.types.every((x) => x.flags & TF.StringLike));
    if (['<', '>', '<=', '>='].includes(o) && strT(lt0) && strT(rt0)) {
      const L = expr(n.left), R = expr(n.right), H = helper('StrLt', ['string']);
      return o === '<' ? `${H}(${L}, ${R})` : o === '>' ? `${H}(${R}, ${L})` : o === '<=' ? `!${H}(${R}, ${L})` : `!${H}(${L}, ${R})`;
    }
    if (o === '+' && !(isAny(lt0) || isAny(rt0)) && (strT(lt0) || strT(rt0)) && !(strT(lt0) && strT(rt0))) {
      return `(${stringOf(n.left)} + ${stringOf(n.right)})`;
    }
    if (map[op]) {
      // comparing an Option with a plain value: lift the plain side
      const lt = typeOf(n.left), rt = typeOf(n.right);
      if (isAny(lt) || isAny(rt)) {
        // an operand typed any or unknown may be NaN (NaN === NaN is false) or a signed zero (-0 === 0 is true), so Dafny
        // equality on Any, reflexive and exact, is not ===: the comparison is one uninterpreted test over Any, the same
        // term on both sides, negated for !== and != (design/type-assertions.md, 2026-10-30). Against a string or boolean
        // literal the literal's type settles it (neither NaN nor a zero): the exact reading stays
        const settled = (x) => { while (ts.isParenthesizedExpression(x)) x = x.expression; return ts.isStringLiteral(x) || ts.isNoSubstitutionTemplateLiteral(x) || x.kind === K.TrueKeyword || x.kind === K.FalseKeyword; };
        if (settled(n.left) || settled(n.right)) return `(${expr(n.left, anyTarget())} ${o} ${expr(n.right, anyTarget())})`;
        const A = anyType(), strict = op === K.EqualsEqualsEqualsToken || op === K.ExclamationEqualsEqualsToken;
        const test = `${external(strict ? 'op_strict_eq_Any' : 'op_loose_eq_Any', [A, A], 'bool')}(${expr(n.left, anyTarget())}, ${expr(n.right, anyTarget())})`;
        return o === '!=' ? `!${test}` : test;
      }
      if ((isOptional(lt) || isNullish(lt)) && (isOptional(rt) || isNullish(rt))) {
        const joined = checker.getUnionType([lt, rt]);
        if (bothAbsent(joined)) return `(${expr(n.left, joined)} ${o} ${expr(n.right, joined)})`;
      }
      const l = isOptional(lt) ? rawOperand(n.left) : expr(n.left, isOptional(rt) ? rt : undefined);
      const r = isOptional(rt) ? rawOperand(n.right) : expr(n.right, isOptional(lt) ? lt : undefined);
      return `(${l} ${o} ${r})`;
    }
    return `(${expr(n.left)} ${o} ${expr(n.right)})`;
  }
  // an identity test of two objects in the value reading (translate/identity.mjs): decided from the operands' origins
  // (the same parameter or allocation: true; an allocation of the unit against any other origin: false), else one
  // uninterpreted test over the two values, the same term on both sides of a lemma, which proves nothing about contents
  const keepEffects = (parts, value) => (parts.every(identity.plain) ? value : `(${parts.map((e) => `var id${tempCount++}_ := ${expr(e)};`).join(' ')} ${value})`);
  function identityTest(n, negated) {
    const d = identity.decide(n.left, n.right, identity.functionOf(n));
    if (d !== null) return keepEffects([n.left, n.right], String(negated ? !d : d));
    const lt = typeOf(n.left), rt = typeOf(n.right);
    const l = isOptional(lt) ? rawOperand(n.left) : expr(n.left), r = isOptional(rt) ? rawOperand(n.right) : expr(n.right);
    const test = `${external('identical', [dtype(lt, n.left), dtype(rt, n.right)], 'bool')}(${l}, ${r})`;
    return negated ? `!${test}` : test;
  }
  // an array's includes, indexOf or lastIndexOf of an object (23.1.3.16 SameValueZero, 23.1.3.17, 23.1.3.20
  // IsStrictlyEqual): an array literal's elements decided one by one (identity.mjs decideSearch); else the identity test
  // per element, the one uninterpreted test `===` reads, so `xs.includes(b)` and `xs.some((x) => x === b)` are one term
  function identitySearch(n, recv, R, A, name) {
    const x = n.arguments[0];
    const d = n.arguments.length === 1 ? identity.decideSearch(recv, x, name, identity.functionOf(n)) : null;
    if (d) return keepEffects([recv, x], d.value < 0 ? '(-1)' : String(d.value));
    const T = dtype(typeOf(x), x);
    const xs = `xs${tempCount++}_`, ix = `ix${tempCount++}_`;
    const same = `((e_: ${A}) => ${external('identical', [A, T], 'bool')}(e_, ${ix}))`;
    if (n.arguments.length > 1) return `${external(`identity_${name}_from`, [`seq<${A}>`, T, NUM], NUM)}(${R}, ${expr(x, elemType(recv))}, ${expr(n.arguments[1])})`; // a start index: one uninterpreted search
    if (name === 'includes') return `(var ${xs} := ${R}; var ${ix} := ${expr(x, elemType(recv))}; exists ii_ :: 0 <= ii_ < |${xs}| && ${same}(${xs}[ii_]))`;
    const hit = name === 'indexOf' ? `${helper('FindIndex', [A])}(${xs}, ${same})` : `(var k_ := ${helper('FindIndex', [A])}(${helper('Reverse', [A])}(${xs}), ${same}); if k_ < 0 then -1 else |${xs}| - 1 - k_)`;
    const r = `(var ${xs} := ${R}; var ${ix} := ${expr(x, elemType(recv))}; ${hit})`;
    return real && name === 'lastIndexOf' ? `(${r} as real)` : r;
  }
  // an operand kept in its declared (Option) form
  // the unit's optional parameter declared `any` is an Option<Any> slot (emitUnit), while its reads are typed any
  const optionalAnyParam = (sym, n) => { const pd = sym?.valueDeclaration; return !!pd && ts.isParameter(pd) && !!pd.questionToken && !pd.initializer && !!currentUnit?.params?.includes(pd) && !letTypeOf(sym) && dtype(symType(sym, n), n) === 'Any'; };
  function rawOperand(e) {
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (valueOperands && !ts.isIdentifier(e)) return expr(e);
    if (ts.isIdentifier(e)) {
      const o = originOf(checker, e, sf, currentUnit?.node ?? null);
      if (o.kind === 'local' && optionalAnyParam(o.sym, e)) return lowerOptionAny(dn(e.text)); // the stored value of an any slot is Any
      if (o.kind === 'local' || o.kind === 'unit') return dn(e.text);
      return ident(e);
    }
    if (ts.isPropertyAccessExpression(e)) return propAccess(e, true);
    if (ts.isElementAccessExpression(e) || ts.isCallExpression(e)) return rawExpr(e);
    return expr(e);
  }
  // fixed literal methods are function fields; their immutable data is captured once
  let objectData = null;
  function literalRecord(t) {
    const obj = methodLiteralOf(checker, t);
    return obj?.getSourceFile() === sf && obj.properties.every((p) => (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isGetAccessorDeclaration(p)) && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name))) ? obj : null;
  }
  function literalMethod(prop) {
    const obj = literalRecord(typeOf(prop.expression));
    return obj?.properties.find((p) => ts.isMethodDeclaration(p) && p.name.text === prop.name.text) ?? null;
  }
  function literalGetter(prop) {
    const obj = literalRecord(typeOf(prop.expression));
    return obj?.properties.find((p) => ts.isGetAccessorDeclaration(p) && p.name.text === prop.name.text) ?? null;
  }
  const literalFunctionType = (m) => ts.isGetAccessorDeclaration(m) ? `() -> ${dtype(checker.getSignatureFromDeclaration(m).getReturnType(), m)}` : dtype(typeOf(m), m);
  function exactObjectMethod(m) {
    if (!m.body || m.asteriskToken || m.modifiers?.some((x) => x.kind === K.AsyncKeyword) || m.parameters.some((p) => !ts.isIdentifier(p.name) || p.initializer || p.dotDotDotToken || p.questionToken)) return false;
    const scalar = (t) => !!(t.flags & (TF.NumberLike | TF.StringLike | TF.BooleanLike | TF.BigIntLike));
    if (m.body.statements.length !== 1 || !ts.isReturnStatement(m.body.statements[0]) || !m.body.statements[0].expression) return false;
    const pure = (e) => {
      if (ts.isParenthesizedExpression(e)) return pure(e.expression);
      if (ts.isNumericLiteral(e) || ts.isStringLiteral(e) || [K.TrueKeyword, K.FalseKeyword].includes(e.kind)) return true;
      if (ts.isIdentifier(e)) { const d = checker.getSymbolAtLocation(e)?.valueDeclaration; return !!d && ts.isParameter(d) && d.parent === m && scalar(typeOf(e)); }
      if (ts.isPropertyAccessExpression(e) && e.expression.kind === K.ThisKeyword) return m.parent.properties.some((p) => (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && p.name.text === e.name.text) && scalar(typeOf(e));
      if (ts.isPrefixUnaryExpression(e) && [K.MinusToken, K.ExclamationToken].includes(e.operator)) return pure(e.operand);
      if (ts.isBinaryExpression(e) && [K.PlusToken, K.MinusToken, K.AsteriskToken, K.LessThanToken, K.LessThanEqualsToken, K.GreaterThanToken, K.GreaterThanEqualsToken, K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken].includes(e.operatorToken.kind)) return pure(e.left) && pure(e.right);
      return false;
    };
    return pure(m.body.statements[0].expression);
  }
  function methodValue(m, fields) {
    const prev = objectData; objectData = fields;
    try {
      if (exactObjectMethod(m)) {
        const ps = m.parameters.map((p) => `${dn(p.name.text)}: ${dtype(typeOf(p.name), p)}`);
        return `((${ps.join(', ')}) => ${expr(m.body.statements[0].expression)})`;
      }
      const d = literalFunctionType(m);
      const captured = closureReads(checker, m).map((n) => expr(n, anyTarget()));
      for (const f of fields.values()) captured.push(convertD(f.code, f.d, anyType()));
      const text = m.parent.properties.filter((p) => ts.isMethodDeclaration(p) || ts.isGetAccessorDeclaration(p)).map((p) => p.getText(sf)).join('\n') + '\nmember:' + m.name.text;
      // the existing opaque closure supplies dependency markers and imported bindings
      const opaque = opaqueFn(m);
      for (const sibling of m.parent.properties) if (sibling !== m && (ts.isMethodDeclaration(sibling) || ts.isGetAccessorDeclaration(sibling))) captured.push(convertD(opaqueFn(sibling), literalFunctionType(sibling), anyType()));
      return `${external('method_value', [d, 'string', 'seq<Any>'], d)}(${opaque}, ${strEsc(Buffer.from(text).toString('hex'))}, [${captured.join(', ')}])`;
    } finally { objectData = prev; }
  }
  function objectLit(n, expected, own = false) {
    { const pp = n.properties.find(literalProtoMember); if (pp) fail(pp, 'prototype: `__proto__:` in a literal sets the prototype, not a key'); }
    for (const p of n.properties) if (ts.isSpreadAssignment(p)) { const cs = copySource(checker, p.expression, p); if (cs.kind === 'refuse') fail(p, `spread-source: ${cs.why}`); } // a copy carries everything its source carries (common.mjs copySource, one test with the lint)
    if (!own && heldRecord(checker, typeOf(n))) {
      // a literal holding a held value (common.mjs heldLiteral): built at its own record type, the held field Any in its
      // datatype; it reaches a slot of the declared type only where a held value is carried (the unit's result, an
      // outside call), by the one uninterpreted conversion both sides apply (convertToD asks typeAssertion)
      const t = typeOf(n), code = objectLit(n, t, true), ctx = expected ?? checker.getContextualType(n);
      return ctx && !isAny(ctx) ? convertToD(code, t, dtype(isOptional(ctx) ? baseOf(ctx) : ctx, n), n) : code;
    }
    if (literalRecord(typeOf(n))) {
      const t = typeOf(n), d = dtype(t, n), fields = new Map();
      for (const p of n.properties) if (!ts.isMethodDeclaration(p) && !ts.isGetAccessorDeclaration(p)) {
        const e = ts.isShorthandPropertyAssignment(p) ? p.name : p.initializer;
        const code = expr(e), name = `od${tempCount++}_`, fd = dtype(typeOf(e), e);
        pending.push(`var ${name}: ${fd} := ${code};`);
        fields.set(p.name.text, { code: name, d: fd });
      }
      const values = n.properties.map((p) => `${dn(p.name.text)} := ${(ts.isMethodDeclaration(p) || ts.isGetAccessorDeclaration(p)) ? methodValue(p, fields) : fields.get(p.name.text).code}`);
      const value = `${d}(${values.join(', ')})`;
      const ctx = expected ?? checker.getContextualType(n);
      return ctx ? convertD(value, d, dtype(isOptional(ctx) ? baseOf(ctx) : ctx, n)) : value;
    }
    const ctx = expected ?? checker.getContextualType(n) ?? typeOf(n);
    let recT = ctx && !isOptional(ctx) ? ctx : null;
    if (ctx && isOptional(ctx)) recT = baseOf(ctx);
    const first = n.properties[0];
    if (first && ts.isSpreadAssignment(first) && !own) recT = typeOf(first.expression);
    if (!recT || !isRecordish(recT)) recT = typeOf(n);
    const rname = dtype(recT, n);
    if (rname.startsWith('Ext_') || rname === 'Any') {
      const vals = [];
      for (const p of n.properties) {
        if (ts.isSpreadAssignment(p)) vals.push(expr(p.expression));
        else if (ts.isShorthandPropertyAssignment(p)) vals.push(expr(p.name));
        else if (ts.isPropertyAssignment(p)) vals.push(ts.isArrowFunction(p.initializer) ? lambda(p.initializer, p.initializer.parameters.length, [], true) : expr(p.initializer));
        else if (ts.isMethodDeclaration(p)) vals.push(opaqueFn(p));
      }
      const types = vals.map((v, i) => { const p = n.properties[i]; const t = ts.isPropertyAssignment(p) ? typeOf(p.initializer) : ts.isShorthandPropertyAssignment(p) ? typeOf(p.name) : ts.isMethodDeclaration(p) ? typeOf(p) : typeOf(p.expression); try { return dtype(t, p); } catch { return anyType(); } });
      const id = external(`lit_${mangle(rname)}_${hash(n.properties.map((p) => p.name ? p.name.getText(sf) : '...').join(','))}`, types, rname);
      return `${id}(${vals.join(', ')})`;
    }
    if (isDictD(rname) && isDictionary(checker, recT)) {
      // a dictionary literal: each property created in source order (13.2.5.5), a spread copying the source's own
      // keys in property order (CopyDataProperties); a repeated key keeps its place
      const ix = stringIndex(recT);
      const vt = ix ? ix.type : undefined;
      let acc = emptyMap('string', rname.slice('OMap<string, '.length, -1));
      for (const p of n.properties) {
        if (ts.isSpreadAssignment(p)) { acc = `DictMerge(${acc}, ${outerParens(expr(p.expression))})`; continue; }
        const keyCode = ts.isPropertyAssignment(p) && ts.isComputedPropertyName(p.name) ? outerParens(expr(p.name.expression)) : strEsc(ts.isShorthandPropertyAssignment(p) ? p.name.text : ts.isIdentifier(p.name) ? p.name.text : p.name.getText(sf).replace(/^["']|["']$/g, ''));
        const val = ts.isShorthandPropertyAssignment(p) ? expr(p.name, vt) : expr(p.initializer, vt);
        acc = `DictPut(${acc}, ${keyCode}, ${outerParens(val)})`;
      }
      return acc;
    }
    if (rname.startsWith('map<')) {
      const ix = stringIndex(recT);
      const vt = ix ? ix.type : undefined;
      const entries = []; const pieces = [];
      for (const p of n.properties) {
        if (ts.isSpreadAssignment(p)) { // `{ ...m, k: v }` on a dictionary: a map merge, later keys winning
          pieces.push(entries.length ? `map[${entries.join(', ')}]` : null); entries.length = 0; pieces.push(outerParens(expr(p.expression))); continue;
        }
        const keyCode = ts.isPropertyAssignment(p) && ts.isComputedPropertyName(p.name) ? outerParens(expr(p.name.expression)) : strEsc(ts.isShorthandPropertyAssignment(p) ? p.name.text : ts.isIdentifier(p.name) ? p.name.text : p.name.getText(sf).replace(/^["']|["']$/g, ''));
        const val = ts.isShorthandPropertyAssignment(p) ? expr(p.name, vt) : expr(p.initializer, vt);
        entries.push(`${keyCode} := ${outerParens(val)}`);
      }
      if (pieces.length) { if (entries.length) pieces.push(`map[${entries.join(', ')}]`); const ps = pieces.filter(Boolean); return ps.length === 1 ? ps[0] : ps.map((x) => `(${x})`).join(' + '); }
      return entries.length ? `map[${entries.join(', ')}]` : `map[]`;
    }
    const propT = (name) => { const p = checker.getPropertyOfType(recT, name); return p ? (own && heldField(checker, p)) || checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? n) : (checker.getIndexInfoOfType(recT, ts.IndexKind.String)?.type ?? undefined); }; // an undeclared key of an open record takes the index type
    const propOpt = (name) => { const p = checker.getPropertyOfType(recT, name); return !!p && !!(p.flags & ts.SymbolFlags.Optional); };
    const keyOf = (p) => (ts.isIdentifier(p.name) ? p.name.text : p.name.getText(sf).replace(/^["']|["']$/g, ''));
    const fieldCode = (key, valueNode) => {
      const pt = propT(key);
      let code = expr(valueNode, pt);
      if (propOpt(key) && !isOptional(pt ?? typeOf(valueNode)) && !isOptional(typeOf(valueNode))) { usesOption = true; code = isAny(typeOf(valueNode)) && isAny(pt ?? typeOf(valueNode)) ? liftAny(code, 'Option<Any>') : `Some(${code})`; } // an any value in an optional any field: undefined is the absent field
      return [key, code];
    };
    // a computed key on a record with declared keys: a literal type or a union of literals (an enum member is one). One
    // member names the field; several are a case split on the key, one branch per member, the last the else branch (the
    // key's type is exactly the union). The key is bound once before the value, the value once (its effects hoisted);
    // every member's field has the same type. The read side (elemAccess) splits the same way.
    const keyMembers = (p) => {
      const parts = nonNull(typeOf(p.name.expression));
      if (!parts.length || !parts.every((t) => t.flags & (TF.StringLiteral | TF.NumberLiteral))) fail(p, 'a computed key on a record with declared keys is a literal or a union of literals');
      return parts.map((t) => ({ name: String(t.value), lit: (t.flags & TF.StringLiteral) ? strEsc(String(t.value)) : String(t.value) }));
    };
    // a record spread after other members: JavaScript writes the members in order, a later spread over the earlier ones
    // (an own key holding undefined too), so the members up to the last spread are one uninterpreted merge of their
    // values in source order, named by the members' names and the record type; the members after it update the merge
    const lastSpread = n.properties.reduce((k, p, i) => (ts.isSpreadAssignment(p) ? i : k), -1);
    let merged = null;
    if (lastSpread > 0) {
      const vals = [], types = [], names = [];
      for (const p of n.properties.slice(0, lastSpread + 1)) {
        if (ts.isPropertyAssignment(p) && ts.isComputedPropertyName(p.name)) { const k = p.name.expression; names.push('[]'); types.push(dtype(typeOf(k), k)); vals.push(expr(k)); } // a computed member: its key, then its value
        const e = ts.isSpreadAssignment(p) ? p.expression : ts.isShorthandPropertyAssignment(p) ? p.name : p.initializer;
        if (!(ts.isPropertyAssignment(p) && ts.isComputedPropertyName(p.name))) names.push(ts.isSpreadAssignment(p) ? '...' : keyOf(p)); types.push(dtype(typeOf(e), e)); vals.push(expr(e));
      }
      merged = `${external(`spread_merge_${mangle(rname)}_${hash(names.join(','))}`, types, rname)}(${vals.join(', ')})`;
    }
    const fields = []; const splits = []; // a field is [key, code]; a split stands at a field slot, one branch per member
    { const why = spreadReadWhy(checker, n); if (why) fail(n, `spread-source: ${why}`); } // common.mjs spreadReadWhy
    if (n.properties.some((p, i) => ts.isSpreadAssignment(p) && (i > 0 || own))) { // a held literal with a spread: its own datatype is no source's, so the construction is uninterpreted too
      // a spread after other members, or two spreads: one uninterpreted construction of the member values in source
      // order, keyed by the layout (the names, `...` for a spread); each source enters whole, its rest included, so two
      // literals of one layout over equal values are equal and any other pair is never proved equal (open-datatype.md)
      const vals = [], types = [];
      for (const p of n.properties) {
        const v = ts.isSpreadAssignment(p) ? p.expression : ts.isShorthandPropertyAssignment(p) ? p.name : ts.isPropertyAssignment(p) ? p.initializer : null;
        // spreadReadWhy above guarantees a data member here; the dictionary and opaque readings returned earlier.
        if (ts.isPropertyAssignment(p) && ts.isComputedPropertyName(p.name)) { vals.push(expr(p.name.expression)); types.push(dtype(typeOf(p.name.expression), p)); } // a computed key: its value, then the member's
        vals.push(expr(v)); types.push(dtype(typeOf(v), v));
      }
      const layout = n.properties.map((p) => (ts.isSpreadAssignment(p) ? '...' : ts.isPropertyAssignment(p) && ts.isComputedPropertyName(p.name) ? '[]' : keyOf(p))).join(',');
      let litT = expected ?? checker.getContextualType(n) ?? typeOf(n); if (isOptional(litT)) litT = baseOf(litT); if (!isRecordish(litT) || own) litT = typeOf(n); // the literal's own record type, not its first source's
      const ld = dtype(litT, n);
      return `${external(`lit_spread_${mangle(ld)}_${hash(layout)}`, types, ld)}(${vals.join(', ')})`;
    }
    for (const p of n.properties) {
      if (ts.isSpreadAssignment(p) || n.properties.indexOf(p) <= lastSpread && merged !== null) continue;
      if (ts.isShorthandPropertyAssignment(p)) fields.push(fieldCode(p.name.text, p.name));
      else if (ts.isPropertyAssignment(p) && ts.isComputedPropertyName(p.name)) {
        const ms = keyMembers(p);
        if (ms.length === 1) { fields.push(fieldCode(ms[0].name, p.initializer)); continue; }
        const kv = `ck${tempCount++}_`;
        pending.push(`var ${kv}: ${dtype(typeOf(p.name.expression), p)} := ${expr(p.name.expression)};`);
        const fds = new Set(ms.map((m) => `${dtype(propT(m.name) ?? typeOf(p.initializer), p)}${propOpt(m.name) ? '?' : ''}`));
        if (fds.size > 1) fail(p, 'the fields of a computed key union have different types');
        const [, code] = fieldCode(ms[0].name, p.initializer);
        splits.push({ at: fields.length, key: kv, members: ms, code }); fields.push(null);
      }
      else if (ts.isPropertyAssignment(p)) fields.push(fieldCode(keyOf(p), p.initializer));
    }
    const base = merged !== null ? merged : first && ts.isSpreadAssignment(first) ? copyOf(first.expression, expr(first.expression), rname, first) : null; // `{ ...x, ... }` starts from x itself: every record datatype carries an opaque rest slot (open-datatype), so x's undeclared keys travel with it and a hand copy of the declared fields never equals it; heap-3's uninterpreted copy is subsumed // a source the unit did not build: an uninterpreted copy, Spread_T(x), which carries what x carries beyond its declared fields
    const render = (fs) => { // the fields in source order, a later key winning over an earlier one (a computed key may repeat a named one)
      const seen = new Map(); for (const [k, v] of fs) seen.set(k, v); let list = [...seen];
      // a key the open record's type does not declare is an entry of its dictionary of undeclared keys, in source order
      const extra = openSlots(rname).includes(OPEN_INDEX) ? list.filter(([k]) => !checker.getPropertyOfType(recT, k)) : [];
      if (extra.length) list = list.filter((x) => !extra.includes(x));
      const entries = (start) => extra.reduce((acc, [k, v]) => `DictPut(${acc}, ${strEsc(k)}, ${outerParens(v)})`, start);
      if (extra.length) { dictOrder(); list.push([OPEN_INDEX, entries(base !== null ? member(base, OPEN_INDEX) : 'OMap([], map[])')]); }
      if (base !== null) return list.length ? `${base}.(${list.map(([k, v]) => `${k === OPEN_INDEX ? k : dn(k)} := ${outerParens(v)}`).join(', ')})` : base;
      // missing optional fields are None
      const given = new Set(list.map(([k]) => k));
      for (const q of checker.getPropertiesOfType(recT)) if (!given.has(q.name) && (q.flags & ts.SymbolFlags.Optional)) { usesOption = true; list.push([q.name, missingD(dtype(checker.getTypeOfSymbolAtLocation(q, q.valueDeclaration ?? n), n))]); }
      return `${rname}(${list.map(([k, v]) => `${k === OPEN_INDEX ? k : dn(k)} := ${outerParens(v)}`).join(', ')})`;
    };
    const leaf = (i, fs) => {
      if (i === splits.length) return render(fs);
      const sp = splits[i];
      const withMember = (m) => { const c = fs.slice(); c[sp.at] = [m.name, sp.code]; return leaf(i + 1, c); };
      let out = withMember(sp.members[sp.members.length - 1]);
      for (let j = sp.members.length - 2; j >= 0; j--) out = `if ${sp.key} == ${sp.members[j].lit} then ${withMember(sp.members[j])} else ${out}`;
      return `(${out})`;
    };
    return leaf(0, fields);
  }
  // a function value the gate does not interpret: a constant named by the hash of its normalised text, so the same text on
  // both sides is the same value and any change to it is a different one; used for callbacks handed to outside calls
  const isJsxLit = (x) => { while (ts.isParenthesizedExpression(x)) x = x.expression; return ts.isJsxElement(x) || ts.isJsxSelfClosingElement(x) || ts.isJsxFragment(x); };
  // the text of a JSX text child, by the JSX rule: lines are trimmed, blank lines dropped, the rest joined by one space;
  // text on one line keeps its spaces. Null when nothing is left
  function jsxTextOf(c) {
    const raw = c.text;
    if (!raw.includes('\n')) return raw.length ? raw : null;
    const lines = raw.split('\n').map((l) => l.trim()).filter((l) => l.length);
    return lines.length ? lines.join(' ') : null;
  }
  // a child expression as a JsxNode: an element, a conditional of elements, or a value converted by its type
  function jsxChild(e) {
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    jsxType();
    if (isJsxLit(e)) return jsxNode(e);
    if (ts.isBinaryExpression(e) && [K.AmpersandAmpersandToken, K.BarBarToken].includes(e.operatorToken.kind)) { // the right child is read only when the left does not decide
      const and = e.operatorToken.kind === K.AmpersandAmpersandToken, c = outerParens(truthy(e.left)), l = and ? 'JsxNothing' : jsxChild(e.left), pr = rightParts(() => jsxChild(e.right), false);
      if (pr.names.size) return shortCircuit(e, c, and, l, pr, false);
      pending.push(...pr.lines); // no name rebound: the lines stay where they were hoisted
      return and ? `(if ${c} then ${pr.text} else ${l})` : `(if ${c} then ${l} else ${pr.text})`;
    }
    if (ts.isConditionalExpression(e)) return `(if ${outerParens(truthy(e.condition))} then ${jsxChild(e.whenTrue)} else ${jsxChild(e.whenFalse)})`;
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e) || ts.isTemplateExpression(e)) return `JsxText(${expr(e)})`;
    if (e.kind === K.NullKeyword || (ts.isIdentifier(e) && e.text === 'undefined') || e.kind === K.TrueKeyword || e.kind === K.FalseKeyword) return 'JsxNothing';
    const t = typeOf(e);
    const d = isAny(t) ? anyType() : dtype(t, e);
    return convertD(expr(e), d, 'JsxNode');
  }
  // an attribute boxes its value; a handler retains its lambda or deferred closure reading
  function jsxAttrValue(x) {
    while (ts.isParenthesizedExpression(x)) x = x.expression;
    if (ts.isArrowFunction(x)) return convertD(expr(x), dtype(typeOf(x), x), anyType());
    if (isJsxLit(x)) return convertD(jsxNode(x), 'JsxNode', 'Any');
    const t = typeOf(x);
    if (isAny(t)) return expr(x);
    return convertD(expr(x), dtype(t, x), 'Any');
  }
  function jsxNode(n) {
    jsxType();
    let tagCode, attrs, kids;
    if (ts.isJsxFragment(n)) { tagCode = '""'; attrs = []; kids = n.children; }
    else {
      const open = ts.isJsxSelfClosingElement(n) ? n : n.openingElement;
      const tag = open.tagName;
      if (ts.isIdentifier(tag)) {
        const o = /^[a-z]/.test(tag.text) ? { kind: null } : originOf(checker, tag, sf, currentUnit?.node ?? null);
        tagCode = o.kind === 'local' && (typeOf(tag).flags & TF.StringLike) ? expr(tag) : strEsc(tag.text); // a component is named; a local string tag is its value
      } else tagCode = strEsc(tag.getText(sf));
      attrs = open.attributes.properties; kids = ts.isJsxElement(n) ? n.children : [];
    }
    // props: map literals and spreads merged in source order; a later key wins, as in JavaScript
    const pieces = []; let entries = [];
    const flush = () => { if (entries.length) { pieces.push(`map[${entries.join(', ')}]`); entries = []; } };
    for (const a of attrs) {
      if (ts.isJsxSpreadAttribute(a)) { flush(); const t = typeOf(a.expression); const d = isAny(t) ? anyType() : dtype(t, a); pieces.push(`${external(`props_of_${mangle(d)}`, [d], 'map<string, Any>')}(${expr(a.expression)})`); continue; }
      const name = a.name.getText(sf);
      let val;
      if (!a.initializer) val = convertD('true', 'bool', 'Any');
      else if (ts.isStringLiteral(a.initializer)) val = convertD(strEsc(a.initializer.text), 'string', 'Any');
      else if (ts.isJsxExpression(a.initializer)) { if (!a.initializer.expression) continue; val = jsxAttrValue(a.initializer.expression); }
      else val = convertD(jsxNode(a.initializer), 'JsxNode', 'Any');
      entries.push(`${strEsc(name)} := ${val}`);
    }
    flush();
    const props = pieces.length === 0 ? 'map[]' : pieces.length === 1 ? pieces[0] : pieces.map(outerParens).join(' + ');
    const items = [];
    for (const c of kids) {
      if (ts.isJsxText(c)) { const t = jsxTextOf(c); if (t !== null) items.push(`JsxText(${strEsc(t)})`); }
      else if (ts.isJsxExpression(c)) { if (!c.expression) continue; items.push(c.dotDotDotToken ? `JsxList(${seqOf(c.expression)})` : jsxChild(c.expression)); }
      else items.push(jsxNode(c));
    }
    return `JsxElem(${tagCode}, ${props}, [${items.join(', ')}])`;
  }
  // `let x;` with no type: the type the checker gives the value of its first assignment in the unit (an evolving let)
  const letTypes = new Map(); // symbol of an untyped `let x;` -> its Dafny type (Option<T> of the first assigned type)
  const letTypeOf = (sym) => (sym && letTypes.has(sym) ? letTypes.get(sym) : null);
  function firstAssignedType(nameNode) {
    const sym = checker.getSymbolAtLocation(nameNode); if (!sym) return null;
    let found = null;
    const w = (x) => { if (found) return; if (ts.isBinaryExpression(x) && x.operatorToken.kind === K.EqualsToken && ts.isIdentifier(x.left) && checker.getSymbolAtLocation(x.left) === sym) { found = typeOf(x.right); return; } ts.forEachChild(x, w); };
    if (currentUnit) w(currentUnit.body);
    return found;
  }
  // deferred calls are data: their callee, arguments, order and return behavior, without running the world. The arrow
  // is read by handlers.mjs (shared with lane B's interpreter); here its steps are rendered as Dafny values
  // a function React holds itself (a JSX attribute value, an effect or useCallback argument, a const held so) with a
  // statement `r.current = v` on a ref cell of the unit (react.mjs, cellWrite: the one predicate the lint admits it by)
  function cellWriter(cb) {
    const ub = currentUnit?.body ?? null;
    if (!ub || !ts.isArrowFunction(cb) || !ts.isBlock(cb.body) || !heldFunction(checker, cb, ub)) return false;
    return cb.body.statements.some((st) => ts.isExpressionStatement(st) && ts.isBinaryExpression(st.expression) && st.expression.operatorToken.kind === K.EqualsToken && !!cellWrite(checker, st.expression.left, ub));
  }
  function reactHandler(cb) {
    // cell steps: a ref cell write is a step of the handler, which writes the box and renders nothing (React docs,
    // useRef); an effect holding one is read as a handler too (held), the effect's steps run when React runs it
    const h = readHandler(checker, sf, cb, { isSetter: (s) => (currentSlots && setterSlot.has(s) ? setterSlot.get(s) : null), unitBody: currentUnit?.body ?? null, unitNode: currentUnit?.node ?? null, cellSteps: true, held: cellWriter(cb) });
    if (!h) return null;
    // the cell a step writes, by a reference to it inside the handler, and the cell's hook ordinal in the unit (the n-th
    // useRef call: two ordinals are two cells of one render)
    const cellRef = (sym) => { let f = null; const w = (x) => { if (f) return; if (ts.isIdentifier(x) && checker.getSymbolAtLocation(x) === sym) { f = x; return; } ts.forEachChild(x, w); }; w(cb.body); return f; };
    const ordinal = (sym) => { const id = cellRef(sym), k = id && captureKind(checker, id, cb, currentUnit?.body ?? null); return k?.kind === 'ref-cell' && k.at >= 0 ? k.at : null; };
    // a run of adjacent cell steps on distinct cells, no value reading a cell of the run, commutes: each writes its own box
    // and reads none the others write, so the run is put in the order of the cells' ordinals; any other run keeps its order
    const steps = [...h.steps];
    for (let i = 0; i < steps.length;) {
      if (steps[i].kind !== 'cell') { i++; continue; }
      let j = i; while (j < steps.length && steps[j].kind === 'cell') j++;
      const run = steps.slice(i, j), keys = new Map(run.map((st) => [st, ordinal(st.cell)]));
      const free = run.length > 1 && run.every((st) => keys.get(st) !== null) && new Set(run.map((st) => st.cell)).size === run.length && run.every((st) => { const m = mentions(checker, st.value, h.locals); return run.every((o) => !m.has(o.cell)); });
      if (free) steps.splice(i, run.length, ...[...run].sort((x, y) => keys.get(x) - keys.get(y)));
      i = j;
    }
    anyType();
    addPrelude('ReactExpr', 'datatype ReactExpr = ReactAtom(atom: Any) | ReactExpr(op: string, operands: seq<ReactExpr>) | ReactParam(index: int)');
    addPrelude('ReactStep', 'datatype ReactStep = ReactCall(callee: string, receiver: seq<ReactExpr>, args: seq<ReactExpr>, returnsResult: bool) | ReactReturn(value: ReactExpr) | ReactSet(slot: int, next: Any) | ReactSetExpr(slot: int, nextExpr: ReactExpr)');
    addPrelude('ReactHandler', 'datatype ReactHandler = ReactHandler(steps: seq<ReactStep>)');
    const symOf = (e) => (ts.isIdentifier(e) ? checker.getSymbolAtLocation(e) : null);
    // a parameter of the handler is the atom ReactParam(k); a local stands for its initializer
    const box = (e) => {
      if (ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e)) return box(e.expression);
      const s = symOf(e);
      if (s && h.params.includes(s)) return `ReactParam(${h.params.indexOf(s)})`;
      if (s && h.locals.has(s)) return box(h.locals.get(s));
      if (ts.isPropertyAccessExpression(e)) return `ReactExpr(${strEsc('get:' + e.name.text)}, [${box(e.expression)}])`;
      if (ts.isBinaryExpression(e)) return `ReactExpr(${strEsc('binary:' + ts.tokenToString(e.operatorToken.kind))}, [${box(e.left)}, ${box(e.right)}])`;
      if (ts.isPrefixUnaryExpression(e)) return `ReactExpr(${strEsc('unary:' + ts.tokenToString(e.operator))}, [${box(e.operand)}])`;
      if (ts.isConditionalExpression(e)) return `ReactExpr("conditional", [${[e.condition, e.whenTrue, e.whenFalse].map(box).join(', ')}])`;
      if (ts.isTemplateExpression(e)) return `ReactExpr(${strEsc('template:' + JSON.stringify([e.head.text, ...e.templateSpans.map((s) => s.literal.text)]))}, [${e.templateSpans.map((s) => box(s.expression)).join(', ')}])`;
      return `ReactAtom(${expr(e, anyTarget())})`;
    };
    // the handler's locals a value reads, bound as a Dafny let before it (as lambda binds its parameters)
    const withLocals = (node, code) => { const ls = localsOf(checker, node, h); return ls.length ? `(${ls.map((s) => { const init = h.locals.get(s); return `var ${dn(s.name)} := ${expr(init, checker.getTypeAtLocation(s.valueDeclaration.name))};`; }).join(' ')} ${code})` : code; };
    // a setter of a slot unit: the step carries the NEXT value of the slot (the handler captured this render's values; an
    // updater is applied to the slot's running value, so chained updaters compose), not the setter's descriptor; a next
    // value that reads a parameter of the handler is the symbolic tree ReactSetExpr, and the slot's running value is
    // then unknown to a later updater
    const cur = currentSlots ? Array.from({ length: currentSlots.n }, (_, i) => `slots.s${i}`) : null;
    let refused = false;
    const setStep = (sp) => {
      if (!cur || sp.kind !== 'set') return null;
      const i = sp.slot, D = currentSlots.types[i], a = sp.args[0];
      if (mentionsParam(checker, a, h)) {
        if (sp.updater) { refused = true; return null; } // an updater over the event: no Dafny value and no tree for it
        cur[i] = null;
        return `ReactSetExpr(${i}, ${box(a)})`;
      }
      let code;
      try {
        if (ts.isArrowFunction(a) && a.parameters.length <= 1 && !a.modifiers?.some((m) => m.kind === K.AsyncKeyword)) { if (cur[i] === null) { refused = true; return null; } code = withLocals(a, `(${lambda(a, 1, [checker.getTypeAtLocation(a.parameters[0]?.name ?? a)])})(${cur[i]})`); }
        else code = withLocals(a, outerParens(expr(a, checker.getTypeAtLocation(a))));
      } catch (e) { if (!(e instanceof Unsupported)) throw e; return null; }
      cur[i] = code;
      return `ReactSet(${i}, ${convertD(code, D, anyType())})`;
    };
    const callOf = (s) => (s.kind === 'set' ? { name: 'value', recv: [s.callee], args: s.args, returns: s.returns } : s);
    const cellStep = (s) => { if (s.kind !== 'cell') return null; const id = cellRef(s.cell); if (!id) { refused = true; return null; } return `ReactCall("ref:set", [${box(id)}], [${box(s.value)}], false)`; }; // the box, then its next value
    const codes = steps.map((s) => s.kind !== 'return' ? (cellStep(s) ?? setStep(s) ?? ((c) => `ReactCall(${strEsc(c.name)}, [${c.recv.map(box).join(', ')}], [${c.args.map(box).join(', ')}], ${c.returns})`)(callOf(s))) : `ReactReturn(${s.value ? box(s.value) : `ReactAtom(${convertD('Unit', 'Unit', anyType())})`})`);
    if (refused) return null;
    const d = dtype(typeOf(cb), cb);
    return `${external(`react_handler_${mangle(d)}`, ['ReactHandler'], d)}(ReactHandler([${codes.join(', ')}]))`;
  }
  function opaqueFn(cb) {
    const text = cb.getText(sf);
    const t = typeOf(cb); let d;
    try { d = ts.isGetAccessorDeclaration(cb) && ts.isObjectLiteralExpression(cb.parent) ? literalFunctionType(cb) : dtype(t, cb); } catch { d = anyType(); }
    const reads = closureReads(checker, cb);
    const calls = new Set(), imports = new Set(), accessorKeys = new Set(); let capturesThis = false;
    const walk = (n) => {
      if (ts.isPropertyAccessExpression(n)) for (const decl of checker.getSymbolAtLocation(n.name)?.declarations ?? []) {
        if ((ts.isGetAccessorDeclaration(decl) || ts.isSetAccessorDeclaration(decl)) && decl.getSourceFile() === sf) accessorKeys.add(iteratorProgram(decl));
      }
      if (n.kind === K.ThisKeyword) capturesThis = true;
      if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.expression.kind === K.ThisKeyword && currentUnit?.className) {
        const name = `${currentUnit.className}.${n.expression.name.text}`;
        if (fns.has(name)) calls.add(dn(snake(name.replace('.', '_'))));
      }
      if (ts.isIdentifier(n)) {
        const o = originOf(checker, n, sf, currentUnit?.node ?? null);
        if (o.kind === 'unit' && fns.has(n.text)) calls.add(dn(snake(n.text)));
        if (o.kind === 'import') {
          const d = checker.getSymbolAtLocation(n)?.declarations?.[0];
          let imp = d; while (imp && !ts.isImportDeclaration(imp)) imp = imp.parent;
          if (imp) imports.add(`${n.text}:${importIdentity(checker, n) ?? `${imp.moduleSpecifier.text}:${ts.isImportSpecifier(d) ? (d.propertyName ?? d.name).text : '*'}`}`);
        }
      }
      ts.forEachChild(n, walk);
    };
    walk(cb.body);
    if (calls.size) addPrelude(`fn_calls_${hash(text)}`, `// CALLS: ${[...calls].sort().join(',')}`);
    const captures = reads.map((r) => expr(r, anyTarget()));
    if (capturesThis && objectData) for (const f of objectData.values()) captures.push(convertD(f.code, f.d, anyType()));
    else if (capturesThis && (classOf(currentUnit) || literalOf(currentUnit))) captures.push(convertD(SELF, selfType(currentUnit), anyType()));
    // a function value is its code and its captured cells (research 15 §5, Fn(code, env)): the code id is the closure's
    // text with the imports and accessors it reaches; two closures are equal when their code ids and captured cells
    // agree, and nothing else makes them so. The unit's code ids are listed in its `// FN` header, which the theorem
    // checks every Fn literal of the unit against: a body outside the file's list is refused.
    addPrelude('Fn', 'datatype Fn = Fn(code: string, env: seq<Any>)');
    const code = Buffer.from(JSON.stringify([text, [...imports].sort(), [...accessorKeys].sort()]), 'utf8').toString('hex');
    if (currentUnit) { const set = fnIdsOf.get(currentUnit.name) ?? new Set(); set.add(code); fnIdsOf.set(currentUnit.name, set); }
    return `${external(`fn_${mangle(d)}`, ['Fn'], d)}(Fn(${strEsc(code)}, [${captures.join(', ')}]))`;
  }
  // stage 5 rank 20: a function value handed to an outside call that may throw (a throw or try inside, a call of a throwing
  // unit) is the opaque value it already is, named by its text: its throw happens inside the outside's transition
  const mayThrowInside = (body) => { let f = false; const w = (x) => { if (f) return; if (ts.isFunctionLike(x)) return; if (ts.isThrowStatement(x) || ts.isTryStatement(x) || ((ts.isCallExpression(x) || ts.isNewExpression(x)) && exceptionUnits.has(unitNameOfCall(x)))) { f = true; return; } ts.forEachChild(x, w); }; w(body); return f; };
  function lambda(cb, arity, paramTypes = [], opaqueOk = false, resultType = null) { // resultType: the type the caller's helper reads the callback's value at (map's element type), for an expression body
    if (opaqueOk && ts.isIdentifier(cb)) { const o0 = originOf(checker, cb, sf, currentUnit?.node ?? null); if (o0.kind === 'unit' && (exceptionUnits.has(cb.text) || effectfulUnits.has(cb.text))) return opaqueFn(fns.get(cb.text)?.fn ?? cb); }
    if (opaqueOk && !ts.isIdentifier(cb) && (containsEffect(cb.body) || mayThrowInside(cb.body) || cb.modifiers?.some((m) => m.kind === K.AsyncKeyword) || cellWriter(cb))) return reactHandler(cb) ?? opaqueFn(cb); // a held function writing a ref cell: its cell steps (design/ref-cell.md)
    if (ts.isIdentifier(cb)) {
      // a named callback: a same-file function or a local function value, applied through a lambda of the expected shape
      const o = originOf(checker, cb, sf, currentUnit?.node ?? null);
      const sg = checker.getSignaturesOfType(typeOf(cb), ts.SignatureKind.Call)[0];
      if (!sg) fail(cb, `${cb.text} is not a function`);
      const ps = sg.getParameters();
      const names = ps.map((p, i) => `a${i}_: ${dtype(paramTypes[i] ?? checker.getTypeOfSymbolAtLocation(p, cb), cb)}`);
      for (let i = ps.length; i < arity; i++) names.push(`uu${i}_: int`);
      const argList = ps.map((_, i) => `a${i}_`).join(', ');
      if (o.kind === 'unit' && fns.get(cb.text)) {
        if (effectfulUnits.has(cb.text)) fail(cb, `${cb.text} has effects; it cannot be a callback`);
        return `((${names.join(', ')}) => ${fname(cb.text)}(${[...fuelArg(fns.get(cb.text)), argList].filter(Boolean).join(', ')}))`;
      }
      if (o.kind === 'local') return `((${names.join(', ')}) => ${ident(cb)}(${argList}))`;
      if (o.kind === 'global' && NAMED_GLOBALS.has(cb.text)) return namedGlobalLambda(cb, arity, paramTypes);
      fail(cb, `${cb.text} is not a same-file function or a local function value`);
    }
    if (containsEffect(cb.body)) fail(cb, 'an effect inside a callback; the order of its world transitions is not defined');
    const names = [];
    const lets = [];
    cb.parameters.forEach((p, i) => {
      const pt = paramTypes[i] ?? typeOf(p.name);
      if (ts.isIdentifier(p.name)) names.push(`${dn(p.name.text)}: ${dtype(pt, p)}`);
      else { const pn = `pp${i}_`; names.push(`${pn}: ${dtype(typeOf(p.name), p)}`); lets.push(...destructure(p.name, pn, typeOf(p.name))); }
    });
    for (let i = cb.parameters.length; i < arity; i++) names.push(`uu${i}_: int`);
    let body;
    if (ts.isBlock(cb.body)) {
      // a callback body is its own function: its returns are its own, not the enclosing loop's
      const saved = loopCtx.splice(0, loopCtx.length);
      callbackBody++;
      try { body = tr([...cb.body.statements], () => fail(cb, 'callback path ends without a return'), { fn: cb, node: cb, name: 'callback', params: cb.parameters, body: cb.body }); }
      finally { loopCtx.push(...saved); callbackBody--; }
    } else body = outerParens(capture(() => expr(cb.body, resultType ?? undefined)));
    return `((${names.join(', ')}) => ${lets.length ? `(${lets.join(' ')} ${body})` : body})`;
  }
  // `const {a, b: c} = e` → let-lines binding each name
  // srcType: the TypeScript type of the value being taken apart (so a default applies where the field is optional)
  function destructure(pattern, sourceCode, srcType = null, hookRow = null) {
    const out = [];
    if (ts.isIdentifier(pattern)) return [`var ${dn(pattern.text)} := ${sourceCode};`];
    { const gd = ts.isObjectBindingPattern(pattern) && ts.isVariableDeclaration(pattern.parent) && pattern.parent.initializer ? matchGroupsDestructure(pattern.parent.initializer, checker) : null; // `const { k } = m.groups`: each name the group read (common.mjs)
      if (gd) {
        if (gd.refuse !== null) fail(pattern, `\`${gd.refuse}\` of the destructured groups may be undefined (its group does not take part in every match)`);
        const g = gd.groups, re = expr(g.regex), str = outerParens(expr(g.arg));
        for (const x of gd.elements) {
          if (x.always) { out.push(`var ${dn(x.el.name.text)} := ${external('regex_group', ['Ext_RegExp', 'string', 'string'], 'string')}(${re}, ${str}, ${strEsc(x.key)});`); continue; }
          const c = `gc${tempCount++}_`, target = typeOf(x.el.name); usesOption = true;
          out.push(`var ${dn(x.el.name.text)} := (var ${c} := ${external('regex_capture_may', ['Ext_RegExp', 'string', 'int'], 'Option<string>')}(${re}, ${str}, ${x.index}); if ${c}.Some? then ${convert(`${c}.value`, checker.getStringType(), target, x.el)} else ${outerParens(expr(x.el.initializer, target))});`); // the default when the group did not take part
        }
        return out;
      } }
    if (ts.isObjectBindingPattern(pattern) && hookRow && !hookRow.result['*']) { // the table's record: each field as the datatype carries it
      for (const el of pattern.elements) { if (el.dotDotDotToken || !ts.isIdentifier(el.name)) fail(el, 'a hook result is taken apart field by field'); const prop = el.propertyName ? el.propertyName.getText(sf) : el.name.text; if (!Object.hasOwn(hookRow.result, prop)) fail(el, `${prop} is not a field the hook table declares for ${hookRow.hook}`); out.push(`var ${dn(el.name.text)} := ${sourceCode}.${prop};`); }
      return out;
    }
    if (ts.isObjectBindingPattern(pattern)) {
      for (const el of pattern.elements) {
        if (el.dotDotDotToken) {
          const rt = typeOf(el.name), rd = dtype(rt, el);
          const props = checker.getPropertiesOfType(rt).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
          const scalarField = (p) => { const ft = checker.getTypeOfSymbolAtLocation(p, el); return (ft.flags & TF.Union ? ft.types : [ft]).every((x) => !!(x.flags & (TF.StringLike | TF.NumberLike | TF.BooleanLike | TF.BigIntLike | TF.Null | TF.Undefined))); };
          const exact = props.length && !rd.startsWith('Ext_') && rd !== 'Any' && (srcType ? checker.getPropertiesOfType(baseOf(srcType)) : props).every(scalarField) && !pattern.elements.some((x) => x.initializer); // the lint's scalar record rest
          if (!exact) { // the record rest of a parameter: an uninterpreted function of the source named by the excluded keys, so equal sources give equal remainders and excess properties are never read
            if (!srcType || !ts.isIdentifier(el.name)) fail(el, 'record rest needs a typed source record');
            const sd = dtype(baseOf(srcType), el);
            const keys = pattern.elements.filter((x) => !x.dotDotDotToken).map((x) => { const k = x.propertyName ?? x.name; if (!ts.isIdentifier(k) && !ts.isStringLiteral(k)) fail(x, 'a computed key in a record rest pattern is not translated'); return k.text; }).sort();
            out.push(`var ${dn(el.name.text)} := ${external(`rest_${keys.map(mangle).join('_')}_${hash(JSON.stringify(keys))}_to_${mangle(rd)}`, [sd], rd)}(${sourceCode});`);
            continue;
          }
          const carried = srcType ? openSlots(rd).filter((x) => openSlots((() => { try { return dtype(baseOf(srcType), el); } catch { return null; } })()).includes(x)) : []; // the remainder holds the source's undeclared keys as they came
          out.push(`var ${dn(el.name.text)} := ${rd}(${[...props.map((p) => `${sourceCode}.${dn(p.name)}`), ...carried.map((x) => `${x} := ${sourceCode}.${x}`)].join(', ')});`);
          continue;
        }
        const prop = el.propertyName ? (ts.isStringLiteral(el.propertyName) ? el.propertyName.text : el.propertyName.getText(sf)) : el.name.text;
        const pt = srcType ? checker.getTypeOfPropertyOfType(baseOf(srcType), prop) : null;
        let code = `${sourceCode}.${dn(prop)}`;
        if (srcType && pt && isAny(pt) && (checker.getPropertyOfType(baseOf(srcType), prop)?.flags ?? 0) & ts.SymbolFlags.Optional) { const sd = (() => { try { return dtype(baseOf(srcType), el); } catch { return null; } })(); if (sd && sd !== 'Any' && !sd.startsWith('Ext_') && !sd.startsWith('map<')) code = lowerOptionAny(code); } // an optional any field of a datatype is an Option<Any> slot
        if (srcType) { const sd = (() => { try { return dtype(baseOf(srcType), el); } catch { return null; } })(); if (sd === 'Any' || (sd && sd.startsWith('Ext_'))) { const fd = pt ? (() => { try { return dtype(pt, el); } catch { return anyType(); } })() : anyType(); code = sd === 'Any' ? `${external(`Any_${prop}`, [anyType()], fd)}(${sourceCode})` : `${external(`${sd}_${prop}`, [sd], fd)}(${sourceCode})`; } } // a field of an opaque value: an accessor
        if (el.initializer && srcType && isAny(baseOf(srcType)) && !pt) { // `{ a = d }` of an untyped source: the field or the default, one uninterpreted function of both, so a changed default is never proved equal
          const dT = typeOf(el.initializer), dD = dtype(dT, el.initializer), target = typeOf(el.name), fd = isAny(target) ? anyType() : dtype(target, el);
          code = `${external(`Any_${prop}_or`, [anyType(), dD], fd)}(${sourceCode}, ${outerParens(expr(el.initializer, dT))})`;
        }
        else if (el.initializer && pt && isAny(pt)) { // `{ a = d }` of an any field: the value may be undefined, which takes the default
          const v = `nd${tempCount++}_`, U = external('is_undefined_Any', ['Any'], 'bool');
          code = `(var ${v} := ${code}; if ${U}(${v}) then ${outerParens(expr(el.initializer, typeOf(el.name)))} else ${v})`;
        }
        else if (el.initializer) {
          // `{ a = d }`: the field's value when present, the default when the field is absent or undefined
          const pd = pt ? dtype(pt, el) : null;
          if (pd && optionalD(pd)) {
            usesOption = true;
            const target = typeOf(el.name), dflt = outerParens(expr(el.initializer, target));
            const v = `nd${tempCount++}_`;
            if (bothAbsent(pt)) code = `(var ${v} := ${code}; if ${v}.Undef? then ${dflt} else ${convert(v, pt, target, el)})`;
            else if (hasAbsence(pt, TF.Undefined)) code = `(if ${code}.Some? then ${convert(`${code}.value`, baseOf(pt), target, el)} else ${dflt})`;
          }
          // a required field never takes the default
        }
        if (ts.isIdentifier(el.name)) out.push(`var ${dn(el.name.text)} := ${code};`);
        else out.push(...destructure(el.name, code, pt));
      }
      return out;
    }
    if (ts.isArrayBindingPattern(pattern)) {
      const tuple = srcType && checker.isTupleType(baseOf(srcType)) && !dtype(baseOf(srcType), pattern).startsWith('seq<');
      pattern.elements.forEach((el, i) => {
        if (ts.isOmittedExpression(el)) return;
        const opaque = srcType && isAny(srcType);
        const elT = ts.isIdentifier(el.name) ? typeOf(el.name) : null;
        if (el.dotDotDotToken) { if (tuple || opaque) fail(el, 'a rest element of a tuple or an opaque value is not translated'); if (ts.isIdentifier(el.name)) out.push(`var ${dn(el.name.text)} := if ${i} <= |${sourceCode}| then ${sourceCode}[${i}..] else [];`); else out.push(...destructure(el.name, `${sourceCode}[${i}..]`)); return; }
        let code = opaque ? `${external(`Any_at_${i}`, ['Any'], elT && !isAny(elT) ? dtype(elT, el) : anyType())}(${sourceCode})` : tuple ? `${sourceCode}.${i}` : `${sourceCode}[${i}]`; // an opaque source: element i is an uninterpreted accessor
        if (el.initializer && !tuple && !opaque) { const dT = elT ?? typeOf(el.initializer); code = `(if ${i} < |${sourceCode}| then ${sourceCode}[${i}] else ${outerParens(expr(el.initializer, dT))})`; } // `[a = d]`: the default past the end
        if (ts.isIdentifier(el.name)) out.push(`var ${dn(el.name.text)} := ${code};`);
        else out.push(...destructure(el.name, code));
      });
      return out;
    }
    return fail(pattern, 'pattern is not translated');
  }
  const elemType = (arrNode) => { const t = baseOf(typeOf(arrNode)); return checker.getTypeArguments(t)[0] ?? checker.getIndexTypeOfType(t, ts.IndexKind.Number); };
  // `m.groups.k` (or `m?.groups?.k`): the text group k captured, `regex_group(re, s, "k")`, one uninterpreted function of
  // the pattern, the string and the name; the lint admits k only for a group named once that takes part in every match,
  // so the text is a string whenever m is a match. `m.groups` in a presence test: an object exactly when the pattern
  // names a group, `regex_groups(re, s)` (its keys and values are not read through it). Behind `?.` on a match that may
  // be null, absent when m is; the payload is read only where m is a match.
  function matchGroupsRead(n, gr) {
    const re = expr(gr.regex), str = outerParens(expr(gr.arg));
    const recvT = typeOf(gr.recv), mayBeNull = isOptional(recvT) || isNullish(recvT);
    const D = dtype(typeOf(n), n), optD = optionalD(D);
    let value;
    const read = gr.key !== undefined || gr.index !== undefined;
    if (read && gr.always === false) value = `${external('regex_capture_may', ['Ext_RegExp', 'string', 'int'], 'Option<string>')}(${re}, ${str}, ${gr.index})`; // present or absent: the group may not take part
    else if (gr.key !== undefined) value = `${external('regex_group', ['Ext_RegExp', 'string', 'string'], 'string')}(${re}, ${str}, ${strEsc(gr.key)})`;
    else if (gr.index !== undefined) value = `${external('regex_capture', ['Ext_RegExp', 'string', 'int'], 'string')}(${re}, ${str}, ${gr.index})`;
    else {
      const G = dtype(baseOf(typeOf(n)), n);
      if (!gr.named) { if (!optD) fail(n, '`.groups` of a pattern that names no group is undefined'); usesOption = true; return 'None'; }
      value = `${external('regex_groups', ['Ext_RegExp', 'string'], G)}(${re}, ${str})`;
    }
    if (!optD) { if (mayBeNull) fail(n, 'a capture of a match that may be null, read without `?.`'); if (read && gr.always === false) fail(n, 'a capture that may not take part read as a string'); return value; }
    if (D !== `Option<${read ? 'string' : dtype(baseOf(typeOf(n)), n)}>`) fail(n, `a capture read as ${D}`);
    usesOption = true;
    const some = read && gr.always === false ? value : `Some(${value})`;
    if (!mayBeNull) return some;
    const r = `mg${tempCount++}_`;
    return `(var ${r} := ${expr(gr.recv)}; if ${r}.Some? then ${some} else None)`;
  }
  function propAccess(n, keepOption = false) {
    { const b = worldBase(n); if (worldAfter?.get(b) === 'read' && !n.__worldNow) { // a field read after a call that may change the object: of the object as the world holds it now
      worldUsed.add(b); const now = nowOf(b);
      n.__worldNow = true; let parts; try { parts = captureParts(() => propAccess(n, keepOption)); } finally { n.__worldNow = false; }
      const lines = parts.lines.map((l) => renameIn(l, now.name, now.t)), text = renameIn(parts.text, now.name, now.t);
      if (![...lines, text].some((x) => x.includes(now.t))) fail(n, `read-after-call: \`${n.getText(sf).slice(0, 60)}\` is read after a call that may change its object, and this reading holds the object under another name here, so it cannot read it as the world holds it`); // the object's name never reached the read (a value bound before the call): refused, never the value before the call
      pending.push(now.line, ...lines);
      return text;
    } }
    { const gr = matchGroupRead(n, checker) ?? matchGroups(n, checker); if (gr) return matchGroupsRead(n, gr); } // the named captures of a match of a non-global regular expression literal (common.mjs)
    { const mm = execMatchMember(n, checker); if (mm) return mm.name === 'input' ? expr(mm.arg) : `${external('regex_index', ['Ext_RegExp', 'string'], NUM)}(${expr(mm.regex)}, ${outerParens(expr(mm.arg))})`; } // the place of a match of a non-global regular expression: a function of the pattern and the string
    { const rb = hookBinding(n.expression); if (rb && !rb.field && Object.hasOwn(rb.row.result, n.name.text) && !rb.row.result['*']) return `${expr(n.expression)}.${n.name.text}`; } // a field of a hook result: the table's datatype
    if (worldRead(checker, n, sf, currentUnit?.node)) return globalRead(n);
    { const st = staticOf(n); if (st) return staticRead(n, st); } // a static field of a same-file class
    if (libWorldRead(n)) return globalRead(n); // a path rooted at a lib or runtime global: a world read
    const name = n.name.text;
    if (objectData && n.expression.kind === K.ThisKeyword && objectData.has(name)) return objectData.get(name).code;
    const literal = literalGetter(n);
    if (literal) { const value = `${expr(n.expression)}.${dn(name)}`; if (exactObjectMethod(literal)) return `(${value})()`; const rd = dtype(typeOf(n), n); return hoist(`${external('get_literal', ['World', literalFunctionType(literal)], `(World, ${rd})`)}(${WORLD}, ${value})`, rd); }
    const getter = accessorOf(n, 'get');
    if (getter) return accessorCall(getter, n, []);
    if (ts.isIdentifier(n.expression)) {
      const o = originOf(checker, n.expression, sf, currentUnit?.node ?? null);
      if (o.kind === 'global' && n.expression.text === 'Number' && name === 'MAX_SAFE_INTEGER') return numLit('9007199254740991', n);
      if (!moduleState(checker, n.expression, sf) && (o.kind === 'import' || o.kind === 'other' || o.kind === 'module' || o.kind === 'global')) {
        // a member of an external object: ext_<obj>_<member>()
        const t = typeOf(n);
        if (isCallable(t)) fail(n, `${n.expression.text}.${name} is a function; call it`);
        return `${external(`${outsideName(n.expression)}_${name}`, [], dtype(t, n))}()`;
      }
    }
    if (isWorldField(n)) {
      if (!unitEffectful()) fail(n, 'internal: a world field read in a pure method');
      const ft = typeOf(n); const d = isAny(ft) ? anyType() : dtype(ft, n);
      return hoist(`${worldFieldAccessor(n, 'get', [{ d }])}(${WORLD}, ${SELF})`, d);
    }
    if (isInstanceWorldField(n)) {
      if (!unitEffectful()) fail(n, 'internal: a world field read in a pure unit');
      const ft = typeOf(n); const d = isAny(ft) ? anyType() : dtype(ft, n);
      return hoist(`${fieldAccessor(classTypeD(sameFileClassOf(typeOf(n.expression))), name, 'get', d)}(${WORLD}, ${outerParens(expr(n.expression))})`, d);
    }
    const recvT = n.expression.kind === K.ThisKeyword && classOf(currentUnit) ? checker.getTypeAtLocation(currentUnit.cls.name) : typeOf(n.expression);
    const declaredOpaque = (() => { let e = n.expression; while (ts.isParenthesizedExpression(e)) e = e.expression; if (!ts.isIdentifier(e)) return false; const o = originOf(checker, e, sf, currentUnit?.node ?? null); if (!o.sym || o.kind !== 'local') return false; const dt = symType(o.sym, e); try { return dtype(isOptional(dt) ? baseOf(dt) : dt, n) === 'Any'; } catch { return false; } })();
    const recvD = (() => { try { return dtype(isOptional(recvT) ? baseOf(recvT) : recvT, n); } catch { return null; } })();
    if (isAny(recvT) || (isOptional(recvT) && isAny(baseOf(recvT))) || declaredOpaque || recvD === 'Any') {
      const rd = isAny(typeOf(n)) ? anyType() : dtype(typeOf(n), n);
      let rv;
      if (declaredOpaque) {
        rv = rawOperand(n.expression);
        let e = n.expression; while (ts.isParenthesizedExpression(e)) e = e.expression;
        const o = originOf(checker, e, sf, currentUnit?.node ?? null);
        if (o.sym && isOptional(symType(o.sym, e)) && !isOptional(typeOf(e)) && !isNullish(typeOf(e))) rv += '.value';
      } else rv = expr(n.expression, anyTarget());
      if (n.questionDotToken && (rd === 'Any' || optionalD(rd))) { // `x?.f` on an opaque x: a null or undefined x reads undefined
        const r = `nq${tempCount++}_`, N = external('is_null_Any', ['Any'], 'bool'), U = external('is_undefined_Any', ['Any'], 'bool');
        const absent = rd === 'Any' ? `${external('Any_undefined', [], anyType())}()` : missingD(rd);
        return `(var ${r} := ${rv}; if (${N}(${r}) || ${U}(${r})) then ${absent} else ${narrowAny(`${external(`Any_${name}`, [anyType()], anyType())}(${r})`, typeOf(n), n)})`;
      }
      const read = `${external(`Any_${name}`, [anyType()], anyType())}(${rv})`;
      return n.__storedAny ? read : narrowAny(read, typeOf(n), n); // a field of an opaque value is one accessor to Any, a narrowed read a cast of it; the stored value for an absence test of it
    }
    { // stage 5 rank 17: a member of a type parameter, read through its declared constraint as one uninterpreted field read generic in the parameter
      const tp = isOptional(recvT) ? baseOf(recvT) : recvT;
      if (tp.flags & TF.TypeParameter) {
        const c = checker.getBaseConstraintOfType(tp); const cs = c ? nonNull(c) : [];
        const prop = cs.length === 1 ? checker.getPropertyOfType(cs[0], name) : null;
        if (!prop) fail(n, `property .${name} on ${checker.typeToString(tp)}: the constraint declares no such member`);
        const rd = dtype(checker.getTypeOfSymbolAtLocation(prop, n), n);
        if (n.questionDotToken || isOptional(recvT)) fail(n, `?. on a type parameter is not translated`);
        return `${external(`field_${name}`, [dtype(tp, n)], rd)}(${outerParens(expr(n.expression))})`;
      }
    }
    if (n.questionDotToken && !isOptional(recvT) && !isAny(recvT)) return fieldOf(expr(n.expression), recvT, name, n); // ?. on a value that cannot be absent
    if (n.questionDotToken) {
      // a?.b : Option propagation
      const r = `np${tempCount++}_`, receiver = expr(n.expression);
      const inner = baseOf(recvT), fieldT = typeOf(n), D = dtype(fieldT, n);
      usesOption = true;
      const p = checker.getPropertyOfType(inner, name);
      const pt = p ? checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? n) : fieldT;
      const fieldCode = fieldOf(`${r}.value`, inner, name, n);
      return `(var ${r} := ${receiver}; if ${r}.Some? then ${convert(fieldCode, pt, fieldT, n)} else ${absentInD(D)})`; // both branches of type D, an any field's absence is Any_undefined()
    }
    if (name === 'length' && (isArrayLike(checker, recvT) || recvT.flags & TF.StringLike)) return lenOf(expr(n.expression));
    if (name === 'size' && (isSetT(recvT) || isMapT(recvT)) && dtype(recvT, n)) return lenOf(member(expr(n.expression), isMapT(recvT) ? 'keys' : 'items')); // the size is the number of keys or items
    if ((name === 'length' || name === 'size') && isOptional(recvT) && (isArrayLike(checker, baseOf(recvT)) || baseOf(recvT).flags & TF.StringLike || isSetT(baseOf(recvT)) || isMapT(baseOf(recvT)))) { usesOption = true; const v = `ol_${hash(n.getText(sf)).slice(0, 4)}`; const sel = isMapT(baseOf(recvT)) ? '.keys' : isSetT(baseOf(recvT)) ? '.items' : ''; return `(var ${v} := ${rawOperand(n.expression)}; if ${v}.Some? then Some(|${v}.value${sel}|) else None)`; } // `a?.b.length`: the length when the chain holds
    if (keepOption) n.__keepOption = true;
    const base = fieldOf(expr(n.expression), recvT, name, n);
    n.__keepOption = false;
    return base;
  }
  function fieldOf(recvCode, recvT, name, n) {
    const members = sums.get(dtype(recvT, n));
    if (members) return sumCases(recvCode, members, (m, v) => { const ft = checker.getTypeOfPropertyOfType(m.t, name); return convert(fieldOf(`${v}.${m.field}`, m.t, name, n), ft, typeOf(n), n); });
    const prop = checker.getPropertyOfType(recvT, name);
    if (prop && !(prop.flags & ts.SymbolFlags.Optional) && !assertionDerived(n.expression)) {
      const literal = literalValue(checker.getTypeOfSymbolAtLocation(prop, prop.valueDeclaration ?? n));
      if (literal !== null) return literal;
    }
    // a local narrowed by a type guard is still the value of its declared type in Dafny
    { let e = n.expression; while (e && ts.isParenthesizedExpression(e)) e = e.expression;
      if (e && ts.isIdentifier(e)) { const o = originOf(checker, e, sf, currentUnit?.node ?? null); if (o.kind === 'local' && o.sym) { const dt = symType(o.sym, e); const bd = isOptional(dt) ? baseOf(dt) : dt; if (isRecordish(bd) && dtype(bd, n) !== dtype(recvT, n)) recvT = bd; } } }
    if (isRecordish(recvT)) {
      if (!checker.getPropertyOfType(recvT, name) && openRecordType(checker, recvT)) return openIndexRead(n, recvT, recvCode, strEsc(name), name); // common.mjs openRecordType: an undeclared key reads the open record's dictionary of undeclared keys
      const props = checker.getPropertiesOfType(recvT);
      const hasMethods = props.some((p) => isCallable(checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? n)));
      const T = dtype(recvT, n);
      const ft = typeOf(n);
      if ((hasMethods && !literalRecord(recvT)) || T.startsWith('Ext_') || !props.length || !checker.getPropertyOfType(recvT, name)) {
        // an opaque type, or a field reached through an index signature: an uninterpreted accessor of the DECLARED field
        // type (one declaration per accessor); a read narrowed by a guard takes `.value`
        if (isDictD(T) && !isAny(ft) && !isOptional(ft) && !isNullish(ft)) { const M = member(recvCode, 'm'), V = dtype(ft, n); return `(if ${strEsc(name)} in ${M} then ${M}[${strEsc(name)}] else ${unownedRead(strEsc(name), V, n)})`; } // a dictionary read typed without absence: a missing key reads as an index read does (unownedRead)
        if (T.startsWith('map<') || isDictD(T)) { const M = isDictD(T) ? member(recvCode, 'm') : recvCode; const found = `(if ${strEsc(name)} in ${M} then Some(${M}[${strEsc(name)}]) else None)`; return isAny(ft) && T.endsWith(', Any>') ? lowerOptionAny(found) : found; } // a missing key of an any-valued dictionary reads undefined, in Any
        const pr = checker.getPropertyOfType(recvT, name);
        const declared = pr ? checker.getTypeOfSymbolAtLocation(pr, pr.valueDeclaration ?? n) : ft;
        const dOpt = pr ? (isOptional(declared) || !!(pr.flags & ts.SymbolFlags.Optional)) : false;
        let rd = isAny(declared) ? anyType() : dtype(declared, n);
        if (dOpt && !optionalD(rd)) { usesOption = true; rd = `Option<${rd}>`; }
        const code = `${external(`${T}_${name}`, [T], rd)}(${recvCode})`;
        if (dOpt && !isOptional(ft) && !isNullish(ft) && !isAny(ft) && !n.__keepOption) return `${code}.value`;
        return n.__keepOption ? code : narrowed(code, declared, ft, n);
      }
    }
    const p = isRecordish(recvT) ? checker.getPropertyOfType(recvT, name) : null;
    if (p) {
      const declared = checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? n);
      const here = typeOf(n);
      if ((p.flags & ts.SymbolFlags.Optional) && isAny(declared)) return lowerOptionAny(`${recvCode}.${dn(name)}`); // an optional any field is an Option<Any> slot, its value Any, kept or not
      if (!n.__keepOption) {
        const value = narrowed(`${recvCode}.${dn(name)}`, declared, here, n);
        if (isNullish(here) || isOptional(here)) return value;
        const declaredD = dtype(isOptional(declared) ? baseOf(declared) : declared, n), hereD = dtype(here, n);
        if (declaredD !== hereD) {
          const members = sums.get(declaredD);
          if (members) { const matches = members.filter((m) => checker.isTypeAssignableTo(m.t, here)); return matches.length === 1 ? `${value}.${matches[0].field}` : convertD(value, declaredD, hereD); }
          if (declaredD === 'Any') return convertD(value, declaredD, hereD);
        }
        return value;
      }
    }
    return `${recvCode}.${dn(name)}`;
  }
  // `m[k]` on a string-indexed object: {map, key} or null
  // what a dictionary key yields when the dictionary does not own it: an Object.prototype name reads through the
  // prototype (`__proto__` the prototype object, every other name a function), any other key reads undefined; a unit a
  // made prototype reaches keeps the own-key reading (no prototype clause)
  function missingKey(dict, n, proto, undef) {
    if (inPrototypeReach(checker, sf, n)) return undef;
    return `(if ${dict.key} == "__proto__" then ${proto('object')} else if ${dict.key} in ${helper('ObjectProtoNames', [])} then ${proto('function')} else ${undef})`;
  }
  // the member an Object.prototype name reads on a dictionary that does not own it: a value per name, one uninterpreted
  // function of the key of the value type V, so two names are two values and one name is one value on both sides
  function protoValue(key, V) { return `${external(`proto_member_${V}`, ['string'], V)}(${key})`; }
  // what a dictionary read typed V without absence yields for a key the dictionary does not own: a prototype name its
  // member (protoValue), any other key `undef` (the read's undefined: the one absent value of V, `??` its default); one
  // text at every such read (the index read, the field read, `??`, the entries loop), so the readings agree on every key
  function unownedRead(key, V, n, undef = `${external(`absent_${V}`, [], V)}()`) { return missingKey({ key }, n, () => protoValue(key, V), undef); }
  // the dictionary read a value comes from: the read itself, or a const local it initialised whose names (the
  // dictionary and the key) are consts or parameters the unit never assigns, so the read means the same at every use
  function dictSource(e) {
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (dictShape(e)) return e;
    if (!ts.isIdentifier(e)) return null;
    const o = originOf(checker, e, sf, currentUnit?.node ?? null);
    const decl = o.kind === 'local' ? o.decl : null;
    if (!decl || !ts.isVariableDeclaration(decl) || !ts.isIdentifier(decl.name) || !decl.initializer || !(ts.getCombinedNodeFlags(decl) & ts.NodeFlags.Const)) return null;
    const frame = (x) => { for (let p = x.parent; p; p = p.parent) if (ts.isIterationStatement(p, false) || ts.isFunctionLike(p)) return p; return null; };
    if (frame(e) !== frame(decl)) return null; // the read is restated at the use: the use sits in the declaration's own loop step or body, where its names are in scope
    let init = decl.initializer; while (ts.isParenthesizedExpression(init)) init = init.expression;
    if (!dictShape(init)) return null;
    let steady = true;
    // a write rooted at the name anywhere in the unit (`x = `, `x[k] = `, `x.f++`, `delete x[k]`, a method call on x)
    const rootSym = (x) => { while (ts.isParenthesizedExpression(x) || ts.isElementAccessExpression(x) || ts.isPropertyAccessExpression(x) || ts.isNonNullExpression(x)) x = x.expression; return ts.isIdentifier(x) ? checker.getSymbolAtLocation(x) : null; };
    const written = (sym) => { let hit = false; const w = (x) => { if (hit) return; if ((ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment && rootSym(x.left) === sym) || ((ts.isPrefixUnaryExpression(x) || ts.isPostfixUnaryExpression(x)) && [K.PlusPlusToken, K.MinusMinusToken].includes(x.operator) && rootSym(x.operand) === sym) || (ts.isDeleteExpression(x) && rootSym(x.expression) === sym) || (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && rootSym(x.expression.expression) === sym)) hit = true; ts.forEachChild(x, w); }; w(currentUnit.node); return hit; };
    const w = (x) => { if (!steady) return; if (ts.isIdentifier(x)) { const xo = originOf(checker, x, sf, currentUnit?.node ?? null); const xd = xo.decl; const ok = xo.kind === 'local' && xd && ((ts.isVariableDeclaration(xd) && (ts.getCombinedNodeFlags(xd) & ts.NodeFlags.Const)) || ts.isParameter(xd)) && !written(xo.sym); if (!ok) steady = false; return; } ts.forEachChild(x, w); };
    w(init);
    return steady ? init : null;
  }
  // a local typed without absence that holds a dictionary read (its type claims a value a missing key does not give)
  // where no single read stands behind it (a `let`, a name assigned again, a key that may change): an absence test of it
  // has no faithful reading, so the translator refuses it by name
  function untracedDict(operand) {
    let e = operand; while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (!ts.isIdentifier(e) || dictSource(e)) return false;
    const t = typeOf(e); if (isOptional(t) || isNullish(t) || isAny(t)) return false;
    const o = originOf(checker, e, sf, currentUnit?.node ?? null); if (o.kind !== 'local' || !o.sym) return false;
    const fromDict = (x) => { if (!x) return false; while (ts.isParenthesizedExpression(x)) x = x.expression; const vt = dictShape(x); return !!vt && !isOptional(vt) && !isNullish(vt) && !isAny(vt); };
    let hit = (o.sym.declarations ?? []).some((d) => ts.isVariableDeclaration(d) && fromDict(d.initializer));
    const w = (x) => { if (hit) return; if (ts.isBinaryExpression(x) && x.operatorToken.kind === K.EqualsToken && ts.isIdentifier(x.left) && checker.getSymbolAtLocation(x.left) === o.sym && fromDict(x.right)) hit = true; ts.forEachChild(x, w); };
    if (currentUnit?.node) w(currentUnit.node);
    return hit;
  }
  // the absence tests a value takes: `typeof v`, `v ?? r`, `v === undefined` and the other null/undefined comparisons
  function absenceOperand(n) {
    if (ts.isTypeOfExpression(n)) return n.expression;
    if (ts.isPrefixUnaryExpression(n) && n.operator === K.ExclamationToken) return n.operand; // a truth test
    if ((ts.isIfStatement(n) || ts.isWhileStatement(n) || ts.isDoStatement(n)) && n.expression) return n.expression;
    if (ts.isConditionalExpression(n)) return n.condition;
    if (ts.isForStatement(n) && n.condition) return n.condition;
    if (ts.isBinaryExpression(n) && [K.QuestionQuestionToken, K.AmpersandAmpersandToken, K.BarBarToken].includes(n.operatorToken.kind)) return n.left;
    if (ts.isBinaryExpression(n) && [K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.EqualsEqualsToken, K.ExclamationEqualsToken].includes(n.operatorToken.kind)) {
      const nul = (x) => { while (ts.isParenthesizedExpression(x)) x = x.expression; return x.kind === K.NullKeyword || (ts.isIdentifier(x) && x.text === 'undefined'); };
      return nul(n.left) ? n.right : nul(n.right) ? n.left : null;
    }
    return null;
  }
  function untracedDictValue(operand, n, what) { // the translation backstop: the unit scan reads such a unit as one opaque function
    if (untracedDict(operand)) fail(n, `absent-number: ${what} of a local that holds a dictionary read typed without undefined and may change; bind the read with const or test the read itself`);
  }
  // `typeof` of a dictionary read whose value type excludes absence: the value's tag for an owned key, the prototype's
  // tag or undefined for any other key (the type says the value is there; the read says whether it is)
  function dictTypeof(operand, n) {
    const src = dictSource(operand);
    if (!src) return null;
    const dict = dictRead(src), vt = dict.valueType;
    if (isOptional(vt) || isNullish(vt) || isAny(vt)) return null;
    const tag = runtimeTag(vt);
    if (!tag || (vt.flags & TF.Union && !vt.types.every((x) => runtimeTag(x) === tag))) return null;
    return `(if ${dict.key} in ${dict.map} then ${strEsc(tag)} else ${missingKey(dict, n, (t) => strEsc(t), strEsc('undefined'))})`;
  }
  // the value type of a dictionary read, read off the syntax and the types alone (no code made)
  function dictShape(e) {
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (!ts.isElementAccessExpression(e)) return null;
    const rt = baseOf(typeOf(e.expression)), ix = stringIndex(rt);
    return ix && !checker.getPropertiesOfType(rt).length ? ix.type : null;
  }
  function dictRead(e) {
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (!ts.isElementAccessExpression(e)) return null;
    const rt = baseOf(typeOf(e.expression));
    const ix = stringIndex(rt);
    if (!ix || checker.getPropertiesOfType(rt).length) return null;
    const o = dictOperand(e.expression); // the ordered carrier keeps its entries in `m`
    return { map: o ? member(o.code, 'm') : expr(e.expression), key: expr(e.argumentExpression), valueType: ix.type };
  }
  // an open key on a plain record is an uninterpreted lookup of the record value and the key, the same function on both
  // sides; it claims nothing about inherited members or undeclared names, so a changed record or key is never proved equal
  function openKeyRead(n, base, at) {
    const D = dtype(base, n);
    const anyKey = isAny(at), K = anyKey ? anyType() : dtype(at, n);
    const rd = isAny(typeOf(n)) ? anyType() : dtype(typeOf(n), n);
    if (rd !== 'Any' && !optionalD(rd)) fail(n, 'an absent key reads undefined, which this value type leaves out');
    const receiver = expr(n.expression);
    const key = anyKey ? expr(n.argumentExpression, anyTarget()) : expr(n.argumentExpression);
    return `${external(`open_key_read_to_${rd}`, [D, K], rd)}(${receiver}, ${key})`;
  }
  // a read of a dictionary entry: the map, the key and the value type the read meets (dictRead), read by the type the
  // read has; shared by a dictionary and the dictionary of undeclared keys an open record carries
  function dictValueRead(d, n) {
    const ixT = d.valueType, V = dtype(ixT, n), rd = isAny(typeOf(n)) ? V : dtype(typeOf(n), n);
    // a name of Object.prototype the dictionary does not own reads that member, a value per name: a function of the key
    // (protoValue, the text every dictionary reading gives such a name)
    const protoMember = () => protoValue(d.key, V);
    // a read typed with the absence a missing key yields (noUncheckedIndexedAccess): a missing key reads undefined, a
    // present key its value, so the read is exact; a null the value type holds stays Null beside the missing key's Undef
    if (rd === `Option<${V}>`) { usesOption = true; return `(if ${d.key} in ${d.map} then Some(${d.map}[${d.key}]) else ${missingKey(d, n, () => `Some(${protoValue(d.key, V)})`, 'None')})`; }
    // values typed `T | undefined`: a stored undefined and a missing key both read None, an owned key its value
    if (V.startsWith('Option<') && rd === V && hasAbsence(ixT, TF.Undefined) && !hasAbsence(ixT, TF.Null)) return `(if ${d.key} in ${d.map} then ${d.map}[${d.key}] else ${missingKey(d, n, protoMember, 'None')})`;
    if (V.startsWith('Option<') && rd === `Nullish<${innerOf(V)}>` && hasAbsence(ixT, TF.Null) && !hasAbsence(ixT, TF.Undefined)) { const x = `dv${tempCount++}_`; return `(if ${d.key} in ${d.map} then (var ${x} := ${d.map}[${d.key}]; if ${x}.Some? then Nullish.Some(${x}.value) else Nullish.Null) else Nullish.Undef)`; }
    return `(if ${d.key} in ${d.map} then ${d.map}[${d.key}] else ${unownedRead(d.key, V, n)})`;
  }
  // a key an open record's type does not declare (a type with fields and a string index signature), by dot, by bracket or
  // computed: a declared name reads its field, any other key the dictionary of undeclared keys the value carries in its
  // open_index_ slot (open-datatype.md); receiver and key are evaluated once, in that order. A literal key names no
  // declared field here (fieldOf reads those); a name of Object.prototype is refused (prototype), as on a dictionary
  function openIndexRead(n, recvT, recvCode, keyCode, keyName) {
    if (openRecordReadWhy(checker, recvT, keyName)?.rule === 'prototype') fail(n, `prototype: ${keyName} names a member of Object.prototype, which an open record reads through its prototype, not its own keys`);
    const ix = checker.getIndexInfoOfType(recvT, ts.IndexKind.String);
    if (!ix || !openSlots(dtype(recvT, n)).includes(OPEN_INDEX)) fail(n, `dynamic-key: ${OPEN_RECORD_WHY(checker.typeToString(recvT))}`);
    const R = `or${tempCount++}_`, Kc = `ok${tempCount++}_`;
    let out = dictValueRead({ map: `${R}.${OPEN_INDEX}.m`, key: Kc, valueType: ix.type }, n);
    if (keyName === null) for (const p of [...checker.getPropertiesOfType(recvT)].reverse()) out = `if ${Kc} == ${strEsc(p.name)} then ${convert(`${R}.${dn(p.name)}`, checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? n), typeOf(n), n)} else ${out}`;
    return `(var ${R} := ${recvCode}; var ${Kc} := ${keyCode}; ${outerParens(out)})`;
  }
  function elemAccess(n) {
    const q = argumentsParam(n); if (q) return dn(q.name.text); // `arguments[k]`: the k-th parameter itself
    { const gr = matchGroupRead(n, checker) ?? matchCapture(n, checker); if (gr?.regex) return matchGroupsRead(n, gr); if (gr?.refuse) fail(n, gr.refuse); } // `m.groups["k"]`, `m[i]`: a capture of a match (common.mjs)
    if (worldRead(checker, n, sf, currentUnit?.node)) return globalRead(n);
    if (libWorldRead(n)) return globalRead(n);
    const recvT = typeOf(n.expression);
    if (checker.isTupleType(recvT) && !isAny(recvT) && !dtype(recvT, n).startsWith('seq<')) {
      if (!ts.isNumericLiteral(n.argumentExpression)) fail(n, 'tuple index must be a literal');
      return `${expr(n.expression)}.${n.argumentExpression.text}`;
    }
    const at = typeOf(n.argumentExpression);
    if (isAny(recvT) || isAny(at)) {
      const rd = isAny(typeOf(n)) ? anyType() : dtype(typeOf(n), n);
      return `${external('Any_index', [anyType(), anyType()], rd)}(${expr(n.expression, anyTarget())}, ${expr(n.argumentExpression, anyTarget())})`;
    }
    const base = baseOf(recvT);
    const d = dictRead(n); // a dictionary takes every key through its map, a literal key included (the key need not be declared)
    if (!d && ts.isStringLiteral(n.argumentExpression) && isRecordish(base)) return fieldOf(expr(n.expression), base, n.argumentExpression.text, n);
    if (d) return dictValueRead(d, n);
    if (isRecordish(base)) {
      // a finite key selects a declared field; receiver and key are evaluated once, in that order
      const keyParts = at.flags & TF.Union ? at.types : [at];
      if (!keyParts.every((x) => x.flags & TF.StringLiteral)) { if (openRecordType(checker, base)) return openIndexRead(n, base, expr(n.expression), expr(n.argumentExpression), null); return openKeyRead(n, base, at); }
      const keys = keyParts.map((x) => x.value);
      const R = `rr${tempCount++}_`, Kc = `rk${tempCount++}_`;
      const receiver = expr(n.expression);
      const key = expr(n.argumentExpression);
      const td = dtype(typeOf(n), n);
      const read = (k) => {
        const p = checker.getPropertyOfType(base, k);
        if (!p) fail(n, `key ${k} is not a declared data field`);
        const pt = checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? n);
        let fd = dtype(pt, n);
        if ((p.flags & ts.SymbolFlags.Optional) && !optionalD(fd)) { usesOption = true; fd = `Option<${fd}>`; }
        n.__keepOption = true;
        let code;
        try { code = fieldOf(R, base, k, n); } finally { n.__keepOption = false; }
        // a guard may narrow the selected optional value; selection still starts with its declared type
        if (optionalD(fd) && !optionalD(td) && td !== 'Any') return isNullish(typeOf(n)) ? absentValue(typeOf(n)) : convertD(`${code}.value`, innerOf(fd), td);
        return convert(code, pt, typeOf(n), n);
      };
      let out = read(keys[keys.length - 1]);
      for (let i = keys.length - 2; i >= 0; i--) out = `(if ${Kc} == ${strEsc(keys[i])} then ${read(keys[i])} else ${out})`;
      return `(var ${R} := ${receiver}; var ${Kc} := ${key}; ${out})`;
    }
    if (recvT.flags & TF.StringLike) return `[${expr(n.expression)}[${index(n.argumentExpression)}]]`; // s[i] is a one-char string
    return `${expr(n.expression)}[${index(n.argumentExpression)}]`;
  }
  function newExpr(n) {
    const form = exactPromiseForm(n);
    if (form) return promiseExpression(n, form);
    const name = n.expression.getText(sf);
    const t = typeOf(n);
    if (name === 'Set') { // 24.2.1.1: an empty Set, then `add` of each item in order
      dtype(t, n); // the carrier, or the reference-key refusal
      const A = dtype(checker.getTypeArguments(t)[0], n);
      if (!n.arguments?.length) return emptySet(A);
      return `OSetFrom(${emptySet(A)}, ${seqOf(n.arguments[0])})`;
    }
    if (name === 'RegExp') { addPrelude('Ext_RegExp', 'type Ext_RegExp'); return externalCall('RegExp_new', n, [...(n.arguments ?? [])]); }
    if (name === 'Map') {
      const [kt, vt] = checker.getTypeArguments(t);
      dtype(t, n); // the carrier, or the reference-key refusal
      const Kd = dtype(kt, n), Vd = dtype(vt, n);
      if (!n.arguments?.length) return emptyMap(Kd, Vd);
      return `OMapFrom(${emptyMap(Kd, Vd)}, ${seqOf(n.arguments[0])})`; // 24.1.1.1: an empty Map, then `set` of each entry in order
    }
    const cls = classRef(n.expression);
    if (cls) {
      // `new C(args)` of a same-file class: a fresh handle from the world; then the constructor unit on it, or, when the
      // class declares none, its field initialisers written in declaration order
      if (!unitEffectful()) fail(n, 'internal: a same-file constructor called from a pure unit');
      const Tn = classTypeD(cls);
      const h = hoist(`${external(`alloc_${mangle(Tn)}`, ['World'], `(World, ${Tn})`)}(${WORLD})`, Tn);
      const ctor = fns.get(`${cls.name.text}.constructor`);
      if (ctor) { if (failedUnits.has(ctor.name)) fail(n, `the constructor of ${cls.name.text} was not translated`); const args = unitArgs(ctor, n); hoist(`${fname(ctor.name)}(${[WORLD, ...fuelArg(ctor), h, ...args].join(', ')})`, 'Unit'); if (!faultMode && completionMode && exceptionUnits.has(ctor.name)) pending.push(FAULT_CHECK); }
      else initFields(cls, h);
      return h;
    }
    // any other constructor: an uninterpreted external of its arguments, typed by what it builds
    return externalCall(`new_${mangle(name)}`, n, [...(n.arguments ?? [])]);
  }
  // the field initialisers of a class (`total = 0`), written on a handle in declaration order
  function initFields(cls, h) {
    const Tn = classTypeD(cls);
    for (const m of cls.members) {
      if (!ts.isPropertyDeclaration(m) || !m.initializer || !ts.isIdentifier(m.name) || m.modifiers?.some((x) => x.kind === K.StaticKeyword)) continue;
      const ft = typeOf(m.name); const d = isAny(ft) ? anyType() : dtype(ft, m);
      hoist(`${fieldAccessor(Tn, m.name.text, 'set', d)}(${WORLD}, ${h}, ${outerParens(expr(m.initializer, ft))})`, 'Unit');
    }
  }
  // the start of a constructor unit: the initialisers, then the parameter properties (`constructor(private x: T)`), then the body
  function ctorPrefix(u) {
    return capture(() => {
      initFields(u.cls, SELF);
      const Tn = selfType(u);
      for (const p of u.params) {
        if (!ts.isIdentifier(p.name) || !p.modifiers?.some((x) => x.kind === K.PublicKeyword || x.kind === K.PrivateKeyword || x.kind === K.ProtectedKeyword || x.kind === K.ReadonlyKeyword)) continue;
        const ft = typeOf(p.name); const d = isAny(ft) ? anyType() : dtype(ft, p);
        hoist(`${fieldAccessor(Tn, p.name.text, 'set', d)}(${WORLD}, ${SELF}, ${dn(p.name.text)})`, 'Unit');
      }
      return '';
    });
  }
  // pop, shift and splice used as values (the library rows; design/library-rows.md): the removed element (absent on an
  // empty array) or the removed run; on a local the function owns, the receiver's new contents are bound before the
  // statement, as the statement forms bind them (the lint admits that form only where the call runs on every path and the
  // statement reads the receiver nowhere else)
  function mutatorValue(n, name, recv, R, A) {
    tupleWrite(recv, name);
    const fresh = freshArray(checker, recv, (id) => originOf(checker, id, sf, currentUnit?.node ?? null).kind === 'global');
    let id = recv; while (ts.isParenthesizedExpression(id) || ts.isNonNullExpression(id) || ts.isAsExpression(id)) id = id.expression;
    if (!fresh && !ts.isIdentifier(id)) fail(n, `.${name}() as a value needs a local array or a fresh one`);
    const toInt = (c) => (real ? `${helper('JsTrunc', ['real'])}(${c})` : c);
    const v = `lx${tempCount++}_`, lets = [`var ${v} := ${R};`];
    let value, cell;
    if (name === 'splice') { // 23.1.3.31: a start counted from the end when negative, a count clamped to the rest
      addPrelude('SeqClamp', 'function SeqClamp(i: int, lo: int, hi: int): int { if i < lo then lo else if i > hi then hi else i }');
      const [a0, a1] = n.arguments, s = `ls${tempCount++}_`, d = `ld${tempCount++}_`, r0 = `lr${tempCount++}_`;
      lets.push(a0 ? `var ${s} := (var ${r0} := ${toInt(expr(a0))}; SeqClamp(if ${r0} < 0 then |${v}| + ${r0} else ${r0}, 0, |${v}|));` : `var ${s} := 0;`);
      lets.push(`var ${d} := ${!a0 ? '0' : !a1 ? `|${v}| - ${s}` : `SeqClamp(${toInt(expr(a1))}, 0, |${v}| - ${s})`};`);
      const items = n.arguments.length > 2 ? callSequence(n.arguments.slice(2), A).code : '[]';
      value = `${v}[${s}..${s} + ${d}]`; cell = `${v}[..${s}] + ${items} + ${v}[${s} + ${d}..]`;
    } else { // 23.1.3.22, 23.1.3.27: the last or first element, absent on an empty array; an empty array stays
      value = foundValue(`${helper('At', [A])}(${v}, ${name === 'pop' ? '-1' : '0'})`, elemType(recv), typeOf(n), n);
      cell = name === 'pop' ? `(if |${v}| > 0 then ${v}[..|${v}| - 1] else ${v})` : `(if |${v}| > 0 then ${v}[1..] else ${v})`;
    }
    if (fresh) return `(${lets.join(' ')} ${value})`;
    pending.push(...lets);
    const t = valueOperands ? valueName() : `t${tempCount++}_`;
    pending.push(`var ${t}: ${dtype(typeOf(n), n)} := ${value};`);
    pending.push(`var ${dn(id.text)}: ${dtype(typeOf(id), id)} := ${cell};`);
    return t;
  }
  // fill on a fresh array (23.1.3.7): the value in [start, end), both counted from the end when negative
  function fillValue(n, R, A) {
    addPrelude('SeqClamp', 'function SeqClamp(i: int, lo: int, hi: int): int { if i < lo then lo else if i > hi then hi else i }');
    const toInt = (c) => (real ? `${helper('JsTrunc', ['real'])}(${c})` : c);
    const v = `lx${tempCount++}_`, x = `lv${tempCount++}_`, lo = `ll${tempCount++}_`, hi = `lh${tempCount++}_`;
    const bound = (a, dflt) => { if (!a) return dflt; const r = `lr${tempCount++}_`; return `(var ${r} := ${toInt(expr(a))}; SeqClamp(if ${r} < 0 then |${v}| + ${r} else ${r}, 0, |${v}|))`; };
    const recv = n.expression.expression;
    return `(var ${v} := ${R}; var ${x}: ${A} := ${expr(n.arguments[0], elemType(recv))}; var ${lo} := ${bound(n.arguments[1], '0')}; var ${hi} := ${bound(n.arguments[2], `|${v}|`)}; seq(|${v}|, (i: int) requires 0 <= i < |${v}| => if ${lo} <= i < ${hi} then ${x} else ${v}[i]))`;
  }
  function foundValue(code, element, result, n) {
    if (!isOptional(element) && !isNullish(element)) return dtype(result, n) === 'Any' ? lowerOptionAny(code) : code; // a found any element: not found is undefined, in Any
    const v = `nf${tempCount++}_`, D = dtype(result, n);
    return `(var ${v} := ${code}; if ${v}.Some? then ${convert(`${v}.value`, element, result, n)} else ${absentInD(D)})`;
  }
  const cbArity = { map: 2, filter: 2, some: 2, every: 2, find: 2, findIndex: 2, flatMap: 2, reduce: 3 };
  // the current unit takes a fuel, so its body and every loop helper of it bind `fuel` (a call there passes `fuel - 1`)
  const fuelInScope = () => !!(currentUnit && recursiveUnits.has(currentUnit.name));
  // the fuel a call passes: one less inside the cycle, an uninterpreted start value from outside it
  function fuelArg(callee) {
    if (!recursiveUnits.has(callee.name)) return [];
    if (fuelInScope()) return [`${FUEL} - 1`];
    return [`${external('fuel_start', [], 'nat')}()`];
  }
  // the arguments of a call to a same-file unit, shaped to its parameters: a defaulted parameter takes Some(v) or None
  const thisParamOf = (u) => !!(u && u.params && u.params[0] && ts.isIdentifier(u.params[0].name) && u.params[0].name.text === 'this') && u.params[0]; // the declared receiver of a free function (TypeScript's `this` parameter)
  function unitArgs(callee, n, argNodes = n.arguments, sig = checker.getResolvedSignature(n), shift = 0, held = null) { // shift: how many leading parameters of the callee the signature does not list (its `this`); held: the parameter indices a second reading takes at Any (heldVariantCall)
    const out = [];
    callee.params.forEach((p, i) => {
      if (held?.has(i)) { out.push(expr(argNodes[i], anyTarget())); return; } // a plain named parameter read at Any (common.mjs heldCall)
      if (p.dotDotDotToken) { // a rest parameter: the remaining arguments as one sequence (a single spread passes it as it is)
        const restArgs = argNodes.slice(i);
        const rt = typeOf(p.name); const et = isArrayLike(checker, rt) ? (checker.getTypeArguments(rt)[0] ?? checker.getIndexTypeOfType(rt, ts.IndexKind.Number)) : null;
        if (restArgs.length === 1 && ts.isSpreadElement(restArgs[0])) { out.push(seqOf(restArgs[0].expression)); return; }
        if (restArgs.some((x) => ts.isSpreadElement(x))) fail(n, 'a spread among other arguments is not translated');
        out.push(`[${restArgs.map((x) => outerParens(expr(x, et ?? undefined))).join(', ')}]`); return;
      }
      const a = argNodes[i];
      const pt = sig && sig.parameters[i - shift] ? checker.getTypeOfSymbolAtLocation(sig.parameters[i - shift], a ?? n) : typeOf(p.name);
      if (p.initializer && ts.isIdentifier(p.name)) {
        usesOption = true;
        const bodyT = typeOf(p.name), incoming = inputType(p);
        if (hasAbsence(bodyT, TF.Null)) { dtype(incoming, p); out.push(a ? expr(a, incoming) : 'Nullish.Undef'); return; }
        if (!a || (typeOf(a).flags & TF.Undefined)) { if (a) expr(a); out.push('None'); return; }
        if (isAny(typeOf(a))) { out.push(liftAny(expr(a, checker.getAnyType()), `Option<${dtype(bodyT, p)}>`)); return; } // an any argument may be undefined, which takes the default (ES 10.2.11)
        if (hasAbsence(typeOf(a), TF.Undefined)) {
          const v = `nd${tempCount++}_`, value = expr(a);
          out.push(`(var ${v} := ${value}; if ${v}.Some? then Some(${convert(`${v}.value`, baseOf(typeOf(a)), bodyT, a)}) else None)`);
        } else out.push(`Some(${outerParens(unitArgOrdered(callee, p, a, expr(a, bodyT), dtype(bodyT, p)))})`);
        return;
      }
      if (!a) { if (p.questionToken) { usesOption = true; out.push(missingD(dtype(pt, p))); return; } fail(n, `${callee.name} needs ${callee.params.length} arguments`); }
      if (p.questionToken && dtype(typeOf(p.name), p) === 'Any') { out.push(isAny(typeOf(a)) ? liftAny(expr(a, pt), 'Option<Any>') : `Some(${outerParens(expr(a, pt))})`); return; } // an optional any parameter is an Option<Any> slot
      const ordered = (code) => unitArgOrdered(callee, p, a, code, dtype(pt, a)); // its key order, where the callee's parameter may reach a reader of it (paramReadsOrder)
      out.push(effectfulUnits.has(callee.name) ? handedArg(a, ordered(expr(a, pt)), dtype(pt, a)) : ordered(expr(a, pt))); // a callee that threads the world may hand its argument on: a fresh one keeps its identity (handedArg)
    });
    return out;
  }
  // enumeration of a fresh plain literal has its own keys, independent of the datatype's sorted fields
  const enumerationRecord = (arg) => { const t = typeOf(arg); return isRecordish(t) && !(stringIndex(t) && !checker.getPropertiesOfType(t).length); };
  function recordEnumerationLiteral(arg) {
    let literal = arg, local = false;
    while (ts.isParenthesizedExpression(literal)) literal = literal.expression;
    if (ts.isIdentifier(literal)) {
      const sym = checker.getSymbolAtLocation(literal), d = sym?.valueDeclaration;
      if (d && currentUnit && d.pos >= currentUnit.body.pos && d.end <= currentUnit.body.end && ts.isVariableDeclaration(d) && !d.type && d.initializer && (d.parent.flags & ts.NodeFlags.Const) && ts.isObjectLiteralExpression(d.initializer)) {
        let safe = true;
        const walk = (x) => {
          if (ts.isIdentifier(x) && x !== d.name && checker.getSymbolAtLocation(x) === sym) {
            const c = x.parent;
            if (ts.isForInStatement(c) && c.expression === x) return; // a for-in reads the keys, as Object.keys does (forInKeyOrder)
            if (!(ts.isCallExpression(c) && c.arguments.length === 1 && c.arguments[0] === x && ts.isPropertyAccessExpression(c.expression) && ts.isIdentifier(c.expression.expression) && c.expression.expression.text === 'Object' && originOf(checker, c.expression.expression, sf, currentUnit?.node ?? null).kind === 'global' && ['keys', 'values', 'entries'].includes(c.expression.name.text))) safe = false;
          }
          ts.forEachChild(x, walk);
        };
        walk(currentUnit.body);
        if (safe && !containsEffect(d.initializer)) { literal = d.initializer; local = true; }
      }
    }
    const plain = ts.isObjectLiteralExpression(literal) && literal.properties.every((p) => (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && !ts.isComputedPropertyName(p.name) && p.name.text !== '__proto__');
    const opaqueLocal = local && checker.getPropertiesOfType(typeOf(arg)).some((p) => isCallable(checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? arg)));
    return plain && !opaqueLocal ? { literal, local } : null;
  }
  function recordEnumeration(n, name) {
    const arg = n.arguments[0];
    if (!arg || n.arguments.length !== 1 || !enumerationRecord(arg)) return null;
    const t = typeOf(arg), shape = recordEnumerationLiteral(arg);
    if (!shape) {
      // forgotten own keys and order live in the world; separate reads cannot identify distinct objects
      if (!unitEffectful()) fail(n, 'unknown record enumeration needs the world; use --core');
      const D = dtype(t, n), rd = dtype(typeOf(n), n);
      const value = expr(arg);
      return hoist(`${external(`Object_${name}_source_${hash(sf.text)}`, ['World', D], `(World, ${rd})`)}(${WORLD}, ${value})`, rd);
    }
    const { literal, local } = shape;
    const et = checker.getTypeArguments(typeOf(n))[0];
    const vt = name === 'entries' ? checker.getTypeArguments(et)[1] : et;
    const fields = new Map(), binds = [];
    const effectLiteral = !local && containsEffect(literal);
    const R = local ? expr(arg) : null;
    for (const p of literal.properties) {
      const key = p.name.text;
      const value = ts.isShorthandPropertyAssignment(p) ? p.name : p.initializer;
      let code;
      if (local) {
        const pt = checker.getTypeOfPropertyOfType(t, key);
        code = name === 'keys' ? null : convert(`${R}.${dn(key)}`, pt, vt, n);
      } else {
        const v = `ev${tempCount++}_`;
        const target = name === 'keys' ? typeOf(value) : vt;
        const D = dtype(target, n);
        const valueCode = D === 'Unit' ? 'Unit' : expr(value, target);
        const binding = `var ${v}: ${D} := ${valueCode};`;
        if (effectLiteral) pending.push(binding); else binds.push(binding);
        code = name === 'keys' ? null : v;
      }
      fields.set(key, code);
    }
    const isIndex = (k) => /^(0|[1-9][0-9]*)$/.test(k) && Number(k) < 4294967295;
    const keys = [...fields.keys()].sort((a, b) => isIndex(a) ? (isIndex(b) ? Number(a) - Number(b) : -1) : (isIndex(b) ? 1 : 0));
    const values = keys.map((k) => name === 'keys' ? strEsc(k) : name === 'values' ? fields.get(k) : `(${strEsc(k)}, ${fields.get(k)})`);
    const seq = `[${values.join(', ')}]`;
    return binds.length ? `(${binds.join(' ')} ${seq})` : seq;
  }
  // a serialization's static absence schema distinguishes the two meanings of Option.None
  function absenceSchema(t, seen = new Set()) { // `seen`, the types on the path, ends a recursive type's schema
    if (seen.has(t)) return '';
    seen = new Set(seen).add(t);
    const tag = `${hasAbsence(t, TF.Null) ? 'n' : ''}${hasAbsence(t, TF.Undefined) ? 'u' : ''}`;
    const parts = nonNull(t);
    const fields = parts.flatMap((part) => {
      if (isArrayLike(checker, part)) return checker.getTypeArguments(part).map((a) => absenceSchema(a, seen)).filter(Boolean).map((x) => `[]${x}`);
      if (!isRecordish(part)) return [];
      return checker.getPropertiesOfType(part).map((p) => { const child = absenceSchema(checker.getTypeOfSymbolAtLocation(p, p.valueDeclaration ?? sf), seen); return child ? `${p.name}:${child}` : ''; }).filter(Boolean);
    });
    return tag + (fields.length ? `{${fields.sort().join(',')}}` : '');
  }
  // a get or set through an instance accessor on a receiver this file did not make by `new`: [[Get]] and [[Set]] run what
  // that object holds (10.1.8.1, 10.1.9.2), so the access is a request of the world with the value written, as a method
  // call on it is (design/conformance-readings.md); named by the code a made instance would run
  const heldAccess = (u, n) => !u.isStatic && (n.expression.kind === K.ThisKeyword ? decoratorMayReplace(checker, u.cls, n.name.text) : n.expression.kind !== K.SuperKeyword && !madeDispatch(n.expression, u.cls, n.name.text)); // `this.x` of an accessor a decorator may replace is a request too (step 20)
  function accessorCall(u, n, args) {
    if (failedUnits.has(u.name)) fail(n, `callee ${u.name} was not translated`);
    if (heldAccess(u, n)) {
      if (!unitEffectful()) fail(n, 'internal: an accessor of a receiver not made here, in a pure unit');
      const T = classTypeD(u.cls), d = u.accessor === 'set' ? 'Unit' : dtype(retType(u), n);
      addPrelude('World', 'type World');
      const f = external(`${mangle(T)}_${u.accessor}_${n.name.text}_held${heldKey(n.expression.kind === K.ThisKeyword ? checker.getTypeAtLocation(u.cls.name) : typeOf(n.expression))}`, ['World', T, ...(u.accessor === 'set' ? [dtype(typeOf(u.params[0].name), n)] : [])], `(World, ${d})`);
      return hoist(`${f}(${[WORLD, outerParens(expr(n.expression)), ...args].join(', ')})`, d);
    }
    const recv = u.isStatic ? [] : [n.expression.kind === K.ThisKeyword ? SELF : expr(n.expression)];
    const eff = effectfulUnits.has(u.name);
    const code = `${fname(u.name)}(${[...(eff ? [WORLD] : []), ...fuelArg(u), ...recv, ...args].join(', ')})`;
    if (!eff) return code;
    const value = hoist(code, u.accessor === 'set' ? 'Unit' : dtype(retType(u), n));
    if (!faultMode && completionMode && exceptionUnits.has(u.name)) pending.push(FAULT_CHECK);
    return value;
  }
  function unitCall(f, callee, n, argNodes, sig, shift) { // a same-file unit applied to argument nodes (its own arguments, or a receiver put first by call/apply)
        if (failedUnits.has(callee.name)) fail(n, `callee ${callee.name} was not translated`);
        { const hv = argNodes === n.arguments && shift === 0 ? heldCall(checker, n) : null; if (hv && hv.decl === callee.fn) return heldVariantCall(callee, n, hv); } // a held value handed to it, or its result held: the callee read once more at Any
        if (!core && kindOf.get(callee) === 'method') fail(n, `${f.text} loops, so it is a Dafny method and cannot be called inside an expression`);
        const args = unitArgs(callee, n, argNodes, sig, shift);
        const muts = mutatedOf(callee);
        if (muts.length) {
          // the callee returns (world?, result, p1', ...): bind each new value back to the name that was passed
          const names = muts.map((m) => { const i = callee.params.findIndex((p) => ts.isIdentifier(p.name) && p.name.text === m); let a = argNodes[i]; while (a && ts.isParenthesizedExpression(a)) a = a.expression; if (!a) return null; if (ts.isIdentifier(a)) return dn(a.text); if (a.kind === K.ThisKeyword && thisParamOf(currentUnit)) return dn('this'); if (ts.isArrayLiteralExpression(a) || ts.isObjectLiteralExpression(a) || ts.isNewExpression(a)) return `_`; fail(a, `the argument for \`${m}\`, which ${f.text} changes, must be a name or a fresh literal`); });
          const eff = effectfulUnits.has(f.text);
          if (eff && !unitEffectful()) fail(n, 'internal: effectful callee in a pure unit');
          let rt = checker.getSignatureFromDeclaration(callee.fn).getReturnType(); if (isPromiseT(rt) && !(isHandleT(rt) && promiseHandleUnit(callee))) rt = checker.getTypeArguments(rt)[0];
          const t = valueOperands ? valueName() : `t${tempCount++}_`;
          const temps = names.map((nm, k) => (nm === '_' || nm === null ? `_` : `${t}m${k}`));
          pending.push(`var (${[...(eff ? [WORLD] : []), t, ...temps].join(', ')}) := ${fname(f.text)}(${[...(eff ? [WORLD] : []), ...fuelArg(callee), ...args].join(', ')});`);
          names.forEach((nm, k) => { if (nm && nm !== '_') { pending.push(`var ${nm} := ${t}m${k};`); rebound?.set(nm, nameDecl(callee, argNodes, muts[k])); } });
          if (eff && (faultMode || (completionMode && exceptionUnits.has(callee.name)))) pending.push(FAULT_CHECK);
          return t;
        }
        if (effectfulUnits.has(f.text)) {
          if (!unitEffectful()) fail(n, 'internal: effectful callee in a pure unit');
          let rt = checker.getSignatureFromDeclaration(callee.fn).getReturnType(); if (isPromiseT(rt) && !(isHandleT(rt) && promiseHandleUnit(callee))) rt = checker.getTypeArguments(rt)[0];
          const value = hoist(`${fname(f.text)}(${[WORLD, ...fuelArg(callee), ...args].join(', ')})`, dtype(rt, n));
          if (!faultMode && completionMode && exceptionUnits.has(callee.name)) pending.push(FAULT_CHECK);
          return value;
        }
        return `${fname(f.text)}(${[...fuelArg(callee), ...args].join(', ')})`;
  }
  const stripParens = (e) => { while (ts.isParenthesizedExpression(e)) e = e.expression; return e; };
  // `f?.(x)` is `if f is absent then absent else f(x)`: the callee (a local function value, a function field of a record
  // path, or a function field of this) is read once as an Option; the arguments and the call, with its transition, run
  // only on the present branch, which is the ordinary reading of the same call. null when the callee cannot be absent.
  // the value of an optional chain that stopped, in the chain's own type: a void call's result is Unit either way
  function absentIn(t, n) { const none = checker.getUndefinedType(); return dtype(t, n) === 'Unit' ? 'Unit' : convert(absentValue(none), none, t, n); }
  function optionalCall(n, awaited) {
    const shape = optionalCallShape(checker, n, sf, { current: optionalScope(n, currentUnit?.node), currentClass: currentUnit?.cls, thisParam: thisParamOf(currentUnit), units: fns, valueOperands, valueType: typeOf, materializeReceiver: dtype }).emittedCalleeShape;
    if (shape.why) fail(n, `optional-chain: ${shape.why}`);
    if (!shape.absent) return null;
    const f = shape.callee, calleeT = shape.calleeType;
    let cond, present;
    const sig = checker.getResolvedSignature(n);
    if (shape.kind === 'local') {
      const v = `oc${tempCount++}_`;
      pending.push(`var ${v} := ${rawOperand(f)};`);
      const fd = dtype(calleeT, f);
      cond = `${v}.Some?`;
      present = () => isEffectCall(n)
        ? externalCall('invoke', n, [...n.arguments], `${v}.value`, fd, true)
        : `${v}.value(${n.arguments.map((a, i) => expr(a, sig && sig.parameters[i] ? checker.getTypeOfSymbolAtLocation(sig.parameters[i], a) : undefined)).join(', ')})`;
    } else {
      const recv = shape.receiver, name = shape.name;
      if (shape.kind === 'receiver') {
        const v = `oc${tempCount++}_`;
        pending.push(`var ${v} := ${propAccess(f, true)};`);
        cond = `${v}.Some?`;
        // a field of the receiver is read once (a world read when a method assigns it); the call applies that value with
        // this receiver, so it never folds in a second lookup the way the method-call reading of `this.m()` does
        const T = selfType(currentUnit);
        present = () => externalCall('invoke_bound', n, [...n.arguments], `(${v}.value, ${SELF})`, `(${dtype(calleeT, f)}, ${T})`, true);
      } else {
        const recvT = shape.receiverType, base = shape.receiverBase, T = shape.receiverDafnyType;
        const absentRecv = shape.absentReceiver, absentField = shape.absentField;
        let rc;
        const parts = [];
        if (absentRecv) { const o = `oc${tempCount++}_`; pending.push(`var ${o} := ${rawOperand(recv)};`); rc = `${o}.value`; parts.push(`${o}.Some?`); }
        else { rc = `oc${tempCount++}_`; pending.push(`var ${rc} := ${expr(recv)};`); }
        const fieldCode = () => { f.__keepOption = true; try { return outerParens(fieldOf(rc, base, name, f)); } finally { f.__keepOption = false; } };
        if (absentField) parts.push(`${fieldCode()}.Some?`);
        cond = parts.join(' && ');
        // a data record's field read is a value, so the call is the ordinary method-call reading of `r.m(x)`; an opaque
        // receiver's fields are read through the outside, so the call applies the value read once, with its receiver
        const data = !T.startsWith('Ext_') && T !== 'Any' && !sums.has(T);
        const toText = name === 'toString' && !n.arguments.length && primitiveText(recvT); // ToString of the present primitive, the template literal's function (design/library-rows.md)
        present = () => toText ? textOf(rc, checker.getNonNullableType(recvT), n) : data || !absentField
          ? externalCall(`${awaited ? 'await_' : ''}${T}_${name}`, n, [...n.arguments], rc, T)
          : externalCall('invoke_bound', n, [...n.arguments], `(${fieldCode()}.value, ${rc})`, `(${dtype(calleeT, f)}, ${T})`, true);
      }
    }
    usesOption = true;
    n.__plainReturn = shape.signature.getReturnType();
    let rt = n.__plainReturn;
    if (isPromiseT(rt) && !(isHandleT(rt) && !awaited)) rt = checker.getTypeArguments(rt)[0];
    else if (awaited && checker.getAwaitedType) { const aw = checker.getAwaitedType(rt); if (aw) rt = aw; }
    const chained = typeOf(n), D = dtype(chained, n), absent = absentIn(chained, n);
    if (!unitEffectful()) return `(if ${cond} then ${convert(present(), rt, chained, n)} else ${absent})`;
    const branch = branchWithWorld(() => convert(present(), rt, chained, n), D);
    return hoist(`(if ${cond} then ${branch} else (${WORLD}, ${absent}))`, D);
  }
  // a same-file handle unit (design/promise-handle.md) whose promise is a handle: awaited, its result is the handle and
  // the await is a transition on it, as for a held handle; an untranslated callee keeps its earlier reading
  const handleUnitOf = (n) => { const d = checker.getResolvedSignature(n)?.declaration; const u = d && [...fns.values()].find((x) => x.fn === d); return u && !failedUnits.has(u.name) && promiseHandleUnit(u) && isHandleT(checker.getSignatureFromDeclaration(u.fn).getReturnType()) ? u : null; };
  function call(n, awaited = false) {
    const handleUnit = awaited ? handleUnitOf(n) : null;
    if (handleUnit) {
      const pt = checker.getSignatureFromDeclaration(handleUnit.fn).getReturnType(), rd = dtype(checker.getTypeArguments(pt)[0], n);
      const handle = outerParens(call(n, false));
      addPrelude('World', 'type World');
      return hoist(`${external('await_value', ['World', dtype(pt, n)], `(World, ${rd})`)}(${WORLD}, ${handle})`, rd);
    }
    if (n.questionDotToken) { const read = optionalCall(n, awaited); if (read !== null) return read; }
    // a faithful number operation (faithful.mjs `Math.__lean_<op>`) over a value read at Any (a held value, a callee's
    // second reading at Any): the operator it stands for over Any, as the binary reading reads `v + by` there, never the
    // number slot of its declaration, which refuses the held value and sent the whole file to the exact text
    // (design/number-model.md; tests/break.mjs number-held-op)
    if (faithfulOp(n) && !broken('number-held-op') && n.arguments.some((x) => isAny(typeOf(x)))) {
      const op = n.expression.name.text.slice('__lean_'.length);
      if (op === 'truthy') return truthy(n.arguments[0]);
      const names = { add: 'plus', sub: 'minus', mul: 'times', lt: 'lt', le: 'le', gt: 'gt', ge: 'ge', eq: 'strict_eq' }, A = anyType();
      const rd = /^(lt|le|gt|ge|eq)$/.test(op) ? 'bool' : isAny(typeOf(n)) ? A : dtype(typeOf(n), n); // the result held at Any as the binary reading holds it (common.mjs heldOf)
      return `${external(`op_${names[op] ?? `lean_${op}`}_Any`, n.arguments.map(() => A), rd)}(${n.arguments.map((x) => expr(x, anyTarget())).join(', ')})`;
    }
    // the receiver precedes the arguments, including when await calls this reader directly
    if (valueOperands) {
      const callee = n.expression;
      if (ts.isIdentifier(callee) && originOf(checker, callee, sf, currentUnit?.node ?? null).kind === 'local') expr(callee);
      if (ts.isPropertyAccessExpression(callee)) {
        const recv = callee.expression;
        if (recv.kind !== K.SuperKeyword && !(ts.isIdentifier(recv) && ((PURE_RECEIVERS.has(recv.text) && originOf(checker, recv, sf, currentUnit?.node ?? null).kind === 'global') || classRef(recv)))) expr(recv);
      }
      const floor = ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.expression) && callee.expression.text === 'Math' && ['floor', 'trunc'].includes(callee.name.text);
      if (!floor) for (const arg of n.arguments) {
        if (ts.isArrowFunction(arg) || ts.isFunctionExpression(arg)) continue;
        expr(ts.isSpreadElement(arg) ? arg.expression : arg);
      }
    }
    if (ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'Array' && n.expression.name.text === 'from' && n.arguments.length === 1 && generators.pureCall(n.arguments[0]) && originOf(checker, n.expression.expression, sf, currentUnit?.node ?? null).kind === 'global') return seqOf(n.arguments[0]);
    if (ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.expression) && n.expression.expression.text === 'Array' && n.expression.name.text === 'from' && n.arguments.length === 1 && !ts.isSpreadElement(n.arguments[0]) && originOf(checker, n.expression.expression, sf, currentUnit?.node ?? null).kind === 'global' && (collectionIterator(n.arguments[0]) || isSetT(baseOf(typeOf(n.arguments[0]))) || isMapT(baseOf(typeOf(n.arguments[0]))))) return seqOf(n.arguments[0]); // 23.1.2.1: Array.from of a Map, a Set or their iterator copies what it yields, in order
    if (currentSlots && slotOfCall.has(n) && slotOfCall.get(n).unit === currentUnit?.name) { // useState in a slot unit: (slots.s_i, setter_i), and the initial value bound for the returned slots
      const { index } = slotOfCall.get(n); const D = currentSlots.types[index];
      const a0 = n.arguments[0];
      const initCode = !a0 ? `${external(`uninit_${mangle(D)}`, [], D)}()` : ts.isArrowFunction(a0) && a0.parameters.length === 0 ? outerParens(expr(ts.isBlock(a0.body) ? (a0.body.statements.length === 1 && ts.isReturnStatement(a0.body.statements[0]) ? a0.body.statements[0].expression : fail(a0, 'a lazy initializer with more than a return is not read')) : a0.body, checker.getTypeArguments(typeOf(n))[0])) : outerParens(expr(a0, checker.getTypeArguments(typeOf(n))[0]));
      pending.push(`var init${index}_: ${D} := ${initCode};`);
      const decl = n.parent; if (ts.isVariableDeclaration(decl) && ts.isArrayBindingPattern(decl.name)) { const el = decl.name.elements[1]; if (el && ts.isBindingElement(el) && ts.isIdentifier(el.name)) { const sym = checker.getSymbolAtLocation(el.name); if (sym) setterSlot.set(sym, index); } }
      const setterT = checker.getTypeArguments(typeOf(n))[1]; const setterD = setterT ? dtype(setterT, n) : `(${D}) -> Unit`; // the setter's own type (an updater union reads as Any -> Unit), so a capture boxes it as the ordinary lane does
      const setter = external(`setter_${currentUnit.name}_${index}`, [], setterD);
      pending.push(`var hook${index}_: (${D}, ${setterD}) := (slots.s${index}, ${setter}());`); // a named tuple: the destructuring reads .0 and .1
      return `hook${index}_`;
    }
    const hook = exactReactHook(checker, n);
    if (hook) return convert(expr(hook.value), typeOf(hook.value), typeOf(n), n);
    const form = exactPromiseForm(n);
    if (form) return promiseExpression(n, form);
    const outside = promiseForm(n, checker, sf);
    if (outside) return promiseOutsideCall(n, outside, awaited);
    const f = n.expression;
    if (moduleLoader(checker, n, sf, currentUnit?.node)) {
      addPrelude('World', 'type World'); addPrelude('Ext_Module', 'type Ext_Module');
      const args = n.arguments.map((a) => expr(a));
      const pts = n.arguments.map((a) => dtype(typeOf(a), a));
      const op = f.kind === K.ImportKeyword ? 'module_import' : awaited ? 'module_await_require' : 'module_require';
      const value = hoist(`${external(op, ['World', ...pts], '(World, Ext_Module)')}(${[WORLD, ...args].join(', ')})`, 'Ext_Module');
      const rt = checker.getAwaitedType(typeOf(n)) ?? typeOf(n);
      return convertD(value, 'Ext_Module', dtype(rt, n));
    }
    if (ts.isPropertyAccessExpression(f) && ts.isIdentifier(f.expression) && (f.name.text === 'call' || f.name.text === 'apply') && fns.has(f.expression.text) && originOf(checker, f.expression, sf, currentUnit?.node ?? null).kind === 'unit') { // `h.call(o, a)` and `h.apply(o, [a])` on a same-file function: the call with the receiver as its first operand, the callee's declared `this`; a callee without one ignores the receiver
      const callee = fns.get(f.expression.text);
      let argNodes;
      if (f.name.text === 'call') argNodes = [...n.arguments];
      else { const arr = n.arguments[1] ? stripParens(n.arguments[1]) : null; if (n.arguments.length > 2 || (arr && (!ts.isArrayLiteralExpression(arr) || arr.elements.some(ts.isSpreadElement)))) fail(n, '`apply` takes its arguments as one array literal'); argNodes = [n.arguments[0], ...(arr ? arr.elements : [])]; }
      if (!argNodes.length) fail(n, '`call` and `apply` take the receiver first');
      const hasThis = thisParamOf(callee);
      if (!hasThis) { expr(argNodes[0]); argNodes = argNodes.slice(1); }
      return unitCall(f.expression, callee, n, argNodes, checker.getSignatureFromDeclaration(callee.fn), hasThis ? 1 : 0);
    }
    { const a = applyCall(n, checker); if (a && !a.exact && isArrayLike(checker, typeOf(n.expression.expression.expression))) fail(n, `an array method called through ${a.via} is not the direct call here: ${a.why}`); } // an exact apply/call was rewritten to the direct call before reading (common.mjs normaliseApplyCalls); the rest changes a value the unit does not name
    { const h = libraryHook(checker, n); if (h) { // a listed library hook: a transition of the world returning the table's record (translate/hooks.json)
      const dt = hookDatatype(h.row, NUM); addPrelude(dt.name, dt.text); addPrelude('World', 'type World');
      if (!unitEffectful()) fail(n, `hook ${h.name} is a world transition in a unit not marked effectful`);
      const args = n.arguments.map((a) => expr(a, anyTarget())); const pts = n.arguments.map(() => anyType());
      return hoist(`${external(`hook_${h.name}`, ['World', ...pts], `(World, ${dt.name})`)}(${[WORLD, ...args].join(', ')})`, dt.name);
    } }
    { const h = valueHook(checker, n); if (h) { // a value row of the hook table (useContext): a world read keyed by its argument, one function per result type, since the provider of a unit's root is outside the unit
      addPrelude('World', 'type World');
      if (!unitEffectful()) fail(n, `hook ${h.name} is a world transition in a unit not marked effectful`);
      const rt = dtype(typeOf(n), n); const args = n.arguments.map((a) => expr(a, anyTarget())); const pts = n.arguments.map(() => anyType());
      return hoist(`${external(`hook_${h.name}_${rt.replace(/[^A-Za-z0-9]+/g, '_')}`, ['World', ...pts], `(World, ${rt})`)}(${[WORLD, ...args].join(', ')})`, rt);
    } }
    { const md = metadataCall(checker, n, sf); if (md) return metadataApi(n, md); } // a metadata API of the decorator table: a cell of the world keyed by (key, target)
    { const ok = ownKeyTest(checker, n, sf); if (ok) { // the own-key test, exact on a dictionary (its key set) and on a record of required fields (its declared keys)
      if (ok.refuse) fail(n, ok.refuse);
      const key = expr(ok.key, typeOf(ok.key));
      return ok.kind === 'dict' ? `(${key} in ${dictCarrier(ok.obj) ? member(expr(ok.obj), 'm') : expr(ok.obj)})` : `(${key} in {${ok.keys.map(strEsc).join(', ')}})`;
    } }
    if (isNullCreate(n)) fail(n, `prototype: ${NULL_PROTOTYPE_WHY}`); // the heap core's prototype bit (design/heap-stage4.md section 6) is the reading that would admit it
    if (ts.isIdentifier(f)) {
      const o = originOf(checker, f, sf, currentUnit?.node ?? null);
      const callee = fns.get(f.text);
      if (o.kind === 'unit' && callee) return unitCall(f, callee, n, n.arguments, checker.getResolvedSignature(n), 0);
      if (o.kind === 'local') {
        if (isEffectCall(n)) return externalCall('invoke', n, [...n.arguments], valueOperands ? expr(f) : ident(f), dtype(typeOf(f), f), true);
        // a function-typed parameter or local: applied as a Dafny function value
        const sig = checker.getResolvedSignature(n);
        const args = n.arguments.map((a, i) => expr(a, sig && sig.parameters[i] ? checker.getTypeOfSymbolAtLocation(sig.parameters[i], a) : undefined));
        return `${valueOperands ? expr(f) : ident(f)}(${args.join(', ')})`;
      }
      if (o.kind === 'global' && f.text === 'String' && n.arguments.length === 1 && typeOf(n.arguments[0]).flags & (TF.StringLike | TF.NumberLike | TF.BooleanLike)) return stringOf(n.arguments[0]);
      if (o.kind === 'global' && f.text === 'Number' && n.arguments.length === 1 && typeOf(n.arguments[0]).flags & (TF.NumberLike | TF.BooleanLike)) return numberOf(n.arguments[0]);
      if (o.kind === 'global' && f.text === 'structuredClone' && n.arguments.length === 1) { // HTML 2.7.4: a copy of a value is the value in the value reading, through the one copy reading (copyOf); the heap core allocates a fresh cell when the unit built the source
        const a0 = n.arguments[0], code = expr(a0); let d = null; try { d = dtype(typeOf(a0), a0); } catch { d = null; }
        return d ? copyOf(a0, code, d) : code;
      }
      return externalCall(awaited ? `await_${outsideName(f)}` : outsideName(f), n, [...n.arguments]);
    }
    if (f.kind === K.SuperKeyword && currentUnit?.isCtor) { const Tn = selfType(currentUnit); const key = currentUnit.cls ? reachOf.superInitKeyText(currentUnit.cls) : ''; return externalCall(`super_init_${mangle(Tn)}${key ? '_' + createHash('sha256').update(key).digest('hex').slice(0, 16) : ''}`, n, [...n.arguments], SELF, Tn, true); } // `super(args)`: the parent's constructor on this handle, a transition named by the code of the classes above (design/inherited-method.md)
    if (!ts.isPropertyAccessExpression(f)) fail(n, 'call through a computed callee is not translated');
    // `Object.assign({}, x)` with one record source: a fresh object holding x's own keys in x's order (ECMA-262 20.1.2.1,
    // CopyDataProperties), the value `{ ...x }` reads: x itself, its rest included (design/open-datatype.md)
    if (ts.isIdentifier(f.expression) && f.expression.text === 'Object' && f.name.text === 'assign' && originOf(checker, f.expression, sf, currentUnit?.node ?? null).kind === 'global' && n.arguments.length === 2 && ts.isObjectLiteralExpression(n.arguments[0]) && !n.arguments[0].properties.length && !ts.isSpreadElement(n.arguments[1])) {
      const sd = (() => { try { return dtype(typeOf(n.arguments[1]), n.arguments[1]); } catch { return null; } })();
      if (sd && openSlots(sd).length) return convertD(copyOf(n.arguments[1], expr(n.arguments[1]), sd), sd, dtype(typeOf(n), n));
    }
    const recv = f.expression, name = f.name.text;
    if (ts.isIdentifier(recv) && recv.text === 'Array' && name === 'isArray' && originOf(checker, recv, sf, currentUnit?.node ?? null).kind === 'global' && n.arguments.length === 1) {
      return staticTest(n.arguments[0], (t) => arrayBrand(t) ? 'true' : t.flags & (TF.StringLike | TF.NumberLike | TF.BigIntLike | TF.BooleanLike | TF.ESSymbolLike | TF.Null | TF.Undefined) ? 'false' : null, (v, d) => `${external('Array_isArray', [d], 'bool')}(${v})`);
    }
    const om = literalMethod(f);
    if (om) {
      const value = fieldOf(expr(recv), typeOf(recv), name, f);
      if (!exactObjectMethod(om)) return externalCall('invoke_method', n, [...n.arguments], value, dtype(typeOf(om), om), true);
      return `(${value})(${n.arguments.map((a, i) => expr(a, om.parameters[i] ? typeOf(om.parameters[i].name) : undefined)).join(', ')})`;
    }
    if ((f.questionDotToken || n.questionDotToken) && isOptional(typeOf(recv)) && recv.kind !== K.ThisKeyword) {
      // `a?.m(args)`: the call, and its transition, only when a is present; the result is an Option
      const base = baseOf(typeOf(recv));
      { const m = checker.getPropertyOfType(base, name), sg = m ? checker.getSignaturesOfType(checker.getTypeOfSymbolAtLocation(m, f), ts.SignatureKind.Call) : []; if (sg.length === 1 && !sg[0].typeParameters?.length) n.__plainReturn = sg[0].getReturnType(); } // the method's own result: the chain's absence is added once, by the branch, so `a.m()` and `a?.m()` share one transition
      const v = `oc${tempCount++}_`;
      pending.push(`var ${v} := ${rawOperand(recv)};`);
      { // the stage 5 library rows on a present primitive (design/library-rows.md): ToString of the value, or a locale read
        const pt = checker.getNonNullableType(typeOf(recv));
        if (name === 'toString' && !n.arguments.length && primitiveText(pt)) { usesOption = true; return `(if ${v}.Some? then ${convert(textOf(`${v}.value`, pt, n), checker.getStringType(), typeOf(n), n)} else ${absentIn(typeOf(n), n)})`; }
        if (LOCALE_READS.has(name) && (pt.flags & (TF.NumberLike | TF.BigIntLike | TF.StringLike))) { const P = dtype(pt, n); return externalCall(`${pt.flags & TF.BigIntLike ? 'bigint' : pt.flags & TF.StringLike ? 'str' : P}_${name}`, n, [...n.arguments], `${v}.value`, P, true, `${v}.Some?`); }
      }
      const Td = isAny(base) ? anyType() : dtype(base, n);
      return externalCall(`${awaited ? 'await_' : ''}${isAny(base) ? 'Any' : Td}_${name}${memberCode(f)}`, n, [...n.arguments], `${v}.value`, Td, null, `${v}.Some?`);
    }
    if (recv.kind === K.SuperKeyword && classOf(currentUnit)) {
      // `super.m(args)`: the parent class's method on this receiver, a transition of the world (its body is not read here),
      // named like `this.m` by the base, the method and the key of the code that decides it (reach.mjs inheritedKeyText,
      // design/inherited-method.md): one base method is one transition however it is called. Where the base code may
      // change the receiver behind the transition, the read is an obligation of the cell audit
      const T = selfType(currentUnit);
      const inherited = reachOf.inheritedKeyText(n);
      if (inherited.key) { if (!inherited.admitted) superObligations.add(`${currentUnit.name}\u0000${name}`); return externalCall(`${awaited ? 'await_' : ''}${mangle(T)}_${name}_of_${inherited.base}_${createHash('sha256').update(inherited.key).digest('hex').slice(0, 16)}`, n, [...n.arguments], SELF, T, true); }
      return externalCall(`${awaited ? 'await_' : ''}super_${mangle(T)}_${name}${memberCode(f)}`, n, [...n.arguments], SELF, T, true);
    }
    if (recv.kind === K.ThisKeyword && (classOf(currentUnit) || literalOf(currentUnit))) {
      const callee = ownUnit(currentUnit, name);
      if (callee && thisRequest(currentUnit, name) && heldCall(checker, n)) fail(n, `type-assertion: \`${n.getText().slice(0, 60)}\` hands a value whose type nothing checked to ${name}, or reads its held result, and a subclass may replace ${name} (its own reading at Any would not be the one that runs)`);
      if (callee && thisRequest(currentUnit, name)) { const T = selfType(currentUnit); return externalCall(`${awaited ? 'await_' : ''}${mangle(T)}_${name}_held${heldKey(checker.getTypeAtLocation(currentUnit.cls.name))}`, n, [...n.arguments], SELF, T, true); } // the m the receiver's chain finds: a subclass another file declares may hold it
      if (callee) {
        const selfArg = callee.cls ? (callee.isStatic ? [] : [SELF]) : hasSelf(callee) ? [SELF] : []; // a literal sibling takes the receiver when it reads it
        { const hv = heldCall(checker, n); if (hv && hv.decl === callee.fn) { if (failedUnits.has(callee.name)) fail(n, `callee ${callee.name} was not translated`); return heldVariantCall(callee, n, hv, selfArg); } } // a held value handed to a sibling method, or its result held: the method read once more at Any (sealed: thisRequest above took the overridable ones)
        const args = unitArgs(callee, n);
        if (effectfulUnits.has(callee.name)) {
          if (!unitEffectful()) fail(n, 'internal: effectful method called from a pure method');
          let rt = checker.getSignatureFromDeclaration(callee.fn).getReturnType(); if (isPromiseT(rt) && !(isHandleT(rt) && promiseHandleUnit(callee))) rt = checker.getTypeArguments(rt)[0];
          const value = hoist(`${fname(callee.name)}(${[WORLD, ...fuelArg(callee), ...selfArg, ...args].join(', ')})`, dtype(rt, n));
          if (!faultMode && completionMode && exceptionUnits.has(callee.name)) pending.push(FAULT_CHECK);
          return value;
        }
        return `${fname(callee.name)}(${[...fuelArg(callee), ...selfArg, ...args].join(', ')})`;
      }
      // an inherited method or a function-typed field: an uninterpreted external of the receiver and the arguments
      const T = selfType(currentUnit);
      // a method a base class declares (this file or another): the transition is named by the base, the method and the
      // code its run reaches (reach.mjs inheritedKeyText, design/inherited-method.md), so a changed base is another
      // transition; where the reading does not hold the name stays unkeyed and the cell audit keeps the read an obligation
      const inherited = reachOf.inheritedKeyText(n);
      if (inherited.key) { if (inherited.admitted) inheritedReads.add(`${currentUnit.name}\u0000${name}`); return externalCall(`${awaited ? 'await_' : ''}${mangle(T)}_${name}_of_${inherited.base}_${createHash('sha256').update(inherited.key).digest('hex').slice(0, 16)}`, n, [...n.arguments], SELF, T, true); }
      return externalCall(`${awaited ? 'await_' : ''}${mangle(T)}_${name}${memberCode(f)}`, n, [...n.arguments], SELF, T, true);
    }
    {
      // a method of a same-file class: on the class itself (static) or on a receiver typed by it; the file's own unit
      const asClass = classRef(recv); const sfc = asClass ?? (isOptional(typeOf(recv)) ? null : sameFileClassOf(typeOf(recv)));
      const callee = sfc ? fns.get(`${sfc.name.text}.${name}`) : null;
      if (callee && asClass && callee.isStatic && staticReplaced(sfc, callee)) {
        // a static method a decorator may replace (step 20, decorators.mjs decoratorMayReplace): the class's property is the
        // decorator's result, so the call is a request of the world named by the class's code, decorators included
        const T = classTypeD(sfc);
        return externalCall(`${awaited ? 'await_' : ''}${mangle(T)}_static_${name}_held_${hash(reachOf.keyText(sfc))}`, n, [...n.arguments], null, null, true);
      }
      if (callee && !callee.isCtor && !asClass && !callee.isStatic && !madeDispatch(recv, sfc, name)) {
        // a receiver this file did not make by `new`: it may be any object of the class's shape, and the call runs what
        // that object holds (10.1.8.1), a request of the world with the argument values whether or not its result is
        // read (design/conformance-readings.md); named by the code a made instance would run (the call's reach), so a
        // changed method is another transition
        const T = classTypeD(sfc);
        return externalCall(`${awaited ? 'await_' : ''}${mangle(T)}_${name}_held${heldKey(typeOf(recv))}`, n, [...n.arguments], outerParens(expr(recv)), T, true);
      }
      if (sfc && !asClass && !callee && inheritedSameFileMethod(sfc, name)) {
        // an instance method the receiver's class inherits from a class of this file (`new Quiet().run(x)`, run declared
        // by Greeter): the code that runs is the base's method and whatever it reaches, the subclass's overrides included,
        // so the request is named by the code of every class of this file the receiver's type admits (heldKey), never by
        // the bare name, which would stay one name across a changed base method
        const T = classTypeD(sfc);
        return externalCall(`${awaited ? 'await_' : ''}${mangle(T)}_${name}_held${heldKey(typeOf(recv))}`, n, [...n.arguments], outerParens(expr(recv)), T, true);
      }
      if (callee && !callee.isCtor && !!asClass === !!callee.isStatic) {
        if (failedUnits.has(callee.name)) fail(n, `callee ${callee.name} was not translated`);
        const args = unitArgs(callee, n);
        const selfArg = callee.isStatic ? [] : [outerParens(expr(recv))];
        if (effectfulUnits.has(callee.name)) {
          if (!unitEffectful()) fail(n, 'internal: effectful method called from a pure unit');
          let rt = checker.getSignatureFromDeclaration(callee.fn).getReturnType(); if (isPromiseT(rt) && !(isHandleT(rt) && promiseHandleUnit(callee))) rt = checker.getTypeArguments(rt)[0];
          const value = hoist(`${fname(callee.name)}(${[WORLD, ...fuelArg(callee), ...selfArg, ...args].join(', ')})`, dtype(rt, n));
          if (!faultMode && completionMode && exceptionUnits.has(callee.name)) pending.push(FAULT_CHECK);
          return value;
        }
        return `${fname(callee.name)}(${[...fuelArg(callee), ...selfArg, ...args].join(', ')})`;
      }
    }
    if (moduleState(checker, recv, sf) && MUTATORS.has(name)) {
      const d = dtype(typeOf(recv), recv);
      return externalCall(`Module_file_${recv.text}_${name}`, n, [...n.arguments], expr(recv), d, true);
    }
    if (isInstanceWorldField(recv)) {
      // a method on a world field of an instance (`a.items.push(x)`): the field is read (a transition), the call is a transition on it
      const ft = typeOf(recv); const Td = isAny(ft) ? anyType() : dtype(ft, n);
      return externalCall(`${awaited ? 'await_' : ''}${mangle(classTypeD(sameFileClassOf(typeOf(recv.expression))))}_${recv.name.text}_${name}`, n, [...n.arguments], expr(recv), Td);
    }
    if (isWorldField(recv)) {
      // a method on a field that lives in the world: the field's value is read (a transition), the call is a transition on it
      const ft = typeOf(recv); const Td = isAny(ft) ? anyType() : dtype(ft, n);
      return externalCall(`${awaited ? 'await_' : ''}${mangle(selfType(currentUnit))}_${recv.name.text}_${name}`, n, [...n.arguments], expr(recv), Td);
    }
    const recvT = typeOf(recv);
    const base = baseOf(recvT);
    if (isAny(base)) return externalCall(`${awaited ? 'await_' : ''}Any_${name}`, n, [...n.arguments], expr(recv, anyTarget()), anyType());
    if (ts.isIdentifier(recv) && recv.text === 'Math' && name !== 'random' && originOf(checker, recv, sf, currentUnit?.node ?? null).kind === 'global') {
      const [a, b] = n.arguments;
      if (name === 'floor' || name === 'trunc') {
        if (n.arguments.length !== 1 || !(typeOf(a).flags & TF.NumberLike)) return externalCall(`Math_${name}`, n, [...n.arguments]);
        if (real) return name === 'floor' ? `((${expr(a)}).Floor as real)` : `(${helper('JsTrunc', ['real'])}(${expr(a)}) as real)`;
        const inner = ts.isParenthesizedExpression(a) ? a.expression : a;
        if (ts.isBinaryExpression(inner) && inner.operatorToken.kind === K.SlashToken) {
          return `${helper(name === 'floor' ? 'FloorDiv' : 'TruncDiv', ['int'])}(${expr(inner.left)}, ${expr(inner.right)})`;
        }
        return expr(a);
      }
      if (['ceil', 'round', 'sign'].includes(name) && n.arguments.length === 1 && (typeOf(a).flags & TF.NumberLike)) return `${helper({ ceil: 'JsCeil', round: 'JsRound', sign: 'JsSign' }[name], [NUM])}(${expr(a)})`;
      if (name === 'min' || name === 'max') {
        if (!nonemptyMathArgs(checker, n)) fail(n, 'math-empty: provide a nonempty argument list');
        if (n.arguments.length === 2 && !n.arguments.some(ts.isSpreadElement)) return `${helper(name === 'min' ? 'Min' : 'Max', [NUM])}(${expr(a)}, ${expr(b)})`;
        if (n.arguments.length === 1 && !ts.isSpreadElement(a)) return expr(a);
        return `${helper(name === 'min' ? 'MinSeq' : 'MaxSeq', [NUM])}(${callSequence([...n.arguments], NUM).code})`;
      }
      if (name === 'abs') return `${helper('Abs', [NUM])}(${expr(a)})`;
      return externalCall(`Math_${name}`, n, [...n.arguments]);
    }
    if (!awaited && ts.isIdentifier(recv) && recv.text === 'JSON' && name === 'stringify' && originOf(checker, recv, sf, currentUnit?.node ?? null).kind === 'global') {
      const schema = n.arguments.map((a) => absenceSchema(typeOf(a))).join('|');
      return externalCall(`JSON_stringify${schema.replace(/\|/g, '') ? '_absence_' + hash(schema) : ''}`, n, [...n.arguments]);
    }
    if (!awaited && ts.isIdentifier(recv) && recv.text === 'Object' && name === 'is' && n.arguments.length === 2 && !n.arguments.some(ts.isSpreadElement) && objectTyped(checker, typeOf(n.arguments[0])) && objectTyped(checker, typeOf(n.arguments[1])) && originOf(checker, recv, sf, currentUnit?.node ?? null).kind === 'global' && !broken('model-identity')) return identityTest({ left: n.arguments[0], right: n.arguments[1], parent: n, pos: n.pos }, false); // 20.1.2.13 SameValue on two objects: identity
    if (!awaited && ts.isIdentifier(recv) && recv.text === 'Object' && originOf(checker, recv, sf, currentUnit?.node ?? null).kind === 'global' && ['keys', 'values', 'entries'].includes(name)) {
      const ordered = dictEnumeration(n, name); // a dictionary: its keys in property order, read from the carrier
      if (ordered !== null) return ordered;
      const enumeration = recordEnumeration(n, name);
      if (enumeration !== null) return enumeration;
    }
    if (ts.isIdentifier(recv)) {
      const o = originOf(checker, recv, sf, currentUnit?.node ?? null);
      if (!moduleState(checker, recv, sf) && (o.kind === 'import' || o.kind === 'other' || o.kind === 'module' || o.kind === 'global') && !(isArrayLike(checker, base) || base.flags & TF.StringLike || isSetT(base) || isMapT(base))) {
        return externalCall(`${awaited ? 'await_' : ''}${outsideName(recv)}_${name}`, n, [...n.arguments]);
      }
    }
    if (isArrayLike(checker, base)) {
      const shape = arrayCallbackShape(n);
      if (shape && (containsEffect(shape.cb.body) || cellCallback(shape.cb) || loopFaults(shape))) return callbackValue(n, shape); // a callback that throws is a loop with a fault exit
      { const named = namedCallbackShape(n); if (named) return callbackValue(n, named); }
      const A = () => dtype(elemType(recv), n);
      const R = seqOf(recv); // 23.1.3: a method reads its receiver's length and indices, so a fixed tuple read as a Dafny tuple is the sequence of its positions
      const cb0 = n.arguments[0];
      const cb = cb0;
      const et = () => elemType(recv);
      const lambda1 = (c, k, rt = null) => lambda(c, k, [et()], false, rt);
      const mapElement = () => { const t = typeOf(n); return checker.isArrayType(t) ? checker.getTypeArguments(t)[0] : null; }; // the element type map's helper reads each callback value at
      // a callback that also takes the index: the indexed helper, the lambda typed (A, int)
      const withIdx = cb && ((ts.isArrowFunction(cb) && cb.parameters.length === 2) || namedTakesIndex(cb)) && ['map', 'filter', 'some', 'every', 'find', 'findIndex', 'flatMap'].includes(name);
      const lambda2 = (c, rt = null) => lambda(c, 2, [et(), checker.getNumberType ? checker.getNumberType() : typeOf(c.parameters[1].name)], false, rt);
      if (withIdx) {
        switch (name) {
          case 'map': return `${helper('MapIdx', [A(), dtype(typeOf(n), n).replace(/^seq<(.*)>$/, '$1')])}(${R}, ${lambda2(cb, mapElement())}, 0)`;
          case 'filter': return `${helper('FilterIdx', [A()])}(${R}, ${lambda2(cb)}, 0)`;
          case 'some': return `(exists ii_ :: 0 <= ii_ < |${R}| && ${lambda2(cb)}(${R}[ii_], ii_))`;
          case 'every': return `(forall ii_ :: 0 <= ii_ < |${R}| ==> ${lambda2(cb)}(${R}[ii_], ii_))`;
          case 'find': return foundValue(`${helper('FindIdx', [A()])}(${R}, ${lambda2(cb)}, 0)`, et(), typeOf(n), n);
          case 'findIndex': return `${helper('FindIndexIdx', [A()])}(${R}, ${lambda2(cb)}, 0)`;
          case 'flatMap': { const inner = dtype(typeOf(n), n); return `${helper('Flat', [inner.replace(/^seq<(.*)>$/, '$1')])}(${helper('MapIdx', [A(), inner])}(${R}, ${lambda2(cb)}, 0))`; }
        }
      }
      switch (name) {
        case 'filter': return `${helper('Filter', [A()])}(${R}, ${lambda1(cb, 1)})`;
        case 'map': return `${helper('Map', [A(), dtype(typeOf(n), n).replace(/^seq<(.*)>$/, '$1')])}(${R}, ${lambda1(cb, 1, mapElement())})`;
        case 'flatMap': { const inner = dtype(typeOf(n), n); return `${helper('Flat', [inner.replace(/^seq<(.*)>$/, '$1')])}(${helper('Map', [A(), inner])}(${R}, ${lambda1(cb, 1)}))`; }
        case 'reduce': { if (n.arguments.length !== 2) fail(n, 'reduce without an initial value throws a TypeError on an empty array, which this reading of a value has no channel for; the heap core reads it (a mark the lemma shows never set)'); const U = dtype(typeOf(cb.parameters[0].name), cb); return `${helper('Fold', [A(), U])}(${R}, ${lambda(cb, 2, [typeOf(cb.parameters[0].name), et()])}, ${expr(n.arguments[1], typeOf(cb.parameters[0].name))})`; }
        case 'some': return `(exists ii_ :: 0 <= ii_ < |${R}| && ${lambda1(cb, 1)}(${R}[ii_]))`;
        case 'every': return `(forall ii_ :: 0 <= ii_ < |${R}| ==> ${lambda1(cb, 1)}(${R}[ii_]))`;
        case 'find': return foundValue(`${helper('Find', [A()])}(${R}, ${lambda1(cb, 1)})`, et(), typeOf(n), n);
        case 'findIndex': return `${helper('FindIndex', [A()])}(${R}, ${lambda1(cb, 1)})`;
        case 'includes': return objectTyped(checker, et()) && !broken('model-identity') ? identitySearch(n, recv, R, A(), name) : `(${expr(n.arguments[0], elemType(recv))} in ${R})`;
        case 'indexOf': return objectTyped(checker, et()) && !broken('model-identity') ? identitySearch(n, recv, R, A(), name) : `${helper('IndexOf', [A()])}(${R}, ${expr(n.arguments[0], elemType(recv))})`;
        case 'slice': return `${helper('Slice', [A()])}(${R}, ${n.arguments[0] ? expr(n.arguments[0]) : '0'}, ${n.arguments[1] ? expr(n.arguments[1]) : `|${R}|`})`;
        case 'concat': { const S = seqOf(recv); return n.arguments.length ? `(${[S, ...n.arguments.map(seqOf)].join(' + ')})` : arrayCopyOf(recv, S, n); } // `x.concat()`: a new array (23.1.3.1 ArraySpeciesCreate) holding x's elements
        case 'join':
          return A() === 'string' && n.arguments.length <= 1 && (!n.arguments[0] || typeOf(n.arguments[0]).flags & TF.StringLike)
            ? `${helper('Join', ['string'])}(${R}, ${n.arguments[0] ? expr(n.arguments[0]) : '","'})`
            : externalCall('array_join', n, [...n.arguments], R, dtype(base, recv));
        case 'flat': return `${helper('Flat', [A().replace(/^seq<(.*)>$/, '$1')])}(${R})`;
        case 'at': return foundValue(`${helper('At', [A()])}(${R}, ${expr(n.arguments[0])})`, et(), typeOf(n), n);
        case 'sort': return cb ? `${external(`sort_${mangle(A())}`, [`seq<${A()}>`, `(${A()}, ${A()}) -> ${NUM}`], `seq<${A()}>`)}(${R}, ${lambda(cb, 2)})` : `${external(`sort_default_${mangle(A())}`, [`seq<${A()}>`], `seq<${A()}>`)}(${R})`;
        case 'reverse': return `${helper('Reverse', [A()])}(${R})`;
        // the stage 5 library rows (translate/library.json, `lane: ordinary`; design/library-rows.md)
        case 'pop': case 'shift': case 'splice': return mutatorValue(n, name, recv, R, A());
        case 'fill': return fillValue(n, R, A());
        case 'toSorted': { const C = arrayCopyOf(recv, R, n); return cb ? `${external(`sort_${mangle(A())}`, [`seq<${A()}>`, `(${A()}, ${A()}) -> ${NUM}`], `seq<${A()}>`)}(${C}, ${lambda(cb, 2)})` : `${external(`sort_default_${mangle(A())}`, [`seq<${A()}>`], `seq<${A()}>`)}(${C})`; } // 23.1.3.34: ArrayCreate, then the sort: the sort of a copy, the same text as [...xs].sort(), never that of xs.sort(), which sorts xs and returns xs itself
        case 'toReversed': return `${helper('Reverse', [A()])}(${arrayCopyOf(recv, R, n)})`; // 23.1.3.33: the reverse of a copy (xs.reverse() reverses xs and returns xs itself)
        case 'findLast': return foundValue(`${helper('Find', [A()])}(${helper('Reverse', [A()])}(${R}), ${lambda1(cb, 1)})`, et(), typeOf(n), n); // 23.1.3.11: the first match from the end
        case 'findLastIndex': case 'lastIndexOf': { // 23.1.3.12, 23.1.3.20: the index of the first match from the end, counted from the start
          if (name === 'lastIndexOf' && objectTyped(checker, et()) && !broken('model-identity')) return identitySearch(n, recv, R, A(), name);
          const v = `lx${tempCount++}_`, k = `lk${tempCount++}_`;
          const hit = name === 'findLastIndex' ? `${helper('FindIndex', [A()])}(${helper('Reverse', [A()])}(${v}), ${lambda1(cb, 1)})` : `${helper('IndexOf', [A()])}(${helper('Reverse', [A()])}(${v}), ${expr(n.arguments[0], elemType(recv))})`;
          const r = `(var ${v} := ${R}; var ${k} := ${hit}; if ${k} < 0 then -1 else |${v}| - 1 - ${k})`;
          return real ? `(${r} as real)` : r;
        }
        case 'toString': return A() === 'string' ? `${helper('Join', ['string'])}(${R}, ",")` : externalCall('array_join', n, [], R, dtype(base, recv)); // 23.1.3.36: this.join()
        default: return fail(n, `array method .${name}() is not translated`);
      }
    }
    if ((base.flags & TF.StringLike) || (base.flags & TF.Union && base.types.every((t) => t.flags & TF.StringLike))) {
      const S = expr(recv);
      let args;
      // an exact call evaluates all arguments once, in source order
      const arg = (i) => { if (!args) args = n.arguments.map((a) => expr(a)); return args[i]; };
      const a0 = () => arg(0);
      const str = (a) => a && !!(typeOf(a).flags & TF.StringLike);
      const literal = (a) => a && (ts.isStringLiteral(a) || ts.isNoSubstitutionTemplateLiteral(a));
      const absent = (a) => !a || (ts.isIdentifier(a) && a.text === 'undefined');
      const integer = (i) => real ? `(var p_ := ${arg(i)}; if p_ < 0.0 then -(-p_).Floor else p_.Floor)` : arg(i);
      const pos = (i, fallback) => absent(n.arguments[i]) ? fallback : integer(i);
      const numeric = (i) => absent(n.arguments[i]) || !!(typeOf(n.arguments[i]).flags & TF.NumberLike);
      const fallback = () => externalCall(`str_${name}`, n, [...n.arguments], S, 'string');
      switch (name) {
        case 'trim': case 'trimStart': case 'trimEnd':
          return n.arguments.length ? fallback() : `${helper(name[0].toUpperCase() + name.slice(1), ['string'])}(${S})`;
        case 'toLowerCase': case 'toUpperCase':
          return n.arguments.length ? fallback() : `${helper(name === 'toLowerCase' ? 'Lower' : 'Upper', ['string'])}(${S})`;
        case 'split':
          return literal(n.arguments[0]) && n.arguments.length === 1 ? `${helper('StrSplit', ['string'])}(${S}, ${a0()})` : fallback();
        case 'padStart': case 'padEnd':
          if (!n.arguments[0] || !numeric(0) || !(absent(n.arguments[1]) || str(n.arguments[1])) || n.arguments.length > 2) return fallback();
          return `${helper(name === 'padStart' ? 'PadStart' : 'PadEnd', ['string'])}(${S}, ${pos(0, '0')}, ${absent(n.arguments[1]) ? '" "' : arg(1)})`;
        case 'replace': case 'replaceAll':
          return n.arguments.length === 2 && literal(n.arguments[0]) && str(n.arguments[1]) ? `${helper('StrReplace', ['string'])}(${S}, ${a0()}, ${arg(1)}, 0, ${name === 'replaceAll'})` : fallback();
        case 'includes': case 'indexOf': case 'lastIndexOf': case 'startsWith': case 'endsWith': {
          if (!str(n.arguments[0]) || !numeric(1) || n.arguments.length > 2) return fallback();
          const P = `${helper('StrClamp', ['int'])}(${pos(1, ['lastIndexOf', 'endsWith'].includes(name) ? `|${S}|` : '0')}, |${S}|)`;
          if (name === 'endsWith') return `${helper('StrEnds', ['string'])}(${S}, ${a0()}, ${P})`;
          if (name === 'startsWith') return `(var ss_ := ${S}; var tt_ := ${a0()}; var pp_ := ${P}; pp_ + |tt_| <= |ss_| && ss_[pp_..pp_ + |tt_|] == tt_)`;
          const search = `${helper(name === 'lastIndexOf' ? 'StrLast' : 'StrFind', ['string'])}(${S}, ${a0()}, ${P})`;
          return name === 'includes' ? `(${search} >= 0)` : real ? `(${search} as real)` : search;
        }
        case 'slice': case 'substring':
          if (!numeric(0) || !numeric(1) || n.arguments.length > 2) return fallback();
          return `${helper(name === 'slice' ? 'Slice' : 'StrSubstring', [name === 'slice' ? 'char' : 'string'])}(${S}, ${pos(0, '0')}, ${pos(1, `|${S}|`)})`;
        case 'charAt': case 'at':
          if (!numeric(0) || n.arguments.length > 1) return fallback();
          return `${helper(name === 'at' ? 'StrAt' : 'StrCharAt', ['string'])}(${S}, ${pos(0, '0')})`;
        case 'concat': return `(${[S, ...n.arguments.map(stringOf)].join(' + ')})`;
        case 'repeat': return `${helper('Repeat', ['string'])}(${S}, ${a0()})`;
        case 'toString': return n.arguments.length ? fallback() : S; // 22.1.3.29: the string itself
        case 'substr': // B.2.2.1: a start counted from the end when negative, a length clamped to the rest
          if (!numeric(0) || !numeric(1) || n.arguments.length > 2) return fallback();
          return `${helper('StrSubstr', ['string'])}(${S}, ${pos(0, '0')}, ${pos(1, `|${S}|`)})`;
        default: return fallback();
      }
    }
    if (isSetT(base)) {
      const S = expr(recv);
      const A = dtype(checker.getTypeArguments(base)[0], n);
      dtype(base, n);
      if (name === 'has') return `(${expr(n.arguments[0], checker.getTypeArguments(base)[0])} in ${member(S, 'items')})`;
      if (name === 'values' || name === 'keys') return member(S, 'items'); // 24.2.3.10, 24.2.3.8: the items in insertion order
      if (name === 'entries') return `OSetPairs(${member(S, 'items')})`; // 24.2.3.5: each item twice
      return fail(n, `Set.${name}() is not translated as an expression`);
    }
    if (isMapT(base)) {
      const M = expr(recv);
      const [kt, vt] = checker.getTypeArguments(base);
      const Kd = dtype(kt, n), Vd = dtype(vt, n);
      dtype(base, n);
      const E_ = member(M, 'm');
      if (name === 'has') return `(${expr(n.arguments[0], kt)} in ${E_})`;
      if (name === 'get') { usesOption = true; const k = expr(n.arguments[0], kt); return foundValue(`(if ${k} in ${E_} then Some(${E_}[${k}]) else None)`, vt, typeOf(n), n); }
      if (name === 'keys') return member(M, 'keys'); // 24.1.3.8: the keys in insertion order
      if (name === 'values') return `OMapValues(${outerParens(M)})`; // 24.1.3.11: the value of each key, in key order
      if (name === 'entries') return `OMapEntries(${outerParens(M)})`; // 24.1.3.4
      return fail(n, `Map.${name}() is not translated as an expression`);
    }
    // the stage 5 library rows on primitives (design/library-rows.md): toString() is ToString of the value, the same
    // function a template literal reads; a locale read is a transition of the world
    if (name === 'toString' && !n.arguments.length && primitiveText(recvT)) return stringOf(recv);
    if (LOCALE_READS.has(name) && (base.flags & (TF.NumberLike | TF.BigIntLike))) { const T = dtype(base, n); return externalCall(`${base.flags & TF.BigIntLike ? 'bigint' : T}_${name}`, n, [...n.arguments], expr(recv), T, true); }
    // a method on a record or an opaque value: uninterpreted, keyed by the receiver type
    const T = dtype(base, n);
    return externalCall(`${awaited ? 'await_' : ''}${T}_${name}${memberCode(f)}`, n, [...n.arguments], expr(recv), T);
  }

  // ----- shared statement analysis -----
  const retType = (u) => { if (variantMode?.u === u && variantMode.result) return variantMode.result; if (u.fn.asteriskToken && !u.isAsync) return checker.createArrayType(generators.shape(u).element); let t = checker.getSignatureFromDeclaration(u.fn).getReturnType(); if (isPromiseT(t) && !(isHandleT(t) && promiseHandleUnit(u))) t = checker.getTypeArguments(t)[0]; else if (isPromiseT(t)) return t; else if (u.isAsync && checker.getAwaitedType) { const aw = checker.getAwaitedType(t); if (aw) t = aw; } return t; };
  // `return;` yields `undefined`, the value a path without a return yields: Unit in a constructor (`new` yields the receiver) or a void unit, the absent value where the result admits undefined
  const bareReturn = (u, s) => {
    if (u.isCtor) return 'Unit';
    const rt = retType(u), U = checker.getUndefinedType();
    if ((rt.flags & TF.Void) && !(rt.flags & TF.Union)) return 'Unit';
    if (rt.flags & TF.Undefined) return absentValue(rt);
    if ((rt.flags & (TF.Any | TF.Unknown)) || ((rt.flags & TF.Union) && rt.types.some((x) => x.flags & (TF.Undefined | TF.Void)))) { const d = dtype(rt, s); return optionalD(d) ? missingD(d, 'Undef') : convertToD(absentValue(U), U, d, s); }
    return fail(s, 'bare return');
  };
  const isAssign = (x) => ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment;
  const isUpdate = (x) => (ts.isPostfixUnaryExpression(x) || ts.isPrefixUnaryExpression(x)) && (x.operator === K.PlusPlusToken || x.operator === K.MinusMinusToken);
  const MUT = new Set(['push', 'unshift', 'add', 'delete', 'set', 'shift', 'reverse', 'splice', 'sort', 'pop', 'clear']);
  const isAssignStmt = (x) => ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && ts.isIdentifier(x.expression.expression) && x.expression.expression.text === 'Object' && x.expression.name.text === 'assign' && x.arguments.length >= 2 && ts.isIdentifier(pathRoot(x.arguments[0])); // Object.assign(t, s…) as a statement: the lint admits it on an owned record
  const pathRoot = (x) => { while (ts.isPropertyAccessExpression(x)) x = x.expression; return x; };
  const isMutCall = (x) => ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && MUT.has(x.expression.name.text) && (ts.isIdentifier(pathRoot(x.expression.expression)) || (!!thisParamOf(currentUnit) && ts.isPropertyAccessExpression(x.expression.expression) && pathRoot(x.expression.expression).kind === K.ThisKeyword)) && !isWorldField(x.expression.expression) && !(ts.isPropertyAccessExpression(x.expression.expression) && pathRoot(x.expression.expression).kind === K.ThisKeyword && !thisParamOf(currentUnit)); // a container on a free function's declared receiver is changed as a parameter's is
  const hasLoopOrMutation = (body) => {
    if (!ts.isBlock(body)) return false;
    let found = false;
    const walk = (x) => {
      if (ts.isForStatement(x) || ts.isForOfStatement(x) || ts.isWhileStatement(x) || isAssign(x) || isUpdate(x) || isMutCall(x) || isAssignStmt(x)) found = true;
      if (!found) ts.forEachChild(x, walk);
    };
    ts.forEachChild(body, walk);
    return found;
  };
  const containsReturn = (node) => { let f = false; const w = (x) => { if (ts.isReturnStatement(x) || ts.isThrowStatement(x)) f = true; if (!f && !ts.isArrowFunction(x)) ts.forEachChild(x, w); }; w(node); return f; };
  const flatten = (s) => (ts.isBlock(s) ? [...s.statements] : [s]);
  // a block's declarations end with the block (ECMA-262 14.2.2: a Block, a case block, a catch clause, a for header and a
  // call each make a new declarative environment). The translator writes a statement list as one chain of `var` bindings,
  // so a name the block declares that the unit already binds outside it would hide the outer binding for whatever follows
  // in the same chain. scopeFor names those outer bindings; the chain saves each one before the block and rebinds it after
  // (`var sc3_ := x; ...; var x := sc3_;`). An outer binding is saved only when it is bound here and read again: a read
  // after the block in the same function, or any read inside an enclosing loop or function (its next step or call).
  const refIndex = analyze('reference-index', () => new Map());
  const refsOf = (sym) => {
    const root = currentUnit?.node; if (!root) return [];
    if (!refIndex.has(root)) {
      const idx = new Map();
      const w = (x) => {
        if (ts.isIdentifier(x)) {
          const p = x.parent;
          const declName = p && (ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isBindingElement(p) || ts.isFunctionDeclaration(p)) && p.name === x;
          const member = p && ts.isPropertyAccessExpression(p) && p.name === x;
          const sy = p && ts.isShorthandPropertyAssignment(p) && p.name === x ? checker.getShorthandAssignmentValueSymbol(p) : checker.getSymbolAtLocation(x);
          if (sy && !declName && !member) { if (!idx.has(sy)) idx.set(sy, []); idx.get(sy).push(x); }
        }
        ts.forEachChild(x, w);
      };
      w(root);
      refIndex.set(root, idx);
    }
    return refIndex.get(root).get(sym) ?? [];
  };
  const topDecls = (list) => { const out = []; const names = (n) => { if (ts.isIdentifier(n)) out.push(n); else if (ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n)) for (const el of n.elements) if (!ts.isOmittedExpression(el)) names(el.name); }; for (const st of list) { if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) names(d.name); else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name) out.push(st.name); } return out; };
  const regionOf = (x) => { // the innermost enclosing loop or function, and the part of it a later step runs again
    for (let q = x.parent; q; q = q.parent) {
      if (q === currentUnit?.node) return { node: q, unit: true };
      if (ts.isFunctionLike(q)) return { node: q, unit: false, parts: [q] };
      if (ts.isIterationStatement(q, false)) return { node: q, unit: false, parts: [q.statement, ...(ts.isForStatement(q) ? [q.condition, q.incrementor] : ts.isWhileStatement(q) || ts.isDoStatement(q) ? [q.expression] : [])].filter(Boolean) };
    }
    return null;
  };
  function scopeFor(region, ids, loc, end) {
    const unit = currentUnit?.node; if (!unit || !ids.length) return null;
    const R = regionOf(region); if (!R) return null;
    const seen = new Set(), saves = [];
    for (const id of ids) {
      if (seen.has(id.text)) continue; seen.add(id.text);
      const outer = checker.getSymbolsInScope(loc, ts.SymbolFlags.Value).find((x) => x.name === id.text);
      const d = outer?.valueDeclaration ?? outer?.declarations?.[0];
      if (!d || d.getSourceFile() !== sf || !(d.pos >= unit.pos && d.end <= unit.end) || d === unit || d.end > region.pos) continue; // a unit binding written before the block
      if (procOf(d) || ts.isClassDeclaration(d)) continue; // a spliced procedure binds no value
      const refs = refsOf(outer);
      const read = R.unit ? refs.some((r) => r.pos >= end) : refs.some((r) => R.parts.some((p) => r.pos >= p.pos && r.end <= p.end));
      if (read) saves.push({ name: dn(id.text), tmp: `sc${tempCount++}_` });
    }
    return saves.length ? saves : null;
  }
  const scopeMark = (kind, saves, at) => { const m = ts.factory.createEmptyStatement(); ts.setTextRange(m, { pos: at.pos, end: at.pos }); m.parent = at.parent ?? at; m.__scope = { kind, saves }; return m; };
  const scopeText = (m) => m.__scope.saves.map((x) => (m.__scope.kind === 'save' ? `var ${x.tmp} := ${x.name};` : `var ${x.name} := ${x.tmp};`)).join('\n');
  // a statement list with its own declarations: the saves before it, the rebinds after it (none when it cannot fall through)
  const scopedList = (region, list, loc = region.parent, extraIds = []) => {
    if (!Object.hasOwn(region, '__saves')) region.__saves = scopeFor(region, [...extraIds, ...topDecls(list)], loc, region.end);
    const saves = region.__saves;
    if (!saves) return list;
    return [scopeMark('save', saves, region), ...list, ...(list.length && terminates(list[list.length - 1]) ? [] : [scopeMark('restore', saves, region)])];
  };
  const sflatten = (s) => (ts.isBlock(s) ? scopedList(s, [...s.statements]) : [s]);
  // a break, a continue (or a forEach step's return) leaves every block between it and its target: their names are rebound first
  const jumpRestores = (s, target) => { const out = []; for (let p = s.parent; p && p !== target; p = p.parent) if (p.__saves) out.push(scopeText(scopeMark('restore', p.__saves, p))); return out.length ? `${out.join('\n')}\n` : ''; };
  const terminates = (s) => {
    if (ts.isReturnStatement(s) || ts.isContinueStatement(s) || ts.isBreakStatement(s) || ts.isThrowStatement(s)) return true;
    if (ts.isBlock(s)) return s.statements.length > 0 && terminates(s.statements[s.statements.length - 1]);
    if (ts.isIfStatement(s)) return !!s.elseStatement && terminates(s.thenStatement) && terminates(s.elseStatement);
    if (ts.isSwitchStatement(s)) { const cl = s.caseBlock.clauses; return cl.some((c) => ts.isDefaultClause(c)) && cl.every((c) => c.statements.length && terminates(c.statements[c.statements.length - 1])); }
    return false;
  };
  const insideNode = (decl, node) => decl.pos >= node.pos && decl.end <= node.end;
  function assignedOutside(node, hoisted = null) { // hoisted: declarations inside the node that run before it (a general for's init)
    const names = [];
    if (yieldState) { let yields = false; const w = (x) => { if (ts.isYieldExpression(x)) yields = true; if (!ts.isFunctionLike(x)) ts.forEachChild(x, w); }; w(node); if (yields) names.push(yieldState); }
    if (unitEffectful() && containsEffect(node)) names.push({ name: WORLD, sym: null, node, synthetic: true, d: 'World' });
    if (node.__collect) names.push(node.__collect); // the callback's result state
    const note = (id) => {
      if (id.kind === K.ThisKeyword) { const tp = thisParamOf(currentUnit); if (!tp) return; id = tp.name; } // a free function's declared receiver is its parameter `this`, carried by the loop as any parameter is
      if (moduleState(checker, id, sf)) return; // module writes travel through the world
      if (classRef(id)) return; // so do writes to a static field of a same-file class
      if (outsideRoot(checker, id, sf, currentUnit?.node) && id.text !== 'require') return; // so do writes to a field of an outside root
      if (names.some((m) => m.name === id.text)) return;
      const sym = checker.getSymbolAtLocation(id);
      const d = sym?.valueDeclaration;
      if (!d || (insideNode(d, node) && !hoisted?.has(d)) || insideProc(d, node)) return;
      names.push({ name: id.text, sym, node: id });
      { const c = partnerOf(id.text), ps = c && carriedOf(currentUnit).symbols.get(c), pd = ps?.valueDeclaration; if (pd && !names.some((m) => m.name === c) && !(insideNode(pd, node) && !hoisted?.has(pd)) && !insideProc(pd, node)) names.push({ name: c, sym: ps, node: pd.name }); } // its carried partner is rebound beside it
    };
    const walk = (x) => {
      if (siteHere(x)) for (const id of reachWrites(checker, x, currentUnit.fn ?? currentUnit.node)) note(id); // an opaque site writes every name it may reach (design/w1c-opaque-calls.md): a branch, a loop or a switch holding it carries them out
      if (isAssign(x) && ts.isIdentifier(x.left)) note(x.left);
      if (isAssign(x) && ts.isPropertyAccessExpression(x.left)) { let r = x.left; while (ts.isPropertyAccessExpression(r)) r = r.expression; if (ts.isIdentifier(r) || r.kind === K.ThisKeyword) note(r); }
      if ((isAssign(x) && ts.isPropertyAccessExpression(x.left)) || (isUpdate(x) && ts.isPropertyAccessExpression(x.operand))) { const ew = elementWritePath(checker, isAssign(x) ? x.left : x.operand); if (ew) note(ew.root); } // a field of an element: its array's root is written
      if (isAssign(x) && ts.isElementAccessExpression(x.left) && ts.isIdentifier(x.left.expression)) note(x.left.expression);
      if (isUpdate(x) && ts.isIdentifier(x.operand)) note(x.operand);
      if (isMutCall(x)) { const r = pathRoot(x.expression.expression); if (ts.isIdentifier(r) || r.kind === K.ThisKeyword) note(r); }
      { const bk = ts.isCallExpression(x) ? bucketMaps(currentUnit?.fn ?? null, checker).pushes.get(x) : null; if (bk) note(bk.m.name); } // a push through a bucket map writes the map
      if (isAssignStmt(x)) { const r = pathRoot(x.arguments[0]); if (ts.isIdentifier(r) || r.kind === K.ThisKeyword) note(r); } // Object.assign(t, …): t is written, so a parameter t is an output
      if (isUpdate(x) && ts.isPropertyAccessExpression(x.operand)) { const r = pathRoot(x.operand); if (ts.isIdentifier(r) || r.kind === K.ThisKeyword) note(r); }
      if (ts.isCallExpression(x)) { // a same-file call that changes what was passed (directly, or through call/apply): the name passed takes the new value back, so the loop carries it
        const via = receiverCallArgs(x); const callee = via ? via.callee : ts.isIdentifier(x.expression) && fns.has(x.expression.text) ? fns.get(x.expression.text) : null;
        if (callee) for (const m of mutatedOf(callee)) { let a = (via ? via.args : x.arguments)[callee.params.findIndex((p) => ts.isIdentifier(p.name) && p.name.text === m)]; while (a && ts.isParenthesizedExpression(a)) a = a.expression; if (a && (ts.isIdentifier(a) || a.kind === K.ThisKeyword)) note(a); }
      }
      { const pc = procCall(x); if (pc && !seenProcs.has(pc)) { seenProcs.add(pc); walk(pc.fn.body); } } // stage 5 rank 21: a call splices the body here
      if (asyncOpaqueAt(x) && currentUnit && !broken('async-drop-carry')) for (const d of stepWritesOf(x)) note(d.name); // an opaque step's writes (opaque-async.mjs stepWrites): a branch or a loop around it carries them out
      ts.forEachChild(x, walk);
    };
    const seenProcs = new Set();
    walk(node);
    // the state in declaration order (the world and a generator's yield state first): a map's collected result and a
    // for-of's pushed array then take the same position, so the two loop helpers are the same text (stage 5 rank 19)
    const heads = names.filter((m) => m.name === WORLD || m === yieldState);
    const rest = names.filter((m) => !heads.includes(m));
    const posOf = (m) => m.sym?.valueDeclaration?.pos ?? m.node?.pos ?? Number.MAX_SAFE_INTEGER;
    rest.sort((a, b) => posOf(a) - posOf(b));
    return [...heads, ...rest];
  }
  // the first matching case selects a suffix; default is used only after every case test failed
  function coreSwitch(s, rest, fin, u, ctx = null) {
    { // the clauses share one case block: its declarations end with the switch (saved before it, rebound after it)
      if (!s.__scoped && !Object.hasOwn(s.caseBlock, '__saves')) s.caseBlock.__saves = scopeFor(s.caseBlock, topDecls(s.caseBlock.clauses.flatMap((c) => [...c.statements])), s, s.end);
      const saves = s.__scoped ? null : s.caseBlock.__saves;
      if (saves) {
        const writes = new Set(saves.map((x) => x.name)); let hit = false; const w = (x) => { if (ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment && ts.isIdentifier(unparen(x.left)) && writes.has(dn(unparen(x.left).text))) hit = true; ts.forEachChild(x, w); }; w(s.expression);
        if (hit) fail(s, 'a case declaration shadows a name the switch head assigns');
        s.__scoped = true;
        try { return `${scopeText(scopeMark('save', saves, s))}\n${coreSwitch(s, [scopeMark('restore', saves, s), ...rest], fin, u, ctx)}`; } finally { s.__scoped = false; }
      }
    }
    const clauses = [...s.caseBlock.clauses];
    if (ctx && (opaqueSwitch(s) || containsEffect(s.expression) || clauses.some((c) => ts.isCaseClause(c) && containsEffect(c.expression)))) return opaqueCompletion(s, () => faultTr(rest, fin, u, ctx), u, ctx);
    const value = `switch${tempCount++}_`, start = `start${tempCount++}_`;
    const head = capture(() => `var ${value} := ${outerParens(expr(s.expression))};`);
    const d = clauses.findIndex((c) => ts.isDefaultClause(c));
    let fallback = d;
    // a literal union exhausted by case literals has no unmatched path
    if (d < 0 && !rest.length && !(retType(u).flags & (TF.Void | TF.Undefined))) {
      const t = typeOf(s.expression), parts = t.flags & TF.Union ? t.types : [t];
      const literals = clauses.filter(ts.isCaseClause).map((c) => typeOf(c.expression));
      if (parts.every((p) => (p.flags & (TF.StringLiteral | TF.NumberLiteral | TF.BooleanLiteral)) && literals.some((q) => p.flags === q.flags && (p.value ?? p.intrinsicName) === (q.value ?? q.intrinsicName)))) fallback = clauses.length - 1;
    }
    const caseNames = new Set();
    const note = (n) => { if (ts.isIdentifier(n)) caseNames.add(n.text); ts.forEachChild(n, note); };
    clauses.filter(ts.isCaseClause).forEach((c) => note(c.expression));
    const searchState = [...(unitEffectful() ? [WORLD] : []), ...freeVars(s, null).filter((v) => caseNames.has(v.name)).map((v) => dn(v.name))];
    const selected = (i) => tupleOf([...searchState, String(i)]);
    let search = selected(fallback);
    for (let i = clauses.length - 1; i >= 0; i--) {
      const c = clauses[i]; if (!ts.isCaseClause(c)) continue;
      const tail = search;
      search = capture(() => `if ${value} == ${outerParens(expr(c.expression, typeOf(s.expression)))} then ${selected(i)} else ${wrapLet(tail)}`);
    }
    const switchDepth = switchCtx.length;
    const after = () => { const saved = switchCtx.splice(switchDepth); try { return ctx ? faultTr(rest, fin, u, ctx) : tr(rest, fin, u); } finally { switchCtx.push(...saved); } };
    const run = (i) => {
      if (i === clauses.length) return after();
      switchCtx.push({ depth: loopCtx.length, label: labelId(s), brk: after });
      try { return ctx ? faultTr([...clauses[i].statements], () => run(i + 1), u, ctx) : tr([...clauses[i].statements], () => run(i + 1), u); } finally { switchCtx.pop(); }
    };
    let body = fallback < 0 ? after() : run(fallback);
    for (let i = clauses.length - 1; i >= 0; i--) {
      if (i === fallback) continue;
      body = `if ${start} == ${i} then\n${indentBlock(wrapLet(run(i)))}\nelse\n${indentBlock(wrapLet(body))}`;
    }
    return `${head}\nvar ${tupleOf([...searchState, start])} := ${wrapLet(search)};\n${body}`;
  }

  // ===== proof shape (methods with loops): unchanged from version 1, used by the fixtures =====
  const kindOf = new Map();
  const bodyExpr = (list, u) => {
    if (!list.length) fail(u.node, 'a path ends without a return');
    const [s, ...rest] = list;
    if (s.__scope) return `${scopeText(s)}\n${bodyExpr(rest, u)}`;
    if (ts.isReturnStatement(s)) return s.expression ? expr(s.expression, retType(u)) : bareReturn(u, s);
    if (ts.isVariableStatement(s)) {
      const d = s.declarationList.declarations[0];
      if (!ts.isIdentifier(d.name)) return `${destructure(d.name, outerParens(expr(d.initializer)), typeOf(d.initializer), hookResultOf.get(d.initializer) ?? null).join('\n')}\n${bodyExpr(rest, u)}`;
      const t = typeOf(d.name);
      return `var ${dn(d.name.text)}${hookResultOf.has(d.initializer) ? '' : `: ${dtype(t, d)}`} := ${outerParens(expr(d.initializer, t))};\n${bodyExpr(rest, u)}`;
    }
    if (ts.isIfStatement(s)) {
      const thenL = [...sflatten(s.thenStatement), ...(terminates(s.thenStatement) ? [] : rest)];
      const elseS = s.elseStatement;
      const elseL = [...(elseS ? sflatten(elseS) : []), ...(elseS && terminates(elseS) ? [] : rest)];
      return `if ${outerParens(truthy(s.expression))} then\n${indentBlock(wrapLet(bodyExpr(thenL, u)))}\nelse\n${indentBlock(wrapLet(bodyExpr(elseL, u)))}`;
    }
    if (ts.isBlock(s)) return bodyExpr([...scopedList(s, [...s.statements]), ...rest], u);
    return fail(s, `statement ${ts.SyntaxKind[s.kind]} cannot be an expression`);
  };
  const one = () => (real ? '1.0' : '1');
  function stmts(list, ind, u, out) { for (const s of list) stmt(s, ind, u, out); }
  function stmt(s, ind, u, out) {
    const pad = '  '.repeat(ind);
    const emit = (line) => out.push(pad + line);
    switch (s.kind) {
      case K.Block: return stmts(s.statements, ind, u, out);
      case K.TypeAliasDeclaration: case K.InterfaceDeclaration: return; // stage 5 rank 16: erased at run time
      case K.EmptyStatement: return;
      case K.VariableStatement: {
        const d = s.declarationList.declarations[0];
        const t = typeOf(d.name);
        if (!ts.isIdentifier(d.name)) return destructure(d.name, outerParens(expr(d.initializer)), typeOf(d.initializer), hookResultOf.get(d.initializer) ?? null).forEach(emit);
        return emit(`var ${dn(d.name.text)}${hookResultOf.has(d.initializer) ? '' : `: ${dtype(t, d)}`} := ${outerParens(expr(d.initializer, t))};`);
      }
      case K.ExpressionStatement: return emit(assignText(s.expression));
      case K.ThrowStatement: return fail(s, 'throw is translated in --core mode only');
      case K.ReturnStatement: if (voidReturn(s)) return stmts(voidSplit(s), ind, u, out); return emit(`return ${outerParens(s.expression ? expr(s.expression, retType(u)) : bareReturn(u, s))};`);
      case K.IfStatement: {
        emit(`if ${outerParens(truthy(s.expression))} {`);
        stmts(flatten(s.thenStatement), ind + 1, u, out);
        let e = s.elseStatement;
        while (e && ts.isIfStatement(e)) {
          emit(`} else if ${outerParens(truthy(e.expression))} {`);
          stmts(flatten(e.thenStatement), ind + 1, u, out);
          e = e.elseStatement;
        }
        if (e) { emit('} else {'); stmts(flatten(e), ind + 1, u, out); }
        return emit('}');
      }
      case K.ForOfStatement: {
        const id = loopCount++;
        const x = s.initializer.declarations[0].name;
        emit(`var seq${id} := ${outerParens(seqOf(s.expression))};`);
        emit(`var idx${id} := 0;`);
        loopHeader(id, s, ind, out, [`0 <= idx${id} <= |seq${id}|`], `|seq${id}| - idx${id}`, `idx${id} < |seq${id}|`, new Set([x.text]));
        emit(`  var ${dn(x.text)}: ${dtype(typeOf(x), x)} := seq${id}[idx${id}];`);
        stmts(flatten(s.statement), ind + 1, u, out);
        emit(`  idx${id} := idx${id} + 1;`);
        return emit('}');
      }
      case K.ForStatement: {
        if (generalFor(s)) { // stage 5 rank 15: init; while (cond) { body; step }
          stmts(forInit(s), ind, u, out);
          const gid = loopCount++; const gh = hintsOf(sf, s);
          loopHeader(gid, s, ind, out, gh.invariants, gh.decreases, s.condition ? outerParens(truthy(s.condition)) : 'true', new Set());
          stmts([...flatten(s.statement), ...(s.incrementor ? [forStep(s)] : [])], ind + 1, u, out);
          return emit('}');
        }
        const id = loopCount++;
        const L = forParts(s);
        emit(`var ${dn(L.i)}: int := ${L.start};`);
        const wasInt = intVars.has(L.i);
        if (real) intVars.add(L.i);
        const cond = forCond(L);
        const dec = forDecreases(L, cond);
        loopHeader(id, s, ind, out, [`${dn(L.i)} ${L.down ? '<=' : '>='} ${L.start}`], dec, cond, new Set([L.i]));
        stmts(flatten(s.statement), ind + 1, u, out);
        emit(`  ${dn(L.i)} := ${dn(L.i)} ${L.down ? '-' : '+'} ${L.step};`);
        emit('}');
        if (real && !wasInt) intVars.delete(L.i);
        return;
      }
      case K.WhileStatement: {
        const id = loopCount++;
        const h = hintsOf(sf, s);
        loopHeader(id, s, ind, out, h.invariants, h.decreases, outerParens(truthy(s.expression)), new Set());
        stmts(flatten(s.statement), ind + 1, u, out);
        return emit('}');
      }
      default: return fail(s, `statement ${ts.SyntaxKind[s.kind]} is not translated`);
    }
  }
  function loopHeader(id, s, ind, out, auto, decreases, cond, skip) {
    const pad = '  '.repeat(ind);
    out.push(`${pad}while ${cond}`);
    for (const a of auto) out.push(`${pad}  invariant ${a}`);
    const given = [...invariants.filter((x) => x.loop === null || x.loop === id).map((x) => x.expr), ...hintsOf(sf, s).invariants.filter((x) => !auto.includes(x))];
    for (const g of given) out.push(`${pad}  invariant ${g}`);
    const changed = assignedOutside(s).map((m) => m.name).filter((v) => !skip.has(v));
    if (!given.length && changed.length) out.push(`${pad}  // INVARIANT NEEDED: say what the loop keeps true about ${changed.map(dn).join(', ')}`);
    out.push(`${pad}  decreases ${decreases ?? '/* DECREASES NEEDED */ 0'}`);
    out.push(`${pad}{`);
  }
  // text of `x = e`, `x += e`, `x++`, `xs.push(e)`, `s.add(e)`, `m.set(k, v)`, `s.delete(e)` as `name := new value`
    function pathUpdate(target, leaf) {
      { const ew = elementWritePath(checker, target); if (ew) return elementPathUpdate(target, ew, leaf); }
      const chain = []; let root = target;
      while (ts.isPropertyAccessExpression(root)) { chain.unshift(root); root = root.expression; }
      const ownThis = root.kind === K.ThisKeyword && thisParamOf(currentUnit); // a free function's declared receiver: its parameter `this`, rebuilt as any parameter is
      if (ownThis && !thisParamPath(checker, target)) fail(target, 'receiver-write: a free function writes a nonoptional data record receiver');
      const worldPath = root.kind === K.ThisKeyword && !ownThis && receiverRecordPath(checker, target);
      const field = worldPath ? chain.shift() : null;
      if (!ts.isIdentifier(root) && !field && !ownThis) fail(target, 'receiver-mutation: a receiver path needs nonoptional data records');
      const rootName = ownThis ? 'this' : root.text;
      if (ts.isIdentifier(root) && loopElementBinding(checker, root, isLoopCallback)?.valueElement) fail(target, `alias-mutation: \`${root.text}\` is the element a loop or an array callback walks; this reading copies it, so a write through it would be lost: write the element through its array in an index loop, \`xs[i].f = v\` (escape element_write_loop_callback)`); // a dropped write is never silent
      const nowRoot = ts.isIdentifier(root) && chain.length === 1 && worldAfter?.get(root) === 'write' ? nowOf(root) : null; // a write after a call that may change the object: the object as the world holds it, read after the value is
      if (nowRoot) worldUsed.add(root);
      const rootCode = field ? expr(field) : nowRoot ? nowRoot.t : dn(rootName);
      const rootT = field ? typeOf(field) : typeOf(root);
      if (!chain.length) { // a local declared optional and narrowed here (`if (l) l.push(x)`): its value is changed inside the Some
        const sym = ts.isIdentifier(root) ? checker.getSymbolAtLocation(root) : null;
        const declD = sym && !ownThis ? (letTypeOf(sym) ?? dtype(symType(sym, root), root)) : '';
        if (declD.startsWith('Option<') && !isOptional(typeOf(root)) && !isAny(typeOf(root))) return [rootName, `Some(${leaf(`${dn(rootName)}.value`, null, typeOf(root))})`, root];
        // a mutating operation on a collection no call is handed, after a call that may reach what it holds (common.mjs
        // worldForm 'value', unhandedCollection): from the collection as the world holds it now; nothing outside holds it
        if (ts.isIdentifier(root) && worldAfter?.get(root) === 'value' && !root.__worldNow) { worldUsed.add(root); const now = nowOf(root); pending.push(now.line); gradedStep('read-after-call', root, 'now', ['world', now.name]); return [rootName, leaf(now.t, null, typeOf(root)), root]; }
        return [rootName, leaf(dn(rootName), null, typeOf(root)), root];
      }
      const build = (i, recvCode, recvT) => {
        const pa = chain[i]; const fname_ = pa.name.text;
        if (!isRecordish(recvT) || !checker.getPropertyOfType(recvT, fname_)) fail(pa, `field ${fname_} is not a declared field of a record`);
        const p = checker.getPropertyOfType(recvT, fname_);
        const ft = checker.getTypeOfSymbolAtLocation(p, pa);
        // a field of an opaque record (an interface with methods: no datatype holds its fields) is read by an uninterpreted
        // accessor and written by an uninterpreted update of the record, the same on both sides, so two different values
        // stored make two different records and a read after the write is never assumed to be the stored value
        const RD = dtype(recvT, pa), opaqueRec = RD.startsWith('Ext_');
        let FD = opaqueRec ? (isAny(ft) ? anyType() : dtype(ft, pa)) : null;
        if (opaqueRec && (p.flags & ts.SymbolFlags.Optional) && !optionalD(FD)) { usesOption = true; FD = `Option<${FD}>`; }
        const cur = opaqueRec ? `${external(`${RD}_${fname_}`, [RD], FD)}(${recvCode})` : `${recvCode}.${dn(fname_)}`;
        let inner;
        if (i === chain.length - 1) inner = leaf(cur, p, ft);
        else { if (isOptional(ft)) fail(pa, 'assignment through an optional field is not translated'); inner = build(i + 1, cur, ft); }
        if (opaqueRec) return `${external(`${RD}_set_${fname_}`, [RD, FD], RD)}(${recvCode}, ${inner})`;
        return `${recvCode}.(${dn(fname_)} := ${inner})`;
      };
      let value = build(0, rootCode, rootT);
      if (nowRoot) pending.push(nowRoot.line);
      // the write to a handle is a transition (design/w1g-opaque-handed.md, 2026-11-01): the world is told the object's new
      // state, so a later call that kept the object reads it (before, the world never saw the write, and a call after it
      // answered as if it had not happened)
      if (nowRoot && !broken('handle-write')) { const pv = `pw${tempCount++}_`; pending.push(`var ${pv}: ${nowRoot.d} := ${value};`, `var ${WORLD} := ${external('put', ['World', nowRoot.d], 'World')}(${WORLD}, ${pv});`); value = pv; }
      if (field) { const d = dtype(rootT, field); hoist(`${worldFieldAccessor(field, 'set', [{ d }])}(${WORLD}, ${SELF}, ${value})`, 'Unit'); return null; }
      return [rootName, value, root];
    }
    // a field of an element reached from a parameter through field and element steps (`p[i].f`, `p.a[i].b`, with `!` or
    // `as T` on an element erased): the root is rebuilt along the path, each element by its index read once, in order,
    // before the leaf: p := p[i := p[i].(f := leaf(p[i].f))]. The parameter is an output, as for `p.f = v`
    // a name bound to the element a loop walks: a for-of binding, or a parameter of a synchronous array callback
    function elementPathUpdate(target, ew, leaf) {
      const steps = [...ew.steps, target];
      const root = ew.root;
      const build = (i, cur, curT) => {
        const st = steps[i];
        if (ts.isElementAccessExpression(st)) {
          const base = baseOf(curT);
          if (!checker.isArrayType(base)) fail(st, 'an element write through a value that is not an array');
          const et = checker.getTypeArguments(base)[0];
          const ix = `ix${tempCount++}_`;
          return `(var ${ix} := ${index(st.argumentExpression)}; ${cur}[${ix} := ${build(i + 1, `${cur}[${ix}]`, et)}])`;
        }
        const fname_ = st.name.text;
        const recvT = baseOf(curT);
        if (!isRecordish(recvT) || !checker.getPropertyOfType(recvT, fname_)) fail(st, `field ${fname_} is not a declared field of a record`);
        const p = checker.getPropertyOfType(recvT, fname_);
        const ft = checker.getTypeOfSymbolAtLocation(p, st);
        const RD = dtype(recvT, st), opaqueRec = RD.startsWith('Ext_');
        let FD = opaqueRec ? (isAny(ft) ? anyType() : dtype(ft, st)) : null;
        if (opaqueRec && (p.flags & ts.SymbolFlags.Optional) && !optionalD(FD)) { usesOption = true; FD = `Option<${FD}>`; }
        const fcur = opaqueRec ? `${external(`${RD}_${fname_}`, [RD], FD)}(${cur})` : `${cur}.${dn(fname_)}`;
        let inner;
        if (i === steps.length - 1) inner = leaf(fcur, p, ft);
        else { if (isOptional(ft)) fail(st, 'assignment through an optional field is not translated'); inner = build(i + 1, fcur, ft); }
        if (opaqueRec) return `${external(`${RD}_set_${fname_}`, [RD, FD], RD)}(${cur}, ${inner})`;
        return `${cur}.(${dn(fname_)} := ${inner})`;
      };
      return [root.text, build(0, dn(root.text), typeOf(root)), root];
    }
  // a write through an object the world may hold (an outside call's answer, an object handed to one): JavaScript writes
  // the object itself, which the world may share (design/world-write.md), so after the value is rebuilt the world takes
  // it, `store_<T>(wld, v)`, one transition: a later read of the world, or of an object it holds, is read after the write
  function newValue(e) {
    let x = e; while (ts.isParenthesizedExpression(x)) x = x.expression;
    if (ts.isVoidExpression(x)) { x = x.expression; while (ts.isParenthesizedExpression(x)) x = x.expression; }
    if (!worldWrites?.has(x)) return newValue0(e);
    if (callbackBody) fail(x, 'read-after-call: a write through an object the world may hold (an outside call\'s answer, or an object handed to one) inside a callback: the world takes the write where it runs, which this reading does not thread through a callback; write it in the function\'s own statements');
    if (!unitEffectful()) fail(x, 'internal: a world write in a unit not marked effectful');
    const nv = newValue0(e);
    if (!nv) return nv;
    const [name, value, root] = nv;
    if (!root || !ts.isIdentifier(root)) fail(x, 'read-after-call: a write through an object the world may hold, rooted at a value this reading does not name; bind the object to a name first');
    const sym = checker.getSymbolAtLocation(root);
    const D = letTypeOf(sym) ?? dtype(symType(sym, root), root);
    const v = `ww${tempCount++}_`;
    pending.push(`var ${v}: ${D} := ${outerParens(value)};`);
    addPrelude('World', 'type World');
    hoist(`${external(`store_${mangle(D)}`, ['World', D], '(World, Unit)')}(${WORLD}, ${v})`, 'Unit');
    return [name, v, root];
  }
  function newValue0(e) {
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (ts.isVoidExpression(e)) { e = e.expression; while (ts.isParenthesizedExpression(e)) e = e.expression; } // `void f()` is the call f()
    if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && moduleState(checker, e.expression.expression, sf)) {
      const recv = e.expression.expression, method = e.expression.name.text, t = baseOf(typeOf(recv));
      const exact = (isMapT(t) && ['set', 'delete', 'clear'].includes(method)) || (isSetT(t) && ['add', 'delete', 'clear'].includes(method)) || (isArrayLike(checker, t) && ['push', 'unshift'].includes(method));
      if (exact) {
        const d = dtype(t, recv), cur = expr(recv), args = checker.getTypeArguments(t);
        let value;
        if (method === 'clear') value = isMapT(t) ? 'OMap([], map[])' : 'OSet([])';
        else if (isMapT(t)) { const key = expr(e.arguments[0], args[0]); value = method === 'set' ? `OMapPut(${cur}, ${key}, ${expr(e.arguments[1], args[1])})` : `OMapDel(${cur}, ${key})`; }
        else if (isSetT(t)) value = `${method === 'add' ? 'OSetAdd' : 'OSetDel'}(${cur}, ${expr(e.arguments[0], args[0])})`;
        else { const values = callSequence([...e.arguments], dtype(args[0], recv)).code; value = method === 'push' ? `${cur} + ${values}` : `${values} + ${cur}`; }
        hoist(`${moduleAccessor(recv, 'set', d)}(${WORLD}, ${value})`, 'Unit');
        return null;
      }
    }
    if ((isAssign(e) && containsValueStep(e.right)) || (ts.isBinaryExpression(e) && e.operatorToken.kind === K.CommaToken)) { expr(e); return null; }
    if (ts.isAwaitExpression(e) || (ts.isCallExpression(e) && isEffectCall(e)) || (ts.isNewExpression(e) && isEffectCall(e))) { expr(e); return null; } // the transition is hoisted
    if (ts.isCallExpression(e) && ts.isIdentifier(e.expression) && fns.has(e.expression.text) && mutatedOf(fns.get(e.expression.text)).length) { expr(e); return null; } // a call that changes what was passed: the new values are bound by the call
    if (ts.isCallExpression(e) && ts.isIdentifier(e.expression)) { expr(e); return null; }
    if (ts.isCallExpression(e) && receiverCallArgs(e)) { expr(e); return null; } // `h.call(o, a)` as a statement: the call of h, its changed operands bound by the call
    const moduleTarget = ts.isBinaryExpression(e) ? e.left : isUpdate(e) ? e.operand : null;
    const moduleDecl = moduleState(checker, moduleTarget, sf);
    if (moduleDecl) {
      const dt = typeOf(moduleDecl.name), d = dtype(dt, moduleTarget);
      let value;
      if (isUpdate(e)) value = `${expr(moduleTarget)} ${e.operator === K.PlusPlusToken ? '+' : '-'} ${one()}`;
      else if (e.operatorToken.kind === K.EqualsToken) value = expr(e.right, dt);
      else if ([K.PlusEqualsToken, K.MinusEqualsToken, K.AsteriskEqualsToken].includes(e.operatorToken.kind)) value = `${expr(moduleTarget)} ${e.operatorToken.kind === K.PlusEqualsToken ? '+' : e.operatorToken.kind === K.MinusEqualsToken ? '-' : '*'} ${expr(e.right)}`;
      else fail(e, 'a logical module assignment uses the opaque unit reading');
      hoist(`${moduleAccessor(moduleTarget, 'set', d)}(${WORLD}, ${outerParens(value)})`, 'Unit');
      return null;
    }
    const staticTarget = staticCell(moduleTarget);
    if (staticTarget) { // a static field of a same-file class: a world cell written as a module \`let\` is
      const dt = checker.getTypeAtLocation(staticTarget.decl.name), d = dtype(dt, moduleTarget);
      let value;
      if (isUpdate(e)) value = `${expr(moduleTarget)} ${e.operator === K.PlusPlusToken ? '+' : '-'} ${one()}`;
      else if (e.operatorToken.kind === K.EqualsToken) value = expr(e.right, dt);
      else if ([K.PlusEqualsToken, K.MinusEqualsToken, K.AsteriskEqualsToken].includes(e.operatorToken.kind)) value = `${expr(moduleTarget)} ${e.operatorToken.kind === K.PlusEqualsToken ? '+' : e.operatorToken.kind === K.MinusEqualsToken ? '-' : '*'} ${expr(e.right)}`;
      else fail(e, 'a logical static assignment is outside the reading');
      hoist(`${staticAccessor(staticTarget, 'set', d)}(${WORLD}, ${outerParens(value)})`, 'Unit');
      return null;
    }
    if (ts.isBinaryExpression(e) && ts.isElementAccessExpression(e.left) && ts.isIdentifier(e.left.expression)) {
      const arr = e.left.expression; const t = baseOf(typeOf(arr));
      // an element write after a call that may change the object (common.mjs worldForm 'write', design/w9cm-read-after-call.md):
      // written into the object as the world holds it, read after the key and the value are, and the world told the
      // new state, as a one-level field write is (pathUpdate). LEAN_BREAK=element-world-write: into the value before the call
      const nowArr = worldAfter?.get(arr) === 'write' ? nowOf(arr) : null;
      if (nowArr) worldUsed.add(arr);
      const live = nowArr && !broken('element-world-write');
      const base = () => { if (!live) return dn(arr.text); pending.push(nowArr.line); return nowArr.t; }; // called after the key and the value are read
      const told = (value) => {
        if (!live) return [arr.text, value, arr];
        const pv = `pw${tempCount++}_`;
        pending.push(`var ${pv}: ${nowArr.d} := ${value};`, `var ${WORLD} := ${external('put', ['World', nowArr.d], 'World')}(${WORLD}, ${pv});`);
        return [arr.text, pv, arr];
      };
      const ix = !isArrayLike(checker, t) ? stringIndex(t) : null;
      if (ix) { // a local dictionary: the map gains or replaces a key, a new key taking its place in property order on the ordered carrier
        const pw = protoKeyWrite(checker, e.left.argumentExpression, e.right);
        if (pw === 'prototype') fail(e, 'prototype: a key that may be \'__proto__\' with an object or null value replaces the prototype');
        const key = outerParens(expr(e.left.argumentExpression)), val = outerParens(expr(e.right, ix.type)), m = base(), ordered = !!dictCarrier(arr);
        const put = (k) => ordered ? `DictPut(${m}, ${k}, ${val})` : `${m}[${k} := ${val}]`;
        if (pw === 'free') return told(put(key));
        // a primitive written to '__proto__' of a dictionary without that own key reaches the setter of Object.prototype, which ignores it
        const pk = `pk${tempCount++}_`;
        return told(`(var ${pk} := ${key}; if ${pk} == ${strEsc('__proto__')} && ${pk} !in ${m}${ordered ? '.m' : ''} then ${m} else ${put(pk)})`);
      }
      if (!isArrayLike(checker, t)) fail(e, 'index assignment on a non-array');
      { const k = index(e.left.argumentExpression), val = outerParens(expr(e.right, checker.getTypeArguments(t)[0])); return told(`${base()}[${k} := ${val}]`); }
    }
    const assigned = ts.isBinaryExpression(e) ? e.left : isUpdate(e) ? e.operand : null;
    const setter = assigned && accessorOf(assigned, 'set');
    if (setter) {
      const pt = typeOf(setter.params[0].name);
      let value;
      if (isUpdate(e)) value = `${propAccess(assigned)} ${e.operator === K.PlusPlusToken ? '+' : '-'} ${one()}`;
      else if (e.operatorToken.kind === K.EqualsToken) value = expr(e.right, pt);
      else { const before = propAccess(assigned); const right = expr(e.right, pt); const op = e.operatorToken.kind === K.PlusEqualsToken ? '+' : e.operatorToken.kind === K.MinusEqualsToken ? '-' : '*'; value = `${before} ${op} ${right}`; }
      accessorCall(setter, assigned, [value]); return null;
    }
    if (ts.isBinaryExpression(e) && e.operatorToken.kind === K.EqualsToken && ts.isPropertyAccessExpression(e.left) && pathRoot(e.left).kind === K.Identifier && pathRoot(e.left).text === 'process' && worldRead(checker, e.left, sf, currentUnit?.node)) { if (!unitEffectful()) fail(e, 'internal: an outside write in a pure unit'); globalWrite(e); return null; }
    if ((ts.isBinaryExpression(e) && (isWorldField(e.left) || isInstanceWorldField(e.left))) || (isUpdate(e) && (isWorldField(e.operand) || isInstanceWorldField(e.operand)))) {
      // a write to a world field (of this, or of an instance of a same-file class): one transition, its result unused
      const target = ts.isBinaryExpression(e) ? e.left : e.operand;
      if (!unitEffectful()) fail(e, 'internal: a world field written in a pure unit');
      const onThis = isWorldField(target);
      const cls = onThis ? currentUnit.cls : sameFileClassOf(typeOf(target.expression));
      const p = checker.getPropertyOfType(checker.getTypeAtLocation(cls.name), target.name.text);
      const dt = p ? checker.getTypeOfSymbolAtLocation(p, target) : typeOf(target);
      const d = isAny(dt) ? anyType() : dtype(dt, target);
      let value;
      if (isUpdate(e)) value = `${expr(target)} ${e.operator === K.PlusPlusToken ? '+' : '-'} ${one()}`;
      else if (e.operatorToken.kind === K.EqualsToken) value = outerParens(expr(e.right, dt));
      else { const sym = e.operatorToken.kind === K.PlusEqualsToken ? '+' : e.operatorToken.kind === K.MinusEqualsToken ? '-' : '*'; value = `${expr(target)} ${sym} ${expr(e.right)}`; }
      const recvCode = onThis ? SELF : outerParens(expr(target.expression));
      hoist(`${onThis ? worldFieldAccessor(target, 'set', [{ d }]) : fieldAccessor(classTypeD(cls), target.name.text, 'set', d)}(${WORLD}, ${recvCode}, ${value})`, 'Unit');
      return null;
    }
    // a path x.a.b rooted at a local or a parameter, rebuilt with a new leaf: x := x.(a := x.a.(b := leaf(x.a.b)))
    if (ts.isBinaryExpression(e) && ts.isPropertyAccessExpression(e.left)) {
      const op = e.operatorToken.kind;
      return pathUpdate(e.left, (cur, p, ft) => {
        const value = outerParens(expr(e.right, ft));
        if (op === K.EqualsToken) return value;
        if (p && (isOptional(ft) || (p.flags & ts.SymbolFlags.Optional))) fail(e, 'a compound assignment on an optional field is not translated');
        const sym = op === K.PlusEqualsToken ? '+' : op === K.MinusEqualsToken ? '-' : op === K.AsteriskEqualsToken ? '*' : fail(e, 'assignment operator is not translated');
        return `${cur} ${sym} ${value}`;
      });
    }
    if (isUpdate(e) && ts.isPropertyAccessExpression(e.operand)) return pathUpdate(e.operand, (cur) => `${cur} ${e.operator === K.PlusPlusToken ? '+' : '-'} ${one()}`);
    if (ts.isDeleteExpression(e)) {
      // `delete r.f`: the optional field is absent; `delete m[k]`: the key leaves the dictionary; on a field of this: a world write
      let tgt = e.expression; while (ts.isParenthesizedExpression(tgt)) tgt = tgt.expression;
      if (ts.isElementAccessExpression(tgt)) {
        const recv = tgt.expression; const key = outerParens(expr(tgt.argumentExpression));
        const ordered = !isAny(typeOf(recv)) && isDictionary(checker, baseOf(typeOf(recv))) && isDictD(dtype(typeOf(recv), recv)); // a dictionary: the key leaves its place in creation order
        const drop = (cur) => (ordered ? `OMapDel(${cur}, ${key})` : `${cur} - {${key}}`);
        if (isWorldField(recv)) { if (!unitEffectful()) fail(e, 'internal: a world field written in a pure method'); const d = isAny(typeOf(recv)) ? anyType() : dtype(typeOf(recv), recv); hoist(`${worldFieldAccessor(recv, 'set', [{ d }])}(${WORLD}, ${SELF}, ${drop(expr(recv))})`, 'Unit'); return null; }
        return pathUpdate(recv, (cur) => drop(cur));
      }
      if (ts.isPropertyAccessExpression(tgt)) {
        if (tgt.expression.kind === K.ThisKeyword) fail(e, 'delete of a field of this is not translated; assign undefined');
        return pathUpdate(tgt, (cur, p, ft) => { if (!p || !((p.flags & ts.SymbolFlags.Optional) || isOptional(ft))) fail(e, `delete of \`${tgt.name.text}\`, a field that is not optional`); usesOption = true; return missingD(dtype(ft, tgt)); });
      }
      fail(e, 'delete target is not translated');
    }
    if (ts.isBinaryExpression(e)) {
      if (!ts.isIdentifier(e.left)) fail(e, 'element write through a path: the heap core reads it, the value reading does not');
      const name = dn(e.left.text);
      const op = e.operatorToken.kind;
      if (op === K.EqualsToken) { const LT = letTypeOf(checker.getSymbolAtLocation(e.left)); return [e.left.text, outerParens(LT ? expr(e.right) : expr(e.right, typeOf(e.left)))]; } // an untyped let takes the value as it is; the var line lifts it
      if (op === K.QuestionQuestionEqualsToken || op === K.BarBarEqualsToken || op === K.AmpersandAmpersandEqualsToken) {
        // `x ??= v` keeps x when present; `x ||= v` keeps x when truthy; `x &&= v` takes v when x is truthy
        const lt = typeOf(e.left); const td = isAny(lt) ? anyType() : dtype(lt, e); const rtp = typeOf(e.right); const rd = isAny(rtp) ? anyType() : dtype(rtp, e);
        // (ECMA-262 13.15.2) the right operand runs only when the target does not decide: one that rebinds a name or makes a
        // transition is the short-circuit's conditional (shortCircuit), its lines in its branch
        const cur = ident(e.left), world = containsEffect(e.right), pr = rightParts(() => convert(outerParens(expr(e.right)), rtp, lt, e), false), val = pr.text;
        const carry = pr.names.size || (world && pr.lines.length);
        if (op === K.QuestionQuestionEqualsToken) {
          if (!isOptional(lt)) return [e.left.text, cur]; // never absent: the right operand never runs
          if (carry) return [e.left.text, shortCircuit(e, `${name}.Some?`, false, name, pr, world)];
          pending.push(...pr.lines); return [e.left.text, `(if ${name}.Some? then ${name} else ${val})`];
        }
        const t = truthy(e.left);
        if (carry) return [e.left.text, shortCircuit(e, outerParens(t), op === K.AmpersandAmpersandEqualsToken, name, pr, world)];
        pending.push(...pr.lines); // no name rebound, no transition: the lines stay where they were hoisted
        return [e.left.text, op === K.BarBarEqualsToken ? `(if ${outerParens(t)} then ${name} else ${val})` : `(if ${outerParens(t)} then ${val} else ${name})`];
      }
      if (heldCompound(e)) return [e.left.text, heldCompound(e)(name, e.right)];
      const sym = op === K.PlusEqualsToken ? '+' : op === K.MinusEqualsToken ? '-' : '*';
      return [e.left.text, `${name} ${sym} ${expr(e.right)}`];
    }
    if (isUpdate(e)) { const name = dn(e.operand.text); return [e.operand.text, `${name} ${e.operator === K.PlusPlusToken ? '+' : '-'} ${one()}`]; }
    if (isAssignStmt(e)) { // 20.1.2.1: every own enumerable key of each source, in order, written onto the target; later sources win. The lint admits plain records only, so the keys are the declared fields
      const srcs = e.arguments.slice(1);
      return pathUpdate(e.arguments[0], (cur) => srcs.reduce((acc, s) => { const props = checker.getPropertiesOfType(baseOf(typeOf(s))).filter((p) => !(p.flags & (ts.SymbolFlags.GetAccessor | ts.SymbolFlags.SetAccessor | ts.SymbolFlags.Method))); const sc = outerParens(expr(s)); return props.length ? `${acc}.(${props.map((p) => `${dn(p.name)} := ${sc}.${dn(p.name)}`).join(', ')})` : acc; }, cur));
    }
    { // a push into an array a bucket map holds (common.mjs bucketMaps): the map changes at k when k is present
      const bk = bucketMaps(currentUnit?.fn ?? null, checker).pushes.get(e);
      if (bk) {
        if (!core) fail(e, 'a push through a bucket map is read in --core mode');
        const mId = bk.m.name, mt = baseOf(typeOf(mId)), [kt, vt] = checker.getTypeArguments(mt);
        const M = dn(mId.text), key = `bk${tempCount++}_`;
        const piece = callSequence([...e.arguments], dtype(checker.getTypeArguments(baseOf(vt))[0] ?? vt, e)).code;
        pending.push(`var ${key} := ${outerParens(expr(bk.key, kt))};`);
        if (!bk.local) return [mId.text, `if ${key} in ${M}.m then OMapPut(${M}, ${key}, ${M}.m[${key}] + ${piece}) else ${M}`, mId];
        const l = bk.local.name, lsym = checker.getSymbolAtLocation(l), LD = letTypeOf(lsym) ?? dtype(symType(lsym, l), l), opt = LD.startsWith('Option<');
        const nl = `bl${tempCount++}_`;
        pending.push(`var ${nl} := ${opt ? `${dn(l.text)}.value` : dn(l.text)} + ${piece};`);
        pending.push(`var ${M} := if ${key} in ${M}.m then OMapPut(${M}, ${key}, ${nl}) else ${M};`); // the local is the map's array at k when k is present
        return [l.text, opt ? `Some(${nl})` : nl, l];
      }
    }
    if (isMutCall(e)) {
      // push/unshift/add/set/delete on a local, a parameter, or a path on one: the path is rebuilt with the new contents
      const r = e.expression.expression, m = e.expression.name.text;
      tupleWrite(r, m);
      const t = baseOf(typeOf(r));
      const a0 = e.arguments[0];
      const piece = (m === 'push' || m === 'unshift') ? callSequence([...e.arguments], dtype(checker.getTypeArguments(t)[0], r)).code : null;
      return pathUpdate(r, (cur) => {
        if (m === 'push') return `${cur} + ${piece}`;
        if (m === 'unshift') return `${piece} + ${cur}`;
        if (m === 'shift') return `(if |${cur}| > 0 then ${cur}[1..] else ${cur})`; // ECMA-262 23.1.3.27: the first element leaves; an empty array stays
        if (m === 'pop') return `(if |${cur}| > 0 then ${cur}[..|${cur}| - 1] else ${cur})`; // 23.1.3.22: the last element leaves; an empty array stays
        if (m === 'sort') { const A = dtype(checker.getTypeArguments(t)[0], r); return `${external(`sort_${mangle(A)}`, [`seq<${A}>`, `(${A}, ${A}) -> ${NUM}`], `seq<${A}>`)}(${cur}, ${lambda(e.arguments[0], 2)})`; } // 23.1.3.30: an uninterpreted stable sort by the comparator, the same function as the expression form
        if (m === 'reverse') { addPrelude('SeqRev', 'function SeqRev<T>(xs: seq<T>): seq<T> decreases |xs| { if |xs| == 0 then [] else SeqRev(xs[1..]) + [xs[0]] }'); return `SeqRev(${cur})`; } // 23.1.3.26
        if (m === 'splice') { // 23.1.3.31: start and count clamped as ToIntegerOrInfinity does; the removed run is replaced by the items
          addPrelude('SeqClamp', 'function SeqClamp(i: int, lo: int, hi: int): int { if i < lo then lo else if i > hi then hi else i }');
          const E = dtype(checker.getTypeArguments(t)[0], r); const toInt = (c) => (real ? `${helper('JsTrunc', ['real'])}(${c})` : c); // ToIntegerOrInfinity truncates toward zero (the name `isReal` this line read was never bound: every statement splice threw)
          const start = toInt(expr(e.arguments[0])), count = toInt(expr(e.arguments[1]));
          const items = e.arguments.length > 2 ? callSequence(e.arguments.slice(2), E).code : '[]'; // Dafny has no type ascription: the empty run is `[]`
          return `(var xs_ := ${cur}; var r_ := ${start}; var s_ := SeqClamp(if r_ < 0 then |xs_| + r_ else r_, 0, |xs_|); var d_ := SeqClamp(${count}, 0, |xs_| - s_); xs_[..s_] + ${items} + xs_[s_ + d_..])`; // a negative start counts from the end
        }
        if (isSetT(t)) { const A = checker.getTypeArguments(t)[0]; dtype(t, e); if (m === 'clear') return 'OSet([])'; return `${m === 'add' ? 'OSetAdd' : 'OSetDel'}(${cur}, ${expr(e.arguments[0], A)})`; } // 24.2.3.1: a new item goes last; 24.2.3.4: delete removes it
        if (isMapT(t)) { const [kt, vt] = checker.getTypeArguments(t); dtype(t, e); if (m === 'clear') return 'OMap([], map[])'; return m === 'set' ? `OMapPut(${cur}, ${expr(e.arguments[0], kt)}, ${expr(e.arguments[1], vt)})` : `OMapDel(${cur}, ${expr(e.arguments[0], kt)})`; } // 24.1.3.9: a new key goes last, an old one keeps its place; 24.1.3.3
        return fail(e, `.${m}() is not translated here`);
      });
    }
    return fail(e, 'statement expression is not translated');
  }
  // a carried second name of a parameter (lower.mjs carriedAliases: `const h = b` of an instance of a class of this file):
  // one object under two names, so a write statement through either rebinds the other to the written value
  const partnersByUnit = new Map();
  const carriedOf = (u) => { if (!u) return null; if (!partnersByUnit.has(u)) partnersByUnit.set(u, carriedAliases(checker, u)); return partnersByUnit.get(u); };
  const partnerOf = (name) => (callbackBody ? null : carriedOf(currentUnit)?.partner.get(name) ?? null);
  const partnerSync = (name, d) => { const p = partnerOf(name); return p ? `\nvar ${dn(p)}${d ? `: ${d}` : ''} := ${dn(name)};` : ''; };
  function assignText(e) { const nv = newValue(e); if (!nv) fail(e, 'a bare await statement has no effect in the core'); const [n, v] = nv; if (partnerOf(n)) fail(e, `alias-mutation: \`${n}\` and \`${partnerOf(n)}\` name one object; this reading carries a write through either in --core only`); return `${dn(n)} := ${v};`; }
  function forParts(s) {
    const decl = s.initializer.declarations[0];
    const i = decl.name.text;
    const init = decl.initializer;
    let start;
    if (real) { if (!ts.isNumericLiteral(init) || !/^\d+$/.test(init.text)) fail(init, 'in --real mode a for-loop counter starts at an integer literal'); start = init.text; }
    else start = outerParens(expr(init));
    const u = s.incrementor; const ck = s.condition.operatorToken.kind;
    const down = ck === K.GreaterThanToken || ck === K.GreaterThanEqualsToken;
    const step = ts.isBinaryExpression(u) && ts.isNumericLiteral(u.right) ? u.right.text : '1';
    const op = { [K.LessThanToken]: '<', [K.LessThanEqualsToken]: '<=', [K.GreaterThanToken]: '>', [K.GreaterThanEqualsToken]: '>=' }[ck];
    return { i, start, upper: s.condition.right, le: ck === K.LessThanEqualsToken, op, down, step };
  }
  function forCond(L) {
    return `${real ? `(${dn(L.i)} as real)` : dn(L.i)} ${L.op} ${outerParens(expr(L.upper))}`;
  }
  function forDecreases(L, cond) {
    const up = outerParens(expr(L.upper));
    if (L.down) return real ? `if ${cond} then ((${dn(L.i)} as real) - ${up}).Floor + 1 else 0` : `if ${cond} then ${dn(L.i)} - ${up} + 1 else 0`;
    return real ? `if ${cond} then (${up} - (${dn(L.i)} as real)).Floor + 1 else 0` : `if ${cond} then ${up} - ${dn(L.i)} + 1 else 0`;
  }

  // ===== --core shape: pure functions, loops as recursive helpers =====
  const coreHelpers = [];
  const loopCtx = []; // {cont, brk, ret, jump} of the enclosing core loop
  const switchCtx = []; // a switch break belongs to the current helper depth
  const labelIds = new Map();
  const labelId = (target) => { if (!labelIds.has(target)) labelIds.set(target, labelIds.size + 1); return labelIds.get(target); };
  function jumpTarget(x) {
    for (let p = x.parent; p; p = p.parent) {
      if (ts.isFunctionLike(p)) return null;
      if (x.label ? ts.isLabeledStatement(p) && p.label.text === x.label.text : ts.isIterationStatement(p, false) || ts.isBreakStatement(x) && ts.isSwitchStatement(p)) return x.label ? p.statement : p;
    }
    return null;
  }
  function escapingLabels(node) {
    const out = new Set();
    const scan = (x) => {
      if (ts.isFunctionLike(x)) return;
      if (ts.isBreakStatement(x) || ts.isContinueStatement(x)) {
        const target = jumpTarget(x);
        if (target && target !== node && !insideNode(target, node)) out.add((ts.isBreakStatement(x) ? 1 : -1) * labelId(target));
      }
      ts.forEachChild(x, scan);
    };
    scan(node); return [...out];
  }
  function dispatchJump(code, choices) {
    const ctx = loopCtx[loopCtx.length - 1];
    const branch = (choice) => {
      const sw = switchCtx[switchCtx.length - 1];
      if (choice > 0 && sw && sw.depth === loopCtx.length && sw.label === choice) return sw.brk();
      if (!ctx) fail(currentUnit.node, 'an abrupt exit has no enclosing loop or switch');
      return Math.abs(choice) === ctx.label ? (choice > 0 ? ctx.brk() : ctx.cont()) : ctx.jump(String(choice));
    };
    let out = branch(choices[choices.length - 1]);
    for (let i = choices.length - 2; i >= 0; i--) out = `if ${code} == ${choices[i]} then\n${indentBlock(wrapLet(branch(choices[i])))}\nelse\n${indentBlock(wrapLet(out))}`;
    return out;
  }
  // a `return v` inside a loop helper becomes (Some(v), state...); outside any loop it is the value itself
  const retIn = (code) => (loopCtx.length ? loopCtx[loopCtx.length - 1].ret(code) : wrapRet(code));
  const guardFacts = (c) => {
    const out = new Set();
    const lit = (e) => ts.isNumericLiteral(e) && Number(e.text) >= 0;
    const walk = (e) => {
      while (ts.isParenthesizedExpression(e)) e = e.expression;
      if (!ts.isBinaryExpression(e)) return;
      const op = e.operatorToken.kind;
      if (op === K.AmpersandAmpersandToken) { walk(e.left); walk(e.right); return; }
      if ((op === K.GreaterThanToken || op === K.GreaterThanEqualsToken) && ts.isIdentifier(e.left) && lit(e.right)) out.add(e.left.text);
      if ((op === K.LessThanToken || op === K.LessThanEqualsToken) && ts.isIdentifier(e.right) && lit(e.left)) out.add(e.right.text);
    };
    walk(c);
    return out;
  };
  const nonneg = (e, facts) => {
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (ts.isNumericLiteral(e)) return true;
    if (ts.isIdentifier(e)) return facts.has(e.text);
    if (ts.isPropertyAccessExpression(e)) return e.name.text === 'length' || e.name.text === 'size';
    if (ts.isBinaryExpression(e)) {
      const op = e.operatorToken.kind;
      if (op === K.PlusToken || op === K.AsteriskToken) return nonneg(e.left, facts) && nonneg(e.right, facts);
    }
    if (ts.isConditionalExpression(e)) return nonneg(e.whenTrue, facts) && nonneg(e.whenFalse, facts);
    if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && ts.isIdentifier(e.expression.expression) && e.expression.expression.text === 'Math') {
      const [a, b] = e.arguments;
      if (e.expression.name.text === 'max') return nonneg(a, facts) || nonneg(b, facts);
      if (e.expression.name.text === 'min') return nonneg(a, facts) && nonneg(b, facts);
    }
    return false;
  };
  function filterProvenance(iterNode) {
    if (!ts.isIdentifier(iterNode)) return null;
    const sym = checker.getSymbolAtLocation(iterNode);
    const d = sym?.valueDeclaration;
    if (!d || !ts.isVariableDeclaration(d) || !(ts.getCombinedNodeFlags(d) & ts.NodeFlags.Const)) return null;
    const init = d.initializer;
    if (!init || !ts.isCallExpression(init) || !ts.isPropertyAccessExpression(init.expression) || init.expression.name.text !== 'filter') return null;
    const cb = init.arguments[0];
    if (!ts.isArrowFunction(cb) || cb.parameters.length !== 1 || !ts.isIdentifier(cb.parameters[0].name) || containsEffect(cb.body)) return null;
    return cb;
  }
  function elementFacts(s) {
    const facts = new Set();
    const cb = filterProvenance(s.expression);
    if (cb) { const p = cb.parameters[0].name.text; for (const f of guardFacts(cb.body)) if (f === p && ts.isIdentifier(s.initializer.declarations[0].name)) facts.add(s.initializer.declarations[0].name.text); }
    return facts;
  }
  function keepsNonneg(v, node, facts) {
    let ok = true, seen = false;
    const visit = (x, f) => {
      if (!ok) return;
      if (ts.isIfStatement(x)) { visit(x.thenStatement, new Set([...f, ...guardFacts(x.expression)])); if (x.elseStatement) visit(x.elseStatement, f); return; }
      if (ts.isForOfStatement(x)) { visit(x.statement, new Set([...f, ...elementFacts(x)])); return; }
      if (ts.isForStatement(x)) {
        const L = x.initializer.declarations[0]; const nf = new Set(f);
        if (ts.isNumericLiteral(L.initializer)) nf.add(L.name.text);
        visit(x.statement, nf); return;
      }
      if (ts.isExpressionStatement(x)) {
        let e = x.expression; while (ts.isParenthesizedExpression(e)) e = e.expression;
        { const pc = procCall(e); if (pc) { for (const st of pc.fn.body.statements) visit(st, f); return; } } // stage 5 rank 21: a procedure call is its body here
        if (ts.isBinaryExpression(e) && ts.isIdentifier(e.left) && e.left.text === v) {
          seen = true;
          const op = e.operatorToken.kind;
          if (op === K.PlusEqualsToken) ok = nonneg(e.right, f);
          else if (op === K.EqualsToken) {
            const r = (() => { let y = e.right; while (ts.isParenthesizedExpression(y)) y = y.expression; return y; })();
            if (ts.isBinaryExpression(r) && r.operatorToken.kind === K.PlusToken) {
              const isV = (z) => ts.isIdentifier(z) && z.text === v;
              ok = (isV(r.left) && nonneg(r.right, f)) || (isV(r.right) && nonneg(r.left, f)) || nonneg(r, f);
            } else ok = nonneg(r, f);
          } else ok = false;
        } else if (isUpdate(e) && ts.isIdentifier(e.operand) && e.operand.text === v) { seen = true; ok = e.operator === K.PlusPlusToken; }
        return;
      }
      ts.forEachChild(x, (c) => visit(c, f));
    };
    visit(node, facts);
    return ok && seen;
  }
  // `for (const [k, v] of Object.entries(d))` over a dictionary that the body never names: the entries are the keys in
  // property order, each with the value it held at the call (20.1.2.6), and a body that never names d leaves every
  // value as it was, so the loop is the for-in over d with each value read at its key: one loop text for both forms
  function dictEntriesLoop(s) {
    if (!ts.isForOfStatement(s) || s.awaitModifier) return null;
    let e = s.expression; while (ts.isParenthesizedExpression(e)) e = e.expression;
    if (!ts.isCallExpression(e) || e.arguments.length !== 1 || !ts.isPropertyAccessExpression(e.expression) || !ts.isIdentifier(e.expression.expression) || e.expression.expression.text !== 'Object' || e.expression.name.text !== 'entries' || originOf(checker, e.expression.expression, sf, currentUnit?.node ?? null).kind !== 'global') return null;
    const X = e.arguments[0];
    if (!ts.isIdentifier(X) || !dictCarrier(X)) return null;
    const o = originOf(checker, X, sf, currentUnit?.node ?? null);
    if (o.kind !== 'local' || !o.sym) return null;
    const init = s.initializer;
    if (!ts.isVariableDeclarationList(init) || init.declarations.length !== 1) return null;
    const pat = init.declarations[0].name;
    if (!ts.isArrayBindingPattern(pat) || pat.elements.length !== 2 || !pat.elements.every((b) => ts.isBindingElement(b) && ts.isIdentifier(b.name) && !b.initializer && !b.dotDotDotToken)) return null;
    let named = false;
    const w = (x) => { if (ts.isIdentifier(x) && checker.getSymbolAtLocation(x) === o.sym) named = true; if (!named) ts.forEachChild(x, w); };
    w(s.statement);
    return named ? null : { X, sym: o.sym, k: pat.elements[0].name, v: pat.elements[1].name, V: dictCarrier(X).slice('OMap<string, '.length, -1) };
  }
  function freeVars(node, skipNode, hoisted = null) {
    const out = [];
    const seenProcs = new Set();
    const walk = (x) => {
      if (x === skipNode || ts.isTypeNode(x)) return;
      { const pc = procCall(x); if (pc) { if (!seenProcs.has(pc)) { seenProcs.add(pc); walk(pc.fn.body); } for (const a of x.arguments) walk(a); return; } } // stage 5 rank 21: the body's reads are this call's; its name is no variable
      if (ts.isIdentifier(x) && x.text !== 'undefined') {
        const par = x.parent;
        const isName = (ts.isPropertyAccessExpression(par) && par.name === x) || (ts.isPropertyAssignment(par) && par.name === x) || (ts.isParameter(par) && par.name === x) || (ts.isVariableDeclaration(par) && par.name === x) || (ts.isBindingElement(par) && (par.name === x || par.propertyName === x));
        if (!isName) {
          const o = originOf(checker, x, sf, currentUnit?.node ?? null);
          const d = o.decl;
          if (o.kind === 'local' && d && (!insideNode(d, node) || hoisted?.has(d)) && !insideProc(d, node) && !out.some((q) => q.name === x.text)) out.push({ name: x.text, sym: o.sym, node: x });
        }
      }
      ts.forEachChild(x, walk);
    };
    ts.forEachChild(node, walk);
    return out;
  }
  const tupleOf = (names) => (names.length === 1 ? names[0] : `(${names.join(', ')})`);

  // translate a statement list to ONE Dafny expression; `fin()` gives the value when the list ends
  // the catch path of an exact try, from a statement inside its body: bind the fault value, clear the flag, run the
  // handler, the finally block, and what follows the try
  function catchPath(t, u, thrown = null) {
    const P = faultPreds();
    const cc = t.catchClause;
    const lines = [];
    if (thrown) lines.push(`var ${WORLD} := ${P.raise}(${WORLD}, ${thrown});`);
    const scoped = scopedList(cc.block, [...cc.block.statements], t.parent, cc.variableDeclaration && ts.isIdentifier(cc.variableDeclaration.name) ? [cc.variableDeclaration.name] : []); // the catch binding and the block's declarations end with the clause
    if (scoped[0]?.__scope?.kind === 'save') lines.push(scopeText(scoped.shift()));
    if (cc.variableDeclaration && ts.isIdentifier(cc.variableDeclaration.name)) lines.push(`var ${dn(cc.variableDeclaration.name.text)}: Any := ${P.value}(${WORLD});`);
    lines.push(`var ${WORLD} := ${P.clear}(${WORLD});`);
    const cont = t.__cont;
    const after = [...scoped, ...(t.finallyBlock ? scopedList(t.finallyBlock, [...t.finallyBlock.statements]) : []), ...cont.rest];
    return `${lines.join('\n')}\n${tr(after, cont.fin, u)}`;
  }
  const unitNameOfCall = (n) => {
    const decl = checker.getResolvedSignature(n)?.declaration;
    return [...fns.values()].find((u) => u.fn === decl)?.name;
  };
  // a transition completes before its result is used; a fault resumes the enclosing handler
  function faultEval(read, next, ctx) {
    const oldFault = faultMode, oldCompletion = completionMode;
    faultMode = !!ctx.check; completionMode = true;
    let parts;
    try { parts = captureParts(read); } finally { faultMode = oldFault; completionMode = oldCompletion; }
    const { lines, text } = parts;
    let out = next(text);
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i] === FAULT_CHECK) out = `if ${faultPreds().faulted}(${WORLD}) then\n${indentBlock(wrapLet(ctx.fault()))}\nelse\n${indentBlock(wrapLet(out))}`;
      else out = `${lines[i]}\n${out}`;
    }
    return out;
  }
  function faultValue(u) {
    const R = u.isCtor ? 'Unit' : dtype(retType(u), u.node);
    return `${external(`fault_result_${mangle(R)}`, [], R)}()`;
  }
  function faultResult(u) { return wrapRet(faultValue(u)); }
  // normal, return and throw are separate continuations; finally runs before the saved completion
  function faultTry(s, next, u, ctx) {
    const P = faultPreds();
    const cleanup = (resume) => s.finallyBlock ? faultTr(scopedList(s.finallyBlock, [...s.finallyBlock.statements]), resume, u, { ...ctx, check: true }) : resume();
    const ret = (code) => {
      const saved = `return${tempCount++}_`;
      return `var ${saved} := ${code};\n${cleanup(() => ctx.ret(saved))}`;
    };
    const fault = () => {
      const saved = `fault${tempCount++}_`;
      return `var ${saved} := ${P.value}(${WORLD});\nvar ${WORLD} := ${P.clear}(${WORLD});\n${cleanup(() => `var ${WORLD} := ${P.raise}(${WORLD}, ${saved});\n${ctx.fault()}`)}`;
    };
    const done = () => cleanup(next);
    const caught = () => {
      const cc = s.catchClause;
      if (!cc) return fault();
      const scoped = scopedList(cc.block, [...cc.block.statements], s.parent, cc.variableDeclaration && ts.isIdentifier(cc.variableDeclaration.name) ? [cc.variableDeclaration.name] : []); // the catch binding and the block's declarations end with the clause
      const saves = scoped[0]?.__scope?.kind === 'save' ? `${scopeText(scoped[0])}\n` : '';
      const binding = cc.variableDeclaration ? `var ${dn(cc.variableDeclaration.name.text)}: Any := ${P.value}(${WORLD});\n` : '';
      return `${saves}${binding}var ${WORLD} := ${P.clear}(${WORLD});\n${faultTr(saves ? scoped.slice(1) : scoped, done, u, { ret, fault, check: !!s.finallyBlock || !!ctx.check })}`;
    };
    return faultTr(scopedList(s.tryBlock, [...s.tryBlock.statements]), done, u, { ret, fault: caught, check: true });
  }
  // the statements whose throwing array callback takes the exact fault exit: a forEach statement ('stmt': the loop runs
  // here, its fault routed after it) and a declaration, return or expression statement whose whole value is the array
  // method call ('value': the hoisted loop's checkpoint); any other place keeps the opaque block
  function faultLoopTarget(s) {
    const fe = forEachShape(s);
    if (fe) return loopFaults(fe) ? 'stmt' : null;
    let e = ts.isReturnStatement(s) || ts.isExpressionStatement(s) ? s.expression : ts.isVariableStatement(s) && s.declarationList.declarations.length === 1 ? s.declarationList.declarations[0].initializer : null;
    if (!e) return null;
    e = unparen(e);
    const shape = arrayCallbackShape(e) || namedCallbackShape(e);
    return shape && loopFaults(shape) ? 'value' : null;
  }
  function faultTr(list, fin, u, ctx) {
    if (!list.length) return fin();
    const [s, ...rest] = list;
    if (!loopCtx.length && u && tailOf(u)?.first === s) return opaqueTail(u, fin, ctx); // the unit's block, its fault left through ctx
    const next = () => faultTr(rest, fin, u, ctx);
    if (s.__scope) return `${scopeText(s)}\n${next()}`;
    if (siteHere(s)) return opaqueCompletion(s, next, u, ctx); // an opaque site's statement (design/w1c-opaque-calls.md)
    { const inl = inlineCall(s); if (inl) return faultTr([...inl, ...rest], fin, u, ctx); if (procDecl(s)) return next(); } // stage 5 rank 21
    if (designatedHere(s)) return opaqueCompletion(s, next, u, ctx); // an opaque site's statement (design/w1b-opaque-statements.md)
    if (voidReturn(s)) return faultTr([...voidSplit(s), ...rest], fin, u, ctx);
    if (!ts.isTryStatement(s) && opaqueExceptionTry(s, checker)) {
      let propagates = false, inCallback = false;
      const throwing = (n) => ts.isThrowStatement(n) || ((ts.isCallExpression(n) || ts.isNewExpression(n)) && exceptionUnits.has(unitNameOfCall(n)));
      const namedThrowing = (n) => syncLoopCall(n, checker) && n.arguments.some((a) => ts.isIdentifier(a) && originOf(checker, a, sf, currentUnit?.node ?? null).kind === 'unit' && exceptionUnits.has(a.text)); // a throwing unit named as the callback runs inside the loop
      const scan = (n, inLoopCb = false) => {
        if (ts.isFunctionLike(n)) { if (!syncLoopCallback(n, checker)) return; inLoopCb = true; } // stage 5 rank 20: a throw inside a synchronous array callback is this statement's
        if (ts.isTryStatement(n) || (!inLoopCb && throwing(n))) propagates = true;
        else if (throwing(n) || namedThrowing(n)) inCallback = true;
        ts.forEachChild(n, (c) => scan(c, inLoopCb));
      };
      scan(s);
      // a throwing callback of an array method: the loop exits at its first fault and the fault takes this statement's
      // route (a forEach statement after its loop, a value form at the checkpoint after the hoisted loop); a throwing
      // callback anywhere else in the statement keeps the opaque block
      const target = !propagates && inCallback ? faultLoopTarget(s) : null;
      if (target === 'stmt') { loopFault = { route: () => ctx.fault() }; try { return tr([s], next, u); } finally { loopFault = null; } }
      if (!target) return propagates || inCallback ? opaqueCompletion(s, next, u, ctx) : tr([s], next, u);
    }
    switch (s.kind) {
      case K.Block: return faultTr([...scopedList(s, [...s.statements]), ...rest], fin, u, ctx);
      case K.EmptyStatement: return next();
      case K.TryStatement: return exactTry(s) ? faultTry(s, next, u, ctx) : opaqueCompletion(s, next, u, ctx);
      case K.ReturnStatement: if (ctx.step) return ctx.step(s); return faultEval(() => s.expression ? expr(s.expression, retType(u)) : bareReturn(u, s), ctx.ret, ctx);
      case K.ThrowStatement: return faultEval(() => expr(s.expression, anyTarget()), (value) => `var ${WORLD} := ${faultPreds().raise}(${WORLD}, ${value});\n${ctx.fault()}`, ctx);
      case K.IfStatement: return faultEval(() => truthy(s.expression), (cond) => {
        const yes = faultTr(sflatten(s.thenStatement), next, u, ctx);
        const no = s.elseStatement ? faultTr(sflatten(s.elseStatement), next, u, ctx) : next();
        return `if ${outerParens(cond)} then\n${indentBlock(wrapLet(yes))}\nelse\n${indentBlock(wrapLet(no))}`;
      }, ctx);
      case K.SwitchStatement: return coreSwitch(s, rest, fin, u, ctx);
      case K.VariableStatement: {
        const bind = (ds) => {
          if (!ds.length) return next();
          const [d, ...tail] = ds;
          const more = () => bind(tail);
          if (!ts.isIdentifier(d.name)) return faultEval(() => expr(d.initializer), (code) => `${destructure(d.name, outerParens(code), typeOf(d.initializer), hookResultOf.get(d.initializer) ?? null).join('\n')}\n${more()}`, ctx);
          const t = typeOf(d.name);
          if (!d.initializer) {
            if (absenceCarried(checker, d)) fail(d, 'definite-assignment: a let that may be read unassigned, inside a try'); 
            if (!d.type) {
              const at = firstAssignedType(d.name); const sym = checker.getSymbolAtLocation(d.name);
              if (at && !isAny(at)) { usesOption = true; const inner = dtype(at, d); const D = inner.startsWith('Option<') ? inner : `Option<${inner}>`; letTypes.set(sym, D); return `var ${dn(d.name.text)}: ${D} := None;\n${more()}`; }
              letTypes.set(sym, anyType());
            }
            const D = dtype(t, d);
            return `var ${dn(d.name.text)}: ${D} := ${external(`uninit_${mangle(D)}`, [], D)}();\n${more()}`;
          }
          return faultEval(() => expr(d.initializer, t), (code) => `var ${dn(d.name.text)}${hookResultOf.has(d.initializer) ? '' : `: ${dtype(t, d)}`} := ${outerParens(code)};\n${more()}`, ctx);
        };
        return bind([...s.declarationList.declarations]);
      }
      case K.ExpressionStatement: return faultEval(() => newValue(s.expression), (nv) => {
        if (!nv) return next();
        const [n, value, root] = nv;
        const e = ts.isParenthesizedExpression(s.expression) ? s.expression.expression : s.expression;
        const target = root ?? e.left ?? e.operand ?? e.expression.expression;
        const sym = checker.getSymbolAtLocation(target); const LT = letTypeOf(sym);
        const td = LT ?? dtype(symType(sym, s), s);
        const fd = LT && e.right ? dtype(typeOf(e.right), e) : td;
        return `var ${dn(n)}: ${td} := ${convertD(value, fd, td)};${partnerSync(n, td)}\n${next()}`;
      }, ctx);
      default: return tr([s], next, u);
    }
  }
  // a payload read (`x!` on a value that may be absent, a read of an absent let TypeScript did not check) in the unit's own
  // statement flow: the option is tested before the statement; where it is absent the unit's result is one opaque value
  // named by the unit's reached code, using the same key text and hash as other reach keys (design/opaque-values.md)
  const guardedReads = new Set(), guardedStmts = new WeakSet(), operandNames = new Map();
  function absenceBinding(id) { const sym = checker.getSymbolAtLocation(id); const D = letTypeOf(sym) ?? dtype(symType(sym, id), id); if (!optionalD(D)) fail(id, 'non-null-assertion: the value read is not held as an option here'); return dn(id.text); }
  function absenceGuard(s, u, again) {
    if (guardedStmts.has(s)) return null;
    const head = ts.isIfStatement(s) ? s.expression : (ts.isReturnStatement(s) || ts.isExpressionStatement(s) || ts.isVariableStatement(s)) ? s : null;
    if (!head) return null;
    const reads = [];
    const w = (x) => { if (ts.isFunctionLike(x)) return; if (ts.isNonNullExpression(x) || ts.isIdentifier(x)) { const id = payloadRead(checker, x); if (id && payloadStatement(checker, x, id) === s) reads.push([x, id]); } ts.forEachChild(x, w); };
    w(head);
    if (!reads.length || loopCtx.length || yieldState || u.isAsync) return null; // each read then fails where it is read
    const D = dtype(retType(u), u.node);
    if (D === 'Unit') return null;
    const binds = [];
    const names = [...new Set(reads.map(([x, id]) => {
      if (ts.isIdentifier(id)) return absenceBinding(id);
      const OD = dtype(typeOf(id), id); if (!optionalD(OD)) fail(x, 'non-null-assertion: the value read is not held as an option here');
      const v = `ab${tempCount++}_`; binds.push(capture(() => `var ${v}: ${OD} := ${outerParens(expr(id))};`)); operandNames.set(x, v); return v; // a read-only operand, read once before the statement (payloadStatement: the statement writes and calls nothing else)
    }))];
    for (const [x] of reads) guardedReads.add(x);
    guardedStmts.add(s);
    const reach = reachOf(u.node);
    const absent = `${external(`absent_read_${mangle(D)}_${hash(reachOf.keyText(u.node))}`, [], D)}()`;
    const absentKey = reach.open ? { by: 'file', reason: 'dynamic code' } : { by: 'reach', declarations: reach.decls.length };
    return `${binds.map((b) => `${b}\n`).join('')}// ABSENT-KEY ${fname(u.name)}: ${JSON.stringify(absentKey)}\nif ${names.map((v) => `!${v}.Some?`).join(' || ')} then\n${indentBlock(wrapLet(retIn(absent)))}\nelse\n${indentBlock(wrapLet(again()))}`;
  }
  function tr(list, fin, u) {
    if (!list.length) return fin();
    const [s, ...rest] = list;
    if (!loopCtx.length && u && tailOf(u)?.first === s) return opaqueTail(u, fin, null); // the unit's block: one opaque step to its end
    if (s.__scope) return `${scopeText(s)}\n${tr(rest, fin, u)}`; // a block's own declarations end with it (scopedList)
    if (siteHere(s)) return opaqueBlock(s, rest, fin, u); // an opaque site's statement (design/w1c-opaque-calls.md)
    if (designatedHere(s)) return opaqueBlock(s, rest, fin, u); // an opaque site's statement (design/w1b-opaque-statements.md)
    { const inl = inlineCall(s); if (inl) return tr([...inl, ...rest], fin, u); if (procDecl(s)) return tr(rest, fin, u); } // stage 5 rank 21
    if (voidReturn(s)) return tr([...voidSplit(s), ...rest], fin, u);
    { const g = absenceGuard(s, u, () => tr(list, fin, u)); if (g) return g; } // a payload read: the option tested before the statement
    const more0 = (r = rest) => tr(r, fin, u);
    // after a statement of an exact try body that may fault: the catch path, else what follows
    const guard = (code, r = rest) => { const t = tryOf(s); if (!t || !(containsEffect(s) || ts.isThrowStatement(s))) { const next = tr(r, fin, u); return `${code}${code ? '\n' : ''}${awaitLeaves(u, s) ? `if ${faultPreds().faulted}(${WORLD}) then ${asyncExit(u)} else ${wrapLet(next)}` : next}`; } const P = faultPreds(); return `${code}${code ? '\n' : ''}if ${P.faulted}(${WORLD}) then\n${indentBlock(wrapLet(catchPath(t, u)))}\nelse\n${indentBlock(wrapLet(tr(r, fin, u)))}`; };
    const more = (r = rest) => (tryOf(s) && containsEffect(s) ? guard('', r) : more0(r));
    switch (s.kind) {
      case K.TryStatement: return exactTry(s) ? faultTry(s, () => tr(rest, fin, u), u, { ret: retIn, fault: () => retIn(faultValue(u)) }) : opaqueBlock(s, rest, fin, u);
      case K.Block: return tr([...scopedList(s, [...s.statements]), ...rest], fin, u);
      case K.EmptyStatement: return more();
      case K.ReturnStatement: {
        if (yieldState) return retIn(wrapRet(yieldState.name));
        const top = loopCtx[loopCtx.length - 1];
        if (top && top.forEach && top.collect) return callbackStep(s.expression, top); // a callback return supplies the next result state
        if (top && top.forEach) { let cb = s.parent; while (cb && !ts.isFunctionLike(cb)) cb = cb.parent; const pre = jumpRestores(s, cb); return pre + capture(() => { if (s.expression && containsEffect(s.expression)) expr(s.expression); return top.cont(); }); } // a return inside forEach ends one step
        return capture(() => { const rt = retType(u); const code = !s.expression ? bareReturn(u, s) : expr(s.expression, rt); return s.expression && awaitLeaves(u, s.expression) ? `if ${faultPreds().faulted}(${WORLD}) then ${wrapLet(tryOf(s) && ts.isAwaitExpression(unparen(s.expression)) ? catchPath(tryOf(s), u) : asyncExit(u))} else ${retIn(code)}` : retIn(code); });
      }
      case K.ThrowStatement: return capture(() => `var ${WORLD} := ${faultPreds().raise}(${WORLD}, ${expr(s.expression, anyTarget())});\n${retIn(faultValue(u))}`);
      case K.VariableStatement: {
        const d0 = s.declarationList.declarations[0];
        const pam = s.declarationList.declarations.length === 1 && ts.isIdentifier(d0.name) && d0.initializer ? (promiseAllMapShape(d0.initializer) || arrayCallbackShape(d0.initializer)) : null;
        if (pam && !callbackShadows(pam.cb, d0.name.text) && (pam.all || containsEffect(pam.cb.body) || cellCallback(pam.cb)) && dtype(typeOf(d0.name), d0) === dtype(pam.all ? checker.getAwaitedType(typeOf(pam.all)) : typeOf(pam.call), d0)) return capture(() => callbackLoop(s, pam, d0.name.text, typeOf(d0.name), rest, fin, u));
        const out = [];
        for (const d of s.declarationList.declarations) {
          out.push(capture(() => {
            if (!ts.isIdentifier(d.name)) return destructure(d.name, outerParens(expr(d.initializer)), typeOf(d.initializer), hookResultOf.get(d.initializer) ?? null).join('\n');
            const t = typeOf(d.name);
            if (!d.initializer) {
              if (d.type && absenceCarried(checker, d)) { if (!absenceHome(checker, d)) fail(d, 'definite-assignment: a let that may be read unassigned, outside a function\'s own flow'); usesOption = true; const inner = dtype(t, d); const D = optionalD(inner) ? inner : `Option<${inner}>`; letTypes.set(checker.getSymbolAtLocation(d.name), D); return `var ${dn(d.name.text)}: ${D} := ${D.startsWith('Nullish<') ? 'Nullish.Undef' : 'None'};`; } // a typed let TypeScript does not fix: an option, absent until written
              if (!d.type) { // `let x;`: absent until its first assignment; Option of the first assigned type, or opaque
                const at = firstAssignedType(d.name); const sym = checker.getSymbolAtLocation(d.name);
                if (at && !isAny(at)) { usesOption = true; const inner = dtype(at, d); const D = inner.startsWith('Option<') ? inner : `Option<${inner}>`; letTypes.set(sym, D); return `var ${dn(d.name.text)}: ${D} := None;`; }
                letTypes.set(sym, anyType()); return `var ${dn(d.name.text)}: Any := ${external('uninit_Any', [], 'Any')}();`;
              }
              const D = dtype(t, d); return `var ${dn(d.name.text)}: ${D} := ${external(`uninit_${mangle(D)}`, [], D)}();`; // assigned before any read (TypeScript checks it); the value here is never observed
            }
            return `var ${dn(d.name.text)}: ${dtype(t, d)} := ${outerParens(expr(d.initializer, t))};`;
          }));
        }
        return (tryOf(s) && containsEffect(s)) || awaitLeaves(u, s) ? guard(out.join('\n')) : `${out.join('\n')}\n${more0()}`;
      }
      case K.ExpressionStatement: {
        if (yieldState && ts.isYieldExpression(s.expression)) { const y = s.expression; const code = y.asteriskToken ? seqOf(y.expression) : `[${expr(y.expression, yieldState.element)}]`; return `var ${yieldState.name}: ${yieldState.d} := ${yieldState.name} + ${code};\n${more0()}`; }
        const pam0 = promiseAllMapShape(s.expression) || arrayCallbackShape(s.expression);
        if (pam0 && (pam0.all || containsEffect(pam0.cb.body) || cellCallback(pam0.cb))) return capture(() => { callbackValue(s.expression, pam0); return more0(); });
        const fe = forEachShape(s);
        if (fe) { const fake = fakeForOf(s, fe); let body; const h = capture(() => { body = coreLoop(fake, rest, fin, u); return ''; }); return h.trim() ? `${h.trim()}\n${body}` : body; }
        const line = capture(() => {
          const nv = newValue(s.expression);
          if (!nv) return ''; // a bare effect call: its world transition was hoisted; nothing else to bind
          const [n, v, rootNode] = nv;
          const e = ts.isParenthesizedExpression(s.expression) ? s.expression.expression : s.expression;
          const target = rootNode ?? e.left ?? e.operand ?? e.expression.expression;
          const sym = checker.getSymbolAtLocation(target);
          const LT = letTypeOf(sym);
          if (LT) { const rt0 = e.right ? typeOf(e.right) : null; const vd = rt0 ? (isAny(rt0) ? anyType() : dtype(rt0, s)) : LT; return `var ${dn(n)}: ${LT} := ${convertD(v, vd, LT)};`; }
          return `var ${dn(n)}: ${dtype(symType(sym, s), s)} := ${v};${partnerSync(n, dtype(symType(sym, s), s))}`;
        });
        if ((tryOf(s) && containsEffect(s)) || awaitLeaves(u, s)) return guard(line.trim() ? line : '');
        return line.trim() ? `${line}\n${more0()}` : more0();
      }
      case K.IfStatement: { let cond; const h = capture(() => { cond = truthy(s.expression); return ''; }); const body = ifChain([{ cond, stmts: sflatten(s.thenStatement) }], s.elseStatement ? sflatten(s.elseStatement) : [], s, rest, fin, u); return h.trim() ? `${h.trim()}\n${awaitExits(u, s.expression) ? `if ${faultPreds().faulted}(${WORLD}) then ${asyncExit(u)} else ${wrapLet(body)}` : body}` : body; } // an awaited condition that rejects ends the unit, as an awaited statement does
      case K.SwitchStatement: return isOpaqueStmt(s) ? opaqueBlock(s, rest, fin, u) : coreSwitch(s, rest, fin, u);
      case K.LabeledStatement: return isOpaqueStmt(s.statement) ? opaqueBlock(s, rest, fin, u) : tr([s.statement, ...rest], fin, u);
      case K.TypeAliasDeclaration: case K.InterfaceDeclaration: return more(); // stage 5 rank 16: erased at run time
      case K.FunctionDeclaration: {
        // a nested `function f(...) {...}`: a local function value, like `const f = (...) => {...}`
        if (!s.name) fail(s, 'a nested function needs a name');
        const code = capture(() => lambda(s, s.parameters.length, [], true));
        return `var ${dn(s.name.text)} := ${outerParens(code)};\n${tr(rest, fin, u)}`;
      }
      case K.DoStatement: case K.ForInStatement: case K.ForOfStatement: case K.ForStatement: case K.WhileStatement: {
        if (isOpaqueStmt(s)) return opaqueBlock(s, rest, fin, u);
        const fsaves = generalFor(s) && s.initializer && ts.isVariableDeclarationList(s.initializer) ? scopeFor(s, topDecls([ts.factory.createVariableStatement(undefined, s.initializer)]), s.parent, s.end) : null; // the header's declarations end with the loop
        const init = (fsaves ? `${scopeText(scopeMark('save', fsaves, s))}\n` : '') + (generalFor(s) ? capture(() => tr(forInit(s), () => '', u)).trim() : ''); // a general for's init runs before the loop
        const after = fsaves ? [scopeMark('restore', fsaves, s), ...rest] : rest;
        let body; const h = capture(() => { body = coreLoop(s, after, fin, u); return ''; }); body = h.trim() ? `${h.trim()}\n${body}` : body; return init.trim() ? `${init.trim()}\n${body}` : body;
      }
      case K.ContinueStatement: case K.BreakStatement: {
        const isBreak = ts.isBreakStatement(s);
        const pre = jumpRestores(s, jumpTarget(s)); // the blocks the jump leaves end here
        if (s.label) return pre + dispatchJump(String((isBreak ? 1 : -1) * labelId(jumpTarget(s))), [(isBreak ? 1 : -1) * labelId(jumpTarget(s))]);
        const sw = switchCtx[switchCtx.length - 1];
        if (isBreak && sw && sw.depth === loopCtx.length) return pre + sw.brk();
        if (!loopCtx.length) fail(s, 'break or continue outside a loop');
        return pre + (isBreak ? loopCtx[loopCtx.length - 1].brk() : loopCtx[loopCtx.length - 1].cont());
      }
      default: return fail(s, `statement ${ts.SyntaxKind[s.kind]} is not translated`);
    }
  }
  // an if/else-if chain (or a switch) as an expression; branches that return end the path
  // a break or continue of the ENCLOSING loop inside this statement (not one of a nested loop)
  const containsJump = (node) => { let f = false; const w = (x) => { if (ts.isContinueStatement(x) || ts.isBreakStatement(x)) f = true; if (!f && !ts.isArrowFunction(x) && !ts.isForStatement(x) && !ts.isForOfStatement(x) && !ts.isWhileStatement(x) && !ts.isSwitchStatement(x)) ts.forEachChild(x, w); }; w(node); return f; };
  function ifChain(chain, dflt, node, rest, fin, u) {
    // an await in a branch of an async unit leaves the unit when it rejects (guard: asyncFailure, the unit's own result),
    // so the branches cannot be values merged before what follows: each branch carries the rest, as for a return
    const anyReturn = containsReturn(node) || escapingLabels(node).length > 0 || ((loopCtx.length > 0 || switchCtx.length > 0) && containsJump(node)) || [...chain.map((c) => c.stmts), dflt].some((ss) => ss.some((x) => awaitExits(u, x)));
    const allTerminate = chain.every((c) => c.stmts.length && terminates(c.stmts[c.stmts.length - 1])) && dflt.length && terminates(dflt[dflt.length - 1]);
    if (anyReturn) {
      const branch = (ss) => tr([...ss, ...(ss.length && terminates(ss[ss.length - 1]) ? [] : rest)], fin, u);
      let out = indentBlock(wrapLet(branch(dflt)));
      for (let i = chain.length - 1; i >= 0; i--) out = `if ${outerParens(chain[i].cond)} then\n${indentBlock(wrapLet(branch(chain[i].stmts)))}\nelse\n${out}`;
      return out.replace(/^if/, 'if');
    }
    const M = assignedOutside(node);
    if (!M.length) return tr(rest, fin, u);
    const names = M.map((m) => dn(m.name));
    const state = () => tupleOf(names);
    let out = indentBlock(wrapLet(dflt.length ? tr(dflt, state, u) : state()));
    for (let i = chain.length - 1; i >= 0; i--) out = `if ${outerParens(chain[i].cond)} then\n${indentBlock(wrapLet(tr(chain[i].stmts, state, u)))}\nelse\n${out}`;
    return `var ${tupleOf(names)} := ${out};\n${tr(rest, fin, u)}`;
  }

  // An opaque block: a statement the translator does not model (try/catch, a loop without a bound). It becomes an
  // uninterpreted transition of the world named by the block's own text: inputs are the locals it reads (and the
  // receiver), outputs are the locals it assigns and, when it may return, the function's result. The same text on both
  // sides is the same transition; a changed text is a different one, so a changed block is never provably equal. The
  // name also lists the same-file functions the block calls: the theorem refuses the block when one of them changed.
  // an opaque statement that cannot fall through returns its completion directly
  const alwaysLeaves = (s) => {
    if (ts.isReturnStatement(s) || ts.isThrowStatement(s)) return true;
    if (ts.isBlock(s)) return s.statements.some(alwaysLeaves);
    if (ts.isSwitchStatement(s) && s.caseBlock.clauses.some(ts.isDefaultClause)) return s.caseBlock.clauses.every((c) => c.statements.some(alwaysLeaves));
    if (ts.isIfStatement(s)) return !!s.elseStatement && alwaysLeaves(s.thenStatement) && alwaysLeaves(s.elseStatement);
    if (ts.isTryStatement(s)) return (s.finallyBlock && alwaysLeaves(s.finallyBlock)) || (alwaysLeaves(s.tryBlock) && (!s.catchClause || alwaysLeaves(s.catchClause.block)));
    return false;
  };
  function opaqueStep(s, u) {
    if (!unitEffectful()) fail(s, 'internal: an opaque block in a unit not marked effectful');
    // a read after a call inside the step is the step's: it takes the world and the names it reads, so the object's state
    // there is a function of its inputs (design/w1g-opaque-handed.md)
    if (worldAfter) for (const [x] of worldAfter) if (s.pos <= x.pos && x.end <= s.end) worldUsed.add(x);
    const returns = containsReturn(s);
    const jumps = escapingLabels(s);
    const loop = ts.isLabeledStatement(s) ? s.statement : s;
    let hasBreak = false;
    const scanBreak = (n) => { if (ts.isFunctionLike(n)) return; if (ts.isBreakStatement(n)) hasBreak = true; ts.forEachChild(n, scanBreak); };
    scanBreak(loop);
    const closed = returns && !jumps.length && !hasBreak && (emptyFor(loop) || ts.isWhileStatement(loop) && loop.expression.kind === K.TrueKeyword);
    const terminal = returns && !jumps.length && (closed || alwaysLeaves(s));
    const M = assignedOutside(s).filter((m) => !m.synthetic).map((m) => ({ ...m, d: letTypeOf(m.sym) ?? dtype(symType(m.sym, m.node), m.node) }));
    // a declaration read as an opaque block (its initializer holds a throwing loop callback, stage 5 rank 20) declares its
    // names for what follows: they are outputs of the block too
    const declared = new Set();
    if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) for (const id of boundNames(ts, d.name)) if (!M.some((m) => m.name === id.text)) { const sym = checker.getSymbolAtLocation(id); declared.add(id.text); M.push({ name: id.text, sym, node: id, d: letTypeOf(sym) ?? dtype(typeOf(id), d) }); } // a pattern binds every name in it (design/w1b-opaque-statements.md)
    // a name a pattern or a loop header assigns (`[a, b] = [b, a]`, `for (k in o)`) is written too: the writes are
    // over-approximated, never under (a written name missing from the outputs would keep its old value after the step)
    for (const id of patternTargets(ts, s)) {
      if (M.some((m) => m.name === id.text) || moduleState(checker, id, sf) || classRef(id) || outsideRoot(checker, id, sf, currentUnit?.node)) continue;
      const sym = checker.getSymbolAtLocation(id), d = sym?.valueDeclaration;
      if (!d || insideNode(d, s) || !currentUnit || !insideNode(d, currentUnit.fn ?? currentUnit.node)) continue;
      M.push({ name: id.text, sym, node: id, d: letTypeOf(sym) ?? dtype(symType(sym, id), id) });
    }
    // inputs: every local the block reads, and every local it assigns (it may read it first); a name the block declares is an output only
    // an opaque site (design/w1c-opaque-calls.md): the step also writes every name it may change through a reference or a
    // closure (reachWrites: A2, the writes closed under the alias origin), each read too, since the value after the step
    // depends on the value before it; its pure reads come first (translate/opaque.mjs drop-read removes the first read)
    const siteK = siteHere(s) ? callSiteKey(s) : null;
    if (siteK) for (const id of reachWrites(checker, s, u.fn ?? u.node)) {
      if (M.some((m) => m.name === id.text)) continue;
      const sym = checker.getSymbolAtLocation(id);
      M.push({ name: id.text, sym, node: id, d: (sym && letTypeOf(sym)) ?? dtype(sym ? symType(sym, id) : typeOf(id), id) });
    }
    const pureReads = freeVars(s, null).filter((v) => !M.some((m) => m.name === v.name)).map((v) => ({ ...v, d: letTypeOf(v.sym) ?? dtype(symType(v.sym, v.node), v.node) }));
    const free = siteK ? [...pureReads, ...M.filter((m) => !declared.has(m.name))] : [...M.filter((m) => !declared.has(m.name)), ...pureReads];
    let usesSelf = false; const calls = new Set(), moduleBindings = new Set();
    const w = (x) => {
      const binding = moduleState(checker, x, sf);
      if (binding) moduleBindings.add(binding.getText(sf));
      { const sb = staticCell(x); if (sb) moduleBindings.add(sb.decl.getText(sf)); }
      if (x.kind === K.ThisKeyword) usesSelf = true;
      if (ts.isCallExpression(x) || ts.isNewExpression(x)) { const name = unitNameOfCall(x); if (name) calls.add(name); }
      if (ts.isCallExpression(x) && ts.isIdentifier(x.expression) && fns.has(x.expression.text) && originOf(checker, x.expression, sf, currentUnit?.node ?? null).kind === 'unit') calls.add(x.expression.text);
      if (ts.isCallExpression(x) && ts.isPropertyAccessExpression(x.expression) && x.expression.expression.kind === K.ThisKeyword && ownUnit(currentUnit, x.expression.name.text)) calls.add(ownUnit(currentUnit, x.expression.name.text).name);
      ts.forEachChild(x, w);
    };
    w(s);
    if (usesSelf && !u.cls && free.some((v) => v.name === 'this')) usesSelf = false; // a free function's receiver the block writes is already an input and an output, as a written parameter is
    const text = s.getText(sf).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').trim();
    const RD = opaqueRet ?? (u.isCtor ? 'Unit' : dtype(retType(u), s)); // inside a throwing callback or handler a return is the callback's value
    const calleeTag = [...calls].sort().map((c) => fname(c).replace(new RegExp(`${sfx}$`), '')).join('_');
    const jumpTag = jumps.length ? '_exits_' + jumps.map((j) => `${j > 0 ? 'b' : 'c'}${Math.abs(j)}`).join('_') : '';
    const moduleTag = moduleBindings.size ? `_modules_${hash([...moduleBindings].sort().join('|'))}` : '';
    if (siteK) return siteStep({ s, u, siteK, M, declared, free, usesSelf, calls, returns, terminal, jumps, RD, jumpTag, moduleTag });
    const sites = designated.get(currentUnit?.name)?.get(s) ?? null; // the opaque sites this step covers (design/w1b-opaque-statements.md)
    // a site's step takes its arguments in one order: the values it only reads, then the function values it only reads,
    // then the names it also writes (any order is the same uninterpreted function on both sides; tests/break.mjs
    // opaque-drop-read, in opaqueForm, drops the first: a value that changes before the step and that the step reads)
    if (sites) { const rank = (v) => (M.some((m) => m.name === v.name) ? 2 : String(v.d).includes('->') ? 1 : 0); free.sort((a, b) => rank(a) - rank(b)); }
    // a site's step is keyed (A3) by its tokens (translate/opaque.mjs opaqueText: a comment is no change, every literal
    // is), the text of every same-file definition it names outside the unit (a module constant, a class it builds), and
    // the text of every same-file unit it reaches (exec/callees.mjs): the same text naming changed code is another symbol
    const defs = sites ? [...namedDefinitions(ts, checker, sf, s, currentUnit.node), ...(broken('opaque-drop-callees') ? [] : reachedUnitTexts(ts, checker, sf, s, currentUnit.node))] : []; // tests/break.mjs opaque-drop-callees: the reached code leaves the key
    const defTag = defs.length ? `_defs_${opaqueKey(defs).slice(0, 16)}` : ''; // sha1: the file's 32-bit hash could name two codes one symbol
    const id = sites ? `block_${opaqueKey([opaqueText([s], sf)]).slice(0, 16)}${jumpTag}${moduleTag}${defTag}${calleeTag ? '_calls_' + calleeTag : ''}` : `block_${hash(text)}${jumpTag}${moduleTag}${calleeTag ? '_calls_' + calleeTag : ''}`;
    if (sites) {
      // the step depends on more than its reads' values (it changes an object or compares one by identity) and a statement
      // before it may have shared an object: the reads' values are not its state, so the site keeps its refusal
      // (design/w1b-opaque-statements.md): the site is read in its unit's block instead (w1a's form, whose start is the
      // first statement that may share), or, in a unit with no block, keeps its refusal; tests/break.mjs
      // opaque-drop-sharing removes this test
      const hazard = broken('opaque-drop-sharing') ? null : stepHazard(ts, checker, s);
      const before = hazard ? sharedBefore(ts, checker, s, currentUnit.fn?.body ?? currentUnit.node) : null;
      if (before) { const x = sites[0], why = `${x.msg} (its opaque step ${hazard.why}, and \`${before.node.getText(sf).slice(0, 40)}\` before it ${before.why}: the values the step reads are not its state)`; siteFail(s, x.rule, why, gradableUnit(currentUnit) ? { toBlock: { pos: x.pos, end: x.end, line: x.line, col: x.span?.[1], endLine: x.span?.[2], endCol: x.span?.[3], rule: x.rule, msg: x.msg } } : { final: true }); }
      // a boundary rule's construct can make a value outside the model (subset.md "Modelling axioms"): its step may write
      // the world and jump, never a local or the result; where it would, the unit joins the value boundary and runs again
      { const boundary = sites.find((x) => x.envelope === 'boundary'); if (boundary && (M.length || returns)) siteFail(s, boundary.rule, 'its value would leave an opaque step; the unit is read as one opaque function', { boundaryUnit: currentUnit.name }); }
      coveredStatements.add(s);
      { const a0 = s.getStart(sf), z0 = s.getEnd(), rows = opaqueRows.get(currentUnit.name) ?? []; rows.push(opaqueEntry({ rule: [...new Set(sites.map((x) => x.rule))].join(','), line: lineOf(sf, a0), id, reads: [...(usesSelf ? ['this'] : []), ...free.map((v) => v.name)], writes: ['world', ...M.map((m) => m.name), ...(returns ? ['result'] : []), ...(jumps.length ? ['jump'] : [])], construct: 'statement', span: [lineOf(sf, a0), colOf(sf, a0), lineOf(sf, z0), colOf(sf, z0)], findings: sites.map((x) => x.span ?? [x.line]), statements: statementCount([s]) })); opaqueRows.set(currentUnit.name, rows); } // the certificate's row (translate/opaque.mjs opaqueEntry)
    }
    if (returns && !terminal) usesOption = true;
    const jumpName = `jumpb${loopCount}_`;
    // a site's step is the shared step form (translate/opaque.mjs opaqueForm: its break switches remove one read or write)
    const formed = sites ? opaqueForm({ id, external, world: WORLD, inputs: [...(usesSelf ? [{ code: selfValue(u), d: selfType(u) }] : []), ...free.map((v) => ({ code: dn(v.name), d: v.d }))], outputs: M.map((m) => ({ name: dn(m.name), d: m.d })), jump: jumps.length ? jumpName : null, ret: returns ? { name: 'retb', d: RD, terminal } : null }) : null;
    const inTypes = ['World', ...(usesSelf ? [selfType(u)] : []), ...free.map((v) => v.d)];
    const outTypes = ['World', ...(jumps.length ? ['int'] : []), ...(returns ? [terminal ? RD : `Option<${RD}>`] : []), ...M.map((m) => m.d)];
    const name = formed ? formed.name : external(id, inTypes, outTypes.length === 1 ? outTypes[0] : `(${outTypes.join(', ')})`);
    // record the callees on the prelude block so the theorem can refuse a block whose callee changed
    const key = [...prelude.keys()].find((k) => k === name);
    if (key && calls.size && !(sites && broken('opaque-drop-callees'))) prelude.set(key, `${prelude.get(key)}\n// CALLS: ${[...calls].sort().map((c) => fname(c).replace(new RegExp(`${sfx}$`), '')).join(',')}`);
    const args = [WORLD, ...(usesSelf ? [selfValue(u)] : []), ...free.map((v) => dn(v.name))];
    const outs = [WORLD, ...(jumps.length ? [jumpName] : []), ...(returns ? ['retb'] : []), ...M.map((m) => dn(m.name))];
    const line = formed ? formed.line : outs.length === 1 ? `var ${outs[0]} := ${name}(${args.join(', ')});` : `var (${outs.join(', ')}) := ${name}(${args.join(', ')});`;
    return { line, returns, terminal, jumps, jumpName };
  }
  // the step of an opaque site (design/w1c-opaque-calls.md), through the shared form (translate/opaque.mjs opaqueForm): keyed
  // by the statement's tokens and the normalised text of every same-file unit it reaches (calleeTexts: A3), its jumps and
  // its module cells; the receiver of a literal unit is read and written when the statement names it (a class instance's
  // fields are world fields, threaded already). Each finding the step holds is a certificate row
  function siteStep({ s, u, siteK, M, declared, free, usesSelf, calls, returns, terminal, jumps, RD, jumpTag, moduleTag }) {
    const callees = calleeTexts(checker, sf, s, [...calls]);
    const keepCalls = !broken('opaque-calls-drop-callees'); // the --break of A3 drops the callees from the tag as from the key (tests/break.mjs)
    const calleeTag = keepCalls ? [...calls].sort().map((c) => fname(c).replace(new RegExp(`${sfx}$`), '')).join('_') : '';
    const text = opaqueText([s], sf);
    const id = `block_${opaqueKey([text, ...callees])}${jumpTag}${moduleTag}${calleeTag ? '_calls_' + calleeTag : ''}`;
    const selfOut = usesSelf && !!literalOf(u);
    const inputs = [...free.filter((v) => !M.includes(v)).map((v) => ({ code: dn(v.name), d: v.d })), ...(usesSelf ? [{ code: selfValue(u), d: selfType(u) }] : []), ...free.filter((v) => M.includes(v)).map((v) => ({ code: dn(v.name), d: v.d }))];
    const outputs = [...(selfOut ? [{ name: SELF, d: selfType(u) }] : []), ...M.map((m) => ({ name: dn(m.name), d: m.d }))];
    const jumpName = `jumpb${loopCount}_`;
    if (returns && !terminal) usesOption = true;
    const form = opaqueForm({ id, external, world: WORLD, inputs, outputs, jump: jumps.length ? jumpName : null, ret: returns ? { name: 'retb', d: RD, terminal } : null });
    { const mark = `// CALLS: ${calleeTag.split('_').join(',')}`; if (calleeTag && prelude.has(form.name) && !prelude.get(form.name).split('\n').includes(mark)) prelude.set(form.name, `${prelude.get(form.name)}\n${mark}`); } // the theorem refuses a block whose callee changed
    emittedSites.add(siteK);
    // the certificate row of the step (w1a's opaqueEntry, one row per step as for a block): its rules, the statement's
    // span, the spans of the findings it holds, the statements it covers (the unit's opaque fraction, opaqueOut), the
    // callees whose text is in its key, and who raised each finding (the lint, or the translator: translateSites)
    const st = callSiteNodes.get(siteK), rs = callSites.get(siteK), a1 = st.getStart(sf), z1 = st.getEnd();
    const rows = opaqueRows.get(u.name) ?? []; rows.push({ ...opaqueEntry({ rule: [...new Set(rs.map((r) => r.rule))].join(','), line: lineOf(sf, a1), id: form.name, reads: inputs.map((i) => i.code), writes: ['world', ...outputs.map((o) => o.name), ...(returns ? ['result'] : [])], construct: 'statement', span: [lineOf(sf, a1), colOf(sf, a1), lineOf(sf, z1), colOf(sf, z1)], findings: rs.map((r) => [r.line, r.col, r.endLine, r.endCol]), statements: statementCount([st]) }), callees: callees.map((c) => c.split(' ')[0]), by: [...new Set(rs.map((r) => r.by))] }); opaqueRows.set(u.name, rows);
    return { line: form.line, returns, terminal, jumps, jumpName };
  }
  function opaqueBlock(s, rest, fin, u) {
    const { line, returns, terminal, jumps, jumpName } = opaqueStep(s, u);
    if (terminal) return `${line}\n${retIn('retb')}`;
    let after = tr(rest, fin, u);
    if (returns) after = `if retb.Some? then\n${indentBlock(retIn('retb.value'))}\nelse\n${indentBlock(wrapLet(after))}`;
    if (jumps.length) after = `if ${jumpName} != 0 then\n${indentBlock(wrapLet(dispatchJump(jumpName, jumps)))}\nelse\n${indentBlock(wrapLet(after))}`;
    return `${line}\n${after}`;
  }
  // ----- the opacity ladder: a unit's block (design/w1a-opaque-mutation.md) -----
  // The block of a unit with sites: its body from the first statement that holds a site or may touch a reference
  // (opaque.mjs blockStart) to the end; an expression body is one block. null without sites. A site the block does not
  // hold (a parameter default) keeps its refusal.
  function tailOf(u) {
    if (!u || !opaqueSites.has(u.name)) return null;
    if (tails.has(u.name)) return tails.get(u.name);
    const sites = opaqueSites.get(u.name);
    let t = null;
    if (ts.isBlock(u.body)) {
      const st = [...u.body.statements];
      const holds = (x) => sites.some((g) => g.pos >= x.getStart(sf) && g.pos < x.getEnd());
      const i = st.length ? Math.max(0, blockStart(checker, st, holds)) : -1;
      if (i >= 0) t = { first: st[i], stmts: st.slice(i), expression: false };
    } else t = { first: null, stmts: [u.body], expression: true };
    if (t) { const a = t.stmts[0].getStart(sf), z = t.stmts[t.stmts.length - 1].getEnd(); t.span = { kind: K.Block, statements: t.stmts, pos: t.stmts[0].pos, end: t.stmts[t.stmts.length - 1].end, parent: t.stmts[0].parent }; t.covers = (n) => n.getStart(sf) >= a && n.getEnd() <= z; t.uncovered = sites.find((g) => g.pos < a || g.pos >= z) ?? null; t.rules = [...new Set(sites.map((g) => g.rule))].sort(); }
    tails.set(u.name, t);
    return t;
  }
  // `this` read by the block (an arrow keeps the unit's receiver; a nested function or class has its own)
  const blockReadsThis = (t) => { let f = false; const w = (x) => { if (f) return; if (x.kind === K.ThisKeyword) { f = true; return; } if ((ts.isFunctionLike(x) && !ts.isArrowFunction(x)) || ts.isClassLike(x)) return; ts.forEachChild(x, w); }; t.stmts.forEach(w); return f; };
  // the block as one step: Opaque(id, reads) -> (world', result, outputs); its result channel is Option<R> unless the
  // block cannot fall through; a fault leaves through ctx (a unit that may throw)
  // ----- the opacity ladder: the async family's expression steps (opaque-async.mjs, design/w1d-opaque-async.md) -----
  // The construct the finding names is one transition of the world (opaqueForm) keyed by its tokens, the texts of the
  // same-file functions it reaches (reachedFunctions) and the module cells it names; it reads every local it mentions and
  // the world, writes every reference it may change and every name sharing an object with one (stepWrites), and its
  // value is its result. The statement around it takes the fault check an await gets (awaitsHere).
  const expressionCovered = new Map(); // unit name -> the statements its steps sit in (the opaque fraction counts each once)
  function opaqueExpression(n, expected = null) {
    const site = expressionSites.get(`${n.getStart(sf)}:${n.getEnd()}`);
    if (!unitEffectful()) fail(n, 'internal: an opaque step in a unit not marked effectful');
    addPrelude('World', 'type World');
    const typed = (v) => ({ ...v, d: letTypeOf(v.sym) ?? dtype(symType(v.sym, v.node), v.node) });
    let reads = freeVars(n, null).map(typed);
    if (broken('async-drop-reads')) reads = reads.filter((v) => !ts.isVariableDeclaration(v.sym?.valueDeclaration ?? {})); // the --break: the step no longer reads the unit's locals
    const sw = stepWrites(checker, n, currentUnit.node); stepWritesMemo.set(n, sw.writes ?? []);
    if (sw.why) fail(n, `opaque: the ${site.rules.join(', ')} step's writes cannot be named: ${sw.why}`); // the lint refused that site already (asyncOpaqueSite); the translator's own guard
    const writes = sw.writes.map((d) => typed({ name: d.name.text, sym: checker.getSymbolAtLocation(d.name), node: d.name }));
    const cells = new Set();
    const w = (x) => { const b = moduleState(checker, x, sf); if (b) cells.add(opaqueText([b], sf)); { const sb = staticCell(x); if (sb) cells.add(opaqueText([sb.decl], sf)); } ts.forEachChild(x, w); };
    w(n);
    const text = opaqueText([n], sf);
    const key = opaqueKey([text, ...reachedFunctions(checker, n).map((f) => opaqueText([f], sf)), ...[...cells].sort()]);
    // its value at the type the place reading it expects (an argument, a declared local): an uninterpreted result is some
    // value of that type, as the real one is (it is assignable there); else at the construct's own type
    let rd; try { rd = dtype(expected ?? typeOf(n), n); } catch { rd = anyType(); }
    const t = valueOperands ? valueName() : `t${tempCount++}_`;
    const step = opaqueForm({ id: `step_${key.slice(0, 16)}`, external, world: WORLD, inputs: reads.map((v) => ({ code: dn(v.name), d: v.d })), outputs: writes.map((v) => ({ name: dn(v.name), d: v.d })), ret: { name: t, d: rd, terminal: true } });
    pending.push(step.line);
    if (faultMode) pending.push(FAULT_CHECK);
    // the certificate row (A5): the span is the finding's own, as written (the step is its node); the step covers the statement it sits in, once per statement
    let st = n; while (st && !ts.isStatement(st)) st = st.parent;
    const seen = expressionCovered.get(currentUnit.name) ?? new Set(); const fresh = !!st && !seen.has(st); if (st) seen.add(st); expressionCovered.set(currentUnit.name, seen);
    const a0 = n.getStart(sf);
    const rows = opaqueRows.get(currentUnit.name) ?? [];
    rows.push(opaqueEntry({ rule: site.rules.join(','), line: lineOf(sf, a0), id: step.name, reads: reads.map((v) => dn(v.name)), writes: ['world', ...writes.map((v) => dn(v.name)), 'result'], construct: 'expression', span: site.span, findings: [site.span], statements: fresh ? 1 : 0 }));
    opaqueRows.set(currentUnit.name, rows);
    return t;
  }
  function opaqueTail(u, fin, ctx) {
    const t = tailOf(u);
    if (!unitEffectful()) fail(t.stmts[0], 'internal: an opaque block in a unit not marked effectful');
    const free = freeVars(t.span, null).map((v) => ({ ...v, d: letTypeOf(v.sym) ?? dtype(symType(v.sym, v.node), v.node) }));
    const tp = thisParamOf(u), readsThis = blockReadsThis(t);
    const usesSelf = readsThis && hasSelf(u) && !tp;
    const inputs = [...(usesSelf ? [{ code: SELF, d: selfType(u) }] : []), ...(tp && readsThis ? [{ code: dn('this'), d: dtype(typeOf(tp.name), tp) }] : []), ...free.map((v) => ({ code: dn(v.name), d: v.d }))];
    const outputs = mutatedOf(u).map((m) => { const pr = u.params.find((p) => ts.isIdentifier(p.name) && p.name.text === m); return { name: dn(m), d: dtype(typeOf(pr.name), pr) }; });
    for (const o of outputs) if (!inputs.some((i) => i.code === o.name)) inputs.push({ code: o.name, d: o.d }); // an output is read too: the step changes it from its value
    const RD = u.isCtor ? 'Unit' : dtype(retType(u), u.node);
    const rt = retType(u);
    const admitsUndefined = (x) => !!(x.flags & (TF.Void | TF.Undefined | TF.Any | TF.Unknown)) || (x.isUnion() && x.types.some(admitsUndefined));
    const returns = t.expression || containsReturn(t.span);
    const terminal = t.expression || (returns && (alwaysLeaves(t.span) || (!u.isCtor && !admitsUndefined(rt))));
    if (returns && !terminal) usesOption = true;
    // the key: the block's tokens, the parameter list (a default may share an argument), the code each statement
    // reaches, and the enclosing function of a callback unit (its captured inputs share what that function made them share)
    const calls = new Set();
    const w = (x) => { if (ts.isCallExpression(x) || ts.isNewExpression(x)) { const name = unitNameOfCall(x); if (name) calls.add(name); } if (ts.isCallExpression(x) && ts.isIdentifier(x.expression) && fns.has(x.expression.text) && originOf(checker, x.expression, sf, currentUnit?.node ?? null).kind === 'unit') calls.add(x.expression.text); ts.forEachChild(x, w); };
    t.stmts.forEach(w);
    let encl = u.fn?.parent; while (encl && !ts.isFunctionLike(encl)) encl = encl.parent;
    const reached = t.stmts.map((n) => { try { return reachOf.keyText(n); } catch { return sf.text; } });
    // the declarations before the block that bind a reference (opaque.mjs prefixDeclaration: a path alias, a fresh
    // literal): their text names the sharing the block starts from
    const prefix = ts.isBlock(u.body) ? [...u.body.statements].slice(0, [...u.body.statements].indexOf(t.stmts[0])).filter((x) => ts.isVariableStatement(x) && !!heapOperation(checker, x)) : [];
    const key = opaqueKey([opaqueText(t.stmts, sf), u.params.map((p) => p.getText(sf)).join(', '), ...(broken('opaque-drop-callees') ? [] : reached), encl ? encl.getText(sf) : '', opaqueText(prefix, sf)]); // LEAN_BREAK=opaque-drop-callees: the reached code leaves the key (tests/break.mjs)
    const calleeTag = [...calls].sort().map((c) => fname(c).replace(new RegExp(`${sfx}$`), '')).join('_');
    const id = `block_opaque_${key}${calleeTag ? '_calls_' + calleeTag : ''}`;
    const step = opaqueForm({ id, external, world: WORLD, inputs, outputs, ret: returns ? { name: 'retb', d: RD, terminal } : null });
    if (calls.size && !broken('opaque-drop-callees')) { const k = [...prelude.keys()].find((x) => x === step.name); if (k && !prelude.get(k).includes('// CALLS:')) prelude.set(k, `${prelude.get(k)}\n// CALLS: ${[...calls].sort().map((c) => fname(c).replace(new RegExp(`${sfx}$`), '')).join(',')}`); }
    const a0 = t.stmts[0].getStart(sf), z0 = t.stmts[t.stmts.length - 1].getEnd();
    const rows = opaqueRows.get(u.name) ?? []; rows.push(opaqueEntry({ rule: t.rules.join(','), line: lineOf(sf, a0), id: step.name, reads: inputs.map((i) => i.code), writes: ['world', ...outputs.map((o) => o.name), ...(returns ? ['result'] : [])], construct: 'block', span: [lineOf(sf, a0), colOf(sf, a0), lineOf(sf, z0), colOf(sf, z0)], findings: opaqueSites.get(u.name).map((g) => g.span ?? [g.line]), statements: statementCount(t.stmts) })); opaqueRows.set(u.name, rows);
    const ret = (code) => (ctx ? ctx.ret(code) : retIn(code));
    let after = !returns ? fin() : terminal ? ret('retb') : `if retb.Some? then\n${indentBlock(wrapLet(ret('retb.value')))}\nelse\n${indentBlock(wrapLet(fin()))}`;
    if (ctx) after = `if ${faultPreds().faulted}(${WORLD}) then\n${indentBlock(wrapLet(ctx.fault()))}\nelse\n${indentBlock(wrapLet(after))}`;
    return `${step.line}\n${after}`;
  }
  // a callback local may shadow the variable that receives the method's result
  function callbackShadows(cb, name) {
    let found = false;
    const w = (n) => { if (found) return; if ((ts.isParameter(n) || ts.isVariableDeclaration(n) || ts.isBindingElement(n) || ts.isFunctionDeclaration(n)) && n.name && ts.isIdentifier(n.name) && n.name.text === name) { found = true; return; } ts.forEachChild(n, w); };
    w(cb); return found;
  }
  function callbackStep(value, top) {
    return capture(() => callbackStepTail(callbackStepValue(value, top), top));
  }
  // the value a callback step supplies, as the method reads it
  function callbackStepValue(value, top) {
    const c = top.collect, method = c.method;
    const predicate = ['filter', 'find', 'findIndex', 'some', 'every'].includes(method);
    const step = c.named && value === c.named.cb ? namedStepCall(c) : null; // a named callback's step: its call, then its value as the method reads it
    return step ? outerParens(predicate ? valueTruth(step.code, dtype(step.type, value)) : convert(step.code, step.type, c.valueType, value)) : value ? outerParens(predicate ? truthy(value) : expr(value, c.valueType)) : (predicate ? 'false' : c.valueD === 'Unit' ? 'Unit' : 'None');
  }
  // a return in a throwing callback's body (read by faultTr): its value's transitions complete first, and a fault among
  // them leaves the loop; a forEach return ends one step
  function faultStep(s, top, ctx) {
    if (!top.collect) {
      let cb = s.parent; while (cb && !ts.isFunctionLike(cb)) cb = cb.parent;
      return jumpRestores(s, cb) + faultEval(() => { if (s.expression && containsEffect(s.expression)) expr(s.expression); return ''; }, () => top.cont(), ctx);
    }
    return faultEval(() => callbackStepValue(s.expression ?? null, top), (code) => callbackStepTail(code, top), ctx);
  }
  // the step after a callback's value: the method's state, then the next element or the exit
  function callbackStepTail(code, top) {
    {
      const c = top.collect, name = dn(c.name), method = c.method;
      if (method === 'map' || method === 'flatMap') return `var ${name}: ${c.d} := ${name} + ${method === 'map' || !c.flatSequence ? `[${code}]` : code};\n${top.cont()}`;
      if (method === 'reduce') return `var ${name} := ${code};\n${top.cont()}`;
      const hit = method === 'every' ? `!(${code})` : code;
      const result = method === 'filter' ? `${name} + [${c.element}]` : method === 'find' ? convert(c.element, c.elementType, c.resultType, c.node) : method === 'findIndex' ? (real ? `(${c.index} as real)` : c.index) : method === 'some' ? 'true' : 'false';
      return `if ${hit} then\n${indentBlock(wrapLet(`var ${name} := ${result};\n${method === 'filter' ? top.cont() : top.brk()}`))}\nelse\n${indentBlock(top.cont())}`;
    }
  }
  function callbackLoop(node, shape, name, resultType, rest, fin, u) {
    const D = dtype(resultType, node), method = shape.method;
    const rt = shape.named ? namedResult(shape) : checker.getSignatureFromDeclaration(shape.cb).getReturnType();
    const valueType = shape.all && checker.getAwaitedType ? checker.getAwaitedType(rt) : rt;
    const valueD = dtype(valueType, shape.cb);
    const collect = { name, node, sym: null, synthetic: true, d: D, method, valueType, valueD, flatSequence: isArrayLike(checker, baseOf(valueType)), elementType: elemType(shape.call.expression.expression), resultType, named: shape.named ? shape : null };
    const fake = fakeForOf(shape.call, shape, collect);
    if (method === 'find') usesOption = true;
    // the receiver is evaluated before reduce's initial value
    const receiver = outerParens(expr(shape.call.expression.expression));
    let init = ['map', 'filter', 'flatMap'].includes(method) ? '[]' : method === 'find' ? missingD(D) : method === 'findIndex' ? (real ? '-1.0' : '-1') : method === 'every' ? 'true' : 'false';
    if (method === 'reduce') init = outerParens(expr(shape.call.arguments[1], resultType));
    fake.__source = receiver;
    let body; const h = capture(() => { body = coreLoop(fake, rest, fin, u); return ''; });
    return `var ${dn(name)}: ${D} := ${init};\n${h.trim() ? h.trim() + '\n' : ''}${body}`;
  }
  function callbackValue(node, shape) {
    if (!core) fail(node, 'effectful callbacks need --core');
    const resultType = shape.all ? checker.getAwaitedType(typeOf(shape.all)) : typeOf(shape.call);
    const name = `cb${tempCount++}_`;
    // stage 5 rank 19: the loop's result leaves the let with every outer cell the callback wrote (a local, an array, a
    // record declared outside it), rebound here; an effectful unit threads the world first. Before, only the collected
    // value left the let and the cells kept their old values.
    const eff = unitEffectful();
    const cells = assignedOutside(shape.cb).filter((m) => !m.synthetic).map((m) => dn(m.name));
    const tuple = (xs) => (xs.length === 1 ? xs[0] : `(${xs.join(', ')})`);
    // a throwing callback's loop exits at its first fault with the state so far; the checkpoint after the hoisted loop
    // routes that fault as the enclosing statement routes a throwing call's (faultEval)
    const faults = loopFaults(shape);
    if (faults && !faultMode && !completionMode) fail(node, 'a throwing callback here has no fault channel; call the array method in a statement of the unit');
    if (faults) loopFault = { route: null };
    const body = capture(() => callbackLoop(node, shape, name, resultType, [], () => tuple([...(eff ? [WORLD] : []), name, ...cells]), currentUnit));
    const t = valueOperands && eff ? valueName() : `t${tempCount++}_`;
    pending.push(`var ${tuple([...(eff ? [WORLD] : []), t, ...cells])} := ${wrapLet(body)};`);
    if ((eff && faultMode) || faults) pending.push(FAULT_CHECK);
    return t;
  }
  function opaqueCompletion(s, next, u, ctx) {
    const { line, returns, terminal, jumps, jumpName } = opaqueStep(s, u);
    let after = terminal ? ctx.ret('retb') : returns ? `if retb.Some? then\n${indentBlock(wrapLet(ctx.ret('retb.value')))}\nelse\n${indentBlock(wrapLet(next()))}` : next();
    if (jumps.length) after = `if ${jumpName} != 0 then\n${indentBlock(wrapLet(dispatchJump(jumpName, jumps)))}\nelse\n${indentBlock(wrapLet(after))}`;
    return `${line}\nif ${faultPreds().faulted}(${WORLD}) then\n${indentBlock(wrapLet(ctx.fault()))}\nelse\n${indentBlock(wrapLet(after))}`;
  }
  // suspended programs and opaque tails include their same-file dependencies in their identity
  function iteratorProgram(node) {
    const seen = new Set([node]), texts = [node.getText(sf)];
    const walk = (n) => {
      if (ts.isPropertyAccessExpression(n)) {
        for (const decl of checker.getSymbolAtLocation(n.name)?.declarations ?? []) {
          if ((ts.isGetAccessorDeclaration(decl) || ts.isSetAccessorDeclaration(decl)) && decl.getSourceFile() === sf && !seen.has(decl)) { seen.add(decl); texts.push(decl.getText(sf)); ts.forEachChild(decl, walk); }
        }
      }
      if (ts.isIdentifier(n)) {
        const o = originOf(checker, n, sf, currentUnit?.node ?? null);
        let decl = ['unit', 'module', 'module-mutable'].includes(o.kind) ? o.decl : null;
        if (o.kind === 'import') { decl = checker.getSymbolAtLocation(n)?.declarations?.[0]; while (decl?.parent && !ts.isImportDeclaration(decl) && !ts.isImportEqualsDeclaration(decl)) decl = decl.parent; }
        if (decl && decl.getSourceFile() === sf && !seen.has(decl)) { seen.add(decl); texts.push(decl.getText(sf)); ts.forEachChild(decl, walk); }
        // a dynamic module initializer can refer to any declaration through source text
        if (['eval', 'Function', 'Reflect', 'Proxy'].includes(n.text) && o.kind === 'global') texts.push(sf.text);
      }
      ts.forEachChild(n, walk);
    };
    walk(node);
    return createHash('sha256').update(texts.join('\n')).digest('hex');
  }
  function emitAsyncGenerator(u) {
    addPrelude('World', 'type World');
    const sp = sigParams(u), D = dtype(retType(u), u.node);
    const self = hasSelf(u) ? [`${SELF}: ${selfType(u)}`] : [];
    const params = [...self, ...(sp.text ? [sp.text] : [])];
    const names = [...(self.length ? [SELF] : []), ...u.params.map((p, i) => ts.isIdentifier(p.name) ? dn(p.name.text) : `arg${i}_`)];
    const types = [...(self.length ? [selfType(u)] : []), ...u.params.map((p) => dtype(typeOf(p.name), p))];
    const create = external(`async_generator_${iteratorProgram(u.node)}`, ['World', ...types], `(World, ${D})`);
    const tp = unitTParams().length ? `<${unitTParams().map((p) => `${p}(==)`).join(', ')}>` : '';
    chunks.push(`function ${fname(u.name)}${tp}(${[`${WORLD}: World`, ...params].join(', ')}): (World, ${D})\n{\n${indentBlock([...sp.lets, `${create}(${[WORLD, ...names].join(', ')})`].join('\n'))}\n}`);
  }
  // one next transition precedes each consumer step; fuel exhaustion abstracts the remaining loop
  function asyncIteratorLoop(s, rest, fin, u) {
    const id = loopCount++, hn = `${curUnitName()}_loop${id}${sfx}`;
    const fresh = (base) => { let name = base; while (new RegExp(`\\b${name}\\b`).test(sf.text)) name += '_'; return name; };
    const iter = fresh(`iter${id}_`), remaining = fresh(`remaining${id}_`), answer = fresh(`next${id}_`);
    const M = assignedOutside(s).map((m) => m.synthetic ? m : { ...m, d: letTypeOf(m.sym) ?? dtype(symType(m.sym, m.node), m.node) });
    const free = freeVars(s, s.expression).filter((v) => !M.some((m) => m.name === v.name)).map((v) => ({ ...v, d: letTypeOf(v.sym) ?? dtype(symType(v.sym, v.node), v.node) }));
    if (hasSelf(u)) free.unshift({ name: SELF, d: selfType(u) });
    if (fuelInScope()) free.unshift({ name: FUEL, d: 'nat' }); // the unit's fuel, as in coreLoop
    const vars = [...free, ...M], names = vars.map((v) => dn(v.name));
    const state = () => tupleOf(M.map((v) => dn(v.name)));
    const result = M.length === 1 ? M[0].d : `(${M.map((v) => v.d).join(', ')})`;
    const x = s.initializer.declarations[0].name, T = dtype(typeOf(x), x);
    const IT = addPrelude('AsyncIteratorState', 'type AsyncIteratorState');
    const source = expr(s.expression), SD = dtype(typeOf(s.expression), s.expression);
    const opened = hoist(`${external('async_iterator_open', ['World', SD], `(World, ${IT})`)}(${WORLD}, ${source})`, IT);
    usesOption = true;
    const nextOp = external(`async_iterator_next_${mangle(T)}`, ['World', IT], `(World, Option<${T}>)`);
    const tail = external(`async_iterator_tail_${iteratorProgram(s)}`, [IT, ...vars.map((v) => v.d)], result);
    const next = () => `${hn}(${iter}, ${remaining} - 1, ${names.join(', ')})`;
    loopCtx.push({ cont: next, brk: state, ret: () => fail(s, 'async iterator abrupt completion needs an opaque loop') });
    let step;
    try { step = tr(sflatten(s.statement), next, u); } finally { loopCtx.pop(); }
    coreHelpers.push(`function ${hn}${tclause([...vars.map((v) => v.d), T])}(${iter}: ${IT}, ${remaining}: nat, ${vars.map((v) => `${dn(v.name)}: ${v.d}`).join(', ')}): ${result}
${fuelInScope() ? `  requires ${FUEL} > 0\n  decreases ${FUEL}, ${remaining}` : `  decreases ${remaining}`}
{
${indentBlock(`if ${remaining} == 0 then ${tail}(${iter}, ${names.join(', ')}) else
  (var (${WORLD}, ${answer}) := ${nextOp}(${WORLD}, ${iter});
   if ${answer}.None? then ${state()} else
${indentBlock(wrapLet(`var ${dn(x.text)}: ${T} := ${answer}.value;\n${step}`), 2)})`)}
}`);
    const fuel = `${external('async_iterator_fuel', [], 'nat')}()`;
    return `var ${state()} := ${hn}(${opened}, ${fuel}, ${names.join(', ')});\n${tr(rest, fin, u)}`;
  }
  // a for-of over an array whose body is only guards (`if (c) continue;`, or `if (p) { ... }` around the rest), const
  // declarations and one final `acc.push(v)` into a local array that nothing else in the body reads or writes is a
  // filter and a map (ECMA-262 23.1.3.8 and 23.1.3.21 visit the elements in order, as the loop does): acc + Map(Filter
  // (xs, p), f), the reading `xs.filter(p).map(f)` gets, so a loop and its chain take one vocabulary. Every expression is
  // pure (no effect, no throw, nothing hoisted), and a name a guard narrows keeps its declared type at every use (the
  // map's callback does not see the guard). Anything else keeps its loop helper. Returns the binding line, or null.
  function guardPushLoop(s, u) {
    if (s.kind !== K.ForOfStatement || s.awaitModifier || s.__collect || s.__named || (s.parent && ts.isLabeledStatement(s.parent))) return null;
    const viaForEach = !!s.__forEach;
    if (viaForEach && (!s.__callback || s.__callback.method || s.__callback.call?.expression?.name?.text !== 'forEach' || s.__callback.cb.parameters.length !== 1 || s.__callback.cb.parameters[0].initializer || s.__callback.cb.parameters[0].dotDotDotToken)) return null;
    const list = s.initializer;
    if (!list || !ts.isVariableDeclarationList(list) && list.kind !== K.VariableDeclarationList) return null;
    if (!(list.flags & ts.NodeFlags.Const) || list.declarations.length !== 1) return null;
    const x = list.declarations[0].name;
    if (!ts.isIdentifier(x) && !ts.isObjectBindingPattern(x) && !ts.isArrayBindingPattern(x)) return null;
    const itT = baseOf(typeOf(s.expression));
    if (!checker.isArrayType(itT) || isAny(itT) || filterProvenance(s.expression)) return null;
    const body = s.statement;
    if (containsEffect(body) || mayThrowInside(body)) return null;
    const jump = (st) => { const one = ts.isBlock(st) && st.statements.length === 1 ? st.statements[0] : st; return viaForEach ? ts.isReturnStatement(one) && !one.expression : ts.isContinueStatement(one) && !one.label; };
    // body := (const | if (c) jump)* (push | if (p) { body })
    const items = [];
    const parse = (stmts) => {
      for (let i = 0; i < stmts.length; i++) {
        const st = stmts[i], last = i === stmts.length - 1;
        if (ts.isVariableStatement(st)) {
          if (!(st.declarationList.flags & ts.NodeFlags.Const) || !st.declarationList.declarations.every((d) => ts.isIdentifier(d.name) && d.initializer)) return false;
          for (const d of st.declarationList.declarations) items.push({ kind: 'let', d });
        } else if (ts.isIfStatement(st) && !st.elseStatement && jump(st.thenStatement)) items.push({ kind: 'cond', c: st.expression, negate: true });
        else if (ts.isIfStatement(st) && !st.elseStatement && last) { items.push({ kind: 'cond', c: st.expression, negate: false }); if (!parse(flatten(st.thenStatement))) return false; }
        else if (ts.isExpressionStatement(st) && last) {
          const e = unparen(st.expression);
          if (!ts.isCallExpression(e) || !ts.isPropertyAccessExpression(e.expression) || e.expression.name.text !== 'push' || !ts.isIdentifier(e.expression.expression) || e.arguments.length !== 1 || ts.isSpreadElement(e.arguments[0])) return false;
          items.push({ kind: 'push', acc: e.expression.expression, arg: e.arguments[0] });
        } else return false;
      }
      return true;
    };
    if (!parse(flatten(body)) || items.filter((it) => it.kind === 'push').length !== 1 || items[items.length - 1].kind !== 'push') return null;
    const push = items[items.length - 1];
    const accSym = checker.getSymbolAtLocation(push.acc);
    const accDecl = accSym?.valueDeclaration;
    if (!accDecl || !ts.isVariableDeclaration(accDecl) || insideNode(accDecl, s) || !insideNode(accDecl, u.fn)) return null;
    const M = assignedOutside(s);
    if (M.length !== 1 || M[0].synthetic || M[0].sym !== accSym) return null;
    // the accumulator is only pushed: no other read of it in the body; no element access or non-null assertion (the map's
    // callback runs without the guard's facts, so an expression partial outside them is not read here)
    let clean = true;
    const scan = (n) => { if (!clean) return; if (ts.isIdentifier(n) && n !== push.acc && checker.getSymbolAtLocation(n) === accSym) clean = false; if (ts.isElementAccessExpression(n) || ts.isNonNullExpression(n) || n.questionDotToken || n.kind === K.ThisKeyword) clean = false; ts.forEachChild(n, scan); };
    scan(body);
    if (!clean) return null;
    // a name a guard or a declaration mentions may be narrowed by the guards: every later use keeps its declared type
    const mentioned = new Set();
    const refSym = (n) => (n.parent && ts.isShorthandPropertyAssignment(n.parent) && n.parent.name === n ? checker.getShorthandAssignmentValueSymbol(n.parent) : checker.getSymbolAtLocation(n));
    const note = (n) => { if (ts.isIdentifier(n)) { const sy = refSym(n); if (sy) mentioned.add(sy); } ts.forEachChild(n, note); };
    for (const it of items) if (it.kind === 'cond') note(it.c); else if (it.kind === 'let') note(it.d.initializer);
    const show = (t) => checker.typeToString(t, undefined, ts.TypeFormatFlags.NoTruncation);
    const rootOf = (n) => { while (ts.isPropertyAccessExpression(n)) n = n.expression; return n; };
    let unnarrowed = true;
    const check = (n) => {
      if (!unnarrowed) return;
      if (ts.isPropertyAccessExpression(n)) {
        const r = rootOf(n);
        if (ts.isIdentifier(r) && mentioned.has(refSym(r))) {
          const pt = checker.getTypeOfPropertyOfType(checker.getApparentType(typeOf(n.expression)), n.name.text);
          if (!pt || show(pt) !== show(typeOf(n))) { unnarrowed = false; return; }
        }
        check(n.expression); return; // the property name is not a reference
      }
      if (ts.isIdentifier(n)) {
        const sy = refSym(n);
        if (sy && mentioned.has(sy) && show(checker.getTypeOfSymbolAtLocation(sy, u.fn)) !== show(typeOf(n))) unnarrowed = false;
        return;
      }
      ts.forEachChild(n, check);
    };
    for (const it of items) check(it.kind === 'cond' ? it.c : it.kind === 'let' ? it.d.initializer : it.arg);
    if (!unnarrowed) return null;
    const T = ts.isIdentifier(x) && x.__type ? dtype(x.__type, s.expression) : dtype(typeOf(x), x);
    const accT = baseOf(typeOf(push.acc));
    if (!checker.isArrayType(accT)) return null;
    const B = dtype(checker.getTypeArguments(accT)[0], push.acc);
    const accD = letTypeOf(accSym) ?? dtype(symType(accSym, push.acc), push.acc);
    if (accD !== `seq<${B}>`) return null;
    if ([T, B].some((d) => d.startsWith('(') || d.includes('->'))) return null; // the prelude's `A -> bool` reads a tuple element as two parameters
    const id = loopCount++; // the loop's number is taken, so a later loop's helper keeps its name
    const parts = captureParts(() => {
      const src = s.__source ?? outerParens(expr(s.expression));
      const el = ts.isIdentifier(x) ? dn(x.text) : 'pp0_';
      const binds = ts.isIdentifier(x) ? '' : `${destructure(x, el, typeOf(x)).join(' ')} `;
      const letOf = (d) => `var ${dn(d.name.text)}: ${dtype(typeOf(d.name), d)} := ${outerParens(expr(d.initializer, typeOf(d.name)))};`;
      // the predicate: the conditions in order, each with the declarations before it in scope
      const predOf = (from) => {
        const k = items.findIndex((it, j) => j >= from && it.kind === 'cond');
        if (k < 0) return null;
        const lets = items.slice(from, k).filter((it) => it.kind === 'let').map((it) => letOf(it.d));
        const c = items[k].negate ? `!(${outerParens(truthy(items[k].c))})` : outerParens(truthy(items[k].c));
        const more = predOf(k + 1);
        const here = more ? `${c} && (${more})` : c;
        return lets.length ? `${lets.join(' ')} ${here}` : here;
      };
      const pred = predOf(0);
      const lets = items.filter((it) => it.kind === 'let').map((it) => letOf(it.d));
      const value = convertToD(expr(push.arg), typeOf(push.arg), B, push.arg);
      const identity = !lets.length && ts.isIdentifier(x) && value === el && T === B;
      const lam = (b) => `((${el}: ${ts.isIdentifier(x) ? T : dtype(typeOf(x), x)}) => ${binds || lets.length ? `(${binds}${b})` : b})`;
      let code = src;
      if (pred) code = `${helper('Filter', [T])}(${code}, ${lam(pred)})`;
      if (!identity) code = `${helper('Map', [T, B])}(${code}, ${lam(`${lets.length ? lets.join(' ') + ' ' : ''}${outerParens(value)}`)})`;
      return code;
    });
    if (parts.lines.length) { loopCount = id; return null; } // a hoisted transition: not pure here; the helper reads it
    return `var ${dn(push.acc.text)} := ${dn(push.acc.text)} + ${parts.text};`;
  }
  function coreLoop(s, rest, fin, u) {
    // a throwing callback's loop: its body read by faultTr, a fault leaving the helper with the state so far; a loop
    // whose callback throws and that no fault route reached stays untranslated (its fault would be lost)
    const lf = s.__forEach ? s.__faults ?? null : null;
    if (s.__forEach && !lf && (s.__callback || s.__named) && loopFaults(s.__callback ?? s.__named)) fail(s, 'a throwing callback here has no fault channel; call the array method in a statement of the unit');
    if (s.awaitModifier) return asyncIteratorLoop(s, rest, fin, u);
    { const gp = !lf && guardPushLoop(s, u); if (gp) return `${gp}\n${tr(rest, fin, u)}`; }
    const id = loopCount++;
    const jumps = escapingLabels(s);
    const returns = !s.__forEach && containsReturn(s); // a return inside a forEach callback ends one step, never the function
    const hoisted = initDecls(s);
    const M = assignedOutside(s, hoisted).map((m) => (m.synthetic ? m : { ...m, d: letTypeOf(m.sym) ?? dtype(symType(m.sym, m.node), m.node) }));
    if (lf && unitEffectful() && !M.some((m) => m.name === WORLD)) M.unshift({ name: WORLD, sym: null, node: s, synthetic: true, d: 'World' }); // a throw in the body raises on the world the loop then carries
    if (!M.length && !returns && !jumps.length) return tr(rest, fin, u);
    if (ts.isForStatement(s) && !emptyFor(s) && ((s.condition && containsEffect(s.condition)) || (s.incrementor && containsEffect(s.incrementor)))) fail(s, 'an effect in a for header'); // a general for may lack either
    const RD = u.isCtor ? 'Unit' : dtype(retType(u), s);
    if (returns) usesOption = true;
    const isIn = ts.isForInStatement(s); const isOf = ts.isForOfStatement(s) || isIn, isFor = ts.isForStatement(s) && !emptyFor(s) && !generalFor(s); // `for (k in o)` is a for-of over the keys of o; a general for takes the while reading
    const userHints = [...hintsOf(sf, s).invariants, ...invariants.filter((x) => x.loop === null || x.loop === id).map((x) => x.expr)];
    const hintWords = new Set(userHints.flatMap((h) => h.match(/[A-Za-z_]\w*/g) ?? []));
    const inScopeVars = [];
    const scan = (x) => {
      if (ts.isParameter(x) || ts.isVariableDeclaration(x) || ts.isBindingElement(x)) {
        if (ts.isIdentifier(x.name) && x.end <= s.pos && !insideNode(x, s)) inScopeVars.push({ name: x.name.text, sym: checker.getSymbolAtLocation(x.name), node: x.name });
      }
      ts.forEachChild(x, scan);
    };
    scan(u.fn);
    const free = freeVars(s, isOf ? s.expression : null, hoisted);
    const entriesLoop = dictEntriesLoop(s); // the values are read from the dictionary itself, a const parameter of the helper
    if (entriesLoop && !free.some((f) => f.name === entriesLoop.X.text)) free.push({ name: entriesLoop.X.text, sym: entriesLoop.sym, node: entriesLoop.X });
    for (const v of inScopeVars) if (hintWords.has(v.name) && !free.some((f) => f.name === v.name)) free.push(v);
    const freeTyped = free.filter((v) => !M.some((m) => m.name === v.name)).map((v) => ({ ...v, d: letTypeOf(v.sym) ?? dtype(symType(v.sym, v.node), v.node) }));
    free.length = 0; free.push(...freeTyped);
    const hn = `${curUnitName()}_loop${id}${sfx}`;
    const mNames = M.map((m) => dn(m.name));
    const retName = `ret${id}`;
    const jumpName = `jump${id}`;
    // an async unit's loop that awaits: a rejection leaves it (awaitLeaves: each awaited statement of the body exits on the
    // fault, an awaited condition ends the loop) with its flag set, and the code after it tests the flag first (below):
    // the flag, not the world, so a path that awaited nothing never reads the world the loop was entered with; a loop the
    // forEach lowering made routes its faults itself (lf)
    const faultExit = !!u?.isAsync && !s.__forEach && !broken('async-loop-exit') && awaitsHere(s) && M.some((m) => m.name === WORLD);
    const condAwaits = (ts.isWhileStatement(s) || ts.isDoStatement(s)) ? awaitsHere(s.expression) : ts.isForStatement(s) && !!s.condition && awaitsHere(s.condition);
    const faultName = `fault${id}`;
    const outNames = [...(jumps.length ? [jumpName] : []), ...(returns ? [retName] : []), ...(faultExit ? [faultName] : []), ...mNames]; // what the helper returns
    let loopUsesSelf = false; { const w = (x) => { if (x.kind === K.ThisKeyword) loopUsesSelf = true; if (!loopUsesSelf) ts.forEachChild(x, w); }; w(s); }
    // a loop of a unit on a recursive cycle takes the unit's fuel as a const parameter: a recursive call in its body
    // passes it decremented as the unit itself does, and the helper decreases the fuel first, then its own measure
    const fuelled = fuelInScope();
    // a free function's declared receiver read in the loop is a const operand of the helper, as `self` is in a method; written there, it is loop state already
    const selfIn = loopUsesSelf && (!!classOf(u) || !!literalOf(u) || (!!thisParamOf(u) && !M.some((m) => m.name === 'this') && !free.some((v) => v.name === 'this')));
    const constParams = [...(fuelled ? [`${FUEL}: nat`] : []), ...(selfIn ? [`${selfValue(u)}: ${selfType(u)}`] : []), ...free.map((v) => `${dn(v.name)}: ${v.d}`)];
    const stateParams = M.map((m) => `${dn(m.name)}: ${m.d}`);
    const constArgs = [...(fuelled ? [FUEL] : []), ...(selfIn ? [selfValue(u)] : []), ...free.map((v) => dn(v.name))];
    const requiresL = fuelled ? [`${FUEL} > 0`] : [];
    // a captured value that may be absent, read inside the loop only where a guard before the loop narrowed it present
    // (every read of it in the loop has the narrowed type): the helper requires it present, the caller proves it
    for (const v of free) {
      if (!v.sym || !(v.d.startsWith('Option<') || v.d.startsWith('Nullish<'))) continue;
      const refs = []; const w = (x) => { if (ts.isIdentifier(x) && (x.parent && ts.isShorthandPropertyAssignment(x.parent) && x.parent.name === x ? checker.getShorthandAssignmentValueSymbol(x.parent) : checker.getSymbolAtLocation(x)) === v.sym) refs.push(x); ts.forEachChild(x, w); }; w(s);
      if (refs.length && refs.every((r) => { const t = typeOf(r); return !isOptional(t) && !isNullish(t) && !bothAbsent(t); })) requiresL.push(`${dn(v.name)}.Some?`);
    }
    let lead = [], leadArgsNext = [], leadArgsFirst = [], exit, bind = '', decreases, factsIn = new Set();
    let conditionLines = [];
    let lp = null;
    if (isOf) {
      const x = s.initializer.declarations[0].name;
      const itT = baseOf(typeOf(s.expression));
      let T, src;
      if (entriesLoop) { T = 'string'; src = member(expr(entriesLoop.X), 'keys'); } // the for-in's keys
      else if (isIn && dictCarrier(s.expression)) { T = 'string'; src = member(expr(s.expression), 'keys'); } // 14.7.5.9 EnumerateObjectProperties on a dictionary: its own keys in property order (a plain object's prototype has no enumerable key)
      else if (isIn && !forInKeyOrder(checker, s.expression, u.fn)) fail(s.expression, 'key-order: a for-in over an object whose key order the function does not fix (a parameter, a spread, a class instance, an any value)'); // the record datatype forgets creation order: two orders would read alike
      else if (isIn && forInKeyOrder(checker, s.expression, u.fn).keys) { // 14.7.5.9 over a literal the function makes: its keys in property order (10.1.11), array indexes ascending, then creation order
        const { keys } = forInKeyOrder(checker, s.expression, u.fn); T = 'string';
        const list = `[${keys.map(strEsc).join(', ')}]`;
        src = ts.isIdentifier(unparen(s.expression)) ? list : `(var lit${id}_ := ${expr(s.expression)}; ${list})`; // a literal in the header is still evaluated
      }
      else if (isIn) { const D = isAny(itT) ? anyType() : dtype(itT, s); T = 'string'; src = `${external('Object_keys', [D], 'seq<string>')}(${expr(s.expression)})`; } // the keys of the object, an uninterpreted sequence of the value (JavaScript's insertion order is a fact of the value)
      else if (isAny(itT)) { T = anyType(); src = seqOf(s.expression); }
      else if (collectionIterator(s.expression)) { T = collectionIterator(s.expression).elem(s); src = seqOf(s.expression); } // `for (const k of m.keys())`: the carrier's sequence
      else if (isRecordish(itT)) { T = dtype(typeOf(x), x); const IT = dtype(itT, s); src = `${external(`${mangle(IT)}_to_seq`, [IT], `seq<${T}>`)}(${expr(s.expression)})`; }
      else if (itT.flags & TF.StringLike) { T = 'string'; src = `${helper('Map', ['char', 'string'])}(${expr(s.expression)}, ((c: char) => [c]))`; }
      else if (isSetT(itT)) { T = dtype(checker.getTypeArguments(itT)[0], s); src = seqOf(s.expression); }
      else if (isMapT(itT)) { const [kt, vt] = checker.getTypeArguments(itT); const Kd = dtype(kt, s), Vd = dtype(vt, s); T = `(${Kd}, ${Vd})`; src = seqOf(s.expression); } // 24.1.3.12: a Map iterates its entries in insertion order
      else { T = x.__type ? dtype(x.__type, s.expression) : dtype(typeOf(x), x); src = s.__source ?? outerParens(expr(s.expression)); }
      const sq = `seq${id}`, ix = `idx${id}`;
      lead = [`${sq}: seq<${T}>`, `${ix}: int`];
      leadArgsNext = [sq, `${ix} + 1`];
      leadArgsFirst = [s.__source ?? src, '0'];
      requiresL.push(`0 <= ${ix} <= |${sq}|`);
      const cb = filterProvenance(s.expression);
      if (cb) requiresL.push(`forall k :: 0 <= k < |${sq}| ==> ${lambda(cb, 1)}(${sq}[k])`);
      exit = `${ix} >= |${sq}|`;
      bind = ts.isIdentifier(x) ? `var ${dn(x.text)}: ${T} := ${sq}[${ix}];\n` : destructure(x, `${sq}[${ix}]`, typeOf(x)).join('\n') + '\n';
      if (entriesLoop) { const K = dn(entriesLoop.k.text), M = `${dn(entriesLoop.X.text)}.m`; bind = `var ${K}: string := ${sq}[${ix}];\nvar ${dn(entriesLoop.v.text)}: ${entriesLoop.V} := if ${K} in ${M} then ${M}[${K}] else ${unownedRead(K, entriesLoop.V, s)};\n`; } // the binding a for-in body writes as \`const v = d[k]\`
      decreases = `|${sq}| - ${ix}`;
      if (s.__callback?.method === 'reduce') bind += `var ${dn(s.__callback.cb.parameters[0].name.text)} := ${dn(s.__collect.name)};\n`;
      else if (s.__callback?.cb.parameters.length === 2) bind += `var ${dn(s.__callback.cb.parameters[1].name.text)} := ${real ? `(${ix} as real)` : ix};\n`;
      factsIn = elementFacts(s);
    } else if (isFor) {
      lp = forParts(s);
      lead = [`${dn(lp.i)}: int`];
      leadArgsNext = [`${dn(lp.i)} ${lp.down ? '-' : '+'} ${lp.step}`];
      leadArgsFirst = [lp.start];
      if (real) intVars.add(lp.i);
      const cond = forCond(lp);
      exit = `!(${cond})`;
      decreases = forDecreases(lp, cond);
      if (ts.isNumericLiteral(s.initializer.declarations[0].initializer)) { factsIn = new Set([lp.i]); if (!lp.down && !real) requiresL.push(`${dn(lp.i)} >= ${lp.start}`); }
    } else {
      const h = hintsOf(sf, s), bound = derivedBound(s);
      const condE = ts.isForStatement(s) ? s.condition : s.expression;
      if (bound && generalFor(s) && !bound.down && !real) { const d0 = [...hoisted].find((d) => ts.isIdentifier(d.name) && d.name.text === bound.counter.text); if (d0?.initializer && ts.isNumericLiteral(d0.initializer)) requiresL.push(`${dn(bound.counter.text)} >= ${d0.initializer.text}`); } // a counter started at a literal never falls below it (as the counted form's lead parameter)
      const condition = captureParts(() => bound ? `${dn(bound.counter.text)} ${bound.op} ${outerParens(expr(bound.limit))}` : (emptyFor(s) || !condE) ? 'true' : truthy(condE));
      conditionLines = condition.lines;
      const cond = outerParens(condition.text);
      exit = `!(${cond})`;
      decreases = h.decreases ?? (bound ? `if ${cond} then ${bound.down ? `${dn(bound.counter.text)} - ${outerParens(expr(bound.limit))}` : `${outerParens(expr(bound.limit))} - ${dn(bound.counter.text)}`} + 1 else 0` : fail(s, 'while needs `// @decreases <expr>`'));
      if (ts.isDoStatement(s)) {
        lead = [`first${id}: bool`]; leadArgsFirst = ['true']; leadArgsNext = ['false'];
        if (conditionLines.length) {
          const stop = `stop${id}`;
          conditionLines = [`var ${tupleOf([...mNames, stop])} := if first${id} then ${tupleOf([...mNames, 'false'])} else ${wrapLet([...conditionLines, tupleOf([...mNames, exit])].join('\n'))};`];
          exit = stop;
        } else exit = `!first${id} && (${exit})`;
        decreases = `(if first${id} then 1 else 0), ${decreases}`;
      }
    }
    if (faultExit && condAwaits) exit = `${faultPreds().faulted}(${WORLD}) || (${exit})`; // the awaited condition rejected: the loop ends, flagged
    const next = () => `${hn}(${[...leadArgsNext, ...constArgs, ...mNames].join(', ')})`;
    const completed = (jump = '0', ret = 'None', flt = 'false') => tupleOf([...(jumps.length ? [jump] : []), ...(returns ? [ret] : []), ...(faultExit ? [flt] : []), ...mNames]);
    const exitVal = () => completed();
    const stepStmts = generalFor(s) && s.incrementor ? [forStep(s)] : [];
    loopCtx.push({ label: labelId(s), faultExit, faultBrk: () => completed('0', 'None', 'true'), jump: (code) => jumps.length ? completed(code) : fail(s, 'a labelled exit lacks its completion channel'), cont: stepStmts.length ? () => tr(stepStmts, next, u) : next, brk: exitVal, forEach: !!s.__forEach, collect: s.__collect ? { ...s.__collect, element: ts.isIdentifier(s.initializer.declarations[0].name) ? dn(s.initializer.declarations[0].name.text) : `seq${id}[idx${id}]`, index: `idx${id}` } : null, ret: (code) => (returns ? completed('0', `Some(${code})`) : fail(s, 'internal: return in a loop without the return shape')) });
    let bodyE;
    const fctx = lf ? { fault: () => exitVal(), check: false } : null;
    const savedRet = opaqueRet;
    if (fctx) {
      const top = loopCtx[loopCtx.length - 1], c = top.collect;
      fctx.step = (r) => faultStep(r, top, fctx);
      // an opaque block of the body that returns: its value is the callback's, as the method reads it
      fctx.ret = (code) => (!c ? top.cont() : callbackStepTail(['filter', 'find', 'findIndex', 'some', 'every'].includes(c.method) ? outerParens(valueTruth(code, c.valueD)) : code, top));
      opaqueRet = c ? c.valueD : 'Unit';
    }
    try { const bodyList = derivedBound(s)?.body ? (ts.isBlock(s.statement) ? scopedList(s.statement, derivedBound(s).body) : derivedBound(s).body) : [...sflatten(s.statement), ...stepStmts]; const bodyFin = s.__collect ? () => callbackStep(null, loopCtx[loopCtx.length - 1]) : next; bodyE = fctx ? faultTr(bodyList, bodyFin, u, fctx) : tr(bodyList, bodyFin, u); } finally { loopCtx.pop(); opaqueRet = savedRet; } // the step is the body's last statement; only `continue` runs it through loopCtx.cont
    const params = [...lead, ...constParams, ...stateParams];
    const selfArgs = [...lead.map((p) => p.split(':')[0]), ...constArgs, ...mNames];
    const callS = `${hn}(${selfArgs.join(', ')})`;
    const outTypes = [...(jumps.length ? ['int'] : []), ...(returns ? [`Option<${RD}>`] : []), ...(faultExit ? ['bool'] : []), ...M.map((m) => m.d)];
    const resT = outTypes.length === 1 ? outTypes[0] : `(${outTypes.join(', ')})`;
    const hints = [...userHints];
    for (const m of M) {
      if ((m.d === 'int' || m.d === 'real' || m.d === 'BigInt') && keepsNonneg(m.name, s.statement, factsIn)) hints.push(`${dn(m.name)} >= ${m.d === 'real' ? '0.0' : '0'}`);
    }
    const exitFact = !faultExit && !isOf && !isFor && !returns && !conditionLines.length && !jumps.length && !ts.isDoStatement(s) && !(derivedBound(s)?.body ?? [s.statement]).some((b) => escapingLabels(b).length > 0) ? [`  ensures (var ${tupleOf(outNames)} := ${callS}; ${exit})`] : [];
    const specs = [...requiresL.map((r) => `  requires ${r}`),
      ...hints.map((h) => `  ensures (${h}) ==> (var ${tupleOf(outNames)} := ${callS}; ${h})`),
      ...exitFact,
      `  decreases ${fuelled ? `${FUEL}, ` : ''}${decreases}`];
    coreHelpers.push([`function ${hn}${tclause([...params, resT])}(${params.join(', ')}): ${resT}`, ...specs, '{',
      indentBlock(`${conditionLines.length ? conditionLines.join('\n') + '\n' : ''}if ${exit} then ${faultExit && condAwaits ? completed('0', 'None', `${faultPreds().faulted}(${WORLD})`) : exitVal()}\nelse\n${indentBlock(wrapLet(bind + bodyE))}`), '}'].join('\n'));
    if (isFor && real) intVars.delete(lp.i);
    const first = `${hn}(${[...leadArgsFirst, ...constArgs, ...mNames].join(', ')})`;
    let after = tr(rest, fin, u);
    if (faultExit && (!loopCtx.length || loopCtx[loopCtx.length - 1].faultExit)) after = `if ${faultName} then\n${indentBlock(wrapLet(asyncExit(u)))}\nelse\n${indentBlock(wrapLet(after))}`; // the loop left at a rejection: the enclosing loop's exit, or the unit's rejected promise
    if (lf?.route) after = `if ${faultPreds().faulted}(${WORLD}) then\n${indentBlock(wrapLet(lf.route()))}\nelse\n${indentBlock(wrapLet(after))}`; // the loop left at a fault: the enclosing fault path
    if (returns) after = `if ${retName}.Some? then\n${indentBlock(retIn(`${retName}.value`))}\nelse\n${indentBlock(wrapLet(after))}`;
    if (jumps.length) after = `if ${jumpName} != 0 then\n${indentBlock(wrapLet(dispatchJump(jumpName, jumps)))}\nelse\n${indentBlock(wrapLet(after))}`;
    return `var ${tupleOf(outNames)} := ${first};\n${after}`;
  }

  // special-producing arithmetic keeps its entire observer opaque, including same-file callers
  const numericOpaque = new Set(), numericDeps = new Map(), numericSources = new Map(), absentOpaque = new Set();
  const unitByDecl = analyze('declarations', () => new Map([...fns.values()].flatMap((u) => [[u.fn, u], [u.node, u]])));
  const finiteLiteral = (n) => {
    while (ts.isParenthesizedExpression(n)) n = n.expression;
    if (ts.isNumericLiteral(n)) return Number(n.text);
    if (ts.isPrefixUnaryExpression(n) && [K.MinusToken, K.PlusToken].includes(n.operator)) { const v = finiteLiteral(n.operand); return v === null ? null : n.operator === K.MinusToken ? -v : v; }
    return null;
  };
  // the text of a node with every infinity spelling written one way (`Infinity`, `Number.POSITIVE_INFINITY`, `-Infinity`,
  // `Number.NEGATIVE_INFINITY`): the opaque key of a unit names the value, so the spellings of one value are one function
  function infinityText(node, current) {
    const from = node.getStart(sf), edits = [];
    const walk = (n) => {
      const sign = ts.isTypeNode(n) ? 0 : infinitySign(checker, n, sf, current);
      if (sign) { edits.push([n.getStart(sf) - from, n.end - from, sign > 0 ? 'Number.POSITIVE_INFINITY' : 'Number.NEGATIVE_INFINITY']); return; }
      ts.forEachChild(n, walk);
    };
    walk(node);
    let text = node.getText(sf);
    for (const [a, b, t] of edits.reverse()) text = text.slice(0, a) + t + text.slice(b);
    return text;
  }
  for (const u of order) {
    const deps = new Set(); numericDeps.set(u.name, deps);
    const sources = new Set(), seen = new Set(); numericSources.set(u.name, sources);
    const scan = (n) => {
      if (ts.isTypeNode(n) || seen.has(n)) return;
      // a numeric literal in a template is rendered directly as its JavaScript string
      if (ts.isTemplateSpan(n) && finiteLiteral(n.expression) !== null) return;
      seen.add(n);
      // high-resolution clock observers need reals or a source-sensitive opaque unit
      if (!real && ts.isIdentifier(n) && n.text === 'performance' && originOf(checker, n, sf, u.node).kind === 'global') numericOpaque.add(u.name);
      if (!real && ts.isPropertyAccessExpression(n) && n.name.text === 'hrtime' && ts.isIdentifier(n.expression) && n.expression.text === 'process' && outsideRoot(checker, n.expression, sf, u.node)) numericOpaque.add(u.name);
      if (ts.isPropertyAccessExpression(n)) {
        const get = accessorOf(n, 'get', u), set = propertyWrite(n) && accessorOf(n, 'set', u);
        for (const dep of [get, set]) if (dep && dep !== u) deps.add(dep.name);
      }
      if (ts.isIdentifier(n)) {
        const d = checker.getSymbolAtLocation(n)?.valueDeclaration;
        const other = unitByDecl.get(d) ?? (d && ts.isVariableDeclaration(d) ? unitByDecl.get(d.initializer) : null);
        if (other && other !== u) deps.add(other.name);
        if (d && ts.isVariableDeclaration(d) && d.parent?.parent?.parent === sf && d.initializer && !other) { sources.add(infinityText(d, u.node)); scan(d.initializer); }
        if (['NaN', 'Infinity'].includes(n.text) && originOf(checker, n, sf, u.node).kind === 'global') numericOpaque.add(u.name);
        if (['parseInt', 'parseFloat', 'Number'].includes(n.text) && n.parent && ts.isCallExpression(n.parent) && n.parent.arguments[0] === n && ts.isPropertyAccessExpression(n.parent.expression) && originOf(checker, n, sf, u.node).kind === 'global' && (n.text !== 'Number' || !((() => { try { return elemType(n.parent.expression.expression)?.flags ?? 0; } catch { return 0; } })() & (TF.NumberLike | TF.BooleanLike)))) numericOpaque.add(u.name); // a named numeric parse as an array callback, as its direct call
      }
      if (ts.isBinaryExpression(n) && [K.SlashToken, K.PercentToken].includes(n.operatorToken.kind)) {
        const divisor = finiteLiteral(n.right);
        if (divisor === null || !Number.isFinite(divisor) || divisor === 0) numericOpaque.add(u.name);
      }
      if (ts.isNumericLiteral(n) && !Number.isFinite(Number(n.text))) numericOpaque.add(u.name);
      { const op = absenceOperand(n); if (op) { const cu = currentUnit; currentUnit = u; try { if (untracedDict(op)) { numericOpaque.add(u.name); absentOpaque.add(u.name); } } finally { currentUnit = cu; } } } // an absence test of a dictionary value no single read stands behind: the whole unit is opaque, keyed by its source
      if (ts.isPrefixUnaryExpression(n) && n.operator === K.MinusToken && Object.is(finiteLiteral(n), -0)) numericOpaque.add(u.name);
      if (ts.isPrefixUnaryExpression(n) && n.operator === K.PlusToken && !(typeOf(n.operand).flags & (TF.NumberLike | TF.BooleanLike))) numericOpaque.add(u.name);
      if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'Number' && originOf(checker, n.expression, sf, u.node).kind === 'global' && ['NaN', 'POSITIVE_INFINITY', 'NEGATIVE_INFINITY'].includes(n.name.text)) numericOpaque.add(u.name);
      if (ts.isCallExpression(n)) {
        const f = n.expression;
        if (ts.isIdentifier(f) && originOf(checker, f, sf, u.node).kind === 'global' && (['parseInt', 'parseFloat'].includes(f.text) || (f.text === 'Number' && n.arguments.some((a) => !(typeOf(a).flags & (TF.NumberLike | TF.BooleanLike)))))) numericOpaque.add(u.name);
        if (ts.isPropertyAccessExpression(f) && ts.isIdentifier(f.expression) && f.expression.text === 'Number' && originOf(checker, f.expression, sf, u.node).kind === 'global' && ['parseInt', 'parseFloat'].includes(f.name.text)) numericOpaque.add(u.name);
      }
      ts.forEachChild(n, scan);
    };
    scan(u.fn);
  }
  for (const name of boundaryOpaque) if (numericDeps.has(name)) numericOpaque.add(name); // the value boundary of an opaque site (design/w1b-opaque-statements.md): its callers join below
  for (let changed = true; changed;) {
    changed = false;
    for (const [name, deps] of numericDeps) if (!numericOpaque.has(name) && [...deps].some((d) => numericOpaque.has(d))) { numericOpaque.add(name); changed = true; }
  }
  function numericKey(u) {
    const seen = new Set();
    const visit = (name) => { if (seen.has(name)) return; seen.add(name); for (const dep of numericDeps.get(name) ?? []) visit(dep); };
    visit(u.name);
    if (moduleUnitShape(u).reads) return createHash('sha256').update(reachOf.keyText(u.node) + '\n' + u.name).digest('hex'); // a unit reading module state: the code it reaches, its cells' declarations among them (design/reach-keys.md), not the whole file
    return createHash('sha256').update([...seen].sort().map((name) => `${name}:${infinityText(fns.get(name).fn, fns.get(name).node)}\n${[...(numericSources.get(name) ?? [])].sort().join('\n')}`).join('\n')).digest('hex');
  }
  // the source a unit means: its own text and every same-file unit it reaches, or the whole file when it reads any other
  // same-file declaration; two units with one key behave alike on every input, the inputs out of the model included
  function sourceKey(u) {
    const seen = new Set(); let whole = false;
    const visit = (v) => {
      if (seen.has(v) || whole) return; seen.add(v);
      const w = (x) => {
        if (whole) return;
        if (ts.isIdentifier(x)) {
          const sym = checker.getSymbolAtLocation(x), decl = sym?.valueDeclaration;
          if (decl && decl.getSourceFile() === sf) {
            const callee = unitByDecl.get(decl) ?? (decl.initializer ? unitByDecl.get(decl.initializer) : undefined);
            if (callee) visit(callee);
            else { let inside = false; for (let p = decl; p; p = p.parent) if (p === v.node || p === v.fn) { inside = true; break; } if (!inside && !ts.isParameter(decl) && !ts.isPropertySignature(decl) && !ts.isPropertyAssignment(decl) && !ts.isShorthandPropertyAssignment(decl)) whole = true; }
          }
        }
        ts.forEachChild(x, w);
      };
      w(v.fn);
    };
    visit(u);
    if (whole) return createHash('sha256').update(sf.text + '\n' + u.name).digest('hex').slice(0, 16);
    return createHash('sha256').update([...seen].map((x) => `${x.name}:${canonText(x)}`).sort().join('\n')).digest('hex').slice(0, 16);
  }
  // a unit's text up to the names of its own parameters and locals (renamed by the order they are declared, as the
  // theorem's _canon_locals renames the Dafny side), grouping parentheses, comments and whitespace: a rename keys the
  // same, any changed expression keys differently
  function canonText(v) {
    const root = v.fn, base = root.getStart(sf), text = root.getText(sf);
    const own = (decl) => { if (!decl || decl === root || decl === v.node) return false; if (!(ts.isParameter(decl) || ts.isVariableDeclaration(decl) || ts.isBindingElement(decl) || ts.isFunctionDeclaration(decl) || ts.isCatchClause(decl.parent))) return false; for (let p = decl; p; p = p.parent) if (p === root) return true; return false; };
    const index = new Map(), edits = [];
    const w = (x) => {
      if (ts.isParenthesizedExpression(x)) { edits.push([x.getStart(sf) - base, x.getStart(sf) - base + 1, ' ']); edits.push([x.end - base - 1, x.end - base, ' ']); }
      if (ts.isIdentifier(x)) {
        const sh = x.parent && ts.isShorthandPropertyAssignment(x.parent) && x.parent.name === x;
        const sym = sh ? checker.getShorthandAssignmentValueSymbol(x.parent) : checker.getSymbolAtLocation(x);
        const decl = sym?.valueDeclaration ?? sym?.declarations?.[0];
        if (sym && own(decl)) {
          if (!index.has(sym)) index.set(sym, index.size);
          const name = `v${index.get(sym)}_`;
          edits.push([x.getStart(sf) - base, x.end - base, sh ? `${x.text}: ${name}` : name]);
        }
      }
      ts.forEachChild(x, w);
    };
    w(root);
    let out = text;
    for (const [a, b, r] of edits.sort((p, q) => q[0] - p[0])) out = out.slice(0, a) + r + out.slice(b);
    const sc = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.Standard, out); const toks = [];
    for (let t = sc.scan(); t !== K.EndOfFileToken; t = sc.scan()) toks.push(sc.getTokenText());
    return toks.join(' ');
  }
  function opaqueNumericUnit(u, rt, specs) {
    const params = [], args = [];
    const add = (name, d) => { params.push(`${name}: ${d}`); args.push({ name, d }); };
    const eff = core && effectfulUnits.has(u.name);
    if (eff) { addPrelude('World', 'type World'); add(WORLD, 'World'); }
    if (core && recursiveUnits.has(u.name)) add(FUEL, 'nat');
    if (hasSelf(u)) add(SELF, selfType(u));
    u.params.forEach((p, i) => {
      let d = dtype(typeOf(p.name), p), name = ts.isIdentifier(p.name) ? dn(p.name.text) : `arg${i}_`;
      if (p.initializer && ts.isIdentifier(p.name)) { usesOption = true; d = hasAbsence(typeOf(p.name), TF.Null) ? dtype(inputType(p), p) : `Option<${d}>`; name += '_opt'; }
      else if (p.questionToken && !optionalD(d)) { usesOption = true; d = `Option<${d}>`; }
      add(name, d);
    });
    const outs = [...(eff ? ['World'] : []), rt, ...(core ? mutatedOf(u).map((m) => dtype(typeOf(u.params.find((p) => ts.isIdentifier(p.name) && p.name.text === m).name), u.node)) : [])];
    const out = outs.length === 1 ? rt : `(${outs.join(', ')})`;
    const ext = external(`${absentOpaque.has(u.name) ? 'absent_number' : boundaryOpaque.has(u.name) ? 'opaque_boundary' : numericOpaque.has(u.name) ? 'number_special' : unitOpaque.has(u.name) ? 'opaque_unit' : 'signed_zero'}_${numericKey(u)}`, args.map((a) => a.d), out); // the reading names why the unit is opaque
    const tp = unitTParams().length ? `<${unitTParams().map((p) => `${p}(==)`).join(', ')}>` : '';
    return [`function ${fname(u.name)}${tp}(${params.join(', ')}): ${core ? out : `(result: ${out})`}`, ...specs, `{ ${ext}(${args.map((a) => a.name).join(', ')}) }`].join('\n');
  }

  // ----- which units are effectful: callees come first in `order`, so a caller sees its callee's flag -----
  for (const name of effectful) effectfulUnits.add(name); // forced by the other side of a pair: both sides thread the world
  if (core) for (const name of exceptionUnits) effectfulUnits.add(name);
  let effectsChanged = true;
  while (effectsChanged) {
    const before = effectfulUnits.size;
    for (const u of order) {
      currentUnit = u;
      if (core && (u.isCtor || asyncGenerator(u) || u.accessor === 'set' || accessorOpaque.has(u.name) || containsEffect(u.body) || moduleUnitShape(u).reads || tailOf(u) || designated.get(u.name)?.size || unitOpaque.has(u.name))) effectfulUnits.add(u.name); // a unit with an opaque block, an opaque site's step or read whole for a site threads the world through it
      currentUnit = null;
    }
    effectsChanged = effectfulUnits.size !== before;
  }
  if (core) mutatedByUnit = analyze('parameter-mutations', () => { computeMutations(); return mutatedByUnit; });
  // ----- emit functions -----
  for (const u of order) kindOf.set(u, hasLoopOrMutation(u.body) ? 'method' : 'function');
  // param-rebind: a parameter the unit reassigns by name in its own body (never inside a callback; the lint refuses that)
  // is a local that starts as the argument. The core reading rebinds it as any local (`var p := v` shadows the
  // parameter); the proof shape declares the local first. A parameter both rebound and changed in place would hand the
  // rebound object back to the caller as an output, so it is refused here as in the lint.
  function reassignedParams(u) {
    parameterMutationRecord ??= mutationAnalysis(checker, sf, fns);
    const record = parameterMutationRecord.units.get(u.name);
    const out = record?.rebound ?? [];
    const both = parameterMutationConflicts(record, 'valueOutputs').filter((d) => !(tailOf(u) && paramWrites(u, d).every((w) => tailOf(u).covers(w)))); // a parameter rebound only inside the opaque block: the block's output is the caller's object (design/w1a-opaque-mutation.md)
    if (both.length) fail(u.node, `param-assign: parameter \`${both[0].name.text}\` is rebound and also changed in place`);
    return [...out].filter((d) => !d.initializer).map((d) => d.name.text); // a defaulted parameter is already a local (sigParams)
  }
  // A write through a const name for a node the unit was handed (`const t = user.tags; t.push(k)`, `const o = this.box;
  // o.n = 1`): the lint admits it as a step on that node for the heap core (lint.mjs heldAlias), and the heap core reads
  // it so. The value reading holds `t` as a copy of the value, so the write would not reach `user`: a unit the value
  // reading emits refuses it (alias-mutation, graded opaque: the block holds the write and the world carries it). The
  // first such write, or null. The forms the value reading carries itself (carriedAliases: `const h = b`, a bare name)
  // are not paths and are not this test's.
  function heldAliasWrite(u) {
    if (!u.body) return null;
    const params = new Set(u.params.map((p) => p.name).filter(ts.isIdentifier).map((n) => checker.getSymbolAtLocation(n)).filter(Boolean));
    const strip = (x) => { while (ts.isParenthesizedExpression(x) || ts.isNonNullExpression(x) || ts.isAsExpression(x) || ts.isSatisfiesExpression?.(x) || ts.isTypeAssertionExpression?.(x)) x = x.expression; return x; };
    const aliases = new Map(); // symbol -> the path text it names
    const handedPath = (x) => { x = strip(x); if (!ts.isPropertyAccessExpression(x) && !ts.isElementAccessExpression(x)) return false; let r = x; while (ts.isPropertyAccessExpression(r) || ts.isElementAccessExpression(r) || ts.isParenthesizedExpression(r) || ts.isNonNullExpression(r) || ts.isAsExpression(r)) r = r.expression; if (r.kind === K.ThisKeyword) return true; if (!ts.isIdentifier(r)) return false; const sym = checker.getSymbolAtLocation(r); return params.has(sym) || aliases.has(sym); };
    const find = (n) => { if (ts.isFunctionLike(n) && n !== u.fn) return; if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && (ts.getCombinedNodeFlags(n) & ts.NodeFlags.Const) && handedPath(n.initializer) && isReference(typeOf(n.name))) aliases.set(checker.getSymbolAtLocation(n.name), strip(n.initializer).getText(sf)); ts.forEachChild(n, find); };
    find(u.body);
    if (!aliases.size) return null;
    const rootSym = (x) => { x = strip(x); while (ts.isPropertyAccessExpression(x) || ts.isElementAccessExpression(x) || ts.isParenthesizedExpression(x) || ts.isNonNullExpression(x) || ts.isAsExpression(x)) x = x.expression; return ts.isIdentifier(x) ? checker.getSymbolAtLocation(x) : null; };
    let hit = null;
    const walk = (n) => {
      if (hit || (ts.isFunctionLike(n) && n !== u.fn)) return;
      let target = null;
      if (ts.isBinaryExpression(n) && n.operatorToken.kind >= K.FirstAssignment && n.operatorToken.kind <= K.LastAssignment && !ts.isIdentifier(strip(n.left))) target = n.left;
      else if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && [K.PlusPlusToken, K.MinusMinusToken].includes(n.operator) && !ts.isIdentifier(strip(n.operand))) target = n.operand;
      else if (ts.isDeleteExpression(n)) target = n.expression;
      else if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && MUTATORS.has(n.expression.name.text)) target = n.expression.expression;
      const sym = target && rootSym(target);
      if (sym && aliases.has(sym)) { hit = { node: n, name: sym.name, path: aliases.get(sym) }; return; }
      ts.forEachChild(n, walk);
    };
    walk(u.body);
    return hit;
  }
  // the places a unit assigns a parameter by name (`p = v`, `p += v`, `p++`), outside nested functions
  function paramWrites(u, d) {
    const sym = checker.getSymbolAtLocation(d.name), out = [];
    const w = (x) => { if (ts.isFunctionLike(x) && x !== u.fn) return; const t = ts.isBinaryExpression(x) && x.operatorToken.kind >= K.FirstAssignment && x.operatorToken.kind <= K.LastAssignment ? x.left : (ts.isPrefixUnaryExpression(x) || ts.isPostfixUnaryExpression(x)) ? x.operand : null; if (t && ts.isIdentifier(unparen(t)) && checker.getSymbolAtLocation(unparen(t)) === sym) out.push(x); ts.forEachChild(x, w); };
    if (u.body) w(u.body);
    return out;
  }
  function sigParams(u) {
    const parts = []; const lets = [];
    const opaqueDefaults = core && moduleUnitShape(u).opaque;
    u.params.forEach((p, i) => {
      const t = typeOf(p.name);
      let d = dtype(t, p);
      if (p.initializer && ts.isIdentifier(p.name)) {
        // a nullable default has three input states; only Undef runs the initializer
        if (hasAbsence(t, TF.Null)) {
          const incoming = inputType(p), D = dtype(incoming, p), pn = `${dn(p.name.text)}_opt`;
          parts.push(`${pn}: ${D}`);
          lets.push(`var ${dn(p.name.text)}: ${d} := if ${pn}.Undef? then ${outerParens(expr(p.initializer, t))} else ${convert(pn, incoming, t, p)};`);
          return;
        }
        // a nonnullable default retains its existing Option input
        usesOption = true;
        const pn = `${dn(p.name.text)}_opt`;
        parts.push(`${pn}: Option<${d}>`);
        if (!opaqueDefaults) lets.push(`var ${dn(p.name.text)}: ${d} := if ${pn}.Some? then ${pn}.value else ${outerParens(expr(p.initializer, t))};`);
        return;
      }
      if (p.questionToken && !optionalD(d)) { usesOption = true; d = `Option<${d}>`; }
      if (ts.isIdentifier(p.name)) parts.push(`${dn(p.name.text)}: ${d}`);
      else { const pn = `arg${i}_`; parts.push(`${pn}: ${d}`); lets.push(...destructure(p.name, pn, typeOf(p.name))); }
    });
    return { text: parts.join(', '), lets };
  }
  const chunks = [];
  // `// OPAQUE <unit>: {steps, statements, covered, fraction}`: the unit's opaque steps for the certificate (check.mjs
  // lanes.A.opaque), and the share of its statements they cover (A5: the opaque fraction)
  const opaqueOutLines = [], opaqueByUnit = {};
  // a unit read whole as one opaque transition holds its graded sites in that one step: the certificate lists it so,
  // its whole body covered (a block row of a refused first try is replaced)
  function wholeUnitRow(u, id, outputs, self = false) {
    if (!opaqueSites.has(u.name)) return;
    const sites = opaqueSites.get(u.name), a0 = u.body.getStart(sf), z0 = u.body.getEnd();
    opaqueRows.set(u.name, [opaqueEntry({ rule: [...new Set(sites.map((g) => g.rule))].sort().join(','), line: lineOf(sf, a0), id, reads: ['world', ...(self || hasSelf(u) ? ['self'] : []), ...u.params.map((p) => p.getText(sf))], writes: ['world', 'result', ...outputs], construct: 'unit', span: [lineOf(sf, a0), colOf(sf, a0), lineOf(sf, z0), colOf(sf, z0)], findings: sites.map((g) => g.span ?? [g.line]), statements: statementCount(ts.isBlock(u.body) ? [...u.body.statements] : [u.body]) })]);
  }
  function opaqueOut(u) {
    const rows = opaqueRows.get(u.name); if (!rows?.length) return;
    const all = statementCount(ts.isBlock(u.body) ? [...u.body.statements] : [u.body]), covered = rows.reduce((n, r) => n + (r.statements ?? 0), 0);
    const entry = { steps: rows, statements: all, covered, fraction: all ? Math.round((1000 * covered) / all) / 1000 : 1 };
    opaqueOutLines.push(opaqueLine(fname(u.name), entry)); opaqueByUnit[u.name] = entry; // by the unit's own name too: the lowering's record (lower.mjs phase 4, the census's per-unit fraction)
  }
  for (const u of order) {
    if (tolerant) {
      const before = chunks.length; const savedPending = pending;
      try { sigLines.push(`// SIG ${fname(u.name)}: ${sigOf(u)}`); if (heapT?.isCore(u)) { const h = heapT.emit(u); chunks.push(h.text); heapHyps.push(`// HYP ${fname(u.name)}: ${h.hyp}`); if (h.ret) heapHyps.push(`// RET ${fname(u.name)}: ${h.ret}`); if (heapT.needsInRange(u)) { heapHyps.push(`// INRANGE ${fname(u.name)}`); heapHyps.push(`// SOURCE ${fname(u.name)}: ${sourceKey(u)}`); } } else { emitUnit(u); if (heapT) { const g = promiseHandleGuard(u, heapT.guard(u)); heapGuards.push(`// GUARD ${fname(u.name)}: ${JSON.stringify(g)}`); if (g.exposed?.length && g.writesCopy !== false) heapGuards.push(`// SOURCE ${fname(u.name)}: ${sourceKey(u)}`); } } cellLines.push(`// CELLS ${fname(u.name)}: ${JSON.stringify(cellsOf(u, chunks.slice(before).join('\n')))}`); fnLines.push(`// FN ${fname(u.name)}: ${JSON.stringify([...(fnIdsOf.get(u.name) ?? [])].sort())}`); opaqueOut(u); report.translated.push(u.name); }
      catch (e) { if (!(e instanceof Unsupported)) throw e; chunks.length = before; pending = savedPending; failedUnits.add(u.name); report.failed.push({ unit: u.name, message: String(e.message).split('\n')[0].slice(0, 160) }); currentUnit = null; yieldState = null; }
      continue;
    }
    sigLines.push(`// SIG ${fname(u.name)}: ${sigOf(u)}`);
    const before = chunks.length;
    if (heapT?.isCore(u)) { const h = heapT.emit(u); chunks.push(h.text); heapHyps.push(`// HYP ${fname(u.name)}: ${h.hyp}`); if (h.ret) heapHyps.push(`// RET ${fname(u.name)}: ${h.ret}`); if (heapT.needsInRange(u)) { heapHyps.push(`// INRANGE ${fname(u.name)}`); heapHyps.push(`// SOURCE ${fname(u.name)}: ${sourceKey(u)}`); } }
    else { emitUnit(u); if (heapT) { const g = promiseHandleGuard(u, heapT.guard(u)); heapGuards.push(`// GUARD ${fname(u.name)}: ${JSON.stringify(g)}`); if (g.exposed?.length && g.writesCopy !== false) heapGuards.push(`// SOURCE ${fname(u.name)}: ${sourceKey(u)}`); } }
    cellLines.push(`// CELLS ${fname(u.name)}: ${JSON.stringify(cellsOf(u, chunks.slice(before).join('\n')))}`);
    fnLines.push(`// FN ${fname(u.name)}: ${JSON.stringify([...(fnIdsOf.get(u.name) ?? [])].sort())}`);
    opaqueOut(u);
  }
  function moduleUnitShape(u) {
    let reads = false, alias = false, effects = false, collection = false, outsideEffect = false, guarded = false, nestedRead = false, globalAlias = false, moduleData = false, moduleCall = false;
    const reference = (t) => nonNull(t).some((p) => p.flags & (TF.Object | TF.Any | TF.Unknown));
    const unwrap = (n) => { while (n && (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n))) n = n.expression; return n; };
    const walk = (n, nested = false) => {
      const state = moduleState(checker, n, sf), global = worldRead(checker, n, sf, u.node) || (outsideRoot(checker, n, sf, u.node) && n.text !== 'require');
      if (state || global || moduleLoader(checker, n, sf, u.node)) { reads = true; if (nested) nestedRead = true; }
      if (state && reference(typeOf(state.name))) collection = true;
      { const sc = staticCell(n); if (sc) { reads = true; if (nested) nestedRead = true; if (reference(checker.getTypeAtLocation(sc.decl.name))) collection = true; } } // a static cell of a same-file class is module state
      if (state && checker.getPropertiesOfType(baseOf(typeOf(state.name))).some((p) => p.declarations?.some((d) => ts.isGetAccessorDeclaration(d) || ts.isSetAccessorDeclaration(d)))) guarded = true;
      if (global && (n.questionDotToken || (n.flags & ts.NodeFlags.OptionalChain))) guarded = true;
      if (ts.isVariableDeclaration(n) && n.initializer) {
        const init = unwrap(n.initializer);
        if (reference(typeOf(init))) {
          if (moduleState(checker, init, sf) || staticCell(init)) alias = true;
          if (worldRead(checker, init, sf, u.node) || outsideRoot(checker, init, sf, u.node)) globalAlias = true;
        }
      }
      if (ts.isBinaryExpression(n)) {
        const op = n.operatorToken.kind;
        if (([K.AmpersandAmpersandToken, K.BarBarToken].includes(op) && containsEffect(n.left)) || (op === K.QuestionQuestionToken && containsEffect(n.right)) || (op === K.SlashToken && containsEffect(n))) guarded = true;
        if ([K.EqualsEqualsToken, K.ExclamationEqualsToken, K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken].includes(op) && (isNullish(typeOf(n.left)) || isNullish(typeOf(n.right))) && containsEffect(n)) guarded = true;
      }
      if ((ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) && !(ts.isCallExpression(n.parent) && n.parent.expression === n)) {
        let recv = unwrap(n.expression);
        if (ts.isIdentifier(recv)) { const decl = checker.getSymbolAtLocation(recv)?.valueDeclaration; if (decl && ts.isVariableDeclaration(decl) && decl.initializer) recv = unwrap(decl.initializer); }
        if (ts.isAwaitExpression(recv)) recv = unwrap(recv.expression);
        if (moduleLoader(checker, recv, sf, u.node)) moduleData = true;
      }
      if (ts.isCallExpression(n) && !moduleLoader(checker, n, sf, u.node) && isEffectCall(n)) moduleCall = true;
      if (ts.isCallExpression(n) && n.expression.getText(sf) === 'Object.assign') guarded = true;
      if (ts.isObjectLiteralExpression(n) && n.properties.some(ts.isSpreadAssignment) && containsEffect(n)) guarded = true;
      if (isEffectCall(n)) {
        effects = true;
        const ownMutation = ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && moduleState(checker, n.expression.expression, sf) && MUTATORS.has(n.expression.name.text);
        if (!ownMutation || n.arguments.some((a) => containsEffect(a))) outsideEffect = true;
      }
      ts.forEachChild(n, (x) => walk(x, nested || ts.isArrowFunction(n) || ts.isFunctionExpression(n)));
    };
    walk(u.body);
    for (const p of u.params) if (p.initializer) walk(p.initializer);
    return { reads, opaque: reads && (guarded || globalAlias || nestedRead || (moduleData && moduleCall) || u.params.some((p) => p.initializer) || (collection && (outsideEffect || (alias && effects)))) };
  }
  function opaqueModuleBody(u) {
    const inputs = [WORLD, ...(hasSelf(u) ? [SELF] : []), ...u.params.map((p, i) => ts.isIdentifier(p.name) ? `${dn(p.name.text)}${p.initializer ? '_opt' : ''}` : `arg${i}_`)];
    const types = ['World', ...(hasSelf(u) ? [selfType(u)] : []), ...u.params.map((p) => { const d = dtype(typeOf(p.name), p); return p.initializer ? `Option<${d}>` : p.questionToken && !d.startsWith('Option<') ? `Option<${d}>` : d; })];
    const outputs = ['World', u.isCtor ? 'Unit' : dtype(retType(u), u.node), ...mutatedOf(u).map((m) => dtype(typeOf(u.params.find((p) => ts.isIdentifier(p.name) && p.name.text === m).name), u.node))];
    // the identity is the code the unit's run reaches (reach.mjs): its own text, the module bindings and same-file
    // declarations it names, transitively, and the code of every value it may hand the outside. A changed reachable
    // declaration is another function; an edit the unit cannot reach leaves it the same one
    return `${external(`Module_file_block_${hash(reachOf(u.node).decls.join('\n\u0000'))}_${u.name}`, types, `(${outputs.join(', ')})`)}(${inputs.join(', ')})`;
  }
  // a write through the element a loop walks (a for-of binding, a parameter of a synchronous array callback): `r.n = 0`,
  // `r.tags.push(x)`, `Object.assign(r, s)`, `delete r.f`. The value reading binds a copy of the element, so it would
  // drop the write; the heap core reads it as the step on the element (design/element-writes.md). A unit outside the
  // core that holds one is refused by name, never translated without its write
  // a same-file unit a call names (a function of the file, a method of this), or null
  // calls that run no outside code while the unit runs: a React hook registers or reads (an effect hook's callback runs after the render), a Promise combinator adopts its arguments in later jobs
  function quietCall(n) { return !!reactHook(checker, n) || PROMISE_COMBINATORS.has(n.expression?.getText?.(sf) ?? ''); } // runs no outside code while the unit runs: a React hook, a Promise combinator
  function sameFileCallUnit(n) { if (!ts.isCallExpression(n)) return null; const f = n.expression; if (ts.isIdentifier(f) && originOf(checker, f, sf, currentUnit?.node ?? null).kind === 'unit') return fns.get(f.text) ?? null; if (ts.isPropertyAccessExpression(f) && f.expression.kind === K.ThisKeyword && currentUnit) return ownUnit(currentUnit, f.name.text); if (ts.isPropertyAccessExpression(f) && (f.name.text === 'call' || f.name.text === 'apply') && ts.isIdentifier(f.expression) && originOf(checker, f.expression, sf, currentUnit?.node ?? null).kind === 'unit') return fns.get(f.expression.text) ?? null; return null; } // `h.call(r, x)` of a same-file unit is that unit (declarations, not consts: emitUnit runs before this point of the file is reached)
  // the same-file unit a call names, read through for the read after the call (common.mjs readAfterCall reachedHands,
  // design/w9cm-read-after-call.md case 1): its body, whether it is generic, and the effect test inside it; `within` the
  // unit the call sits in (null: the unit read now). null: no such unit, a this-call a subclass may replace
  function reachedCallee(q, within) {
    const was = currentUnit; if (within) currentUnit = within;
    try {
      const cu = sameFileCallUnit(q);
      if (!cu || !cu.fn?.body) return null; // an opaque body too: what it hands the outside is read off its text, as its reading is not
      const f = q.expression;
      if (ts.isPropertyAccessExpression(f) && f.expression.kind === K.ThisKeyword && thisRequest(currentUnit, f.name.text)) return null;
      const effect = (n) => { const w0 = currentUnit; currentUnit = cu; try { if (!isEffectCall(n)) return false; const c2 = sameFileCallUnit(n); return !c2 || reachesOutside(c2); } finally { currentUnit = w0; } };
      return { unit: cu, body: cu.fn.body, generic: !!(cu.fn.typeParameters?.length || cu.cls?.typeParameters?.length), effect };
    } finally { currentUnit = was; }
  }
  // does the unit (or a same-file unit it calls) make a call that runs outside code? a cycle counts as yes
  function reachesOutside(u) {
    const outsideMemo = (reachesOutside.memo ??= new WeakMap()); // keyed by unit objects: a translation of another file never shares one
    if (outsideMemo.has(u)) return outsideMemo.get(u) !== false;
    if (tailOf(u) && !broken('opaque-drop-write')) { outsideMemo.set(u, true); return true; } // an opaque block is an outside call for the unit's callers: they read what it was handed through the world after it (LEAN_BREAK=opaque-drop-write removes this with the step's written outputs)
    outsideMemo.set(u, 'reading');
    const cu = currentUnit; currentUnit = u;
    let hit = false;
    try {
      const w = (n) => { if (hit) return; if (ts.isCallExpression(n) || ts.isNewExpression(n) || ts.isAwaitExpression(n) || ts.isPropertyAccessExpression(n)) { let e = false; try { e = isEffectCall(n); } catch { e = true; } if (e) { const callee = sameFileCallUnit(n); if (!callee || reachesOutside(callee)) hit = true; } } ts.forEachChild(n, w); };
      w(u.fn?.body ?? u.node);
    } finally { currentUnit = cu; }
    outsideMemo.set(u, hit);
    return hit;
  }
  // A same-file unit read once more for a call (common.mjs heldCall): the parameters the call hands a held value read
  // at Any, the result Any when the body's result is held under that reading. Emitted once per reading, by the unit's
  // own emission under that reading, beside it; the caller's translation state is kept around it.
  // The call is built as the ordinary call of the callee is (its world, its receiver, its optional, default and rest
  // arguments: unitArgs), the held parameters at Any (design/w9cu-language-coverage.md).
  function heldVariantCall(callee, n, hv, selfArg = []) {
    if (mutatedOf(callee).length || recursiveUnits.has(callee.name) || heapT?.isCore(callee) || numericOpaque.has(callee.name) || (kindOf.get(callee) === 'method' && !core)) fail(n, `type-assertion: \`${n.getText().slice(0, 60)}\` hands a value whose type nothing checked to ${callee.name}, or reads its held result, and ${callee.name} is not read once more at Any (it threads the world, mutates a parameter, recurses, or is read by the heap core)`);
    const suffix = `_held${hv.held.map((i) => `_${i}`).join('')}${hv.result ? '_r' : ''}`;
    const name = fname(`${callee.name}${suffix}`);
    if (fns.has(`${callee.name}${suffix}`)) fail(n, `type-assertion: a unit named ${callee.name}${suffix} takes the name of ${callee.name}'s reading at Any`);
    if (!heldVariants.has(name)) {
      heldVariants.add(name);
      const saved = { currentUnit, handedSites, tempCount, faultMode, loopCount, labels: new Map(labelIds), yieldState, pending, rebound, currentSlots, valueOperands, completionMode, objectData, variantMode, worldAfter, worldEnd, worldUsed, worldWrites }; // the caller's world reading too: the callee's emission starts its own
      pending = []; rebound = null; valueOperands = null; completionMode = false; objectData = null;
      variantMode = { u: callee, held: new Set(hv.held.map((i) => callee.params[i])), result: hv.result, suffix };
      try { withHeldParams(variantMode.held, () => emitUnit(callee)); }
      finally { ({ currentUnit, handedSites, tempCount, faultMode, loopCount, yieldState, pending, rebound, currentSlots, valueOperands, completionMode, objectData, variantMode, worldAfter, worldEnd, worldUsed, worldWrites } = saved); labelIds.clear(); for (const [k, v] of saved.labels) labelIds.set(k, v); }
    }
    const args = unitArgs(callee, n, n.arguments, checker.getResolvedSignature(n), 0, new Set(hv.held));
    if (!effectfulUnits.has(callee.name)) return `${name}(${[...selfArg, ...args].join(', ')})`;
    if (!unitEffectful()) fail(n, 'internal: effectful callee in a pure unit');
    let rt = hv.result; if (!rt) { rt = checker.getSignatureFromDeclaration(callee.fn).getReturnType(); if (isPromiseT(rt) && !(isHandleT(rt) && promiseHandleUnit(callee))) rt = checker.getTypeArguments(rt)[0]; }
    const value = hoist(`${name}(${[WORLD, ...selfArg, ...args].join(', ')})`, dtype(rt, n));
    if (!faultMode && completionMode && exceptionUnits.has(callee.name)) pending.push(FAULT_CHECK);
    return value;
  }
  function emitUnit(u) {
    currentUnit = u;
    handedSites = new Map(); // the fresh objects a unit hands are numbered from its own start
    worldAfter = null; worldEnd = null; worldUsed = null; worldWrites = null;
    { const why = callbackUntypedJsUnit(sf, u, checker); if (why) fail(u.params.find((p) => !p.type && !ts.getJSDocType(p)) ?? u.node, `untyped-js: ${why}`); } // a JavaScript unit's untyped input: not read by the proof lane (the lint's test, common.mjs)
    if (!u.cls && thisParamOf(u)) selfType(u); // a free function's declared `this` parameter: its type is the receiver type, refused by name (this-param) when it names none, the lint's test
    { const t = tailOf(u); if (t?.uncovered) fail(u.node, `opaque: a ${t.uncovered.rule} site outside the unit's body (a parameter default) has no block: ${t.uncovered.msg}`); } // a site the block does not hold (a parameter default) keeps its refusal
    const inBlock = (n) => !!tailOf(u)?.covers(n); // the unit's opaque block holds the construct: the value reading never reads it
    { const lw = firstElementMutation(checker, u, { isLoopCallback, heapSelected: false, sf, current: u.node }); if (lw && !inBlock(lw.node)) fail(lw.node, `alias-mutation: \`${lw.name}\` is the element a loop or an array callback walks; this reading copies it, so the write would be lost, and the heap core does not read this unit: write the element through its array in an index loop, \`xs[i].f = v\` (escape element_write_loop_callback)`); } // a dropped write is never silent
    { const hw = heldAliasWrite(u); if (hw && !inBlock(hw.node)) fail(hw.node, `alias-mutation: \`${hw.name}\` is another name for \`${hw.path}\`, a node the unit was handed; the heap core does not read this unit and the value reading copies it, so the write would be lost: change it through \`${hw.path}\`, or copy it first`); } // the lint admits the alias for the heap core (lint.mjs heldAlias); emitted here, it is the value reading's
    { const sh = sharedMutation(checker, u, { sf, current: u.node, units: fns, buckets: bucketMaps(u.fn, checker) }); if (sh && !(inBlock(sh.node) && inBlock(sh.holder))) fail(sh.node, `alias-mutation: \`${sh.name}\` is changed in place while ${sh.side === 'source' ? (sh.other ? `\`${sh.other}\`` : 'another slot') + ' holds the same object' : `it holds \`${sh.other}\`'s object`} (line ${lineOf(sf, sh.holder.getStart(sf))}); this reading reads an object as a value, so the change would not show through the other name, and the heap core does not read this unit: copy before the change (\`[...a]\`, \`{ ...o }\`) or change one name only`); } // design/conformance-readings.md section 3: a write through a name another name holds is a write the value reading would lose
    tempCount = 0; // a unit's temporaries are numbered from its own start: an edit elsewhere in the file leaves its text unchanged, so the theorem's identity shortcut still reads it
    faultMode = false;
    loopCount = 0; labelIds.clear();
    if (asyncGenerator(u)) { if (!core) fail(u.node, 'async generators need --core'); emitAsyncGenerator(u); currentUnit = null; return; }
    if (u.fn.asteriskToken) { if (!core) fail(u.node, 'generators need --core'); let name = 'yielded_'; while (new RegExp(`\\b${name}\\b`).test(sf.text)) name += '_'; yieldState = { name, sym: null, node: u.node, synthetic: true, element: generators.shape(u).element, d: dtype(retType(u), u.node) }; }
    const rt = u.isCtor ? 'Unit' : dtype(retType(u), u.node);
    const name = fname(variantMode?.u === u ? `${u.name}${variantMode.suffix}` : u.name);
    const specs = [];
    const argNames = u.params.map((p, i) => (ts.isIdentifier(p.name) ? dn(p.name.text) : `arg${i}_`)).join(', ');
    const sub = (e) => (core ? e.replace(/\bresult\b/g, `${name}(${argNames})`) : e);
    if (u === target) {
      for (const r of requires) specs.push(`  requires ${sub(r)}`);
      for (const e of ensures) specs.push(`  ensures ${sub(e)}`);
    }
    if (numericOpaque.has(u.name) || unitOpaque.has(u.name)) {
      if (numericOpaque.has(u.name)) wholeUnitRow(u, 'unit (the number reading, keyed by its code)', mutatedOf(u)); // w1a's sites in it
      const sitesHere = statementSites.filter((x) => x.unit === u.name); // w1b's: a site in a unit read whole, the unit is its step
      if (sitesHere.length) { const prev = (opaqueRows.get(u.name) ?? []).find((r) => r.construct === 'unit'), a0 = u.node.getStart(sf), z0 = u.node.getEnd(); opaqueRows.set(u.name, [opaqueEntry({ rule: [...new Set([...(prev ? prev.rule.split(',') : []), ...sitesHere.map((x) => x.rule)])].join(','), line: prev?.line ?? lineOf(sf, a0), id: prev?.id ?? (numericOpaque.has(u.name) ? 'unit (value boundary)' : 'unit'), reads: prev?.reads ?? ['all inputs'], writes: prev?.writes ?? ['world', 'result'], construct: 'unit', span: prev?.span ?? [lineOf(sf, a0), colOf(sf, a0), lineOf(sf, z0), colOf(sf, z0)], findings: [...(prev?.findings ?? []), ...sitesHere.map((x) => x.span ?? [x.line])], statements: statementCount(ts.isBlock(u.body) ? [...u.body.statements] : [u.body]) })]); }
      chunks.push(opaqueNumericUnit(u, rt, specs)); currentUnit = null; return;
    }
    const sp = sigParams(u);
    // ECMA-262 15.3.4 ConciseBody: an expression body is evaluated and its value returned; a unit whose return type is void
    // (`x => [x].forEach(f)`, `x => count++`) returns undefined whatever the expression yields, so its body is the one
    // statement it is, read by the statement forms (the loop lowering, effects, faults), its result Unit
    const conciseVoid = !!u.body && !ts.isBlock(u.body) && !!(retType(u).flags & TF.Void);
    const bodyList = ts.isBlock(u.body) ? [...u.body.statements] : conciseVoid ? [{ kind: K.ExpressionStatement, expression: u.body, parent: u.fn, pos: u.body.pos, end: u.body.end, getStart: () => u.body.getStart(sf), getEnd: () => u.body.getEnd(), getText: () => u.body.getText(sf), getFullStart: () => u.body.getFullStart() }] : null;
    reassignedParams(u); // refuses a parameter both rebound and changed in place
    if (core) {
      const eff = effectfulUnits.has(u.name);
      if (eff) addPrelude('World', 'type World');
      currentSlots = null;
      if (slotUnits.has(u.name) && !exceptionUnits.has(u.name) && !recursiveUnits.has(u.name) && !u.isCtor) {
        const types = slotUnits.get(u.name).map(({ call }) => dtype(checker.getTypeArguments(typeOf(call))[0], call));
        const T = `Slots_${hash(types.join(','))}`;
        addPrelude(T, `datatype ${T} = ${T}(${types.map((d, i) => `s${i}: ${d}`).join(', ')})`);
        currentSlots = { T, n: types.length, types };
      }
      const endVal = () => yieldState ? wrapRet(yieldState.name) : (u.isCtor || (retType(u).flags & TF.Void) ? wrapRet('Unit') : retType(u).flags & TF.Undefined ? wrapRet(absentValue(retType(u))) : fail(u.node, 'a path ends without a return'));
      const ctx = { ret: wrapRet, fault: () => faultResult(u) };
      const opaqueBody = () => { const ps = [...(eff ? ['World'] : []), ...(!u.isStatic ? [selfType(u)] : []), ...u.params.map((p) => dtype(typeOf(p.name), p)), 'seq<string>']; const args = [...(eff ? [WORLD] : []), ...(!u.isStatic ? [SELF] : []), ...u.params.map((p) => dn(p.name.text)), `[${(Buffer.from(sf.text).toString('hex').match(/.{1,128}/g) ?? []).map(strEsc).join(', ')}]`]; return `${external(`accessor_${u.name}`, ps, eff ? `(World, ${rt})` : rt)}(${args.join(', ')})`; };
      const moduleShape = moduleUnitShape(u);
      let body0, usedModuleOpaque = moduleShape.opaque;
      const savedPending = pending, savedHelpers = coreHelpers.length;
      try { if (!moduleShape.opaque && !accessorOpaque.has(u.name)) { worldAfter = new Map(); worldEnd = new Set(); worldUsed = new Set(); worldWrites = new Set(); const rc = readAfterCall(checker, sf, u, { reached: reachedCallee, fact: calleeFacts ? (q) => calleeFacts.decide(q) : undefined, factUsed: (f) => assumeLines.add(`// ASSUME ${fname(u.name)}: ${f.text}`), effect: (n) => { if (!isEffectCall(n)) return false; const cu = sameFileCallUnit(n); return !cu || reachesOutside(cu); }, typeOf, worldRead: (m) => isWorldField(m) || isInstanceWorldField(m) || isEffectCall(m), worldName: (x) => ts.isIdentifier(x) && !!moduleState(checker, x, sf), quiet: quietCall, deferred: (q) => EFFECT_HOOKS.has(reactHook(checker, q) ?? ''), rebinds: (st) => siteHere(st), opaque: (st) => siteHere(st) || !!tailOf(u)?.stmts?.includes(st) || (ts.isTryStatement(st) && !exactTry(st)) || ((ts.isSwitchStatement(st) || ts.isIterationStatement(st, false)) && isOpaqueStmt(st)) || (ts.isLabeledStatement(st) && isOpaqueStmt(st.statement)), freshAlone: (a) => { const id = identityOf(a); return id.kind === 'fresh' && (partsPrim(madeT(id.site)) || freshTree(id.site)); }, after: worldAfter, worldWrites: worldWrites ?? undefined, identity: (x) => identityOf(x).kind === 'existing' || !!namedSite(x), outputs: u.params.filter((p) => ts.isIdentifier(p.name) && mutatedOf(u).includes(p.name.text)).map((p) => p.name), afterEnd: worldEnd }); if (rc) fail(rc.node, `read-after-call: ${rc.message}`); } // a read the value reading would take from before a call that may change it: one decision with the lint (common.mjs readAfterCall); a unit read whole (an opaque module or accessor body) holds no read of its own, and a refusal here takes the module fallback as any body refusal does
        body0 = moduleShape.opaque ? opaqueModuleBody(u) : accessorOpaque.has(u.name) ? opaqueBody() : exceptionUnits.has(u.name) ? (bodyList ? faultTr(bodyList, endVal, u, ctx) : faultEval(() => expr(u.body, retType(u)), wrapRet, ctx)) : (bodyList ? tr(bodyList, endVal, u) : capture(() => wrapRet(expr(u.body, retType(u)))));
        // coverage: every opaque site of the unit is inside a step its emission wrote; a statement the emission reached by
        // another path (a callback read inline, a spliced procedure) keeps the site's own refusal
        if (!accessorOpaque.has(u.name) && !moduleShape.opaque) for (const [st, xs] of designated.get(u.name) ?? []) if (!coveredStatements.has(st)) { const site = xs[0]; siteFail(site.node ?? st, site.rule, site.msg, { final: true }); }
        if (worldAfter) for (const [x] of worldAfter) if (!worldUsed.has(x)) fail(x, `read-after-call: \`${x.getText(sf)}\` is read after a call that may change it, and this form of read does not take the object as the world holds it`); // a recorded world form the body read another way: refused, never read as it was before the call
      }
      catch (e) { if (!(e instanceof Unsupported) || e.boundaryUnit || !moduleShape.reads || !eff || u.isCtor) throw e; pending = savedPending; coreHelpers.length = savedHelpers; usedModuleOpaque = true; body0 = opaqueModuleBody(u); }
      // a unit read whole as one opaque transition (an accessor or static method keyed by the file's text, or the module
      // reading keyed by the code it reaches, a body refusal's fallback included) holds its graded sites in that one step:
      // the certificate lists it as such, the whole body covered (any block row of a refused first try is dropped)
      if (usedModuleOpaque || accessorOpaque.has(u.name)) wholeUnitRow(u, usedModuleOpaque ? 'unit (keyed by the code it reaches)' : 'unit (keyed by the file text)', usedModuleOpaque ? mutatedOf(u) : [], !usedModuleOpaque);
      const cleared = exceptionUnits.has(u.name) ? `var ${WORLD} := ${faultPreds().clear}(${WORLD});\n${body0}` : body0;
      const body = u.isCtor && !usedModuleOpaque ? `${ctorPrefix(u)}${cleared}` : yieldState ? `var ${yieldState.name}: ${yieldState.d} := [];\n${cleared}` : cleared;
      const mutLets = mutatedOf(u).map((m) => `var ${dn(m)} := ${dn(m)};`); // a mutated parameter starts as the argument and is rebound by the body
      const full = usedModuleOpaque ? body : [...sp.lets, ...mutLets].length ? `${[...sp.lets, ...mutLets].join('\n')}\n${body}` : body;
      const selfParam = hasSelf(u) ? `${SELF}: ${selfType(u)}` : '';
      const plain = [selfParam, sp.text, ...(currentSlots ? [`slots: ${currentSlots.T}`] : [])].filter(Boolean).join(', ');
      const rec = recursiveUnits.has(u.name);
      const plain2 = rec ? [`${FUEL}: nat`, plain].filter(Boolean).join(', ') : plain;
      const sig = eff ? `${WORLD}: World${plain2 ? ', ' + plain2 : ''}` : plain2;
      const mutTypes = mutatedOf(u).map((m) => { const pr = u.params.find((p) => ts.isIdentifier(p.name) && p.name.text === m); return dtype(typeOf(pr.name), pr); });
      const rparts = [...(eff ? ['World'] : []), rt, ...mutTypes, ...(currentSlots ? [currentSlots.T] : [])];
      const rtype = rparts.length === 1 ? rt : `(${rparts.join(', ')})`;
      // the route wrapper of a listed decorator (decorators.mjs routeWrapper): each pipe rebinds its parameter to the pipe's
      // result, each guard gates the body (class guards outermost). A guard's verdict, a pipe and the denial are
      // uninterpreted and the same on both sides, so the lemma holds for every guard and every pipe, the always-true
      // guard and the identity pipe among them: what it proves of the route it proves of a direct call too
      const route = routeWrapper(checker, sf, u);
      if (route.unreadable) fail(u.node, `the route wrapper is not read: ${route.unreadable}`);
      let routed = full;
      if (route.guards.length || route.pipes.size) {
        for (const id of route.rows) { const s = decoRows.get(u.name) ?? new Set(); s.add(id); decoRows.set(u.name, s); }
        const pipeLets = [...route.pipes].map(([i, list]) => {
          const p = u.params[i];
          if (!ts.isIdentifier(p.name) || p.initializer || p.questionToken || p.dotDotDotToken) fail(p, 'a piped parameter is a plain required name');
          const pd = dtype(typeOf(p.name), p), pn = dn(p.name.text);
          return `var ${pn} := ${list.reduce((acc, x) => `${external(`pipe_${x.key}`, [pd], pd)}(${acc})`, pn)};`;
        });
        if (pipeLets.length) routed = `${pipeLets.join('\n')}\n${routed}`;
        [...route.guards].reverse().forEach((g, j) => {
          const gi = route.guards.length - 1 - j, gv = `guard${gi}_`;
          const denied = eff ? `${external(`route_denied_${mangle(rtype)}`, ['World'], rtype)}(${WORLD})` : `${external(`route_denied_${mangle(rtype)}`, [], rtype)}()`;
          routed = eff ? `var (${WORLD}, ${gv}) := ${external(`guard_${g.key}`, ['World'], '(World, bool)')}(${WORLD});\nif !${gv} then ${denied} else\n${indentBlock(wrapLet(routed))}` : `if !${external(`guard_${g.key}`, [], 'bool')}() then ${denied} else\n${indentBlock(wrapLet(routed))}`;
        });
      }
      const outOfFuel = rec ? wrapRet(`${external(`fuel_out_${mangle(rt)}`, [], rt)}()`) : null;
      const full2 = rec ? `if ${FUEL} == 0 then ${outOfFuel} else\n${indentBlock(wrapLet(routed))}` : routed;
      const specs2 = rec ? [...specs, `  decreases ${FUEL}`] : specs;
      const tp = unitTParams().length ? `<${unitTParams().map((p) => `${p}(==)`).join(', ')}>` : '';
      chunks.push(...coreHelpers.splice(0), [`function ${name}${tp}(${sig}): ${rtype}`, ...specs2, '{', indentBlock(full2), '}'].join('\n'));
      if (decoRows.has(u.name)) decoLines.push(`// DECORATORS ${name}: ${[...decoRows.get(u.name)].sort().join(',')}`); // the table rows this reading used
    } else if (kindOf.get(u) === 'function') {
      const body = bodyList ? bodyExpr(bodyList, u) : expr(u.body, retType(u));
      const full = sp.lets.length ? `${sp.lets.join('\n')}\n${body}` : body;
      chunks.push([`function ${name}(${sp.text}): (result: ${rt})`, ...specs, '{', indentBlock(full), '}'].join('\n'));
    } else {
      const lines = [];
      for (const l of sp.lets) lines.push('  ' + l);
      for (const m of reassignedParams(u)) lines.push(`  var ${dn(m)} := ${dn(m)};`); // a rebound parameter: a local that starts as the argument
      stmts(bodyList, 1, u, lines);
      chunks.push([`method ${name}(${sp.text}) returns (result: ${rt})`, ...specs, '{', ...lines, '}'].join('\n'));
    }
    yieldState = null;
    currentUnit = null;
    currentSlots = null;
    faultMode = false;
  }
  if (heapT) report.heap = { core: [...heapT.core()].sort(), whyNot: Object.fromEntries(order.filter((u) => !heapT.isCore(u)).map((u) => [u.name, heapT.whyNot(u.name)])), layer1Risk: Object.fromEntries(order.filter((u) => !heapT.isCore(u)).map((u) => [u.name, heapT.layer1Risk(u)]).filter(([, r]) => r.length)) };
  if (tolerant && reportOut) fs.writeFileSync(reportOut, JSON.stringify(report, null, 1));

  // integer division placeholders left by `/` under Math.floor are resolved in call(); a leftover is a defect
  // an Option's constructor is written Option.Some on every side, whether this file uses Nullish or not: the theorem holds
  // the union of the parent's and the candidate's preludes, so a Nullish one side declares meets the other side's text,
  // and an unqualified Some there is ambiguous (design/heap-stage5.md 8b, read 2026-10-31); a `case` pattern resolves by
  // its scrutinee's type and takes no qualifier
  const qualify = (text) => text.replace(/("(?:\\.|[^"\\])*")|(?<![.\w])(?<!\bcase\s+)Some\(/g, (m, literal) => literal ?? 'Option.Some(');
  // the certificate's opaque list (design/w1b-opaque-statements.md): one comment per step a site was read as, check.mjs reads it
  const main = qualify(chunks.join('\n\n'));
  if (main.includes('__DIV__')) throw new Unsupported('internal: an integer division was not placed under Math.floor');

  const pre = [];
  const heapPre = heapT ? heapT.prelude() : [];
  if (heapPre.some((l) => l.includes('Option<'))) usesOption = true; // the table's Map.get answers an Option
  if (prelude.size || usesOption || heapPre.length) {
    pre.push('datatype Unit = Unit');
    if (usesOption) pre.push('datatype Option<T> = None | Some(value: T)');
    if (usesNullish) pre.push('datatype Nullish<T> = Null | Undef | Some(value: T)');
    for (const [k, text] of prelude) pre.push(qualify(text));
    for (const text of heapPre) pre.push(qualify(text)); // the heap's rows too (the table's Map.get answers Some)
  }
  // the units nested in another emitted unit (a callback passed as an argument, common.mjs enclosingUnit): the theorem reads
  // them as covered by the unit that encloses them when the scope does not list them, never as smuggled entry points
  const nestedNames = order.filter((u) => u.enclosingUnit).map((u) => dn(snake(u.name.replace('.', '_'))));
  // every opaque site of an emitted unit was read as its step; one no step reached (a statement another reading took
  // whole) keeps its finding's refusal, never an exact reading the lint refused (design/w1c-opaque-calls.md)
  const failedHere = new Set(report.failed.map((f) => f.unit));
  for (const [key, rows] of callSites) {
    const su = callSiteUnits.get(key);
    if (emittedSites.has(key) || failedHere.has(su.name) || !order.includes(su)) continue;
    const site = { rule: rows[0].rule, message: `${rows[0].msg} (an opaque site no step reached)` };
    try { fail(callSiteNodes.get(key), `${site.rule}: ${site.message}`); } catch (e) { e.noSite = true; throw e; } // never a site again (translateSites)
  }
  const header = `// Generated by lean-ts translate (version 3) from ${path.basename(file)}, ${fnName ? `function ${formatUnitList([fnName])}` : 'all functions'}. number is ${NUM}.\n// Do not edit: the gate regenerates this file.\n// EFFECTFUL: ${formatUnitList([...effectfulUnits].sort())}${nestedNames.length ? `\n// NESTED: ${nestedNames.join(',')}` : ''}${heapT ? `\n// HEAP: ${formatUnitList([...heapT.core()].sort())}\n// SHAPES: ${heapT.shapeLegend()}\n${[...heapHyps, ...heapGuards].join('\n')}` : ''}${sigLines.length ? '\n' + sigLines.join('\n') : ''}${decoLines.length ? '\n' + decoLines.join('\n') : ''}${cellLines.length ? '\n' + cellLines.join('\n') : ''}${opaqueOutLines.length ? '\n' + opaqueOutLines.join('\n') : ''}${assumeLines.size ? '\n' + [...assumeLines].sort().join('\n') : ''}${(opts.faithfulFailed ? order.map((u) => [u.name, { placed: false, congruence: false, reasons: [`the faithful text does not translate: ${opts.faithfulFailed}`] }]) : [...faithful.units].filter(([n]) => order.some((u) => u.name === n)).map(([n, v]) => [n, opaquePlacement(v)])).map(([n, v]) => `\n// NUMBERS ${fname(n)}: ${JSON.stringify(v)}`).join('')}${fnLines.some((l) => !l.endsWith('[]')) ? '\n' + fnLines.filter((l) => !l.endsWith('[]')).join('\n') : ''}`;
  if (opts.preludeOut) {
    const preludeText = `// Generated by lean-ts translate (version 2): shared declarations. Identical for parent and candidate, or the gate refuses.\n` + pre.map((t) => `// PRELUDE ${t.match(/^(?:datatype|type|function|predicate)\s+([A-Za-z0-9_]+)/)?.[1] ?? hash(t)}\n${t}\n// END PRELUDE`).join('\n') + '\n';
    return { main: `${header}\ninclude "${path.basename(opts.preludeOut)}"\n\n${main}\n`, prelude: preludeText, opaque: opaqueByUnit };
  }
  return { main: [header, ...pre, main].join('\n\n') + '\n', prelude: null, opaque: opaqueByUnit };
}

const isMain = path.resolve(process.argv[1] ?? '') === selfPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const opts = { real: false, requires: [], ensures: [], invariants: [], core: false, suffix: '', only: null, project: true, preludeOut: null, heap: false, heapUnits: null };
  let file = null, fn = null, out = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--fn') fn = args[++i];
    else if (a === '--out') out = args[++i];
    else if (a === '--prelude') opts.preludeOut = args[++i];
    else if (a === '--real') opts.real = true;
    else if (a === '--core') opts.core = true;
    else if (a === '--exact-numbers') opts.exactNumbers = true; // the exact reading of every number (a spec proof of one program, conformance.json); lane A's equivalence path never passes it
    else if (a === '--suffix') opts.suffix = args[++i] ?? '';
    else if (a === '--only') opts.only = parseUnitList(args[++i]);
    else if (a === '--effectful') opts.effectful = parseUnitList(args[++i]);
    else if (a === '--project') opts.project = args[++i];
    else if (a === '--no-project') opts.project = false;
    else if (a === '--tolerant') opts.tolerant = true;
    else if (a === '--heap') opts.heap = true;
    else if (a === '--callee-facts') { const v = args[++i]; opts.calleeFacts = v === 'pending' ? 'pending' : readFacts(v) ?? { keys: {} }; } // callee-facts.mjs: `pending` (admission) or lane B's confirmed facts of this side, { keys }
    else if (a === '--heap-units') { opts.heap = true; opts.heapUnits = parseUnitList(args[++i]); }
    else if (a === '--report') opts.reportOut = args[++i];
    else if (a === '--requires') opts.requires.push(args[++i]);
    else if (a === '--ensures') opts.ensures.push(args[++i]);
    else if (a === '--invariant') {
      const v = args[++i]; const m = v.match(/^(\d+):(.*)$/);
      opts.invariants.push(m ? { loop: Number(m[1]), expr: m[2] } : { loop: null, expr: v });
    } else if (!a.startsWith('--') && !file) file = a;
    else { console.error(`unknown argument ${a}`); process.exit(2); }
  }
  if (!file || !out || (!fn && !opts.core)) {
    console.error('usage: translate.mjs <file.ts> --core --out <file.dfy> [--prelude <file.dfy>] [--suffix parent|candidate] [--only f,g] [--real] [--project <tsconfig>|--no-project]\n       translate.mjs <file.ts> --fn <name> --out <file.dfy> [--real] [--requires E] [--ensures E] [--invariant [N:]E]');
    process.exit(2);
  }
  try {
    const res = translate(file, fn, opts);
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(out, res.main);
    if (opts.preludeOut) { fs.mkdirSync(path.dirname(path.resolve(opts.preludeOut)), { recursive: true }); fs.writeFileSync(opts.preludeOut, res.prelude); }
    console.log(`wrote ${out}${opts.preludeOut ? ` and ${opts.preludeOut}` : ''}`);
  } catch (e) {
    if (e instanceof Unsupported) { console.error(`translate: ${e.message}`); process.exit(1); }
    throw e;
  }
}

// (lane hs-pre-unit, design/hs-pre-unit.md) the analyses map of one reading context (the loaded source and checker, the
// project setting, the exact or faithful numbers) inside the map a caller shares across the units of a file (lower.mjs
// lowerFile): every context it has seen keeps its own analyses, so a translation that reads the other context and comes
// back finds them still built. An analysis is a function of its context alone (the map served it to every unit of one
// context before); cline#13652's lint built the admission and the faithful rewrite of its 33 files 125 times each.
// LEAN_BREAK=hs-pre-contexts: one context, the map cleared when the next translation reads another, as before
function analysisContext(shared, given, project, exact) {
  const same = (c) => c.sf === given.sf && c.checker === given.checker && c.project === project && c.exact === exact;
  if (broken('hs-pre-contexts')) {
    const previous = shared.get(ANALYSIS_CONTEXT);
    if (!previous || Array.isArray(previous) || !same(previous)) { shared.clear(); shared.set(ANALYSIS_CONTEXT, { sf: given.sf, checker: given.checker, project, exact, map: new Map() }); }
    return shared.get(ANALYSIS_CONTEXT).map;
  }
  let list = shared.get(ANALYSIS_CONTEXT);
  if (!Array.isArray(list)) { shared.clear(); shared.set(ANALYSIS_CONTEXT, list = []); }
  let context = list.find(same);
  if (!context) list.push(context = { sf: given.sf, checker: given.checker, project, exact, map: new Map() });
  return context.map;
}
// (lane hs-pre-unit) the subset gate's admission of a translation's units is read off the admission of every unit of the
// file (wholeAdmission), the findings of the translation's own units kept (translateOnce filters them by unit, as it
// filters an admission of its ranges): a unit's findings are its own walk's, whichever other units the admission walks
// (lint/lint.mjs admissionFindings walks a unit whose lines meet a range, the units enclosing it too, and the lint's once
// over many spans rests on the same reading: pr.mjs changedUnits). Every unit's translation admitted its own ranges again,
// the whole-file preparation (normalisation, callback environments, exceptions, generators) with it: n8n#42505's lint,
// 11 of 30 s. The faithful reading's site-steps admission is that admission already, so no admission is added. The promise
// readings are the whole admission's: each names its own node, read only where the translation meets that node.
// LEAN_BREAK=hs-pre-whole: the ranges admitted, once per ranges; hs-pre-admissions (and hs-pre-contexts): at each use, as before
function gateAdmission(opts, normalised, project, ranges, readingsOut, admit, allRanges) {
  const shared = opts.fileAnalysis, ADMISSIONS = (gateAdmission.key ??= Symbol('gate admissions')); // a function's own key: this file's main block (above) runs before a const here is set
  if (!shared || broken('hs-pre-admissions') || broken('hs-pre-contexts')) return admit(readingsOut);
  if (!broken('hs-pre-whole')) { let all = null; return wholeAdmission(opts, normalised, project, readingsOut, (out) => admit(out, all ??= allRanges())); }
  if (!shared.has(ADMISSIONS)) shared.set(ADMISSIONS, new Map());
  const byReading = shared.get(ADMISSIONS);
  if (!byReading.has(normalised)) byReading.set(normalised, new Map());
  const memo = byReading.get(normalised), key = JSON.stringify([project, ranges]);
  if (!memo.has(key) || memo.get(key).loaded !== opts.loaded) { const readings = new Set(); memo.set(key, { loaded: opts.loaded, findings: admit(readings), readings }); }
  const { findings, readings } = memo.get(key);
  for (const k of readings) readingsOut.add(k);
  return structuredClone(findings);
}
// (lane hs-pre-unit) the admission of every unit of the file as written, once per shared map and written reading (both
// numbers readings share it): each use gets its own copy of the findings and adds the promise readings it collected.
// Without a shared map, or under LEAN_BREAK=hs-pre-whole (or hs-pre-admissions, hs-pre-contexts): admitted at each use
function wholeAdmission(opts, normalised, project, readingsOut, admitAll) {
  const shared = opts.fileAnalysis, WHOLE = (wholeAdmission.key ??= Symbol('whole admissions'));
  if (!shared || broken('hs-pre-whole') || broken('hs-pre-admissions') || broken('hs-pre-contexts')) return admitAll(readingsOut);
  if (!shared.has(WHOLE)) shared.set(WHOLE, new Map());
  const byReading = shared.get(WHOLE), key = JSON.stringify([project]);
  if (!byReading.has(normalised)) byReading.set(normalised, new Map());
  const memo = byReading.get(normalised);
  if (!memo.has(key) || memo.get(key).loaded !== opts.loaded) { const readings = new Set(); memo.set(key, { loaded: opts.loaded, findings: admitAll(readings), readings }); }
  const { findings, readings } = memo.get(key);
  for (const k of readings) readingsOut.add(k);
  return structuredClone(findings);
}
