// A test for a unit no parent holds (design/new-unit-test.md): lean ran the unit on drawn inputs and recorded what each
// closed call returned or threw (new-unit.mjs runNew: a closed call is one the declared types admit and that asked nothing
// of lean's world). The cases below restate those observations as a test the repository's own runner can run. The test
// locks the unit's behaviour as submitted; it finds no bug by itself. Beside it the record keeps the numbers that say what
// the test is: the unit's statements the kept cases complete, and the mutants lean plants in the unit that the cases tell
// apart. Before it is proposed, the test runs under lean's own runner model (new-tests.mjs) against the candidate: every
// case must pass and the run must ask nothing of the world.
import fs from 'node:fs';
import { isBuiltin } from 'node:module';
import { importsTarget } from './repo-map.mjs'; // (lane r3-hash-imports) a package.json imports specifier, as Node resolves it
import path from 'node:path';
import { broken } from '../break.mjs';
import {assessRequests, frozenData} from './closed-observation.mjs';
import {projectRootOf} from './fakes/fs.mjs';
import { HOST_GLOBAL_SPECS } from './load-builtins.mjs'; // (m-merge-lean, design/load-builtin-answers.md)
import { kidsOf } from '../patch.mjs'; // (m-hard-ask) an element's children read one way (tests/children-shapes.mjs)
import { isComponent, RENDERED, renderEntryOf } from '../components.mjs'; import { RENDER_RUNTIMES, HOOK_MODULES, hookNamed } from './render-runtimes.mjs'; // (m-hard-ask, design/component-source.md); (lane m-reach) the render-runtime table
import { realGraph } from './fakes/lib/installed.mjs'; // (lane m-hard-ask) the real graph's attempt (design/new-unit-installed.md)
import { memberStub, HOST_ROWS, freeNameAnswered, globalKind } from './world.mjs'; // (lane w9cs) a member of a host global read or called: the member stub (design/w9cs-world-model.md); (lane w9es) the rows' stub kinds
import { platformMember } from './fakes/web/platform.mjs'; // (lane hs-world-globals) a platform object's member typed a primitive
import { runTests, ofRunner, TEST_MODULES } from './new-tests.mjs'; // (lane w9dj) ofRunner: the runner's own surface, shared with the loader's readers
import { environmentOf, runnerHasPage, ownRun, namingRun, siblingRun, readsAs, aliasTarget } from './environment.mjs'; // (lane w9cs3) the runner's globals, read off the test configuration; (lane hs-runner-manifest) the repository's run of a file
import { ownMember, ownNames } from './fakes/pure.mjs'; // (lane hs-builtin-class) a builtin's member lean linked as Node's own
import { inputsFor, WORLD, changedTurn } from './gen.mjs';
import { admitted, edgeInput, member } from './declared.mjs';
import { HANDED_CALL, specOf, fits } from './spec.mjs';
import { pickUnit, observe, treeOf, registerSide, AID_DRIVE_FNS } from './run.mjs'; // (lane w9g11) registerSide: a mutant's or a sibling's copy stands for the candidate
import { Environment, render, enterWorld, renderedAs, roundTrip } from './fake.mjs';
import { sitesOf, mutate } from './mutate.mjs';
import { setVirtual, sourceText, callbackCalls, withDriveFns, handedDraws, requestsOf, exportKind, classExport, freshInput, resumeReach, pastLoad, loaderModel, withRunRecord } from './new-unit.mjs';
import { ts, loadProgramOptions, pathsKeyMatches } from '../common.mjs';
import { jestModuleKind, jestTestForm, testSelection, launcherOf, wholeNames, nodeTypeRefusal } from './environment.mjs'; import { runnerRow, runnersWith, mockRow } from './runner-table.mjs'; // (m-hard-ask, design/jest-module-kind.md); (lane m-reach) the runner dialect table
import { CLOCK_EPOCH } from './record.mjs';
import { flowStripped } from './flow-syntax.mjs'; // (lane w9ea) a Flow file read as the loader reads it
import { clockBound, cpuMs } from './cpu-clock.mjs'; // (lane w9cx) the mutant loop's bound is CPU time of the thread
import { addInput, completingAim, statementTable, summaryOf } from './behaviour.mjs'; // (lane w9ct) the behaviour record the writer prints (design/w9ct-behaviour-records.md)
import { MEASURE_SEARCH, searchInputs, applyRecipe, recipeText, MEET_TIER } from './search.mjs'; // (lane w3d) the reach search of the pair path, on the unit's own statements (design/w3d-writer-reach.md)

import { stateObservers, constructorLookup, preparationRoutes, arrayMoves, literalData, observedReturn, separatingValue, eachSurvivor, searchCounts, EXAMPLE_SHARE } from './written-examples.mjs';

export const CASES = 12; // the cases a proposed test holds at most (design/constants.md)
// (lane m-speed) LEAN_UNIT_TRACE=1, a measuring aid off by default: a new unit's thread CPU by stage, each stage's own
// time (a stage inside another is not counted twice); new-unit.mjs runNew prints one stderr line `lean new-unit-trace`
// at the unit's end, never in a record (a CPU reading in a record breaks two runs' byte-equality)
export const stageClock = (() => {
  // (design/stage-cpu.md) on under the measuring aid too (LEAN_MEASURE_SEARCH=1): the unit's record holds its report
  if (process.env.LEAN_UNIT_TRACE !== '1' && process.env.LEAN_MEASURE_SEARCH !== '1') return { on: false, enter() {}, leave() {}, take() { return null; }, loaded() {}, report() { return null; }, now() { return 0; } };
  const now = () => { const u = typeof process.threadCpuUsage === 'function' ? process.threadCpuUsage() : process.cpuUsage(); return (u.user + u.system) / 1000; };
  let stack = [], starts = [], at = now(), acc = {}, incl = {}, loads = { count: 0, ms: 0 }, t0 = at, p0 = process.cpuUsage();
  const charge = () => { const t = now(); const top = stack.length ? stack[stack.length - 1] : 'other'; acc[top] = (acc[top] ?? 0) + t - at; at = t; };
  const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)]));
  return { on: true, now, enter(n) { charge(); stack.push(n); starts.push(now()); }, leave() { charge(); const n = stack.pop(), s = starts.pop(); if (n !== undefined && s !== undefined) incl[n] = (incl[n] ?? 0) + now() - s; },
    loaded(ms) { loads.count++; loads.ms += ms; }, // (design/stage-cpu.md) a module load of the unit (new-unit.mjs loadCandidate), inside whatever stage made it
    report() { charge(); const phases = round(acc), p = process.cpuUsage(p0); return { phases, inclusive: round(incl), loads: { count: loads.count, ms: Math.round(loads.ms) }, sumMs: Object.values(phases).reduce((a, b) => a + b, 0), threadMs: Math.round(now() - t0), processMs: Math.round((p.user + p.system) / 1000) }; },
    take() { charge(); const r = round(acc); acc = {}; incl = {}; loads = { count: 0, ms: 0 }; stack = []; starts = []; t0 = now(); p0 = process.cpuUsage(); return r; } };
})();
export const timedStage = async (name, f) => { stageClock.enter(name); try { return await f(); } finally { stageClock.leave(); } };
export const MUTANTS = 24; // the mutants planted in the unit at most, every kind once first (design/constants.md)
export const KILL_MS = 60000; // the CPU time the mutant loop may take per unit (design/w9cx-cpu-bounds.md; the wall a far guard)

// a rendered value (fake.mjs render) holds a value of lean's world, or one no test can restate by value
const WORLD_TAGS = ['$fake', '$fn', '$deep', '$cycle', '$symbol'];
// (lane hs-stable-assertions) the types a place of a re-drawn value may be asserted by (`{ $any: <name> }`, expect dialects)
const TYPED_ANY = ['Function', 'Object', 'Number', 'String', 'Boolean'];
// (lane w9em, design/w9em-send-draws.md) a symbol a test makes: one lean drew (fake.mjs render `at`: the test declares it
// once, `const sym_<at> = Symbol(description)`, and passes that const wherever the draw held it, so identity holds) or a
// registered one (`Symbol.for` of its key). A symbol the world made stays a world value. LEAN_BREAK=w9em-drawn-symbols:
// every symbol is the world's, as before
const madeSymbol = (v) => !!v && typeof v === 'object' && Object.hasOwn(v, '$symbol') && (typeof v.at === 'string' || v.for === true) && !broken('w9em-drawn-symbols');
export const symbolName = (at) => `sym_${at.replace(/[^\w$]+/g, '_').replace(/_+$/, '')}`;
// the declarations of the drawn symbols a case's values hold, in the order first met
export function symbolDefs(c) {
  const out = new Map(), seen = new WeakSet();
  const walk = (v, d) => {
    if (!v || typeof v !== 'object' || d > 16 || seen.has(v)) return; seen.add(v);
    if (madeSymbol(v) && typeof v.at === 'string') { const n = symbolName(v.at); if (!out.has(n)) out.set(n, `const ${n} = Symbol(${v.$symbol === null ? '' : JSON.stringify(v.$symbol)});`); return; }
    for (const x of Array.isArray(v) ? v : Object.values(v)) walk(x, d + 1);
  };
  for (const k of ['args', 'argsShown', 'receiver', 'worldAnswers', 'outcome', 'left', 'callbacks', 'drives', 'handed']) walk(c[k], 0);
  return [...out.values()];
}
export function holdsWorld(v, depth = 0) {
  if (!v || typeof v !== 'object' || depth > 12) return false;
  if (Array.isArray(v)) return v.some((x) => holdsWorld(x, depth + 1));
  if (madeSymbol(v)) return false;
  for (const t of WORLD_TAGS) if (Object.hasOwn(v, t)) return true;
  if (Object.hasOwn(v, '$promise') && !Object.hasOwn(v, 'settled')) return true;
  return Object.values(v).some((x) => holdsWorld(x, depth + 1));
}
const holdsUndefined = (v, depth = 0) => !!v && typeof v === 'object' && depth < 12 && (Object.hasOwn(v, '$undefined') || (Array.isArray(v) ? v : Object.values(v)).some((x) => holdsUndefined(x, depth + 1)));

// ----- (lane hs-own-location, design/hs-own-location.md) a value under lean's own copy of the repository -----
// lean runs the unit on a copy of the repository: pr.mjs's run folder (`<run>/sources/<repo path>`, ci/supervise.mjs
// materializeSources, whose manifest `sources.json` it writes beside the copy), or a checkout read in place (the folder
// holding `.git`; with none, the package root: run.mjs treeOf, the tree a run is given). A value the program derives from its own file's place (`__filename`, `__dirname`, `import.meta.url`, a
// path joined or resolved from them, `createRequire`'s argument) is observed under that copy, where the repository's runner
// has the file at the checkout's own path. Such a path, or a `file:` URL of one, alone or inside a text (a message), is
// printed as the same place under the runner, resolved in the test from the unit's module (the specifier the test imports
// it by: lean's self-check, which imports the unit from beside it, reads that specifier too, so both runs resolve the same
// file): a URL where lean saw a URL (`.href`), a path where it saw a path (the URL's decoded pathname). A test that is an
// ES module reads its place from `import.meta.url`, one in CommonJS from `__filename`. A path under lean's run folder
// outside the copy (a temporary file lean made) is no place of the repository: it prints as observed and the record names
// it (`location.unplaced`). Every string a test prints passes here (toSource, a thrown message, a stub's answer).
// LEAN_BREAK=hs-own-location: every string prints as observed, as before
const manifests = new Map();
const snapshotAt = (dir) => { const p = path.join(path.dirname(dir), 'sources.json'); if (!manifests.has(p)) { let m = null; try { m = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; } catch { m = null; } manifests.set(p, !!m && typeof m.repo === 'string' && Array.isArray(m.files)); } return manifests.get(p); };
export function copyOf(file) {
  for (let d = path.dirname(path.resolve(file)); ; d = path.dirname(d)) {
    if (snapshotAt(d)) return { root: d, run: path.dirname(d) };
    if (fs.existsSync(path.join(d, '.git'))) return { root: d, run: null };
    if (path.dirname(d) === d) return { root: treeOf(file), run: null }; // no checkout: the tree a run is given (its package root)
  }
}
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const urlUnsafe = (s) => s.replace(/[%#?\\\n\r\t]/g, (c) => encodeURIComponent(c)); // what pathToFileURL escapes in a path that the URL parser keeps
const PATH_END = '\\s"\'`:;,()<>\\[\\]{}|*?#'; // a character no path of the place holds as lean prints it: where the path inside a text ends
let located = null;
export function locatedScope({ candidate, importFrom, esm }) {
  if (broken('hs-own-location')) return null;
  const copy = copyOf(candidate); if (!copy) return null;
  const roots = [...new Set([copy.root, (() => { try { return fs.realpathSync(copy.root); } catch { return copy.root; } })()])];
  const alt = (xs) => xs.sort((a, b) => b.length - a.length).map(escapeRe).join('|');
  const urls = roots.map((r) => new URL(`file://${urlUnsafe(r)}`).href);
  const re = new RegExp(`(?<![\\w.~%-])(?:(${alt(urls)})|(${alt(roots)}))((?:/[^${PATH_END}]*)?)(?![^${PATH_END}])`, 'g');
  const base = `new URL('${importFrom}', ${esm ? 'import.meta.url' : `'file://' + __filename.replace(/[%#?\\\\\\n\\r\\t]/g, encodeURIComponent)`})`;
  return { re, roots, urls, run: copy.run, unitDir: path.dirname(path.resolve(candidate)), base, restated: 0, unplaced: [] };
}
export function withLocated(scope, fn) { const was = located; located = scope; try { return fn(); } finally { located = was; } }
// the match's place: the copy's root as the runner has it (a URL resolved from the unit's module, its trailing `/` cut),
// then the repository path below the root as lean saw it (the same text under the runner: a URL's escapes are the ones
// the program's own `pathToFileURL` made of the same path), or null when the path leaves the root
function placeSource(m) {
  const [, url, , rest] = m, root = url ? located.roots[located.urls.indexOf(url)] : m[2];
  let tail = rest; if (url) { try { tail = decodeURIComponent(rest); } catch { return null; } }
  const within = path.relative(root, path.join(root, tail));
  if (within.startsWith('..') || path.isAbsolute(within)) return null;
  const up = path.relative(located.unitDir, root).split(path.sep).map(urlUnsafe).join('/'), u = `new URL(${JSON.stringify(`${up || '.'}/`)}, ${located.base})`;
  return { expr: `${url ? `${u}.href` : `decodeURIComponent(${u}.pathname)`}.slice(0, -1)`, tail: rest };
}
export function stringSource(s) {
  if (!located || typeof s !== 'string') return JSON.stringify(s);
  const parts = [], texts = []; let last = 0, open = null;
  const text = (t) => { texts.push(t); open = (open ?? '') + t; }; // a literal run: the text lean saw, after the tail of a place before it
  const close = () => { if (open !== null) parts.push(JSON.stringify(open)); open = null; };
  for (const m of s.matchAll(located.re)) {
    const p = placeSource(m); if (!p) continue;
    if (m.index > last) text(s.slice(last, m.index));
    close(); parts.push(p.expr); open = p.tail; last = m.index + m[0].length; located.restated++;
  }
  if (last < s.length || !parts.length) text(s.slice(last));
  close();
  if (located.run && texts.some((t) => t.includes(located.run)) && located.unplaced.length < 4 && !located.unplaced.includes(s.slice(0, 200))) located.unplaced.push(s.slice(0, 200));
  return parts.join(' + ');
}

// ----- the source: a rendered value printed as JavaScript (LEAN_BREAK=new-test-source: every value prints as null) -----
// ----- (lane m-tail-proof, design/react-element-form.md) an outcome that holds a React element -----
// lean's JSX runtime makes an element a plain value {$el, props, children} (run.mjs jsxValue: a host tag by its name, a
// fragment '', a function component {$component: name}; props without children, the key a prop; children flattened by
// React's rules: null, undefined and booleans dropped, numbers as text). The runner's React returns its own element
// (`$$typeof`, type, key, props). The test asserts on the runner's element read into lean's form by those same rules
// (ELEMENT_FORM), against lean's tree with the key as React holds it, a string; lean's own runner model of the test, which
// returns lean's form, reads it with the key so too. A tree whose tag is one of lean's world
// (a handle, a context's provider or consumer) has no such reading: it is written as before.
// LEAN_BREAK=react-element-form: lean's form asserted on the runner's element, as before
// (m-hard-ask) both readings read lean's children as kidsOf (patch.mjs) does: none is [], one that is no list is [it];
// ELEMENT_FORM carries kidsOf's own source, since it runs in the runner, where lean's modules are not loaded
export const ELEMENT_FORM = "(function leanElement(v) { const kidsOf = " + String(kidsOf) + "; if (Array.isArray(v)) return v.map(leanElement); if (v && typeof v === 'object' && Object.prototype.hasOwnProperty.call(v, '$el') && v.props && Object.prototype.hasOwnProperty.call(v, 'children')) return { $el: v.$el, props: Object.fromEntries(Object.entries(v.props).map(([k, x]) => [k, k === 'key' && x !== null && x !== undefined && typeof x !== 'object' ? String(x) : leanElement(x)])), children: kidsOf(v.children).map(leanElement) }; if (!v || typeof v !== 'object') return v; if (v.$$typeof !== Symbol.for('react.element') && v.$$typeof !== Symbol.for('react.transitional.element')) return Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, leanElement(x)])) : v; const { children, ...props } = v.props || {}; if (v.key !== null && v.key !== undefined) props.key = v.key; const kids = []; const add = (x) => { if (x === null || x === undefined || typeof x === 'boolean') return; if (Array.isArray(x)) { x.forEach(add); return; } kids.push(typeof x === 'number' || typeof x === 'bigint' ? String(x) : leanElement(x)); }; add(children); const t = v.type; return { $el: typeof t === 'string' ? t : t === Symbol.for('react.fragment') ? '' : typeof t === 'function' ? { $component: t.name || 'anonymous' } : String(t), props: Object.fromEntries(Object.entries(props).map(([k, x]) => [k, leanElement(x)])), children: kids }; })";
const isElementValue = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && Object.hasOwn(v, '$el') && Object.hasOwn(v, 'props') && Object.hasOwn(v, 'children');
export function elementForm(v, depth = 0) { // lean's tree with React's key, or null when a part of it has no reading in the runner
  if (depth > 40) return null;
  if (Array.isArray(v)) { const out = v.map((x) => elementForm(x, depth + 1)); return out.some((x) => x === null) ? null : out; }
  if (plainRecord(v) && !broken('element-in-record')) { const out = {}; for (const [k, x] of Object.entries(v)) { const y = elementForm(x, depth + 1); if (y === null && x !== null) return null; out[k] = y; } return out; }
  if (!isElementValue(v)) return v;
  const tag = v.$el;
  if (!(typeof tag === 'string' || (tag && typeof tag === 'object' && Object.keys(tag).length === 1 && typeof tag.$component === 'string'))) return null;
  const props = {};
  for (const [k, x] of Object.entries(v.props ?? {})) { const y = elementForm(x, depth + 1); if (y === null && x !== null) return null; props[k] = k === 'key' && x !== null && x !== undefined && typeof x !== 'object' ? String(x) : y; }
  const children = elementForm(kidsOf(v.children), depth + 1); if (children === null) return null;
  return { $el: tag, props, children };
}
// (lane r3-react-reader) a plain record of lean's rendered form (no element, no marker key such as $fake, $input, $class): its fields
// are read as they stand, so an element it holds (`{ title, icon: <Icon /> }`) is read too. LEAN_BREAK=element-in-record: as before
const plainRecord = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && !isElementValue(v) && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null) && !Object.keys(v).some((k) => k.startsWith('$'));
export const holdsElementValue = (v, depth = 0) => depth <= 40 && (isElementValue(v) || (Array.isArray(v) && v.some((x) => holdsElementValue(x, depth + 1))) || (plainRecord(v) && !broken('element-in-record') && Object.values(v).some((x) => holdsElementValue(x, depth + 1))));
// (lane m-tail-proof, design/value-kind-form.md) a rendered object stated as the code's own API shows it (fake.mjs renderedAs):
// a typed array and a buffer as a literal of its own kind with its contents; an instance as its class (imported from
// where the unit's module gets it: located.classOf) with its own fields, so the test still separates a value of another
// class or other fields; an iterator by the protocol it answers, its sequence asserted by the drives that call its
// `next`. null: the plain form stands (a class no import of the test reaches: located.unnamed names it)
const BUILTIN_ERRORS = new Set(['Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'EvalError', 'URIError', 'AggregateError']);
function kindSource(v, as, shared) {
  const fields = () => Object.keys(v).map((k) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${toSource(v[k], shared)}`).join(', ');
  if (as.kind === 'typed') return as.from ? `${as.from}.from([${as.values.map((x) => toSource(x, shared)).join(', ')}])` : `new ${as.name}([${as.values.map((x) => toSource(x, shared)).join(', ')}])`; // (lane r3-roundtrip) a subclass (a Buffer) by its own from
  // (lane r3-roundtrip, design/value-round-trip.md) an object of no prototype; a box by its primitive; a view by its bytes;
  // any other object whose state is in internal slots has no source (a test would state an empty object)
  if (as.kind === 'no-prototype') return Object.keys(v).length ? `Object.assign(Object.create(null), ${plainSource(v, shared)})` : 'Object.create(null)';
  if (as.kind === 'box') return `new ${as.name === 'BigInt' || as.name === 'Symbol' ? 'Object' : as.name}(${toSource(as.value, shared)})`;
  if (as.kind === 'view') return `new DataView(new Uint8Array([${as.bytes.join(', ')}]).buffer)`;
  if (as.kind === 'slots') throw new Error(`no source for a ${as.name}: its state is in internal slots no literal restates`);
  if (as.kind === 'buffer') { if (!Array.isArray(as.bytes)) return null; return as.bytes.every((b) => b === 0) ? `new ${as.name}(${as.length})` : `((b) => (new Uint8Array(b).set([${as.bytes.join(', ')}]), b))(new ${as.name}(${as.length}))`; }
  if (as.kind === 'iterator') return shared?.fnAs === 'expect.any(Function)' ? 'expect.objectContaining({ next: expect.any(Function) })' : null;
  if (as.kind === 'instance') {
    const expr = shared?.classOf ? shared.classOf(as.ctor) : null;
    if (!expr) { if (located?.unnamed && !located.unnamed.includes(as.name)) located.unnamed.push(as.name); return null; }
    return Object.keys(v).length ? `Object.assign(Object.create(${expr}.prototype), { ${fields()} })` : `Object.create(${expr}.prototype)`;
  }
  return null;
}
export function toSource(v, shared = null) {
  if (broken('new-test-source')) return 'null';
  if (v === null) return 'null';
  if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v);
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'string') return stringSource(v);
  if (Array.isArray(v)) return `[${v.map((x) => toSource(x, shared)).join(', ')}${roundTrip() && v.length && !(v.length - 1 in v) ? ',' : ''}]`; // (lane r3-roundtrip) a hole at the end needs its own comma: `[1, ]` has length 1
  if (typeof v !== 'object') throw new Error(`no source for a ${typeof v}`);
  if (Object.hasOwn(v, '$undefined')) return 'undefined';
  if (Object.hasOwn(v, '$input')) return v.$input; // (lane w9al) an argument stubbed from lean's answers, by its name
  if (Object.hasOwn(v, '$any') && TYPED_ANY.includes(v.$any)) return `expect.any(${v.$any})`; // (lane hs-stable-assertions) a place asserted by its type
  if (Object.hasOwn(v, '$nan')) return 'NaN';
  if (Object.hasOwn(v, '$negativeZero')) return '-0';
  if (Object.hasOwn(v, '$infinity')) return v.$infinity < 0 ? '-Infinity' : 'Infinity';
  if (Object.hasOwn(v, '$bigint')) return `${v.$bigint}n`;
  if (Object.hasOwn(v, '$date')) return v.$date === 'invalid' ? 'new Date(NaN)' : `new Date(${JSON.stringify(v.$date)})`;
  if (Object.hasOwn(v, '$regex')) return v.lastIndex && roundTrip() ? `Object.assign(${String(v.$regex)}, { lastIndex: ${v.lastIndex} })` : String(v.$regex); // (lane r3-roundtrip) its position too
  if (madeSymbol(v)) return v.for ? `Symbol.for(${JSON.stringify(v.$symbol)})` : symbolName(v.at); // (lane w9em) declared by the case (symbolDefs)
  if (Object.hasOwn(v, '$map')) return `new Map([${v.$map.map(([k, x]) => `[${toSource(k, shared)}, ${toSource(x, shared)}]`).join(', ')}])`;
  if (Object.hasOwn(v, '$set')) return `new Set([${v.$set.map((x) => toSource(x, shared)).join(', ')}])`;
  const as = broken('value-kind-form') ? null : renderedAs.get(v); // (lane m-tail-proof, design/value-kind-form.md)
  if (as?.kind === 'error' && Object.hasOwn(v, '$error')) { // an error as its class with its own fields (vitest compares an error's class too)
    let base = toSource(Object.fromEntries(Object.entries(v)), shared); if (Object.keys(as.fields).length) base = `Object.assign(${base}, ${toSource(as.fields, shared)})`;
    if (!as.ctor || BUILTIN_ERRORS.has(as.name)) return base;
    const expr = shared?.classOf ? shared.classOf(as.ctor) : null;
    if (expr) return `Object.setPrototypeOf(${base}, ${expr}.prototype)`;
    if (located?.unnamed && !located.unnamed.includes(as.name)) located.unnamed.push(as.name);
  }
  if (as && as.kind !== 'error') { const k = kindSource(v, as, shared); if (k !== null) return k; }
  // (lane r3-roundtrip) an error as its own built-in class (a TypeError is no Error with a name field); one the engine raised
  // (no message in its form: its words are the engine's version's) is its class alone, `expect.any`, where the test
  // asserts with expect, and has no source otherwise
  if (Object.hasOwn(v, '$error') && roundTrip()) {
    const cls = BUILTIN_ERRORS.has(v.$error) ? v.$error : 'Error';
    if (!Object.hasOwn(v, 'message')) { if (shared?.fnAs === 'expect.any(Function)') return `expect.any(${cls})`; throw new Error(`no source for an error the engine raised (${v.$error}): its message is the engine's`); }
    const made = `new ${cls}(${stringSource(String(v.message ?? ''))})`;
    return cls === v.$error || !v.$error ? made : `Object.assign(${made}, { name: ${JSON.stringify(v.$error)} })`;
  }
  if (Object.hasOwn(v, '$url') && roundTrip() && typeof v.$url === 'string') return `new URL(${stringSource(v.$url)})`; // (lane r3-roundtrip) a URL by its href, its whole state
  if (Object.hasOwn(v, '$error')) return v.$error === 'Error' || !v.$error ? `new Error(${stringSource(String(v.message ?? ''))})` : `Object.assign(new Error(${stringSource(String(v.message ?? ''))}), { name: ${JSON.stringify(v.$error)} })`;
  if (Object.hasOwn(v, '$promise')) return `Promise.resolve(${toSource(v.settled, shared)})`;
  if (Object.hasOwn(v, '$ref')) { if (!shared) throw new Error('a shared value outside a sharing scope'); if (Object.hasOwn(v, 'value')) { shared.defs.push(`const s${v.$ref} = ${toSource(v.value, shared)};`); } return `s${v.$ref}`; }
  if (shared?.spies && typeof v.$fake === 'string' && shared.spies.has(v.$fake)) return shared.spies.get(v.$fake); // (lane w9am) a callback lean drew: the test's spy for it
  if (shared?.bound && typeof v.$fake === 'string' && shared.bound.has(v.$fake)) return shared.bound.get(v.$fake).expr; // (lane w9cq) a handle the test's load stub made: the binding that holds it
  if (shared?.fnAs && typeof v.$fn === 'string' && /^#\d+$/.test(v.$fn)) return shared.fnAs; // (lane w9am) a function the unit handed out, asserted a function (its calls are asserted after)
  for (const t of WORLD_TAGS) if (Object.hasOwn(v, t)) throw new Error(`no source for a value of lean's world (${t})`);
  const keys = Object.keys(v);
  if (!keys.length) return '{}';
  return plainSource(v, shared);
}
// a plain object's literal; an own `__proto__` key is a computed key, which defines a field (a literal `__proto__:` sets the prototype)
const plainSource = (v, shared) => `{ ${Object.keys(v).map((k) => `${k === '__proto__' && roundTrip() ? '["__proto__"]' : /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${toSource(v[k], shared)}`).join(', ')} }`;

// ----- the runner the repository uses: the nearest package.json that declares one, up to the repository root (the dialect
// the test is written in). `dir` is the unit's own package (the nearest manifest with a name or scripts): the test's home and
// what the record's paths are relative to. (lane w9dx, design/w9dx-runner-root.md) a workspace package that declares no
// runner of its own is tested by the runner a package above it declares (a monorepo's root runs jest over every package;
// the package's manifest names only its name and its exports), so the walk reads on past it; a repository root (`.git`)
// ends the walk, so a manifest outside the repository never names the runner. LEAN_BREAK=w9dx-runner-root: the nearest
// manifest alone, as before (a package with no runner of its own gets the vitest default) -----
// (lane hs-runner-manifest, design/hs-runner-manifest.md) `run`: the command the repository runs the test with (environment.mjs
// ownRun, namingRun, siblingRun: its manifest, script, command, folder and flags). With no ancestor naming a runner, the
// runner is the one a manifest anywhere in the repository runs the test lean writes (`testFile`) with, named by a path or
// a glob of its test command, else the one a test beside the unit imports (`sourceName`: the unit's repository name).
// An ancestor's `node --test` keeps its command's flags too. LEAN_BREAK=hs-runner-manifest-names: the ancestors alone
export function runnerOf(file, { testFile = null, sourceName = null } = {}) {
  let own = null;
  const at = (runner, dir, home) => ({ runner, dir: home, run: runner === 'node:test' && !broken('hs-runner-manifest-names') ? ownRun(dir, runner) : null });
  for (let dir = path.dirname(path.resolve(file)); ; dir = path.dirname(dir)) {
    const p = path.join(dir, 'package.json');
    if (fs.existsSync(p)) {
      let pkg = {}; try { pkg = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { /* a manifest that does not parse names no runner */ }
      const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) }, test = String(pkg.scripts?.test ?? '');
      const home = own ?? dir;
      if (/\bvitest\b/.test(test) || deps.vitest) return { runner: 'vitest', dir: home, run: null };
      if (/\bjest\b/.test(test) || deps.jest) return { runner: 'jest', dir: home, run: null };
      if (/\bmocha\b/.test(test) || deps.mocha) return { runner: 'mocha', dir: home, run: null };
      if (/\bnode\b.*--test\b/.test(test)) return at('node:test', dir, home);
      const launched = launcherOf(test); // (m-go-kinds, runner-launchers) a launcher names the runner it starts
      if (launched) return at(launched.runner, dir, home);
      if ((pkg.name || pkg.scripts) && own === null) { own = dir; if (broken('w9dx-runner-root')) return { runner: null, dir, run: null }; }
    }
    if (path.dirname(dir) === dir || fs.existsSync(path.join(dir, '.git'))) {
      const home = own ?? path.dirname(path.resolve(file));
      const run = (testFile && namingRun(testFile)) || siblingRun(sourceName ?? file);
      return { runner: run?.runner ?? null, dir: home, run };
    }
  }
}
// (lane hs-runner-manifest) the record's run, what the checker needs to run the test as the repository does: the manifest
// and script that name it (paths relative to the record's `dir`), the command as the script states it, the folder it runs
// in, its flags, and the command for this file alone (`command`: the runner's words and flags with the test as the operand)
function runRecord(run, dir, file, mocks) {
  if (!run) return {};
  const rel = (p) => path.relative(dir, p).split(path.sep).join('/') || '.';
  const out = { via: run.via, flags: run.flags, ...(mocks ? { mocks: 'mock.module' } : {}) };
  if (!run.command) return { run: out };
  const words = run.command.split(/\s+/).filter(Boolean), at = run.runner === 'node:test' ? words.findIndex((w) => /^(?:.*\/)?node$/.test(w)) : -1;
  const env = at > 0 ? words.slice(0, at).filter((w) => /^[A-Za-z_][A-Za-z0-9_]*=/.test(w)) : [];
  const operand = path.relative(run.cwd, file).split(path.sep).join('/');
  return { command: run.runner === 'node:test' ? [...env, 'node', ...run.flags, operand].join(' ') : null, cwd: rel(run.cwd), run: { ...out, manifest: rel(run.manifest), script: run.script, stated: run.command } };
}
// whether a file the runner loads is an ES module: .mjs/.mts, or a .js/.ts whose nearest package.json says `type: module`
function esModuleAt(file) {
  if (/\.m[jt]s$/.test(file)) return true;
  if (!/\.[jt]sx?$/.test(file)) return false;
  for (let d = path.dirname(path.resolve(file)); ; d = path.dirname(d)) { const p = path.join(d, 'package.json'); if (fs.existsSync(p)) { try { return JSON.parse(fs.readFileSync(p, 'utf8')).type === 'module'; } catch { return false; } } if (path.dirname(d) === d) return false; }
}
// (lane hs-runner-manifest) node:test's module mocks: the run's flags carry --experimental-test-module-mocks (its own words
// or NODE_OPTIONS'), so the test may call `mock.module`. LEAN_BREAK=hs-runner-manifest-mocks: never, as before
export const moduleMocks = (runner, run) => runner === 'node:test' && !broken('hs-runner-manifest-mocks') && !!run?.flags?.includes('--experimental-test-module-mocks');
// (lane hs-test-environment, design/hs-test-environment.md) vitest and jest run a test file under its own docblock's kind,
// else under the config's rule for its path, else the config's kind (environment.mjs environmentOf). Lean read the unit
// under the kind its repository's tests of the module run under (a sibling test's docblock, a per-file rule holding that
// test); where the runner gives the proposed test, at its place and with no docblock, another kind, the test states lean's
// kind in its own docblock, so the repository's runner runs it as lean did. A kind no docblock names (vitest's browser
// mode, a custom environment) is never written. LEAN_BREAK=hs-test-environment-header: no docblock, as before
const DOCBLOCK_KINDS = new Set(['node', 'jsdom', 'happy-dom', 'edge-runtime']);
function environmentHeader(candidate, testFile, dialect, options) {
  if (broken('hs-test-environment-header') || (dialect !== 'vitest' && dialect !== 'jest')) return null;
  let lean, placed; try { lean = environmentOf(candidate, options); placed = environmentOf(testFile, { text: '' }); } catch { return null; }
  if (!lean || lean.runner !== dialect || lean.kind === placed?.kind || !DOCBLOCK_KINDS.has(lean.kind)) return null;
  return { kind: lean.kind, from: lean.kindFrom, line: `/**\n * @${dialect}-environment ${lean.kind}\n */` };
}
// (lane p-runner-fail, design/untyped-text.md) a TypeScript test lean writes hands the unit lean's stand-ins and drawn
// values, which the declared types need not admit (an extra key of an object literal, a handle for a service): a jest whose
// transform is ts-jest type-checks the test file and fails it before any case ("TS2353: Object literal may only specify
// known properties"). There the text states it is not type-checked: `// @ts-nocheck` at its top, after the environment's
// docblock (which jest reads only as the file's first comment). vitest and babel-jest strip types and check none: their
// texts are unchanged. LEAN_BREAK=untyped-text: no line, as before
export function tsJestAt(file) {
  let reading = null; try { reading = environmentOf(path.resolve(file)); } catch { return false; }
  if (reading?.runner !== 'jest' || !reading.config) return false;
  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  const own = read(reading.config), files = [reading.config], dir = path.dirname(reading.config);
  for (const m of own.matchAll(/['"`]<rootDir>\/([^'"`*]+)\/\*[^'"`]*['"`]/g)) { const d = path.join(dir, m[1]); let names = []; try { names = fs.readdirSync(d); } catch { names = []; } for (const n of names) if (/\.(?:[cm]?[jt]s|json)$/.test(n)) files.push(path.join(d, n)); } // a `projects` glob's configs
  return files.some((f) => /['"`]ts-jest['"`]/.test(f === reading.config ? own : read(f)));
}
export function untypedText(text, file, checked = false) {
  if (broken('untyped-text') || !checked || typeof text !== 'string' || !/\.[cm]?tsx?$/.test(String(file)) || /^\s*\/\/ @ts-nocheck$/m.test(text)) return text;
  const doc = /^\/\*\*[\s\S]*?\*\/\n/.exec(text);
  return doc ? `${doc[0]}// @ts-nocheck\n${text.slice(doc[0].length)}` : `// @ts-nocheck\n${text}`;
}
// where the test file goes: the package's `__tests__` folder beside the unit when the package uses one, else beside the unit
// `sourceName` (lane w9bg): the file's repository name when lean reads it from a temporary sibling (pr.mjs)
function placeOf(file, unit, runner, sourceName = null) {
  const dir = path.dirname(path.resolve(file)), ext = path.extname(file) || '.ts';
  const base = path.basename(sourceName ?? file, ext), name = `${base}.${unit.replace(/[^\w$]+/g, '_')}.lean.test${ext}`;
  const tests = path.join(dir, '__tests__');
  const useFolder = fs.existsSync(tests) && fs.statSync(tests).isDirectory();
  const place = { file: useFolder ? path.join(tests, name) : path.join(dir, name), importFrom: `${useFolder ? '../' : './'}${base}` };
  const chosen = selectedPlace(place, dir, base, unit);
  placings.set(`${dir}\0${path.basename(chosen.file)}`, chosen);
  return chosen;
}
// (m-hard-ask, design/test-placement.md) each place by the unit's folder (its candidate's) and the test's name: the record
// (withAbsent, handed that candidate and the record's file) finds its own place, whatever other unit placeOf served since
const placings = new Map();
// (m-hard-ask, design/test-placement.md) a test the runner runs only where its own selection names it (environment.mjs
// testSelection, one reading per runner row). The place above, when selected, stays; else the nearest folder that holds a test the
// projects select, the test named as that test is (its extension, the first of lean's names the projects select there),
// its import of the unit from there; with no such folder, no test, the reason named (`refused`). A selection lean cannot
// read keeps the place, the reason kept (`placement.kept`). `moved`: the folder the test left (its relative specifiers
// other than the unit's are rebased at the record, placedRecord). LEAN_BREAK=test-placement: the place above, as before
const LEAN_NAMES = ['.lean.test', '.lean-test', '.lean.spec', '.lean-spec', '-lean.test', '-lean-test'];
function selectedPlace(place, dir, base, unit) {
  if (broken('test-placement')) return place;
  let sel = null; try { sel = testSelection(place.file); } catch { sel = null; }
  if (!sel) return place;
  if (sel.unread) return { ...place, placement: { kept: sel.unread } };
  if (sel.selects(place.file)) return place;
  const u = unit.replace(/[^\w$]+/g, '_'), at = path.relative(dir, place.file);
  for (const { dir: d, example } of sel.nearest(place.file)) {
    const tx = /(\.[cm]?[jt]sx?)$/.exec(example)?.[1] ?? path.extname(place.file);
    const f = LEAN_NAMES.map((n) => path.join(d, `${base}.${u}${n}${tx}`)).find((x) => sel.selects(x));
    if (!f) continue;
    let imp = path.relative(d, path.join(dir, base)).split(path.sep).join('/'); if (!imp.startsWith('.')) imp = `./${imp}`;
    return { file: f, importFrom: imp, moved: dir, placement: { moved: { from: at, to: path.relative(dir, f), why: `the package's ${sel.runner} selection (${path.basename(sel.config ?? 'package.json')}) names no test at ${at}` } } };
  }
  // (m-go-kinds, selection-by-path) a runner whose run names one file under the package's own config runs the test where
  // lean took it; the record says it lies outside the selection. LEAN_BREAK=selection-by-path: refused, as before
  if (sel.byPath && !broken('selection-by-path')) return { ...place, placement: { outside: `outside the package's ${sel.runner} selection (${path.basename(sel.config ?? 'package.json')}): it names no test at ${at}, and none of its selected test folders takes a lean test; the test stays at its place, and the ${sel.runner} run names it by path under the package's own config` } };
  return { ...place, refused: `the package's ${sel.runner} selection (${path.basename(sel.config ?? 'package.json')}) names no test at ${at}, and none of its selected test folders takes a lean test (or there is none): the repository's runner would find no test` };
}
// the record's text at its moved place: each relative specifier but the unit's, written from the unit's folder, is
// rebased to the test's folder (lean's runner model ran it beside the unit, its imports as written there)
function placedRecord(rec, place) {
  if (rec && place?.placement && !place.moved) return { ...rec, placement: place.placement }; // the place kept, and why
  if (!rec || !place?.moved || typeof rec.text !== 'string') return rec;
  const to = path.dirname(place.file);
  const rebase = (spec) => { if (!spec.startsWith('.') || spec === place.importFrom || spec.startsWith(`${place.importFrom}.`)) return spec; let r = path.relative(to, path.resolve(place.moved, spec)).split(path.sep).join('/'); if (!r.startsWith('.')) r = `./${r}`; return r; };
  const text = rec.text.replace(/((?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\b(?:jest|vi)\.(?:mock|unstable_mockModule|doMock|requireActual|importActual)\s*\(\s*))(['"])(\.{1,2}\/[^'"\n]*)\2/g, (all, pre, q, spec) => `${pre}${q}${rebase(spec)}${q}`);
  return { ...rec, text, placement: place.placement };
}

// (lane hs-new-code, design/hs-new-code.md) a test of an added module's evaluation, for the repository's runner: one case
// that imports the module afresh and asserts every key lean saw it export. Written only when lean's n seeded evaluations
// never threw and the module exports a key (a module that exports nothing is a script: its import runs its work, never
// a test's to start); the import is the module's evaluation under the runner's own resolution and setup, so a pass says
// it loads there with no throw and exports what lean read. vitest and jest dialects (their `import()` and expect); any
// other runner: a coverage record. LEAN_BREAK=hs-new-module-test: none written
// (lane hs-newunit-world, design/hs-newunit-world.md) the load's world of a module whose writer is handed no load (run.mjs
// observes the module; the writer gets its exports): read off the text. `globals`: the names the module reads in a value
// position at its top level (outside every function body, never as `typeof`'s operand, which reads no value), that no
// scope of the file declares and lean's loader answers when the load throws on them (world.mjs freeNameAnswered: a
// bridge or platform name). `lacking`: each bare specifier the module or a repository file it imports names (a static
// walk, relative imports, WALK_FILES at most), whose package a manifest on the way up declares and no install holds
// (lacksInstall): the names imported from it, for its mock
const MODULE_WALK = 200;
const EXTS = ['', '.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs', '/index.ts', '/index.tsx', '/index.js', '/index.mjs'];
function declaredUp(name, from) {
  for (let d = path.dirname(path.resolve(from)); ; d = path.dirname(d)) {
    let pj = null; try { pj = JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')); } catch { pj = null; }
    if (pj && ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].some((k) => pj[k] && typeof pj[k] === 'object' && Object.hasOwn(pj[k], name))) return true;
    if (path.dirname(d) === d) return false;
  }
}
// (lane r3-hash-imports) the modules the observed test mocks: those no install holds, and those the load held because
// nothing resolves them (heldUndeclaredAt: no file, no install, no manifest names them, as `$app/env/public` at the end of
// a page's chain), whose load fails in the runner; a module that loads and is asked nothing stays real.
// LEAN_BREAK=hash-imports: the lacking ones alone, as before
function lackingOrHeld(candidate) { const w = moduleLoadWorld(candidate); return broken('hash-imports') ? w.lacking : new Map([...w.lacking, ...w.held]); }
export function moduleLoadWorld(candidate) {
  const out = { globals: [], lacking: new Map(), held: new Map() };
  if (broken('hs-newunit-world-load-globals') && broken('hs-newunit-world-absent-packages')) return out;
  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
  const src0 = read(candidate); if (src0 === null) return out;
  const globals = new Set();
  const topReads = (file, text) => { // a file's top-level reads of names no scope of it declares
    const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : /\.[cm]?js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS);
    const declared = new Set(), reads = new Set();
    const declares = (p) => ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p) || ts.isFunctionExpression(p) || ts.isClassDeclaration(p) || ts.isClassExpression(p) || ts.isBindingElement(p) || ts.isImportClause(p) || ts.isImportSpecifier(p) || ts.isNamespaceImport(p) || ts.isImportEqualsDeclaration(p) || ts.isEnumDeclaration(p) || ts.isModuleDeclaration(p);
    const ambient = (d) => { for (let x = d; x && !ts.isSourceFile(x); x = x.parent) if (ts.canHaveModifiers(x) && ts.getModifiers(x)?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword)) return true; return false; };
    const notValue = (n, p) => (ts.isPropertyAccessExpression(p) && p.name === n) || ((ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isGetAccessor(p) || ts.isSetAccessor(p) || ts.isEnumMember(p) || ts.isPropertySignature(p)) && p.name === n) || ts.isQualifiedName(p) || ts.isJsxAttribute(p) || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p) || ts.isExportSpecifier(p) || (ts.isBindingElement(p) && p.propertyName === n) || (ts.isImportSpecifier(p) && p.propertyName === n) || ts.isMetaProperty(p) || ts.isTypeOfExpression(p);
    const walk = (n, top) => {
      if (ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n)) return;
      if (ts.isIdentifier(n) && n.parent) { if (declares(n.parent) && n.parent.name === n) { if (!ambient(n.parent)) declared.add(n.text); } else if (top && !notValue(n, n.parent)) reads.add(n.text); }
      ts.forEachChild(n, (k) => walk(k, top && !(ts.isFunctionLike(n) && n.body && k === n.body)));
    };
    walk(sf, true);
    if (!broken('hs-newunit-world-load-globals')) for (const x of reads) if (!declared.has(x) && freeNameAnswered(x)) globals.add(x);
  };
  // every repository file the module's evaluation evaluates (its relative imports, re-exports among them: react's forks
  // read `$$$config` in a module they `export *` from)
  const seen = new Set([path.resolve(candidate)]), queue = [path.resolve(candidate)];
  while (queue.length) {
    const at = queue.shift(), raw = at === path.resolve(candidate) ? src0 : read(at); if (raw === null) continue;
    const src = /\.[cm]?jsx?$/.test(at) ? flowStripped(raw, at) : raw; // (lane w9ea) a Flow file's annotations blanked, as the loader reads it
    topReads(at, src);
    const sf = ts.createSourceFile(at, src, ts.ScriptTarget.Latest, true);
    for (const st of sf.statements) {
      const spec = (ts.isImportDeclaration(st) || ts.isExportDeclaration(st)) && st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier) ? st.moduleSpecifier.text : null;
      if (!spec || (ts.isImportDeclaration(st) && st.importClause?.isTypeOnly) || (ts.isExportDeclaration(st) && st.isTypeOnly)) continue;
      // (lane r3-hash-imports) a package.json "imports" specifier names the package's own file: walked as a relative one is
      // (repo-map.mjs importsTarget), so a module the chain reaches past it is seen. LEAN_BREAK=hash-imports: not walked
      if (spec.startsWith('#') && !broken('hash-imports')) { const t = importsTarget(at, spec); if (t?.file) { if (!seen.has(t.file) && seen.size < MODULE_WALK && !/node_modules/.test(t.file)) { seen.add(t.file); queue.push(t.file); } continue; } }
      if (spec.startsWith('.')) {
        const base = path.resolve(path.dirname(at), spec), tries = [...EXTS.map((e) => base + e), ...(/\.[cm]?js$/.test(base) ? ['.ts', '.tsx', '.mts', '.cts'].map((e) => base.replace(/\.[cm]?js$/, e)) : [])];
        const f = tries.find((x) => { try { return fs.statSync(x).isFile(); } catch { return false; } });
        if (f && !seen.has(f) && seen.size < MODULE_WALK && !/node_modules/.test(f)) { seen.add(f); queue.push(f); }
        continue;
      }
      if (!TEST_MODULES.has(spec) && !TEST_MODULES.has(packageOf(spec)) && !loaderModel(spec) && heldUndeclaredAt(spec, at)) { const names = out.held.get(spec) ?? new Set(); out.held.set(spec, names); const nb = ts.isImportDeclaration(st) ? st.importClause?.namedBindings : null; if (nb && ts.isNamedImports(nb)) for (const e of nb.elements) if (!e.isTypeOnly) names.add((e.propertyName ?? e.name).text); continue; } // (lane q-runner, design/held-undeclared.md) a module lean's loader held as a handle: the module test's (`held`), not the observed form's
      if (TEST_MODULES.has(spec) || TEST_MODULES.has(packageOf(spec)) || loaderModel(spec) || (!lacksInstall(spec, at) && !loadsLacking(spec, at) && !unreadInstall(spec, at)) || (lacksInstall(spec, at) && !declaredUp(packageOf(spec), at) && !runnerLacks(spec, at))) continue; // (lane p-runner-fail) or an installed package whose load requires one the runner lacks (loadsLacking) // a runner's own module is the runner's
      const names = out.lacking.get(spec) ?? new Set(); out.lacking.set(spec, names);
      const nb = ts.isImportDeclaration(st) ? st.importClause?.namedBindings : null;
      if (nb && ts.isNamedImports(nb)) for (const e of nb.elements) if (!e.isTypeOnly) names.add((e.propertyName ?? e.name).text);
    }
  }
  out.globals = [...globals].sort();
  return out;
}
// ----- (lane q-runner, design/global-object-names.md) the global object by a browser's name, read at load -----
// lean's sandbox binds `window` and `self` to its global object under every kind (run.mjs installEnvironment), as a
// browser does; Node holds neither. A module whose load reads one of them unguarded (`window?.matchMedia?.(...)` at its
// top level: optional chaining guards the member, not the name) loads in lean and throws `ReferenceError: window is not
// defined` in a runner whose kind is node, before any case. Where the test runs under node, the names the unit's load
// graph reads so are stated before the module evaluates, as lean's sandbox had them: the global object
// (loadPreamble). The graph: the module's relative imports and those its runner's aliases or tsconfig `paths` send to a
// file of the checkout, at most MODULE_WALK files, no installed package; a read under `typeof`, a member name, or a
// binding a scope of the file declares is none. LEAN_BREAK=global-object-names: no name stated, as before
export const GLOBAL_OBJECT_NAMES = new Set(['window', 'self']);
// A page alias may be restated only for the storage write recorded by our
// finite-map model. An identity check, a different member, an escaped store
// or an unmodelled page value still follows the ordinary refusal.
export function pageWriteReference(node) {
  if (!GLOBAL_OBJECT_NAMES.has(node.text) || broken('page-observations')) return null;
  const write = ref => {
    const area = ref.parent, method = area?.parent, call = method?.parent;
    if (!area || !ts.isPropertyAccessExpression(area) || area.expression !== ref ||
        !method || !ts.isPropertyAccessExpression(method) || method.expression !== area ||
        !call || !ts.isCallExpression(call) || call.expression !== method) return null;
    return HOST_ROWS[area.name.text]?.write === method.name.text ? area.name.text : null;
  };
  let fn = node.parent;
  while (fn && !ts.isFunctionLike(fn)) fn = fn.parent;
  if (!fn?.body) return null;
  let area = write(node);
  if (!area && ts.isTypeOfExpression(node.parent)) {
    const visit = n => {
      if (ts.isFunctionLike(n)) return;
      if (ts.isIdentifier(n) && n.text === node.text) area ??= write(n);
      ts.forEachChild(n, visit);
    };
    visit(fn.body);
  }
  return area ? `page storage ${node.text} ${area}` : null;
}

function pageWriteAnswers(c, world, dialect) {
  if (broken('page-observations') || !runnerRow(dialect)?.mockApi || c.via || c.receiver ||
      c.drives?.length || !Object.hasOwn(c.outcome ?? {}, 'returned') || world.pending?.length || world.answers.length || !world.trace.length) return null;
  const entries = [...new Set(world.graph ?? [])];
  if (entries.length !== 1) return null;
  const match = /^page storage (\w+) (\w+)$/.exec(entries[0]);
  if (!match || !GLOBAL_OBJECT_NAMES.has(match[1])) return null;
  const [, alias, area] = match, operation = HOST_ROWS[area]?.write;
  if (!operation) return null;
  const tracePath = `global:${area}.${operation}`;
  if (!world.trace.every(t => t.op === 'call' && t.path === tracePath && t.args?.length === 2 && t.args.every(x => typeof x === 'string'))) return null;
  return world.trace.map(t => ({kind:'page-write', alias, area, member:operation, op:t.op, path:t.path, args:t.args, shown:{returns:{$undefined:true}}}));
}

const globalObjectSeen = new Map();
export function globalObjectLoads(candidate, testFile, dialect, environmentOptions) {
  if (broken('global-object-names') || !runnerRow(dialect)?.globalObjectNames) return [];
  let kind = null; try { kind = environmentHeader(candidate, testFile, dialect, environmentOptions)?.kind ?? environmentOf(testFile, { text: '' })?.kind ?? null; } catch { kind = null; }
  if (kind !== 'node') return [];
  const abs = path.resolve(candidate);
  if (globalObjectSeen.has(abs)) return globalObjectSeen.get(abs);
  let reading = null; try { reading = environmentOf(abs); } catch { reading = null; }
  const cfg = ts.findConfigFile(path.dirname(abs), ts.sys.fileExists, 'tsconfig.json');
  let options = null; if (cfg) { try { options = loadProgramOptions(abs, cfg).options; } catch { options = null; } }
  const pathKeys = Object.keys(options?.paths ?? {});
  const fileOf = (spec, from) => {
    if (spec.startsWith('.')) { const base = path.resolve(path.dirname(from), spec); return [...EXTS.map((e) => base + e), ...(/\.[cm]?js$/.test(base) ? ['.ts', '.tsx', '.mts', '.cts'].map((e) => base.replace(/\.[cm]?js$/, e)) : [])].find((x) => { try { return fs.statSync(x).isFile(); } catch { return false; } }) ?? null; }
    const a = reading ? aliasTarget(reading, spec) : null; if (a?.file) return a.file;
    if (!options?.paths || !pathsKeyMatches(pathKeys, spec)) return null; // a package's name: no file of the checkout
    const r = ts.resolveModuleName(spec, from, options, ts.sys).resolvedModule;
    return r && !r.isExternalLibraryImport && !/\.d\.[cm]?ts$/.test(r.resolvedFileName) ? path.resolve(r.resolvedFileName) : null;
  };
  const names = new Set(), seen = new Set([abs]), queue = [abs];
  while (queue.length && names.size < GLOBAL_OBJECT_NAMES.size) { // every name found: the rest of the graph adds none
    const at = queue.shift(); let raw; try { raw = fs.readFileSync(at, 'utf8'); } catch { continue; }
    if (raw.split('\n').some((l) => /(?<![.\w$])(?:window|self)(?![\w$:])/.test(l) && !/^\s*(?:\/\/|\*|\/\*)/.test(l))) { // a file no code line of which names either is not parsed: its imports are read by the scanner alone
      const src = /\.[cm]?jsx?$/.test(at) ? flowStripped(raw, at) : raw;
      const sf = ts.createSourceFile(at, src, ts.ScriptTarget.Latest, true, /x$/.test(at) ? ts.ScriptKind.TSX : /\.[cm]?js$/.test(at) ? ts.ScriptKind.JS : ts.ScriptKind.TS);
      const declared = new Set(), reads = new Set();
      const walk = (n, top) => {
        if (ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isTypeOfExpression(n)) return;
        if (ts.isIdentifier(n) && n.parent && GLOBAL_OBJECT_NAMES.has(n.text)) {
          const p = n.parent;
          if ((ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p) || ts.isClassDeclaration(p) || ts.isBindingElement(p) || ts.isImportClause(p) || ts.isImportSpecifier(p) || ts.isNamespaceImport(p)) && p.name === n) declared.add(n.text);
          else if (top && !(ts.isPropertyAccessExpression(p) && p.name === n) && !((ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p)) && p.name === n) && !ts.isQualifiedName(p) && !ts.isJsxAttribute(p) && !ts.isExportSpecifier(p) && !(ts.isBindingElement(p) && p.propertyName === n)) reads.add(n.text);
        }
        ts.forEachChild(n, (k) => walk(k, top && !(ts.isFunctionLike(n) && n.body && k === n.body)));
      };
      walk(sf, true);
      for (const x of reads) if (!declared.has(x)) names.add(x);
    }
    for (const { fileName: spec, pos } of ts.preProcessFile(raw, true, false).importedFiles) { // the module's imports and re-exports, a type-only one (no evaluation) left out
      if (/(?:^|[;\n])\s*(?:import|export)\s+type\b[^;]*$/.test(raw.slice(Math.max(0, pos - 400), pos))) continue;
      const f = fileOf(spec, at);
      if (f && !seen.has(f) && seen.size < MODULE_WALK && !/node_modules/.test(f) && /\.[cm]?[jt]sx?$/.test(f)) { seen.add(f); queue.push(f); }
    }
  }
  const out = [...names].sort(); globalObjectSeen.set(abs, out);
  return out;
}
// ----- (lane q-runner, design/held-undeclared.md) a repository module lean's loader held as a handle is the writer's handle -----
// An `undeclared` specifier (no manifest declares it, no install holds it, and lean's loader reads no file for it: a
// workspace's own package path `react-client/src/ReactFlightClient`, a framework's alias `$lib/queries/client` its
// plugin sets) is linked by lean's loader as a handle (new-unit.mjs: kind undeclared): every case's expected value is
// what the unit gives with that handle in place. The repository's runner maps such a specifier to its real file (a
// moduleNameMapper, a plugin's alias), whose load then runs in the test and not in lean: a renderer fork that throws at
// evaluation ("This module must be shimmed by a specific renderer"), a module whose load calls a member the test mocks
// bare (`Cannot destructure property 'queryKey' of 'undefined'`). The writer mocks it as lean held it: lean's handle for
// every name its importers bind (handleStub, jest's virtual module), as a package the install lacks. The observed form
// keeps the repository's own module (its outcome is the runner's, not lean's). LEAN_BREAK=held-undeclared: unmocked, as before
// (lane m-hard-survivors-both-unresolved) a module neither version resolves (kind both-unresolved) likewise: the runner cannot load it either
export const heldUndeclared = (spec, kinds, from = null) => !broken('held-undeclared') && (kinds?.get?.(spec) === 'undeclared' || (!broken('both-unresolved') && kinds?.get?.(spec) === 'both-unresolved') || (kinds?.get?.(spec) === 'package' && !!from && workspaceSource(spec, from))) && !(from && runnerStates(spec, from));
// a setup file the runner loads before every test names the specifier itself (a setup's `vi.mock('x')`): the runner's
// answer stands, as runnerLacks leaves it (the configuration naming it maps it, which is the case above)
export function runnerStates(spec, from) {
  let reading = null; try { reading = environmentOf(path.resolve(from)); } catch { return false; }
  const quoted = new RegExp(`['"\`]${escapeRe(spec)}['"\`]`);
  for (const f of (reading?.setup ?? []).map((x) => x.file).filter(Boolean)) { let t = ''; try { t = fs.readFileSync(f, 'utf8'); } catch { t = ''; } if (quoted.test(t)) return true; }
  return false;
}
// a package whose install entry is a workspace's link to the checkout's own source (yarn and npm workspaces: a symlink whose
// target holds no `node_modules` segment), not a published package: the repository's own module, which lean held as a
// handle at load as it holds any package. Read by lstat and readlink, as lean's workers run under Node's permission model
// (a realpath of a linked install is refused there)
export function workspaceSource(spec, from) {
  if (typeof spec !== 'string' || spec.startsWith('.') || isBuiltin(spec)) return false;
  const name = packageOf(spec);
  for (let d = path.dirname(path.resolve(from)); ; d = path.dirname(d)) {
    const at = path.join(d, 'node_modules', name);
    let st = null; try { st = fs.lstatSync(at); } catch { st = null; }
    if (st) { if (!st.isSymbolicLink()) return false; let t = ''; try { t = fs.readlinkSync(at); } catch { return false; } return !path.resolve(path.dirname(at), t).split(path.sep).includes('node_modules'); }
    if (path.dirname(d) === d) return false;
  }
}
// the module test's reading of the same shape, with no loader's kinds at hand: a bare specifier no manifest declares and no
// install holds that something of the runner maps (runnerLacks false: an alias, a mapper, the config's or a setup's text)
// and that lean's own reading sends to no file of the checkout (the runner's config aliases lean reads, tsconfig `paths`)
export function heldUndeclaredAt(spec, at) {
  if (broken('held-undeclared') || typeof spec !== 'string' || !/^(?:@[\w.$~-]+\/)?[\w.$~-]+(?:\/.*)?$/.test(spec) || isBuiltin(spec) || declaredUp(packageOf(spec), at) || runnerLacks(spec, at) || runnerStates(spec, at)) return false;
  for (let d = path.dirname(path.resolve(at)); ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'node_modules', packageOf(spec)))) return false; if (path.dirname(d) === d) break; } // an install holds it: a package, the install's
  let reading = null; try { reading = environmentOf(path.resolve(at)); } catch { reading = null; }
  if (reading && aliasTarget(reading, spec)?.file) return false;
  const cfg = ts.findConfigFile(path.dirname(path.resolve(at)), ts.sys.fileExists, 'tsconfig.json');
  if (cfg) { let options = null; try { options = loadProgramOptions(path.resolve(at), cfg).options; } catch { options = null; } if (options?.paths && pathsKeyMatches(Object.keys(options.paths), spec)) { const r = ts.resolveModuleName(spec, path.resolve(at), options, ts.sys).resolvedModule; if (r && !r.isExternalLibraryImport) return false; } }
  return true;
}
// (the lead, design/load-bound.md) the time a module's load may take in the repository's runner: the runner transforms and
// links the module's whole graph cold inside the case, under the bound it gives a call (vitest and jest: 5 s). The one
// place of this number. LEAN_BREAK=load-bound: the runner's own bound, as before
export const LOAD_BOUND_MS = 120000;
// ----- (lane m-tail-proof, design/absent-at-checkout.md) the modules the written test stands in for that no file answers -----
// A specifier the written test mocks (vi.mock / jest.mock) that resolves to no file at the checkout, whatever maps it (a
// config alias, a tsconfig path, a generated folder, no install), was a held handle in lean's run: the test keeps that
// stand-in as lean held it. The record lists them (`absent`), so the checker's run of the test can give the runner's
// resolver what it needs (an exact alias to a stub, harness/test_detect.py) and the evidence names each one. A specifier
// that resolves to a file is never listed. LEAN_BREAK=absent-list: no list, as before
const MOCKED_SPEC = /\b(?:vi|jest)\.mock\(\s*(["'`])([^"'`]+)\1/g;
const fileAt = (base) => EXTS.find((e) => { try { return fs.statSync(base + e).isFile(); } catch { return false; } }) !== undefined;
export function absentAtCheckout(spec, from) {
  if (typeof spec !== 'string' || !spec || isBuiltin(spec) || spec.startsWith('node:') || TEST_MODULES.has(spec) || TEST_MODULES.has(packageOf(spec))) return false;
  const abs = path.resolve(from);
  if (spec.startsWith('.') || path.isAbsolute(spec)) return !fileAt(path.resolve(path.dirname(abs), spec));
  let reading = null; try { reading = environmentOf(abs); } catch { reading = null; }
  const a = reading ? aliasTarget(reading, spec) : null;
  if (a?.file) return false; // a config alias names a file
  if (!a) { // no config alias names it: an install or a tsconfig path may
    for (let d = path.dirname(abs); ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'node_modules', packageOf(spec)))) return false; if (path.dirname(d) === d) break; }
    const cfg = ts.findConfigFile(path.dirname(abs), ts.sys.fileExists, 'tsconfig.json');
    if (cfg) { let options = null; try { options = loadProgramOptions(abs, cfg).options; } catch { options = null; } if (options) { const r = ts.resolveModuleName(spec, abs, options, ts.sys).resolvedModule; if (r) return false; } }
  }
  return true;
}
function withAbsent(from, record) {
  const placed = (r) => { const pl = r && typeof r.file === 'string' ? placings.get(`${path.dirname(path.resolve(from))}\0${path.basename(r.file)}`) : null; return pl ? placedRecord(r, pl) : r; }; // (m-hard-ask, design/test-placement.md)
  if (!record || typeof record.text !== 'string' || broken('absent-list')) return placed(record);
  const specs = [...new Set([...record.text.matchAll(MOCKED_SPEC)].map((m) => m[2]))].filter((x) => absentAtCheckout(x, from)).sort();
  // the test's own first line names them too: the checker's run of the file reads it there (harness/test_detect.py ABSENT_LINE)
  return placed(specs.length ? { ...record, absent: specs, text: `// lean: absent at the checkout: ${JSON.stringify(specs)}\n${record.text}` } : record);
}
// (lane m-tail-proof, design/run-held-standins.md) the module test's stand-ins are the modules lean's run held where the
// unit's graph met them (run.mjs heldFrom: every bare specifier a loaded file imported that the environment answered),
// none else: a module the run held and the test loads real runs code lean never ran (a workspace package's own imports,
// its load-time work on lean's handles); one the test stands in for that the run loaded is a world lean never answered.
// A builtin, the runner's own modules and a loader model (react) stay the runner's. The names each is imported by come
// from the files that import it. `held` null (LEAN_BREAK=run-held-standins, or no run): the static reading, as before
// A package no install on the way up holds is the lacking world's (hs-newunit-world: moduleLoadWorld `lacking`, the unit
// test's lacking set), kept here only where that reading named it: this rule adds the held packages an install holds
export const installHolds = (spec, from) => { const name = packageOf(spec); for (let d = path.dirname(path.resolve(from)); ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'node_modules', name))) return true; if (path.dirname(d) === d) return false; } };
export function runHeldWorld(held, staticNames = new Map(), from = null) {
  const out = new Map();
  for (const [spec, files] of held ?? []) {
    if (typeof spec !== 'string' || spec.startsWith('.') || isBuiltin(spec) || spec.startsWith('node:') || TEST_MODULES.has(spec) || TEST_MODULES.has(packageOf(spec)) || loaderModel(spec)) continue;
    if (from && !staticNames.has(spec) && !installHolds(spec, from)) continue;
    const names = new Set(staticNames.get(spec) ?? []);
    for (const f of files ?? []) for (const n of importedNames(f, spec)) names.add(n);
    out.set(spec, names);
  }
  return out;
}
function importedNames(file, spec) {
  let text = null; try { text = fs.readFileSync(file, 'utf8'); } catch { return []; }
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true), out = [];
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || st.moduleSpecifier.text !== spec || st.importClause?.isTypeOnly) continue;
    const nb = st.importClause?.namedBindings;
    if (nb && ts.isNamedImports(nb)) for (const e of nb.elements) if (!e.isTypeOnly) out.push((e.propertyName ?? e.name).text);
  }
  return out;
}
export function writeModuleTest({ candidate, sourceName = null, exports = [], faults = 0, inputs = 0, held: runHeld = null, coerced = [], processActs = [] }) {
  if (broken('hs-new-module-test')) return null;
  const cover = (reason) => ({ kind: 'new:coverage', phase: 'test', reason });
  // (lane r3-no-real-kill) the module test imports the module with no stub: a load that starts, signals or ends a process
  // would do it in the runner. LEAN_BREAK=no-real-kill: written as before
  if (processActs.length && !broken('no-real-kill')) return { ...cover(`no test of the module: its evaluation asked the world to change the machine outside the test's own folder (start, signal or end a process, change a file, open a connection) (${processActs[0]}), which a written test never does for real`), processAct: processActs[0] };
  if (!inputs || faults) return cover(`no test of the module: its evaluation threw on ${faults} of ${inputs} seeded evaluations`);
  const keys = exports.filter((k) => typeof k === 'string' && !k.startsWith('__')).sort();
  if (!keys.length) return cover('no test of the module: it exports nothing (a script: its import runs its work)');
  const place = placeOf(candidate, 'module', null, sourceName);
  if (place.refused) return { kind: 'new:coverage', phase: 'test', reason: place.refused }; // (m-hard-ask, design/test-placement.md) no place the package's runner selects: the reason named, as writeRoute names it
  const { runner, dir, run } = runnerOf(candidate, { testFile: place.file, sourceName });
  const dialect = runner ?? 'vitest';
  // (m-hard-ask, design/module-fresh-process.md) a runner with no module-reset call whose row says it starts each test file
  // in a process of its own: the test file's own top-level import is the module's fresh load (moduleFreshText).
  // LEAN_BREAK=module-fresh-process: no module test for such a runner, as before
  if (!runnerRow(dialect)?.mockApi && runnerRow(dialect)?.freshProcess && !broken('module-fresh-process')) return moduleFreshText({ candidate, sourceName, keys, place, dialect, dir, run, runner, coerced, runHeld, cover });
  if (!runnerRow(dialect)?.mockApi) return cover(`no test of the module: its runner ${dialect} is not one the module test is written for (${[...runnersWith('mockApi'), ...(broken('module-fresh-process') ? [] : runnersWith('freshProcess'))].map(([n]) => n).join(', ')})`);
  const base = path.basename(sourceName ?? candidate, path.extname(candidate));
  // The module case inspects exports. Only a case that calls the public server renderer requires its compilation mode.
  const environment = !broken('component-load-context') ? { serverRender: false } : undefined;
  const header = environmentHeader(candidate, place.file, dialect, environment);
  const title = `evaluates and exports ${keys.length > 6 ? `${keys.slice(0, 6).join(', ')} and ${keys.length - 6} more` : keys.join(', ')}`;
  const assert = `    expect(Object.keys(m)).toEqual(expect.arrayContaining(${JSON.stringify(keys)}));`;
  // (lane hs-new-code-decide, design/hs-new-code-decide.md) jest: the module imported as lean's every other jest test
  // imports its unit, by a static import the runner's own transform loads (babel-jest, ts-jest: CommonJS); `import()` in a
  // jest test needs ESM support jest gives only under --experimental-vm-modules (react's jest fails the case: "A dynamic
  // import callback was invoked without --experimental-vm-modules"). The test file is the module's first import in its
  // own registry, so the static load is the fresh one. vitest runs `import()` itself: its form is kept.
  // LEAN_BREAK=hs-new-code-decide-jest-module-import: the dynamic form in jest too, as before
  // (lane hs-newunit-world, design/hs-newunit-world.md) what the load holds of the world, stated before the module evaluates:
  // its held globals (loadPreamble), a mock of each package the install lacks (handleStub; jest's virtual module)
  const typed = /\.[cm]?tsx?$/.test(place.file), world = moduleLoadWorld(candidate), D = dialect === 'jest' ? 'jest' : 'vi';
  world.globals = [...world.globals, ...globalObjectLoads(candidate, place.file, dialect, environment).filter((n) => !world.globals.includes(n))]; // (lane q-runner, design/global-object-names.md)
  const lacksLoad = new Map(world.lacking); // (m-hard-ask) the modules whose load fails in the runner (the install lacks them, or their own load does)
  for (const [spec, names] of world.held) if (!world.lacking.has(spec)) world.lacking.set(spec, names); // (lane q-runner, design/held-undeclared.md)
  if (Array.isArray(runHeld) && !broken('run-held-standins')) world.lacking = runHeldWorld(runHeld, world.lacking, candidate); // (lane m-tail-proof) the run's held set
  // (m-hard-ask, design/run-held-standins.md) the run's held set holds the modules its load asked something of (run.mjs
  // askedAtLoad); a module whose load fails in the runner is stood in for too, asked or not. LEAN_BREAK=held-asked-only
  if (Array.isArray(runHeld) && !broken('run-held-standins') && !broken('held-asked-only')) for (const [spec, names] of lacksLoad) if (!world.lacking.has(spec)) world.lacking.set(spec, names);
  const held = [...loadPreamble(world.globals, dialect, place.importFrom, typed), ...[...world.lacking].sort(([a], [b]) => (a < b ? -1 : 1)).map(([spec, names]) => handleStub(spec, names, new Set(), D, typed, false, [], true, false, coerced))];
  const text = runnerRow(dialect)?.requireAfterMocks && !broken('hs-new-code-decide-jest-module-import')
    ? [...(header ? [header.line] : []), `import { describe, it, expect${held.length ? `, ${runnerRow(dialect).mockObject}` : ''} } from '${runnerRow(dialect).globalsModule}';`, ...(held.length ? ['', ...held, `const m = require('${place.importFrom}');`] : [`import * as m from '${place.importFrom}';`]), '',
      `describe(${JSON.stringify(`${base} (module)`)}, () => {`, `  it(${JSON.stringify(title)}, () => {`, assert, '  });', '});', ''].join('\n')
    : [...(header ? [header.line] : []), `import { describe, it, expect, ${runnerRow(dialect).mockObject} } from '${runnerRow(dialect).globalsModule}';`, ...(held.length ? ['', ...held] : []), '',
      `describe(${JSON.stringify(`${base} (module)`)}, () => {`, `  it(${JSON.stringify(title)}, async () => {`,
      `    ${dialect === 'jest' ? 'jest' : 'vi'}.resetModules();`, `    const m = await import('${place.importFrom}');`, assert,
      broken('load-bound') ? '  });' : `  }, ${LOAD_BOUND_MS});`, '});', ''].join('\n'); // (the lead, design/load-bound.md) the case is the module's load: it states the load's bound, not a call's
  const esmText = dialect === 'jest' ? esmJestText(text, place.file) : text; // (m-hard-ask, design/jest-module-kind.md)
  if (esmText === null) return jestTestForm(place.file).unread ? cover(`no test of the module: ${jestTestForm(place.file).why}`) : null; // (m-hard-ask, design/command-wrappers.md)
  const typedText = untypedText(esmText, place.file, dialect === 'jest' && tsJestAt(candidate)); // (lane p-runner-fail) no type check of lean's stand-ins
  return withAbsent(candidate, { kind: 'new:proposed-test', unit: '(module)', file: path.relative(dir, place.file).split(path.sep).join('/'), runner: runner ?? 'unknown (vitest dialect)', dialect, cases: 1, module: { exports: keys.length },
    ...(header ? { environment: { kind: header.kind, from: header.from } } : {}), ...(held.length ? { world: { globals: world.globals, packages: [...world.lacking.keys()].sort() } } : {}), text: typedText,
    claim: `a test of the module's evaluation: imported afresh${held.length ? ', with the world its load reads stated (the globals no runner value holds set to lean\'s handle, the packages the install lacks mocked)' : ''}, it loads with no throw and exports every key lean saw` });
}

// (m-hard-ask, design/module-fresh-process.md) the module test in its fresh-process form: a runner that starts each test file
// in a process of its own (runner-table freshProcess: node:test) loads the module afresh at the test file's own top-level
// import, under the repository's own command for the place (runnerOf's `run`: the script that names it, with its flags),
// never a runner the checker supplies. It asserts what the reset form asserts: the module loaded with no throw (an import
// that throws fails the file) and exports every key lean saw. Refused: a command whose flags switch the runner's file
// isolation off (the row's isolationOff, in the command or the NODE_OPTIONS it sets), and a load that reads a world the
// test would have to state (held globals, packages the install lacks): this form has no module mock to state it with.
// The checks before it are the reset form's own (writeModuleTest: no process act, no throw on any seeded evaluation, a key
// exported, a place the runner selects).
function moduleFreshText({ candidate, sourceName, keys, place, dialect, dir, run, runner, coerced, runHeld, cover }) {
  const row = runnerRow(dialect).freshProcess;
  const words = [...(run?.flags ?? []), ...String(run?.command ?? '').split(/\s+/), ...String(process.env.NODE_OPTIONS ?? '').split(/\s+/)];
  const off = words.find((w) => row.isolationOff.includes(w));
  if (off) return cover(`no test of the module: the repository's ${dialect} command runs every test file in one process (${off}), so a test file's import is no fresh load of the module`);
  { const typeRefused = nodeTypeRefusal(candidate, dialect); if (typeRefused) return cover(`no test of the module: ${typeRefused}`); } // (lane m-hard-survivors-writer-faults, design/node-module-type.md)
  const typed = /\.[cm]?tsx?$/.test(place.file), world = moduleLoadWorld(candidate);
  world.globals = [...world.globals, ...globalObjectLoads(candidate, place.file, dialect).filter((n) => !world.globals.includes(n))];
  for (const [spec, names] of world.held) if (!world.lacking.has(spec)) world.lacking.set(spec, names);
  if (Array.isArray(runHeld) && !broken('run-held-standins')) world.lacking = runHeldWorld(runHeld, world.lacking, candidate);
  if (world.globals.length || world.lacking.size) return cover(`no test of the module: its load reads a world a test would state (${[...world.globals, ...world.lacking.keys()].slice(0, 4).join(', ')}), and the ${dialect} form of the module test has no module mock to state it with`);
  // the specifier node's own resolver loads (m-reach, node-import-form: the source's whole name where the package's tests name it so)
  const importFrom = /^\.[cm]?tsx?$/.test(path.extname(candidate)) && !broken('node-import-form') && wholeNames(place.file, dialect) ? place.importFrom + path.extname(candidate) : place.importFrom;
  const base = path.basename(sourceName ?? candidate, path.extname(candidate));
  const header = environmentHeader(candidate, place.file, dialect);
  const title = `evaluates and exports ${keys.length > 6 ? `${keys.slice(0, 6).join(', ')} and ${keys.length - 6} more` : keys.join(', ')}`;
  const text = [...(header ? [header.line] : []), "import { describe, it } from 'node:test';", "import assert from 'node:assert';",
    `// the module's fresh load: ${dialect} starts this file in a process of its own, so this import is the module's first`, `import * as m from '${importFrom}';`, '',
    `describe(${JSON.stringify(`${base} (module)`)}, () => {`, `  it(${JSON.stringify(title)}, () => {`,
    `    const keys = Object.keys(m);`, `    for (const k of ${JSON.stringify(keys)}) assert.ok(keys.includes(k), \`the module exports \${k}\`);`, '  });', '});', ''].join('\n');
  const typedText = untypedText(text, place.file, false);
  return withAbsent(candidate, { kind: 'new:proposed-test', unit: '(module)', file: path.relative(dir, place.file).split(path.sep).join('/'), runner: runner ?? dialect, dialect, cases: 1, module: { exports: keys.length, form: 'fresh-process' },
    ...(header ? { environment: { kind: header.kind, from: header.from } } : {}), text: typedText,
    claim: `a test of the module's evaluation, loaded in the repository's runner (${dialect}, a fresh process for the file): it loads with no throw and exports every key lean saw` });
}

// ----- (lane w9al) the world of a case: what lean answered the unit's requests, restated as stubs -----
// A call that asked lean's world is a case when every request it made is one a test can answer by itself and every answer
// prints as a value (design/w9al-world-stubs.md). The requests and answers are lean's own (fake.mjs answerOf): fetch
// answered by its table, the clock, Math.random, a package lean fakes (its member called), each with the value it handed
// the unit, in request order. The test stubs each surface with those answers in that order and asserts the requests made.
const STUB_GLOBALS = new Set(['fetch']); // a global the unit's static reach names (`names G`) that a test stubs by name
// (lane w9es, design/w9es-host-stub-names.md) a host global the reach names (`names G`) whose row names a stub kind (world.mjs
// HOST_ROWS: Date the clock, Math random, process, crypto and performance a member, console the output, fetch a global) is
// answered by that stub when the run reads it (the clock set, the member defined, the global stubbed), so the entry alone
// is no refusal of the case and no closer of the load stubs; a row with no stub kind (a timer, storage, the window) is
// refused as before. LEAN_BREAK=w9es-host-stub-names: fetch alone, as before. (lane hs-newcode-load) exported: the reach
// walk reads the same table (new-unit.mjs STUB_NAMES)
export const stubbedByName = (g) => STUB_GLOBALS.has(g) || (!broken('w9es-host-stub-names') && Object.hasOwn(HOST_ROWS, g) && HOST_ROWS[g].stub !== null);
const STUB_TAGS = new Set(['$input', '$undefined','$nan', '$negativeZero', '$infinity', '$bigint', '$date', '$regex', '$map', '$set', '$error', '$promise', '$response', '$fields']);
// a rendered value toSource prints as the value itself (no handle of lean's world, no rendering of a platform object it does not print)
export function stubPrintable(v, depth = 0) {
  if (!v || typeof v !== 'object') return true;
  if (depth > 12 || holdsWorld(v)) return false;
  if (madeSymbol(v)) return true; // (lane w9em) a symbol the test makes
  if (Array.isArray(v)) return v.every((x) => stubPrintable(x, depth + 1));
  return Object.keys(v).every((k) => (!k.startsWith('$') || STUB_TAGS.has(k)) && stubPrintable(v[k], depth + 1));
}
// (lane w9bg) a line written to the console (a script's output): the test lets it print, as lean's console answers
// nothing; a trace entry has no answer, an answer must be the nothing a console method returns.
// LEAN_BREAK=new-test-output: a console call is a request no stub answers, as before
const OUTPUT = /^module:console\.(?:log|info|warn|error|debug|trace)$/;
const SCRIPT_SETTLE_TURNS = 1000; // (lane h28-newfile) the microtask turns a script's written test drains after its import
const isOutput = (a) => !broken('new-test-output') && a.op === 'call' && OUTPUT.test(a.path) && (!a.shown || Object.hasOwn(a.shown.returns ?? {}, '$undefined'));
// (lane hs-runner-manifest, design/hs-runner-manifest.md) a member of the output read as a value (`log = console.log`, a default
// the unit calls later or never) is the runner's own console in the test, as its call is (isOutput): the read needs no stub, and a
// call through it is an output call. LEAN_BREAK=hs-runner-manifest-output-held: the held handle refuses the case, as before
const heldOutput = (a) => !broken('hs-runner-manifest-output-held') && !broken('new-test-output') && a.op === 'get' && OUTPUT.test(a.path) && !!a.shown?.returns && typeof a.shown.returns === 'object' && Object.hasOwn(a.shown.returns, '$fake');
const isNavigation = (a, rest) => a.op === 'get' && a.shown?.returns && typeof a.shown.returns === 'object' && Object.hasOwn(a.shown.returns, '$fake') && rest.some((b) => b.path === a.path || [`${a.path}.`, `${a.path}(`, `${a.path}#`, `${a.path}[`].some((x) => b.path.startsWith(x))); // (lane w9ec) `[`: an element the iterator yielded
// ----- (lane hs-package-class, design/hs-package-class.md) a class of a package (or a global) the unit constructs -----
// `new X(...)` of a module binding (or of a member of one: `new pkg.X()`, a default export) or of a global is the same
// request as a call of it, made with `new`: lean's fake answers it with a fresh handle named after it (`new <path>#k`,
// fake.mjs `made`), and the unit then reads and calls members of that instance. The stub is the call's: the package's
// mock (vi.mock / jest.mock / node:test's mock.module) holds the binding as a mock function, each construction answered
// in call order by a constructible implementation (`function () { return <literal>; }`: `new` on a function returning
// an object gives that object, in every runner; an arrow function is no constructor) whose literal is the instance
// restated from the reads the case made of it (madeHandle, inputsOf: a member read is its value, a member called a mock
// with lean's answers), and its constructions asserted as a call's (toHaveBeenNthCalledWith). An instance the unit tests
// with `instanceof`, or hands on as a value, meets the literal, not the class: the case is re-observed on the literals
// (w9eb `answered-handle`), which keeps it only where they give lean's outcome. A member both called and constructed
// keeps a refusal (one mock would answer both in one order). LEAN_BREAK=hs-package-class: a construction is refused
// ("a class of the package constructed"), as before
const constructs = () => !broken('hs-package-class');
const ctorOf = (a) => a.op === 'new' && !!a.ctor;
// ----- (lane hs-thrown-class, design/hs-thrown-class.md) a throw of an instance of a package's class the unit constructs -----
// `throw new ConflictError(...)` with the class imported from a package lean's world answers: the thrown value is lean's
// answer to that construction (`new module:<spec>.<Name>`, an instance it drew from the class's declared type, or a bare
// handle), a value of lean's world no test states. What the unit did is its own: it constructed the package's class on
// arguments it built (the message a template of its inputs) and threw what came back. So the test mocks the class (the
// package's mock, as every construction is stubbed: hs-package-class), lets the mock build its own instance (an
// implementation that returns nothing: `new` gives the mock's instance, in every runner and in the runner model), asserts
// the construction's arguments as a call's (toHaveBeenNthCalledWith), and the throw by that class: `toThrow(<stub>.Name)`,
// `rejects.toThrow(<stub>.Name)`. The thrown value is that construction's when its rendered answer is the thrown value
// and no other construction answered the same; it is refused (`thrownMade`, the reason naming what is missing) when the
// unit read or wrote the instance (the mock's instance holds none of lean's answers), when the constructor is no package
// binding the test can mock (a global, a value), or when the test's dialect has no expect-style class matcher on a mock
// (node:test and mocha: their mock's construction is no instance of the mock). A throw lean's world raised (a seeded
// fault, a stand-in's error) is no construction of the unit's and keeps its reading. LEAN_BREAK=hs-thrown-class: the thrown
// value is a value of lean's world, refused as before
export function thrownConstruction(c, dialect = 'vitest') {
  if (broken('hs-thrown-class') || !Object.hasOwn(c.outcome ?? {}, 'threw')) return null;
  const key = JSON.stringify(c.outcome.threw), news = (c.world?.answers ?? []).filter((a) => a.op === 'new' && a.shown && Object.hasOwn(a.shown, 'returns') && JSON.stringify(a.shown.returns) === key);
  if (!news.length) return null;
  const a = news[news.length - 1], refuse = (why) => ({ refused: `the unit threw what \`new ${a.path}\` answered: ${why}` });
  if (news.length > 1) return refuse('another construction answered the same value');
  if (!a.path.startsWith('module:')) return refuse('its constructor is no package binding a test mocks');
  if ((DIALECT[dialect] ?? DIALECT.vitest).style !== 'expect') return refuse(`${dialect}'s mock builds no instance of itself, so no class matcher holds the throw`);
  // the instance's members read once the unit's own requests are over (the trace's tail: lean's call reads a thrown value's
  // `stack`, `code`, `message`, `name` after the call) are no request of the unit's; a read the unit made before another
  // request, or any other request of the instance (a write, a call), is its own, and the mock's instance holds none of it
  const inst = `new ${a.path}#`, on = (t) => typeof t.path === 'string' && t.path.startsWith(inst);
  for (const list of [c.world?.trace ?? [], c.world?.answers ?? []]) {
    const k = list.findIndex(on), touched = k < 0 ? null : list.slice(k).find((t) => !on(t) || (t.op !== 'get' && !(t.op === 'set' && !broken('thrown-writes')))) ?? null; // (design/thrown-writes.md) a write onto the instance needs no answer: the mock's own instance takes it as lean's did
    if (touched) return refuse(`the unit ${on(touched) ? `${touched.op === 'set' ? 'wrote' : 'asked'} the instance (${touched.op} ${touched.path})` : `read the instance (${list[k].op} ${list[k].path}) before it asked ${touched.op} ${touched.path}`}, which the mock's own instance does not hold`);
  }
  return { path: a.path, shown: JSON.stringify(a.shown) };
}
// (lane r3-no-real-kill) a request that starts, signals or ends a process: process.kill / exit / reallyExit / abort, a
// child_process call that starts one, and the kill of a child (any `.kill` the unit called)
export const PROCESS_ACT_TEXT = /\bmodule:(?:node:)?process\.(?:kill|exit|reallyExit|abort)\b|\bmodule:(?:node:)?child_process\.(?:spawn|spawnSync|exec|execSync|execFile|execFileSync|fork)\b/; // the same acts, in a load record's text
export const PROCESS_ACT = /^(?:module|global):(?:node:)?process\.(?:kill|exit|reallyExit|abort)$|^module:(?:node:)?child_process\.(?:spawn|spawnSync|exec|execSync|execFile|execFileSync|fork)$|\.kill$/; // starting one too (child_process): a drawn command run for real
const thrownEntry = (c, a) => !!c.thrownMade && a.op === 'new' && a.path === c.thrownMade.path && JSON.stringify(a.shown) === c.thrownMade.shown;
// the surface a request reaches: a package's member (by the specifier the unit imports it under), a global by name, the clock, Math.random
function surfaceOf(a, specifiers, kinds = null) {
  const refuse = (why) => ({ refused: `${a.op} ${a.path}: ${why}` });
  if (a.clock !== undefined) return a.path === 'Date.now' || a.path === 'Date' ? { kind: 'clock', read: a.path === 'Date.now' && a.op === 'call' ? 'now' : a.op === 'new' ? 'new' : 'string' } : { ...refuse('a clock no runner fakes by itself'), clock: true }; // `clock` (lane r3-observed-stable): a read whose value differs between two calls
  if (a.path === 'Math.random') return { kind: 'random' };
  // (lane w9bg) an environment variable the code reads (`process.env.NAME`): the test sets it to what lean's process
  // answered, or deletes it, and puts it back after. LEAN_BREAK=new-test-env: no stub restates it
  const envVar = /^module:process\.env\.(.+)$/.exec(a.path);
  if (envVar && !broken('new-test-env')) return a.op === 'get' && !envVar[1].includes('.') && (typeof a.shown?.returns === 'string' || Object.hasOwn(a.shown?.returns ?? {}, '$undefined')) ? { kind: 'env', name: envVar[1] } : refuse('an environment variable read other than as a string');
  // (lane hs-world-globals, design/hs-world-globals.md) a platform object's member typed a primitive, read at run
  // (`navigator.userAgent`, `document.title`): the test defines it on the runner's object to lean's drawn value and puts
  // it back, as a host global's member (memberStub below)
  { const m = typeof a.shown?.returns !== 'object' || a.shown.returns === null ? platformMember(a) : null; if (m) return m; }
  // (lane h28-newfile, design/script-runtime-global.md rule 3) a member called of a free global the load held as lean's handle
  // (a bridge name): a member of a stand-in object the case defines. LEAN_BREAK=held-global-members: a global read as a value
  { const m = a.op === 'call' && !broken('held-global-members') ? /^global:([A-Za-z_$][\w$]*)\.([A-Za-z_$][\w$]*)$/.exec(a.path) : null; if (m && globalKind(m[1]) === 'bridge') return { kind: 'member', global: m[1], member: m[2], op: 'call', held: true }; }
  if (a.path.startsWith('global:')) { const name = a.path.slice(7); return (a.op === 'call' || (a.op === 'new' && constructs())) && /^[A-Za-z_$][\w$]*$/.test(name) ? { kind: 'global', name, ...(a.op === 'new' ? { ctor: true } : {}) } : refuse('a global read as a value'); }
  // (lane w9cs) a member of a host global the sandbox models (`process.platform` read, `process.cwd()` called): the test
  // sets the member to lean's value (and puts it back), or spies the call. LEAN_BREAK=w9cs-world-member: as before
  { const m = memberStub(a); if (m) return m; }
  if (a.path.startsWith('module:')) {
    const spec = specifiers.filter((x) => a.path === `module:${x}` || a.path.startsWith(`module:${x}.`)).sort((x, y) => y.length - x.length)[0];
    if (!spec) return refuse('a package the run did not link by name');
    // (lane w9cs) a module the checkout lacks that a build writes (world.mjs lackingKind `generated`, `asset`): lean answered
    // it with a handle, but the repository's runner cannot resolve the file here, so no stub of it is written
    if (kinds?.get(spec) === 'both-unresolved') return refuse(`a module neither version of the code resolves (${spec}): lean answered it with a handle, which the repository's runner cannot resolve here either`); // (lane m-hard-survivors-both-unresolved)
    { const k = kinds?.get(spec); if (k === 'generated' || k === 'asset') return refuse(`a ${k === 'asset' ? 'build asset' : 'build output'} the checkout lacks (${spec}), which the repository's runner cannot resolve here`); }
    let rest = a.path.slice(`module:${spec}`.length).replace(/^\./, '');
    if (rest === 'default') rest = ''; else if (rest.startsWith('default.')) rest = rest.slice(8);
    if (a.op !== 'call' && !(a.op === 'new' && constructs())) return refuse(a.op === 'get' ? 'a value read from the package (a stub of a module answers calls)' : 'a class of the package constructed');
    // (lane hs-newunit-world3, design/hs-newunit-world3.md) a call of a member below a name the package exports, by names
    // alone (`FieldValue.serverTimestamp()`, a static of an exported class, a function of an exported namespace object): the
    // mock's factory holds that path (nestedMembers), a mock function at its end, as a test mocking the package writes it.
    // A path through a call's answer (`a().b`), an index or a computed name stays refused. LEAN_BREAK=hs-newunit-world3-nested
    if (rest !== '' && !/^[A-Za-z_$][\w$]*$/.test(rest) && !(a.op === 'call' && pathMember(rest) && !broken('hs-newunit-world3-nested'))) return refuse('a member of a value the package answered');
    return { kind: 'module', spec, member: rest, ...(a.op === 'new' ? { ctor: true } : {}) };
  }
  return refuse('a request no stub answers by itself');
}
// (lane w9al) the handles of lean's world a case's arguments hold (an argument drawn as a service, an interface lean
// answers member by member: `arg0`, `arg1.store`): their paths, or null when an argument holds a world value no input
// stub restates (a function, a symbol, a cycle, a cut-off depth, an unsettled promise, a handle that is not the input's)
// `spied` (lane w9as): a callback the test passes a spy for (lane w9am) is no handle of the world
export function inputHandles(args, spied = new Set()) {
  const out = []; let other = false;
  const walk = (v, d) => {
    if (other || !v || typeof v !== 'object') return;
    if (d > 12) { other = true; return; }
    if (Array.isArray(v)) { v.forEach((x) => walk(x, d + 1)); return; }
    if (Object.hasOwn(v, '$fake') && spied.has(v.$fake)) return;
    // (design/input-handle-places.md) a handle the input holds as a list's element (`arg0.items[0]`) or under a key that is no
    // identifier (`arg0./`) is the input's own handle as one under a named member is: its stub is declared by a name made from
    // its path (inputName), and a request below it is restated as any input handle's (inputsOf). Before, the case holding one
    // was refused whole, though its outcome is one the unit's own run produced. LEAN_BREAK=input-handle-places: refused, as before
    if (Object.hasOwn(v, '$fake')) { if ((broken('input-handle-places') ? /^(?:arg|ctor)\d+(?:\.[A-Za-z_$][\w$]*)*$/ : /^(?:arg|ctor)\d+(?:\.[^.[\]]+|\[\d+\])*$/).test(String(v.$fake))) out.push(v.$fake); else other = true; return; } // (lane w9bj) `ctor<k>`: a constructor's argument
    if (madeSymbol(v)) return; // (lane w9em) a symbol the test makes
    if (['$fn', '$deep', '$cycle', '$symbol'].some((t) => Object.hasOwn(v, t)) || (Object.hasOwn(v, '$promise') && !Object.hasOwn(v, 'settled'))) { other = true; return; }
    Object.values(v).forEach((x) => walk(x, d + 1));
  };
  walk(args, 0);
  return other ? null : out;
}
// (the lead, design/search-trace.md) the measuring aid: the first argument value inputHandles refuses, in words (the same
// walk; no decision reads it)
export function inputHandlesWhy(args, spied = new Set()) {
  let why = null;
  const walk = (v, d, at) => {
    if (why || !v || typeof v !== 'object') return;
    if (d > 12) { why = `past depth 12 at ${at}`; return; }
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, d + 1, `${at}[${i}]`)); return; }
    if (Object.hasOwn(v, '$fake') && spied.has(v.$fake)) return;
    if (Object.hasOwn(v, '$fake')) { if (!/^(?:arg|ctor)\d+(?:\.[^.[\]]+|\[\d+\])*$/.test(String(v.$fake))) why = `at ${at}: a handle that is not the input's (${String(v.$fake).slice(0, 80)})`; return; }
    if (madeSymbol(v)) return;
    for (const t of ['$fn', '$deep', '$cycle', '$symbol']) if (Object.hasOwn(v, t)) { why = `at ${at}: ${t} ${String(JSON.stringify(v[t]) ?? '').slice(0, 60)}`; return; }
    if (Object.hasOwn(v, '$promise') && !Object.hasOwn(v, 'settled')) { why = `at ${at}: an unsettled promise`; return; }
    for (const [k, x] of Object.entries(v)) walk(x, d + 1, `${at}.${k}`);
  };
  walk(args, 0, 'args');
  return why;
}
// a request on an input handle: a member read (its value) or a member called (its answers), by its path below the handle
// (lane w9ec, design/w9ec-handle-lists.md) and a list read of it (fake.mjs listShape): the path's segments below the handle
// are members by name and elements by index (`[i]` as the iterator yields an element, `.i` as an index read names it), so
// a handle iterated, indexed or measured is a list of its elements (inputsOf); a member or an element answered a handle
// the unit read nothing of (an element it hands on, counts or skips) is that handle unread, an empty object, as an input
// handle never read is. LEAN_BREAK=w9ec-list-literal: a read by index and a list read are refused, as before;
// LEAN_BREAK=w9ec-held-handle: a handle held unread is refused, as before
const SEGMENT = /\.([A-Za-z_$][\w$]*)|\.(\d+)|\[(\d+)\]/y;
function segmentsOf(rest) {
  const out = []; SEGMENT.lastIndex = 0;
  while (SEGMENT.lastIndex < rest.length) { const m = SEGMENT.exec(rest); if (!m) return null; out.push(m[1] ?? Number(m[2] ?? m[3])); }
  return out;
}
const heldFake = (a) => a.op === 'get' && a.shown?.returns && typeof a.shown.returns === 'object' && Object.hasOwn(a.shown.returns, '$fake');
// (design/held-functions.md) a handle lean drew as a function (`#fn`) held below the read that answered it (a Set's or a
// Map's function element, `this.listeners{0}#fn`; heldHandles) and called by the unit itself is restated as a mock that
// answers each call as lean's fake answered it, its calls asserted as a stub's are (inputsOf `$self`); the case is
// re-observed on it (w9eb `answered-handle`). A function lean drew for a parameter (`arg<k>#fn`, `ctor<k>#fn`) or a drive's
// argument is a callback the test spies (w9am, hs-drive-args), as before. LEAN_BREAK=held-functions: refused, as before
const heldFunction = (root) => !broken('held-functions') && root.endsWith('#fn') && !/^(?:arg|ctor)\d+#fn$/.test(root) && !root.startsWith('drive#');
function inputOf(a, handles) {
  const lists = !broken('w9ec-list-literal');
  const root = handles.filter((h) => a.path === h || a.path.startsWith(`${h}.`) || (lists && a.path.startsWith(`${h}[`))).sort((x, y) => y.length - x.length)[0];
  if (!root) return null;
  const refuse = (why) => ({ refused: `${a.op} ${a.path}: ${why}` });
  const rest = a.path.slice(root.length);
  if (a.op === 'list') { const segs = lists ? segmentsOf(rest) : null; return segs ? { kind: 'input', root, segs, size: a.size } : refuse('a list of an argument read through a call'); }
  if (a.op === 'coerce') { const segs = rest ? segmentsOf(rest) : []; return segs ? { kind: 'input', root, segs } : refuse('a member of an argument coerced through a call'); } // (lane hs-coerced-handles) the handle, or a member of it, coerced to lean's seeded primitive
  if (a.op === 'call' && rest.endsWith('#fn') && !broken('function-members')) { const segs = segmentsOf(rest.slice(0, -3)); if (segs?.length) return { kind: 'input', root, segs, fnMember: true }; } // (design/function-members.md) a member lean drew as a function, read as a value and called: the member's mock
  if (!rest && a.op === 'call' && heldFunction(root)) return { kind: 'input', root, segs: [], self: true }; // (design/held-functions.md) a function held below a read, called itself: a mock of the test
  if (!rest) return refuse('an argument the unit calls (a handed function: lane w9am)');
  const segs = lists ? segmentsOf(rest) : /^\.[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(rest) ? rest.slice(1).split('.') : null;
  if (!segs) return refuse('a member of an argument read by index or through a call');
  if (a.op !== 'get' && a.op !== 'call') return refuse('an argument constructed');
  if (heldFake(a)) return broken('w9ec-held-handle') && !heldMember(a) ? refuse('the unit holds a handle the argument answered as a value') : { kind: 'input', root, segs, held: true, ...(heldMember(a) ? { holds: a.path } : !broken('held-refs') && typeof a.shown.returns.$fake === 'string' ? { heldOf: a.shown.returns.$fake } : {}) } /* heldOf (the lead, design/held-refs.md): the other place whose handle answered */; // (lane w9ec) a handle held unread prints as {}; (lane w9ed) a member held whole is a handle the test restates (`holds`)
  return { kind: 'input', root, segs };
}
// (lane w9ed, design/w9ed-stand-in-shape.md) a member of an input handle that lean answered with a handle of its own, the
// unit holding it as a value and reading nothing through it (a host function tests its truth: Event's `bubbles`), is one
// more input handle, restated as an object of its reads (none: `{}`), as the argument is; its case is re-observed on that
// literal (w9eb, `answered-handle`), which keeps it only where the object's outcome is the handle's.
// LEAN_BREAK=w9ed-held-member: refused, as before
// (lane w9ed) an input handle's own keys (`Object.keys`, a spread, a for-in) and an `in` test of a member of it are the
// literal's: the object the test builds answers them by itself, its keys the members the unit read, and the case is
// re-observed on it (w9eb), so an enumeration that would see other keys than lean's handle showed drops the case.
// LEAN_BREAK=w9ed-literal-keys: a request no stub answers, as before
const literalAnswers = (t, handles) => !broken('w9ed-literal-keys') && ((t.op === 'keys' && handles.includes(t.path)) || (t.op === 'has' && handles.some((h) => t.path.startsWith(`${h}.`) && /^[A-Za-z_$][\w$]*$/.test(t.path.slice(h.length + 1)))));
// (lane hs-load-closers-2, design/hs-load-closers-2-keys.md) the same for every handle the test restates: a key listing of
// a handle a stub made (a call's answer, a value held below it: restated as the literal of its reads, whose keys are the
// members the unit read, the case re-observed on it as an input's is) or of a member of a package the test stubs at load
// (`loads`: the stub's handle for it, a proxy of a function that lists no key of its own). lean's handle lists none either
// (fake.mjs fake: its path is no enumerable key), so the listing the unit made in lean's run is the one it makes in the
// test; the self-check decides. A listing of a package's namespace itself (the stub's export names) or of a handle no stub
// restates stays a request no stub answers. LEAN_BREAK=hs-load-closers-2-keys: every such listing refused, as before
export const stubbedMember = (p, loads) => !!loads && [...loads].some((x) => p.startsWith(`module:${x}.`) && p.length > `module:${x}.`.length);
const restatedKeys = (p, handles, made, loads) => handles.includes(p) || made.includes(p) || stubbedMember(p, loads);
const heldMember = (a) => !broken('w9ed-held-member') && a.shown.returns.$fake === a.path && Object.keys(a.shown.returns).length === 1;
// ----- (lane w9cs3, design/w9cs3-writer-world.md rule 1) the runner's own surface is the runner's -----
// A proposed test runs inside the repository's runner, so what the runner provides is no world a test must stub: its own
// modules (new-tests.mjs RUNNER_MODULES: `vitest`'s beforeEach, describe, vi; `@jest/globals`; node:test), the globals the
// test configuration declares for it (environment.mjs `globals.runner`: vitest `globals: true`, jest, mocha), and the setup
// files the configuration names, which the runner loads before every test file as the sandbox loaded them before the
// unit's module (run.mjs installEnvironment). The test calls the runner's surface as the file does, the runner runs the
// hooks the file hands it, and the setup's own requests are met by the setup as the runner loads it. A fault lean's world
// drew on a runner call is a case the runner never runs (no runner call faults), so such a case is refused. Whether the
// unit's outcome rests on lean's answer to a runner call is the self-check's to decide (runTests: the runner model answers
// the runner's modules itself). The setup's requests are the environment's: the sandbox marks where its install ends
// (new-unit.mjs loadCandidate environmentEntries, lane w9dj), and a script's run (scriptCases) and the mutant loop below
// read their traces past that mark, so no prefix is matched. LEAN_BREAK=new-test-runner-surface: none of it, as before
export function runnerSurfaceOf(candidate) {
  if (broken('new-test-runner-surface')) return null;
  const abs = path.resolve(candidate);
  let reading = null; try { reading = environmentOf(abs); } catch { reading = null; }
  return { globals: new Set(reading?.globals?.runner ?? []) };
}
// a function the unit handed to the runner's surface (a hook, a test body) and not out through its outcome: the runner
// calls it, as it calls the file's own hooks, so it is no function the test drives
function runnerRuns({ trace = [], answers = [], outcome = null, surface }, fn) {
  const handedTo = (a) => ofRunner(a.path, surface) && JSON.stringify(a.args ?? []).includes(JSON.stringify({ $fn: fn }));
  return [...trace, ...answers].some(handedTo) && !JSON.stringify(outcome ?? {}).includes(JSON.stringify({ $fn: fn }));
}
const runnerDrives = (drives, run, surface) => (surface && drives?.length ? drives.filter((d) => !runnerRuns({ ...run, surface }, d.$fn)) : drives);
// the trace past the runner's surface (a fault lean drew on a runner call stays: worldOf refuses the case on it)
function pastRunner(trace, surface) {
  if (!surface) return trace;
  return trace.filter((t) => !ofRunner(t.path, surface) || t.op === 'fault');
}

// LEAN_BREAK=new-test-world (with runNew's): a case that asked the world is never usable
// `spied` (lane w9as): the calls of a callback the test passes a spy for (lane w9am) are the spy's, not a stub's
// `c.runner` (lane w9cs3): the runner's surface (runnerSurfaceOf) is the runner's, not a stub's
const ofSpy = (a, spied) => a.op === 'call' && spied.has(a.path);
const worldBeyond = (c, spied) => c.world && { ...c.world, trace: pastRunner(c.world.trace, c.runner).filter((t) => !ofSpy(t, spied)), answers: c.world.answers.filter((a) => !ofSpy(a, spied) && !ofRunner(a.path, c.runner) && (a.op !== 'coerce' || !broken('hs-coerced-handles'))) }; // (lane hs-coerced-handles) LEAN_BREAK=hs-coerced-handles: a coercion is no answer, as before
// ----- (lane w9cs3, design/w9cs3-writer-world.md rule 2) every other answered call becomes the test's stub -----
// A call (or `new`) of a surface the test stubs that lean's world answered with a fresh handle (a package the checkout
// lacks: its factory's client, `createClient()#1`; a member of a handle answered so in turn) is restated as that handle's
// stub: an object of lean's answers to the requests the unit made of it, a member read its value, a member called a mock
// with its answers in call order, built as an input handle's stub is (inputsOf), and handed back by the stub of the call
// that made it. The unit meets in the test what it met in lean's run; the self-check decides. A handle the unit holds as a
// value past the call (its outcome, an argument it hands on) stays a value no test restates.
// LEAN_BREAK=new-test-world-stubs: no handle is restated, so such a case is refused, as before
const MADE_SURFACES = new Set(['module', 'global', 'member', 'input']);
function madeHandle(a, surface) {
  if (broken('new-test-world-stubs') || (a.op !== 'call' && a.op !== 'new') || !MADE_SURFACES.has(surface.kind)) return null;
  const v = a.shown && (Object.hasOwn(a.shown, 'returns') ? a.shown.returns : Object.hasOwn(a.shown, 'resolves') ? a.shown.resolves : null);
  const h = v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 && typeof v.$fake === 'string' ? v.$fake : null;
  return h && [`${a.path}(`, `${a.path}#`, ...(a.op === 'new' && constructs() ? [`new ${a.path}#`] : [])].some((x) => h.startsWith(x)) ? h : null; // the handle this request made, named after it; (lane hs-package-class) an instance `new <path>#k`
}
// ----- (lane hs-receiver-fields, design/hs-receiver-fields.md) a value that holds handles named below the read that answered it -----
// lean answers a member of a handle the test restates (a field of the receiver the test builds, `this.connections`; a member
// of an input) by its declared type, and a value of a type that is in part a service holds lean's handles inside it: a Map
// whose values are handles (`this.connections<v0>`, a map's value), a promise settled with one, a typed context whose deep
// members are (`this.ctx.liveSessions<v0>.files<v1>`), a call's payload resolved with one in a field (`client.command()#1.payload`).
// Each such handle is named below the request that answered it, so it is that request's own: one more made handle,
// restated as the literal of the reads the case made of it (inputsOf; none: `{}`), the answer printed with it by name, as
// madeHandle restates an answer that is one handle. A handle the value holds that is named otherwise stays a value no test
// restates. The case is re-observed on the literals (w9eb `receiver`, `answered-handle`), which keeps it only where they
// give lean's outcome. LEAN_BREAK=hs-receiver-fields: such a value is refused, as before
const BELOW = ['.', '<', '[', '(', '#'];
const SET_ELEMENT = '{'; // (design/stated-collections.md) a Set's drawn element, `<path>{k}` (gen.mjs `set`): held below the read as a Map's value is. LEAN_BREAK=stated-collections: not, as before
function heldHandles(a, surface, shown) {
  if (broken('hs-receiver-fields') || !shown || !(surface.kind === 'input' ? a.op === 'get' || a.op === 'call' : (a.op === 'call' || a.op === 'new') && MADE_SURFACES.has(surface.kind))) return [];
  const out = [];
  const walk = (v, d) => {
    if (!v || typeof v !== 'object' || d > 12) return;
    if (Array.isArray(v)) { v.forEach((x) => walk(x, d + 1)); return; }
    if (typeof v.$fake === 'string') { if (Object.keys(v).length === 1 && [...BELOW, ...(broken('stated-collections') ? [] : [SET_ELEMENT])].some((x) => v.$fake.startsWith(`${a.path}${x}`)) && !out.includes(v.$fake)) out.push(v.$fake); return; }
    Object.values(v).forEach((x) => walk(x, d + 1));
  };
  walk(shown, 0);
  return out;
}

// whether the case asked the world beyond its spied callbacks' calls: a request, an answer, armed work, a static reach
// (lane w9do, design/w9do-load-answers.md rule 1) the requests that closed the load stubs (new-unit.mjs unitWorld `closedBy`, or
// this input's own load: `c.load.closed`), when the entry shown does not name them. LEAN_BREAK=w9do-load-reasons: none
function loadClosers(c, g) {
  const by = (c.load?.closed?.length ? c.load.closed : c.world?.graph?.closedBy ?? []).filter((x) => x !== g && !g.includes(x));
  return by.length && !broken('w9do-load-reasons') ? `; the load stubs are closed by: ${by.join('; ')}` : '';
}
// ----- (lane hs-newcode-callbacks, design/hs-newcode-callbacks.md) a function the unit hands a world call, run by its stub -----
// lean's fake of a world call runs every function it is handed (an argument, or a member of an object argument) once, at
// the call, on two handles of its own (`<call>#cb.arg0`, `#cb.arg1`; fake.mjs request, nested up to CB_DEPTH), catching a
// throw; the call's record names each run (`ran`: the argument, the member, the handles, whether it threw). Such a call is
// restated as every answered call is, its stub running each of those functions in the same way before it answers (a
// visitor handed `forEachChild`, a request handler handed `createServer`, a listener handed `on`): the handles are two
// more of the case's made handles, each the literal of the reads the function made of it (inputsOf), and the throw the
// fake caught is caught by the stub. A function a stub runs is the stub's, not one the test drives (worldStubDrives). A
// call whose functions the fake did not run so (a behavioural model's callback, a call that faulted) stays refused.
// LEAN_BREAK=hs-world-callbacks: no run is recorded, so such a call is refused, as before
const ranByStub = (a) => !broken('hs-world-callbacks') && a.op === 'call' && Array.isArray(a.ran); // `ran` empty: the fake ran none (it faulted, or nested past CB_DEPTH), so the stub only answers
const stubCaught = (t, answers) => t.op === 'callback-throw' && answers.some((a) => ranByStub(a) && a.ran.some((r) => r.threw && t.path === `${a.path}${r.key !== undefined ? `.${r.key}` : ''}`));
// The drives of the functions a stub runs are set aside with their requests (new-unit.mjs caseRecord `driveSpans`, in
// requestsOf's order), their answers (fake.mjs driveTag) and their armed work: the stub runs each as lean's fake did, and
// lean's later drive of it on drawn arguments is no call the test makes. One the outcome holds stays a drive, as before.
// `world` the case's (or a mutant replay's) world, `drives` its drives; null when nothing is set aside
// (lane hs-http-server, design/hs-http-server.md) a drive lean never saw end (its promise unsettled, or its time out: run.mjs
// driveOne `undriven`) holds no observation of the function: it is set aside so too, with its requests and answers, and the
// test makes no claim on that function (a server's `stop` whose close callback met a fault of the world).
// LEAN_BREAK=hs-http-server: such a drive refuses the case (driveShape), as before
const unfinished = (d) => !broken('hs-http-server') && typeof d.undriven === 'string' && /^(?:budget: unsettled|timeout)/.test(d.undriven);
// the functions an argument as rendered holds: itself (`{ $fn }`), or an object's members that are (fake.mjs handsFunction)
const handedIn = (v) => (v && typeof v === 'object' && typeof v.$fn === 'string' ? [{ $fn: v.$fn }] : v && typeof v === 'object' && !Array.isArray(v) && !Object.hasOwn(v, '$fake') ? Object.values(v).filter((x) => x && typeof x === 'object' && typeof x.$fn === 'string').map((x) => ({ $fn: x.$fn })) : []);
// (the lead, design/handed-instances.md part 6) the functions a rendered argument holds at any depth: an object the unit
// built holds more objects (a registry with a resolver). A handle of lean's world is not entered. LEAN_BREAK=handed-instances-deep
const handedDeep = (v, out = [], depth = 0) => { if (!v || typeof v !== 'object' || depth > 8) return out; if (typeof v.$fn === 'string') { out.push({ $fn: v.$fn }); return out; } if (Object.hasOwn(v, '$fake')) return out; for (const x of Array.isArray(v) ? v : Object.values(v)) handedDeep(x, out, depth + 1); return out; };
// (lane hs-newunit-world3, design/hs-newunit-world3.md) the statements of a case its test completes once the drives `aside`
// are set aside: those completed by the call itself or by a drive kept (new-unit.mjs withDriveReach `reachedIn`); a
// statement only a set-aside drive completed is no statement the test runs, so it is no reach of the case (the bar and the
// reach search see it uncompleted). LEAN_BREAK=hs-newunit-world3-drive-reach: the case keeps every statement, as before
function ownReach(c, aside) {
  if (!Array.isArray(c.reached) || !c.reachedIn || !aside?.size || broken('hs-newunit-world3-drive-reach')) return c.reached;
  return c.reached.filter((t) => (c.reachedIn.get(t) ?? ['']).some((d) => d === '' || !aside.has(d.slice('drive'.length))));
}
export function stubRunView({ world, drives, outcome, spies = null }) { // spies (the lead, design/handed-instances.md): the paths of the case's spied callbacks; with them the view sets aside ONLY the drives of functions handed inside a spied callback's call that ran nothing
  if (broken('hs-world-callbacks') || !world || !drives?.length || !world.driveSpans) return null;
  const fns = spies ? new Set((world.answers ?? []).filter((a) => a.op === 'call' && spies.has(a.path) && Array.isArray(a.ran) && !a.ran.length).flatMap((a) => (a.args ?? []).flatMap((v) => (broken('handed-instances-deep') ? handedIn(v) : handedDeep(v)).map((f) => JSON.stringify(f))))) : new Set((world.answers ?? []).filter((a) => a.callback && ranByStub(a)).flatMap((a) => a.ran.map((r) => { const v = a.args?.[r.at]; return JSON.stringify(r.key !== undefined ? v?.[r.key] : v); })));
  // (lane hs-newunit-world3, design/hs-newunit-world3.md) a function handed to a world call that faulted (its answer a throw
  // or a rejection, the fake running none of what it was handed): the stub throws as lean's fake did, before any run, so
  // lean's later drive of that function is no call the test makes either; set aside so too.
  // LEAN_BREAK=hs-newunit-world3-fault-drives: such a drive stays the case's, its requests refused as before
  if (!spies && !broken('hs-newunit-world3-fault-drives')) for (const a of world.answers ?? []) if (a.callback && ranByStub(a) && !a.ran.length && a.shown && (Object.hasOwn(a.shown, 'throws') || Object.hasOwn(a.shown, 'rejects'))) for (const v of a.args ?? []) for (const f of handedIn(v)) fns.add(JSON.stringify(f));
  const held = JSON.stringify(outcome ?? null);
  const aside = new Set(drives.filter((d) => typeof d.$fn === 'string' && ((fns.has(JSON.stringify({ $fn: d.$fn })) && !held.includes(JSON.stringify({ $fn: d.$fn }))) || (!spies && unfinished(d)))).map((d) => d.$fn));
  if (!aside.size) return null;
  const spans = world.driveSpans, total = spans.reduce((n, x) => n + x.n, 0), own = world.trace.length - total;
  if (own < 0) return null;
  // (the lead, design/handed-instances.md part 7) a drive whose every request lies on an argument lean drew for a set-aside
  // drive (a handle's method shown as a function while that drive ran, driven later on its own) is that drive's: no test
  // makes it either. Until none is added. LEAN_BREAK=handed-instances-deep: the chosen drives alone
  if (spies && !broken('handed-instances-deep')) { for (let grew = true; grew;) { grew = false; const pre = [...aside].map((f) => `drive${f}.`); let at2 = own; for (const x of spans) { const part = world.trace.slice(at2, at2 + x.n); at2 += x.n; if (aside.has(x.fn) || !part.length) continue; if (part.every((q) => typeof q?.path === 'string' && pre.some((y) => q.path.startsWith(y)))) { aside.add(x.fn); grew = true; } } } }
  const trace = world.trace.slice(0, own); let at = own;
  for (const x of spans) { if (!aside.has(x.fn)) trace.push(...world.trace.slice(at, at + x.n)); at += x.n; }
  const pendTotal = spans.reduce((n, x) => n + (x.pending ?? 0), 0), pendOwn = (world.pending ?? []).length - pendTotal, pending = (world.pending ?? []).slice(0, Math.max(0, pendOwn)); let p = Math.max(0, pendOwn);
  for (const x of spans) { if (!aside.has(x.fn)) pending.push(...world.pending.slice(p, p + (x.pending ?? 0))); p += x.pending ?? 0; }
  const ofAside = spies && !broken('handed-instances-deep') ? [...aside].map((f) => `drive${f}.`) : []; // (the lead, part 6) a request on an argument lean drew for a set-aside drive is that drive's, whatever tag stood when it was entered
  const answers = (world.answers ?? []).filter((a) => !(typeof a.drive === 'string' && aside.has(a.drive.slice('drive'.length))) && !(typeof a.path === 'string' && ofAside.some((x) => a.path.startsWith(x))));
  return { world: { ...world, trace, answers, pending, driveSpans: spans.filter((x) => !aside.has(x.fn)) }, drives: drives.filter((d) => !aside.has(d.$fn)), aside };
}
// ----- (lane hs-drive-args, design/hs-drive-args.md) a drive's arguments, restated as the literals of the reads made of them -----
// lean drives a function the unit hands out (run.mjs driveOne) on arguments it draws for that drive (`drive#<k>.arg<i>`,
// `drive#<k>.call<j>.arg<i>` for its later calls: fake.mjs drawn), and the function reads and calls members of them as of
// any input. The test makes the same call (handedBody), so each such argument handle is one more handle the case restates:
// the literal of the reads the drives made of it (inputsOf: a member read is its value, a member called a mock with lean's
// answers in call order, a member held unread `{}`; one never read is `{}`, as an input handle never read is), passed by
// name where lean passed its handle, and its value wherever a drive's outcome holds it. An argument drawn as a function
// (`…#fn`) is a spy (new-unit.mjs callCase, `hs-drive-args-spies`). Only the arguments a drive's own draws named, and only
// those the test passes (the driven function's formals): a handle drawn elsewhere, the drive's `this`, keep their reasons.
// The case is re-observed on the literals (w9eb `answered-handle`), which keeps it only where they give lean's outcome.
// LEAN_BREAK=hs-drive-args: no drive argument is restated, so a read of one is a request no stub answers, as before
const DRIVE_ARG = /^drive#\d+\.(?:call\d+\.)?arg\d+$/;
// (lane hs-fn-drive, design/hs-fn-drive-args.md) and every handle the drive's draws named below such an argument (a field of
// a record drawn by its declared type, `drive#0.arg0.account`; a member of a function expression's declaration lean could
// not read, `drive#1.arg0.distance`): the same handle of the case, restated as the literal of the reads made of it, inside
// the literal that holds it (inputsOf restates an inner handle first). LEAN_BREAK=hs-fn-drive-inner-args: the top ones only
const DRIVE_ARG_INNER = /^drive#\d+\.(?:call\d+\.)?arg\d+(?:\.[^.#[\]]+)+$/;
export function driveArgHandles(drives) {
  if (broken('hs-drive-args')) return [];
  const inner = !broken('hs-fn-drive-inner-args');
  const out = [];
  for (const d of drives ?? []) {
    if (typeof d.$fn !== 'string') continue;
    const cut = (a) => (typeof d.formals === 'number' ? (a ?? []).slice(0, d.formals) : a ?? []);
    for (const args of [d.args, ...(d.again ?? []).map((x) => x.args)]) for (const p of fakesIn(cut(args))) if ((DRIVE_ARG.test(p) || (inner && (DRIVE_ARG_INNER.test(p) || d.indexedArguments?.includes(p)))) && p.startsWith(`drive${d.$fn}.`) && !out.includes(p)) out.push(p);
  }
  return out;
}
// Only handles passed to a formal parameter and actually restated by the writer use this route.
function indexedDrives(c) {
  return (c.drives ?? []).filter(d => d.indexedArguments?.length && driveArgHandles([d]).some(p => d.indexedArguments.includes(p)));
}

// the body of a stub that runs the functions it was handed as lean's fake ran them, then answers (`answer`: a thunk's text)
export function ranOnce(a, answer, names, typed) {
  // (lane hs-http-server) `later`: a function the model ran after the current job (a server's listen callback, as Node
  // emits 'listening' on the next tick), which the stub runs so too
  // (lane m-world-restate, design/m-world-handed-settles.md) a promise the call answered settles after the promises the
  // functions it ran returned, as lean's fake settled it (fake.mjs settleAfterHanded): a transaction resolves once its work
  // did. LEAN_BREAK=m-world-handed-settles: answered at once, as before
  const settles = !broken('m-world-handed-settles') && a.shown && (Object.hasOwn(a.shown, 'resolves') || Object.hasOwn(a.shown, 'rejects')) && a.ran.some((r) => !r.later);
  const runs = a.ran.map((r) => { const run = `try { const r = args[${r.at}]${r.key !== undefined ? `[${JSON.stringify(r.key)}]` : ''}(${r.handles.map(names).join(', ')}); if (r && typeof r.then === 'function') { r.catch(() => {});${settles && !r.later ? ' ran.push(r);' : ''} } } catch {}`; return r.later ? `Promise.resolve().then(() => { ${run} });` : run; });
  if (settles) return `(...args${typed ? ': any[]' : ''}) => { const ran${typed ? ': any[]' : ''} = []; ${runs.join(' ')} return Promise.allSettled(ran).then(() => (${answer})()); }`;
  return `(...args${typed ? ': any[]' : ''}) => { ${runs.join(' ')} return (${answer})(); }`;
}
// ----- (lane hs-writer-timers, design/hs-writer-timers.md) the timers lean's clock fired, fired by the runner's fake timers -----
// lean's virtual clock fires the timers a call arms (fake.mjs arm, run.mjs onClock, runTimers): in due order, ties in arm
// order, while the unit awaits and nothing else moves and again after the call settled, before its outcome and its fields
// are read; a cleared timer never fires, an interval fires once per round and stays armed. The trace holds each firing
// (`fire setTimeout [instant]`) and after it what the callback asked, and the case's world the clock the call began at
// and the timers left armed (new-unit.mjs timersOf). The test restates that time line with the runner's fake timers: it
// fakes the timer functions before the receiver and the call (and puts `AbortSignal.timeout`, which lean's clock holds
// too, on them), starts the call, advances the fake clock to the instant lean's clock fired the last timer, then asserts
// the outcome and the fields; the callbacks' requests are answered as every request is. The runner fires every timer due
// by then, so a case is restated only where that is what lean fired: no timer left armed is due by that instant (an
// interval's next turn, a loop's turn past the budget). What lean's clock holds that the runner's fake timers do not
// (an animation frame, an idle callback, timers/promises, node:timers' own functions, a firing inside a drive) stays
// refused, named; so does node:test and mocha, whose fake timers the writer does not write. `Date` stays the clock
// surface's (Date.now spied with lean's answers): lean's clock reads are a stream of their own, not the timers' instants.
// LEAN_BREAK=hs-writer-timers: a firing or an armed timer is a request no stub answers, as before
const FAKED_TIMERS = new Set(['setTimeout', 'setInterval', 'setImmediate']);
export function timerPlan(c, w, dialect, specifiers = []) {
  const fires = w.trace.filter((t) => t.op === 'fire'), armed = w.pending ?? [], t = c.world?.timers;
  if ((!fires.length && !armed.length) || broken('hs-writer-timers') || !t) return null;
  const no = (why) => ({ refused: `${fires.length ? `fire ${fires[0].path}` : `the call armed ${armed[0]}`}: ${why}` });
  if (armed.some((x) => !FAKED_TIMERS.has(x))) return null; // armed work no timer is (a cleanup, a drive's): refused as before
  const other = fires.find((f) => !FAKED_TIMERS.has(f.path));
  if (other) return { refused: `fire ${other.path}: a timer the runner's fake timers do not fire as lean's clock does` };
  if (dialect !== 'vitest' && dialect !== 'jest') return no(`a timer lean's clock fired or left armed is restated with the runner's fake timers, which the writer writes in vitest's and jest's dialects, not ${dialect}'s`);
  if (c.drives?.length) return no('a function the unit handed out is driven after the timers: the test fires no timer between its drives');
  if (specifiers.some((x) => /^(?:node:)?timers(?:\/promises)?$/.test(x))) return no('the unit imports node:timers, whose functions the runner\'s fake timers do not replace');
  if (w.answers.some((a) => a.clock !== undefined && !(a.op === 'call' && a.path === 'Date.now'))) return no('the clock read through Date beside timers: the test\'s fake timers would move the Date its clock stub fixes');
  const at = fires.map((f) => Number(f.args?.[0]) - t.from);
  if (at.some((x) => !Number.isFinite(x) || x < 0)) return no('a firing before the instant the call began');
  const until = at.length ? Math.max(...at) : null;
  const early = until === null ? null : t.pending.find((x) => x.at <= until);
  if (early) return no(`lean's clock left ${early.interval ? 'an interval\'s next turn' : early.turn ? 'a loop\'s next turn' : 'a timer'} armed at ${early.at} ms, which the runner's fake timers fire by ${until} ms, the instant of lean's last firing`);
  return { fires: fires.length, until, armed: t.pending.length };
}
export const asksWorld = (c, spied = new Set()) => { const w = worldBeyond(c, spied); return !!w && !!(w.trace.length || w.answers.length || w.pending?.length || w.graph?.length); };
// (design/member-writes.md) a write on a member of a member the case read of a handle it restates (`this._head.previous =
// x`, the receiver's `_head` read as an object): the literal holds that member as an object (inputsOf), so the write is
// the literal's own, as a write on the handle itself is. The read must have answered an object (a handle, a record, a
// list); a write read back stays refused below. LEAN_BREAK=member-writes: a request no stub answers, as before
function memberHeld(h, roots, answers) {
  if (broken('member-writes')) return false;
  const root = roots.filter((r) => h.startsWith(`${r}.`) || h.startsWith(`${r}[`)).sort((x, y) => y.length - x.length)[0];
  if (!root || !segmentsOf(h.slice(root.length))) return false;
  const read = answers.find((a) => a.op === 'get' && a.path === h);
  const v = read?.shown && Object.hasOwn(read.shown, 'returns') ? read.shown.returns : undefined;
  return !!v && typeof v === 'object' && !Array.isArray(v) && STUB_TAGS_OBJECT(v);
}
const STUB_TAGS_OBJECT = (v) => !Object.keys(v).some((k) => k.startsWith('$') && k !== '$fake'); // a plain record or one of lean's handles, not a tagged value (a Date, a Map, an error)
export function worldOf(c, { specifiers = [], dialect = 'vitest', handles = [], spied = new Set(), loads = null, kinds = null, runs = false, mocks = false } = {}) { // `runs` (lane hs-newcode-callbacks): a world call's handed functions are run by its stub; `mocks` (lane hs-runner-manifest): node:test's mock API with its module mocks (moduleMocks)
  const w = worldBeyond(c, spied);
  if (!asksWorld(c, spied)) return { answers: [] }; // an input handle the call never read is passed as an empty object
  if (broken('new-test-world')) return { refused: 'the world of a case is not read' };
  // (lane w9ek rule 2, design/w9ek-console-load.md) a walk its bounds stopped (`the reach not read whole`, the draws' bound or the
  // writer's resume budget) is no refusal by itself when the load linked no package as a fake: the walk exists for the load
  // stubs (which packages, what loading asked), and with no package the entries it did read are judged as they are, the
  // rest of the reach by the case's own trace (three.js: the built bundle three.core.js, larger than the budget reads).
  // LEAN_BREAK=w9ek-package-free-reach: the bound refuses, as before
  const unbounded = (g) => !broken('w9ek-package-free-reach') && /^the reach not read whole \(/.test(g) && c.world?.graph?.load && !(c.world.graph.load.fakes ?? []).length;
  const pageWrites = pageWriteAnswers(c, w, dialect);
  if (!pageWrites && w.graph?.some(g => g.startsWith('page storage '))) return { refused: 'the page storage request is not fully restated' };
  for (const g of w.graph ?? []) { if (pageWrites) continue; const m = /^names ([A-Za-z_$][\w$]*) \(/.exec(g); if (!broken('m-world-load-closed') && g.startsWith('loading asked the world, restated by the stubs at load')) continue; /* (lane m-world-restate) the load's own requests: stubbed at load where the runner can, never a refusal */ if ((!m || !stubbedByName(m[1])) && !loads && !unbounded(g)) return { refused: `the unit's reach: ${g}${loadClosers(c, g)}` }; } // (lane w9do rule 1) the requests that closed the load stubs, named whatever entry is shown // (lane w9cq) `loads`: every entry is one a stub at load answers (loadsOf)
  const sets = []; // (lane hs-http-server) a member the unit writes on a handle: judged once the handles the stubs make are known
  const timed = timerPlan(c, w, dialect, specifiers); // (lane hs-writer-timers) the timers lean's clock fired, the runner's fake timers' to fire
  if (timed?.refused) return { refused: timed.refused };
  const lists = []; // (lane hs-load-closers-2) a key listing: judged once the handles the stubs make are known (restatedKeys)
  for (const t of w.trace) if (!['get', 'call', 'new', 'fault', ...(timed ? ['fire'] : [])].includes(t.op) && !literalAnswers(t, handles) && !(runs && stubCaught(t, w.answers))) { if (t.op === 'set' && !broken('hs-http-server')) { sets.push(t); continue; } if (t.op === 'keys' && !broken('hs-load-closers-2-keys')) { lists.push(t); continue; } return { refused: `${t.op} ${t.path}: a request no stub answers by itself`, entry: t }; } // (lane w9eq) `entry`: the request refused, which methodStubs places
  for (const t of w.trace) if (t.op === 'fault' && ofRunner(t.path, c.runner)) return { refused: `fault ${t.path}: lean's world faulted a call of the runner's own surface, which the runner never does`, entry: t }; // (lane w9cs3)
  if (w.pending?.length && !timed) return { refused: `the call armed ${w.pending[0]}, which a stub does not fire` };
  const answers = pageWrites ?? [], made = [...driveArgHandles(c.drives), ...heldValuesAsked(c, w), ...spiedAnswers(c, spied)]; // (design/held-values.md) the value a receiver's collection was given by a holds change, restated as the literal of its reads // (lane hs-drive-args) a drive's own arguments, restated as the reads made of them
  // (lane hs-load-closers-2, design/hs-load-closers-2-load-made.md) a handle the load made (a module binding holding what a
  // package member's call or construction answered at load: `const store = new Store()`), the package stubbed at load and
  // the load asking nothing of the handle itself: a request of the case below it is that handle's, restated as the literal
  // of the reads the case made of it (inputsOf), which the stub's member answered at load in the test (handleStub `leanMade`).
  // LEAN_BREAK=hs-load-closers-2-load-made: such a request is one no stub answers, as before
  const loadMade = !loads || broken('hs-load-closers-2-load-made') ? [] : (c.load?.made ?? []).filter((m) => loads.has(m.spec) && !m.atLoad);
  const madeAtLoad = (p) => loadMade.find((m) => p !== m.path && [...BELOW].some((x) => p.startsWith(`${m.path}${x}`)));
  c.loadMade = [];
  c.oneWith = null; // (the lead, design/held-refs.md) a package's value an input's handle answered: the input's path -> the package's
  const takeLoadMade = (p) => { const m = madeAtLoad(p); if (m && !made.includes(m.path)) { made.push(m.path); c.loadMade.push(m); } };
  for (const t of w.trace) takeLoadMade(t.path);
  for (const [k, a] of w.answers.entries()) {
    if (c.thrownMade && typeof a.path === 'string' && a.path.startsWith(`new ${c.thrownMade.path}#`)) continue; // (lane hs-thrown-class) lean's own reads of the thrown instance, after the call
    if (a.op === 'coerce') { const s = inputOf(a, [...handles, ...made]); if (s && !s.refused) answers.push({ ...s, op: 'coerce', path: a.path, via: a.via, args: [], shown: a.shown }); continue; } // (lane hs-coerced-handles) a coercion of a handle the test restates is its literal's (inputsOf); of another, no request, as before
    if (isNavigation(a, w.answers.slice(k + 1))) continue;
    // (lane h28-newfile, design/script-runtime-global.md rule 4) a console line the case wrote is one of its requests where the runner
    // has mocks: the method defined as a mock for the case, its calls asserted. LEAN_BREAK=output-asserted: it prints unasserted, as before.
    // (the lead, 28 Nov) A SCRIPT'S CASES ONLY (c.script): such a case loads the file after its mock is defined. A unit of a
    // file loaded once at the test's top may call a console method the file kept as a value at load, which no later mock reaches
    if (isOutput(a) && !!c.script && !broken('output-asserted') && !!runnerRow(dialect)?.mockApi) { answers.push({ kind: 'output', member: a.path.slice('module:console.'.length), op: 'call', path: a.path, args: a.args ?? [], shown: { returns: { $undefined: true } } }); continue; }
    if (isOutput(a) || heldOutput(a)) continue;
    // (lane w9ec) a read below a handle the test restates (an input's, one the world made) is that handle's, before a load
    // stub's or a package's: the handle's literal holds it (LEAN_BREAK=w9ec-made-reads: the package's reading first, as before)
    const own = broken('w9ec-made-reads') ? null : inputOf(a, [...handles, ...made]);
    if (!own && loads && loads.has(heldRead(a, c.world.graph?.load?.links))) { // (lane w9cq) the load stub's handle answers the read
      // (the lead, design/held-refs.md) unless a handle of an input answered it (the search made the package's value one object with an input's member): the pair is kept
      const f = a.op === 'get' && !broken('held-refs') ? a.shown?.returns?.$fake : null;
      if (typeof f === 'string' && f !== a.path && [...handles, ...made].some((h) => f === h || f.startsWith(`${h}.`) || f.startsWith(`${h}[`))) (c.oneWith ??= new Map()).set(f, a.path);
      continue; }
    if (!own && a.op === 'get' && a.path.startsWith('module:') && a.shown?.returns && typeof a.shown.returns === 'object' && Object.hasOwn(a.shown.returns, '$fake')) return { refused: `get ${a.path}: the unit holds a handle of the package as a value`, entry: a };
    if (a.callback && !(runs && ranByStub(a))) return { refused: `${a.op} ${a.path}: the unit hands the world a function, which a stub would have to run`, entry: a };
    if (a.callback && (dialect === 'node:test' || dialect === 'mocha') && !mocks && !inputOf(a, [...handles, ...made])) return { refused: `${a.op} ${a.path}: a stub that runs the functions it is handed is written with the runner's mocks, which ${dialect} has not by default`, entry: a };
    if (a.callback) for (const r of a.ran) for (const h of r.handles) if (!made.includes(h)) made.push(h); // (lane hs-newcode-callbacks) the handles the stub hands the function: literals of the reads it made of them
    const surface = own ?? inputOf(a, [...handles, ...made]) ?? surfaceOf(a, specifiers, kinds);
    if (surface.refused) return { ...surface, entry: a };
    if (surface.kind === 'input' && (surface.held || a.op === 'list')) { answers.push({ ...surface, op: a.op, path: a.path, args: [] }); continue; } // (lane w9ec) a list's shape, a handle held unread
    if (surface.kind === 'module' && (dialect === 'node:test' || dialect === 'mocha') && !mocks) return { refused: `${a.op} ${a.path}: a package stub needs the runner's module mock, which ${dialect} has not by default`, entry: a };
    let shown = a.clock !== undefined ? { returns: (surface.read === 'string' ? 0 : CLOCK_EPOCH) + a.clock } : a.shown;
    if (surface.kind === 'clock' && surface.read === 'string') return { refused: `call ${a.path}: the clock read as a string`, entry: a };
    if (thrownEntry(c, a)) { if (surface.kind !== 'module' || !surface.ctor) return { refused: `new ${a.path}: the unit threw what the construction answered, and no package mock builds it`, entry: a }; c.thrownMade.expr = `${aliasOf(surface.spec)}.${surface.member === '' ? 'default' : surface.member}`; answers.push({ ...surface, op: a.op, path: a.path, args: a.args ?? [], shown: { returns: { $undefined: true } }, thrown: true }); continue; } // (lane hs-thrown-class) the mock's own instance, the class the throw is asserted by
    const madeNow = madeHandle(a, surface) ?? surface.holds;
    if (madeNow) { made.push(madeNow); shown = inputArgs(shown, [madeNow]); } // (lane w9cs3 rule 2; lane w9ed: a member held as a value)
    { const hs = heldHandles(a, surface, shown); if (hs.length) { for (const h of hs) if (!made.includes(h)) made.push(h); shown = inputArgs(shown, hs); } } // (lane hs-receiver-fields) the handles a value holds below its request
    // (lane hs-http-server, design/hs-http-server.md) an answer that is a handle the case restates already (an input's, one
    // the world made: a response whose `setHeader` answers the response, a server whose `listen` answers the server) is
    // that literal, the same object in the test as in lean's run (fake.mjs keeps one handle per path).
    // LEAN_BREAK=hs-http-server: a value no test restates, as before
    let lazy = false; // (lane hs-http-server) the answer names a literal that may be the one this mock is built into (namesLiteral)
    if (!madeNow && !broken('hs-http-server') && shown) { const spy = (p) => spied.has(p) && (!!runnerRow(dialect)?.mockApi || !broken('held-spies-recorder')) && !broken('held-spies'); /* (the lead, design/held-spies.md "the recorder dialects") a recorder written by hand is declared first too */ const held = [...fakesIn(shown)].filter((p) => handles.includes(p) || made.includes(p) || spy(p)); for (const p of held) if (spy(p)) (c.heldSpies ??= new Set()).add(p); if (held.length) { shown = inputArgs(shown, held); lazy = true; } } // (design/held-spies.md) a callback the test spies, held in an answer: the spy, by its name
    if (!shown || !stubPrintable(shown)) return { refused: `${a.op} ${a.path}: the world answered a value no test restates (${JSON.stringify(shown ?? null).slice(0, MEASURE_SEARCH ? 700 : 80)})`, entry: a }; // 700 with the measuring aid (design/search-trace.md): the whole value
    answers.push({ ...surface, op: a.op, path: a.path, args: a.args ?? [], shown, ...(a.callback ? { ran: a.ran } : {}), ...(lazy ? { lazy } : {}) });
  }
  { const how = new Map(); for (const x of answers) if (x.kind === 'module' || x.kind === 'global') { const k = keyOf(x); if (how.has(k) && how.get(k) !== ctorOf(x)) return { refused: `${x.op} ${x.path}: a member of the package both called and constructed, which one mock answers in one order` }; how.set(k, ctorOf(x)); } } // (lane hs-package-class)
  c.made = made;
  for (const t of lists) if (!restatedKeys(t.path, handles, made, loads)) return { refused: `${t.op} ${t.path}: a request no stub answers by itself`, entry: t };
  // (lane hs-http-server, design/hs-http-server.md) a member the unit writes on a handle the test restates as a literal (an
  // input's, one a stub made: `server.stop = () => ...` on the server createServer answered) is the literal's own write, as
  // a property of the object the test built; a member the unit reads back after writing it is refused (lean's handle never
  // holds the write, the literal would). LEAN_BREAK=hs-http-server: every write refused, as before
  for (const t of sets) {
    const i = t.path.lastIndexOf('.'), h = t.path.slice(0, i), k = t.path.slice(i + 1);
    if (c.thrownMade && !broken('thrown-writes') && h.startsWith(`new ${c.thrownMade.path}#`) && !h.slice(`new ${c.thrownMade.path}#`.length).includes('.')) continue; // (design/thrown-writes.md) the thrown instance's own write: the mock's instance takes it (its reads are lean's own, above; the throw is asserted by the class and the construction's arguments)
    if (!(handles.includes(h) || made.includes(h) || memberHeld(h, [...handles, ...made], w.answers)) || !/^[A-Za-z_$][\w$]*$/.test(k)) return { refused: `${t.op} ${t.path}: a request no stub answers by itself`, entry: t };
    if (w.answers.some((a) => a.path === t.path || a.path.startsWith(`${t.path}.`) || a.path.startsWith(`${t.path}(`))) return { refused: `set ${t.path}: a member the unit writes on a handle of lean's and reads back, which lean's handle does not hold`, entry: t };
  }
  // (lane w9ec) an element read past the list's recorded length that answered something: no array gives both
  { const sizes = new Map(); for (const x of answers) if (x.kind === 'input' && x.op === 'list') sizes.set(x.path, Math.max(sizes.get(x.path) ?? 0, x.size));
    for (const x of answers) { const k = x.kind === 'input' ? x.segs.at(-1) : null; if (typeof k !== 'number' || x.op === 'list') continue; const n = sizes.get(x.path.replace(/(?:\.\d+|\[\d+\])$/, '')); if (n !== undefined && k >= n && !Object.hasOwn(x.shown?.returns ?? {}, '$undefined')) return { refused: `${x.op} ${x.path}: an element read past the list's length (${n})` }; } }
  // every request on the trace is one an answer restates (a bridge's call, a write, a read a stub does not answer refuse)
  const left = new Map(); for (const a of answers) left.set(`${a.op} ${a.path}`, (left.get(`${a.op} ${a.path}`) ?? 0) + 1);
  for (const t of w.trace) { if ((t.op !== 'call' && t.op !== 'new') || isOutput(t)) continue; const k = `${t.op} ${t.path}`; if (!left.get(k)) return { refused: `${k}: a request no answer restates`, entry: t }; left.set(k, left.get(k) - 1); }
  const clock = answers.filter((a) => a.kind === 'clock');
  if (new Set(clock.map((a) => a.shown.returns)).size > 1 && clock.some((a) => a.read !== 'now')) return { refused: `the clock read ${clock.length} times at different instants, through new Date` };
  if (clock.some((a) => a.read !== 'now') && (dialect === 'node:test' || dialect === 'mocha') && !mocks) return { refused: `new Date: a fake clock needs the runner's timers, which ${dialect} has not by default` };
  return { answers, ...(timed ? { timers: timed } : {}) };
}

// ----- (lane w9eq, design/w9eq-receiver-method-stub.md) a receiver's own method whose run asks the world is the test's stub -----
// A member's call runs methods of its own receiver (new-unit.mjs ownCalls: each call of one, its arguments, the requests
// and answers its run added, its outcome). Where the case's world is refused on a request that one of those calls' runs
// made (the first unrestated entry lies inside the call the member made itself), the test spies that method on the
// receiver it builds and answers each of its calls with what lean observed it return, throw, resolve or reject, in call
// order, its arguments asserted as a callback spy's are; the requests and answers of those calls' runs are the spy's, not
// the world's, and the case's world is judged again without them (a request of another method's run may name the next).
// A handle the stubbed call handed back (lean's, of the world) is one more input of the case: the reads the member made of
// it after the call are its literal (inputsOf), and the case is re-observed on it (w9eb). A method whose run asked nothing
// no stub answers runs for real, as before: the spy would hide behaviour the test holds. The statements the method's
// own body completed are none of the unit's (the bar counts the unit's own). The receiver's fields the stubbed runs
// changed are theirs, not asserted after the call; a function such a run handed the world (lean drove it after the call)
// goes with the run, and the case then asserts no field (the drives' writes are in them); a case with a drive of its own
// is left as before. `judge(view, handles)`: the case's world judged on a view, with the handles the stubs hand back.
// LEAN_BREAK=w9eq-method-stubs: no method is stubbed, the refusal stands, as before
const methodName = (n) => `self_${n.replace(/[^\w$]+/g, '_')}Stub`;
export function methodStubs(c, judge) {
  const calls = (c.methods ?? []).filter((m) => m && m.from && m.to);
  if (broken('w9eq-method-stubs') || !calls.length || !c.world) return null;
  if (!c.worldWhole) Object.defineProperty(c, 'worldWhole', { value: c.world, enumerable: false, configurable: true });
  if (!c.drivesWhole) Object.defineProperty(c, 'drivesWhole', { value: c.drives ?? [], enumerable: false, configurable: true });
  if (!Object.hasOwn(c, 'leftWhole')) Object.defineProperty(c, 'leftWhole', { value: c.left, enumerable: false, configurable: true });
  const whole = c.worldWhole, outcome = JSON.stringify(c.outcome ?? null);
  const at = new Map([...whole.trace.map((t, i) => [t, [0, i]]), ...whole.answers.map((a, j) => [a, [1, j]])]);
  const holds = (m, [k, i]) => m.from[k] <= i && i < m.to[k];
  const within = (m, o) => m !== o && o.from[0] <= m.from[0] && m.to[0] <= o.to[0] && o.from[1] <= m.from[1] && m.to[1] <= o.to[1];
  const names = new Set();
  for (let round = 0; round <= calls.length; round++) {
    // the calls the spies answer: every call of a spied method not made inside another answered call's run
    const answered = []; for (const m of calls) if (names.has(m.name) && !answered.some((o) => within(m, o))) answered.push(m);
    const unsettled = answered.find((m) => m.pending);
    if (unsettled) return { refused: `call this.${unsettled.name}: the receiver's own method asked the world and its promise never settled in the call, which no spy restates` };
    const view = { ...whole, trace: whole.trace.filter((t, i) => !answered.some((m) => holds(m, [0, i]))), answers: whole.answers.filter((a, j) => !answered.some((m) => holds(m, [1, j]))) };
    // a function the run of an answered call handed the world (lean drove it after the call) is that run's, gone with it,
    // unless the member's outcome holds it; a case left with a drive of its own stays as before
    const spanned = JSON.stringify([...whole.trace.filter((t, i) => answered.some((m) => holds(m, [0, i]))), ...whole.answers.filter((a, j) => answered.some((m) => holds(m, [1, j])))]);
    const fnOf = (d) => JSON.stringify({ $fn: d.$fn });
    const drives = c.drivesWhole.filter((d) => !(typeof d.$fn === 'string' && spanned.includes(fnOf(d)) && !outcome.includes(fnOf(d))));
    const made = [...new Set(answered.flatMap((m) => [...fakesIn(m.outcome)]))];
    const seen = { ...c, world: view, drives };
    const w = judge(seen, made);
    if (!w.refused) {
      if (drives.length) return null;
      const stubs = [];
      for (const m of answered) {
        const shown = inputArgs(m.outcome, made);
        if (!stubPrintable(shown)) return { refused: `call this.${m.name}: the receiver's own method answered a value no test restates (${JSON.stringify(m.outcome).slice(0, 80)})` };
        stubs.push({ kind: 'method', name: m.name, op: 'call', path: `this.${m.name}`, args: inputArgs(m.args, made), shown });
      }
      // the receiver's fields after the call hold what the dropped drives wrote, which the test never runs: none is asserted then
      return { ok: true, ...(w.timers ? { timers: w.timers } : {}), world: view, drives, wrote: drives.length < c.drivesWhole.length ? null : new Set(answered.flatMap((m) => m.wrote ?? [])), made: seen.made ?? [], handles: made, answers: [...w.answers, ...stubs] };
    }
    const e = w.entry && at.get(w.entry);
    const m = e && calls.find((x) => !names.has(x.name) && holds(x, e)); // the outermost call whose run made it: the one the member made itself
    if (!m) return w;
    names.add(m.name);
  }
  return null;
}

// ----- (lane w9cq, design/w9cq-load-time-world-values.md) the world a module took at load, stated by the test's stubs -----
// The unit's reach (new-unit.mjs unitWorld) names where the call may read a world value with no trap to see it: a module
// binding loading set by asking a package, a top-level statement that ran at load, a package's binding read as a value.
// Each entry carries the packages that answer it: those loading asked, or the package the binding is. When every entry
// of a case's reach is so answered, the test stubs those packages at load (stubsOf) with handles of lean's own kind (a
// member read is a handle, kept per member as lean's fake keeps it; a call or `new` answers a fresh handle; `then` and
// symbols read nothing), so the module loads under the test as it loaded under lean, and a value the unit reads without
// a trap is the stub's in the test as it was the fake's in lean's run. The test's run under lean's runner model, with
// these stubs linked in place of the packages, is what proves the outcome. LEAN_BREAK=w9cq-load-stubs: no entry is noted
// (new-unit.mjs), so each stays the case's refusal, as before
// (lane w9do, design/w9do-load-answers.md) a load that asked a behavioural model only what a test restates (an environment
// variable, a host global's member: new-unit.mjs loadAsk) is stubbed so too: the case's own load answers (`c.load`) are set
// before the test imports the unit (stubsOf `load`), in node:test and mocha as well, whose missing module mock refuses a
// package's stub only; an input whose own load met a request no test restates (`c.load.closed`) is stubbed at load by none
// (lane w9ds, design/w9ds-reach-resume.md) a reach whose walk a bound stopped in the draws, every entry so far answered, is
// read on here once (new-unit.mjs resumeReach), within REACH_RESUME_MS of CPU time; a walk that bound stops stays unread
// whole, and the case keeps its refusal
export const REACH_RESUME_MS = 20000;
// (lane w9eb) the CPU time the cases' re-observation on their literal inputs may take per unit (writeNewTest)
export const REOBSERVE_MS = 20000;
// (lane w9g7) a list literal is dense up to this many elements; past it the elements read are assigned by index (inputsOf print)
const DENSE_LIST = 64, MAX_LENGTH = 2 ** 32 - 1;
// the surfaces of a test's stubs that restate one of lean's handles as a literal (stubsOf, inputsOf)
const LITERAL_SURFACES = ['input', 'receiver', 'answered-handle'];
const LOADER_PLACE = new Set(['__filename', '__dirname']); // (lane hs-newcode-load, design/hs-newcode-load-loader-place.md) the loader names a file's own place
const packageFree = (load) => !broken('hs-world-globals-package-free') && !broken('w9ek-package-free-reach') && !load.early && !(load.fakes ?? []).length && [...load.notes.values()].every((s) => !!s);
// (lane hs-newunit-world3, design/hs-newunit-world3.md rule 7) an entry of the reach every place of which is inside a function
// the writer's loader marked and no run of the case's environment entered (new-unit.mjs ranMarks, `ranFunctions`): the read
// it names never happened, so it closes nothing. A place at load-time code, in a file the loader did not mark, or a case
// with no record keeps the stop. LEAN_BREAK=hs-newunit-world3-ran-functions: every such entry closes the stubs, as before
// (design/unloaded-bodies.md) a place inside a function of a file the unit's load never linked (new-unit.mjs unitWalk
// `unloadedAt`: the load's graph does not hold it) that the case's loader never evaluated either (`linked`: neither its
// load nor any call of the case's environment, a dynamic import included, linked the file as a program module): no module of
// it was evaluated, so the function never existed in the case's run, and the read never happened. The walk reaches such a
// file through a type (a constructor's parameter typed by a class of another file, every instance of it lean's handle).
// LEAN_BREAK=unloaded-bodies: such a place keeps the stop, as before
const neverLoaded = (r, load, file, p) => !broken('unloaded-bodies') && !!r.linked && !!load.unloadedAt?.has(p) && !r.linked.has(file) && !r.keys.has(file);
function neverRan(c, load, e) {
  const places = load.fnOf?.get(e), r = c.ranFunctions;
  if (broken('hs-newunit-world3-ran-functions') || !places?.size || !r) return false;
  for (const p of places) { const i = p.indexOf('|'); if (i < 0) return false; if (neverLoaded(r, load, p.slice(0, i), p)) continue; const keys = r.keys.get(p.slice(0, i)); if (!keys?.has(p.slice(i + 1)) || r.ran.has(p)) return false; }
  return true;
}
export function loadsOf(c, dialect, mocks = false) { // `mocks` (lane hs-runner-manifest): node:test's module mocks stub a package at load
  const g = c.world?.graph;
  if (g?.load?.early) resumeReach(g.load, clockBound(REACH_RESUME_MS).over); // (lane w9dy2) a walk stopped before its first entries is read on whatever they are: the entries every case shows are its own
  if (!g?.load || broken('w9cq-load-stubs') || c.load?.closed?.length) return null;
  // (lane w9ds) a capped walk read on, or the refusal stands; (lane hs-world-globals, design/hs-world-globals.md) a walk the
  // writer's own bound stopped, every entry it read answered, of a load that linked no package as a fake, is judged on the
  // entries it read, the rest of the reach by the case's own trace, as worldOf judges such a walk (w9ek `unbounded`): with no
  // package faked no module stub is missing, and the load's own requests are the restated answers (`c.load.answers`).
  // LEAN_BREAK=hs-world-globals-package-free: the refusal stands, as before
  if (!resumeReach(g.load, clockBound(REACH_RESUME_MS).over) && !(packageFree(g.load) && c.load?.answers?.length)) return null;
  // (design/unloaded-owners.md) a file the resumed walk set aside as one no load of the unit evaluates, that this case's loader
  // evaluated all the same (a dynamic import at the call; or a case with no record of what it evaluated): the walk reads the
  // deferred owners on, under the writer's bound, and the case is judged on the reach read so, or refused as not read whole.
  // LEAN_BREAK=unloaded-owners: nothing set aside, nothing to read
  if (!broken('unloaded-owners') && g.load.deferred?.length && (!c.ranFunctions?.linked || g.load.deferred.some((f) => c.ranFunctions.linked.has(f))) && !(g.load.readDeferred?.(clockBound(REACH_RESUME_MS).over) ?? false)) return null;
  const plain = !!runnerRow(dialect)?.plainRunner; // (lane m-reach) a runner with no mock API (exec/runner-table.mjs)
  if (plain && c.load?.globals?.length) return null; // (lane p-load-world, design/held-global-loads.md) a held global's requests at load are the preamble's handle's, which node:test and mocha do not write
  if (plain && c.load?.answers?.some((a) => a.kind === 'clock')) return null; // (lane p-load-world, design/load-clock.md) the clock at load is restated by vitest's and jest's fake Date only
  const specs = new Set();
  if ([...g.load.notes.keys()].some((entry) => entry.startsWith('host argument '))) {
    const call = c.importCall;
    if (!call || plain || !runnerRow(dialect)?.mockApi || c.world.answers.length || c.world.trace.length ||
        c.load?.closed?.length || c.load?.answers?.length || c.load?.globals?.length || c.load?.coerced?.length ||
        !Object.hasOwn(c.outcome, 'returned') || holdsWorld(c.outcome.returned) || c.drives?.length) return null;
    if ([...g.load.notes].some(([entry, dependencies]) => !dependencies?.length ||
        dependencies.some((dep) => dep !== call.spec) ||
        !['host argument ', 'a package binding ', 'a module binding the call reads was set at load'].some((prefix) => entry.startsWith(prefix)))) return null;
  }
  if ([...g.load.notes.keys()].some((e) => e.startsWith('host identity '))) {
    if (!c.importValues?.length || !runnerRow(dialect)?.mockApi || plain || c.world.answers.length || c.world.trace.length ||
        c.load || !Object.hasOwn(c.outcome, 'returned') || holdsWorld(c.outcome.returned) || c.drives?.length) return null;
    // The factory below models only the distinct references actually bound at link. All other
    // loads and world requests must have their own complete evidence before they can be restated.
    if ([...g.load.notes].some(([entry, specs]) => !entry.startsWith('host identity ') &&
        !(entry.startsWith('a package binding ') && specs?.length && specs.every((spec) => c.importValues.some((v) => v.spec === spec))))) return null;
  }
  for (const [e, s] of g.load.notes) { const m = /^names ([A-Za-z_$][\w$]*) \(/.exec(e); if (m && stubbedByName(m[1])) continue; if (!s && !neverRan(c, g.load, e)) return null; if (!s) { const bs = g.load.bindsOf?.get(e); if (bs?.length) { if (!Object.hasOwn(c, 'unreadBindings')) Object.defineProperty(c, 'unreadBindings', { value: [], enumerable: false }); for (const b of bs) c.unreadBindings.push({ entry: e.slice(0, 200), ...b, ran: 0 }); } continue; } /* (lane m-speed, design/load-binding-readers.md) a walk read whole: an entry at a read-only load-time declaration none of whose readers the case ran, named on the case */ if (g.load.ranOnly?.has(e) && (!c.dynamicImports || c.dynamicImports.load || c.dynamicImports.call)) return null; /* (lane hs-newunit-world3) a computed import of the reach: answered only where no dynamic import ran (new-unit.mjs unitWalk ranOnly) */ if (plain && m && LOADER_PLACE.has(m[1])) return null; /* (lane hs-newcode-load) a file's own place, which node:test's and mocha's ES modules do not name */ for (const x of s) if (!ofRunner(`module:${x}`, c.runner)) specs.add(x); } // every entry of the reach, the shown three and the rest (new-unit.mjs unitWorld); (lane w9cs3) a runner's own module is the runner's, never a stub
  // a package's member the call read and lean answered with a handle (an enum's member, a class read as a value): the
  // package is stubbed at load too, and the stub's handle answers the read
  for (const a of c.world.answers ?? []) { const spec = heldRead(a, g.load.links); if (spec && !ofRunner(`module:${spec}`, c.runner)) specs.add(spec); }
  if (plain && specs.size && !mocks) return null; // a package's stub needs the runner's module mock
  // (lane hs-newunit-world3, design/hs-newunit-world3.md) a reach whose every entry is answered and none needs a package's
  // stub (a file's own place, a constant of it, a computed import that never ran): nothing to stub at load, and nothing
  // the entries name refuses the case (worldOf reads an empty set so). LEAN_BREAK=hs-newunit-world3-empty-loads: no load
  // stubs, so each entry refuses the case, as before
  if (!specs.size && !c.load?.answers?.length && g.load.notes.size && !broken('hs-newunit-world3-empty-loads')) return specs;
  return specs.size || c.load?.answers?.length ? specs : null;
}
// the package a read answered with a handle belongs to (a package the run linked), or null
function heldRead(a, links) {
  if (a.op !== 'get' || !a.path.startsWith('module:') || !a.shown?.returns || typeof a.shown.returns !== 'object' || !Object.hasOwn(a.shown.returns, '$fake')) return null;
  return [...(links?.keys() ?? [])].filter((x) => a.path.startsWith(`module:${x}.`)).sort((x, y) => y.length - x.length)[0] ?? null;
}
// the handles of lean's world a case's outcome (and its drives') hold that the test's load stubs make: one a module binding
// holds (lean's loaded graph, new-unit.mjs heldBindings) is that binding, imported by the test; one that is a member of a
// stubbed package (`module:<spec>.a.b`) is that member of the stub. Any other handle stays a value no test restates.
// LEAN_BREAK=w9cq-held-bindings: no handle is bound
const fakesIn = (v, out = new Set(), depth = 0) => { if (!v || typeof v !== 'object' || depth > 12) return out; if (typeof v.$fake === 'string') { out.add(v.$fake); return out; } for (const x of Array.isArray(v) ? v : Object.values(v)) fakesIn(x, out, depth + 1); return out; };
const RESERVED = /^(?:self|out|r\d+|s\d+|input_\w*|stub_\w*|envBefore|\w+Stub|\w+Calls)$/;
export function boundOf(c, loads, binding, dialect = null) {
  const out = new Map();
  if (!loads || broken('w9cq-held-bindings')) return out;
  const paths = new Set();
  fakesIn(c.outcome, paths);
  for (const d of c.drives ?? []) for (const x of [d, ...(d.again ?? []), ...(d.omitted ?? [])]) { fakesIn(x.returned, paths); fakesIn(x.threw, paths); fakesIn(x.args, paths); }
  for (const p of paths) {
    const spec = [...loads].filter((x) => p === `module:${x}` || p.startsWith(`module:${x}.`)).sort((a, b) => b.length - a.length)[0];
    if (!spec) continue;
    const h = c.world.graph.load.held.get(p); // the graph's exports are read here only, for a handle a stubbed package made
    if (h) {
      const base = h.name === 'default' ? `${path.basename(h.file, path.extname(h.file)).replace(/[^\w$]+/g, '_')}_default` : h.name;
      out.set(p, { held: h, expr: base === binding || RESERVED.test(base) ? `${base}_held` : base });
      continue;
    }
    const rest = p.slice(`module:${spec}`.length);
    if (!/^(?:\.[A-Za-z_$][\w$]*)*$/.test(rest)) continue;
    const segs = rest.split('.').filter(Boolean); if (segs[0] === 'default') segs.shift();
    // (design/default-member-expr.md) a jest stand-in says __esModule (handle-protocols): jest's interop binds a default
    // import to the stand-in's `default`, and a name the stand-in does not list is on its default alone (lean's handle).
    // Every listed name reads the same through the default (its proxy answers the listed names first), and in lean's
    // runner model a require answers the module's own names only: the value is read as <alias>.default.<name>.
    // LEAN_BREAK=default-member-expr: <alias>.<name>, as before
    const viaDefault = runnerRow(dialect)?.interop === true && !broken('handle-protocols') && !broken('default-member-expr');
    out.set(p, { spec, expr: viaDefault ? `${aliasOf(spec)}.default${segs.length ? `.${segs.join('.')}` : ''}` : `${aliasOf(spec)}.${segs.length ? segs.join('.') : 'default'}` });
  }
  return out;
}
// the handles a value holds that the test states otherwise (a spied callback, a bound handle): taken out before it must print
const takenOf = (spies, bound) => (bound?.size ? { has: (p) => !!spies?.has(p) || bound.has(p) } : spies);
// the module stub of a package the test stubs at load: a handle of lean's kind for each name its importers bind, a mock
// for each member a case calls; the package's default is the handle itself, so `default.a` is `a`
// lean's handle as a test restates it: members are handles, a call or a construction answers one; the runners' own protocol
// reads (`then`, `__esModule`, `asymmetricMatch`) find nothing, so a handle is no promise, no module wrapper and no matcher
// to them; a decorator applied answers nothing (handleStub)
// (lane m-tail-proof, design/load-coercions.md) a stand-in whose handles the load coerced: each handle knows lean's path for
// it (a member `.k`, a call `()#n`, a construction `new …#n`, counted per path as lean's fake counts them, fake.mjs), and a
// path lean coerced answers `Symbol.toPrimitive`, `valueOf` and `toString` with the primitives lean's handle gave, in order,
// the last kept; every other handle is the plain one below. LEAN_BREAK=load-coercions: the plain handle
const coercingHandleSource = (t, root, coerced) => {
  const prims = {}; for (const c of coerced) (prims[c.path] ??= []).push(c.returns);
  return `const prims${t.any} = ${JSON.stringify(prims)}; const calls = new Map${t.map}(); const nth = (p${t.any}) => { const n = (calls.get(p) ?? 0) + 1; calls.set(p, n); return n; }; `
    + `const prim = (p${t.any}) => () => { const l = prims[p]; return l.length > 1 ? l.shift() : l[0]; }; `
    + `const handle = (p${t.any} = ${JSON.stringify(root)})${t.any} => { const kids = new Map${t.map}(); return new Proxy(function () {}, { get: (_t, k) => (Object.hasOwn(prims, p) && (k === Symbol.toPrimitive || k === 'valueOf' || k === 'toString') ? prim(p) : ${protocolReads(t, 'p')}k === 'then' || k === '__esModule' || k === 'asymmetricMatch' || typeof k === 'symbol' ? undefined : kids.has(k) ? kids.get(k) : kids.set(k, handle(p + '.' + String(k))).get(k)), apply: (_t, _s, args${t.args}) => (${decoratorCall()} ? undefined : handle(p + '()#' + nth(p))), construct: () => handle('new ' + p + '#' + nth(p)) }); };`;
};
// (m-hard-ask, design/handle-protocols.md) lean's handle answers the language's own protocol reads (fake.mjs: a callable
// handle's Symbol.toPrimitive gives a primitive, its Symbol.iterator a finite list), so the written handle answers them too:
// a coercion gives a primitive (a string hint: a string of its own per handle, so two computed keys stay two; else 0) and an
// iteration ends at once. Where the written handle answered neither, the runner's load threw where lean's had gone on
// ("Cannot convert object to primitive value", "x is not iterable") and the test ran no case. Every other symbol and the
// runners' own protocol reads (`then`, `__esModule`, `asymmetricMatch`) still find nothing. LEAN_BREAK=handle-protocols:
// neither is answered, as before
// (m-hard-ask, design/decorator-call-shape.md) a call the written stand-in answers with nothing is a decorator's own call:
// a decorated member's target (a class's prototype, whose own constructor's prototype it is, or the class itself) with the
// member's key and, at most, a property descriptor or undefined (TypeScript's __decorate). A tagged template (an array of
// strings and a value) and a factory handed an options object and a string are calls, answered by a handle as lean's
// handle answers them. LEAN_BREAK=decorator-call-shape: any object followed by a string or a symbol, as before
// (m-hard-ask, design/decorator-call-shape.md) a static member's decorator target is the class: a function whose own source
// is a class, or whose own prototype's constructor is itself (a class a compiler lowered). Any other function first (lean's
// handle above all: a callable Proxy whose `prototype` is another handle) is a call's argument, as in
// `Timed(Container.get(Logger), 'Slow database query')`, and the call answers a handle. LEAN_BREAK=decorator-class-target:
// any function, as 8447ec8909 had it
const classTarget = () => (broken('decorator-class-target') ? "typeof args[0] === 'function'" : "(typeof args[0] === 'function' && (/^class[\\s{]/.test(Function.prototype.toString.call(args[0])) || (Object.prototype.hasOwnProperty.call(args[0], 'prototype') && !!args[0].prototype && args[0].prototype.constructor === args[0])))");
const memberDecoratorCall = () => (broken('decorator-call-shape')
  ? "(args[0] && typeof args[0] === 'object' && ['string', 'symbol'].includes(typeof args[1]))"
  : `((${classTarget()} || (!!args[0] && typeof args[0] === 'object' && Object.prototype.hasOwnProperty.call(args[0], 'constructor') && typeof args[0].constructor === 'function' && args[0].constructor.prototype === args[0])) && ['string', 'symbol'].includes(typeof args[1]) && args.length <= 3 && (args[2] === undefined || (!!args[2] && typeof args[2] === 'object' && ['value', 'get', 'set', 'writable', 'enumerable', 'configurable'].some((d) => d in args[2]))))`);
// (lane m-merge-lean, design/decorator-receiver.md) a class decorator is called by the decorate helper as a plain function: no
// receiver (TypeScript's __decorate, the bundlers' and Babel's helpers, Reflect.decorate all call `d(target, ...)`). A call
// the program makes on a member of the stand-in (`Container.get(Service)`, `z.string().regex(re, 'msg')`) has the stand-in
// as its receiver, and answers a handle, as lean's own world answers every call there (fake.mjs: a call handed a real
// function at load still answers a callable fake; lean's loader keeps the decorated class itself). Before, a member call
// whose one argument was a class answered undefined, and the runner's load threw on the next read ("Cannot read
// properties of undefined (reading 'endpoints')"). LEAN_BREAK=decorator-receiver: any receiver, as before
const decoratorCall = () => (broken('decorator-receiver')
  ? `((typeof args[0] === 'function' && /^class[\\s{]/.test(Function.prototype.toString.call(args[0]))) || ${memberDecoratorCall()})`
  : `(((_s === undefined || _s === null || _s === globalThis) && typeof args[0] === 'function' && /^class[\\s{]/.test(Function.prototype.toString.call(args[0]))) || ${memberDecoratorCall()})`);
const protocolReads = (t, id) => (broken('handle-protocols') ? '' : `k === Symbol.toPrimitive ? ((hint${t.any}) => (hint === 'string' ? 'lean-handle:' + ${id} : 0)) : k === Symbol.iterator ? function* () {} : `);
const handleSource = (t) => (broken('handle-protocols')
  ? `const handle = ()${t.any} => { const kids = new Map${t.map}(); return new Proxy(function () {}, { get: (_t, k) => (k === 'then' || k === '__esModule' || k === 'asymmetricMatch' || typeof k === 'symbol' ? undefined : kids.has(k) ? kids.get(k) : kids.set(k, handle()).get(k)), apply: (_t, _s, args${t.args}) => (${decoratorCall()} ? undefined : handle()), construct: () => handle() }); };`
  : `const handle = ()${t.any} => { const id = (${t.any ? '(handle as any)' : 'handle'}.made = (${t.any ? '(handle as any)' : 'handle'}.made || 0) + 1); const kids = new Map${t.map}(); return new Proxy(function () {}, { get: (_t, k) => (${protocolReads(t, 'id')}k === 'then' || k === '__esModule' || k === 'asymmetricMatch' || typeof k === 'symbol' ? undefined : kids.has(k) ? kids.get(k) : kids.set(k, handle()).get(k)), apply: (_t, _s, args${t.args}) => (${decoratorCall()} ? undefined : handle()), construct: () => handle() }); };`);
// ----- (lane hs-newunit-world, design/hs-newunit-world.md) what the unit's load held of the world, stated by its test -----
// A package the side's install lacks: a bare specifier (not builtin, not a subpath import, not a URL) that a manifest on the way up declares, whose package no
// `node_modules` holds on the way from the importing file to the root, the walk the runner's resolver makes. lean's loader
// linked it as a handle; the runner fails the import ("Cannot find package"), so every test of the unit mocks it, a case
// calling it or not. A side with no install on the way up (lean's checkout read bare, the runner's install elsewhere) tells
// nothing of what the runner holds: no package of it is lacking. LEAN_BREAK=hs-newunit-world-absent-packages: none is, as before
const packageOf = (spec) => { const p = spec.split('/'); return spec.startsWith('@') ? p.slice(0, 2).join('/') : p[0]; };
// (lane r3-fake-throws) a request path `module:<spec>.<member>` whose specifier is a test runner's own module (TEST_MODULES)
const runnerModulePath = (p) => { const rest = p.slice('module:'.length); for (let k = rest.length; k > 0; k = rest.lastIndexOf('.', k - 1)) { const spec = rest.slice(0, k); if ((TEST_MODULES.has(spec) || TEST_MODULES.has(packageOf(spec))) && !isBuiltin(spec) && !spec.includes(':')) return spec; } return null; }; // a builtin (node:assert, node:test) runs as itself in lean's draws: its throw is the code's
export function lacksInstall(spec, fromFile) {
  if (broken('hs-newunit-world-absent-packages') || typeof spec !== 'string' || !/^(?:@[\w.-]+\/)?[\w.-]+(?:\/.*)?$/.test(spec) || spec.startsWith('.') || isBuiltin(spec)) return false;
  const name = packageOf(spec); let installed = false;
  for (let d = path.dirname(path.resolve(fromFile)); ; d = path.dirname(d)) { const nm = path.join(d, 'node_modules'); if (fs.existsSync(path.join(nm, name))) return false; if (fs.existsSync(nm)) installed = true; if (path.dirname(d) === d) return installed; }
}
// (lane p-runner-fail, design/runner-lacks.md) a bare specifier no manifest declares that the repository's runner meets as
// a failing import all the same: no install on the way up holds it (lacksInstall), and nothing of the runner's own maps or
// mocks it: no alias of the test configuration (environment.mjs aliasTarget: a vite alias, a jest moduleNameMapper, read
// or unread), no tsconfig `paths` key (the workspace's packages among them, as loadProgramOptions adds them), no
// `__mocks__` file of that name in a folder on the way up (jest's mock of a node module), and neither the config's text
// nor a setup file's names it in quotes (a setup's mock, a plugin's option). The shape: a host's API the editor or the
// platform provides at run time (`vscode`: the manifest names it under `engines`, a types package declares it). lean's
// loader linked it as a handle; such a package is mocked as a package the install lacks is. LEAN_BREAK=runner-lacks
// (lane p-runner-fail, design/runner-lacks.md) an installed package whose own load requires a module the runner lacks: the
// runner loads an installed package through Node (outside its module mocks), so the package's `require` of a module no
// install holds fails the import of the unit (`Cannot find module 'vscode'` from vscode-languageclient's main.js) even
// when the test mocks that module. The package is then one the runner cannot load either, and is mocked as a lacking one.
// Read off the package's files: its entry as Node resolves it from the unit's file, the relative files its load requires,
// at most PACKAGE_WALK; a `require` of a bare name at the file's top level (outside every function body and every `try`
// block: a guarded or a lazy require is no load failure) that no install on the way up holds and that is no builtin.
// The name it requires, or null. LEAN_BREAK=runner-lacks-required: none, as before
const PACKAGE_WALK = 80;
// the file a CommonJS require of a package's subpath loads, read off its manifest as Node reads it (`exports` under the
// conditions node, require, default; else `main` or the subpath itself), with the paths as given: no realpath of a linked
// install, which a sandboxed process may not read beside (Node's permission model)
const fileOf = (p) => ['', '.js', '.cjs', '.json', '/index.js', '/index.cjs'].map((e) => p + e).find((x) => { try { return fs.statSync(x).isFile(); } catch { return false; } }) ?? null;
function packageEntry(dir, sub) {
  let pj; try { pj = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch { return null; }
  const pick = (t, d = 0) => (typeof t === 'string' ? t : Array.isArray(t) ? pick(t[0], d + 1) : t && typeof t === 'object' && d < 8 ? ['node', 'require', 'default'].map((k) => (Object.hasOwn(t, k) ? pick(t[k], d + 1) : null)).find(Boolean) ?? null : null);
  let target;
  if (pj.exports !== undefined) { const e = typeof pj.exports === 'string' || Array.isArray(pj.exports) || !Object.keys(pj.exports).some((k) => k.startsWith('.')) ? { '.': pj.exports } : pj.exports; target = Object.hasOwn(e, sub) ? pick(e[sub]) : null; }
  else target = sub === '.' ? (typeof pj.main === 'string' ? pj.main : 'index.js') : sub;
  return typeof target === 'string' ? fileOf(path.resolve(dir, target)) : null;
}
// (helper h28-load, design/unread-install.md) a checkout with no install on the way up (no `node_modules` folder from the
// unit's file to the root): lean reads none of what the runner's install will load. A package a manifest on the way up
// declares is then one lean's load held as a handle and can say nothing of: the runner's install loads it through Node,
// outside the test's mocks, and its load may need a module no install holds (a client package's top-level `require` of the host).
// Such a package is mocked with lean's handle, as lean's run held it, where the same file also imports a host-provided
// module (hostImport: a bare specifier no manifest on the way up declares and nothing at the checkout resolves, as
// an editor's API named only under `engines`): the sign that an installed package of that file may require the host at its load.
// Without that sign a bare checkout leaves declared packages to the runner's install, as before (lane hs-newunit-world:
// most checkouts lean reads have no install while the runner has one). LEAN_BREAK=unread-install: left to the install
export const installUp = (from) => { for (let d = path.dirname(path.resolve(from)); ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'node_modules'))) return true; if (path.dirname(d) === d) return false; } };
const hostImports = new Map();
export function hostImport(from) {
  const abs = path.resolve(from); if (hostImports.has(abs)) return hostImports.get(abs);
  let found = null, text = null; try { text = fs.readFileSync(abs, 'utf8'); } catch { text = null; }
  if (text !== null) {
    const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, true);
    for (const st of sf.statements) {
      const sp = (ts.isImportDeclaration(st) || ts.isExportDeclaration(st)) && st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier) ? st.moduleSpecifier.text : null;
      if (!sp || sp.startsWith('.') || sp.startsWith('#') || path.isAbsolute(sp) || isBuiltin(sp) || sp.startsWith('node:') || TEST_MODULES.has(sp) || TEST_MODULES.has(packageOf(sp)) || loaderModel(sp)) continue;
      if ((ts.isImportDeclaration(st) && st.importClause?.isTypeOnly) || (ts.isExportDeclaration(st) && st.isTypeOnly)) continue;
      if (!declaredUp(packageOf(sp), abs) && absentAtCheckout(sp, abs)) { found = sp; break; }
    }
  }
  hostImports.set(abs, found);
  return found;
}
export const unreadInstall = (spec, from) => !broken('unread-install') && typeof spec === 'string' && !spec.startsWith('.') && !path.isAbsolute(spec) && !isBuiltin(spec) && !spec.startsWith('node:') && !installUp(from) && declaredUp(packageOf(spec), from) && !!hostImport(from);
export function loadsLacking(spec, fromFile) {
  if (broken('runner-lacks-required') || typeof spec !== 'string' || spec.startsWith('.') || path.isAbsolute(spec) || isBuiltin(spec) || lacksInstall(spec, fromFile)) return null;
  let home = null; for (let d = path.dirname(path.resolve(fromFile)); ; d = path.dirname(d)) { if (fs.existsSync(path.join(d, 'node_modules', packageOf(spec)))) { home = d; break; } if (path.dirname(d) === d) return null; } // the folder whose node_modules holds it (a side's copy of the file may sit where Node's own walk finds no install)
  const entry = packageEntry(path.join(home, 'node_modules', packageOf(spec)), `.${spec.slice(packageOf(spec).length)}`); if (!entry) return null;
  if (!path.isAbsolute(entry) || !/[\\/]node_modules[\\/]/.test(entry)) return null;
  const seen = new Set([entry]), queue = [entry];
  while (queue.length) {
    const f = queue.shift(); if (!/\.c?js$/.test(f)) continue;
    let src; try { src = fs.readFileSync(f, 'utf8'); } catch { continue; }
    if (!src.includes('require(')) continue;
    const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    let found = null;
    const walk = (n) => {
      if (found || ts.isTryStatement(n) || (ts.isFunctionLike(n) && n !== sf)) return;
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'require' && n.arguments.length === 1 && ts.isStringLiteralLike(n.arguments[0])) {
        const r = n.arguments[0].text;
        if (r.startsWith('.')) { const to = fileOf(path.resolve(path.dirname(f), r)); if (to && !seen.has(to) && seen.size < PACKAGE_WALK) { seen.add(to); queue.push(to); } }
        else if (!isBuiltin(r) && lacksInstall(r, f)) found = r;
      }
      ts.forEachChild(n, walk);
    };
    walk(sf);
    if (found) return found;
  }
  return null;
}
const MOCK_EXTS = ['.js', '.cjs', '.mjs', '.ts', '.cts', '.mts', '.jsx', '.tsx'];
export function runnerLacks(spec, fromFile) {
  if (broken('runner-lacks') || !lacksInstall(spec, fromFile)) return false;
  const abs = path.resolve(fromFile), name = packageOf(spec);
  let reading = null; try { reading = environmentOf(abs); } catch { return false; }
  if (reading && aliasTarget(reading, spec) !== null) return false;
  const cfg = ts.findConfigFile(path.dirname(abs), ts.sys.fileExists, 'tsconfig.json');
  if (cfg) { let keys = []; try { keys = Object.keys(loadProgramOptions(abs, cfg).options.paths ?? {}); } catch { keys = []; } if (pathsKeyMatches(keys, spec)) return false; }
  for (let d = path.dirname(abs); ; d = path.dirname(d)) { if (MOCK_EXTS.some((e) => fs.existsSync(path.join(d, '__mocks__', spec + e)) || fs.existsSync(path.join(d, '__mocks__', spec, 'index' + e)))) return false; if (path.dirname(d) === d || fs.existsSync(path.join(d, '.git'))) break; }
  const quoted = new RegExp(`['"\`]${escapeRe(name)}(?:/[^'"\`]*)?['"\`]`);
  for (const f of [reading?.config, ...(reading?.setup ?? []).map((s) => s.file)].filter(Boolean)) { let t = ''; try { t = fs.readFileSync(f, 'utf8'); } catch { t = ''; } if (quoted.test(t)) return false; }
  return true;
}
// A global the load held a handle for (a name no scope declares that the runner's host sets: new-unit.mjs hostGlobal): set
// before the unit's module evaluates, to lean's handle, only where the runner holds no value of that name (a jest
// `globals` entry or a setup file's value stands). vitest: `vi.hoisted`, which vitest itself runs before the file's
// imports. jest: a statement at the file's top, and the unit required after it (jestRequire): jest's CommonJS transform
// puts every import above any statement, and a `jest.mock` factory runs first only where the transform hoists it
// (babel-jest's preset-jest does; react's own preprocessor, plugin-transform-modules-commonjs alone, does not), so
// `require` in order is the one form both keep. No other dialect is written one. LEAN_BREAK=hs-newunit-world-load-globals
export function loadPreamble(globals, dialect, importFrom, typed) {
  const names = (globals ?? []).filter((n) => typeof n === 'string' && /^[A-Za-z_$][\w$]*$/.test(n));
  if (!names.length || broken('hs-newunit-world-load-globals') || !runnerRow(dialect)?.mockApi) return [];
  const t = typed ? { any: ': any', map: '<PropertyKey, any>', args: ': any[]' } : { any: '', map: '', args: '' };
  const sets = names.map((n) => `if (!(${JSON.stringify(n)} in globalThis)) ${typed ? '(globalThis as any)' : 'globalThis'}[${JSON.stringify(n)}] = ${GLOBAL_OBJECT_NAMES.has(n) && !broken('global-object-names') ? 'globalThis' : 'handle()'};`).join(' '); // (lane q-runner, design/global-object-names.md) a browser's name of the global object is the global object, as in lean's sandbox
  return [dialect === 'jest' ? `(() => { ${handleSource(t)} ${sets} })();` : `vi.hoisted(() => { ${handleSource(t)} ${sets} });`];
}
// (lane hs-newunit-world) jest: the unit's bindings required after the lines that must run first (the load's globals set,
// the module mocks registered), in source order, as jest runs a CommonJS test file
function jestRequire(vias, importFrom) {
  const def = vias.find((v) => v.defaultExport), named = [...new Set(vias.filter((v) => !v.defaultExport).map((v) => v.binding))];
  return `const { ${[...(def ? [`default: ${def.binding}`] : []), ...named].join(', ')} } = require('${importFrom}');`;
}
export function handleStub(spec, names, called, D, typed, node = false, made = [], virtual = false, again = false, coerced = []) { // `again` (design/fresh-load-made.md): every case loads the unit afresh, so the load-made answers start again on each load (`leanLoad`); `node` (lane hs-runner-manifest): node:test's mock.module, the stub a const the test holds; `made` (lane hs-load-closers-2): the handles its members answered at load that a case restates; `virtual` (lane hs-newunit-world): a package the install lacks, which jest mocks only as a virtual module
  // the runners' own protocol reads (`then`, `__esModule`, `asymmetricMatch`) find nothing, so a handle is no promise, no
// module wrapper and no matcher to them; a decorator applied (a class handed first, or a target with a member's key: TypeScript's own helper calls it so) answers
  // nothing, so the decorated class stays the class, as lean's loader keeps it (new-unit.mjs loadCandidate __decorate)
  const t = typed ? { any: ': any', map: '<PropertyKey, any>', args: ': any[]' } : { any: '', map: '', args: '' };
  const mine = (coerced ?? []).filter((c) => c && typeof c.path === 'string' && (c.path === `module:${spec}` || c.path.startsWith(`module:${spec}.`)) && ['string', 'number', 'boolean'].includes(typeof c.returns));
  const handle = mine.length && !broken('load-coercions') ? coercingHandleSource(t, `module:${spec}`, mine) : handleSource(t); // (lane m-tail-proof, design/load-coercions.md)
  // (lane hs-load-closers-2, design/hs-load-closers-2-load-made.md) a member whose call or construction at load made a handle a
  // case restates: a mock whose every such call, in the load's order, answers a forward (callable, as lean's handle is) to the
  // literal the running case sets in its `leanMade` (inputsOf), then a handle of lean's kind; the case's own calls take their
  // answers once each, as any called member's
  const madeBy = new Map(); for (const x of made) { if (!madeBy.has(x.member)) madeBy.set(x.member, []); if (!madeBy.get(x.member).includes(x.path)) madeBy.get(x.member).push(x.path); }
  const forward = madeBy.size ? `const forward = (made${t.any}, key${typed ? ': string' : ''})${t.any} => new Proxy(function () {}, { get: (_t, k) => { const v = made.get(key); return v == null ? undefined : v[k]; }, has: (_t, k) => { const v = made.get(key); return v != null && k in v; }, set: (_t, k, x) => { const v = made.get(key); if (v != null) v[k] = x; return true; }, apply: (_t, s, args${t.args}) => made.get(key)?.apply(s, args) });` : '';
  const inOrder = (paths) => { const at = (p) => Number(/#(\d+)$/.exec(p)?.[1] ?? 0); const n = Math.max(0, ...paths.map(at)); return Array.from({ length: n }, (_, i) => paths.find((p) => at(p) === i + 1) ?? null); }; // the k-th call at load answers handle #k
  // (design/fresh-load-made.md) where each case loads the unit afresh (testText `fresh`), every load makes its handles again in
  // the load's order: the mock's `leanLoad`, called before each import, starts the order again, forgets the literals an earlier
  // case set and gives the mock its answer again (an afterEach's resetAllMocks takes it away in vitest 2 and gives it back in
  // vitest 3 and later). Without it the first load takes every key and a later case's restated handle is never the one its
  // load made (`expected spy to have been called 1 time(s) (calls [])`). LEAN_BREAK=fresh-load-made: one order for the file
  const madeMock = (x) => (again && !node ? `(() => { const made = new Map${t.map}(), at${typed ? ': (string | null)[]' : ''} = ${JSON.stringify(inOrder(madeBy.get(x)))}, keys = [...at]; const answer = function () { const key = keys.shift(); return key == null ? handle() : forward(made, key); }; const f = ${D}.fn(answer); return Object.assign(f, { leanMade: made, leanLoad: () => { keys.splice(0, keys.length, ...at); made.clear(); f.mockImplementation(answer); } }); })()` : `(() => { const made = new Map${t.map}(), keys${typed ? ': (string | null)[]' : ''} = ${JSON.stringify(inOrder(madeBy.get(x)))}; return Object.assign(${node ? 'mock.fn' : `${D}.fn`}(function () { const key = keys.shift(); return key == null ? handle() : forward(made, key); }), { leanMade: made }); })()`);
  // (design/load-coerced-names.md) a member of the package whose value the load coerced (`mine`: lean recorded the path and
  // the primitive) was read at the load by some module of the graph, the unit's own importers or not: the stand-in
  // states its first name, so a loader that asks the mock for its exports finds it (the proxy answers an unstated name
  // only to a reader of the proxy itself). LEAN_BREAK=load-coerced-names: the bound and called names alone, as before
  const coercedNames = broken('load-coerced-names') ? [] : mine.map((c) => c.path.slice(`module:${spec}.`.length).split(/[.(\[#]/)[0]);
  const members = [...new Set([...names, ...called, ...madeBy.keys(), ...coercedNames])].filter((x) => x !== '' && x !== 'default' && ident(x)).sort();
  // (lane hs-builtin-class, design/hs-builtin-class.md) a name of a builtin lean linked as Node's own (fakes/pure.mjs ownMember)
  // that no case calls is the module's own value in the stub too, as it was in lean's run: the original's (vitest's factory
  // starts from it), jest's requireActual, node:test's getBuiltinModule. LEAN_BREAK=hs-builtin-class: lean's handle, as before
  const own = (x) => !called.has(x) && !madeBy.has(x) && ownMember(spec, x);
  const actual = (x) => (mockRow(D)?.actualModule ? `${mockRow(D).actualModule(JSON.stringify(spec))}.${x}` : `(process.getBuiltinModule?.(${JSON.stringify(spec)}) ?? h).${x}`);
  const fromOriginal = !node && D !== 'jest' && !broken('hs-proposed-runs'); // vitest's factory lays lean's names over the original (overOriginal)
  const fnText = node ? runnersWith('builtinMock')[0][1].mockFn : `${D}.fn()`; const nested = nestedMembers(called, fnText, (x) => `h.${x}`, typed); // (lane m-reach) the runner's mock function // (lane hs-newunit-world3) a called member below an export
  const m = `{ ${[...new Set([...members, ...nested.keys()])].sort().filter((x) => nested.has(x) || !(own(x) && fromOriginal)).map((x) => `${x}: ${nested.has(x) ? nested.get(x) : madeBy.has(x) ? madeMock(x) : called.has(x) ? fnText : own(x) ? actual(x) : `h.${x}`}`).join(', ')} }`.replace('{  }', '{}');
  // (lane hs-http-server) the default a unit imports (`import http from 'node:http'`, then `http.createServer(...)`) is the
  // module itself, as an interop default is (fakes/index.mjs memberOf): a member a case calls is the same mock through it,
  // every other name the handle's. LEAN_BREAK=hs-http-server: the handle alone, so a call through the default met no mock
  // (lane hs-newunit-world2, design/hs-newunit-world2.md) a module lean linked as Node's own member by member: a pure member no
  // case calls, read through the default (`net.isIP`), is Node's own there too, as in lean's run (pure.mjs linkPure namespace).
  // LEAN_BREAK=hs-newunit-world2-default: the handle's, as before
  const pures = ownNames(spec).filter((x) => !called.has(x) && !madeBy.has(x));
  // The original is read where the runner gives it: vitest's factory's `real`, jest's requireActual, node:test's
  // getBuiltinModule; lean's runner model links the same members as Node's own through the mock's default (new-unit.mjs link)
  const viaDefault = (other, actual) => (pures.length ? `(${JSON.stringify(pures)}.includes(k${typed ? ' as string' : ''}) ? (${actual}${typed ? ' as any' : ''})[k] : ${other})` : other);
  const dfltOf = (actual) => (broken('hs-http-server') ? 'h' : `new Proxy(h, { get: (t${t.any}, k) => (typeof k === 'string' && Object.hasOwn(m, k) ? (${typed ? 'm as any' : 'm'})[k] : ${viaDefault('Reflect.get(t, k)', actual)}) })`);
  const dflt = dfltOf(runnersWith('actualModule')[0][1].actualModule(JSON.stringify(spec)));
  // (lane hs-runner-manifest) node:test defines a CommonJS module's named exports (a builtin's) onto its default, which must then
  // be an object: the default is an object whose members are the mocks, every other name the handle's
  if (node) return `const ${aliasOf(spec)}${t.any} = (() => { ${handle}${forward ? ` ${forward}` : ''} const h = handle(); const m = ${m}; return { ...m, default: new Proxy({}, { get: (_t, k) => (typeof k === 'string' && Object.hasOwn(m, k) ? (${typed ? 'm as any' : 'm'})[k] : ${viaDefault('(h as any)[k]', `process.getBuiltinModule(${JSON.stringify(spec)})`)}) }) }; })();\n${nodeModule(spec)}`.replace('(h as any)', typed ? '(h as any)' : 'h');
  // (lane q-runner, design/lacking-every-name.md) jest's virtual module (a module the runner cannot resolve, or one lean held
  // as a handle, design/held-undeclared.md) answers every name as lean's handle does, as vitest's form does: a module deeper in
  // the load binds names the unit's file never named (`ReactNativeViewConfigRegistry`), which lean's handle answered.
  // LEAN_BREAK=lacking-every-name: the names lean listed alone, as before
  // (m-hard-ask, design/handle-protocols.md) jest's CommonJS interop (babel's interopRequireDefault, TypeScript's
  // __importDefault and __importStar) reads a module's `default` only when the module says `__esModule`; without it, it
  // wraps the whole stand-in as the default, so the unit's `import X from 'pkg'` binds the module object, not lean's default
  // handle (\`new X()\`: "X.default is not a constructor"), where lean's loader bound the default handle. The factory's module says it.
  // LEAN_BREAK=handle-protocols: no mark, as before
  const esMark = broken('handle-protocols') ? '' : ', __esModule: true';
  if (mockRow(D)?.virtualMocks && virtual && !broken('lacking-every-name')) return `${D}.mock(${JSON.stringify(spec)}, () => { ${handle}${forward ? ` ${forward}` : ''} const h = handle(); const m = ${m}; return new Proxy({ ...m, default: ${dflt}${esMark} }, { has: (t, k) => typeof k === 'string' || k in t, get: (t${t.any}, k) => (k in t ? t[k] : typeof k === 'string' && k !== '__esModule' ? ${typed ? '(h as any)' : 'h'}[k] : undefined) }); }, { virtual: true });`;
  if (D === 'jest' || broken('hs-proposed-runs')) return `${D}.mock(${JSON.stringify(spec)}, () => { ${handle}${forward ? ` ${forward}` : ''} const h = handle(); const m = ${m}; return { ...m, default: ${dflt}${mockRow(D)?.interop ? esMark : ''} }; }${virtual && D === 'jest' ? ', { virtual: true }' : ''});`;
  // (lane hs-proposed-runs) every other name of the package is the original's, and lean's handle where the original holds none
  // (the package not installed, not built): `in` answers every name, as vitest's own check of a mock's names reads it
  const rest = `new Proxy({ ...real, ...m, default: ${dfltOf('real')} }, { has: (t, k) => typeof k === 'string' || k in t, get: (t${t.any}, k) => (k in t ? t[k] : typeof k === 'string' ? ${typed ? '(h as any)' : 'h'}[k] : undefined) })`;
  return overOriginal(spec, typed, `${handle}${forward ? ` ${forward}` : ''} const h = handle(); const m = ${m};`, rest);
}
// (lane hs-proposed-runs, design/hs-proposed-runs.md) a module mock replaces the package for every module of the run's graph,
// not for the unit's file alone: a package of the unit's file that lean's tree lacks (a workspace package lean faked, built
// and linked where the repository's runner runs) imports names of the mocked package no file of lean's graph binds, and
// vitest refuses each one (`No "X" export is defined on the "<spec>" mock`), so the unit's import fails before any case and
// the runner runs none. The factory starts from the original (`vi.importActual` of the specifier, a promise vitest awaits;
// none when it does not load, as in lean's own world) and lays lean's names over it: the unit's file reads lean's stubs, every
// other module the original's names. vitest alone: jest's mock is no refusing proxy (a name it lacks reads undefined) and
// no jest run of a mocked package was measured, so jest's factory stays lean's names. LEAN_BREAK=hs-proposed-runs: the
// names lean saw alone, as before
function overOriginal(spec, typed, body, ret) {
  const s = JSON.stringify(spec);
  return `vi.mock(${s}, () => { ${body} return vi.importActual(${s}).catch(() => ({})).then((real${typed ? ': any' : ''}) => (${ret})); });`;
}
// ----- (lane hs-runner-manifest, design/hs-runner-manifest.md) node:test's module mocks, the dialect of a run whose flags hold
// --experimental-test-module-mocks (moduleMocks): a package's stub is a const of mock functions (`mock.fn()`) the test registers
// with `mock.module(spec, { namedExports, defaultExport })` before it imports the unit (`await import`, after the mocks); a
// mock's answers are set in call order (`inTurn`: mockImplementationOnce at each next call's index, node:test's own default
// index being the current count, which a second answer set before any call would overwrite), its calls read through
// `.mock.callCount()` and `.mock.calls[k].arguments`, and reset after each case; a fake clock is `mock.timers` on Date
const nodeModule = (spec) => `mock.module(${JSON.stringify(spec)}, { namedExports: ${aliasOf(spec)}, defaultExport: ${aliasOf(spec)}.default });`;
const inTurnOf = (typed) => `const inTurn = (f${typed ? ': any' : ''}, ...impls${typed ? ': any[]' : ''}) => { const n = f.mock.callCount(); impls.forEach((impl, k) => f.mock.mockImplementationOnce(impl, n + k)); };`;
// a static import line of the test as the dynamic import that runs after the module mocks (`import { a as b } from 'x';`)
const dynamicImport = (line) => { const m = /^import (?:([A-Za-z_$][\w$]*)(?:, )?)?(?:\{ ([^}]*) \})? from ('[^']*'|"[^"]*");$/.exec(line); if (!m) throw new Error(`no dynamic form of ${line}`); const parts = [...(m[1] ? [`default: ${m[1]}`] : []), ...(m[2] ? m[2].split(',').map((x) => x.trim()).filter(Boolean).map((x) => x.replace(/^([\w$]+) as ([\w$]+)$/, '$1: $2')) : [])]; return `const { ${parts.join(', ')} } = await import(${m[3]});`; };
// the import of a module binding a bound handle names, from the test's folder: the specifier the unit's file imports that
// module under (an alias stays an alias), else the path from the test's folder; null for the unit's own module (imported
// beside the unit). `at`: the folder the specifier is read from
function bindingSpec(candidate, file, at, options, whole = false) { // `whole` (m-reach, node-import-form): a TypeScript module by its whole file name
  if (path.resolve(file) === path.resolve(candidate)) return null;
  const rel = (abs) => { let r = path.relative(at, abs).split(path.sep).join('/'); if (!r.startsWith('.')) r = `./${r}`; return /\.[cm]?js$/.test(abs) || whole ? r : r.replace(/\.[cm]?[jt]sx?$/, '').replace(/\/index$/, ''); };
  let sf; try { sf = ts.createSourceFile(candidate, fs.readFileSync(candidate, 'utf8'), ts.ScriptTarget.Latest, true); } catch { sf = null; }
  for (const st of sf?.statements ?? []) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue;
    const spec = st.moduleSpecifier.text;
    let found = null; try { found = ts.resolveModuleName(spec, candidate, options ?? {}, ts.sys).resolvedModule?.resolvedFileName ?? null; } catch { found = null; }
    if (!found && spec.startsWith('.')) { const x = path.resolve(path.dirname(candidate), spec); if ([x, `${x}.ts`, `${x}.tsx`, `${x}.js`, `${x}.mjs`].includes(path.resolve(file))) found = file; }
    if (found && path.resolve(found) === path.resolve(file)) return spec.startsWith('.') ? rel(path.resolve(file)) : spec;
  }
  return rel(path.resolve(file));
}

// a value an answer hands back, as source: an error with its own fields, a fetch response as the platform builds it
const ERRORS = new Set(['Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'EvalError', 'URIError']);
function answerSource(v) {
  if (v && typeof v === 'object' && Object.hasOwn(v, '$response')) { const r = v.$response; return `new Response(${toSource(r.body ?? null)}, { status: ${r.status}, statusText: ${JSON.stringify(r.statusText ?? '')}, headers: ${toSource(Object.fromEntries(r.headers ?? []))} })`; }
  if (v && typeof v === 'object' && Object.hasOwn(v, '$error')) {
    const cls = ERRORS.has(v.$error) ? v.$error : 'Error', made = `new ${cls}(${stringSource(String(v.message ?? ''))})`;
    const fields = { ...(v.$fields ?? {}), ...(cls !== v.$error && v.$error ? { name: v.$error } : {}) };
    return Object.keys(fields).length ? `Object.assign(${made}, ${toSource(fields)})` : made;
  }
  return toSource(v);
}
// the answer as a mock's next result (the runners' mock API) or as a thunk (a stub written by hand)
// (lane hs-newcode-callbacks) an answer whose call ran the functions it was handed (ranByStub): the stub runs them first
const onceOf = (shown, a = null, typed = false) => (a && ranByStub(a) && a.ran.length ? `.mockImplementationOnce(${ranOnce(a, thunkOf(shown), inputName, typed)})` : namesLiteral(a) ? `.mockImplementationOnce(${thunkOf(shown)})` : Object.hasOwn(shown, 'returns') ? `.mockReturnValueOnce(${answerSource(shown.returns)})` : Object.hasOwn(shown, 'throws') ? `.mockImplementationOnce(() => { throw ${answerSource(shown.throws)}; })` : Object.hasOwn(shown, 'resolves') ? `.mockResolvedValueOnce(${answerSource(shown.resolves)})` : `.mockRejectedValueOnce(${answerSource(shown.rejects)})`);
// (lane hs-http-server) an answer restated as a literal the case holds already (worldOf `lazy`) is read when the mock is
// called, never when the literal is built: a response's `setHeader` answers the response, whose own literal holds that mock
// (lane hs-package-class) a construction's answer: a constructible implementation (a function, never an arrow) that returns it
const ctorOnce = (shown, a, typed) => (!(ranByStub(a) && a.ran.length) && !namesLiteral(a) && Object.hasOwn(shown, 'returns') ? `.mockImplementationOnce(function () { return ${answerSource(shown.returns)}; })` : `.mockImplementationOnce(function (...args${typed ? ': any[]' : ''}) { return (${ranThunk(shown, a, typed)})(...args); })`);
const onceFor = (a, typed) => (ctorOf(a) ? ctorOnce(a.shown, a, typed) : onceOf(a.shown, a, typed));
const ctorThunk = (a, typed) => (ctorOf(a) ? `function (...args${typed ? ': any[]' : ''}) { return (${ranThunk(a.shown, a, typed)})(...args); }` : ranThunk(a.shown, a, typed)); // node:test's inTurn
const namesLiteral = (a) => !!a?.lazy && !broken('hs-http-server');
const ranThunk = (shown, a, typed) => (a && ranByStub(a) && a.ran.length ? ranOnce(a, thunkOf(shown), inputName, typed) : thunkOf(shown));
const thunkOf = (shown) => (Object.hasOwn(shown, 'returns') ? `() => ${answerSource(shown.returns)}` : Object.hasOwn(shown, 'throws') ? `() => { throw ${answerSource(shown.throws)}; }` : Object.hasOwn(shown, 'resolves') ? `() => Promise.resolve(${answerSource(shown.resolves)})` : `() => Promise.reject(${answerSource(shown.rejects)})`);
const aliasOf = (spec) => `stub_${spec.replace(/[^\w$]+/g, '_')}`;
// (the lead, design/held-refs.md) `module:<specifier>.<member>...` of a package the test's load stubs, as the test reads
// it: the stub's name and the members (boundOf names the outcome's module handles the same way)
export function stubMemberExpr(p, loads, dialect) {
  if (!loads || typeof p !== 'string' || !p.startsWith('module:')) return null;
  const spec = [...loads].filter((x) => p.startsWith(`module:${x}.`)).sort((a, b) => b.length - a.length)[0];
  if (!spec) return null;
  const rest = p.slice(`module:${spec}`.length);
  if (!/^(?:\.[A-Za-z_$][\w$]*)+$/.test(rest)) return null;
  const segs = rest.split('.').filter(Boolean); if (segs[0] === 'default') segs.shift();
  if (!segs.length) return null;
  const viaDefault = runnerRow(dialect)?.interop === true && !broken('handle-protocols') && !broken('default-member-expr');
  return { spec, expr: `${aliasOf(spec)}${viaDefault ? '.default' : ''}.${segs.join('.')}` };
}
const keyOf = (a) => (a.kind === 'output' ? `output ${a.member}` : a.kind === 'module' ? `module ${a.spec} ${a.member}` : a.kind === 'global' ? `global ${a.name}` : a.kind === 'member' ? `member ${a.global} ${a.member} ${a.op}` : a.kind === 'method' ? `method ${a.name}` : a.kind);

// (design/stated-collections.md) the input literals in an order where each one another literal holds by name (`$input`
// in an answer of its reads printed as a value: a receiver's Set that holds an argument, `new Set([input_arg0])`) is declared first; the
// order is otherwise the one given (an inner handle first). A cycle keeps the given order (no `const` literal states it;
// the case's re-observation drops it). LEAN_BREAK=stated-collections: the given order, as before
function heldFirst(roots, names) {
  if (broken('stated-collections')) return roots;
  const byName = new Map([...names].map(([r, n]) => [n, r])), at = new Map(roots.map((x) => [x[0], x]));
  const held = (v, out, d = 0) => { if (!v || typeof v !== 'object' || d > 12) return out; if (typeof v.$input === 'string' && byName.has(v.$input)) out.add(byName.get(v.$input)); for (const x of Object.values(v)) held(x, out, d + 1); return out; };
  const out = [], done = new Set(), open = new Set();
  const visit = (x) => {
    if (done.has(x[0]) || open.has(x[0])) return; open.add(x[0]);
    for (const r of held(x[1].filter((a) => a.op === 'get' || !namesLiteral(a)).map((a) => a.shown), new Set())) if (r !== x[0] && at.has(r)) visit(at.get(r)); // a call's answer that names a literal is a thunk (onceOf): no order
    open.delete(x[0]); done.add(x[0]); out.push(x);
  };
  roots.forEach(visit);
  return out;
}
// (lane w9al) a case's input handles as object literals built from lean's answers: a member read is its value, a member
// called a mock with its answers in call order (a recorder by hand in node:test and mocha), a member read through is a
// nested object; the argument is passed by its name (`$input`) and its called members are asserted like every stub
function inputsOf(c, D, before, targets, out, typed = false) {
  const roots = new Map();
  for (const a of c.worldAnswers ?? []) if (a.kind === 'input') { if (!roots.has(a.root)) roots.set(a.root, []); roots.get(a.root).push(a); }
  const handles = c.handles ?? inputHandles(c.args, new Set((c.callbacks ?? []).map((x) => x.path))) ?? []; // (lane w9bj) with the receiver's
  for (const h of [...handles, ...(c.made ?? []), ...driveArgHandles(c.drives)]) if (!roots.has(h)) roots.set(h, []); // (lane w9cs3) a handle the world answered, restated as an input's is; (lane hs-drive-args) a drive's argument, read or not
  const names = new Map([...roots.keys()].map((r) => [r, inputName(r)]));
  for (const p of broken('held-spies') ? [] : c.heldSpies ?? []) { if (!D && broken('held-spies-recorder')) throw new Error(`${p}: a spy an answer holds is written with the runner's mocks`);
    if (!D) { const n = inputName(p); before.push(`const ${n}Calls${typed ? ': unknown[][]' : ''} = [];`, `const ${n}Answers${typed ? ': (() => any)[]' : ''} = [];`, `const ${n} = (...args${typed ? ': unknown[]' : ''})${typed ? ': any' : ''} => { ${n}Calls.push(args); const next = ${n}Answers[${n}Calls.length - 1]; return next ? next() : undefined; };`); } // (the lead, design/held-spies.md "the recorder dialects") the recorder, its record and its answers, before every literal
    else before.push(`const ${inputName(p)} = ${D}.fn();`); } // (design/held-spies.md) declared before every literal that may hold it; its answers are set where the spies are (handedBody)
  const restated = new Map(); // (lane w9ec) a handle inside a literal (an element, a member held), by its path: the expression that reaches it
  const objects = new Map(); Object.defineProperty(c, 'restatedObjects', { value: objects, configurable: true, writable: true }); // (lane hs-coerced-handles) the handles restated as object (or list) literals: the re-draw's type guard (writeRoute redraw)
  for (const [root, as] of heldFirst([...roots].sort((x, y) => y[0].length - x[0].length), names)) { // an inner handle first: an outer one may hold it; (stated-collections) one another literal holds by name before it
    // a node: its members by name and its elements by index (`$node`), and (lane w9ec) the list's shape read (`$size`)
    const tree = { $node: {}, $path: root };
    for (const a of as) {
      if (a.self) { (tree.$self ??= []).push(a); out.stubs++; continue; } // (design/held-functions.md) the handle's own calls
      const segs = a.segs; let node = tree;
      for (const sgm of a.op === 'list' ? segs : segs.slice(0, -1)) { const next = node.$node[sgm] ??= { $node: {}, $path: pathOf(node.$path, sgm) }; if (!next.$node) throw new Error(`${a.path}: a member read both as a value and through`); node = next; }
      if (a.op === 'list') { node.$size = Math.max(node.$size ?? 0, a.size); continue; }
      if (a.op === 'coerce') { for (const sgm of broken('hs-thrown-class-nested-coerce') ? segs : segs.slice(-1)) { // (lane hs-thrown-class) the walk above holds every segment but the last: the coerced node is the last one below it (LEAN_BREAK=hs-thrown-class-nested-coerce: every segment again, the node's path doubled, as before)
        node = node.$node[sgm] ??= { $node: {}, $path: pathOf(node.$path, sgm) }; if (!node.$node) throw new Error(`${a.path}: a member read both as a value and coerced`); } (node.$coerce ??= []).push(a); out.stubs++; continue; } // (lane hs-coerced-handles)
      const last = segs.at(-1), have = node.$node[last];
      if (a.held && have?.$calls && !broken('function-members')) continue; // (design/function-members.md) the member held is the mock its calls built
      if (a.held && a.heldOf) { const b = c.bound?.get(a.heldOf); // (the lead, design/held-refs.md) a stubbed module's handle answered the member: it is the stub's own member, by its name
        if (b?.spec && b.expr && (!have || have.$ref === b.expr)) { if (!have) { node.$node[last] = { $ref: b.expr }; out.stubs++; } continue; } }
      if (a.held) { if (have && !have.$node) throw new Error(`${a.path}: a member read both as a value and as a handle`); if (!have) { node.$node[last] = { $node: {}, $path: pathOf(node.$path, last) }; out.stubs++; } continue; } // (lane w9ec) a handle held unread
      if (a.op === 'get') { if (have && !Object.hasOwn(have, '$value')) throw new Error(`${a.path}: a member read both as a value and as a handle`); if (!have) { node.$node[last] = { $value: a.shown.returns }; out.stubs++; } }
      else { if (have && !have.$calls && a.fnMember && have.$node && !Object.keys(have.$node).length && !broken('function-members')) delete node.$node[last]; // (design/function-members.md) held unread, then called: the member is the mock
        const have2 = node.$node[last]; if (have2 && !have2.$calls) throw new Error(`${a.path}: a member both read and called`); (node.$node[last] ??= { $calls: [] }).$calls.push(a); out.stubs++; }
    }
    const inner = [...names].filter(([r]) => r !== root && (r.startsWith(`${root}.`) || r.startsWith(`${root}[`)));
    for (const [r, n] of inner) { const rest = r.slice(root.length), segs = segmentsOf(rest) ?? (broken('w9eq-method-stubs') ? rest.slice(1).split('.') : null); if (!segs) continue; let node = tree; for (const sgm of segs.slice(0, -1)) { node = (node.$node[sgm] ??= { $node: {}, $path: pathOf(node.$path, sgm) }); if (!node.$node && !broken('hs-receiver-fields')) break; } if (!node.$node && !broken('hs-receiver-fields')) continue; node.$node[segs.at(-1)] = { $ref: n }; } // (lane w9eq) a handle below the root at no member's path (a map's value `<v1>`, a call's `(`) is its own literal, no member of the outer one; (lane hs-receiver-fields) one inside a member read as a value (`this.ctx.logger` in `this.ctx`'s value) is that value's, printed in it by name
    const name = names.get(root);
    const item = (k, v, expr) => {
      if (v.$ref) return v.$ref;
      if (v.$node) { for (const p of pathsOf(v.$path)) restated.set(p, expr); return print(v, expr); } // (lane w9ec) the handle at this path is this expression of the literal
      if (Object.hasOwn(v, '$value')) return answerSource(v.$value);
      if (D) { targets.push({ expr, answers: v.$calls }); return `${D}.fn()${v.$calls.map((a) => onceOf(a.shown, a, typed)).join('')}`; }
      const rec = `${expr.replace(/[^\w$]+/g, '_')}Stub`;
      before.push(`const ${rec} = { calls: [], answers: [${v.$calls.map((a) => ranThunk(a.shown, a, typed)).join(', ')}] };`);
      targets.push({ plain: rec, answers: v.$calls });
      return `(...args) => { ${rec}.calls.push(args); const next = ${rec}.answers.shift(); if (!next) throw new Error(${JSON.stringify(`${expr}: called past the answers the test holds`)}); return next(...args); }`;
    };
    const named = (entries, at, extra = []) => `{ ${[...entries.map(([k, v]) => `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${item(k, v, `${at}.${k}`)}`), ...extra].join(', ')} }`.replace('{  }', '{}');
    // (lane w9ec) a node read as a list (its shape, or an element by index) is an array of its elements, each restated by
    // its own reads (an element never read is an empty object), its members by name assigned onto the array
    const print = (node, at) => {
      const entries = Object.entries(node.$node), index = entries.filter(([k]) => /^\d+$/.test(k));
      const co = coercionsOf(node, typed);
      if (co.primitive !== undefined && !entries.length && node.$size === undefined) { objects.set(node.$path, 'primitive'); return co.primitive; } // (lane hs-coerced-handles) nothing read of it but its coercion: the primitive lean answered
      objects.set(node.$path, node.$size !== undefined || index.length ? 'list' : 'object'); // (lane hs-coerced-handles) a handle restated as an object literal, by its path (redraw's type guard)
      if (node.$size === undefined && !index.length) return named(entries, at, co.members);
      const n = Math.max(node.$size ?? 0, ...index.map(([k]) => Number(k) + 1));
      // (lane w9g7, design/w9g7-replay-and-sparse-lists.md) a list read far into its indices (`rows[1000]`; `rows[4294967296]`, an
      // index no array length holds) is a sparse literal: the elements read, assigned by index onto an array of the shape read
      // (or an empty one), never one entry per index up to the largest. Before, Array.from over n elements threw `Invalid array
      // length` past the array bound (three.js#34379: the case lost as `no source for a case`) and printed n entries below it.
      // LEAN_BREAK=w9g7-sparse-list: the dense literal, as before
      const list = n <= DENSE_LIST || broken('w9g7-sparse-list')
        ? `[${Array.from({ length: n }, (_, i) => (node.$node[i] ? item(String(i), node.$node[i], `${at}[${i}]`) : '{}')).join(', ')}]`
        : `Object.assign(${node.$size !== undefined && n <= MAX_LENGTH ? `Array(${n})` : '[]'}, { ${index.map(([k, v]) => `${JSON.stringify(k)}: ${item(k, v, `${at}[${k}]`)}`).join(', ')} })`;
      const rest = entries.filter(([k]) => !/^\d+$/.test(k));
      return rest.length || co.members.length ? `Object.assign(${list}, ${named(rest, at, co.members)})` : list;
    };
    restated.set(root, name);
    if (tree.$self) { // (design/held-functions.md) a mock answering the handle's calls in order, its members (if read) assigned onto it
      if (!D) throw new Error(`${root}: a held function is written with the runner's mocks`);
      const fn = `${D}.fn()${tree.$self.map((a) => onceOf(a.shown, a, typed)).join('')}`; targets.push({ expr: name, answers: tree.$self });
      before.push(`const ${name} = ${Object.keys(tree.$node).length ? `Object.assign(${fn}, ${print(tree, name)})` : fn};`);
    } else
    before.push(`const ${name} = ${print(tree, name)};`);
    // (lane hs-load-closers-2) a handle the load made: the object the load got (the stub's forward) answers through this literal
    const atLoad = (c.loadMade ?? []).find((m) => m.path === root);
    if (atLoad) before.push(`${typed ? `(${aliasOf(atLoad.spec)}.${atLoad.member} as any)` : `${aliasOf(atLoad.spec)}.${atLoad.member}`}.leanMade.set(${JSON.stringify(root)}, ${name});`);
  }
  if (roots.size) { c.argsShown = inputArgs(c.args, [...roots.keys()]); if (c.receiver?.args) c.receiver.argsShown = inputArgs(c.receiver.args, [...roots.keys()]); for (const r of roots.keys()) out.surfaces.add(r === 'this' ? 'receiver' : c.made?.includes(r) ? 'answered-handle' : 'input'); }
  return restated;
}
// (lane w9ec) the path of a member or an element below a handle's path, and the paths that name one element (`[i]` as the
// iterator yields it, `.i` as an index read)
const pathOf = (at, k) => (typeof k === 'number' ? `${at}[${k}]` : `${at}.${k}`);
const pathsOf = (p) => { const m = /^(.*)\[(\d+)\]$/.exec(p); return m ? [p, `${m[1]}.${m[2]}`] : [p]; };
// ----- (lane hs-coerced-handles, design/hs-coerced-handles.md) a coerced handle restates its coercion -----
// lean's handle answers a coercion (`[Symbol.toPrimitive]` for every coercion the language makes, `valueOf`/`toString`
// called by name) with a seeded primitive (fake.mjs `coerced`, the writer's record `{ op: 'coerce', via }`). A literal the
// test builds of the handle's reads alone coerces as an object does ("[object Object]", NaN), so the unit met another value
// in the test than in lean's run. A handle of which nothing else was read is that primitive (one answer, or several equal
// ones); otherwise the object of its reads holds each coercion that asked (`[Symbol.toPrimitive]`, `valueOf`, `toString`),
// answering lean's answers in call order, the last one again past them, as a called member's mock answers in order.
// LEAN_BREAK=hs-coerced-handles: no coercion is read, the literal coerces as an object, as before
const COERCE_KEYS = { toPrimitive: '[Symbol.toPrimitive]', valueOf: 'valueOf', toString: 'toString' };
function coercionsOf(node, typed) {
  const as = node.$coerce ?? [];
  if (!as.length) return { primitive: undefined, members: [] };
  const values = as.map((a) => a.shown.returns);
  const primitive = values.every((v) => JSON.stringify(v) === JSON.stringify(values[0])) ? answerSource(values[0]) : undefined;
  const vias = [...new Set(as.map((a) => a.via))];
  const members = vias.map((via) => {
    const xs = as.filter((a) => a.via === via).map((a) => answerSource(a.shown.returns));
    return `${COERCE_KEYS[via]}: ${xs.length === 1 ? `() => ${xs[0]}` : `((xs${typed ? ': any[]' : ''}) => () => (xs.length > 1 ? xs.shift() : xs[0]))([${xs.join(', ')}])`}`;
  });
  return { primitive, members };
}
// the arguments with each input handle as its stub's name (`$input`), as the call and the test print them
const inputName = (r) => `input_${r.replace(/[^\w$]+/g, '_')}`;
const swapIn = (v, restated) => (Array.isArray(v) ? v.map((x) => swapIn(x, restated)) : v && typeof v === 'object' ? (typeof v.$fake === 'string' && restated.has(v.$fake) ? { $input: restated.get(v.$fake) } : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swapIn(x, restated)]))) : v);
export function inputArgs(args, handles) {
  const names = new Set(handles);
  const swap = (v) => (Array.isArray(v) ? v.map(swap) : v && typeof v === 'object' ? (Object.hasOwn(v, '$fake') && names.has(v.$fake) ? { $input: inputName(v.$fake) } : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, swap(x)]))) : v);
  return swap(args);
}

// the stubs of the kept cases in the runner's dialect: file-level lines (imports, the hoisted module mocks, a hook that
// undoes every stub after each test) and, per case, the lines before its call and the stubs whose calls it asserts.
// The module mock holds every member the unit's file imports from the specifier and every member a case called.
// LEAN_BREAK=new-test-stubs: no stub is written, so the test asks the real world
// (lane hs-writer-timers) the runner's fake timers of the timer functions lean's clock holds, Date left to the clock surface;
// `AbortSignal.timeout` aborts on them, as lean's fake does (fakes/web/abort.mjs): the runners do not fake it themselves
const TIMER_APIS = ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate'];
const fakeTimerLines = (D, typed) => [D === 'jest' ? "jest.useFakeTimers({ doNotFake: ['Date', 'hrtime', 'nextTick', 'performance', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback'] });" : `vi.useFakeTimers({ toFake: [${TIMER_APIS.map((x) => `'${x}'`).join(', ')}] });`,
  `${D}.spyOn(AbortSignal, 'timeout').mockImplementation((ms${typed ? ': number' : ''}) => { const c = new AbortController(); setTimeout(() => c.abort(new DOMException('The operation was aborted due to timeout', 'TimeoutError')), ms); return c.signal; });`];
// Expressions that recognize the observed argument without consulting the unit.
// A named host reference is compared by identity. Record fields must be own
// data properties of the observed shape; an accessor is never evaluated.
function loadArgumentGuard(args, hosts) {
  const checks = [`args.length === ${args.length}`];
  const read = (value, steps, expr) => {
    const host = hosts.find((leaf) => JSON.stringify(leaf.steps) === JSON.stringify(steps));
    if (host) { checks.push(`${expr} === ${host.host}`); return; }
    if (value === null || typeof value !== 'object') { checks.push(`Object.is(${expr}, ${JSON.stringify(value)})`); return; }
    checks.push(`${expr} !== null`, `typeof ${expr} === 'object'`, `isRecord(${expr})`, `Reflect.ownKeys(${expr}).length === ${Object.keys(value).length}`);
    for (const [key, v] of Object.entries(value)) {
      const descriptor = `Object.getOwnPropertyDescriptor(${expr}, ${JSON.stringify(key)})`;
      checks.push(`Object.hasOwn(${descriptor} ?? {}, 'value')`);
      read(v, [...steps, key], `${descriptor}?.value`);
    }
  };
  args.forEach((v, i) => read(v, [i], `args[${i}]`));
  return checks.join(' && ');
}
export function stubsOf(kept, dialect, imported = new Map(), { typed = false, links = new Map(), mocks = false, loadWorld = null, fresh = false, envDraws = null } = {}) { // `fresh` (design/fresh-load-made.md): each case loads the unit afresh (testText); `loadWorld` (lane hs-newunit-world): the load's held globals and the packages the install lacks
  const out = { imports: [], hoisted: [], hooks: [], cases: new Map(), stubs: 0, surfaces: new Set(), typed, reloads: [] };
  if (broken('new-test-stubs')) { for (const c of kept) out.cases.set(c, { before: [], targets: [], restore: [] }); return out; }
  const D = dialect === 'jest' ? 'jest' : 'vi', plain = dialect === 'node:test' || dialect === 'mocha';
  const M = !!mocks && dialect === 'node:test', mocked = []; // (lane hs-runner-manifest) node:test's module mocks; the mock functions reset after each case
  const modules = new Map(); const used = new Set();
  // (lane hs-load-closers-2, design/hs-load-closers-2-mock-names.md) a package's module mock holds every name the run's
  // importers bind from it (`links`: the unit's file and every other module the run linked, a module the call imports
  // dynamically among them), as the unit's own imports were held: the runner links each importer against the mock, and
  // a name it lacks fails the import (`does not provide an export named …`). LEAN_BREAK=hs-load-closers-2-mock-names: the
  // unit's file's names alone, as before
  const boundBy = (spec) => (broken('hs-load-closers-2-mock-names') ? [] : [...(links.get(spec) ?? [])].filter((x) => x !== 'default' && ident(x)));
  for (const c of kept) for (const a of c.worldAnswers ?? []) { out.surfaces.add(a.kind === 'module' ? `module:${a.spec}` : a.kind === 'global' ? `global:${a.name}` : a.kind === 'member' ? `member:${a.global}.${a.member}` : a.kind === 'clock' ? 'clock' : a.kind === 'input' ? 'input' : a.kind === 'env' ? 'env' : a.kind === 'output' ? `output:console.${a.member}` : a.kind === 'method' ? `method this.${a.name}` : 'Math.random'); if (a.kind === 'module') { const m = modules.get(a.spec) ?? new Set([...(imported.get(a.spec) ?? []), ...boundBy(a.spec)]); m.add(a.member); modules.set(a.spec, m); } }
  // (lane w9cq) a package stubbed at load (loadsOf): handles of lean's kind for every name its importers bind, a mock for
  // each member a case calls; its alias is imported when a case calls a member or a bound handle is a member of it
  const loaded = new Set(kept.flatMap((c) => [...(c.loads ?? [])]));
  const lackingSet = new Set(loadWorld?.lacking ?? []); // (lane hs-newunit-world) jest mocks such a package as a virtual module
  for (const spec of [...loaded].sort()) {
    const called = new Set(kept.flatMap((c) => (c.worldAnswers ?? []).filter((a) => a.kind === 'module' && a.spec === spec).map((a) => a.member)));
    const named = new Set([...(links.get(spec) ?? []), ...(imported.get(spec) ?? [])]);
    const atLoad = kept.flatMap((c) => c.loadMade ?? []).filter((x) => x.spec === spec); // (lane hs-load-closers-2) the handles its members made at load that a case restates
    const usesAlias = modules.has(spec) || atLoad.length > 0 || kept.some((c) => [...(c.bound?.values() ?? [])].some((b) => b.spec === spec));
    if (usesAlias && !M) out.imports.push(`import * as ${aliasOf(spec)} from ${JSON.stringify(spec)};`);
    const again = fresh && !M && atLoad.length > 0 && !broken('fresh-load-made'); // (design/fresh-load-made.md)
    if (kept.some((c) => c.importCall)) {
      const call = kept[0].importCall;
      if (!call || spec !== call.spec || usesAlias || called.size || atLoad.length ||
          [...named].some((n) => n !== call.name) || kept.some((c) => JSON.stringify(c.importCall) !== JSON.stringify(call)))
        throw new Error('no common recorded load call for these cases');
      const member = `${aliasOf(spec)}[${JSON.stringify(call.name)}]`;
      const ref = typed ? `(${member} as any)` : member;
      const guard = loadArgumentGuard(call.args, call.hosts);
      out.imports.push(`import * as ${aliasOf(spec)} from ${JSON.stringify(spec)};`);
      out.hoisted.push(`${D}.mock(${JSON.stringify(spec)}, () => ({ [${JSON.stringify(call.name)}]: ${D}.fn() })${mockRow(D)?.virtualMocks && lackingSet.has(spec) ? ', { virtual: true }' : ''});`);
      const record = call.args.some((v) => v && typeof v === 'object') ? [
        `  const isRecord = (value${typed ? ': object' : ''}) => {`,
        '    const proto = Object.getPrototypeOf(value);',
        "    const ctor = proto && Object.getOwnPropertyDescriptor(proto, 'constructor')?.value;",
        "    return typeof ctor === 'function' && ctor.prototype === proto && Object.getPrototypeOf(proto) === null",
        '      && Function.prototype.toString.call(ctor) === Function.prototype.toString.call(Object);',
        '  };',
      ] : [];
      out.beforeImport = [`${ref}.mockClear();`, [
        `${ref}.mockImplementation((...args${typed ? ': any[]' : ''}) => {`,
        ...record,
        `  if (!(${guard})) throw Error('unexpected import arguments');`,
        "  const unobserved = () => { throw Error('unobserved import operation'); };",
        '  const traps = new Proxy({}, { get: (_, trap) => trap === "getPrototypeOf" ? Reflect.getPrototypeOf : unobserved });',
        '  return new Proxy(unobserved.bind(null), traps);',
        '});',
      ].join('\n')];
      out.importCount = `expect(${ref}).toHaveBeenCalledTimes(1);`;
      out.surfaces.add(`load:${spec}`); out.stubs++; modules.delete(spec);
      continue;
    }
    if (kept.some((c) => c.importValues)) {
      const reads = kept[0].importValues?.filter((v) => v.spec === spec);
      if (!reads?.length || usesAlias || atLoad.length || called.size || [...named].some((n) => !reads.some((v) => v.name === n)) ||
          kept.some((c) => JSON.stringify(c.importValues?.filter((v) => v.spec === spec)) !== JSON.stringify(reads)))
        throw new Error('no common recorded import identity for these calls');
      const ids = [...new Set(reads.map((v) => v.identity))];
      const defs = ids.map((_, i) => `const v${i} = new Proxy(unobserved.bind(null), new Proxy({}, { get: () => unobserved }));`).join(' ');
      const exports = reads.map((v) => `[${JSON.stringify(v.name)}]: v${ids.indexOf(v.identity)}`).join(', ');
      out.hoisted.push(`${D}.mock(${JSON.stringify(spec)}, () => { const unobserved = () => { throw Error('unobserved import operation'); }; ${defs} return { ${exports} }; }${mockRow(D)?.virtualMocks && lackingSet.has(spec) ? ', { virtual: true }' : ''});`);
      out.surfaces.add(`load:${spec}`); out.stubs++; modules.delete(spec);
      continue;
    }
    out.hoisted.push(handleStub(spec, named, called, D, typed, M, atLoad, lackingSet.has(spec), again, kept.find((c) => c.load?.coerced?.length)?.load.coerced ?? [])); // (lane m-tail-proof, design/load-coercions.md) the first case whose load coerced
    if (again) for (const x of [...new Set(atLoad.map((y) => y.member))].sort()) out.reloads.push(typed ? `(${aliasOf(spec)}.${x} as any)` : `${aliasOf(spec)}.${x}`); // the load-made answers started again before each case's load
    if (!M && !broken('hs-load-closers-2-load-made') && kept.some((c) => (c.load?.made ?? []).some((x) => x.spec === spec && (called.has(x.member) || atLoad.some((y) => y.member === x.member))))) out.loadCalls = true; // (lane hs-load-closers-2) a member the load called is one a case asserts: the load's calls are no request of the case
    if (M) mocked.push(...[...called].filter((x) => x !== '' && x !== 'default' && (ident(x) || pathMember(x))).sort().map((x) => `${aliasOf(spec)}.${x}`));
    out.surfaces.add(`load:${spec}`); out.stubs++;
    modules.delete(spec);
  }
  // (lane w9do, design/w9do-load-answers.md rule 2) the values the unit's load read from a behavioural model, set before the
  // test imports the unit (testText: a dynamic import in the file's first hook) and put back once it has: each environment
  // variable as lean's process answered it at load (or deleted), each host member defined to lean's value. The kept cases
  // share one load (writeNewTest keeps the cases whose loads answered alike). LEAN_BREAK=w9do-load-answers: none
  const atLoad0 = broken('w9do-load-answers') ? [] : kept.find((c) => c.loads && c.load?.answers?.length)?.load.answers ?? [];
  // (lane m-envload, design/env-draw.md) a value lean drew for a module whose load stopped without it is set before the test imports the unit, whether or not the cases' calls reached the world: the unit's module does not load in the runner without it. LEAN_BREAK=env-draw: none
  const atLoad = envDraws && !broken('env-draw') ? [...atLoad0, ...[...envDraws].filter(([name]) => !atLoad0.some((a) => a.kind === 'env' && a.name === name)).map(([name, value]) => ({ kind: 'env', name, value }))] : atLoad0;
  if (atLoad.length) {
    const set = [], undo = [], envs = atLoad.filter((a) => a.kind === 'env');
    const at = (n) => (ident(n) ? `process.env.${n}` : `process.env[${JSON.stringify(n)}]`);
    if (envs.length) {
      set.push(`const loadEnvBefore${typed ? ': [string, string | undefined][]' : ''} = [${envs.map((a) => `[${JSON.stringify(a.name)}, ${at(a.name)}]`).join(', ')}];`, ...envs.map((a) => (typeof a.value === 'string' ? `${at(a.name)} = ${JSON.stringify(a.value)};` : `delete ${at(a.name)};`)));
      undo.push('for (const [k, v] of loadEnvBefore) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }');
    }
    for (const a of atLoad.filter((x) => x.kind === 'member')) {
      const was = `load_${a.global}_${a.member}Before`, key = JSON.stringify(a.member);
      set.push(`const ${was} = Object.getOwnPropertyDescriptor(${a.global}, ${key});`, `Object.defineProperty(${a.global}, ${key}, { value: ${answerSource(a.value)}, configurable: true, writable: true, enumerable: true });`);
      undo.push(`if (${was}) Object.defineProperty(${a.global}, ${key}, ${was}); else delete ${a.global}[${key}];`);
    }
    // (lane p-load-world, design/load-clock.md) the one instant the load read of the clock: the runner's fake Date set to it
    // before the import, the real clock back once the unit has loaded. LEAN_BREAK=load-clock: never an answer (loadAsk)
    for (const a of atLoad.filter((x) => x.kind === 'clock')) { set.push(`${D}.useFakeTimers(${D === 'vi' ? "{ toFake: ['Date'] }" : ''});`, `${D}.setSystemTime(${a.value});`); undo.push(`${D}.useRealTimers();`); }
    // (m-merge-lean, design/load-builtin-answers.md) a builtin value call the load made (the counted table, exec/load-builtins.mjs):
    // the builtin's member answers the values lean's model gave at load, one a call in order, and a call past them fails
    // the test loudly; the builtin's own member is back once the unit has loaded. LEAN_BREAK=load-builtin-answers: none
    atLoad.filter((x) => x.kind === 'builtin').forEach((a, i) => {
      const own = `loadBuiltin${i}Own`, before = `loadBuiltin${i}Before`, left = `loadBuiltin${i}Answers`, key = JSON.stringify(a.member), any = typed ? ': any' : '';
      set.push(HOST_GLOBAL_SPECS.has(a.spec) ? `const ${own}${any} = globalThis[${JSON.stringify(a.spec)}];` : `const ${own}${any} = await import(${JSON.stringify(a.spec)}).then((m${any}) => m.default ?? m);`,
        `const ${before} = ${own}[${key}];`, `const ${left} = [${a.values.map(answerSource).join(', ')}];`,
        `${own}[${key}] = (...args${typed ? ': unknown[]' : ''}) => { if (!${left}.length) throw new Error(${JSON.stringify(`lean restated ${a.spec}.${a.member}() for the ${a.values.length} call(s) the unit's load made; this call is not one of them`)}); return ${left}.shift(); };`);
      if (!HOST_GLOBAL_SPECS.has(a.spec)) set.push(`(await import("node:module")).syncBuiltinESMExports();`);
      undo.push(`${own}[${key}] = ${before};`, ...(HOST_GLOBAL_SPECS.has(a.spec) ? [] : ['(await import("node:module")).syncBuiltinESMExports();']));
    });
    for (const a of atLoad) out.surfaces.add(a.kind === 'env' ? `load:env:${a.name}` : a.kind === 'clock' ? 'load:clock' : a.kind === 'builtin' ? `load:builtin:${a.spec}.${a.member}` : `load:${a.global}.${a.member}`);
    out.load = { set, undo, typed, held: [] }; out.stubs += atLoad.length;
  }
  for (const [spec, members] of modules) {
    // (lane hs-builtin-class, design/hs-builtin-class.md) a name of a builtin lean linked as Node's own (fakes/pure.mjs) that
    // no case calls is the module's own value in the mock too, as in lean's run: vitest's factory keeps the original's,
    // jest's requireActual and node:test's getBuiltinModule state it. LEAN_BREAK=hs-builtin-class: a mock, as before
    const calledHere = new Set(kept.flatMap((c) => (c.worldAnswers ?? []).filter((a) => a.kind === 'module' && a.spec === spec).map((a) => a.member)));
    const own = (x) => !calledHere.has(x) && ownMember(spec, x), keep = (x) => (mockRow(D)?.actualModule ? `${mockRow(D).actualModule(JSON.stringify(spec))}.${x}` : `(process.getBuiltinModule?.(${JSON.stringify(spec)}) ?? {}).${x}`);
    const alias = aliasOf(spec), named = [...members].filter((m) => m !== '' && m !== 'default' && !(own(m) && !M && D !== 'jest' && !broken('hs-proposed-runs'))).sort();
    if (M) {
      const nestedM = nestedMembers(members, 'mock.fn()', null, typed); // (lane hs-newunit-world3) a called member below an export
      out.hoisted.push(`const ${alias}${typed ? ': any' : ''} = { ${[...new Set([...named.filter((x) => !pathMember(x)), ...nestedM.keys()])].sort().map((x) => `${x}: ${nestedM.has(x) ? nestedM.get(x) : own(x) ? keep(x) : 'mock.fn()'}`).join(', ')} };`.replace('{  }', '{}'), `${alias}.default = ${members.has('') ? `Object.assign(mock.fn(), ${alias})` : alias};`, nodeModule(spec));
      mocked.push(...named.filter((x) => !own(x)).map((x) => `${alias}.${x}`), ...(members.has('') ? [`${alias}.default`] : []));
      continue;
    }
    out.imports.push(`import * as ${alias} from ${JSON.stringify(spec)};`);
    const nested = nestedMembers(members, `${D}.fn()`, null, typed); // (lane hs-newunit-world3) a called member below an export
    // (the lead, design/uncalled-name-handle.md) a name of the mocked package no case calls: the unit's load may call it (a
    // decorator at a class's definition, a value a module binding holds), and lean's run answered such a call with a handle (a
    // decorator applied answers nothing). A bare mock answers undefined: `decorator is not a function` at the import. Its
    // mock's implementation is lean's handle. LEAN_BREAK=uncalled-name-handle: a bare mock, as before
    const tt = typed ? { any: ': any', map: '<PropertyKey, any>', args: ': any[]' } : { any: '', map: '', args: '' };
    let loadSafe = false; const atLoadOnly = (x) => !calledHere.has(x) && !broken('uncalled-name-handle') && (loadSafe = true);
    const m = `{ ${[...new Set([...named.filter((x) => !pathMember(x)), ...nested.keys()])].sort().map((x) => `${x}: ${nested.has(x) ? nested.get(x) : own(x) ? keep(x) : atLoadOnly(x) ? (broken('handle-protocols') ? `${D}.fn(function (...a${tt.args}) { return h(...a); })` : `new Proxy(${D}.fn(function (...a${tt.args}) { return h(...a); }), { get: (t${tt.any}, k) => (k in t ? Reflect.get(t, k) : h[${JSON.stringify(x)}][k]) })`) : `${D}.fn()`}`).join(', ')} }`; // (m-hard-ask, design/handle-protocols.md) the mock of a name no case calls is lean's handle in its calls and in every read its mock holds nothing for: a member (`Schema.optional()`), the iteration (a constant list the load spreads), the coercion; LEAN_BREAK=handle-protocols: a mock function alone
    const pre = loadSafe ? `${handleSource(tt)} const h = handle(); ` : '';
    const dflt = members.has('') ? `Object.assign(${D}.fn(), m)` : 'm';
    out.hoisted.push(D === 'jest' || broken('hs-proposed-runs') ? `${D}.mock(${JSON.stringify(spec)}, () => { ${pre}const m = ${m}; return { ...m, default: ${dflt} }; }${D === 'jest' && lackingSet.has(spec) ? ', { virtual: true }' : ''});` : overOriginal(spec, typed, `${pre}const m = ${m};`, `{ ...real, ...m, default: ${dflt} }`)); // (lane hs-proposed-runs) the original's other names
  }
  // (lane hs-newunit-world, design/hs-newunit-world.md) a package the install lacks that no stub above mocks (no case calls
  // it, the load made nothing of it a case restates) is mocked all the same: lean's handle for every name its importers
  // bind, as lean's loader linked it; the runner would fail the import of the unit otherwise. The load's held globals are
  // the preamble testText writes (loadPreamble), where it knows the unit's place
  { const done = new Set([...loaded, ...modules.keys()]); for (const spec of [...lackingSet].sort()) { if (done.has(spec) || (plain && !M)) continue; out.hoisted.push(handleStub(spec, new Set([...(imported.get(spec) ?? []), ...boundBy(spec)]), new Set(), D, typed, M, [], true)); out.surfaces.add(`load:${spec}`); out.stubs++; out.lackingMocked = true; } }
  // (lane m-tail-proof, design/run-held-standins.md) every other module lean's load held where the unit's graph met it (a
  // case that asks nothing of it still loaded it as lean's handle, and its outcome came from that handle): stood in as the
  // run held it, a builtin, the runner's own modules and a loader model left the runner's. LEAN_BREAK=run-held-unit-standins
  if (!broken('run-held-unit-standins') && !(plain && !M)) {
    const done = new Set([...loaded, ...modules.keys(), ...lackingSet]), firstCoerced = kept.find((c) => c.load?.coerced?.length)?.load.coerced ?? [];
    for (const spec of [...new Set(kept.flatMap((c) => c.heldAtLoad ?? []))].sort()) {
      if (loadWorld?.from && !installHolds(spec, loadWorld.from)) continue; // a package no install holds: the lacking world's (hs-newunit-world), never this rule's
      if (done.has(spec) || typeof spec !== 'string' || spec.startsWith('.') || isBuiltin(spec) || spec.startsWith('node:') || TEST_MODULES.has(spec) || TEST_MODULES.has(packageOf(spec)) || loaderModel(spec) || kept.some((c) => ofRunner(`module:${spec}`, c.runner))) continue;
      out.hoisted.push(handleStub(spec, new Set([...(imported.get(spec) ?? []), ...boundBy(spec)]), new Set(), D, typed, M, [], lackingSet.has(spec), false, firstCoerced)); out.surfaces.add(`load:${spec}`); out.stubs++;
    }
  }
  out.preamble = [...(loadWorld?.globals ?? [])];
  for (const c of kept) {
    const before = [], targets = [], restore = [], groups = new Map(), receiver = []; // (lane w9eq) `receiver`: lines once the receiver is built
    if (out.loadCalls && !plain) before.push(`${D}.clearAllMocks();`); // (lane hs-load-closers-2, design/hs-load-closers-2-load-made.md) the records of the load's calls cleared, the answers kept
    if (out.importCount) { before.push(out.importCount); restore.push(out.importCount); }
    const restated = inputsOf(c, plain ? null : D, before, targets, out, typed);
    Object.defineProperty(c, 'restatedExprs', { value: restated, configurable: true, writable: true }); // (design/member-holds.md "A held value the test names") the handles the test restates, by path: the expression of each
    // (lane w9ec) a request handed a handle the literal holds (an element the unit passes on) is asserted with that expression
    const asked = !restated.size || broken('w9ec-list-literal') ? c.worldAnswers ?? [] : (c.worldAnswers ?? []).map((a) => (a.kind === 'input' ? a : { ...a, args: (a.args ?? []).map((x) => swapIn(x, restated)) }));
    // (lane w9bg) the environment variables the case read, each as lean's process answered it the first time, put back
    // however the case ends
    const envs = new Map(); for (const a of c.worldAnswers ?? []) if (a.kind === 'env' && !envs.has(a.name)) envs.set(a.name, a.shown.returns);
    if (envs.size) {
      const at = (n) => (ident(n) ? `process.env.${n}` : `process.env[${JSON.stringify(n)}]`);
      before.push(`const envBefore${typed ? ': [string, string | undefined][]' : ''} = [${[...envs.keys()].map((n) => `[${JSON.stringify(n)}, ${at(n)}]`).join(', ')}];`, ...[...envs].map(([n, v]) => (typeof v === 'string' ? `${at(n)} = ${JSON.stringify(v)};` : `delete ${at(n)};`)));
      restore.push('for (const [k, v] of envBefore) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }');
      out.stubs += envs.size;
    }
    for (const a of asked) { if (a.kind === 'input' || a.kind === 'env') continue; const k = keyOf(a); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(a); }
    for (const [k, as] of groups) {
      const a0 = as[0]; out.stubs += as.length;
      // (lane w9eq) a receiver's own method: spied on the receiver the case builds, each call answered as lean observed it, in
      // call order, past them an error (the spy never runs the method's world); by hand in node:test and mocha, on the
      // instance (the case's own, gone with it)
      if (a0.kind === 'page-write') {
        // Only the observed write is exposed. No ambient page or persistent
        // host store is read, even when one exists in the test runner.
        const alias = JSON.stringify(a0.alias), area = JSON.stringify(a0.area), operation = JSON.stringify(a0.member);
        before.push(`const pageBefore = Object.getOwnPropertyDescriptor(globalThis, ${alias});`,
          `const pageWrite = ${D}.fn();`,
          `Object.defineProperty(globalThis, ${alias}, { configurable: true, value: { [${area}]: { [${operation}]: pageWrite } } });`);
        restore.push(`if (pageBefore) Object.defineProperty(globalThis, ${alias}, pageBefore); else Reflect.deleteProperty(globalThis, ${alias});`);
        targets.push({expr:'pageWrite', answers:as});
        continue;
      }
      if (a0.kind === 'method') {
        const v = methodName(a0.name), key = JSON.stringify(a0.name), past = `throw new Error(${JSON.stringify(`this.${a0.name}: called past the answers the test holds`)});`;
        if (plain) { receiver.push(`const ${v} = { calls: []${typed ? ' as unknown[][]' : ''}, answers: [${as.map((a) => thunkOf(a.shown)).join(', ')}] };`, `Object.defineProperty(self, ${key}, { value: (...args${typed ? ': unknown[]' : ''}) => { ${v}.calls.push(args); const next = ${v}.answers.shift(); if (!next) ${past} return next(); }, configurable: true, writable: true });`); targets.push({ plain: v, answers: as }); continue; }
        receiver.push(`const ${v} = ${D}.spyOn(self${typed ? ' as any' : ''}, ${key}).mockImplementation(() => { ${past} })${as.map((a) => onceOf(a.shown)).join('')};`);
        targets.push({ expr: v, answers: as }); used.add('restore'); continue;
      }
      if (M && a0.kind === 'module') { const target = `${aliasOf(a0.spec)}.${a0.member === '' ? 'default' : a0.member}`; before.push(`inTurn(${target}, ${as.map((a) => ctorThunk(a, typed)).join(', ')});`); targets.push({ expr: target, answers: as, mock: true }); used.add('inTurn'); continue; }
      if (M && a0.kind === 'clock' && as.some((a) => a.read !== 'now')) { before.push(`mock.timers.enable({ apis: ['Date'], now: ${as[0].shown.returns} });`); used.add('timers'); continue; }
      if (plain) {
        const holder = a0.kind === 'random' ? 'Math' : a0.kind === 'clock' ? 'Date' : 'globalThis', member = a0.kind === 'random' ? 'random' : a0.kind === 'clock' ? 'now' : a0.name;
        const v = `${member}Stub`;
        before.push(`const ${v} = { calls: [], answers: [${as.map((a) => thunkOf(a.shown)).join(', ')}], saved: ${holder}.${member} };`, `${holder}.${member} = ${as.some(ctorOf) ? 'function ' : ''}(...args) ${as.some(ctorOf) ? '' : '=> '}{ ${v}.calls.push(args); const next = ${v}.answers.shift(); if (!next) throw new Error(${JSON.stringify(`${holder}.${member}: called past the answers the test holds`)}); return next(); };`); // (lane hs-package-class) a global constructed: a function, which `new` can call
        restore.push(`${holder}.${member} = ${v}.saved;`);
        if (a0.kind !== 'clock') targets.push({ plain: v, answers: as });
        continue;
      }
      if (a0.kind === 'module') { const target = `${aliasOf(a0.spec)}.${a0.member === '' ? 'default' : a0.member}`; before.push(`${D}.mocked(${target})${as.map((a) => onceFor(a, typed)).join('')};`); targets.push({ expr: target, answers: as }); used.add('reset'); continue; }
      if (a0.kind === 'global') {
        const v = `${a0.name}Stub`;
        if (D === 'vi') { before.push(`const ${v} = vi.fn()${as.map((a) => onceFor(a, typed)).join('')};`, `vi.stubGlobal(${JSON.stringify(a0.name)}, ${v});`); used.add('globals'); }
        else { before.push(`const ${v} = jest.spyOn(globalThis, ${JSON.stringify(a0.name)})${as.map((a) => onceFor(a, typed)).join('')};`); used.add('restore'); }
        targets.push({ expr: v, answers: as }); used.add('reset'); continue;
      }
      if (a0.kind === 'random') { before.push(`${D}.spyOn(Math, 'random')${as.map((a) => onceOf(a.shown)).join('')};`); targets.push({ expr: 'Math.random', answers: as }); used.add('restore'); continue; }
      // (lane h28-newfile) a console method the case wrote through: defined as a mock for the case (it answers nothing, as
      // lean's console does), the descriptor before it put back however the case ends, its calls asserted
      if (a0.kind === 'output') { if (plain) continue; const v = `console_${a0.member}Stub`, was = `console_${a0.member}Before`, key = JSON.stringify(a0.member); before.push(`const ${was} = Object.getOwnPropertyDescriptor(console, ${key});`, `const ${v} = ${D}.fn();`, `Object.defineProperty(console, ${key}, { value: ${v}, configurable: true, writable: true, enumerable: true });`); restore.push(`if (${was}) Object.defineProperty(console, ${key}, ${was}); else Reflect.deleteProperty(console, ${key});`); targets.push({ expr: v, answers: as }); used.add('reset'); continue; }
      // (lane h28-newfile) a held free global's member: the global is a plain stand-in object for the case (once per
      // global), put back however the case ends; the member on it a mock with lean's answers in call order
      if (a0.kind === 'member' && a0.held) {
        const G = JSON.stringify(a0.global), was = `${a0.global}_heldBefore`, holder = `${typed ? '(globalThis as any)' : 'globalThis'}[${G}]`, v = `${a0.global}_${a0.member}Stub`;
        const open = `const ${was} = Object.getOwnPropertyDescriptor(globalThis, ${G});`;
        if (!before.includes(open)) { before.push(open, `Object.defineProperty(globalThis, ${G}, { value: {}, configurable: true, writable: true, enumerable: true });`); restore.push(`if (${was}) Object.defineProperty(globalThis, ${G}, ${was}); else Reflect.deleteProperty(globalThis, ${G});`); }
        if (plain) { before.push(`const ${v} = { calls: [], answers: [${as.map((a) => thunkOf(a.shown)).join(', ')}] };`, `${holder}[${JSON.stringify(a0.member)}] = (...args${typed ? ': unknown[]' : ''}) => { ${v}.calls.push(args); const next = ${v}.answers.shift(); if (!next) throw new Error(${JSON.stringify(`${a0.global}.${a0.member}: called past the answers the test holds`)}); return next(); };`); targets.push({ plain: v, answers: as }); continue; }
        before.push(`const ${v} = ${D}.fn()${as.map((a) => onceOf(a.shown, a, typed)).join('')};`, `${holder}[${JSON.stringify(a0.member)}] = ${v};`); targets.push({ expr: v, answers: as }); used.add('reset'); continue;
      }
      // (lane w9cs) a member of a host global: a call spied with lean's answers; a value set to what lean answered the
      // first time and put back however the case ends (the member is defined on the object, so a host's own accessor
      // or non-writable field takes the value too)
      if (a0.kind === 'member') {
        const v = `${a0.global}_${a0.member}Stub`, before_ = `${a0.global}_${a0.member}Before`, define = (value) => `Object.defineProperty(${a0.global}, ${JSON.stringify(a0.member)}, { value: ${value}, configurable: true, writable: true, enumerable: true });`;
        before.push(`const ${before_} = Object.getOwnPropertyDescriptor(${a0.global}, ${JSON.stringify(a0.member)});`);
        restore.push(`if (${before_}) Object.defineProperty(${a0.global}, ${JSON.stringify(a0.member)}, ${before_}); else delete ${a0.global}[${JSON.stringify(a0.member)}];`);
        if (a0.op !== 'call') { before.push(define(answerSource(a0.shown.returns))); continue; }
        // a call: the member defined as a stub function (defined, not assigned: a host's own member may be an accessor,
        // and lean's fake stores a defined member), its answers in call order, its calls asserted
        if (plain) { before.push(`const ${v} = { calls: [], answers: [${as.map((a) => thunkOf(a.shown)).join(', ')}] };`, define(`(...args) => { ${v}.calls.push(args); const next = ${v}.answers.shift(); if (!next) throw new Error(${JSON.stringify(`${a0.global}.${a0.member}: called past the answers the test holds`)}); return next(); }`)); targets.push({ plain: v, answers: as }); continue; }
        before.push(`const ${v} = ${D}.fn()${as.map((a) => onceOf(a.shown, a, typed)).join('')};`, define(v)); targets.push({ expr: v, answers: as }); used.add('reset'); continue;
      }
      if (a0.kind === 'clock') {
        // (lane hs-writer-timers) beside the fake timers, Date.now is spied: the timers' fake clock is not lean's clock reads
        if (new Set(as.map((a) => a.shown.returns)).size === 1 && !c.timers) { before.push(`${D}.useFakeTimers(${D === 'vi' ? "{ toFake: ['Date'] }" : ''});`, `${D}.setSystemTime(${as[0].shown.returns});`); used.add('timers'); }
        else { before.push(`${D}.spyOn(Date, 'now')${as.map((a) => onceOf(a.shown)).join('')};`); used.add('restore'); }
      }
    }
    // (lane hs-writer-timers) the runner's fake timers before anything the case builds, AbortSignal.timeout on them as on lean's clock
    if (c.timers && !plain) { before.unshift(...fakeTimerLines(D, typed)); used.add('timers'); used.add('restore'); out.surfaces.add('timers'); }
    out.cases.set(c, { before, targets, restore, receiver, ...(c.timers && !plain ? { timers: c.timers } : {}) });
    Object.defineProperty(out.cases.get(c), 'case', { value: c, enumerable: false }); // (lane hs-hard-new-tests) callsOf restates the case's own handles
  }
  if (M) {
    if (used.has('inTurn')) out.hoisted.unshift(inTurnOf(typed));
    const undo = [...(mocked.length ? [`for (const f of [${mocked.join(', ')}]) f.mock.resetCalls();`] : []), ...(used.has('timers') ? ['mock.timers.reset();'] : [])];
    if (undo.length) out.hooks.push(`afterEach(() => { ${undo.join(' ')} });`);
    out.mocks = true;
  }
  if (!plain && used.size) {
    const undo = [...(used.has('reset') ? [`${D}.resetAllMocks();`] : []), ...(used.has('restore') ? [`${D}.restoreAllMocks();`] : []), ...(used.has('globals') ? ['vi.unstubAllGlobals();'] : []), ...(used.has('timers') ? [`${D}.useRealTimers();`] : [])];
    out.hooks.push(`afterEach(() => { ${undo.join(' ')} });`);
  }
  return out;
}

// the requests the case made, asserted after its outcome: how many times each stub was called and, where the arguments
// print as values, with what. LEAN_BREAK=new-test-calls: no request is asserted
// (lane hs-hard-new-tests) a value the render restates whatever its class: a primitive, a special number, the case's own handle by its name
const STATED_TAGS = ['$input', '$undefined', '$nan', '$negativeZero', '$infinity', '$bigint'];
const statedPrimitive = (x) => x === null || typeof x !== 'object' || STATED_TAGS.some((t) => Object.hasOwn(x, t));
export function callsOf(stub, dialect) {
  if (broken('new-test-calls') || !stub) return { lines: [], calls: 0 };
  const lines = []; let calls = 0;
  const c = stub.case, level = c?.callsLevel ?? 0, stating = !!c && !broken('hs-hard-new-tests-args');
  if (stating) c.callsStated = false;
  const handles = stating ? [...new Set([...(c.handles ?? inputHandles([...(c.args ?? []), ...(c.receiver?.args ?? [])], new Set((c.callbacks ?? []).map((x) => x.path))) ?? []), ...(c.made ?? [])])] : [];
  for (const t of stub.targets) {
    const args = t.answers.map((a) => (handles.length ? inputArgs(a.args, handles) : a.args));
    const printable = args.every((xs) => xs.every((x) => stubPrintable(x))) && !(stating && level > 0); // (lane hs-hard-new-tests) node:assert has no matcher: a level past 0 counts
    if (stating && printable && (t.mock || t.plain) && args.some((xs) => xs.length)) c.callsStated = true;
    if (t.mock) { // (lane hs-runner-manifest) node:test's mock function
      lines.push(`    assert.strictEqual(${t.expr}.mock.callCount(), ${args.length});`); calls++;
      if (printable) args.forEach((xs, k) => { lines.push(`    assert.deepStrictEqual(${t.expr}.mock.calls[${k}].arguments, [${xs.map((x) => toSource(x)).join(', ')}]);`); calls++; });
      continue;
    }
    if (t.plain) {
      if (printable) { lines.push(`    assert.deepStrictEqual(${t.plain}.calls, [${args.map((xs) => `[${xs.map((x) => toSource(x)).join(', ')}]`).join(', ')}]);`); calls += args.length; }
      else { lines.push(`    assert.strictEqual(${t.plain}.calls.length, ${args.length});`); calls++; }
      continue;
    }
    lines.push(`    expect(${t.expr}).toHaveBeenCalledTimes(${args.length});`); calls++;
    if (!stating) { if (printable && t.answers[0].kind !== 'random') args.forEach((xs, k) => { lines.push(`    expect(${t.expr}).toHaveBeenNthCalledWith(${k + 1}${xs.map((x) => `, ${toSource(x)}`).join('')});`); calls++; }); continue; }
    // (lane hs-hard-new-tests, design/hs-hard-new-tests.md) each call's arguments one by one, at the case's level: 0 every
    // argument a value prints (the case's handles by their names), 1 a primitive or a handle of the case (an object the
    // render may not restate, a typed array's view, as expect.anything()), 2 none (the count alone); a call none of whose
    // arguments is stated is left to the count
    const said = (x) => (level === 0 ? stubPrintable(x) : statedPrimitive(x));
    if (level < 2 && t.answers[0].kind !== 'random') args.forEach((xs, k) => { if (xs.length && !xs.some(said)) return; lines.push(`    expect(${t.expr}).toHaveBeenNthCalledWith(${k + 1}${xs.map((x) => `, ${said(x) ? toSource(x) : 'expect.anything()'}`).join('')});`); calls++; c.callsStated = true; });
  }
  return { lines, calls };
}

// ----- the text: one `it` per kept case, in the runner's dialect -----
const DIALECT = {
  vitest: { head: "import { describe, it, expect } from 'vitest';", style: 'expect' },
  jest: { head: "import { describe, it, expect } from '@jest/globals';", style: 'expect' },
  'node:test': { head: "import { describe, it } from 'node:test';\nimport assert from 'node:assert/strict';", style: 'assert' },
  mocha: { head: "import assert from 'node:assert/strict';", style: 'assert' }, // describe and it are mocha's globals
};
const SPY = { vitest: { from: '{ describe, it, expect }', to: '{ describe, it, expect, vi }' }, jest: { from: '{ describe, it, expect }', to: '{ describe, it, expect, jest }' } };
const short = (s, n = 70) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
// (lane w9do) the unit's module imported inside the file's first hook, after its load's values are set (stubsOf `load`) and
// before they are put back: each binding the cases call (and each module binding a bound handle names: `load.held`) is a
// `let` the hook assigns, typed as the module's own export where the test is TypeScript
// (lane hs-call-time-load) `reset`: the lines that empty the runner's module registry before the import (a case's own load)
function loadLines(load, vias, importFrom, hook, reset = []) {
  const def = vias.find((v) => v.defaultExport), named = [...new Set(vias.filter((v) => !v.defaultExport).map((v) => v.binding))];
  const groups = [{ spec: importFrom, names: [...(def ? [[def.binding, 'default']] : []), ...named.map((n) => [n, n])] }, ...load.held];
  const out = [];
  for (const g of groups) for (const [local, name] of g.names) out.push(`let ${local}${load.typed ? `: typeof import('${g.spec}').${name}` : ''};`);
  const assign = groups.map((g) => `({ ${g.names.map(([local, name]) => (local === name ? local : `${name}: ${local}`)).join(', ')} } = await import('${g.spec}'));`);
  out.push(`${hook}(async () => {`, ...reset.map((l) => `  ${l}`), ...load.set.map((l) => `  ${l}`), load.undo.length || !reset.length ? `  try { ${assign.join(' ')} } finally { ${load.undo.join(' ')} }` : `  ${assign.join(' ')}`, '});');
  return out;
}
// (lane w9be) the import of the bindings the cases call: the unit itself, or the exported callers a helper is tested through
// (a case's `via`), the default one by its local name
function importLine(vias, importFrom) {
  const def = vias.find((v) => v.defaultExport), named = [...new Set(vias.filter((v) => !v.defaultExport).map((v) => v.binding))];
  return `import ${[...(def ? [def.binding] : []), ...(named.length ? [`{ ${named.join(', ')} }`] : [])].join(', ')} from '${importFrom}';`;
}
// (lane w9be) the exported caller a case goes through, or null when it calls the unit itself. LEAN_BREAK=new-test-through:
// every case calls the unit by its own name (lane w9bh: the plain call and a handed case's body alike)
const viaOf = (c) => (broken('new-test-through') ? null : c.via ?? null);
// ----- (lane w9bj, design/w9bj-methods.md) a member's call shape: on the receiver the test builds (`self`), or on its class -----
// the member a case calls: the caller's it goes through, else the unit's own (`own`, new-unit.mjs memberCases `member`)
const memberOfCase = (c, own) => (c && viaOf(c) ? viaOf(c).member ?? null : own);
// the callee: a member is read on `self` (a static on the class binding), by its key when TypeScript hides it (`self["m"]`
// type-checks where `self.m` does not); a function by its binding
// LEAN_BREAK=new-test-static-and-getter: a static member is read on `self` and an accessor called, as a method is
export function calleeOf(c, binding, own) {
  const m = memberOfCase(c, own), b = (c && viaOf(c)?.binding) ?? binding;
  if (!m || m.ctor) return b; // (lane w3e) a constructor unit is called as its class: `new C(...)` (callExpr)
  return `${m.isStatic && !broken('new-test-static-and-getter') ? b : 'self'}${ident(m.name) && !m.hidden ? `.${m.name}` : `[${JSON.stringify(m.name)}]`}`;
}
// the expression of the call: a getter is read, a setter assigned (a statement: `self.x = v;`), a method called
export function callExpr(callee, m, args) {
  if (m?.ctor) return `new ${callee}(${args.join(', ')})`; // (lane w3e) the construction is the call
  if (broken('new-test-static-and-getter')) return `${callee}(${args.join(', ')})`;
  if (m?.accessor === 'get') return callee;
  if (m?.accessor === 'set') return `${callee} = ${args[0] ?? 'undefined'}`;
  return `${callee}(${args.join(', ')})`;
}
// the line that builds the receiver: the class's constructor on the drawn arguments, or an object of the class's prototype
// holding the fields the call read (its input stub, `input_this`); none for a static member or a function
export function receiverLine(c, binding, src) {
  const r = c.receiver; if (!r || r.made || (r.kind === 'static' && !broken('new-test-static-and-getter'))) return null; // (lane w3e) a constructor unit's call builds it
  if (r.kind === 'static') return `const self = new ${viaOf(c)?.binding ?? binding}();`; // LEAN_BREAK=new-test-static-and-getter: a receiver for a static too
  const cls = viaOf(c)?.binding ?? binding;
  if (r.kind === 'constructed') return `const self = new ${cls}(${(r.argsShown ?? r.args ?? []).map(src).join(', ')});`;
  // (lane r3-replay, design/recorded-replay.md) a recorded call's receiver: the construction its test made and the calls it
  // took before, in their order; with no construction recorded, an object of the prototype holding its recorded fields
  if (r.kind === 'recorded') {
    const made = r.args ? `const self = new ${cls}(${(r.argsShown ?? r.args).map(src).join(', ')});` : `const self = Object.assign(Object.create(${cls}.prototype), ${src(r.state ?? {})});`;
    return [made, ...(r.calls ?? []).map((x) => `self${/^[A-Za-z_$][\w$]*$/.test(x.member) ? `.${x.member}` : `[${JSON.stringify(x.member)}]`}(${x.args.map(src).join(', ')});`)].join(' ');
  }
  return `const self = Object.assign(Object.create(${cls}.prototype), ${inputName('this')});`;
}
// the receiver's own fields after the call (new-unit.mjs memberCases `left`), asserted after its outcome where they print
// as values; the mutant loop compares the same fields (leftShown)
// (lane w3e) the instance a constructor unit builds is its outcome: its own keys, in the order it made them, then the fields.
// The order is of the keys lean saw (`ref`, the case's own instance), among the instance's: a base class the repository's
// environment supplies (a DOM's Event) may add keys of its own that the sandbox's does not
const OWN_KEYS = ' own keys'; // no field's name the test reads (`self[k]`): the own keys are asserted through Object.keys(self)
export const leftShown = (c, ref = c) => ({ ...(c.receiver?.made && c.left ? { [OWN_KEYS]: Object.keys(c.left).filter((k) => Object.hasOwn(ref.left ?? {}, k)) } : {}), ...Object.fromEntries(Object.entries(c.left ?? {}).filter(([, v]) => stubPrintable(v))) });
export function wroteLines(c, style, src) {
  if (!c.receiver || c.receiver.kind === 'static') return [];
  if (c.receiver.made && Object.hasOwn(c.outcome ?? {}, 'threw')) return []; // (lane w3e) a constructor that threw built no instance
  const out = [];
  for (const [k, v] of Object.entries(leftShown(c))) {
    if (k === OWN_KEYS) { const keys = `Object.keys(self).filter((k) => ${src(v)}.includes(k))`; out.push(style === 'expect' ? `expect(${keys}).toEqual(${src(v)});` : `assert.deepStrictEqual(${keys}, ${src(v)});`); continue; }
    if (!stubPrintable(v)) continue;
    const at = `self[${JSON.stringify(k)}]`;
    out.push(style === 'expect' ? `expect(${at}).${holdsUndefined(v) ? 'toStrictEqual' : 'toEqual'}(${src(v)});` : `assert.deepStrictEqual(${at}, ${src(v)});`);
  }
  return out;
}
// (lane p-runner-fail, design/mocks-first.md) jest registers a `jest.mock` before the file's imports only where its transform
// hoists the call (babel-jest's preset-jest does); react's own preprocessor (plugin-transform-modules-commonjs alone) keeps
// the file's order, so an import above the mocks loads the real module first: a fork that throws at load ("This module
// must be shimmed by a specific renderer"), a stub alias that holds the real function (`jest.mocked(...).mockReturnValueOnce
// is not a function`). A jest text with a module mock whose stub aliases are all namespace imports requires them, and the
// unit, after its mocks. LEAN_BREAK=mocks-first: the imports above the mocks, as before
const ALIAS_IMPORT = /^import \* as ([A-Za-z_$][\w$]*) from ("[^"]*"|'[^']*');$/;
const aliasRequire = (line) => line.replace(ALIAS_IMPORT, 'const $1 = require($2);');
const mocksFirst = (stubs) => !broken('mocks-first') && !!stubs && !stubs.mocks && stubs.hoisted.some((l) => l.startsWith('jest.mock(')) && (stubs.imports ?? []).every((l) => ALIAS_IMPORT.test(l));
// `asserts` (lane hs-literal-redraw): each case's assertions in text order, as far as the writer knows their order: a value
// assertion by the route of the value it states (['outcome'], or ['drive', k, form, j]: handedBody), null for another (a
// throw, a part of a value that holds functions); the spies', the requests' and the receiver fields' assertions come after
// and are not listed. The k-th assertion the test's run counts (the runner model's `index`) is the k-th of the list
// (m-hard-ask, design/jest-module-kind.md) a jest test file jest runs as an ES module (environment.mjs jestModuleKind) has no
// `require`, and `jest.mock` replaces no module an ES import loads: the module mocks are `jest.unstable_mockModule`, the
// mocked modules and the unit are read by `await import()` after every mock (an import statement would load them first),
// and `jest` comes from '@jest/globals'. A text that still calls `require` after that has no ES form: null, no test (its
// reason is the caller's). A CommonJS file keeps its text. LEAN_BREAK=jest-module-kind: the text as before
const STATIC_IMPORT = /^import (?:\* as ([A-Za-z_$][\w$]*)|([A-Za-z_$][\w$]*)|\{ ([^}]*) \}|([A-Za-z_$][\w$]*), \{ ([^}]*) \}) from ("[^"]*"|'[^']*');$/;
const RUNNER_SPECS = new Set(['"@jest/globals"', "'@jest/globals'"]); const ESM_ROW = runnersWith('esmFlag')[0][1], ESM_VIRTUAL = new RegExp('^' + ESM_ROW.esmMockCall.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '.*\\{ virtual: true \\}\\);$', 'm'); // (lane m-reach) the row whose runner runs a file as an ES module under a flag; its virtual ES mock
// (lane m-hard-survivors-writer-faults, design/jest-test-form.md) a jest test file that must be CommonJS (environment.mjs
// jestTestForm `require`: nothing compiles the new syntax): each static import becomes a require of the same specifier (a
// namespace the module, a default through the module's own default where it says __esModule, names destructured), the
// runner's API first where its import stood, the other modules after the last module mock (no transform hoists a mock in
// such a file); a text that still holds an import or export statement has no CommonJS form: null, no test
export function cjsJestText(text) {
  const named = (list) => list.split(',').map((x) => x.trim()).filter(Boolean).map((x) => x.replace(/^([\w$]+) as ([\w$]+)$/, '$1: $2'));
  const out = [], late = []; let runnerAt = -1, firstAt = -1;
  for (const l of text.split('\n')) {
    const m = STATIC_IMPORT.exec(l), side = /^import ("[^"]*"|'[^']*');$/.exec(l);
    if (!m && !side) { out.push(l); continue; }
    if (firstAt < 0) firstAt = out.length;
    if (side) { late.push(`require(${side[1]});`); continue; }
    const req = `require(${m[6]})`, ls = [];
    if (m[1]) ls.push(`const ${m[1]} = ${req};`);
    if (m[2] || m[4]) ls.push(`const ${m[2] || m[4]} = ((mod) => (mod && mod.__esModule ? mod.default : mod))(${req});`);
    if (m[3] ?? m[5]) ls.push(`const { ${named(m[3] ?? m[5]).join(', ')} } = ${req};`);
    if (RUNNER_SPECS.has(m[6])) { runnerAt = out.length; out.push(...ls); } else late.push(...ls);
  }
  if (out.some((l) => /^[ \t]*(?:import[ \t]+[\w$*{'"]|export[ \t]+)/.test(l))) return null;
  let at = -1; out.forEach((l, i) => { if (l.startsWith(ESM_ROW.mockCall) || /^\(\(\) => \{ .*\}\)\(\);$/.test(l)) at = i; });
  if (at < 0) at = runnerAt >= 0 ? runnerAt + 1 : firstAt >= 0 ? firstAt : 0; else at += 1;
  out.splice(at, 0, ...late);
  return out.join('\n');
}
export function esmJestText(text, testFile) {
  if (!broken('jest-module-kind') && jestTestForm(testFile).unread) return null; // (m-hard-ask, design/command-wrappers.md) the form is not read: no test in a guessed form
  if (!broken('jest-module-kind') && jestTestForm(testFile).cjs) return cjsJestText(text); // (lane m-hard-survivors-writer-faults, design/jest-test-form.md)
  if (broken('jest-module-kind') || jestModuleKind(testFile).kind !== 'esm') return text;
  const lines = text.split('\n'), out = [], late = [];
  const named = (list) => list.split(',').map((x) => x.trim()).filter(Boolean).map((x) => x.replace(/^([\w$]+) as ([\w$]+)$/, '$1: $2'));
  for (const l of lines) {
    const m = STATIC_IMPORT.exec(l);
    if (m && !RUNNER_SPECS.has(m[6])) { late.push(m[1] ? `const ${m[1]} = await import(${m[6]});` : `const { ${[...(m[2] || m[4] ? [`default: ${m[2] || m[4]}`] : []), ...named(m[3] ?? m[5] ?? '')].join(', ')} } = await import(${m[6]});`); continue; }
    const r = /^const (.+) = require\(("[^"]*"|'[^']*')\);$/.exec(l);
    if (r) { late.push(`const ${r[1]} = await import(${r[2]});`); continue; }
    out.push(l.startsWith(ESM_ROW.mockCall) ? `${ESM_ROW.esmMockCall}${l.slice(ESM_ROW.mockCall.length)}` : l);
  }
  // the reads go after the last module mock (the mocks register first), or where the first import stood
  let at = -1; out.forEach((l, i) => { if (l.startsWith(ESM_ROW.esmMockCall) || /^\(\(\) => \{ .*\}\)\(\);$/.test(l)) at = i; });
  if (at < 0) at = out.findIndex((l) => /^import .* from ['"]@jest\/globals['"];$/.test(l));
  out.splice(at + 1, 0, ...late);
  let t = out.join('\n');
  if (/\bjest\./.test(t)) t = t.replace(/^import \{ ([^}]*) \} from (['"])@jest\/globals\2;$/m, (all, names, q) => (/\bjest\b/.test(names) ? all : `import { ${names}, jest } from ${q}@jest/globals${q};`));
  if (/(?<![\w$.])require\s*\(/.test(t) || ESM_VIRTUAL.test(t)) return null; // a virtual module: jest resolves an ES import before any mock
  return t;
}
// (m-hard-ask, design/component-render.md) the test of a component's rendering: the component imported by its source, the
// row's public render entry imported, the rendering a local of the same name (so the cases read as written), and the file
// pinned to node by its own docblock: the runner compiles the component for the server there, the form lean ran
export function renderedText(text, importFrom, entry, dialect) {
  const imp = new RegExp(`^import \\{ ${RENDERED} \\} from (['"])${importFrom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\1;$`, 'm');
  if (!imp.test(text)) return text;
  const lines = [`import { ${entry.name} as __lean_render } from ${JSON.stringify(entry.module)};`, `import __lean_component from '${importFrom}';`, `const ${RENDERED} = (props) => __lean_render(__lean_component, { props }).${entry.out};`];
  let t = text.replace(imp, lines.join('\n'));
  const pin = dialect === 'jest' ? '/** @jest-environment node */' : '/** @vitest-environment node */';
  return /@(?:vitest|jest)-environment node\b/.test(t) ? t : `${pin}\n${t}`; // the environment header may pin it already
}
export function testText({ unit, binding, publicMember = null, defaultExport, importFrom, dialect, cases, isAsync, stubs = null, script = false, title = unit, own = null, fresh = false, names = null, asserts = null }) { // `names` (lane hs-writer-route-fallback): each case's test name, in case order
  const d = DIALECT[dialect] ?? DIALECT.vitest;
  // (lane hs-newunit-world) the load's held globals set before the unit's module evaluates, first of the hoisted lines
  if (!script && stubs?.preamble?.length && !stubs.preambled) { stubs.hoisted.unshift(...loadPreamble(stubs.preamble, dialect, importFrom, !!stubs.typed)); stubs.preambled = true; }
  // jest: a test that sets the load's globals or mocks a package the install lacks requires the unit after those lines
  const required = !script && dialect === 'jest' && !stubs?.load && !fresh && !!(stubs?.preambled && !broken('hs-newunit-world-load-globals') || stubs?.lackingMocked || mocksFirst(stubs));
  // (lane p-runner-fail, design/mocks-first.md) and a jest test that mocks a module at all: its stub aliases and the unit
  // are required after the mocks (aliasRequire, jestRequire), the one order a transform that hoists `jest.mock` and one that
  // does not (react's preprocessor) both run as written
  const aliasesAfter = required && mocksFirst(stubs);
  // (lane hs-call-time-load, design/hs-call-time-load.md) `fresh`: each case loads the unit afresh, as lean drew it: the
  // registry emptied and the unit imported again before each case (vitest keeps its module mocks across the reset)
  if (fresh && !script) stubs.load ??= { set: [], undo: [], typed: !!stubs.typed, held: [] };
  // the runner's mock API joins the head: a spy of a callback (lane w9am), a stub of the world (lane w9al), the module
  // registry a script's case resets (lane w9bg)
  const world = stubs && (stubs.hoisted.length || stubs.hooks.length || [...stubs.cases.values()].some((x) => x.before.length || x.receiver?.length)); // (lane w9eq) a receiver's method spied
  const head = stubs?.mocks ? d.head.replace('{ describe, it }', `{ describe, it, mock${stubs.hooks.length ? ', afterEach' : ''} }`) /* (lane hs-runner-manifest) node:test's mock API */ : (world || script || cases.some((c) => c.handed?.spies)) && SPY[dialect] ? d.head.replace(SPY[dialect].from, `${SPY[dialect].to.slice(0, -2)}${stubs?.hooks.length ? ', afterEach' : ''} }`) : d.head;
  const vias = cases.some(viaOf) ? cases.map((c) => viaOf(c) ?? { binding, defaultExport }) : [{ binding, defaultExport }];
  const lazy = !script && stubs?.load ? stubs.load : null; // (lane w9do) the unit imported once its load's values are set
  const imports = script || lazy || required ? [] : [importLine(vias, importFrom)]; // (lane w9bg) a script is imported by each case, under its stubs
  if (located) located.classOk = imports.length > 0 && !stubs?.mocks; // (lane m-tail-proof, design/value-kind-form.md) a class is imported beside the unit only where the unit is
  if (aliasesAfter && !stubs.aliasesRequired) { stubs.hoisted.push(...stubs.imports.map(aliasRequire)); stubs.aliasesRequired = true; } // (lane p-runner-fail) mocks-first
  if (required && !stubs.requiredLine) { stubs.hoisted.push(jestRequire(vias, importFrom)); stubs.requiredLine = true; } // (lane hs-newunit-world)
  const perCase = fresh && !script; // (lane hs-call-time-load) each case its own load
  const first = lazy ? (perCase ? 'beforeEach' : dialect === 'node:test' || dialect === 'mocha' ? 'before' : 'beforeAll') : null;
  const reset = perCase ? [`${dialect === 'jest' ? 'jest' : 'vi'}.resetModules();`, ...(stubs.beforeImport ?? []), ...(stubs.reloads ?? []).map((x) => `${x}.leanLoad();`)] : []; // (design/fresh-load-made.md) each load-made mock's order started again
  const top = first && dialect !== 'mocha' ? head.replace(/ \} from '(vitest|@jest\/globals|node:test)';/, `, ${first} } from '$1';`) : head; // mocha's hooks are its globals
  // (lane hs-runner-manifest) under node:test's module mocks every import but the runner's own runs after the mocks, dynamically
  const after = stubs?.mocks ? [...(stubs?.imports ?? []), ...imports].map(dynamicImport) : [];
  const lines = stubs?.mocks ? [top, '', ...stubs.hoisted, ...after, '', `describe(${JSON.stringify(title)}, () => {`, ...(lazy ? loadLines(lazy, vias, importFrom, first, reset).map((l) => `  ${l}`) : []), ...(stubs?.hooks ?? []).map((h) => `  ${h}`)] : [top, ...(aliasesAfter ? [] : stubs?.imports ?? []), ...imports, ...(stubs?.hoisted.length ? ['', ...stubs.hoisted] : []), '', `describe(${JSON.stringify(title)}, () => {`, ...(lazy ? loadLines(lazy, vias, importFrom, first, reset).map((l) => `  ${l}`) : []), ...(stubs?.hooks ?? []).map((h) => `  ${h}`)];
  const callOf = (c) => callExpr(publicMember ? binding + '.' + publicMember : calleeOf(c, binding, own), memberOfCase(c, own), (c.argsShown ?? c.args).map((a) => toSource(a, c.shared))); // (lane w9al) an input handle by its stub's name; (lane w9bj) a member on its receiver
  const seen = new Map();
  const nameOf = (name) => { const k = (seen.get(name) ?? 0) + 1; seen.set(name, k); return k > 1 ? `${name} (${k})` : name; };
  for (const c of cases) {
    const stub = stubs?.cases.get(c) ?? null; // (lane w9al) the case's stubs before its call, its requests asserted after its outcome
    const pre = (stub?.before ?? []).map((l) => `    ${l}`), body = [], stated = []; // `stated`: the case's assertions in order (lane hs-literal-redraw)
    const awaits = c.isAsync ?? isAsync; // (lane w9be) a case through an exported caller awaits when that caller is async
    let name, async = awaits;
    if (c.script) { // (lane w9bg) the script run afresh under the case's stubs: its body's outcome is the import's
      const D = dialect === 'jest' ? 'jest' : 'vi', imp = `import('${importFrom}')`, threw = Object.hasOwn(c.outcome, 'threw');
      const err = threw ? c.outcome.threw : null, message = err && typeof err === 'object' ? String(err.message ?? '') : String(err ?? '');
      pre.unshift(`    ${D}.resetModules();`); async = true;
      name = nameOf(threw ? `the script rejects${message ? `: ${short(message, 60)}` : ''}` : 'the script completes');
      body.push(threw ? `    await expect(${imp}).rejects.toThrow(${thrownMatcher(err).expect});` : `    await ${imp};`); stated.push(null);
      // (lane h28-newfile, design/script-runtime-global.md rule 6) the body's own continuations (a `main()` the top level does not
      // await) settle before the case asserts: every stub answers at once, so a microtask drain runs them, timers faked or not.
      // LEAN_BREAK=script-body-settle: the import alone, as before
      if (!threw && !broken('script-body-settle')) body.push(`    for (let turn = 0; turn < ${SCRIPT_SETTLE_TURNS}; turn++) await Promise.resolve();`);
    } else if (c.handed) { name = nameOf(c.handed.name); async = awaits || c.handed.async; body.push(...c.handed.body.map((l) => `    ${l}`)); stated.push(...(c.handed.asserts ?? [])); } // (lane w9am) handedBody; (lane w9as) under the case's stubs
    else {
      c.shared = { defs: [], ...(c.bound?.size ? { bound: c.bound } : {}), ...(located?.classOf && located.classOk ? { classOf: (ctor) => located.classOf(c, ctor) } : {}) }; // (lane w9cq) a handle the load stubs made prints as its binding; (lane m-tail-proof) a class by its import
      const recv = receiverLine(c, binding, (a) => toSource(a, c.shared)); // (lane w9bj) the receiver the test builds
      // (design/member-holds.md) the search made the receiver's own collection hold one of the call's arguments (a change
      // `this.<field>` holds `in:[k]`, new-unit.mjs memberCall): the argument is declared once, the collection takes it after
      // the receiver is built, and the call is handed the same object. LEAN_BREAK=member-holds: as before, never stated
      const heldThis = recv && !broken('member-holds') ? (c.recipe?.changes ?? []).filter((ch) => ch.op === 'world' && ch.at?.[1] === 'this' && ch.at.length === 3 && typeof ch.at[2] === 'string' && /^[A-Za-z_$][\w$]*$/.test(ch.at[2]) && typeof ch.value === 'string' && ch.value.startsWith('\u0000holds:')).map((ch) => heldRefOf(ch.at[2], ch.value.slice('\u0000holds:'.length), (c.argsShown ?? c.args).length, c.restatedExprs ?? null)).filter(Boolean) : [];
      const argsWas = c.argsShown;
      if (heldThis.length) { const shownArgs = [...(c.argsShown ?? c.args)]; for (const k of new Set(heldThis.filter((h) => h.at).map((h) => h.at[0]))) { c.shared.defs.push(`const held_${k} = ${toSource(shownArgs[k], c.shared)};`); shownArgs[k] = { $input: `held_${k}` }; } c.argsShown = shownArgs; }
      const call = callOf(c), threw = Object.hasOwn(c.outcome, 'threw');
      if (heldThis.length) c.argsShown = argsWas;
      const err = threw ? c.outcome.threw : null;
      const setter = memberOfCase(c, own)?.accessor === 'set' && !broken('new-test-static-and-getter');
      const made = !!memberOfCase(c, own)?.ctor; // (lane w3e) a constructor unit: the instance it builds is its outcome
      name = nameOf(threw ? `${short(call, 60)} throws` : setter ? short(call, 100) : made ? `${short(call, 80)} builds its instance` : `${short(call, 60)} -> ${short(toSource(c.outcome.returned, { defs: [], bound: c.bound }), 40)}`);
      for (const def of c.shared.defs) body.push(`    ${def}`);
      if (recv) body.push(`    ${recv}`);
      { const a = stubs?.typed ? ': any' : ''; for (const h of heldThis) body.push(`    ${holdingLine(a, h.field, h.at ? `held_${h.at[0]}` : h.expr, heldValueExpr(c, h.field))}`); } // (design/member-holds.md; a held value the test names: its expression)
      // (lane hs-writer-timers) the fake clock advanced to the instant lean's clock fired its last timer. lean holds the outcome as
      // the call returned it, or as its promise settled (the value crosses the sandbox's realm then), and the receiver's fields
      // and the requests after the timers: the outcome is asserted as it comes (a promise's assertion made before the clock
      // moves, awaited after it), then the clock advanced, then the fields and the requests
      const advance = stub?.timers && stub.timers.until !== null ? `    await ${dialect === 'jest' ? 'jest' : 'vi'}.advanceTimersByTimeAsync(${stub.timers.until});` : null;
      if (advance && !(threw && !awaits)) async = true;
      const started = (asserted) => (!advance || (threw && !awaits) ? [asserted] : !awaits ? [asserted, advance] : [asserted.replace(/^(\s*)await (expect\()/, '$1const outcome = $2'), advance, '    await outcome;']);
      if (advance && (setter || made) && !threw) { body.push(made ? `    const self = ${call};` : `    ${call};`, advance); }
      else if (setter || made) { // (lane w9bj) a setter is an assignment: what it leaves on the receiver is its outcome; (lane w3e) so is a construction
        if (threw) body.push(d.style === 'expect' ? `    expect(() => { ${call}; }).toThrow(${thrownMatcher(err, c).expect});` : `    assert.throws(() => { ${call}; }, ${thrownMatcher(err, c).assert});`);
        else body.push(made ? `    const self = ${call};` : `    ${call};`);
      } else if (d.style === 'expect') {
        stated.push(threw ? null : ['outcome']);
        if (threw) body.push(...(awaits ? started(`    await expect(${call}).rejects.toThrow(${thrownMatcher(err, c).expect});`) : [`    expect(() => ${call}).toThrow(${thrownMatcher(err, c).expect});`]));
        else {
          const m = madeSymbol(c.outcome.returned) || (realGraph() && typeof c.outcome.returned?.$fake === 'string' && (c.realBound ?? []).some((b) => b.key === c.outcome.returned.$fake)) ? 'toBe' /* (lane w9em) a symbol, by identity; (m-hard-ask) the outcome is a repository binding itself */ : holdsUndefined(c.outcome.returned) && !redrawnAt(c, ['outcome']) ? 'toStrictEqual' : 'toEqual';
          const ef = !broken('react-element-form') && holdsElementValue(c.outcome.returned) ? elementForm(c.outcome.returned) : null; // (lane m-tail-proof, design/react-element-form.md)
          if (ef !== null) body.push(...started(awaits ? `    await expect(Promise.resolve(${call}).then(${ELEMENT_FORM})).resolves.${m}(${toSource(ef, c.shared)});` : `    expect(${ELEMENT_FORM}(${call})).${m}(${toSource(ef, c.shared)});`));
          else body.push(...started(awaits ? `    await expect(${call}).resolves.${m}(${toSource(c.outcome.returned, c.shared)});` : `    expect(${call}).${m}(${toSource(c.outcome.returned, c.shared)});`));
        }
      } else {
        stated.push(threw ? null : ['outcome']);
        if (threw) body.push(awaits ? `    await assert.rejects(${call}, ${thrownMatcher(err, c).assert});` : `    assert.throws(() => ${call}, ${thrownMatcher(err, c).assert});`);
        else { const ef = !broken('react-element-form') && holdsElementValue(c.outcome.returned) ? elementForm(c.outcome.returned) : null; body.push(ef !== null ? `    assert.deepStrictEqual(${ELEMENT_FORM}(${awaits ? `await ${call}` : call}), ${toSource(ef, c.shared)});` : `    assert.deepStrictEqual(${awaits ? `await ${call}` : call}, ${toSource(c.outcome.returned, c.shared)});`); } // (lane m-tail-proof, design/react-element-form.md)
      }
      body.push(...wroteLines(c, d.style, (v) => toSource(v, c.shared)).map((l) => `    ${l}`)); // (lane w9bj) the receiver's fields after it
    }
    if (stub?.receiver?.length) { const k = body.findIndex((l) => /^\s*const self = /.test(l)); if (k < 0) throw new Error('a receiver method stub with no receiver built'); body.splice(k + 1, 0, ...stub.receiver.map((l) => `    ${l}`)); } // (lane w9eq) the receiver's method spied once it is built
    const calls = callsOf(stub, dialect); body.push(...calls.lines); if (stubs) stubs.calls = (stubs.calls ?? 0) + calls.calls; // (lane w9al) the requests it made
    pre.unshift(...symbolDefs(c).map((l) => `    ${l}`)); // (lane w9em) the symbols the case's values hold, made first
    const all = stub?.restore.length ? [...pre, '    try {', ...body.map((l) => `  ${l}`), `    } finally { ${stub.restore.join(' ')} }`] : [...pre, ...body]; // (lane w9al) a hand stub restored however the case ends
    names?.push(name); asserts?.push(stated);
    lines.push(`  it(${JSON.stringify(name)}, ${async ? 'async ' : ''}() => {`, ...all, '  });');
  }
  lines.push('});', '');
  return lines.join('\n');
}

// ----- (lane w9am, design/w9am-handed-functions.md) a case whose call handed out a function, or was handed a callback -----
// A function the unit handed out (a closure it returned, a method of an object it returned) lean drove after the call
// (run.mjs driveOne): on drawn arguments, then again on others, then with trailing optional arguments left out, each
// drive in turn on the state the earlier ones left. The test does the same, in the same order: it binds what the unit
// returned, reaches each handed-out function by its path in that value (or in what an earlier drive returned), calls
// it on the arguments its formal parameters see (new-unit.mjs formalsOf) and asserts what lean saw it return or throw.
// A callback lean drew (a fake whose calls are the call's only requests, new-unit.mjs callbackCalls) is a spy that
// answers what lean's fake answered, in call order; the test asserts the calls lean recorded (their count, their
// arguments). A case the test cannot restate by value stays out, with why (the record's refusal reason counts them).
// LEAN_BREAK=new-test-drives: a case whose call handed out a function stays out (the writer before lane w9am)
// (lane hs-http-server) the handles of lean's world a rendered value holds, each with the route of keys that reaches it
const fakeRoutes = (v, at = [], out = new Map(), depth = 0) => { if (!v || typeof v !== 'object' || depth > 12) return out; if (typeof v.$fake === 'string') { if (!out.has(v.$fake)) out.set(v.$fake, at); return out; } if (Array.isArray(v)) v.forEach((x, i) => fakeRoutes(x, [...at, i], out, depth + 1)); else if (!Object.keys(v).some((k) => k.startsWith('$'))) for (const [k, x] of Object.entries(v)) fakeRoutes(x, [...at, k], out, depth + 1); return out; };
const handled = (v) => !!v && typeof v === 'object' && typeof v.$fn === 'string' && /^#\d+$/.test(v.$fn);
const ident = (k) => /^[A-Za-z_$][\w$]*$/.test(k);
const pathMember = (k) => typeof k === 'string' && k.includes('.') && k.split('.').every(ident);
// (lane hs-newunit-world3) the members below a package's exports the cases call (`FieldValue.serverTimestamp`), as the
// source of each export that holds them: an object of mock functions (`fn`) at the called names, nested by the path, every
// other member of it read from `base(head)` (lean's handle of the export, where the stub has one), else absent.
// A map head -> source; empty under LEAN_BREAK=hs-newunit-world3-nested
// (lane m-merge-lean, design/extend-member.md) a member below an export that lean's handle stands for (`base`) is written on a
// function target, as lean's own fake of the export is a callable fake: a class the unit's module graph extends or
// constructs at load (`class ProjectNotFoundError extends NotFoundError`, NotFoundError a member whose static a case
// drives) is a constructor with a prototype. Every other read is the object's, as before: its own keys (the mocks),
// Object.prototype's names, and the handle's for the rest. LEAN_BREAK=extend-member: the plain object, as before
function nestedMembers(called, fn, base = null, typed = false) {
  const tree = new Map(), out = new Map();
  if (broken('hs-newunit-world3-nested')) return out;
  for (const k of called) if (pathMember(k)) { let at = tree; const segs = k.split('.'); segs.forEach((g, i) => { if (!at.has(g)) at.set(g, { leaf: false, kids: new Map() }); const n = at.get(g); if (i === segs.length - 1) n.leaf = true; at = n.kids; }); }
  const src = (n, b) => { const body = `{ ${[...n.kids].sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, c]) => `${k}: ${c.kids.size ? src(c, b ? `${b}.${k}` : null) : fn}`).join(', ')} }`; return b ? (broken('extend-member') ? `new Proxy(${body}, { get: (t${typed ? ': any' : ''}, k) => (k in t ? t[k] : (${b}${typed ? ' as any' : ''})[k]) })`
    : `(() => { const o${typed ? ': any' : ''} = ${body}; return new Proxy(Object.assign(function () {}, o), { get: (t${typed ? ': any' : ''}, k) => (k === 'prototype' ? t[k] : k in o ? o[k] : (${b}${typed ? ' as any' : ''})[k]) }); })()`) : body; };
  for (const [head, n] of tree) out.set(head, src(n, base ? base(head) : null));
  return out;
}
const access = (base, keys) => keys.reduce((e, k) => (typeof k === 'number' ? `${e}[${k}]` : ident(k) ? `${e}.${k}` : `${e}[${JSON.stringify(k)}]`), base);
// the handles a rendered value holds, each by the first path that reaches it (plain objects and arrays only)
function handlesIn(v, at = [], out = new Map(), depth = 0) {
  if (!v || typeof v !== 'object' || depth > 12) return out;
  if (handled(v)) { if (!out.has(v.$fn)) out.set(v.$fn, at); return out; }
  if (Array.isArray(v)) v.forEach((x, i) => handlesIn(x, [...at, i], out, depth + 1));
  else if (Object.hasOwn(v, '$ref') && Object.hasOwn(v, 'value')) handlesIn(v.value, at, out, depth + 1);
  else if (!Object.keys(v).some((k) => k.startsWith('$'))) for (const [k, x] of Object.entries(v)) handlesIn(x, [...at, k], out, depth + 1);
  return out;
}
// a rendered value with the handles (and the callbacks the test spies on) taken out: what is left must print by value
const withoutHandles = (v, spies = null, depth = 0) => (!v || typeof v !== 'object' || depth > 12 ? v : handled(v) || (spies?.has && typeof v.$fake === 'string' && spies.has(v.$fake)) ? null : Array.isArray(v) ? v.map((x) => withoutHandles(x, spies, depth + 1)) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, withoutHandles(x, spies, depth + 1)])));
const anyHandle = (v) => JSON.stringify(v ?? null).includes('"$fn":"#');
const refuse = (why, detail) => Object.assign(new Error(detail), { why });
const WHY = {
  world: 'a call whose arguments or outcome hold a value of lean\'s world',
  input: 'an input the test cannot build (an argument holds a handle lean drew for a type it cannot build)',
  driveWorld: 'a handed-out function whose outcome holds a value of the world',
  driveShape: 'a handed-out function lean could not drive to the end, a class, an iterator or a hook',
  unreached: 'a handed-out function the test reaches by no path from what the unit returned',
  thrownHandle: 'a thrown value that holds a function',
  roundTrip: 'a case whose printed input, run alone on the unit\'s code as written (none of lean\'s marks), does not give the outcome lean recorded', // (lane r3-round-trip)
  runnerThrow: 'a throw after lean\'s handle answered a test runner\'s own module, which the repository\'s runner answers itself: the throw is lean\'s world\'s, not the unit\'s', // (lane r3-fake-throws)
  thrownMade: 'a throw of what the unit constructed of a package\'s class, which the test cannot assert by the class', // (lane hs-thrown-class)
  driveOff: 'a call that hands out a function (LEAN_BREAK=new-test-drives: the writer keeps none)',
  driveType: 'a handed-out function lean drove on arguments its declared parameter types do not admit',
  stub: 'a call that asks the world where no stub answers', // (lane w9al worldOf)
  accessor: 'a getter or setter whose access hands out or is handed a function', // (lane w9bj)
  driveStubs: 'a call that asks the world and hands out a function (LEAN_BREAK=new-test-drive-stubs: no drive under the stubs)',
  loadOther: 'a call whose module loaded under other values than the load the test sets', // (lane w9do)
  standInOutcome: 'a call admitted only through a stand-in whose outcome the test\'s literal input does not give (a stand-in\'s outcome)', // (lane w9eb)
  handleOutcome: 'a call whose outcome rests on a handle of lean\'s the test restates as a literal and does not give on it', // (lane w9eb)
};
// a value that prints (toSource) as the value it stands for, so the declared types can judge it (declared.mjs member);
// undefined-valued `fail` when it holds what no test prints
const FAIL = Symbol('no value');
// (lane hs-fn-drive) `asHandle`: a value inside the argument that the test restates from lean's handle (driveAdmitted), read
// as that handle
function fromRendered(v, depth = 0, asHandle = null) {
  if (v === null || typeof v !== 'object') return v;
  if (depth > 12) return FAIL;
  if (asHandle && depth > 0 && asHandle(v)) return AS_HANDLE;
  if (Array.isArray(v)) { const out = v.map((x) => fromRendered(x, depth + 1, asHandle)); return out.includes(FAIL) ? FAIL : out; }
  if (Object.hasOwn(v, '$undefined')) return undefined;
  if (Object.hasOwn(v, '$nan')) return NaN;
  if (Object.hasOwn(v, '$negativeZero')) return -0;
  if (Object.hasOwn(v, '$infinity')) return v.$infinity < 0 ? -Infinity : Infinity;
  if (Object.hasOwn(v, '$bigint')) { try { return BigInt(v.$bigint); } catch { return FAIL; } }
  if (Object.hasOwn(v, '$date')) return new Date(v.$date === 'invalid' ? NaN : v.$date);
  if (Object.hasOwn(v, '$ref')) return Object.hasOwn(v, 'value') ? fromRendered(v.value, depth + 1) : FAIL;
  if (Object.keys(v).some((k) => k.startsWith('$'))) return FAIL; // a map, a set, a regex, an error, a value of the world: the declared types judge none of them here
  const out = {}; for (const [k, x] of Object.entries(v)) { const y = fromRendered(x, depth + 1, asHandle); if (y === FAIL) return FAIL; out[k] = y; }
  return out;
}
// whether a drive's arguments are ones the handed-out function's declared parameters admit (spec.mjs handedParams): the
// test calls it as the declared type lets a caller call it (every argument 'yes', a left-out one optional), so the test
// file type-checks where the unit's declaration does; lean's drawn arguments are drawn from the unit's pools, not its types
// (lane hs-drive-args) an argument the test restates from lean's handle (a drive's own argument as its literal, `$input`; a
// drawn function as its spy, `held`) stands where that handle stood: the declared type admits it as declared.mjs admits
// lean's handle drawn for an input (a function, a service, a class: `member` on a handle), never by the literal's own fields.
// LEAN_BREAK=hs-drive-args: such an argument prints by no value, so the call is not admitted, as before
// (lane hs-builder-callbacks) `standIn`: a type lean reads only through a stand-in (declared.mjs unresolvedHandle) admits
// the handle restated there as the unit's own parameter of that type does (new-unit.mjs runNew `standIn`); the case that
// leans on it is then the test's alone (c.standIn: its outcome is checked again on the literal, writeRoute reobserve).
// LEAN_BREAK=hs-builder-standins: such a drive is refused (driveType), as before
const AS_HANDLE = Object.freeze({ __isFake: true });
function driveAdmitted(params, args, defs, nullable, held = () => false, standIn = false) {
  if (!params) return false;
  const restAt = params.findIndex((p) => p.rest);
  if (restAt < 0 && args.length > params.length && !params.open) return false;
  const opts = { nullable, side: 'input', ...(standIn ? { standIn: true } : {}) };
  for (let k = 0; k < Math.max(args.length, restAt < 0 ? params.length : restAt); k++) {
    if (restAt < 0 && k >= params.length) continue; // (lane hs-fn-drive) past the declaration of a value typed Function or any (`open`): any argument type-checks
    const p = restAt >= 0 && k >= restAt ? params[restAt] : params[k];
    if (k >= args.length) { if (!p.optional && !p.rest) return false; continue; }
    const restatedHere = (x) => !broken('hs-drive-args') && !!x && typeof x === 'object' && (Object.hasOwn(x, '$input') || held(x));
    const restated = restatedHere(args[k]);
    const v = restated ? AS_HANDLE : fromRendered(args[k], 0, broken('hs-fn-drive-inner-args') ? null : restatedHere); if (v === FAIL) return false; // (lane hs-fn-drive) an inner one judged as lean's handle there
    if (p.optional && v === undefined) continue;
    const ps = p.admits ?? p.spec; // (lane hs-fn-drive) a function expression's declaration: what its declared types admit, its draws read by the reads
    const s = p.rest ? (ps.kind === 'array' ? ps.of : ps.kind === 'tuple' ? ps.items[k - restAt] : null) : ps;
    if (!s || member(s, v, defs, opts) !== 'yes') return false;
  }
  return true;
}
const errorText = (e) => (e && typeof e === 'object' ? String(e.message ?? '') : String(e ?? ''));
// what a throw is asserted with: the message lean holds, or (lane w9cs3) the class of an error the engine raised, whose
// message lean does not state (fake.mjs render: implementation-defined text, no outcome); vitest reads `toThrow("")` as
// an empty message and node:assert `{ message: '' }` as one, so an unstated message is never asserted as the empty text.
// LEAN_BREAK=new-test-world-stubs: the text, as before
const engineError = (e) => !broken('new-test-world-stubs') && !!e && typeof e === 'object' && Object.hasOwn(e, '$error') && !Object.hasOwn(e, 'message');
// the whole text as a pattern literal: every character that a pattern reads specially is escaped, a character outside
// the printable ASCII range is written by its code (a line end inside a pattern literal would end the literal)
const wholePattern = (s) => `/^${String(s).replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&').replace(/[^\x20-\x7e]/g, (ch) => (ch === '\n' ? '\\n' : ch === '\r' ? '\\r' : ch === '\t' ? '\\t' : '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0')))}$/`;
function thrownMatcher(err, c = null) {
  if (c?.thrownMade?.expr) return { expect: c.thrownMade.expr, assert: c.thrownMade.expr }; // (lane hs-thrown-class) the mocked class the unit constructed and threw
  if (engineError(err)) { const cls = ERRORS.has(err.$error) ? err.$error : null; return { expect: cls ?? '', assert: cls ?? 'Error' }; }
  const m = stringSource(errorText(err));
  // (design/written-kills.md) the whole message, under the expect dialects as under node:assert: an error of the thrown class
  // (Error where lean holds no builtin class of it) whose message the runners compare whole; a string matcher is a part of
  // the message and passes against a changed one. LEAN_BREAK=whole-message: the string, as before
  // (the lead's ruling of 24 Nov, design/written-kills.md "The whole message, as a pattern") the form of 23 Nov, an error
  // object (`new <Class>(<message>)`), is compared by more than its message under a real runner: the written test failed
  // there for an error of the program's own class. A pattern anchored at both ends is read the same by every runner. A
  // message whose source is an expression (a place of lean's own copy, hs-own-location) keeps the string
  if (!broken('whole-message')) { const text = errorText(err); if (m === JSON.stringify(text)) return { expect: wholePattern(text), assert: `{ message: ${m} }` }; }
  return { expect: m, assert: `{ message: ${m} }` };
}
// the lines of one handed case, in the dialect; throws `refuse(why)` when the case is one the test cannot restate
export function handedBody(c, { binding, dialect, isAsync, handedParams = null, defs = {}, nullable = false, paramNames = [], typed = false, stubbed = false, member = null, classBinding = null }) {
  const expectStyle = (DIALECT[dialect] ?? DIALECT.vitest).style === 'expect';
  if (member?.accessor) throw refuse('accessor', `${member.accessor} ${member.name}`); // (lane w9bj) a property access hands nothing to drive
  const shared = { defs: [], spies: new Map(), fnAs: expectStyle ? 'expect.any(Function)' : null, ...(c.bound?.size ? { bound: c.bound } : {}) }; // (lane w9cq) bound: a handle the load stubs made
  const taken = takenOf(shared.spies, c.bound);
  const src = (v, why = 'world') => { if (holdsWorld(withoutHandles(v, taken))) throw refuse(why, 'a value of the world'); try { return toSource(v, shared); } catch (e) { throw refuse(why, e.message); } };
  const used = new Set([binding, 'out', 'self']), pre = [], post = [], body = [], asserts = []; // `asserts` (lane hs-literal-redraw): the body's assertions in order, a value one by its route
  let async = !!isAsync, calls = 0;
  const callbacks = (c.callbacks ?? []).filter((cb) => { const m = /^drive(#\d+)\./.exec(cb.path); return !m || (c.drives ?? []).some((d) => d.$fn === m[1]); }); // (lane hs-drive-args) a drive's callback goes with its drive: one set aside (a stub runs that function) has no spy here
  for (const cb of callbacks) { // a spy per callback, named after the parameter lean drew it for
    const top = /^arg(\d+)#fn$/.exec(cb.path); // a parameter of the unit's own: its declared name
    let base = top && paramNames[Number(top[1])] && ident(paramNames[Number(top[1])]) ? paramNames[Number(top[1])] : /^drive#/.test(cb.path) ? `fn_${cb.path.replace(/#fn$/, '').replace(/[^\w$]+/g, '_')}` : (cb.path.replace(/#fn$/, '').split(/[^\w$]+/).filter(Boolean).pop() ?? 'fn'); if (!/^[A-Za-z_$]/.test(base)) base = `fn${base}`; // (lane hs-drive-args) a drive's callback by its drive's path
    let name = base; for (let j = 2; used.has(name) || used.has(`${name}Calls`); j++) name = `${base}${j}`; if (c.heldSpies?.has(cb.path) && !broken('held-spies')) name = inputName(cb.path); // (design/held-spies.md) declared with the input literals
    used.add(name); used.add(`${name}Calls`); shared.spies.set(cb.path, name);
  }
  // (lane hs-writer-stops, design/hs-writer-stops.md) a handle the case restates (an input's, the receiver's, one the world
  // made) that the unit hands a spied callback is the same object the test built: the spy's call is asserted with that
  // literal's name, as a drive's argument is (hs-drive-args). LEAN_BREAK=hs-writer-stops-callback-args: lean's handle there,
  // a value of the world, as before
  const restated = broken('hs-writer-stops-callback-args') ? [] : [...new Set([...(c.handles ?? inputHandles([...c.args, ...(c.receiver?.args ?? [])], new Set(callbacks.map((x) => x.path))) ?? []), ...(c.made ?? [])])];
  for (const cb of callbacks) {
    const name = shared.spies.get(cb.path), threw = (x) => Object.hasOwn(x, 'threw'), answers = cb.calls.map((x) => (threw(x) ? null : src(restated.length && !broken('spied-answers') ? inputArgs(x.returned, restated) : x.returned))), argsOf = (x) => { const shown = restated.length ? inputArgs(x.args, restated) : x.args; if (JSON.stringify(shown) !== JSON.stringify(x.args)) Object.defineProperty(c, 'callbackArgsRestated', { value: true, configurable: true, writable: true }); return shown.map((a) => (!broken('handed-instances') && JSON.stringify(a ?? null).includes('"$fn"') ? (expectStyle ? 'expect.anything()' : null) : src(a))); }; // null (the recorder dialects): no literal, asserted part by part below // (the lead, design/handed-instances.md) an argument that holds a function (an object the unit built) has no literal: any value, in the expect dialects
    const thrown = cb.calls.some(threw), thunks = () => cb.calls.map((x, j) => (threw(x) ? `() => { throw ${answerSource(x.threw)}; }` : `() => ${answers[j]}`)); // (lane hs-drive-args) a call lean's fake faulted throws in the spy
    if (expectStyle) {
      if (c.heldSpies?.has(cb.path) && !broken('held-spies')) { const chain = cb.calls.map((x, j) => (threw(x) ? `.mockImplementationOnce(() => { throw ${answerSource(x.threw)}; })` : `.mockReturnValueOnce(${answers[j]})`)).join(''); if (chain) pre.push(`${name}${chain};`); } else // (design/held-spies.md) declared already: its answers here
      pre.push(`const ${name} = ${dialect === 'jest' ? 'jest' : 'vi'}.fn()${cb.calls.map((x, j) => (threw(x) ? `.mockImplementationOnce(() => { throw ${answerSource(x.threw)}; })` : `.mockReturnValueOnce(${answers[j]})`)).join('')};`);
      post.push(`expect(${name}).toHaveBeenCalledTimes(${cb.calls.length});`, ...cb.calls.map((x, j) => `expect(${name}).toHaveBeenNthCalledWith(${[j + 1, ...argsOf(x)].join(', ')});`));
    } else {
      const t = typed ? ': unknown[]' : ''; // a TypeScript test under noImplicitAny
      if (c.heldSpies?.has(cb.path) && !broken('held-spies')) { if (cb.calls.length) pre.push(`${name}Answers.push(${thunks().join(', ')});`); } else // (the lead, design/held-spies.md "the recorder dialects") declared already with the literals: its answers here
      pre.push(`const ${name}Calls${typed ? ': unknown[][]' : ''} = [];`, `const ${name} = (...args${t})${typed && !answers.length ? ': any' : ''} => { ${name}Calls.push(args);${thrown ? ` const next = [${thunks().join(', ')}][${name}Calls.length - 1]; return next ? next() : undefined;` : answers.length ? ` return [${answers.join(', ')}][${name}Calls.length - 1];` : ''} };`); // a spy never called answers nothing: in TypeScript it stands for any callback type
      const shownCalls = cb.calls.map(argsOf);
      if (shownCalls.some((as) => as.includes(null))) { // (the lead, design/handed-instances.md) an argument with no literal: the calls' count, each call's arity, every other argument by its value
        post.push(`assert.strictEqual(${name}Calls.length, ${shownCalls.length});`);
        shownCalls.forEach((as, j) => { post.push(`assert.strictEqual(${name}Calls[${j}].length, ${as.length});`); as.forEach((s, i) => { if (s !== null) post.push(`assert.deepStrictEqual(${name}Calls[${j}][${i}], ${s});`); }); });
      } else post.push(`assert.deepStrictEqual(${name}Calls, [${shownCalls.map((as) => `[${as.join(', ')}]`).join(', ')}]);`);
    }
  }
  const assertParts = (expr, v, out) => { // the node:assert form of a value that holds functions: each part at its path
    if (!anyHandle(v)) { out.push(`assert.deepStrictEqual(${expr}, ${src(v)});`); return; }
    if (handled(v)) { out.push(`assert.strictEqual(typeof ${expr}, 'function');`); return; }
    if (Array.isArray(v)) { out.push(`assert.strictEqual(${expr}.length, ${v.length});`); v.forEach((x, i) => assertParts(`${expr}[${i}]`, x, out)); return; }
    if (v && typeof v === 'object' && !Object.keys(v).some((k) => k.startsWith('$'))) { out.push(`assert.deepStrictEqual(Object.keys(${expr}).sort(), ${JSON.stringify(Object.keys(v).sort())});`); for (const [k, x] of Object.entries(v)) assertParts(access(expr, [k]), x, out); return; }
    throw refuse('unreached', 'a function inside a value no path reads');
  };
  const assertValue = (expr, v, route) => {
    if (!expectStyle) { const out = []; assertParts(expr, v, out); asserts.push(...(out.length === 1 && !anyHandle(v) ? [route] : out.map(() => null))); return out; } // a value that holds functions is asserted part by part: no value of its own
    asserts.push(route);
    if (v && typeof v === 'object' && Object.hasOwn(v, '$undefined')) return [`expect(${expr}).toBeUndefined();`];
    return [`expect(${expr}).${holdsUndefined(v) && !redrawnAt(c, route) && !instanceAt(c, route) ? 'toStrictEqual' : 'toEqual'}(${src(v)});`]; // (lane hs-literal-redraw) a re-drawn value by toEqual; (lane hs-builder-callbacks) one holding a class instance too
  };
  const assertThrow = (ex, err, awaited) => { const t = thrownMatcher(err, c); if (awaited) async = true; asserts.push(null); return expectStyle ? (awaited ? `await expect((async () => ${ex})()).rejects.toThrow(${t.expect});` : `expect(() => ${ex}).toThrow(${t.expect});`) : (awaited ? `await assert.rejects(async () => ${ex}, ${t.assert});` : `assert.throws(() => ${ex}, ${t.assert});`); };
  const call = `${member?.ctor ? 'new ' : ''}${binding}(${(c.argsShown ?? c.args).map((a) => src(a)).join(', ')})`; // (lane w9al) an input handle by its stub's name; (lane w3e) a constructor unit is constructed
  body.push(...pre);
  { const recv = receiverLine(c, classBinding, (a) => src(a)); if (recv) body.push(recv); if (recv) body.push(...heldDriveLines(c, shared, src, typed)); } // (design/held-values.md) the receiver's collection holds what the search made it hold // (lane w9bj) after the spies its constructor may be handed
  if (member?.ctor && !Object.hasOwn(c.outcome, 'threw')) {
    // (lane w3e) a constructor handed a callback: the instance it builds is bound and its fields asserted (below)
    if (c.drives.length) throw refuse('driveShape', 'a constructor that hands out a function');
    body.push(`const self = ${call};`);
  } else if (Object.hasOwn(c.outcome, 'threw')) {
    if (c.drives.length || anyHandle(c.outcome.threw)) throw refuse('thrownHandle', 'a thrown value that holds a function');
    body.push(assertThrow(call, c.outcome.threw, isAsync));
  } else if (!c.drives.length && !anyHandle(c.outcome.returned)) {
    body.push(...assertValue(isAsync ? `await ${call}` : call, c.outcome.returned, ['outcome']));
  } else {
    body.push(`const out = ${isAsync ? 'await ' : ''}${call};`, ...assertValue('out', c.outcome.returned, ['outcome']));
    const where = new Map([...handlesIn(c.outcome.returned)].map(([h, at]) => [h, { expr: access('out', at), route: at }]));
    // (lane hs-http-server) a function the unit wrote on a handle the outcome holds (`server.stop = fn`, the server returned)
    // is reached through that member of it. LEAN_BREAK=hs-http-server: unreached, as before
    if (!broken('hs-http-server')) for (const [h, at] of fakeRoutes(c.outcome.returned)) for (const t of c.world?.trace ?? []) if (t.op === 'set' && t.path.startsWith(`${h}.`) && handled(t.args?.[0]) && !where.has(t.args[0].$fn)) { const k = t.path.slice(h.length + 1); if (ident(k)) where.set(t.args[0].$fn, { expr: access('out', [...at, k]), route: [...at, k] }); }
    // (lane hs-drive-args) a drive's argument the case restates: its own (driveArgHandles), or a handle the case restates already
    // (an input's, the receiver's, one the world made: lean drew it from the unit's pools, the same handle as the unit's), by its literal
    // (lane m-hard-ask, design/new-unit-installed.md) a function of the unit's own a repository binding of the outcome holds
    // (a callback the unit handed the package): reached through the binding's import (new-unit.mjs caseRecord boundFns)
    if (realGraph()) for (const bf of c.boundFns ?? []) { const bb = c.bound?.get(bf.key); if (bb && !where.has(bf.fn)) where.set(bf.fn, { expr: access(bb.expr, bf.at), route: bf.route ?? null }); } // route: from the outcome, as the unit's declared type reads it
    let r = 0; const driven = broken('hs-drive-args') ? [] : [...new Set([...driveArgHandles(c.drives), ...(c.handles ?? inputHandles([...c.args, ...(c.receiver?.args ?? [])], new Set(callbacks.map((x) => x.path))) ?? []), ...(c.made ?? [])])];
    const toWorld = broken('handed-drives') ? null : handedToWorld(c); // (design/handed-drives.md)
    for (const [di, dv] of c.drives.entries()) {
      if (toWorld?.size && !where.has(dv.$fn) && drivenAlone(dv)) continue; // (design/handed-drives.md) reached only through what the unit handed the world: lean's own probe, no part of the case
      if (dv.undriven || dv.constructed !== undefined || dv.methods || dv.steps || dv.slots || (dv.again ?? []).some((x) => x.steps) || (dv.omitted ?? []).some((x) => x.steps)) throw refuse('driveShape', `drive ${dv.$fn}: ${dv.undriven ?? 'a class, an iterator or a hook'}`);
      const spiedOnly = (tr) => (tr ?? []).every((t) => t.op === 'call' && shared.spies.has(t.path)); // a call of a callback the test spies on is the spy's (asserted after)
      if (!stubbed && (!spiedOnly(dv.trace) || dv.pending || (dv.omitted ?? []).some((x) => !spiedOnly(x.trace)))) throw refuse('driveWorld', `drive ${dv.$fn} asked the world`); // (lane w9as) stubbed: the case's stubs answer it
      const at = where.get(dv.$fn); if (!at) throw refuse('unreached', `drive ${dv.$fn}`);
      const callee = at.expr, params = broken('new-test-drive-types') ? 'any' : handedParams && at.route ? handedParams(at.route, dv.declared ?? null) : null; // (lane hs-fn-drive) the declaration its draws were read from
      if (Array.isArray(params)) { if (!Object.hasOwn(c, 'drivePlaces')) Object.defineProperty(c, 'drivePlaces', { value: new Map(), configurable: true, writable: true }); c.drivePlaces.set(dv.$fn, { params, defs }); } // (lane hs-coerced-handles) the declared parameters a drive's arguments stand at (literalPlaceRefused)
      const cut = (a) => (dv.formals === null || dv.formals === undefined ? a : a.slice(0, dv.formals));
      const forms = [{ args: cut(dv.args), out: dv, route: ['drive', di, 'first', 0] }, ...(dv.again ?? []).map((x, j) => ({ args: cut(x.args), out: x, route: ['drive', di, 'again', j] })), ...(dv.omitted ?? []).map((x, j) => ({ args: x.undefinedAt !== undefined ? [...dv.args.slice(0, x.undefinedAt), { $undefined: true }] : dv.args.slice(0, x.args), out: x, route: ['drive', di, 'omitted', j] }))] // (lane hs-literal-redraw) each form by its route
        .map((f) => (driven.length ? { route: f.route, args: inputArgs(f.args, driven), out: { ...f.out, ...(Object.hasOwn(f.out, 'returned') ? { returned: inputArgs(f.out.returned, driven) } : {}), ...(Object.hasOwn(f.out, 'threw') ? { threw: inputArgs(f.out.threw, driven) } : {}) } } : f)); // (lane hs-drive-args) a drive's own argument by its literal's name, in what it is passed and in what it gives back
      for (const f of forms) {
        calls++;
        if (holdsWorld(withoutHandles(f.args, taken))) throw refuse('driveWorld', `drive ${dv.$fn}: an argument of lean's world`); // a drawn fake: the world's reason before the type's
        if (params !== 'any' && !(f.args.length === 0 && dv.formals === 0 && !broken('hs-http-server'))) {
          const spiedArg = (x) => typeof x.$fake === 'string' && shared.spies.has(x.$fake);
          if (!driveAdmitted(params, f.args, defs, nullable, spiedArg)) {
            if (broken('hs-builder-standins') || !driveAdmitted(params, f.args, defs, nullable, spiedArg, true)) throw refuse('driveType', `drive ${dv.$fn}: arguments the declared parameters do not admit`);
            c.standIn = true; // (lane hs-builder-callbacks) admitted through a stand-in: the test's case alone, checked again on its literal
          }
        }
        const ex = `${callee}(${f.args.map((a, ai) => src(heldArgAt(shared, dv.$fn, f, ai) ?? a, 'driveWorld')).join(', ')})`, awaited = !!(dv.async || f.out.promise);
        if (Object.hasOwn(f.out, 'threw')) { if (anyHandle(f.out.threw)) throw refuse('thrownHandle', 'a drive threw a function'); body.push(assertThrow(ex, f.out.threw, awaited)); continue; }
        if (awaited) async = true;
        const fresh = [...handlesIn(f.out.returned)].filter(([h]) => !where.has(h));
        const v = f.out.returned; if (holdsWorld(withoutHandles(v, taken))) throw refuse('driveWorld', `drive ${dv.$fn} returned a value of the world`);
        if (fresh.length) { const name = `r${++r}`; body.push(`const ${name} = ${awaited ? 'await ' : ''}${ex};`, ...assertValue(name, v, f.route)); for (const [h, p] of fresh) where.set(h, { expr: access(name, p), route: [...at.route, HANDED_CALL, ...p] }); }
        else body.push(...assertValue(`${awaited ? 'await ' : ''}${ex}`, v, f.route));
      }
    }
  }
  body.push(...post, ...wroteLines(c, expectStyle ? 'expect' : 'assert', (v) => src(v)));
  return { body: [...shared.defs, ...body], asserts, name: c.drives.length ? `${short(call, 60)} hands out ${c.drives.length} function(s), called ${calls} time(s)` : `${short(call, 60)} with ${callbacks.map((x) => `${shared.spies.get(x.path)} called ${x.calls.length} time(s)`).join(', ')}`, async, spies: !!callbacks.length, calls, callbackCalls: callbacks.reduce((n, x) => n + x.calls.length, 0) };
}
// (design/handed-drives.md) a case whose world received a function of the unit's realm as an argument of a call (a
// value its module builds that is callable: a node builder's node) hands lean functions to drive that the case never
// calls: the handed value, its members, what they return. A drive no path from the outcome reaches and that asked
// nothing of the world (no request, no armed work, in any of its forms; driven or left undriven at lean's own depth or
// budget) is lean's probe, not the case's: the test leaves it out (the call's argument is asserted by its type,
// expect.any(Function)) instead of refusing the case. A call of a callback the test spies on is the case's own, not the
// world's: what the unit hands its callbacks is handed-instances' (design/handed-instances.md).
// LEAN_BREAK=handed-drives: refused, as before
function handedToWorld(c) {
  const out = new Set();
  const walk = (x, d = 0) => { if (!x || typeof x !== 'object' || d > 12) return; if (typeof x.$fn === 'string') { out.add(x.$fn); return; } for (const v of Array.isArray(x) ? x : Object.values(x)) walk(v, d + 1); };
  const spied = new Set((c.callbacks ?? []).map((x) => x.path)); // a spied callback's call is the case's own (handed-instances)
  for (const t of c.world?.trace ?? []) if (t.op === 'call' && !spied.has(t.path)) walk(t.args);
  return out;
}
const drivenAlone = (dv) => !dv.pending && ![dv, ...(dv.again ?? []), ...(dv.omitted ?? [])].some((x) => (x.trace ?? []).length);
// a drive that asked the world beyond the calls of a callback the test spies on (its requests, its omitted forms', armed work)
const drivesAsk = (c, spied) => (c.drives ?? []).some((d) => d.pending || [...(d.trace ?? []), ...(d.omitted ?? []).flatMap((x) => x.trace ?? [])].some((t) => !(t.op === 'call' && spied.has(t.path))));
// a case the test restates: a plain one (its arguments and outcome print as values), or a handed one with its body.
// `stubbed` (lane w9as): the case's world, its drives' requests included, is answered by its stubs (worldOf accepted it),
// so a drive that asked the world is called under them. LEAN_BREAK=new-test-drive-stubs: such a drive stays out (lane w9am)
function usableCase(c, opts) {
  const outcome = c.thrownMade ? null : withoutHandles(c.outcome.returned ?? c.outcome.threw, takenOf(null, c.bound)); // (lane w9cq) a bound handle prints as its binding; (lane hs-thrown-class) a thrown construction is asserted by its class
  const plain = !c.drives?.length && !c.callbacks?.length && !holdsWorld(c.argsShown ?? c.args) && !holdsWorld(outcome);
  if (plain) return { ok: true };
  if (!c.drives?.length && !c.callbacks?.length) return { why: holdsWorld(c.argsShown ?? c.args) ? 'input' : 'world' }; // (lane w9av) an argument the call never read stays lean's handle: no test builds it; (lane w9cb) one it read member by member is the object of its answers (lane w9al inputArgs)
  if (broken('new-test-drives') && c.drives?.length) return { why: 'driveOff' };
  const spied = new Set((c.callbacks ?? []).map((x) => x.path)); // a drive that asked the world beyond a spied callback's calls: the drive's reason comes first
  if (!opts.stubbed && drivesAsk(c, spied)) return { why: 'driveWorld' };
  if (!opts.stubbed && c.drives?.length && c.worldAnswers?.length) return { why: 'driveStubs' };
  try { c.handed = handedBody(c, opts); return { ok: true }; } catch (e) { if (e.why) return { why: e.why, whyText: String(e.message ?? '') }; throw e; } // whyText (design/search-trace.md): the refusal's own detail, for the measuring aid
}
// a drive as a mutant's replay compares it: what each call returned or threw and whether it asked the world
const outOf = (x) => ({ ...(Object.hasOwn(x, 'threw') ? { threw: x.threw } : { returned: x.returned }), ...(x.promise ? { promise: true } : {}), ...(x.steps ? { steps: x.steps } : {}) });
const driveView = (ds) => (ds ?? []).map((d) => ({ fn: d.$fn, args: d.args, undriven: d.undriven ?? null, ...(d.undriven ? {} : outOf(d)), again: (d.again ?? []).map((x) => ({ args: x.args, ...outOf(x) })), omitted: (d.omitted ?? []).map((x) => ({ args: x.args, at: x.undefinedAt ?? null, ...outOf(x), world: !!x.trace?.length })), world: !!d.trace?.length || !!d.pending, constructed: d.constructed ?? null, methods: d.methods ?? null }));

// one case replayed against a file (a mutant's virtual text, or the candidate itself): null when it gives the case's own
// outcome and requests, { how } when it tells them apart, { load } when the file did not load or the case could not be made
// again. (lane hs-survivor-search) a case's recipe sets the world's answers it names (world-kind: a call made to fail, a
// seeded fault taken back), as its run set them (new-unit.mjs applyWorldEdits)
const worldKinds = (recipe) => (broken('hs-survivor-search') ? [] : (recipe?.changes ?? []).filter((c) => c.op === 'world-kind').map((c) => [c.at[1], c.value]));
async function replayCase(virtual, c, { spec, seed, ms, load, handedParams = null, scripted = false }) {
  if (scripted) { // (lane w9bg) a script's case is its body's run: the mutant's body run from the same seed, its outcome and requests compared
    const env = Environment.writer(seed, c.i); env.answers = [];
    let loaded; try { loaded = await load(virtual, env, { body: true }); } catch (e) { return { load: String(e?.message ?? e).slice(0, 120) }; }
    const b = loaded.body, out = b.state === 'rejected' ? { threw: render(b.error) } : b.state === 'fulfilled' ? { returned: c.outcome.returned ?? null } : { pending: b.at };
    const was = Object.hasOwn(c.outcome, 'threw') ? { threw: c.outcome.threw } : { returned: c.outcome.returned };
    if (JSON.stringify(out) !== JSON.stringify(was)) return { how: out.pending ? 'the body did not settle' : 'a different outcome' };
    if (JSON.stringify(pastRunner(env.trace.slice(loaded.environmentEntries ?? 0).map(({ op, path: p, args }) => ({ op, path: p, args })), c.runner)) !== JSON.stringify(pastRunner(c.world?.trace ?? [], c.runner))) return { how: 'other requests of the world' }; // (lane w9cs3) the runner's requests are no request the test asserts; (lane w9dj) the environment's entries are cut at the sandbox's mark on both sides
    return null;
  }
  // (lane w9be) a case through a caller replays the caller's draw under the caller's declaration (lane w9bh: and its handed draws)
  const callSpec = c.via?.spec ?? spec, draw = c.draw ?? c.i;
  let env, o, left = null;
  if (c.replay) { // (lane w9bj) a member's case: the same draw on the same kind of receiver, built again on the mutant
    let r; try { r = await c.replay(virtual); } catch (e) { return { load: String(e?.message ?? e).slice(0, 120) }; }
    if (r.skip) return { how: r.skip === 'ctorThrew' ? 'the constructor threw' : `no receiver: ${r.skip}` };
    ({ env, observation: o, left } = r);
  } else {
    env = Environment.writer(seed, draw); env.shapes = callSpec;
    let loaded; try { loaded = await load(virtual, env, {}); } catch (e) { return { load: String(e?.message ?? e).slice(0, 120) }; }
    const picked = pickUnit(loaded.exports, callSpec, env); if (!picked) return { load: 'unit not callable' };
    // (lane w9g7, design/w9g7-replay-and-sparse-lists.md) the replay counts a fake's calls and constructions on from the load's,
    // as the unit's own run does (new-unit.mjs pastLoad): a count started again named the call's first construction `#1`, the
    // load's one, so lean answered it with the load's object where the program makes two, and a mutant the test kills replayed
    // as the case did (pair new_unit_test_load_made fresh: 2 mutants, 0 killed). LEAN_BREAK=w9g7-replay-past-load: the count
    // starts again at the call, as before
    await new Promise((r) => setImmediate(r)); env.trace.length = 0; env.pending.length = 0; if (broken('w9g7-replay-past-load')) env.calls.clear(); else pastLoad(env);
    const drawn = inputsFor(callSpec, seed, draw, env); const inputs = c.recipe ? freshInput(c.step ? edgeInput(drawn, c.step) : drawn) : c.step ? edgeInput(drawn, c.step) : drawn;
    if (c.recipe && !applyRecipe(inputs, c.recipe)) return { load: 'the searched input could not be made again' }; // (lane w3d) a searched case: its draw with the search's changes, as the search ran it
    if (Number.isInteger(c.recipe?.world) && !broken('writer-full-world')) { enterWorld(env, callSpec, draw, inputs, c.recipe.world); env.quietFaults = true; }
    if ((c.armed || c.recipe) && env.siteState && !broken('replay-armed')) env.siteState.writerTruth = true; // (design/replay-armed.md) the case's run was armed (a draw that kept its meets, a searched run): the replay draws as it did // (design/writer-full-world.md) the draw's full-world tier, as ownSearch.run drew it
    env.argPool = inputs.filter((x) => x && (typeof x === 'object' || typeof x === 'function') && x.__isFake);
    env.callAnswers = new Map(); handedDraws(env, c.via ? c.via.spec?.handedParams ?? null : handedParams, { standIns: true });
    const kinds = worldKinds(c.recipe); if (kinds.length) env.worldSet = new Map(kinds);
    try { o = await observe({ env, unit: picked }, callSpec, inputs, ms); } catch (e) { return { how: `the run failed: ${String(e?.message ?? e).slice(0, 80)}` }; }
  }
  if (o.harness) return { how: 'out of its bound' };
  const out = Object.hasOwn(o.outcome, 'threw') ? { threw: render(o.raw?.threw) } : { returned: o.drives?.length ? o.outcome.returned : render(o.raw?.returned) }; // before the drives, as the case holds it
  const was = Object.hasOwn(c.outcome, 'threw') ? { threw: c.outcome.threw } : { returned: c.outcome.returned };
  if (JSON.stringify(out) !== JSON.stringify(was)) return { how: 'a different outcome' };
  // (lane w9al) a case that asked the world kills a mutant that asks it otherwise (its drives' requests too, lane w9as);
  // (lane w9am) a callback case's calls are what its spies answer and the test asserts; the drives are compared
  const drawnDrives = o.drives; // (lane hs-drive-args) every drive, as callCase read the case's callbacks from them
  if (c.stubRuns) { const v = stubRunView({ world: { trace: requestsOf(o), answers: env.answers ?? [], pending: [], driveSpans: (o.drives ?? []).map((d) => ({ fn: d.$fn, n: requestsOf({ drives: [d] }).length })) }, drives: o.drives, outcome: o.outcome }); if (v) o = { ...o, trace: v.world.trace.slice(0, v.world.trace.length - requestsOf({ drives: v.drives }).length), drives: v.drives }; } // (lane hs-newcode-callbacks) as the case was judged
  const requests = requestsOf(o), asked = JSON.stringify(pastRunner(requests.map(({ op, path: p, args }) => ({ op, path: p, args })), c.runner)), was2 = JSON.stringify(pastRunner(c.world?.trace ?? [], c.runner)); // (lane w9cs3) past the runner's surface, on both sides
  if (c.runner) o = { ...o, drives: runnerDrives(o.drives, { trace: requests, answers: env.answers ?? [], outcome: o.outcome }, c.runner) };
  if (asked !== was2) return { how: c.world ? 'other requests of the world' : 'asked the world', ...(MEASURE_SEARCH ? { differs: (() => { const a = JSON.parse(asked), b = JSON.parse(was2); let i = 0; while (i < a.length && i < b.length && JSON.stringify(a[i]) === JSON.stringify(b[i])) i++; return { i, n: [a.length, b.length], now: JSON.stringify(a[i] ?? null).slice(0, 240), was: JSON.stringify(b[i] ?? null).slice(0, 240) }; })() } : {}) }; // TEMP aid h33 differs
  if (c.callbacks && JSON.stringify(callbackCalls(withDriveFns([...c.args, ...(c.receiver?.args ?? [])], drawnDrives), requests, env, { others: true })) !== JSON.stringify(c.callbacks)) return { how: 'different calls of a callback' };
  if (left && c.left && JSON.stringify(leftShown({ left, receiver: c.receiver }, c)) !== JSON.stringify(leftShown(c))) return { how: 'the receiver left otherwise' }; // (lane w9bj) its fields, as the test asserts them
  if (JSON.stringify(driveView(o.drives)) !== JSON.stringify(driveView(c.drives))) return { how: 'a handed-out function did otherwise' };
  return null;
}

// ----- (m-hard-ask, design/module-reader.md) a unit that writes its module's state, seen through a reader -----
// One run on a fresh load of `file` (the candidate or a mutant's text): the case's own draw called (unless `alone`), then
// the module's export `reader` called with no argument. Its outcome rendered, and whether its call asked the world (a
// request on the trace: a clock read, a file, a fake): a reader that asks is never taken (no stub restates it here).
async function readerRun(file, c, reader, { spec, seed, ms, load, handedParams = null, alone = false }) {
  const draw = c.draw ?? c.i, env = Environment.writer(seed, draw); env.shapes = spec;
  let loaded; try { loaded = await load(file, env, {}); } catch (e) { return { load: String(e?.message ?? e).slice(0, 120) }; }
  const fn = loaded.exports?.[reader]; if (typeof fn !== 'function') return { load: 'no reader' };
  await new Promise((r) => setImmediate(r)); env.trace.length = 0; env.pending.length = 0; pastLoad(env);
  if (!alone) {
    const picked = pickUnit(loaded.exports, spec, env); if (!picked) return { load: 'unit not callable' };
    const drawn = inputsFor(spec, seed, draw, env); const inputs = c.recipe ? freshInput(c.step ? edgeInput(drawn, c.step) : drawn) : c.step ? edgeInput(drawn, c.step) : drawn;
    if (c.recipe && !applyRecipe(inputs, c.recipe)) return { load: 'the searched input could not be made again' };
    env.argPool = inputs.filter((x) => x && (typeof x === 'object' || typeof x === 'function') && x.__isFake);
    env.callAnswers = new Map(); handedDraws(env, handedParams, { standIns: true });
    let o; try { o = await observe({ env, unit: picked }, spec, inputs, ms); } catch (e) { return { load: `the run failed: ${String(e?.message ?? e).slice(0, 80)}` }; }
    if (o.harness) return { load: 'out of its bound' };
  }
  const before = env.trace.length;
  let out; try { const v = await fn(); out = { returned: render(v) }; } catch (e) { out = { threw: render(e) }; }
  return { out, asked: env.trace.length > before };
}
const readerPlain = (v) => { try { const t = JSON.stringify(v); return t !== undefined && !/"\$[a-zA-Z]/.test(t); } catch { return false; } };

// ----- (lane hs-literal-redraw, design/hs-literal-redraw.md) a value of a case, by the route its assertion states -----
export const REDRAWS = 6; // the rounds a case is re-drawn on its literals at most (design/hs-literal-redraw.md)
const formOf = (d, kind, j) => (kind === 'first' ? d : d?.[kind]?.[j]);
const valueAt = (c, route) => (route[0] === 'outcome' ? c.outcome?.returned : formOf(c.drives?.[route[1]], route[2], route[3])?.returned);
// copied on write: the case's drives are shared with the views earlier judgements left (worldWhole, drivesWhole)
function setValueAt(c, route, v) {
  if (route[0] === 'outcome') { c.outcome = { ...c.outcome, returned: v }; return; }
  const [, di, kind, j] = route;
  c.drives = c.drives.map((d, k) => (k !== di ? d : kind === 'first' ? { ...d, returned: v } : { ...d, [kind]: d[kind].map((x, m) => (m === j ? { ...x, returned: v } : x)) }));
}
// a value the run gave is its own members as render reads them (own enumerable keys, whatever the class): asserted by toEqual,
// which reads the same; toStrictEqual compares the classes too, which no literal of the test states
// ----- (lane hs-coerced-handles, design/hs-coerced-handles.md) a re-draw only where a literal is a value of the place -----
// A re-drawn case asserts what the unit gives on the test's literals; that is a case of the unit only when each literal is
// a value the unit may be handed there. A handle restated as an object (or list) literal (inputsOf: no primitive lean
// answered for it) stands at the place lean drew it for: an argument of the unit's (or its caller's) declaration, a
// constructor's argument, a member of one of them, read through the declared types (a record's field, a service's member,
// a dictionary's value, an element; a member of `any`, `unknown` or a type lean cannot resolve is `any`). The re-draw runs
// only when every such place admits it (an object literal: a record, an interface, a service, a dictionary, `any`,
// `unknown`; a list literal: an array, a tuple, `any`); a place of a primitive type, a function type, a type parameter,
// or a place whose type the writer has not read (a handle a stub made or ran a function on, a drive's argument) refuses
// it, and the case is dropped as before. LEAN_BREAK=hs-coerced-handles-redraw-types: every literal re-drawn, as before
const PLACE = /^(arg|ctor)(\d+)((?:\.[A-Za-z_$][\w$]*|\.\d+|\[\d+\])*)$/;
const DRIVE_PLACE = /^drive(#\d+)\.(?:call\d+\.)?arg(\d+)((?:\.[A-Za-z_$][\w$]*|\.\d+|\[\d+\])*)$/;
const ANY = { kind: 'opaque' };
// (the lead, design/reply-places.md) the place of a reply: `<place>()#<k>` is the k-th answer of the value called at
// <place> (fake.mjs names a stub's answer so). Its type is the callee's declared return: a method's, a function type's;
// a promise's value (the handle stands for what the promise resolves to); of `any`, `unknown` or a type lean cannot
// resolve, `any`, as a member of one is. LEAN_BREAK=reply-places: a reply is a place the writer has not read, as before
const REPLY_PLACE = /^(arg|ctor)(\d+)((?:\.[A-Za-z_$][\w$]*|\.\d+|\[\d+\]|\(\)#\d+)*)$/;
const REPLY_DRIVE_PLACE = /^drive(#\d+)\.(?:call\d+\.)?arg(\d+)((?:\.[A-Za-z_$][\w$]*|\.\d+|\[\d+\]|\(\)#\d+)*)$/;
const CALLED = Symbol('called'), PLACE_SEGMENT = /\.([A-Za-z_$][\w$]*)|\.(\d+)|\[(\d+)\]|(\(\)#\d+)/y;
function placeSegments(rest) {
  const out = []; PLACE_SEGMENT.lastIndex = 0;
  while (PLACE_SEGMENT.lastIndex < rest.length) { const m = PLACE_SEGMENT.exec(rest); if (!m) return null; out.push(m[4] ? CALLED : m[1] ?? Number(m[2] ?? m[3])); }
  return out;
}
function replySpecOf(spec, defs, d = 0) {
  if (!spec || d > 12) return null;
  if (spec.kind === 'ref') return replySpecOf(defs?.[spec.key], defs, d + 1);
  if (spec.all || (spec.kind === 'opaque' && !spec.narrowed)) return ANY;
  if (spec.kind === 'union') { const xs = spec.options.map((o) => replySpecOf(o, defs, d + 1)).filter(Boolean); return xs.length ? (xs.length === 1 ? xs[0] : { kind: 'union', options: xs }) : null; }
  const r = (spec.kind === 'method' || spec.kind === 'function') && spec.returns ? spec.returns : null;
  return r?.kind === 'promise' ? r.of ?? null : r;
}
// the member that is called next: a service's method keeps its declared return (memberSpecOf reads it as a bare function)
function calleeSpecOf(spec, seg, defs, d = 0) {
  if (!spec || d > 12) return null;
  if (spec.kind === 'ref') return calleeSpecOf(defs?.[spec.key], seg, defs, d + 1);
  if (spec.kind === 'union' && !spec.all) { const xs = spec.options.map((o) => calleeSpecOf(o, seg, defs, d + 1)).filter(Boolean); return xs.length ? (xs.length === 1 ? xs[0] : { kind: 'union', options: xs }) : null; }
  if (spec.kind === 'service' && typeof seg === 'string' && spec.members?.[seg]?.kind === 'method') return spec.members[seg];
  return memberSpecOf(spec, seg, defs, d);
}
// the type at the end of a place's segments below `sp` (members, elements, replies), or the first one not read (`no`)
function placeSpec(sp, segs, defs) {
  for (let i = 0; i < segs.length; i++) { const sg = segs[i], up = sp, upKind = () => (up.kind === 'ref' ? defs?.[up.key]?.kind ?? 'ref' : up.kind);
    if (sg === CALLED) { sp = replySpecOf(sp, defs); if (!sp) return { no: `the reply of a ${upKind()}` }; continue; }
    sp = segs[i + 1] === CALLED ? calleeSpecOf(sp, sg, defs) : memberSpecOf(sp, sg, defs); if (!sp) return { no: `member ${sg} of a ${upKind()}` }; }
  return { sp };
}
// (design/reply-places.md part 2) `module:<specifier>.<member>()#k...`: below the reply of a function of a module the
// unit's file imports (spec.mjs `imports`: the types fake.mjs answers the module's calls by); the longest specifier that
// fits. A place with no reply (a member of the module itself) and a module the file does not import are not read here
function importedPlace(p, imports) {
  if (!p.startsWith('module:')) return null;
  const rest = p.slice(7); let best = null;
  for (const k of Object.keys(imports)) if (rest.startsWith(`${k}.`) && (best === null || k.length > best.length)) best = k;
  const segs = best === null ? null : placeSegments(rest.slice(best.length));
  return segs && segs.includes(CALLED) ? { spec: imports[best], segs } : null;
}
function memberSpecOf(spec, seg, defs, d = 0) {
  if (!spec || d > 12) return null;
  if (spec.kind === 'ref') return memberSpecOf(defs?.[spec.key], seg, defs, d + 1);
  if (spec.all || (spec.kind === 'opaque' && !spec.narrowed)) return ANY;
  if (spec.kind === 'union') { const xs = spec.options.map((o) => memberSpecOf(o, seg, defs, d + 1)).filter(Boolean); return xs.length ? (xs.length === 1 ? xs[0] : { kind: 'union', options: xs }) : null; } // the literal is a value of the options that hold the member
  if (typeof seg === 'number') return spec.kind === 'array' ? spec.of : spec.kind === 'tuple' ? spec.items[seg] ?? null : spec.kind === 'dict' ? spec.value : null;
  if (spec.kind === 'record') return spec.fields?.[seg]?.spec ?? (spec.refined ? ANY : null);
  if (spec.kind === 'service') { const m = spec.members?.[seg]; return m ? (m.kind === 'field' ? m.spec : { kind: 'function' }) : spec.open ? ANY : null; }
  if (spec.kind === 'dict') return spec.value;
  return null;
}
function admitsLiteral(spec, shape, defs, d = 0) {
  if (!spec || d > 12) return false;
  if (spec.kind === 'ref') return admitsLiteral(defs?.[spec.key], shape, defs, d + 1);
  if (spec.all || (spec.kind === 'opaque' && !spec.narrowed)) return true;
  if (spec.kind === 'union') return spec.options.some((o) => admitsLiteral(o, shape, defs, d + 1));
  return shape === 'list' ? spec.kind === 'array' || spec.kind === 'tuple' : ['record', 'service', 'dict'].includes(spec.kind);
}
// (design/member-holds.md) what a `this.<field>` holds change names, as the test states it: one of the call's arguments
// (`in:[k]`), or (the lead, "A held value the test names") a primitive literal (`lit:<json>`: a text, a number, a
// boolean, null, what a lookup compares by value) or a handle the test restates (its path: the name of the literal the
// test declares for it). A deeper place of an argument and a handle the test does not restate are applied in lean's runs
// and not written. LEAN_BREAK=member-holds-stated: an argument alone, as before
// (design/held-values.md) A search change `this.<field>` holds `<ref>` makes the receiver's own collection hold one of the
// run's objects; a Map or a WeakMap with no value of its own maps it to lean's handle `this.<field>[held]` (fake.mjs
// holdIn). The unit then works through that value (a nested collection's lookup, a store's call). The rule: that handle
// is one more handle the test restates as the literal of the reads the case made of it (worldOf `made`, inputsOf), the
// collection takes it after the receiver is built, and a drive's argument the change names is that collection's key: a
// handle by its literal's name, a plain object declared once and handed to the drive by that name. Before, every request
// below the value was one no stub answers, and a drive's case never stated the holding at all.
// LEAN_BREAK=held-values: none of it, as before
// (design/spied-answers.md) a callback the test spies on (a function the unit's handed-out function was driven with)
// answered, in lean's run, with a handle of lean's world: the spy returns the literal of the reads the case made of that
// handle, as a handle any world call answered is restated (worldOf `made`, inputsOf). Before, a read below it was a
// request no stub answers, and the spy's answer printed a value of the world. LEAN_BREAK=spied-answers: as before
function spiedAnswers(c, spied) {
  if (broken('spied-answers') || !spied?.size) return [];
  const out = [];
  for (const a of c.world?.answers ?? []) {
    if (a.op !== 'call' || !spied.has(a.path) || !a.path.startsWith('drive#')) continue; // a callback a drive was handed only: the unit's own argument callbacks keep their rule (tests/new-unit-test.mjs pins a handed-out function that asks the world)
    const v = a.shown?.returns; const h = v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 && typeof v.$fake === 'string' ? v.$fake : null;
    if (h && h.startsWith(`${a.path}(`) && !out.includes(h)) out.push(h);
  }
  return out;
}
const HELD_DRIVE_REF = /^drive(#\d+)(?:\.call(\d+))?\.arg(\d+)$/;
function heldChangesOf(c) {
  if (broken('held-values')) return [];
  const chs = c.recipe?.changes ?? c.heldChanges ?? [];
  return chs.filter((ch) => ch.op === 'world' && ch.at?.[1] === 'this' && ch.at.length === 3 && typeof ch.at[2] === 'string' && /^[A-Za-z_$][\w$]*$/.test(ch.at[2]) && typeof ch.value === 'string' && ch.value.startsWith('\u0000holds:')).map((ch) => ({ field: ch.at[2], ref: ch.value.slice('\u0000holds:'.length), value: `this.${ch.at[2]}[held]` }));
}
// the held values a case's requests reach (a request at a path below one): the handles the stubs gate restates
function heldValuesAsked(c, w) {
  const out = [];
  for (const h of heldChangesOf(c)) if (!out.includes(h.value) && (w?.answers ?? []).some((a) => typeof a.path === 'string' && BELOW.some((x) => a.path.startsWith(`${h.value}${x}`)))) out.push(h.value);
  return out;
}
// the expression of the value the test gives the collection: the held handle's literal when the stubs gate restated it
const heldValueExpr = (c, field) => (!broken('held-values') && (c.made ?? []).includes(`this.${field}[held]`) ? inputName(`this.${field}[held]`) : 'undefined');
// the statement that makes the receiver's collection hold the key: with the held value's literal, else member-holds' own text
const holdingLine = (a, field, key, value) => (value === 'undefined'
  ? `((c${a}, x${a}) => { if (c instanceof Set || c instanceof WeakSet) c.add(x); else if (c instanceof Map || c instanceof WeakMap) { if (!c.has(x)) c.set(x, undefined); } else if (Array.isArray(c) && !c.includes(x)) c.push(x); })(self.${field}, ${key});`
  : `((c${a}, x${a}, v${a}) => { if (c instanceof Set || c instanceof WeakSet) c.add(x); else if (c instanceof Map || c instanceof WeakMap) { if (!c.has(x)) c.set(x, v); } else if (Array.isArray(c) && !c.includes(x)) c.push(x); })(self.${field}, ${key}, ${value});`);
// a drive's case: the holdings its changes name at a drive's argument, each after the receiver is built
function heldDriveLines(c, shared, src, typed) {
  if (broken('held-values')) return [];
  const lines = [], a = typed ? ': any' : '', handles = driveArgHandles(c.drives);
  shared.heldArgs ??= new Map();
  for (const h of heldChangesOf(c)) {
    const m = HELD_DRIVE_REF.exec(h.ref); if (!m) continue;
    const d = (c.drives ?? []).find((x) => x.$fn === m[1]); if (!d) continue;
    const j = m[2] === undefined ? 0 : Number(m[2]), i = Number(m[3]);
    const args = j === 0 ? d.args : d.again?.[j - 1]?.args; if (!Array.isArray(args) || i >= args.length) continue;
    let key;
    if (handles.includes(h.ref)) key = inputName(h.ref);
    else {
      const v = args[i]; if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).some((k) => k.startsWith('$'))) continue;
      key = shared.heldArgs.get(h.ref) ?? `held_${h.ref.replace(/[^\w$]+/g, '_')}`;
      if (!shared.heldArgs.has(h.ref)) { shared.defs.push(`const ${key} = ${src(inputArgs(v, [...handles, ...(c.made ?? [])]))};`); shared.heldArgs.set(h.ref, key); }
    }
    lines.push(holdingLine(a, h.field, key, heldValueExpr(c, h.field)));
  }
  return lines;
}
// the name a drive's form is handed at an argument a holding declared (heldDriveLines), or null
function heldArgAt(shared, fn, f, ai) {
  if (!shared.heldArgs?.size) return null;
  const kind = f.route?.[2], j = f.route?.[3], arg = f.args[ai];
  if (arg && typeof arg === 'object' && Object.hasOwn(arg, '$undefined')) return null;
  const name = shared.heldArgs.get(kind === 'again' ? `drive${fn}.call${j + 1}.arg${ai}` : `drive${fn}.arg${ai}`);
  return name ? { $input: name } : null;
}
export function heldRefOf(field, ref, nArgs, exprs = null) {
  if (ref.startsWith('in:')) { let at = null; try { at = JSON.parse(ref.slice(3)); } catch { return null; } return Array.isArray(at) && at.length === 1 && Number.isInteger(at[0]) && at[0] < nArgs ? { field, at } : null; }
  if (broken('member-holds-stated')) return null;
  if (ref.startsWith('lit:')) { let v; try { v = JSON.parse(ref.slice(4)); } catch { return null; } return v === null || ['string', 'number', 'boolean'].includes(typeof v) ? { field, expr: JSON.stringify(v) } : null; }
  const e = exprs?.get?.(ref); return typeof e === 'string' && e ? { field, expr: e } : null;
}
// the first restated object literal whose place does not admit it (its path and why), or null
export function literalPlaceRefused(c, declared, imports = null) {
  if (broken('hs-coerced-handles-redraw-types')) return null;
  const decl = c.via && !broken('new-test-through-cases') ? c.via.spec?.declared : declared;
  const mods = broken('reply-places') ? null : (c.via && !broken('new-test-through-cases') ? c.via.spec?.imports : imports) ?? null; // (design/reply-places.md part 2) the modules the unit's file imports, typed
  for (const [p, shape] of c.restatedObjects ?? []) {
    if (shape === 'primitive') continue; // lean's own answer to its coercion
    if (p === 'this' || p.startsWith('this.')) continue; // the receiver the test builds: an object of its fields
    // (design/redraw-open-places.md) the answer of a spied callback (`<callback>#fn()#k`) is read as the call it is
    // (`<callback>()#k`): a declared return type is checked as today; where nothing readable constrains the place (no
    // declaration reached it, or a drive that declares no parameters) it admits the literal as an untyped place does,
    // and the re-drawn case is still judged by its literal run. LEAN_BREAK=redraw-open-places: refused, as before
    const open = !broken('redraw-open-places'), spiedAt = open && /#fn\(\)#\d+/.test(p), q = spiedAt ? p.replace(/#fn\(\)#/g, '()#') : p;
    const replies = !broken('reply-places'), m = (replies ? REPLY_PLACE : PLACE).exec(q), dm = m ? null : (replies ? REPLY_DRIVE_PLACE : DRIVE_PLACE).exec(q);
    const im = !m && !dm && mods ? importedPlace(q, mods) : null;
    if (!m && !dm && !im) { if (spiedAt) continue; return `${p}: a handle whose place's type the writer has not read`; }
    if (im) { const w = placeSpec(im.spec, im.segs, decl?.defs); if (w.no) { if (spiedAt) continue; return `${p}: a handle whose place's type the writer has not read (${w.no})`; } if (!admitsLiteral(w.sp, shape, decl?.defs)) return `${p}: restated as ${shape === 'list' ? 'a list' : 'an object'} where its declared type (${w.sp.kind}) admits none`; continue; }
    // a drive's argument: the handed-out function's declared parameter (handedBody, as driveAdmitted judged it)
    const dp = dm ? c.drivePlaces?.get(dm[1]) : null, k = Number((m ?? dm)[2]);
    const d = dm ? (dp ? { params: dp.params, defs: dp.defs } : null) : m[1] === 'arg' ? decl : c.receiver?.declared;
    const at = d?.params ? (d.params[k] ?? d.params.find((x) => x.rest) ?? null) : null;
    let sp = at ? (dm ? at.admits ?? at.spec : at.spec) ?? null : null;
    if (sp && at.rest) sp = sp.kind === 'array' ? sp.of : sp.kind === 'tuple' ? sp.items[k - d.params.indexOf(at)] ?? null : sp.all || sp.kind === 'opaque' ? ANY : null;
    if (!sp && dm && d?.params?.open && k >= d.params.length) sp = ANY; // (lane hs-fn-drive) past the declaration of a value typed Function or any
    const m3 = (m ?? dm)[3];
    if (!sp) { if (open && (spiedAt || (dm && !dp))) continue; return `${p}: a handle whose place's type the writer has not read (${dm && !dp ? 'no declared parameters of the drive' : `parameter ${k} undeclared`})`; }
    const segs = m3 ? (replies ? placeSegments(m3) : segmentsOf(m3)) ?? [] : [];
    { const w = placeSpec(sp, segs, d?.defs); if (w.no) { if (spiedAt) continue; return `${p}: a handle whose place's type the writer has not read (${w.no})`; } sp = w.sp; } // (design/reply-places.md)
    if (!admitsLiteral(sp, shape, d?.defs)) return `${p}: restated as ${shape === 'list' ? 'a list' : 'an object'} where its declared type (${sp.kind}) admits none`;
  }
  return null;
}
const redrawnAt = (c, route) => !!c.redrawn?.some((x) => x.route === JSON.stringify(route));
// (lane hs-builder-callbacks, design/hs-builder-callbacks.md) a drive's call whose value holds an instance of a class
// (new-unit.mjs drivesOf `instances`): the runners' toStrictEqual compares each object's class, and the literal the test
// states is a plain object, so such a value is stated by toEqual (undefined members ignored), never by toStrictEqual,
// which no run of it passes. LEAN_BREAK=hs-builder-instances: toStrictEqual wherever the value holds undefined, as before
const instanceAt = (c, route) => { if (route?.[0] !== 'drive') return false; const dv = c.drives?.[route[1]]; const at = route[2] === 'first' ? 0 : route[2] === 'again' ? route[3] + 1 : -1; return at >= 0 && !!dv?.instances?.[at]; };
const routeText = (route) => (route[0] === 'outcome' ? 'outcome' : `drive ${route[1]} ${route[2] === 'first' ? 'call' : `${route[2]} ${route[3]}`}`);
// the run's value as the case states it: a function where the value it replaces held one of lean's handed-out functions
// at the same place is that handle (asserted a function, its drives reached through it); any other function is the run's
// own (`$fn: 'run'`), which prints no source
// (lane hs-stable-assertions, design/hs-stable-assertions.md, shape B) `typed`: a place of the run's value that prints no
// source (a function the run made or the test's own spy echoed back, a value cut by render's depth bound, a cycle) is
// asserted by its type (`expect.any(Function)`, `expect.any(Object)`), so the leaves the literals fixed around it (its
// scalars, keys and lengths) are still asserted; before, one such place ended the re-draw and the case was dropped
// (lane h34-ownacts round 3, design/redraw-own-fields.md) `own`: the value is asserted by toEqual, which compares own
// enumerable keys and never the object's type, so a rendered instance (fake.mjs render: its own fields and `$proto`, the
// data its prototype carries) is restated by its own fields; before, `$proto` was printed as a field the value never has,
// and every round failed the same way. LEAN_BREAK=redraw-own-fields: `$proto` stays, as before
function redrawnValue(was, now, depth = 0, typed = false, own = false) {
  if (!now || typeof now !== 'object' || depth > 12) return now;
  if (own && !Array.isArray(now) && Object.hasOwn(now, '$proto') && !Object.keys(now).some((k) => k !== '$proto' && k.startsWith('$'))) { const { $proto, ...fields } = now; now = fields; }
  if (typeof now.$fn === 'string') return handled(was) ? was : typed ? { $any: 'Function' } : { $fn: 'run' };
  if (typed && (Object.hasOwn(now, '$deep') || Object.hasOwn(now, '$cycle'))) return { $any: 'Object' };
  const plain = (x) => !!x && typeof x === 'object' && !Object.keys(x).some((k) => k.startsWith('$'));
  if (Array.isArray(now)) return now.map((x, i) => redrawnValue(Array.isArray(was) ? was[i] : undefined, x, depth + 1, typed, own));
  if (!plain(now)) return now; // a tagged leaf ($date, $map, $error, ...) as rendered
  return Object.fromEntries(Object.entries(now).map(([k, x]) => [k, redrawnValue(plain(was) && !Array.isArray(was) ? was[k] : undefined, x, depth + 1, typed, own)]));
}
// (lane hs-stable-assertions, shape A) `was` with each leaf where `now` differs asserted by its type: null when they differ
// in no leaf, or in shape (a key, a length, a tag, a type), which no type assertion makes equal
function typedLeaves(was, now, depth = 0) {
  let typed = 0;
  const walk = (a, b, d) => {
    if (JSON.stringify(a) === JSON.stringify(b)) return a;
    if (d > 12) return undefined;
    const kind = (x) => (x === null ? 'null' : Array.isArray(x) ? 'array' : typeof x);
    if (kind(a) !== kind(b)) return undefined;
    if (['number', 'string', 'boolean'].includes(typeof a)) { typed++; return { $any: typeof a === 'number' ? 'Number' : typeof a === 'string' ? 'String' : 'Boolean' }; }
    if (kind(a) === 'array') { if (a.length !== b.length) return undefined; const out = a.map((x, i) => walk(x, b[i], d + 1)); return out.includes(undefined) ? undefined : out; }
    if (kind(a) !== 'object' || Object.keys(a).some((k) => k.startsWith('$')) || Object.keys(b).some((k) => k.startsWith('$'))) return undefined;
    const ka = Object.keys(a).sort(), kb = Object.keys(b).sort(); if (JSON.stringify(ka) !== JSON.stringify(kb)) return undefined;
    const out = {}; for (const k of Object.keys(a)) { const x = walk(a[k], b[k], d + 1); if (x === undefined) return undefined; out[k] = x; } return out;
  };
  const out = walk(was, now, depth);
  return out === undefined || !typed ? null : out;
}
// the first place two rendered values differ, for the record
function firstDifference(a, b, at = '') {
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  if (same(a, b)) return null;
  const walkable = (x) => !!x && typeof x === 'object' && !Object.keys(x).some((k) => k.startsWith('$'));
  if (walkable(a) && walkable(b) && Array.isArray(a) === Array.isArray(b)) {
    for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])]) { const d = firstDifference(a[k], b[k], Array.isArray(a) ? `${at}[${k}]` : `${at}.${k}`); if (d) return d; }
  }
  const shown = (x) => (x === undefined ? 'absent' : String(JSON.stringify(x)).slice(0, 80));
  return { where: at || '(the value)', was: shown(a), now: shown(b) };
}

// ----- the mutants: one edit per site of the unit (mutate.mjs), each compiled from its text beside the candidate, each
// case replayed against it from the same seed (as the parameter trials replay a base); a mutant is killed when the case's
// outcome differs, when the mutant asks the world where the unit did not, or when it runs out of its bound. Each mutant
// stops at its first killer. No type check of a mutant here (a child under the permission model writes no file; the
// bench's planted mutants are type-checked at their making). LEAN_BREAK=new-test-mutants: no mutant planted
// (lane hs-literal-redraw) `literal`: a literal case's mutant judged by its test's run against the mutant (writeRoute
// literalRun), never by a replay on lean's handles, whose outcome the case no longer asserts
// (lane m-speed, design/verdict-first.md) the unit's CPU share of the run's budget (pr.mjs: what is left over the units not
// begun), from the unit's start: the mutant loop takes at most what the verdict's work (the draws, the reach, the test and
// its runner check) left of it, never more than KILL_MS. A unit with nothing left keeps its verdict and its test, its
// mutants not scored. The survivor search spends what the loop leaves (its clock). No share (a unit run alone, a run
// with no CPU budget, LEAN_BREAK=verdict-first): KILL_MS, as before
let unitShare = null;
export function setUnitShare(seconds) { unitShare = seconds == null || broken('verdict-first') ? null : { ms: seconds * 1000, start: cpuMs() }; }
const killBound = () => (unitShare === null ? KILL_MS : Math.min(KILL_MS, Math.max(0, unitShare.ms - (cpuMs() - unitShare.start))));
// (lane m-hard-ask, design/new-unit-installed.md) the mutant loop's clock: with `loadsApart` the bound counts the CPU time
// outside the module loads the replays make (a mutant's fresh environment loads the graph again: load time, not the
// mutant's run); the unit's share bounds the whole, loads included. Exported for tests/mutant-loop-clock.mjs, which drives
// it with loads of a fixed CPU cost and a lowered bound
export function mutantLoopClock(clock, bound, { loadsApart = true, share = null } = {}) {
  let loadMs = 0;
  const timedLoad = (load) => (loadsApart ? async (...a) => { const t = cpuMs(); try { return await load(...a); } finally { loadMs += cpuMs() - t; } } : load);
  const over = () => { if (!loadsApart) return clock.over(); if (share !== null && cpuMs() - share.start > share.ms) return 'bound'; if (clock.spent() - loadMs > bound) return 'bound'; const o = clock.over(); return o === 'wall guard' ? o : null; };
  return { timedLoad, over, loadMs: () => loadMs };
}
async function killsOf({ candidate, unit, spec, cases, seed, ms, load, project, handedParams = null, scripted = false, literal = null }) {
  if (broken('new-test-mutants') || !load) return null;
  const bound = killBound(); if (bound <= 0) return { planted: [], budget: `mutants not scored: budget (the unit's share of ${Math.round(unitShare.ms / 1000)} s CPU was spent before its mutants)` };
  const hard = !broken('hs-hard-new-tests-kinds'); // (lane hs-hard-new-tests) every operator lean has: a bound, a conversion, an order of effects, a dropped cleanup
  let sites, read; try { read = sitesOf(candidate, unit, { project: project ?? false, hard, instanceFields: cases.some(c => c.receiver?.localZeroBase), callbackBodies: cases.some(c => indexedDrives(c).length) }); sites = read.sites; } catch (e) { return { error: `the mutation sites could not be read: ${String(e?.message ?? e).slice(0, 160)}` }; }
  const order = [], seenKind = new Set();
  sites.forEach((s, k) => { if (!seenKind.has(s.kind)) { seenKind.add(s.kind); order.push(k); } });
  sites.forEach((s, k) => { if (!order.includes(k) && order.length < MUTANTS) order.push(k); });
  const ext = path.extname(candidate) || '.ts', dir = path.dirname(path.resolve(candidate));
  const planted = [], clock = clockBound(bound);
  // (lane m-hard-ask, design/new-unit-installed.md) a mutant's fresh environment loads the module graph again, the
  // packages read from the install and the repository's workspace sources included: that is load time, not the mutant's
  // own run, so the loop's bound counts the CPU time outside those loads. The unit's share (batch 7) still bounds the
  // unit as a whole, loads included. LEAN_BREAK=new-unit-installed: the loads count, as before
  const loop = mutantLoopClock(clock, bound, { loadsApart: realGraph(), share: unitShare });
  const timedLoad = loop.timedLoad(load), overOf = loop.over;
  let budget = null;
  for (const k of order.slice(0, MUTANTS)) {
    const over = overOf(); if (over) { budget = `stopped after ${planted.length} of ${Math.min(order.length, MUTANTS)} mutants at ${over === 'bound' ? (bound < KILL_MS ? `the unit's share (${Math.round(bound / 1000)} s left of ${Math.round(unitShare.ms / 1000)} s): mutants not scored: budget` : `${KILL_MS / 1000} s`) : 'the wall guard'}`; break; }
    const m = mutate(candidate, unit, k, { project: project ?? false, typecheck: false, hard, read }); // (lane hs-pre-unit) the sites read above, not read again per mutant (exec/mutate.mjs)
    if (!m) continue;
    const virtual = path.join(dir, `.lean_mutant_${process.pid}_${unit.replace(/[^\w$]+/g, '_')}_${k}${ext}`);
    setVirtual(virtual, m.source); registerSide(virtual, candidate); // (lane w9g11) the mutant's copy stands for the candidate within its own graph
    const entry = { k, kind: m.site.kind, lines: m.site.lines, was: String(m.site.was ?? '').slice(0, 40), killer: null };
    for (const c of cases) {
      const r = c.literal && literal ? await literal(virtual, c) : await replayCase(virtual, c, { spec, seed, ms, load: timedLoad, handedParams, scripted });
      if (r?.load) { entry.load = r.load; break; }
      if (r) { entry.killer = c.i; entry.how = r.how; if (r.differs) entry.differs = r.differs; break; } // TEMP aid h33 differs
    }
    Object.defineProperty(entry, 'span', {value:[m.site.start, m.site.end]});
    if (m.site.callbackBody) Object.defineProperty(entry, 'callbackBody', { value: m.site.callbackBody });
    Object.defineProperty(entry, 'virtual', { value: virtual, enumerable: false }); // (lane hs-survivor-search) a survivor's text, searched against
    planted.push(entry);
  }
  const out = { planted, ...(budget ? { budget } : {}) }; Object.defineProperty(out, 'clock', { value: clock, enumerable: false }); if (bound < KILL_MS) Object.defineProperty(out, 'shareMs', { value: unitShare.ms, enumerable: false }); // (verdict-first) the loop's clock was the unit's share // (lane hs-survivor-search) the loop's bound, the survivor search spends what it leaves
  return out;
}

// ----- the cases kept: the ones that complete a statement no kept case completed, then one per distinct outcome -----
// (lane hs-writer-route-fallback) `from`: the cases a test already held, kept first; `extras` false: no case joins for a
// distinct error alone (a case dropped from a test is replaced only where the statements or a mutant need one)
export function selectCases(usable, statements, kills = null, { from = [], extras = true } = {}) {
  const kept = [], have = new Set();
  const byIndex = new Map(usable.map((c) => [c.i, c]));
  const add = (c) => { if (c && !kept.includes(c) && kept.length < CASES) { kept.push(c); for (const t of c.reached ?? []) have.add(t); } };
  for (const c of from) if (usable.includes(c)) add(c);
  // the statements, each by the first case completing it; (lane hs-literal-redraw) a case that holds on lean's outcome before
  // one re-drawn on its literals (a literal case joins for the statements no other case completes)
  for (const c of [...usable.filter((x) => !x.literal), ...usable.filter((x) => x.literal)]) if ((c.reached ?? []).some((t) => !have.has(t))) add(c);
  for (const m of kills?.planted ?? []) if (m.killer !== null) add(byIndex.get(m.killer)); // each killed mutant by its first killer
  // one case per distinct error: its class and its message with the case's own strings and every number templated
  const errorKey = (c) => { if (c.thrownMade) return `new ${c.thrownMade.path}`; const e = c.outcome.threw; let m = e && typeof e === 'object' ? String(e.message ?? '') : String(e ?? ''); for (const a of c.args) if (typeof a === 'string' && a.length) m = m.split(a).join('<q>'); return `${e && typeof e === 'object' ? e.$error ?? '' : typeof e}:${m.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '<q>').replace(/-?\d+(?:\.\d+)?/g, '<n>')}`; };
  const errors = new Set(kept.filter((c) => Object.hasOwn(c.outcome, 'threw')).map(errorKey));
  let extra = 0;
  for (const c of extras ? usable : []) { if (!Object.hasOwn(c.outcome, 'threw') || extra >= 3) continue; const e = errorKey(c); if (!errors.has(e)) { errors.add(e); add(c); extra++; } }
  if (!kept.length && usable.length) add(usable[0]);
  // (lane hs-hard-new-tests, design/hs-hard-new-tests.md) a case the survivor search found (it tells apart a mutant no drawn
  // case told apart: a bound, a conversion, an order the draws did not hold) leads the test, where a reader, and a comment's
  // excerpt of the text, sees it first. LEAN_BREAK=hs-hard-new-tests-lead: the draws' order alone, as before
  const lead = (c) => (c.i >= SURVIVOR_INDEX && !broken('hs-hard-new-tests-lead') ? 0 : 1);
  return kept.sort((a, b) => lead(a) - lead(b) || a.i - b.i);
}

// the mutants as the record carries them: planted, killed, per kind, and the loads or bounds that stopped a mutant
// (lane hs-survivor-search) `searched`: the survivors' search, what it told apart and by which move
// Score the emitted test on each planted change. Only a run that selected a
// case tells whether the written text caught that change. Keep the original
// run count as well, since it supplies the existing confirmation-stop wording.
export async function confirmWrittenChanges(planted, over, check) {
  let confirmed = 0, ran = 0, stop = null; const per = [];
  for (const m of planted) {
    if (!m.virtual) { per.push('no text'); continue; }
    if (!stop && over()) stop = `the mutant loop's bound: ${ran} of ${planted.length} changes run against the text`;
    if (stop) { per.push('not run'); continue; }
    let r; try { r = await check(m.virtual, m); } catch (e) { per.push(`the text could not be run: ${String(e?.message ?? e).slice(0, 80)}`); continue; }
    ran++;
    if (!r.s.selected) { per.push('the text selected nothing against the change'); continue; }
    const failed = r.s.passed < r.s.selected; if (failed) confirmed++; per.push(failed);
  }
  return { ran, confirmed, stop, per, ...(!broken('written-score') ? { written: writtenScore(per, confirmed, stop) } : {}) };
}

function writtenScore(per, confirmed, stop) {
  const evaluated = per.filter(value => typeof value === 'boolean').length;
  const words = !evaluated ? (stop ? 'not evaluated: time' : 'not evaluated') :
    !confirmed ? 'caught none' : 'caught changes';
  return { ran: evaluated, caught: confirmed, words };
}

function mutantsOf(kills, searched = null) {
  if (!kills) return null;
  if (kills.error) return { error: kills.error };
  const kinds = {};
  for (const m of kills.planted) { const e = (kinds[m.kind] ??= { planted: 0, killed: 0 }); e.planted++; if (m.killer !== null) e.killed++; }
  const killedN = kills.planted.filter((m) => m.killer !== null).length;
  // (design/written-kills.md) why nothing was killed: no site, the budget, or every planted change survived. LEAN_BREAK=written-none
  const none = broken('written-none') ? null : !kills.planted.length ? (kills.budget ? 'budget' : 'no site') : killedN === 0 ? 'survived' : null;
  return { planted: kills.planted.length, killed: killedN, ...(none ? { none } : {}), kinds, typechecked: false, ...(kills.budget ? { budget: kills.budget } : {}), ...(searched ? { searched } : {}), sites: kills.planted.map((m) => ({ kind: m.kind, lines: m.lines, was: m.was, ...(m.killer !== null ? { killer: m.killer, how: m.how } : {}), ...(m.differs ? { differs: m.differs } : {}), ...(m.load ? { load: m.load } : {}) })) }; // TEMP aid h33 differs
}

// (lane w9al) the specifiers the candidate's file imports, each with the names it imports from it (a package mock holds them all)
function importsOf(candidate) {
  const out = new Map();
  let sf; try { sf = ts.createSourceFile(candidate, fs.readFileSync(candidate, 'utf8'), ts.ScriptTarget.Latest, true); } catch { return out; }
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || st.importClause?.isTypeOnly) continue;
    const names = out.get(st.moduleSpecifier.text) ?? new Set(); out.set(st.moduleSpecifier.text, names);
    const nb = st.importClause?.namedBindings;
    if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) if (!el.isTypeOnly) names.add((el.propertyName ?? el.name).text);
  }
  return out;
}

// ----- (lane w9dq, design/w9dq-export-test.md) a unit no export names and no caller completes: tested under an export the proposal adds -----
// the one-line edits that export a top-level declaration of `unit`: `export ` inserted before each declaration statement of
// the name (an overloaded function has several), each with the line's text as it reads now (the checker verifies it before
// it inserts); none when the unit is not a top-level declaration, is already exported or declared, shares its statement with
// another name, or the file is a CommonJS module (an `export` keyword would not parse as its runner reads it)
export function exportEdits(reading, candidate, unit) {
  try {
    let sf = reading?.sf; if (!sf) sf = ts.createSourceFile(candidate, fs.readFileSync(candidate, 'utf8'), ts.ScriptTarget.Latest, true);
    if (unit.includes('.') || /\.cjs$/.test(candidate)) return [];
    const mods = (st) => (ts.canHaveModifiers(st) ? ts.getModifiers(st) ?? [] : []);
    const esm = sf.statements.some((st) => ts.isImportDeclaration(st) || ts.isExportDeclaration(st) || ts.isExportAssignment(st) || mods(st).some((m) => m.kind === ts.SyntaxKind.ExportKeyword));
    if (!esm && /\b(module\.exports|exports\.[A-Za-z_$][\w$]*\s*=|require\()/.test(sf.text)) return [];
    const decls = sf.statements.filter((st) => (ts.isFunctionDeclaration(st) && st.name?.text === unit) || (ts.isClassDeclaration(st) && st.name?.text === unit)
      || (ts.isVariableStatement(st) && st.declarationList.declarations.some((d) => ts.isIdentifier(d.name) && d.name.text === unit)));
    if (!decls.length) return [];
    if (decls.some((st) => mods(st).some((m) => m.kind === ts.SyntaxKind.ExportKeyword || m.kind === ts.SyntaxKind.DeclareKeyword))) return [];
    if (decls.some((st) => ts.isVariableStatement(st) && st.declarationList.declarations.length > 1)) return [];
    const text = sf.text.split('\n');
    return decls.map((st) => { const { line, character } = sf.getLineAndCharacterOfPosition(st.getStart(sf)); return { line: line + 1, column: character + 1, insert: 'export ', line_text: text[line] }; });
  } catch { return []; }
}
// the edits applied to a source text: each line must read as the edit recorded it
export function applyExport(source, edits) {
  const lines = source.split('\n');
  for (const e of [...edits].sort((a, b) => b.line - a.line || b.column - a.column)) {
    const k = e.line - 1;
    if (!(k in lines)) throw new Error(`export edit at line ${e.line}: the file has ${lines.length} lines`);
    if (lines[k] !== e.line_text) throw new Error(`export edit at line ${e.line}: the line reads otherwise`);
    lines[k] = lines[k].slice(0, e.column - 1) + e.insert + lines[k].slice(e.column - 1);
  }
  return lines.join('\n');
}
// a virtual sibling of the candidate holding the export edits, for lean's runner model (new-tests.mjs runTests)
function exportedSibling(candidate, proposal, against) {
  const abs = path.resolve(against ?? candidate), ext = path.extname(abs) || '.ts';
  const source = sourceText(abs);
  let edits = proposal.edits;
  if (against) {
    // A mutation can change the body on the declaration's own line. Locate the
    // same export insertion in that text, preserving every byte of the mutation.
    const sf = ts.createSourceFile(abs, source, ts.ScriptTarget.Latest, true);
    edits = exportEdits({ sf }, candidate, proposal.name);
    if (edits.length !== proposal.edits.length || edits.some((e, i) =>
      e.line !== proposal.edits[i].line || e.column !== proposal.edits[i].column || e.insert !== proposal.edits[i].insert))
      throw new Error('the planted change does not retain the proposed export position');
  }
  const virtual = path.join(path.dirname(abs), `.lean_export_${process.pid}_${path.basename(abs, ext)}_${proposal.name}${ext}`);
  setVirtual(virtual, applyExport(source, edits));
  registerSide(virtual, candidate);
  return virtual;
}

// ----- (lane w9be, design/w9be-unexported-helpers.md) a unit no export names, tested through the exported units that call it -----
export const CALLERS = 4; // the exported callers drawn at most, the direct callers first (design/constants.md)
// the holders of the file's top level that may call the unit: its functions and bindings by name, its classes' members as
// `Class.member` (a member the runner cannot call by name: the member limit). A holder calls the unit when its body names
// it, or names an unexported holder that does (the transitive reach of the file's own bindings). The callers are the
// exported holders of that reach, nearest first; which of them complete the unit's statements is the draws' to say
export function callersOf(sf, unit, exportOf) {
  const holders = [];
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name && st.body) holders.push({ name: st.name.text, node: st });
    else if (ts.isVariableStatement(st)) { for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) holders.push({ name: d.name.text, node: d.initializer }); }
    else if (ts.isClassDeclaration(st) && st.name) for (const m of st.members) {
      const prop = m.name && (ts.isIdentifier(m.name) || ts.isPrivateIdentifier(m.name) || ts.isStringLiteral(m.name)) ? m.name.text : null;
      // (lane w9bj) a member by its unit's name (common.mjs classMethodUnits: an accessor is `get_<field>`/`set_<field>`)
      const key = ts.isConstructorDeclaration(m) ? 'constructor' : prop && ts.isGetAccessorDeclaration(m) ? `get_${prop}` : prop && ts.isSetAccessorDeclaration(m) ? `set_${prop}` : prop;
      if (key) holders.push({ name: `${st.name.text}.${key}`, node: m, member: true, cls: st.name.text, prop: ts.isConstructorDeclaration(m) ? null : prop, ctor: ts.isConstructorDeclaration(m), unitLike: !!m.body && (ts.isConstructorDeclaration(m) || ts.isIdentifier(m.name)) });
    }
  }
  const names = (node, set) => { let hit = false; const w = (n) => { if (hit) return; if (ts.isIdentifier(n) && set.has(n.text) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n) && !((ts.isVariableDeclaration(n.parent) || ts.isParameter(n.parent) || ts.isFunctionDeclaration(n.parent)) && n.parent.name === n)) hit = true; else ts.forEachChild(n, w); }; ts.forEachChild(node, w); return hit; };
  // (lane w9bj) a member names another member of its class through `this.<prop>` (or `<Class>.<prop>`, a static's)
  const props = new Set();
  const namesMember = (h, set) => { let hit = false; const w = (n) => { if (hit) return; if ((ts.isPropertyAccessExpression(n) || ts.isPropertyAccessChain?.(n)) && (n.expression.kind === ts.SyntaxKind.ThisKeyword || (ts.isIdentifier(n.expression) && n.expression.text === h.cls)) && props.has(`${h.cls}.${n.name.text}`)) hit = true; else ts.forEachChild(n, w); }; ts.forEachChild(h.node, w); return hit; };
  const members = !broken('new-test-receiver'); // LEAN_BREAK=new-test-receiver: a member never joins the reach (the member limit)
  const reach = new Set([unit]), order = [];
  const enter = (h) => { reach.add(h.name); order.push(h.name); if (h.member && h.prop) props.add(`${h.cls}.${h.prop}`); };
  { const own = holders.find((h) => h.name === unit && h.member); if (own?.prop) props.add(`${own.cls}.${own.prop}`); }
  for (let grew = true; grew;) {
    grew = false;
    for (const h of holders) if (!reach.has(h.name) && (!h.member || members) && (names(h.node, reach) || (h.member && namesMember(h, reach)))) { enter(h); grew = true; }
  }
  const byName = new Map(holders.map((h) => [h.name, h]));
  const callable = (h) => !h.member || (!h.ctor && h.unitLike);
  const callers = order.map((name) => ({ name, exported: callable(byName.get(name)) ? exportOf(name) : false, member: !!byName.get(name)?.member })).filter((c) => c.exported);
  // the members that reach the unit and are no caller, each with what stops it (lane w9bj; the member limit before it)
  const why = (h) => (!members ? null : h.ctor ? 'a constructor' : !h.unitLike ? 'a member lean does not read as a unit (a computed or #private name, no body)' : `its class ${h.cls} is not exported`);
  const memberHolders = members ? order.map((n) => byName.get(n)).filter((h) => h.member && !callers.some((c) => c.name === h.name)) : holders.filter((h) => h.member && names(h.node, reach));
  // a call at the module's top level (a script's own body): the file's evaluation, no function a test calls by name
  const atTop = sf.statements.some((st) => !ts.isFunctionDeclaration(st) && !ts.isClassDeclaration(st) && !ts.isVariableStatement(st) && !ts.isImportDeclaration(st) && names(st, reach));
  return { callers, members: memberHolders.map((h) => h.name), memberWhy: Object.fromEntries(memberHolders.map((h) => [h.name, why(h)])), atTop, inside: order.filter((n) => !callers.some((c) => c.name === n)) };
}

// the cases of an unexported unit: its exported callers' admitted calls that complete a statement of it, each with the
// caller it goes through (`via`: the binding the test imports, the declaration its draws are replayed under). The reason
// when there are none names the gap: no exported caller in the file (and the members that call it), or the callers tried
// and the first statement of the unit none of their calls completed. LEAN_BREAK=new-test-caller: no caller is drawn, the
// unit is refused as not exported; LEAN_BREAK=new-test-caller-none: the refusal names no caller and no statement
// (lane w9bj) a caller may be a member of an exported class: it is drawn on the receivers a test builds (memberCases),
// its export is its class's, and a member that is no caller is named with what stops it
async function throughCallers({ candidate, unit, reading, drawCaller, listed, at }) {
  const old = `the unit ${unit} is not exported: the repository's runner cannot import it (needs a stub)`;
  if (broken('new-test-caller') || !drawCaller) return { refused: old };
  let read = reading;
  if (!read?.sf) { try { read = { sf: ts.createSourceFile(candidate, fs.readFileSync(candidate, 'utf8'), ts.ScriptTarget.Latest, true) }; } catch { return { refused: old }; } }
  const exportOf = (name) => (name.includes('.') ? classExport(read.sf, name.split('.')[0]) : exportKind(read, name));
  const { callers, members, memberWhy, atTop } = callersOf(read.sf, unit, exportOf);
  const named = members.slice(0, 3).map((m) => (memberWhy[m] ? `${m} (${memberWhy[m]})` : m)).join(', ');
  const memberNote = (members.length ? `; called by ${named}${members.length > 3 ? ` and ${members.length - 3} more` : ''}${memberWhy[members[0]] ? '' : ', a member the runner cannot call by name (the member limit)'}` : '') + (atTop ? '; called at the module\'s top level (the file\'s own evaluation, no function a test calls by name)' : '');
  if (!callers.length) return { refused: broken('new-test-caller-none') ? old : `the unit ${unit} is not exported and no exported function of its file calls it${memberNote}: the repository's runner cannot reach it (needs a stub)` };
  const tried = [], cases = [];
  for (const [k, c] of callers.slice(0, CALLERS).entries()) {
    const d = await drawCaller(c.name);
    const binding = c.exported === 'default' ? (c.member ? c.name.split('.')[0] : c.name) : c.exported;
    const via = { name: c.name, binding, defaultExport: c.exported === 'default', spec: d.spec, ...(d.member ? { member: d.member } : {}) };
    const reaching = (d.cases ?? []).filter((x) => x.reached?.length);
    const receivers = d.receivers ? receiverNote(d.receivers) : null; // (lane w9bj) what each receiver kind drew
    tried.push({ caller: c.name, calls: d.admitted ?? d.cases?.length ?? 0, reaching: reaching.length, ...(d.reason ? { reason: d.reason } : {}), ...(receivers ? { receivers } : {}) });
    for (const x of reaching) { const y = Object.assign({ ...x, i: k * CALLER_DRAWS + x.i, draw: x.draw ?? x.i, via, isAsync: !!x.thenable || !!d.spec?.isAsync }); if (x.replay) Object.defineProperty(y, 'replay', { value: x.replay, enumerable: false }); cases.push(y); }
  }
  if (!cases.length) {
    if (broken('new-test-caller-none')) return { refused: old };
    const list = tried.map((t) => `${t.caller} (${t.calls} admitted call(s)${t.reason ? `, ${t.reason}` : ''}${t.receivers ? `; ${t.receivers}` : ''})`).join(', ') + (callers.length > CALLERS ? `, the first ${CALLERS} of ${callers.length}` : '');
    return { refused: `the unit ${unit} is not exported and no exported caller completes a statement of it on a drawn input: tried ${list}; ${listed.length ? `the first statement none reached: line ${at(listed[0])}` : 'the unit has no statement the probes count (an expression body: search.mjs reachTable probes statements), so no call is seen to reach it'}${memberNote}`, extra: { through: { tried } } };
  }
  return { cases, tried };
}
// ----- (lane w3d, design/w3d-writer-reach.md) the reach search of the writer -----
// The draws are seeded and blind to the unit's conditions: a statement behind a test of a literal, a boundary or a list
// length stays uncompleted, and the bar (reach all) refuses the test. The pair path's input search (search.mjs
// searchInputs, design/w3c-search-inputs.md, w9i-reach) runs here on the unit's own statements: its targets are the
// statements no usable case completed and the conditions that guard them (new-unit.mjs ownSearch plan: those statements are
// the search's changed lines), its starts the closed calls with what each completed, its changes the leaves of a draw's
// input by the declared types (the guarding conditions' literals first). A searched input is kept as a case when it
// completes a target statement no case completed, asked nothing of the world, meets the gates every case meets (admit),
// and gives the same case on a second run (the replay). The bounds are the pair path's: the inputs drawn, a share of the
// unit's seconds (SEARCH_SHARE). Each kept case carries its recipe: the mutant loop replays the draw with its changes.
// LEAN_BREAK=new-test-search: no search, the writer judges the draws alone
export const WORLD_INDEX = 920000; // (design/writer-full-world.md) a full-world draw's case: past the reach search's, before the survivor search's
export const SEARCH_INDEX = 900000; // a searched case's index: past every draw's, caller's (CALLER_DRAWS) and receiver's (new-unit.mjs RECEIVER_DRAWS)
// a call whose request lean's world left pending: no stub restates it. A call that asked the world and was answered is a
// case as a drawn one is: it meets the same gates (admit: every request one a stub answers with lean's answer), and its
// replay must ask the same requests and take the same answers (caseKey holds the world)
const callAsks = (c) => !!c.world?.pending?.length;
const caseKey = (c) => JSON.stringify([c.args, c.outcome, c.reached, c.taken, c.drives ?? null, c.callbacks ?? null, c.world ?? null]);
// (m-merge-lean, design/written-reach.md, the lead's ruling of 23 Nov) what the written test reached and how each case's
// input was made: `drawn` (one of the unit's draws as drawn), `search` (the writer's search changed a drawn input's own
// leaves), `members` (the receiver built by the class's own constructor), `stateWritten` (a field of the receiver or a
// world member lean set from outside: an object receiver's drawn fields, a search change of `this.<member>`). A case
// reached the body when it returned (a throw at a guard is no reach). LEAN_BREAK=written-reach: no record
export function writtenReach(kept, made = () => false) {
  const by = { drawn: 0, madeFromGuard: 0, search: 0, members: 0, stateWritten: 0 }, reachedBy = { drawn: 0, madeFromGuard: 0, search: 0, members: 0, stateWritten: 0 }, state = new Set();
  for (const c of kept) {
    const texts = Array.isArray(c.search) ? c.search : [];
    const wrote = texts.map((x) => /^world this\.([\w$]+)/.exec(String(x))?.[1]).filter(Boolean);
    const fields = c.receiver?.kind === 'object' ? c.receiver.fields ?? [] : [];
    const how = wrote.length || fields.length ? 'stateWritten' : c.recipe ? 'search' : c.receiver?.kind === 'constructed' ? 'members' : typeof (c.draw ?? c.i) === 'number' && made(c.draw ?? c.i) ? 'madeFromGuard' : 'drawn';
    if (how === 'stateWritten') for (const m of [...wrote, ...fields]) state.add(m);
    by[how]++;
    if (c.outcome && Object.hasOwn(c.outcome, 'returned')) reachedBy[how]++;
  }
  const reachedBody = Object.values(reachedBy).reduce((a, b) => a + b, 0);
  return { cases: kept.length, reachedBody, by, reachedBy, ...(state.size ? { stateMembers: [...state].sort() } : {}) };
}

async function reachSearch({ searchOwn, listed, usable, cases, admit, seed, verify = null, indexFrom = 0 }) { // verify, indexFrom (the lead, design/reobserved-reach.md): the second pass, where a case closes a statement only when its re-observation holds
  const done = new Set(usable.flatMap((c) => c.reached ?? []));
  const missed = listed.filter((t) => !done.has(t));
  if (!missed.length) return null;
  const plan = searchOwn.plan(missed);
  // what a call hit, as the search counts it: a statement no usable case completed is not counted for a call the test
  // cannot hold (its outcome or its requests no test restates), so the search still aims at it from there
  const usableSet = new Set(usable), miss = new Set(missed);
  const hitsOf = (c) => new Set([...(c.reached ?? []), ...(c.taken ?? [])].filter((h) => usableSet.has(c) || !miss.has(h)));
  const T = new Set(plan.targets), got = new Set(cases.filter((c) => !callAsks(c)).flatMap((c) => [...hitsOf(c)]).filter((h) => T.has(h)));
  const found = new Map(); let replays = 0, unsettled = 0, refused = 0;
  const endOf = MEASURE_SEARCH ? (c, note = null) => { const t = c?.outcome && Object.hasOwn(c.outcome, 'threw') ? c.outcome.threw : undefined; return { end: note ?? (t === undefined ? 'returned' : `threw ${String(typeof c.threwText === 'string' ? c.threwText : typeof t?.message === 'string' ? `${t.$error ?? t.name ?? 'Error'}: ${t.message}` : typeof t === 'string' ? t : JSON.stringify(t)).slice(0, 100)}`) }; } : () => ({}); // (design/search-trace.md) the measuring aid: how a try's run ended
  const run = async (recipe) => {
    const a = await searchOwn.run(recipe);
    if (!a?.case || callAsks(a.case)) return { status: 'skip', ...endOf(null, a?.case ? 'skip: the call is left pending' : 'skip: no case') }; // a call left pending is no case of the search
    if (![...a.hits].some((h) => T.has(h) && !got.has(h))) return { status: 'equal', hits: a.hits, further: !!searchOwn.further?.(recipe), ...(searchOwn.newRead?.(recipe) ? { newRead: true } : {}), ...endOf(a.case) }; // nothing new: a step of the climb, no case (lane hs-writer-reach: an unblock move that took it further is climbed)
    const b = await searchOwn.run(recipe); replays++;
    if (!b?.case || caseKey(a.case) !== caseKey(b.case)) { unsettled++; return { status: 'skip', ...endOf(null, 'skip: not the same case twice') }; } // not the same case twice: never kept
    const fresh = (a.case.reached ?? []).filter((t) => missed.includes(t) && !done.has(t));
    let hits = a.hits, refusedWhy = null, unverifiedWhy = null; // refusedWhy (design/search-trace.md): why the writer's gate refused a searched case, for the measuring aid
    // (lane hs-newunit-world3) the statements the admitted case keeps (admit sets aside the drives a stub runs, and what only
    // they completed: ownReach) are its fresh ones; one only such a drive completed stays a target
    const kept = (c) => (broken('hs-newunit-world3-drive-reach') ? fresh : fresh.filter((t) => (c.reached ?? []).includes(t)));
    if (fresh.length) { let held = admit(a.case, false); if (held && verify && !(await verify(withRunRecord({ ...a.case, i: SEARCH_INDEX + indexFrom + found.size, draw: recipe.from, recipe, search: recipeText(recipe) }, a.case)))) { held = false; unverifiedWhy = `re-observed: the test of the case does not pass on its literal inputs${MEASURE_SEARCH && verify.why ? ` (${verify.why()})` : ''}`; } if (held) { const own = kept(a.case); if (own.length) { found.set(JSON.stringify(recipeText(recipe)), { c: a.case, recipe }); own.forEach((t) => done.add(t)); } if (own.length < fresh.length) hits = new Set([...a.hits].filter((h) => !miss.has(h) || done.has(h))); } else { refused++; refusedWhy = String(unverifiedWhy ?? admit.why ?? 'no reason kept').slice(0, 2600); hits = new Set([...a.hits].filter((h) => !miss.has(h) || done.has(h))); } } // a case the test cannot hold: its statements stay targets
    for (const h of hits) if (T.has(h)) got.add(h);
    return { status: 'equal', hits, further: !!searchOwn.further?.(recipe), ...(refusedWhy && MEASURE_SEARCH ? { end: `${endOf(a.case).end}; refused: ${refusedWhy}` } : endOf(a.case)) }; // (lane hs-writer-reach) an unblock move that took the run further is climbed
  };
  // the starts: one closed call per path it took (its statements and branch outcomes), the rarest path first, then the
  // draw's order: the draws are seeded and most take the common path, so a draw that went where few went (a condition's
  // operand true that the others found false) is the one nearest the statements none completed; searchInputs keeps this
  // order among starts of equal gain
  // (lane hs-member-search, design/hs-member-search.md) a member's receiver cases start its search (memberSearch): a case's
  // index names its receiver kind and draw; among the draws that took one path, the first whose run recorded a meet (a
  // gate's pair that did not meet, a world leaf a meet or a parser sets: memberCases) starts it, its meets its first
  // changes. Every start takes its turn (searchInputs `turns`)
  const paths = new Map(), member = !!searchOwn.member, met = (c) => !!(c.meets?.pairs?.length || c.meets?.world?.length);
  // (m-hard-ask, design/new-unit-starts.md) not a member's search alone: every unit's search starts, among the draws that
  // took one path, from the first whose run recorded a meet (a keyed read whose table holds keys the id does not name),
  // its meets its first changes (searchOwn.startMeets). LEAN_BREAK=new-unit-meet-starts: a member's search only, as before
  const meetStarts = member || (!broken('new-unit-meet-starts') && !!searchOwn.startMeets);
  for (const c of cases) if (!callAsks(c) && !c.via && (!c.receiver || member) && !c.script) { const hits = hitsOf(c); const k = [...hits].sort().join(','); const p = paths.get(k) ?? { input: member ? c.i : c.draw ?? c.i, hits, n: 0 }; p.n++; if (meetStarts && met(c) && !p.meets) { p.input = member ? c.i : c.draw ?? c.i; p.meets = c.meets; } paths.set(k, p); }
  if (searchOwn.startMeets) for (const p of paths.values()) if (p.meets) searchOwn.startMeets(p.input, p.meets);
  const start = [...paths.values()].sort((a, b) => a.n - b.n || a.input - b.input).map(({ input, hits, meets }) => ({ input, hits, ...(meets ? { meets: true } : {}) }));
  let r = await searchInputs({ seed, targets: plan.targets, start, run, changes: (recipe) => searchOwn.changes(recipe, plan.literals, { blocks: true }), maxInputs: searchOwn.maxInputs, maxMs: searchOwn.ms, turns: !broken('hs-member-search-turns'), readSteps: true }); // readSteps (design/truth-receivers.md "A first read is a step for any change")
  // (lane hs-unreached-budget, design/hs-unreached-budget.md) a search that stopped at its stall bound with statements no
  // case completed goes on (search.mjs resume) with what is left of its own share, the unreached targets one turn each:
  // the writer's bound holds the share, and the test's text and runs after it keep theirs. LEAN_BREAK=hs-unreached-budget
  if (r.resume && searchOwn.ms - r.spentMs > 0) r = await r.resume(searchOwn.ms - r.spentMs);
  const out = [...found.values()].map(({ c, recipe }, k) => { const o = withRunRecord({ ...c, i: SEARCH_INDEX + indexFrom + k, draw: recipe.from, recipe, search: recipeText(recipe) }, c); for (const x of ['replay', 'builtOnStandIn']) if (c[x] !== undefined) Object.defineProperty(o, x, { value: c[x], enumerable: false }); return o; }); // a member's case keeps its replay (the same draw and changes on a receiver built again)
  const summary = { targets: plan.targets.length, statements: missed.length, completed: missed.filter((t) => done.has(t)).length, tried: r.tried, kept: out.length, replays, unsettled, refused, stop: r.stop, bound: r.bound, ...(r.turns ? { turns: r.turns } : {}), ...(r.resumed ? { resumed: r.resumed } : {}), ...(r.trace ? { trace: r.trace } : {}), recipes: out.map((c) => c.search) }; // trace (design/search-trace.md): the tries, when the operator asked for them
  return { cases: out, summary };
}

// ----- (lane hs-survivor-search, design/hs-survivor-search.md) a surviving mutant and the search that tells it apart -----
// The mutant loop (killsOf) plants mutants in the unit and replays the usable cases on each; a mutant no case tells apart
// survives, and a test whose cases all take one path through a changed literal reads the same on the unit and on that
// mutant. Each survivor is a pair of the unit and its own mutant, searched for a case that tells them apart with the
// moves the pair path's search makes (search.mjs searchWorld, unblockChanges, catchTries; searchInputs' tier-0 changes):
// from each usable case that completes the survivor's statement (then the others), first each world call the case made,
// in the order it made them, made to fail (a seeded fault there taken back instead), so an earlier step of the unit fails
// where the case failed later or not at all; then, for a unit with its own search (new-unit.mjs ownSearch), the input's
// leaf changes to the literals of the conditions that guard the survivor's statement (its plan's literals, tier 0). A run
// is the case's draw again with the move (rerun: the caller's draw for a case through a caller, the unit's own run
// otherwise); it is kept when the writer's gates admit it as they admit every case (admit), its load answers as the
// test's do, its replay on the unit gives it again (replayCase null) and its replay on the survivor tells them apart
// (the mutant loop's own comparison); the kept case kills that survivor and every other one it tells apart, and joins the
// usable cases (re-observed, self-checked, stubbed as every case is). Within what the mutant loop's bound leaves
// (KILL_MS, the loop's own clock) and at most SURVIVOR_TRIES runs per survivor; a survivor no move tells apart stays
// listed. The kill count stays reported, never required. LEAN_BREAK=hs-survivor-search: no survivor is searched;
// hs-survivor-search-faults: no world call made to fail; hs-survivor-search-literals: no input change to a guard's literal
export const SURVIVOR_INDEX = 950000; // a survivor case's index: past the reach search's (SEARCH_INDEX)
export const SURVIVOR_TRIES = 24; // the runs one survivor's search may make (design/hs-survivor-search.md)
export const SURVIVOR_STARTS = 3; // the usable cases a survivor's search starts from
const statementOf = (listed, at, line) => { let best = null; for (const t of listed) { const l = at(t); if (typeof l === 'number' && l <= line && (best === null || l >= at(best))) best = t; } return best; };
// the world moves of a case: each call it made, in its order, made to fail; a call the seeded draw made fail, taken back
export function faultMoves(c) {
  const out = [], n = new Map(), seen = new Set(), trace = c.world?.trace ?? [];
  for (let j = 0; j < trace.length; j++) {
    const e = trace[j];
    if (e.op !== 'call') continue;
    const k = (n.get(e.path) ?? 0) + 1; n.set(e.path, k);
    const p = `fault:${e.path}()#${k}`; if (seen.has(p)) continue; seen.add(p);
    const faulted = trace[j + 1]?.op === 'fault' && trace[j + 1].path === e.path;
    out.push({ at: ['world', p], op: 'world-kind', value: faulted ? 'ok' : 'fault', tier: 0 });
  }
  return out;
}
async function survivorSearch({ audit, kills, usable, rerun, admit, prepare, sameLoad, replay, searchOwn, listed, at }) {
  const alive = (kills?.planted ?? []).filter((m) => m.killer === null && !m.load && m.virtual);
  if (!alive.length || broken('hs-survivor-search')) return null;
  const clock = kills.clock, found = []; let tried = 0, refused = 0, unsettled = 0, stop = null;
  const bySource = { own: 0, omitted: 0, ctor: 0 }; // (m-hard-ask, design/survivor-moves.md) the runs each added kind of move made; ctor (design/ctor-moves.md): a constructor-place move
  // (m-hard-ask, design/member-survivor-search.md) a member's survivors are searched through the member search (searchOwn
  // with `member`): its starts are the receiver cases, a run is memberSearch.run on the case's own draw (its kind and draw
  // by `from`, the case's index), and a constructed receiver's moves are its method's arguments alone: the receiver is
  // the constructor's own, never a field set after it. LEAN_BREAK=member-survivor-search: no member is searched, as before
  const memberOk = !!searchOwn?.member && !broken('member-survivor-search');
  const memberMoves = { args: 0, fields: 0, other: 0 }; // (design/member-survivor-search.md) a member's runs by the place each move changes
  let clockMoves = 0; // (design/survivor-clock-meets.md) the runs a clock meet's move made
  const told = [];
  for (const m of alive) {
    if (m.killer !== null) continue; // told apart by a case an earlier survivor's search kept
    if (clock?.over()) { stop = 'the mutant loop\'s bound'; break; }
    const t = statementOf(listed, at, m.lines[0]);
    // (lane hs-hard-new-tests) the cases completing the survivor's statement that complete the most statements first: a
    // changed value shows where the unit goes on to use it. LEAN_BREAK=hs-hard-new-tests-starts: the usable cases' order
    const further = (c) => (broken('hs-hard-new-tests-starts') ? 0 : -(c.reached?.length ?? 0));
    const starts = [...usable.filter((c) => t && c.reached?.includes(t)).map((c, k) => [c, k]).sort((x, y) => further(x[0]) - further(y[0]) || x[1] - y[1]).map(([c]) => c), ...usable.filter((c) => !(t && c.reached?.includes(t)))].filter((c) => !c.script && (memberOk && c.receiver ? true : !c.replay && !c.receiver)) /* a member's case holds its own replay (memberSearch): a start */.slice(0, SURVIVOR_STARTS);
    // (lane h31-default, design/omitted-defaults.md) a changed default sits on the signature, before every statement: no
    // statement is the survivor's, so its starts are the usable cases that complete the most statements (the default's
    // reader is among them), not the first in order. LEAN_BREAK=omitted-defaults: the usable cases' order, as before
    if (!t && m.kind === 'changed-default' && !broken('omitted-defaults')) starts.splice(0, starts.length, ...usable.map((c, k) => [c, k]).sort((x, y) => further(x[0]) - further(y[0]) || x[1] - y[1]).map(([c]) => c).filter((c) => !c.script && (memberOk && c.receiver ? true : !c.replay && !c.receiver)).slice(0, SURVIVOR_STARTS));
    if (!starts.length) audit?.skip('no-start');
    let literals = null; if (searchOwn && (!searchOwn.member || memberOk) && t) { try { literals = searchOwn.plan([t]).literals; } catch { literals = null; } }
    let n = 0;
    search: for (const s of starts) {
      const from = memberOk && s.receiver ? (Number.isInteger(s.draw) && s.recipe && !broken('survivor-start-draw') ? s.draw : s.i) : s.draw ?? s.i, base = s.recipe?.changes ?? []; // (the lead, design/survivor-start-draw.md) a searched receiver case starts from the draw its recipe names, not from its own index
      const moves = broken('hs-survivor-search-faults') ? [] : faultMoves(s);
      const fenced = (ms) => (memberOk && s.receiver?.kind === 'constructed' ? ms.filter((mv) => typeof mv.at?.[0] === 'number' || (!broken('ctor-moves') && typeof mv.at?.[0] === 'string' && /^ctor\d+$/.test(mv.at[0])) || (!broken('survivor-arg-places') && mv.at?.[0] === 'world' && /^arg\d+(?:[.\[(]|$)/.test(String(mv.at[1])))) : ms); // a constructed receiver: the method's arguments only; (the lead, design/bound-numbers.md) a world answer below an argument's handle is the argument's
      // (lane h31-default, design/omitted-defaults.md) a changed default survives where every case passes the argument:
      // its first moves leave each argument the start passed out (undefined: the parameter's default decides), the writer's
      // gates judging each run as any case's. LEAN_BREAK=omitted-defaults: no such move, as before
      if (m.kind === 'changed-default' && !broken('omitted-defaults') && Array.isArray(s.args)) moves.unshift(...fenced(s.args.map((v, k) => (v === undefined ? null : { at: [k], op: 'set', value: undefined, tier: 0, source: 'omitted' })).filter(Boolean)));
      if (literals && !s.via && !broken('hs-survivor-search-literals')) { try { const all = (await searchOwn.changes({ from, changes: base }, literals, { own: true })) ?? []; const first = all.filter((c) => c.tier === 0 || (c.tier === MEET_TIER && (c.member || c.own || c.truth) && !broken('w9g31-survivor-meets'))); /* (design/survivor-clock-meets.md) the start's clock meets first: a world number met with the clock's reading; on a constructed receiver its place is an argument the test hands (the method's, or a handed-out function's) */ if (!broken('survivor-clock-meets')) moves.unshift(...all.filter((c) => c.clock && (!(memberOk && s.receiver?.kind === 'constructed') || /^(?:drive#\d+\.)?arg\d+(?:[.\[(]|$)/.test(String(c.at[1]))))); moves.push(...fenced(first)); if (!broken('hs-hard-new-tests-tiers')) moves.push(...fenced(all).filter((c) => !first.includes(c) && c.tier !== MEET_TIER && c.op === 'set' && typeof c.value === 'number').sort((a, b) => a.tier - b.tier)); } catch { /* no input change */ } } // (lane w9g31) the meets-tier changes that decide a guard of the survivor's statement (a compared member, an owned key, a truth key: search.mjs changesOf) are moves too: before, only tier 0 was, so a member the condition compares never told a survivor apart. LEAN_BREAK=w9g31-survivor-meets: tier 0 alone
      // (m-hard-ask, design/survivor-moves.md) a start with no move at all (no world call to fail, no change the guards'
      // literals give): M2, each parameter set to each literal of the survivor's own statement and the conditions guarding
      // it (a switch's case labels, an equality's operand: the plan's strings and numbers). The writer's gates decide every
      // run as every case's: a value the declared type does not admit is refused (admit), a case the unit does not give
      // again is never kept (replay null). LEAN_BREAK=survivor-own-moves: no literal move added
      if (!moves.length && !s.via) {
        const nArgs = Array.isArray(s.args) ? s.args.length : 0;
        if (!broken('survivor-own-moves')) for (let i = 0; i < nArgs; i++) for (const v of [...(literals?.strings ?? []), ...(literals?.numbers ?? [])]) moves.push(...fenced([{ at: [i], op: 'set', value: v, tier: 0, source: 'own' }]));
      }
      if (!moves.length) audit?.skip('no-move');
      for (const mv of moves) {
        if (n >= SURVIVOR_TRIES) { audit?.stop('move-limit'); break search; }
        if (clock?.over()) { stop = 'the mutant loop\'s bound'; break search; }
        n++; tried++; if (mv.source) bySource[mv.source]++; if (mv.clock) clockMoves++;
        if (memberOk && s.receiver) memberMoves[typeof mv.at?.[0] === 'number' ? 'args' : mv.at?.[0] === 'world' ? 'fields' : 'other']++;
        const recipe = { from, changes: [...base.filter((c) => JSON.stringify(c.at) !== JSON.stringify(mv.at)), mv], ...(Number.isInteger(s.recipe?.world) ? { world: s.recipe.world } : {}) }; // (design/writer-full-world.md) a start's full-world tier kept
        let missing = 'no-case', a;
        try { a = await rerun(s, recipe, audit && (why => { missing = why; })); }
        catch { missing = 'run-error'; }
        if (!a || a.world?.pending?.length) { audit?.outcome(a ? 'world-pending' : missing); continue; }
        Object.assign(a, { i: SURVIVOR_INDEX + found.length, draw: from, step: s.step ?? null, recipe, search: recipeText(recipe), ...(s.via ? { via: s.via, isAsync: !!a.thenable || !!s.via.spec?.isAsync } : {}) });
        prepare(a);
        if (!admit(a, false)) { audit?.outcome('writer-refused'); refused++; continue; }
        if (!sameLoad(a)) { audit?.outcome('different-load'); refused++; continue; }
        const k = await replay(m.virtual, a); if (!k || k.load) {
          audit?.outcome(k?.load ? 'plant-load-failed' : t && Array.isArray(a.reached) && !a.reached.includes(t) ? 'statement-not-reached' : 'same-observation');
          continue;
        }
        if ((await replay(null, a)) !== null) { audit?.outcome('original-did-not-repeat'); unsettled++; continue; } // not the same case again on the unit: never kept
        audit?.outcome('kept');
        found.push(a); m.killer = a.i; m.how = `${k.how} (searched)`; told.push({ kind: m.kind, lines: m.lines, move: a.search.changes.at(-1) });
        for (const o of alive) if (o !== m && o.killer === null) { if (clock?.over()) break; const r = await replay(o.virtual, a); if (r && !r.load) { o.killer = a.i; o.how = `${r.how} (searched)`; told.push({ kind: o.kind, lines: o.lines, move: a.search.changes.at(-1) }); } }
        break search;
      }
    }
  }
  if (stop) audit?.stop('budget');
  if (stop && kills.shareMs) stop = `the unit's share of ${Math.round(kills.shareMs / 1000)} s CPU: mutants not scored: budget`; // (lane m-speed, design/verdict-first.md)
  return { cases: found, summary: { survivors: alive.length, told: told.length, tried, kept: found.length, refused, unsettled, ...(stop ? { stop } : {}), ...(bySource.own || bySource.omitted || bySource.ctor ? { bySource } : {}), ...(memberMoves.args || memberMoves.fields || memberMoves.other ? { memberMoves } : {}), ...(clockMoves ? { clockMoves } : {}), sites: told } };
}

// (lane w9bj) what each receiver kind of a member drew, as a reason reads it: a kind refused names why, a drawn one its
// admitted calls and what stopped the rest (a constructor not admitted, one that threw, with its message)
export function receiverNote(receivers) {
  const label = { constructed: 'constructed', object: 'plain object', static: 'static' };
  return Object.entries(receivers).map(([k, t]) => `${label[k] ?? k}: ${t.refused ?? t.skipped ?? `${t.admitted} of ${t.draws} draws admitted${t.standIn ? ` (${t.standIn} through a stand-in, lean's handle for a type it cannot read)` : ''}${t.ctorNotAdmitted ? `, ${t.ctorNotAdmitted} with constructor arguments its types do not admit` : ''}${t.ctorThrew ? `, ${t.ctorThrew} whose constructor threw (${t.error ?? ''})` : ''}${t.harness ? `, stopped: ${t.harness}` : ''}${t.budget ? `, ${t.budget}` : ''}`}`).join('; ');
}
const CALLER_DRAWS = 100000; // a case's index through its caller: the caller's rank times this, plus its draw (each draw's seed is its own)

// (lane w9bj) the record's receiver: the class, the kinds of the kept cases, the fields the plain objects hold, what each
// kind drew, the receiver writes asserted, and (a member's own) the statements no receiver completed with the fields they read
function receiverRecord(kept, own, receivers, unreached) {
  const kinds = {}; for (const c of kept) if (c.receiver) kinds[c.receiver.kind] = (kinds[c.receiver.kind] ?? 0) + 1;
  const fields = [...new Set(kept.flatMap((c) => (c.receiver?.kind === 'object' ? c.receiver.fields ?? [] : [])))];
  const first = kept.find((c) => c.receiver)?.receiver;
  return { kind: Object.keys(kinds).length === 1 ? Object.keys(kinds)[0] : Object.keys(kinds).join('+'), class: own?.class ?? first?.class ?? null, fields, kinds, asserted: kept.reduce((n, c) => n + Object.keys(leftShown(c)).length, 0), ...(receivers ? { tried: receivers } : {}), ...(unreached ? { unreached } : {}) };
}
// the fields of the receiver a statement of the member reads, at its line: in the statement itself and in the conditions
// that guard it (each enclosing if, loop, switch, conditional or logical operand up to the member's body), in source order
export function readsAt(candidate, reading, unit, line) {
  let sf = reading?.sf; if (!sf) { try { sf = ts.createSourceFile(candidate, fs.readFileSync(candidate, 'utf8'), ts.ScriptTarget.Latest, true); } catch { return []; } }
  const cls = unit.split('.')[0], top = sf.statements.find((st) => ts.isClassDeclaration(st) && st.name?.text === cls);
  const key = unit.slice(cls.length + 1).replace(/^(?:get|set)_/, '');
  const m = top?.members.find((x) => x.name && x.name.text === key && x.body); if (!m) return [];
  const lineOf = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  let at = null; const find = (n) => { if (ts.isStatement(n) && lineOf(n) === line && !ts.isBlock(n)) at = n; if (!at || at.pos <= n.pos) ts.forEachChild(n, find); }; find(m.body);
  if (!at) return [];
  const reads = [], take = (n) => { if (!n) return; const w = (x) => { if (ts.isPropertyAccessExpression(x) && x.expression.kind === ts.SyntaxKind.ThisKeyword) { const f = `this.${x.name.text}`; if (!reads.includes(f)) reads.push(f); } ts.forEachChild(x, w); }; w(n); };
  const guards = []; for (let p = at.parent; p && p !== m.body; p = p.parent) { if (ts.isIfStatement(p) || ts.isWhileStatement(p) || ts.isDoStatement(p)) guards.unshift(p.expression); else if (ts.isForStatement(p)) guards.unshift(p.condition); else if (ts.isForOfStatement(p) || ts.isForInStatement(p)) guards.unshift(p.expression); else if (ts.isSwitchStatement(p)) guards.unshift(p.expression); else if (ts.isCaseClause(p)) guards.unshift(p.expression); }
  for (const g of guards) take(g);
  take(ts.isIfStatement(at) ? at.expression : at);
  return reads;
}

// (lane w9bh, design/w9bh-merge.md) the order a unit's cases are found and judged:
//   1. a member is the member limit (after its cases are read, below, as before both lanes);
//   2. a unit of a script (lane w9bg): the body's runs are its cases (a script exports nothing, so no caller exists);
//   3. any other top-level unit no export names (lane w9be): its exported callers' calls that complete its statements,
//      before any gate reads a case (its own calls cannot be restated: the runner cannot import it);
//   4. every case, the unit's own or a caller's, then meets the same gates in the same order (lane w9as): inputHandles,
//      holdsWorld, worldOf, usableCase / handedBody, each through the caller's declaration when the case has one
// ----- (lane hs-writer-route-fallback, design/hs-writer-route-fallback.md) a route whose cases yield no test does not end the unit -----
// An unexported unit has two routes to a test: its exported callers' calls (lane w9be) and its own drawn calls under the
// export the proposal adds (lane w9dq); writeRoute takes one by reach (lane hs-writer-marks) and records in `pick.other`
// the other one the unit has. When the route taken gives no proposed test (no case restatable, below the bar, the
// self-check failed), the other route is written, its cases judged by the same gates and held to its own bar; its test,
// when it gives one, is the unit's, its record naming the route tried first and why it gave none (`route`). When neither
// gives a test the first route's refusal stands, as before, with the other's reason beside it (`otherRoute`) and the
// unit's behaviour record as the first route left it. Read by the shape of the routes, never by a name.
// LEAN_BREAK=hs-writer-route-fallback: the first route's outcome is the unit's, as before
// (lane hs-builder-callbacks, design/hs-builder-callbacks.md) a route whose test leaves some of the unit's planted mutants
// unkilled does not end the unit either: the routes are compared by what their tests do, not only by the statements their
// drawn cases complete. A caller can complete a statement that makes a function (`return (x) => …`) and never call what it
// made, where the unit's own calls drive it; the reach of lines counts both alike. So the other route is written too,
// and its test is the unit's when it kills every planted mutant the first one kills and more, and completes no fewer of
// the unit's statements (mutantsOf `sites`, statements.reached); else the first test stands, as before. Read by the
// shape of the two tests, never by a name. LEAN_BREAK=hs-builder-route-kills: the first route's test stands
const siteKey = (m) => JSON.stringify([m.kind, m.lines, m.was]);
const killedSites = (r) => new Set((r?.mutants?.sites ?? []).filter((m) => m.killer !== undefined).map(siteKey));
function killsMore(first, second) {
  if (second?.kind !== 'new:proposed-test' || !first?.mutants?.sites || !second.mutants?.sites) return false;
  if (first.mutants.planted !== second.mutants.planted || (second.statements?.reached ?? 0) < (first.statements?.reached ?? 0)) return false;
  if ((second.check?.passed ?? 0) !== (second.check?.selected ?? -1) || second.check?.failed || second.check?.world) return false;
  const a = killedSites(first), b = killedSites(second);
  return b.size > a.size && [...a].every((k) => b.has(k));
}
// (the lead, 28 Nov) a failure of the writer names its place: the first frame of the error's stack that lies in lean's
// own folder, as `file:line` (no folder: the record of one tree is the same on every machine). A reason that holds the
// message alone cannot be traced from a record (measured 28 Nov: 3 rows of a whole hard-set run ended so).
const OWN_FOLDER = new URL('.', import.meta.url).pathname;
export function failurePlace(e, own = OWN_FOLDER) {
  for (const l of String(e?.stack ?? '').split('\n').slice(1)) { const i = l.indexOf(own); if (i < 0) continue; const m = /^([\w.-]+\.mjs):(\d+):\d+\)?\s*$/.exec(l.slice(i + own.length)); if (m) return ` (at ${m[1]}:${m[2]})`; }
  return '';
}
export async function writeNewTest(args) {
  const selected = await chooseWrittenRoute(args);
  if (!selected?.exampleSearch && !selected?.loadObservation) return selected;
  const {exampleSearch, loadObservation, ...proposal} = selected;
  // (the lead, 26 Nov) the counts of the written-example search depend on the time the search got (it stops on a
  // budget): run statistics, kept under `timing` so that two runs of one tree give equal records
  if (exampleSearch) { const {written, ...stable} = exampleSearch; args.note?.({kind:'new:example-search', unit:args.unit, ...stable, ...(written ? {timing:{written}} : {})}); }
  if (loadObservation) args.note?.({kind:'new:load-observation', unit:args.unit, closedArea:loadObservation});
  return proposal;
}

async function chooseWrittenRoute(args) {
  const pick = { route: null, through: null, other: null, attempt: 0, firstReason: null };
  const first = await writeRoute(args, pick);
  if (first?.kind === 'new:coverage' && args.publicCall && !broken('callable-route') &&
      /cannot (?:reach it|call it by name)|no exported caller completes/.test(first.reason ?? '')) {
    const attempt = await writeRoute(args, {...pick, publicCall:true, other:null, attempt:1});
    if (attempt?.callableRoute) return attempt;
  }
  if (first?.kind === 'new:proposed-test' && pick.other && !broken('hs-builder-route-kills') && first.mutants?.planted > first.mutants?.killed) {
    const rec = args.record ?? null, left = rec ? { inputs: rec.inputs.length, summary: rec.summary } : null, was = pick.other === 'own' ? 'callers' : 'own';
    let second = null;
    try { second = await writeRoute(args, { route: pick.other, through: pick.through, other: null, attempt: 1, firstReason: null }); } catch { second = null; }
    if (killsMore(first, second)) return { ...second, route: { taken: pick.other, first: { route: was, reason: `its test kills ${first.mutants.killed} of ${first.mutants.planted} planted mutants, this route's ${second.mutants.killed}` } } };
    if (rec) { rec.inputs.length = left.inputs; rec.summary = left.summary; }
    return first;
  }
  if (!first || first.kind === 'new:proposed-test' || !pick.other || broken('hs-writer-route-fallback')) return first;
  const was = pick.other === 'own' ? 'callers' : 'own', rec = args.record ?? null;
  const left = rec ? { inputs: rec.inputs.length, summary: rec.summary } : null;
  let second = null;
  try { second = await writeRoute(args, { route: pick.other, through: pick.through, other: null, attempt: 1, firstReason: first.reason ?? null }); }
  catch (e) { second = { kind: 'new:coverage', phase: 'test', reason: `the test writer failed: ${String(e?.message ?? e).slice(0, 200)}${failurePlace(e)}` }; }
  if (second?.kind === 'new:proposed-test') return { ...second, route: { taken: pick.other, first: { route: was, reason: String(first.reason ?? '').slice(0, 400) } } };
  if (rec) { rec.inputs.length = left.inputs; rec.summary = left.summary; }
  return { ...first, otherRoute: { route: pick.other, reason: String(second?.reason ?? '').slice(0, 400) } };
}

// (the lead, design/runner-decides-test.md) the counts of lean's runner-model check of a proposed test (selected, passed,
// failed, world, notModelled, unsettled): true when the check did not pass and no case FAILED, so the model could not
// follow the test and says nothing against it. A failed case is the model's word against the text: the refusal stands.
export const runnerDecides = (s) => !broken('runner-decides-test') && !!s && s.failed === 0 && (s.selected === 0 || s.passed !== s.selected);

// ----- (the lead, design/observed-in-runner.md) a unit observed in its repository's own runner -----
// lean chooses the inputs; the outcome is the one the repository's runner gives. For a unit no case of which the writer
// can restate (its outcome or a request held a value of lean's world: a stand-in's answer, never the repository's), the
// test calls the unit on the drawn inputs that are plain data, twice each on fresh copies, and asserts that both runs
// give the same outcome and that one input at least returns. No expected value comes from lean's sandbox, no module is
// stubbed: every import is the repository's own. Inputs: at most OBSERVED_INPUTS distinct ones, those lean's own run
// returned on first. null when no drawn input is plain data (an argument holds a handle: observed/no-stated-input).
export const OBSERVED_INPUTS = 6;
const OBSERVED_MARKS = new Set(['$undefined', '$nan', '$negativeZero', '$infinity', '$bigint', '$date']);
const plainData = (v, depth = 0) => {
  if (v === null || ['number', 'boolean', 'string'].includes(typeof v)) return true;
  if (typeof v !== 'object' || depth > 10) return false;
  if (Array.isArray(v)) return v.every((x) => plainData(x, depth + 1));
  const marks = Object.keys(v).filter((k) => k.startsWith('$'));
  if (marks.length) return marks.length === 1 && Object.keys(v).length <= 2 && OBSERVED_MARKS.has(marks[0]);
  return Object.values(v).every((x) => plainData(x, depth + 1));
};
const OBSERVED_SHAPE = [
  'const shape = (v, seen = new Set(), depth = 0) => {',
  "  if (v === null || ['number', 'boolean', 'string', 'undefined'].includes(typeof v)) return typeof v === 'number' && !Number.isFinite(v) ? String(v) : v === undefined ? '[undefined]' : v;",
  "  if (typeof v === 'bigint' || typeof v === 'symbol') return String(v);",
  "  if (typeof v === 'function') return '[function]';",
  "  if (seen.has(v)) return '[seen]';",
  "  if (depth > 6) return '[deep]';",
  '  seen.add(v);',
  '  if (Array.isArray(v)) return v.map((x) => shape(x, seen, depth + 1));',
  "  if (v instanceof Date) return ['Date', v.getTime()];",
  "  if (v instanceof Error) return ['Error', v.name, v.message];",
  "  if (v instanceof Map) return ['Map', [...v].map(([k, x]) => [shape(k, seen, depth + 1), shape(x, seen, depth + 1)])];",
  "  if (v instanceof Set) return ['Set', [...v].map((x) => shape(x, seen, depth + 1))];",
  '  const out = {};',
  '  for (const k of Object.keys(v).sort()) out[k] = shape(v[k], seen, depth + 1);',
  "  const c = Object.getPrototypeOf(v)?.constructor?.name; return c && c !== 'Object' ? [c, out] : out;",
  '};',
  'const seen = async (f) => { try { return { returned: shape(await f()) }; } catch (e) { return { threw: shape(e) }; } };',
];
// (lane p-runner-fail, design/hooks-in-render.md) a unit whose own body calls a React hook (a component, a custom hook:
// a call of `use`, `useX` or `R.useX` outside any function nested in it) throws on every plain call: React's hook
// dispatcher is set inside a render alone ("Invalid hook call", "Cannot read properties of null (reading 'useMemo')"), so
// the observed form's "returns on one at least" fails in the runner whatever the input. Such a unit is called inside a
// render: a probe component calls it and keeps what it returns, rendered once per call by react-dom/server's
// renderToStaticMarkup (no DOM: any test environment), from the react the unit's own folder resolves. Only where the
// install on the way up holds react-dom (`rendersAt`). LEAN_BREAK=hooks-in-render: the plain call, as before
// (lane r3-hook-import) A React hook is decided by where the call goes, not by its name: a member React exports (`use`,
// `useState`, `React.useMemo`, imported from 'react' or 'preact/hooks'), or a function of the repository (the same file,
// or a module it imports by a relative path) whose own body calls one, or a `use…` export of a package that itself
// depends on react (its package.json's dependencies or peerDependencies). A Vue composable (`useRoute` of vue-router,
// a store's `useRootStore`) and any function merely named use… are not hooks. A package the checkout does not hold is a
// hook only when the nearest package.json of the unit's file declares react. LEAN_BREAK=hook-by-import: by the name, as before
const REACT_SPECS = HOOK_MODULES; // (lane m-reach) the render-runtime table's hook modules (exec/render-runtimes.mjs)
const parsedOf = (file) => { let src; try { src = fs.readFileSync(file, 'utf8'); } catch { return null; } return ts.createSourceFile(file, /\.[cm]?jsx?$/.test(file) ? flowStripped(src, file) : src, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : /\.[cm]?js$/.test(file) ? ts.ScriptKind.JSX : ts.ScriptKind.TS); };
const functionNamed = (sf, unit) => {
  let fn = null;
  const find = (n) => { if (fn) return; if (ts.isFunctionDeclaration(n) && n.name?.text === unit && n.body) fn = n; else if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === unit && n.initializer) { let i = n.initializer; while (ts.isCallExpression(i) && i.arguments.length && !fn) { const a = i.arguments.find((x) => ts.isArrowFunction(x) || ts.isFunctionExpression(x)); if (!a) break; i = a; } if (ts.isArrowFunction(i) || ts.isFunctionExpression(i)) fn = i; } if (!ts.isFunctionLike(n) || n === sf) ts.forEachChild(n, find); };
  ts.forEachChild(sf, find); // a top-level declaration of the name (a wrapper's argument too: memo(), forwardRef())
  return fn?.body ? fn : null;
};
const hookImportsOf = (sf) => { const m = new Map(); for (const st of sf.statements) { if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || !st.importClause || st.importClause.isTypeOnly) continue; const spec = st.moduleSpecifier.text, ic = st.importClause; if (ic.name) m.set(ic.name.text, { spec, name: 'default' }); const nb = ic.namedBindings; if (nb && ts.isNamespaceImport(nb)) m.set(nb.name.text, { spec, name: '*' }); if (nb && ts.isNamedImports(nb)) for (const e of nb.elements) if (!e.isTypeOnly) m.set(e.name.text, { spec, name: (e.propertyName ?? e.name).text }); } return m; };
const relFile = (from, spec) => { const b = path.resolve(path.dirname(from), spec); for (const x of ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '/index.ts', '/index.tsx', '/index.js', '/index.jsx']) { try { if (fs.statSync(b + x).isFile()) return b + x; } catch { /* next */ } } return null; };
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const declaresReact = (pj) => !!pj && RENDER_RUNTIMES.some((r) => ['dependencies', 'peerDependencies'].some((k) => pj[k] && Object.hasOwn(pj[k], r.declares)));
const nearestManifest = (file) => { for (let d = path.dirname(path.resolve(file)); ; d = path.dirname(d)) { const pj = readJson(path.join(d, 'package.json')); if (pj) return pj; const up = path.dirname(d); if (up === d) return null; } };
const hookPackageOf = (file, spec) => { const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]; for (let d = path.dirname(path.resolve(file)); ; d = path.dirname(d)) { const pj = readJson(path.join(d, 'node_modules', name, 'package.json')); if (pj) return pj; const up = path.dirname(d); if (up === d) return null; } };
const USE_NAME = { test: hookNamed }; // (lane m-reach) the runtimes' own rule for a hook's name
function callsHook(file, sf, fn, seen) {
  const imports = hookImportsOf(sf);
  let hit = false;
  const isHook = (local, prop) => {
    const im = imports.get(local);
    if (im) {
      if (REACT_SPECS.has(im.spec)) return im.name === '*' || im.name === 'default' ? !!prop && USE_NAME.test(prop) : USE_NAME.test(im.name);
      if (prop) return false; // a member of another module's namespace: not followed
      if (im.spec.startsWith('.')) { const f = relFile(file, im.spec); return !!f && hookIn(f, im.name === 'default' ? null : im.name, seen); }
      if (!USE_NAME.test(im.name === 'default' ? local : im.name)) return false;
      const pj = hookPackageOf(file, im.spec);
      return pj ? declaresReact(pj) : declaresReact(nearestManifest(file));
    }
    if (member) return false;
    const local2 = functionNamed(sf, local); // a function of the same file
    return !!local2 && local2 !== fn && hookIn(file, local, seen, sf);
  };
  const walk = (n) => { if (hit) return; if (n !== fn.body && ts.isFunctionLike(n)) return; if (ts.isCallExpression(n)) { const e = n.expression; if (ts.isIdentifier(e) ? isHook(e.text, null) : ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.expression) && isHook(e.expression.text, e.name.text)) { hit = true; return; } } ts.forEachChild(n, walk); };
  walk(fn.body);
  return hit;
}
function hookIn(file, unit, seen, sfKnown = null) {
  const key = file + '#' + unit; if (!unit || seen.has(key) || seen.size > 40) return false; seen.add(key);
  const sf = sfKnown ?? parsedOf(file); if (!sf) return false;
  const fn = functionNamed(sf, unit); if (!fn) return false;
  return callsHook(file, sf, fn, seen);
}
export function hookCaller(candidate, unit) {
  if (broken('hooks-in-render') || typeof unit !== 'string' || !/^[A-Za-z_$][\w$]*$/.test(unit)) return false;
  if (broken('hook-by-import')) { // as before: by the name alone
    const sf = parsedOf(candidate); if (!sf) return false; const fn = functionNamed(sf, unit); if (!fn) return false;
    let hit = false;
    const walk = (n) => { if (hit) return; if (n !== fn.body && ts.isFunctionLike(n)) return; if (ts.isCallExpression(n)) { const e = n.expression; if ((ts.isIdentifier(e) && USE_NAME.test(e.text)) || (ts.isPropertyAccessExpression(e) && USE_NAME.test(e.name.text))) { hit = true; return; } } ts.forEachChild(n, walk); };
    walk(fn.body); return hit;
  }
  return hookIn(candidate, unit, new Set());
}
// (lane r3-hook-import) The render needs react-dom where the repository's runner runs, not where lean reads: the checker
// installs the lockfile before the runner runs (harness oracles.py), and lean reads a checkout that may hold no install.
// So a render is possible when the install on the way up holds react and react-dom, or when the nearest package.json on the
// way up declares both (dependencies, devDependencies or peerDependencies). LEAN_BREAK=render-declared: the install alone
export function rendersAt(file) {
  for (let d = path.dirname(path.resolve(file)); ; d = path.dirname(d)) { const nm = path.join(d, 'node_modules'); if (RENDER_RUNTIMES.some((r) => r.renderNeeds.every((n) => fs.existsSync(path.join(nm, n, 'package.json'))))) return true; if (path.dirname(d) === d) break; }
  if (broken('render-declared')) return false;
  for (let d = path.dirname(path.resolve(file)); ; d = path.dirname(d)) {
    const pj = readJson(path.join(d, 'package.json'));
    if (pj) { const has = (n) => ['dependencies', 'devDependencies', 'peerDependencies'].some((k) => pj[k] && Object.hasOwn(pj[k], n)); return RENDER_RUNTIMES.some((r) => r.renderNeeds.every(has)); }
    if (path.dirname(d) === d) return false;
  }
}
const OBSERVED_RENDER = RENDER_RUNTIMES[0].render; // (lane m-reach) the render-runtime table's render (one runtime row)
// (lane p-runner-fail, design/runner-lacks.md) `lacking`: the packages the unit's load imports that the runner cannot
// resolve (moduleLoadWorld: the install lacks them, or nothing of the runner maps an undeclared one): no import of the
// repository's own stands there, so each is mocked as the module test mocks it (handleStub, jest's virtual module) and
// jest requires the unit after the mocks (jestRequire). LEAN_BREAK=runner-lacks: none, as before
// (design/observed-members.md) the members of an observed case's outcome a test may state: a member whose value lean
// observed is plain at every depth (no handle of the world inside, nothing the observed form's shape writes otherwise),
// equal on the case's two other runs with the world's answers drawn again (new-unit.mjs `varied`), and no object handed back
// unchanged from an input. Every other member is named with why it is not stated. LEAN_BREAK=observed-members: none stated
export const OBSERVED_MEMBERS = 24; // at most this many member assertions in one observed test
const plainOutcome = (v, depth = 0) => v === null || typeof v === 'boolean' || typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v) && !Object.is(v, -0))
  || (depth < 8 && Array.isArray(v) && v.every((x) => plainOutcome(x, depth + 1)))
  || (depth < 8 && !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every((k) => !k.startsWith('$')) && Object.values(v).every((x) => plainOutcome(x, depth + 1)));
const memberHoldsWorld = (v, depth = 0) => !!v && typeof v === "object" && depth < 12 && (typeof v.$fake === "string" || Object.values(v).some((x) => memberHoldsWorld(x, depth + 1)));
export function observedMembers(c) {
  const out = { asserted: [], left: [] };
  if (!c?.outcome || !Object.hasOwn(c.outcome, 'returned')) return out;
  const runs = Array.isArray(c.varied) ? c.varied : [], varied = runs.length > 0 && runs.every((o) => Object.hasOwn(o ?? {}, 'returned')), w0 = varied ? runs.map((o) => o.returned) : [];
  const given = new Set(), prims = new Set();
  const walk = (x, d = 0) => { if (x && typeof x === 'object' && d < 8) { given.add(JSON.stringify(x)); for (const y of Object.values(x)) walk(y, d + 1); } };
  for (const a of c.args ?? []) { walk(a); if (a === null || typeof a !== 'object') prims.add(JSON.stringify(a)); }
  const visit = (x, y, at) => {
    if (plainOutcome(x)) {
      const k = JSON.stringify(x);
      if ((x && typeof x === 'object' && given.has(k)) || (!at.length && prims.has(k))) { out.left.push({ path: at, why: 'returned unchanged from an input' }); return; }
      if (!varied) { out.left.push({ path: at, why: 'no second run with the world answers varied' }); return; }
      if (y.some((z) => k !== JSON.stringify(z))) { out.left.push({ path: at, why: 'moved when the world answers were varied' }); return; }
      out.asserted.push({ path: at, value: x }); return;
    }
    if (x && typeof x === 'object' && !Array.isArray(x) && !Object.keys(x).some((k) => k.startsWith('$'))) { for (const k of Object.keys(x).sort()) visit(x[k], y.map((z) => (z && typeof z === 'object' ? z[k] : undefined)), [...at, k]); return; }
    out.left.push({ path: at, why: memberHoldsWorld(x) ? "holds a world value" : 'a value the observed form does not restate' });
  };
  visit(c.outcome.returned, w0, []);
  return out;
}
export function observedText({ unit, binding, defaultExport = false, importFrom, dialect, cases, inRender = false, lacking = null, typed = false, globals = [], agreementOnly = false }) { // `inRender` (lane p-runner-fail): each call made inside a render (hookCaller)
  const d = DIALECT[dialect] ?? null;
  if (!d || !binding || broken('observed-in-runner')) return null;
  const texts = new Map(), caseAt = new Map();
  for (const c of [...cases].sort((a, b) => Number(Object.hasOwn(b.outcome ?? {}, 'returned')) - Number(Object.hasOwn(a.outcome ?? {}, 'returned')))) {
    if (texts.size >= OBSERVED_INPUTS) break;
    if (c.via || c.receiver || !Array.isArray(c.args) || !c.args.every((x) => plainData(x))) continue;
    let t; try { t = `[${c.args.map((x) => toSource(x)).join(', ')}]`; } catch { continue; }
    if (!texts.has(t)) { texts.set(t, c.i ?? null); caseAt.set(t, c); }
  }
  if (!texts.size) return null;
  const expectStyle = d.style === 'expect';
  const same = expectStyle ? 'expect(JSON.stringify(again)).toEqual(JSON.stringify(first));' : 'assert.deepStrictEqual(JSON.stringify(again), JSON.stringify(first));';
  const some = expectStyle ? "expect(first.some((o) => 'returned' in o)).toBe(true);" : "assert.ok(first.some((o) => 'returned' in o));";
  const held = [...loadPreamble(globals, dialect, importFrom, typed), ...((dialect === 'vitest' || dialect === 'jest') && !broken('runner-lacks') ? [...(lacking ?? new Map())].sort(([a], [b]) => (a < b ? -1 : 1)).map(([spec, names]) => handleStub(spec, names, new Set(), dialect === 'jest' ? 'jest' : 'vi', typed, false, [], true)) : [])]; // (lane q-runner, design/global-object-names.md) `globals`: the global object's browser names the load reads, set first
  const vias = [{ binding, defaultExport }], head = held.length ? d.head.replace(SPY[dialect].from, SPY[dialect].to) : d.head;
  // (design/observed-members.md) the members no world value shaped, asserted on the runner's first observation of each input
  const members = { asserted: 0, left: [] }, memberLines = [];
  if (!agreementOnly && !broken('observed-members')) [...texts.keys()].forEach((key, k) => {
    const m = observedMembers(caseAt.get(key));
    for (const x of m.left) if (members.left.length < 40) members.left.push({ input: k, path: x.path, why: x.why });
    for (const x of m.asserted) {
      if (memberLines.length >= OBSERVED_MEMBERS) { if (members.left.length < 40) members.left.push({ input: k, path: x.path, why: 'past the bound of stated members' }); continue; }
      let src; try { src = toSource(x.value); } catch { if (members.left.length < 40) members.left.push({ input: k, path: x.path, why: 'a value the observed form does not restate' }); continue; }
      const got = `first[${k}].returned${x.path.map((p) => `?.[${JSON.stringify(p)}]`).join('')}`;
      memberLines.push(`    if ('returned' in first[${k}]) ${expectStyle ? `expect(${got}).toEqual(${src});` : `assert.deepStrictEqual(${got}, ${src});`}`);
      members.asserted++;
    }
  });
  // (lane r3-no-observation, the lead's wording) when every observed call throws in the repository's runner, there is no
  // observation: the case is skipped and says why, with the first thrown value (the next thing to read: why the real
  // setting refuses what lean's world accepted), never a failed test, so the checker counts no evidence and decides no
  // file. vitest: the test context's skip with its note; node:test: the context's skip; mocha: this.skip(). jest has no
  // skip at run time: the case FAILS with the note as its message, so it never counts as a passed test (the lead: lean's
  // side is safe alone). The note's first words are fixed: `lean: no observation:`. LEAN_BREAK=no-observation: the case fails on "returns on one at least"
  const noObs = broken('no-observation') ? null : (() => {
    const note = `\`lean: no observation: every one of the \${first.length} input(s) threw in this runner; the first threw \${JSON.stringify(first[0].threw).slice(0, 300)}\``;
    const skip = runnerRow(dialect)?.skip?.(note) ?? null; // (lane m-reach) the runner's row: its skip at run time and its case head
    return { fn: runnerRow(dialect)?.skipFn ?? 'async () => {',
      lines: [skip ? `    if (!first.some((o) => 'returned' in o)) { console.warn(${note}); ${skip}; return; }` : `    if (!first.some((o) => 'returned' in o)) throw new Error(${note});`] };
  })();
  const text = [head, ...(held.length ? ['', ...held, dialect === 'jest' ? jestRequire(vias, importFrom) : importLine(vias, importFrom)] : [importLine(vias, importFrom)]), '',
    "// lean chose these inputs; the outcome is the one this repository's runner gives (lean design/observed-in-runner.md)",
    ...OBSERVED_SHAPE, ...(inRender ? [OBSERVED_RENDER] : []),
    'const INPUTS = [', ...[...texts.keys()].map((t) => `  () => ${t},`), '];', '',
    `describe(${JSON.stringify(`${unit}, observed in the repository's runner`)}, () => {`,
    `  it(${JSON.stringify(`gives the same outcome twice on each of ${texts.size} input(s), and returns on one at least`)}, ${noObs ? noObs.fn : 'async () => {'}`,
    '    const first = [], again = [];',
    `    for (const make of INPUTS) first.push(await seen(() => ${inRender ? `rendered(() => ${binding}(...make()))` : `${binding}(...make())`}));`,
    ...(noObs ? noObs.lines : []),
    `    for (const make of INPUTS) again.push(await seen(() => ${inRender ? `rendered(() => ${binding}(...make()))` : `${binding}(...make())`}));`,
    `    ${same}`, `    ${some}`, ...memberLines, '  });', '});', ''].join('\n');
  return { text, cases: texts.size, inputs: [...texts.values()], ...(held.length ? { packages: [...lacking.keys()].sort() } : {}), ...(broken('observed-members') ? {} : { members }) };
}

async function writeRoute({ candidate, loadWorld: expectedLoad = null, publicCall = null, proveRoute = null, sourceName = null, unit, spec, decl = null, declared = null, handedParams = null, nullable = false, exactOptional = false, cases: drawn = [], script = null, statements = null, lines = null, seed = 1, ms = 2000, options, load, project, specifiers = [], specifierKinds = null, heldGlobals = [], reading = null, drawCaller = null, drawMember = null, searchOwn = null, record: behaviourRecord = null }, pick = { route: null, through: null, other: null, attempt: 0 }) {
  // the unit as the repository's runner imports it: a top-level binding the module exports under its own name, or its default
  let exported = spec?.exported ?? null, binding = unit.includes('.') ? null : unit;
  const routed = pick.publicCall && publicCall;
  if (routed) { binding = routed.binding; exported = binding; }
  const componentSource = !broken('component-source') && !!sourceName && isComponent(String(sourceName).replace(/\.[cm]?[jt]sx?$/, ''));
  // (m-hard-ask, design/component-render.md) a component's compiled function is called by its framework alone, with an
  // internal renderer: a test calls it through the row's public render entry (the emitted module's RENDERED unit), never
  // directly. LEAN_BREAK=component-render: the compiled function called as any function, as before
  const renderEntry = componentSource && !broken('component-render') ? renderEntryOf(sourceName) : null;
  if (renderEntry && exported === 'default') exported = false; // tested through its callers: the rendering (RENDERED) calls it
  // (lane hs-runner-manifest) the runner is read for the test lean writes (its place), so a manifest whose test command names
  // it by a glob names its runner; node:test's module mocks when that run's flags hold them and the test is an ES module
  const { runner, dir, run } = runnerOf(candidate, { testFile: placeOf(candidate, unit, null, broken('new-test-source-name') ? null : sourceName).file, sourceName });
  const dialect = runner ?? 'vitest';
  const mocks = moduleMocks(runner, run) && esModuleAt(placeOf(candidate, unit, null, sourceName).file);
  // (lane w9ct) the record's reading of the unit's statements beside every stop: which the drawn inputs (the unit's own,
  // a caller's, a receiver's) completed, and for each statement none did, why (behaviour.mjs gapReason, one text in both
  // paths); a member's gap also names the receiver fields it reads (readsAt). `kept` and `kills` once the test has them
  let own = null;
  const behaviour = (kept = null, kills = null, source = behaviourRecord) => { if (!source?.statements.length) return null; const table = statementTable(source, { kept, mutants: kills?.planted ?? null }); return behaviourRecord.summary = summaryOf(source, table, { readsAt: (line) => (own ? readsAt(candidate, reading, unit, line) : null) }); };
  const noteOf = () => { const s = behaviour(); return s ? { statements: { listed: s.statements.length, reached: s.statements.filter((x) => x.status !== 'unreached').length, gaps: s.gaps } } : {}; };
  // (lane hs-writer-stops) the drawn cases whose spied callbacks' calls name a restated handle by its literal (handedBody)
  const restatedNote = () => { const n = [...drawn, ...(pick.through?.cases ?? [])].filter((c) => c.callbackArgsRestated).length; return n ? { callbackArgsRestated: n } : {}; };
  const cover = (reason, extra = {}) => ({ kind: 'new:coverage', phase: 'test', reason, ...noteOf(), ...extra, ...restatedNote() });
  // (lane r3-no-real-kill) a written test imports the unit's module before any stub is set: a load that starts, signals or
  // ends a process (`process.kill(pid)` at a module's top level) would do it in the runner, whatever the test stubs
  // later. No test of such a unit is written. LEAN_BREAK=no-real-kill: as before
  if (!broken('no-real-kill')) { const m = drawn.map((c) => JSON.stringify(c.load ?? null).match(PROCESS_ACT_TEXT)).find(Boolean); if (m) return { ...cover(`no test: the unit's module, while it loads, asks the world to start, signal or end a process (${m[0]}), which a written test never does for real`), processAct: m[0] }; }
  // (lane r3-no-real-act) a stated test keeps the module's other load acts out: it mocks each module the load asked
  // (vi.mock, hoisted above the import) and a script's test imports it under its stubs; the observed form and the module
  // test, which stub nothing, refuse on the acts the load noted (observedRecord, writeModuleTest)
  // (the lead, design/observed-in-runner.md) no case the writer can restate: the unit is observed in the repository's
  // runner on its drawn plain inputs. A function the module exports by name, called directly (a member, a script, a
  // unit reached through its callers or needing an export keep the refusal: observed/no-stated-input).
  // LEAN_BREAK=observed-in-runner: the refusal, as before
  const legacyObservedRecord = (refusal, independent) => {
    const inputs = independent ?? drawn;
    if (broken('observed-in-runner') || !binding || own || through || needsExport || (!!script && !broken('new-test-script'))) return null;
    if (!broken('hooks-stated') && hookCaller(candidate, unit) && !rendersAt(placeOf(candidate, unit, runner, broken('new-test-source-name') ? null : sourceName).file)) return null; // (lane r3-react-reader) a hook's caller called plainly throws in the runner: no observation stands without a render
    // (lane r3-observed-stable, design/observed-stable.md) a drawn call that read a clock no runner fakes (performance.now,
    // process.hrtime) gives two different outcomes on two calls of the same version, or the same one by luck when the clock
    // did not move: no observation of it is evidence. Such cases are dropped; with none left there is no observed test, and
    // the refusal says why. LEAN_BREAK=observed-stable: every drawn case is observed, as before
    const reads = (c) => [...(c.world?.trace ?? []), ...(c.world?.answers ?? [])];
    const unstable = (c) => reads(c).some((a) => a && typeof a.path === 'string' && surfaceOf(a, specifiers).clock);
    const steady = broken('observed-stable') ? inputs : inputs.filter((c) => !unstable(c));
    // (lane r3-no-real-kill) a test never runs an act that signals or ends a process for real: the observed form calls the
    // unit with no stub, so a drawn case that asked the world to kill a process (process.kill, a child's kill), to end
    // this one (process.exit, process.reallyExit, process.abort) would do it in the repository's runner, on a drawn number
    // (`process.kill(0)` signals the whole process group). Such a unit gets no observed test; the refusal says which act.
    // The stated form keeps its stub of the act. LEAN_BREAK=no-real-kill: observed as before
    if (!broken('no-real-kill')) {
      const noted = broken('no-real-act') ? null : inputs.flatMap((c) => c.acts ?? [])[0]; // (lane r3-no-real-act) what the world noted, first
      const act = (noted ? { op: noted.at === 'load' ? 'at load' : 'call', path: `${noted.path}: ${noted.act}` } : null) ?? inputs.flatMap(reads).find((a) => a && typeof a.path === 'string' && (a.op === 'call' || a.op === 'get') && PROCESS_ACT.test(a.path))
        ?? (() => { const m = [...inputs.map((c) => JSON.stringify(c.load ?? null)), String(refusal?.reason ?? '')].map((t) => t.match(PROCESS_ACT_TEXT)).find(Boolean); return m ? { op: 'at load', path: m[0] } : null; })(); // the module's load too (its record, or the refusal naming what loading asked): the observed test imports it
      if (act) return { ...refusal, reason: `${refusal.reason}; no observed test: a drawn call asked the world to change the machine outside the test's own folder (start, signal or end a process, change a file, open a connection) (${act.op} ${act.path}), which a written test never does for real`, processAct: act.path };
    }
    if (!steady.length && inputs.length) return { ...refusal, reason: `${refusal.reason}; no observation stands: each of the ${inputs.length} drawn call(s) read a clock no runner fakes, so the same version would differ from itself between two calls (or agree by luck)`, observedDropped: inputs.length };
    // the record says it in a field, not only in words (the checker reads the field first): `clockDropped` the drawn cases
    // dropped for such a read (0: none read one); under LEAN_BREAK=observed-stable `clockRead`, whether any case read one
    const clockNote = broken('observed-stable') ? { clockRead: inputs.some(unstable) } : { clockDropped: inputs.length - steady.length };
    const cases = steady;
    const typeRefused = nodeTypeRefusal(candidate, dialect); // (lane m-hard-survivors-writer-faults, design/node-module-type.md)
    if (typeRefused) return { ...refusal, reason: `${refusal.reason}; no observed test: ${typeRefused}` };
    const at = placeOf(candidate, unit, runner, broken('new-test-source-name') ? null : sourceName);
    if (!broken('w9dn-js-import') && /^\.[cm]?js$/.test(path.extname(candidate))) at.importFrom += path.extname(candidate);
    if (/^\.[cm]?tsx?$/.test(path.extname(candidate)) && !broken('node-import-form') && wholeNames(at.file, dialect)) at.importFrom += path.extname(candidate); // (m-reach, node-import-form) as writeNewTest's
    const got = observedText({ unit, binding, defaultExport: exported === 'default', importFrom: at.importFrom, dialect, cases, agreementOnly: !!independent, inRender: hookCaller(candidate, unit) && rendersAt(at.file), lacking: independent ? null : lackingOrHeld(candidate), typed: /\.[cm]?tsx?$/.test(at.file), globals: independent ? [] : globalObjectLoads(candidate, at.file, dialect) }); // (lane p-runner-fail) a hook's caller is called inside a render; the packages the runner cannot resolve mocked
    if (!got) return null;
    if (runnerRow(dialect)?.defaultCompiler && !broken('jest-module-kind') && jestTestForm(at.file).unread) return { ...refusal, reason: `${refusal.reason}; no observed test: ${jestTestForm(at.file).why}` }; // (m-hard-ask, design/command-wrappers.md)
    const observedForm = runnerRow(dialect)?.defaultCompiler && !broken('jest-module-kind') && jestTestForm(at.file).cjs ? cjsJestText(got.text) : got.text; // (lane m-hard-survivors-writer-faults, design/jest-test-form.md)
    if (observedForm === null) return { ...refusal, reason: `${refusal.reason}; no observed test: ${jestTestForm(at.file).why}, and its text keeps an import or export statement` };
    return withAbsent(candidate, { kind: 'new:proposed-test', unit, file: path.relative(dir, at.file), runner: runner ?? 'unknown (vitest dialect)', dialect, cases: 1 /* the runner's count: one case holds every input */, closed: 0, usable: 0,
      observed: { inputs: got.cases, drawn: cases.length, ...(independent ? {inputIndices:got.inputs} : {}), ...clockNote, instead: String(refusal?.reason ?? '').slice(0, 400), ...(got.packages ? { packages: got.packages } : {}), ...(got.members ? { members: got.members } : {}) }, ...noteOf(), world: { asked: 0, stubs: 0, calls: 0, surfaces: [] }, text: untypedText(observedForm, at.file, dialect === 'jest' && tsJestAt(candidate)) }); // (lane p-runner-fail) untypedText
  };
  const observedRecord = refusal => {
    const old = legacyObservedRecord(refusal);
    if (broken('load-observed') || broken('observed-in-runner')) return old;
    const allThrew = drawn.length>0 && drawn.every(c => Object.hasOwn(c.outcome ?? {},'threw'));
    if (!allThrew && !drawn.some(c => c.world || c.acts?.length)) return old;
    // The real runner may return where the model threw. It must actually do
    // so for the checker to confirm an observation; an explicit void/never
    // contract gives this writer no observable return to request.
    const runnerMayReturn = allThrew && !decl?.voidLike && decl?.returns !== 'never';
    const inspected = [];
    const project = projectRootOf(candidate);
    const proposedPath = placeOf(candidate, unit, runner, broken('new-test-source-name') ? null : sourceName).file;
    const page = runnerHasPage(environmentOf(proposedPath, {serverRender:false}));
    for (const c of drawn) {
      const trace = assessRequests({...c.requestsAtLoad, project, page, call:c.world?.trace ?? [],
        answers:c.world?.answers, graph:c.world?.graph, acts:c.acts, pending:c.world?.pending?.length || c.world?.timers?.pending?.length});
      const printable = Array.isArray(c.args) && frozenData(c.args);
      let reason = trace.reason;
      if (!reason && (!declared || c.via || c.receiver || c.standIn || !printable ||
          admitted(declared,c.args.map(arg => fromRendered(arg)),{nullable,exactOptional}) !== 'yes')) reason = 'no-admitted-literal';
      if (!reason && ((!runnerMayReturn && (!Object.hasOwn(c.outcome ?? {},'returned') || !frozenData(c.outcome.returned) || c.outcome.returned?.$undefined)) ||
          c.drives?.length || c.callbacks?.length)) reason = 'no-observable-return';
      if (!reason && (!runner || !binding || own || through || needsExport || script)) reason = 'no-direct-runner-call';
      inspected.push({c, key:printable ? JSON.stringify(c.args) : null, trace, reason});
    }
    // A load precedes every call. The runner cannot choose a different load.
    // Likewise two equal input literals cannot select different world histories.
    const failedLoad = inspected.some(r => !r.trace.allowed && r.trace.phase === 'load');
    const unsafeInputs = new Set(inspected.filter(r => !r.trace.allowed).map(r => r.key));
    const qualified = [], samples = [], decisions = {}, requestKinds = {load:{},call:{}};
    let answerableInputs = 0;
    for (const r of inspected) {
      const decision = r.reason ?? (failedLoad ? 'other-load-refused' : unsafeInputs.has(r.key) ? 'same-input-refused' : 'eligible');
      for (const phase of ['load','call']) for (const [kind,n] of Object.entries(r.trace.kinds[phase]))
        requestKinds[phase][kind] = (requestKinds[phase][kind] ?? 0) + n;
      if (r.trace.allowed && !failedLoad && !unsafeInputs.has(r.key)) answerableInputs++;
      if (decision === 'eligible') qualified.push(r.c);
      decisions[decision] = (decisions[decision] ?? 0) + 1;
      if (samples.length < OBSERVED_INPUTS) samples.push({input:r.c.i,...r.trace,decision});
    }
    // A refused load applies to all inputs. Keep its evidence even if the
    // first draw which encountered it fell outside the sample prefix.
    const first = inspected.find(r => r.trace.phase==='load') ?? inspected.find(r => !r.trace.allowed);
    const firstRefusal = first && {input:first.c.i, ...first.trace.firstRefused, trace:first.trace.trace, omitted:first.trace.omitted};
    const closedArea = {drawn:drawn.length, answerableInputs, eligible:qualified.length, requestKinds, decisions, samples,
      ...(firstRefusal && {firstRefusal})};
    // The earlier writer already chose this proposal. Its runner remains its
    // judge. Report the new assessment beside it without changing its bytes.
    if (old?.observed) return {...old, loadObservation:closedArea};
    if (!qualified.length) return {...(old ?? refusal), closedArea};
    const proposal = legacyObservedRecord(refusal, qualified);
    if (!proposal?.observed) return {...(proposal ?? refusal), closedArea};
    if (allThrew) closedArea.modelThrewOnEveryInput = true;
    proposal.observed.closedArea = closedArea;
    return proposal;
  };
  const at = (t) => lines?.[t] ?? t;
  // (lane w9bg, design/w9bg-scripts.md) a unit of a script (a module that exports nothing, new-unit.mjs isScript): its
  // cases are the body's runs (scriptCases), each a test that imports the script afresh under its stubs and asserts the
  // requests it made; the unit's statements the body's calls complete are the bar, as a call's are
  const scripted = !!script && !broken('new-test-script');
  if (scripted && (dialect === 'node:test' || dialect === 'mocha')) return cover(`the unit ${unit} belongs to a script, which ${dialect} imports once per process (no module registry a case resets): no test imports it under each case's stubs`);
  if (scripted && !script.cases.length) return cover(`the unit ${unit} belongs to a script whose body no run completed or rejected${script.refused ? ` (${script.refused})` : ''}`);
  // (lane w9bg) LEAN_BREAK=new-test-script-reach: a script's test is proposed with no bar (its unit's statements unread)
  const listed = scripted && broken('new-test-script-reach') ? [] : statements ?? [];
  // (lane w9be) a top-level unit no export names and no script holds: the cases are the calls of its exported callers that
  // complete its statements
  // LEAN_BREAK=new-test-through-order: the callers are looked for before a script's runs (a script has no export to call)
  let cases = scripted ? script.cases : drawn, through = null, needsExport = null;
  if (binding && exported === false && (!scripted || broken('new-test-through-order'))) {
    through = pick.through ??= await timedStage('callers', () => throughCallers({ candidate, unit, reading, drawCaller, listed, at })); // (lane hs-writer-route-fallback) drawn once for both routes
    // (lane w9dq, design/w9dq-export-test.md) no exported caller completes the unit on a drawn input: the unit's own closed
    // calls are the cases and the test imports it under an export the proposal adds (needs.export: one `export ` per
    // declaration statement of the name); a unit the file cannot export that way (not a top-level declaration, a CommonJS
    // module) keeps the refusal. LEAN_BREAK=w9dq-export-test: the refusal stands, as before
    if (through.refused && renderEntry) return cover(`${through.refused}; a component's compiled function is called through its rendering alone`); // (m-hard-ask, design/component-render.md)
    if (through.refused && !broken('w9dq-export-test') && drawn.length && !renderEntry) { // (m-hard-ask) a component's function has no call of its own to export
      const edits = exportEdits(reading, candidate, unit);
      if (edits.length) { needsExport = { name: unit, edits, tried: through.tried ?? [], refused: through.refused }; cases = drawn; }
    }
    // (lane hs-writer-marks, design/hs-writer-marks.md) the callers' cases reach the unit, but its own drawn calls complete
    // more of its statements: the unit's own calls are the cases, under the export the proposal adds, as when no caller
    // reaches it. The routes are compared by the statements their cases complete (`listed`), never by a name.
    // LEAN_BREAK=hs-writer-marks-route: the callers' cases whenever one reaches the unit, as before
    if (!through.refused && !broken('hs-writer-marks-route') && drawn.length && listed.length) {
      const reachedBy = (xs) => new Set(xs.flatMap((x) => x.reached ?? []).filter((t) => listed.includes(t)));
      const viaCallers = reachedBy(through.cases), own = reachedBy(drawn);
      const edits = own.size > viaCallers.size ? exportEdits(reading, candidate, unit) : [];
      if (edits.length) { needsExport = { name: unit, edits, tried: through.tried ?? [], refused: `the unit ${unit}'s exported callers complete ${viaCallers.size} of its ${listed.length} statements on drawn inputs, its own calls ${own.size}` }; cases = drawn; }
    }
    // (lane hs-writer-route-fallback) the callers reach the unit and the file can export it: both routes exist, the one not
    // taken is `pick.other`, written by writeNewTest when this one gives no test. `pick.route` set: that route is the one
    // written now (the other gave none)
    if (!through.refused && !broken('w9dq-export-test') && drawn.length) {
      const edits = needsExport ? needsExport.edits : exportEdits(reading, candidate, unit);
      if (edits.length) {
        pick.other = needsExport ? 'callers' : 'own';
        if (pick.route === 'own' && !needsExport) { needsExport = { name: unit, edits, tried: through.tried ?? [], refused: `the unit ${unit}'s exported callers' cases gave no test${pick.firstReason ? ` (${String(pick.firstReason).slice(0, 240)})` : ''}` }; cases = drawn; }
        else if (pick.route === 'callers' && needsExport) needsExport = null;
      }
    }
    if (through.refused && !needsExport) return cover(through.refused, through.extra);
    if (!needsExport) cases = through.cases;
  }
  // (lane w9bj, design/w9bj-methods.md) a class member: its cases are its calls on the receivers a test builds (new-unit.mjs
  // memberCases), its binding its class's export; the test builds the receiver and calls the member on it
  let receivers = null;
  if (!binding && !scripted && drawMember && !broken('new-test-receiver')) {
    const d = await drawMember();
    own = d.member; receivers = d.receivers ?? null;
    if (!own) return cover(`the unit ${unit} is a member lean could not draw: ${d.reason ?? 'its declaration was not read'}`);
    // (lane w9dq) a member of a class no export names: the test imports the class under the export the proposal adds
    // (needs.export on the class's declaration) and builds the receiver as it would; a class the file cannot export that
    // way keeps the refusal. LEAN_BREAK=w9dq-export-test: the refusal stands, as before
    if (!own.exported && !broken('w9dq-export-test') && d.cases?.length) {
      const edits = exportEdits(reading, candidate, own.class);
      if (edits.length) { needsExport = { name: own.class, edits, tried: [], refused: `the unit ${unit} is a member of ${own.class}, a class its module does not export` }; own = { ...own, exported: own.class }; }
    }
    if (!own.exported) return cover(`the unit ${unit} is a member of ${own.class}, a class its module does not export: the repository's runner cannot import it (needs a stub)`);
    binding = own.exported === 'default' ? own.class : own.exported; exported = own.exported;
    cases = d.cases;
  }
  // (lane w9ct) a caller's or a receiver's cases are inputs of the unit's record too (the unit's own draws are already in it)
  if (behaviourRecord && cases !== drawn) for (const c of cases) addInput(behaviourRecord, { i: c.i, family: c.script ? 'script' : c.via ? 'caller' : own ? 'receiver' : 'seeded', step: c.step ?? null, args: c.args ?? null, receiver: c.receiver ?? null, admitted: 'yes', outcome: Object.hasOwn(c.outcome ?? {}, 'threw') ? { threw: c.outcome.threw } : { returned: c.outcome?.returned }, completed: c.reached ?? null, taken: c.taken ?? null, asked: !!c.world, ...(c.via ? { via: c.via.name } : {}) });
  const reachedAny = new Set(cases.flatMap((c) => c.reached ?? []));
  // a case is usable when its arguments and outcome print as values (an argument lean answers member by member is an input
  // stub, lane w9al; a callback lean drew is a spy, lane w9am), every request it made of the world, its drives' included,
  // is one a stub answers with what lean answered (lane w9al worldOf, lane w9as), and what it handed out the test calls as
  // lean drove it (lane w9am usableCase); each refusal is counted by its reason, the surfaces no stub answers are kept
  const imported = importsOf(candidate), refusals = [], whys = new Map();
  const runnerSurface = cases.some((c) => c.world) ? runnerSurfaceOf(candidate) : null; // (lane w9cs3) rule 1
  for (const c of cases) { c.runner = runnerSurface; c.drives = runnerDrives(c.drives, { trace: c.world?.trace, answers: c.world?.answers, outcome: c.outcome }, runnerSurface); }
  const specs = [...new Set([...specifiers, ...imported.keys()])];
  const opts = { binding: own ? calleeOf(null, binding, own) : binding ?? unit, member: own, classBinding: binding, dialect, handedParams, defs: declared?.defs ?? {}, nullable, paramNames: (declared?.params ?? spec?.params ?? []).map((p) => p.name), typed: /\.[cm]?tsx?$/.test(candidate) };
  // (lane w9bh) a case through a caller hands out, and is handed, what the caller's declaration says: its handed-out
  // functions' parameters, its definitions, its parameter names; it calls the caller by its binding (viaOf)
  // LEAN_BREAK=new-test-through-cases: a caller's case is judged with the unit's own declaration
  const optsOf = (c) => {
    if (!c.via || broken('new-test-through-cases')) return { ...opts, isAsync: c.thenable || !!spec?.isAsync };
    const vd = c.via.spec?.declared;
    return { ...opts, binding: viaOf(c) ? calleeOf(c, binding, own) : opts.binding, member: viaOf(c)?.member ?? null, classBinding: viaOf(c)?.binding ?? binding, handedParams: c.via.spec?.handedParams ?? null, defs: vd?.defs ?? {}, paramNames: (vd?.params ?? c.via.spec?.params ?? []).map((p) => p.name), isAsync: c.isAsync };
  };
  // count false (lane w3d): a searched input judged by the same gates, its refusals not counted among the draws'
  const admit = (c, count = true) => {
    const no = (why, refused = null) => { admit.why = (admit.note ? `${why} (${admit.note})` : why) + (typeof refused === 'string' && refused ? `: ${refused.slice(0, MEASURE_SEARCH ? 900 : 140)}` : ''); admit.note = null; if (!count) return false; whys.set(why, (whys.get(why) ?? 0) + 1); if (refused) refusals.push(refused); return false; };
    const spied = new Set((c.callbacks ?? []).map((x) => x.path));
    // (lane w9bj) a receiver's handles: the constructor's drawn arguments (`ctor<k>`), the plain object's fields (`this`)
    const handles = broken('new-test-world') ? [] : inputHandles([...c.args, ...(c.receiver?.args ?? [])], spied);
    if (handles && c.receiver?.kind === 'object') handles.push('this');
    if (handles && c.receiver) c.handles = handles;
    // (lane w9cq) a reach every entry of which a stub at load answers: those packages are stubbed, and the handles they make
    // that the outcome holds are stated as the bindings that hold them (loadsOf, boundOf)
    const loads = loadsOf(c, dialect, mocks);
    if (!loads && (c.importValues || Object.hasOwn(c, 'importCall') ||
        [...(c.world?.graph?.load?.notes?.keys() ?? [])].some((entry) => entry.startsWith('host argument ') || entry.startsWith('host identity '))))
      return no('stub', 'incomplete import observations');
    c.loads = loads; c.bound = boundOf(c, loads, opts.binding, dialect);
    // (lane m-hard-ask, design/new-unit-installed.md) an outcome value the run found identical to a binding a module of the
    // repository exports (new-unit.mjs boundOutcome) is stated by importing that binding. LEAN_BREAK=new-unit-installed: none
    if (realGraph()) for (const b of c.realBound ?? []) c.bound.set(b.key, { held: { file: b.file, name: b.name }, expr: b.name === opts.binding || RESERVED.test(b.name) ? `${b.name}_held` : b.name });
    // (lane hs-thrown-class) a throw of the unit's own construction of a package class: asserted by the class, no value stated
    const made = thrownConstruction(c, dialect); c.thrownMade = made && !made.refused ? made : null;
    if (made?.refused && holdsWorld(c.outcome.threw)) return no('thrownMade', made.refused);
    const outcome = c.thrownMade ? null : c.outcome.returned ?? c.outcome.threw; // a function the unit handed out is w9am's to call (LEAN_BREAK=new-test-drives: a value of the world, as before it)
    const outcomeWorld = (bound) => holdsWorld(broken('new-test-drives') ? outcome : withoutHandles(outcome, takenOf(spied, bound)));
    const outcomeNo = () => no(broken('new-test-drives') && c.drives?.length ? 'driveOff' : c.drives?.length && drivesAsk(c, spied) ? 'driveWorld' : 'world'); // the drive's reason first (lane w9am)
    // (lane hs-http-server, design/hs-http-server.md) an outcome that holds handles of lean's world (a server the unit made
    // and returns) is judged again once the case's world is: a handle the case's stubs make and restate as a literal (the
    // call's answer, madeHandle) is that literal in the test, the same object the unit returns (asserted as it, toSource
    // `bound`). LEAN_BREAK=hs-http-server: a value of the world, refused here, as before
    const heldMade = handles !== null && !broken('hs-http-server') && !Object.hasOwn(c.outcome, 'threw') && !broken('new-test-drives') && fakesIn(outcome).size > 0 && outcomeWorld(c.bound);
    if (handles === null || (!heldMade && outcomeWorld(c.bound))) { admit.note = handles === null ? `an argument holds a value of the world no input stub restates (${inputHandlesWhy([...c.args, ...(c.receiver?.args ?? [])], spied) ?? 'not named'})` : `the outcome holds a value of the world: ${String(JSON.stringify(outcome)).slice(0, 110)}`; return outcomeNo(); } // admit.note (design/search-trace.md): which condition refused, for the measuring aid
    if (broken('new-test-drive-stubs') && c.drives?.length && asksWorld(c, spied)) return no(drivesAsk(c, spied) ? 'driveWorld' : 'driveStubs'); // each lane alone: no case with drives meets the world's stubs
    if (c.worldWhole) { c.world = c.worldWhole; c.drives = c.drivesWhole; c.left = c.leftWhole; } // (lane w9eq) judged afresh: a view an earlier judgement left is no request's
    let aidView = ''; // (design/search-trace.md) the measuring aid: what the set-aside view saw
    if (MEASURE_SEARCH) aidView = `spied ${JSON.stringify([...spied]).slice(0, 80)}; drives ${(c.drives ?? []).map((d) => `${d.$fn}${d.undriven ? '(undriven)' : ''}`).join(',')}; spied calls ${JSON.stringify((c.world?.answers ?? []).filter((a) => a.op === 'call' && spied.has(a.path)).map((a) => ({ ran: a.ran ?? null, cb: !!a.callback, args: JSON.stringify(a.args ?? null).slice(0, 330) }))).slice(0, 800)}; outcome holds ${(JSON.stringify(c.outcome ?? null).match(/"\$fn":"#[^"]*"/g) ?? []).slice(0, 6).join(' ')}`;
    if (!broken('handed-instances') && spied.size && c.drives?.length) { const v = stubRunView({ world: c.world, drives: c.drives, outcome: c.outcome, spies: spied }); if (MEASURE_SEARCH) aidView = `view ${v ? `aside ${[...v.aside].join(',')}` : 'none'}; ${aidView}`; if (v) { c.world = v.world; c.drives = v.drives; c.reached = ownReach(c, v.aside); } } // (the lead, design/handed-instances.md) a function handed only inside a spied callback's call is no function the test drives
    let w = worldOf(c, { specifiers: specs, dialect, mocks, handles, spied, loads, kinds: specifierKinds });
    if (w.refused && c.methods?.length) { // (lane w9eq) a request a receiver's own method's run made: that method is the test's spy
      const s = methodStubs(c, (seen, made) => worldOf(seen, { specifiers: specs, dialect, mocks, handles: [...handles, ...made], spied, loads, kinds: specifierKinds }));
      if (s?.ok) { c.world = s.world; c.drives = s.drives; c.made = s.made; handles.push(...s.handles); w = { answers: s.answers, ...(s.timers ? { timers: s.timers } : {}) }; if (c.left) c.left = s.wrote ? Object.fromEntries(Object.entries(c.left).filter(([k]) => !s.wrote.has(k))) : {}; } else if (s?.refused) w = s; // the fields a stubbed run wrote are its own: not asserted
    }
    // (lane hs-newcode-callbacks) a case still refused is judged again with the stubs running the functions the unit handed
    // the world's calls, lean's drives of those set aside (stubRunView); the earlier judgements keep their order and outcome
    if (w.refused && !broken('hs-world-callbacks')) {
      const v = stubRunView(c), seen = v ? { ...c, world: v.world, drives: v.drives } : c;
      const r = worldOf(seen, { specifiers: specs, dialect, mocks, handles, spied, loads, kinds: specifierKinds, runs: true });
      if (!r.refused) { if (v) { c.world = v.world; c.drives = v.drives; c.reached = ownReach(c, v.aside); } c.made = seen.made; c.stubRuns = true; w = r; } // the mutant replay is judged through the same view (killsOf)
      else if (r.refused !== w.refused && !broken('m-world-runs-said')) w = { ...w, refused: `${w.refused}; with the stubs running the functions it hands: ${r.refused}` }; // (lane m-world-restate) the second judgement's own stop, named
    }
    if (w.refused) return no(drivesAsk(c, spied) ? 'driveWorld' : 'stub', MEASURE_SEARCH && drivesAsk(c, spied) ? `${w.refused} [${aidView}] [driven: ${[...AID_DRIVE_FNS].map(([k, t]) => `#${k} ${t.replace(/__lean_site[^;]*;\s*/g, '')}`).join(' | ').slice(0, 420)}]` : w.refused); // a drive that asked the world: the drive's reason first (lane w9am)
    if (heldMade) { const bound = new Map(c.bound ?? []); for (const h of c.made ?? []) if (fakesIn(outcome).has(h)) bound.set(h, { expr: inputName(h) }); if (outcomeWorld(bound)) return outcomeNo(); c.bound = bound; } // (lane hs-http-server) the outcome's handles the stubs made
    c.worldAnswers = w.answers; c.timers = w.timers ?? null; // (lane hs-writer-timers) the fake timers' plan of the case
    // (the lead, design/held-refs.md) a member of an input that a handle of a stubbed module answered (the search made the
    // two one object: `ref:<its path>`): named as the outcome's module handles are. LEAN_BREAK=held-refs: an empty object
    for (const [q, p] of c.oneWith ?? []) { // the other direction: the package's value was answered by the input's handle at q; written as the input's member being the stub's, when the case read nothing below it
      if ((c.worldAnswers ?? []).some((x) => x.kind === 'input' && typeof x.path === 'string' && x.path !== q && [`${q}.`, `${q}[`, `${q}(`].some((s) => x.path.startsWith(s)))) continue;
      for (const x of c.worldAnswers ?? []) if (x.kind === 'input' && x.held && x.path === q && !x.heldOf) x.heldOf = p; }
    for (const a of c.worldAnswers ?? []) { if (a.kind !== 'input' || !a.held || !a.heldOf || c.bound?.has(a.heldOf)) continue; const b = stubMemberExpr(a.heldOf, loads, dialect); if (b) (c.bound ??= new Map()).set(a.heldOf, b); }
    if (handles.length) { c.argsShown = inputArgs(c.args, handles); if (c.receiver?.args) c.receiver.argsShown = inputArgs(c.receiver.args, handles); }
    // (lane r3-fake-throws) a case that threw after its run read a test runner's own module (vitest, @jest/globals, …) is
    // no stated case: the draw answered that module with lean's handle (`jest.fn()` a handle, its `.mockReturnValue` then
    // no function: TypeError), while the repository's runner gives its own module, which the test does not stub. So the
    // throw is lean's world's, not the unit's (Checkmate's createMockLogger: "Received function did not throw" in jest).
    // A returned case keeps its rules. LEAN_BREAK=fake-throws: kept, as before
    if (!broken('fake-throws') && Object.hasOwn(c.outcome ?? {}, 'threw') && !c.thrownMade) { const r = (c.world?.trace ?? []).find((a) => typeof a?.path === 'string' && a.path.startsWith('module:') && runnerModulePath(a.path)); if (r) return no('runnerThrow', `${r.op} ${r.path}: the case threw after lean's handle answered the runner's own module`); }
    const u = usableCase(c, { ...optsOf(c), stubbed: !broken('new-test-drive-stubs') });
    return u.ok || no(u.why, MEASURE_SEARCH && u.whyText ? u.whyText : null);
  };
  let usable = cases.filter((c) => admit(c));
  // (lane w3d, design/w3d-writer-reach.md) the statements the usable cases leave uncompleted: the reach search of the pair
  // path runs on them (reachSearch), each input it keeps a case of the test; (lane hs-writer-reach) a unit no export names
  // whose own draws are the cases (needsExport) is searched as an exported one is. LEAN_BREAK=hs-writer-reach-unexported: not
  const search = searchOwn && (!through || (needsExport && cases === drawn && !broken('hs-writer-reach-unexported'))) && (!own || searchOwn.member) && !scripted && !broken('new-test-search') ? await timedStage('search', () => reachSearch({ searchOwn, listed, usable, cases, admit, seed })) : null; // (lane hs-member-search) a member's search runs on its receiver cases
  if (search) for (const c of search.cases) {
    usable.push(c);
    if (behaviourRecord) addInput(behaviourRecord, { i: c.i, family: 'search', step: c.step ?? null, args: c.args ?? null, receiver: c.receiver ?? null, admitted: 'yes', outcome: Object.hasOwn(c.outcome ?? {}, 'threw') ? { threw: c.outcome.threw } : { returned: c.outcome?.returned }, completed: c.reached ?? null, taken: c.taken ?? null, asked: false, search: c.search });
  }
  if (search) for (const c of search.cases) for (const t of c.reached ?? []) reachedAny.add(t);
  // (design/writer-full-world.md) the full-world tier lane B's draws hold (fake.mjs enterWorld: every untyped read a handle,
  // no dead value along a chain of reads), as draws of the writer past its own: a unit that walks a chain of calls on what
  // it is handed meets a dead answer on every seeded draw and never completes its last statements. Each extra draw is kept
  // as the reach search keeps a case: it completes a statement no usable case completed, asks nothing the stubs leave
  // pending, meets the writer's gates (admit). LEAN_BREAK=writer-full-world: none
  if (searchOwn && !searchOwn.member && search !== null && !broken('writer-full-world')) {
    const done = new Set(usable.flatMap((c) => c.reached ?? [])), W = Math.ceil((searchOwn.maxInputs ?? 0) / WORLD);
    for (let k = 0; k < W; k++) {
      const recipe = { from: (searchOwn.maxInputs ?? 0) + k, changes: [], world: k };
      let a = null; try { a = await searchOwn.run(recipe); } catch { a = null; }
      if (!a?.case || callAsks(a.case) || !(a.case.reached ?? []).some((t) => listed.includes(t) && !done.has(t)) || !admit(a.case, false)) continue;
      const c = { ...a.case, i: WORLD_INDEX + k, draw: recipe.from, recipe, search: recipeText(recipe) };
      for (const t of c.reached ?? []) { done.add(t); reachedAny.add(t); }
      usable.push(c);
      if (behaviourRecord) addInput(behaviourRecord, { i: c.i, family: 'search', step: null, args: c.args ?? null, receiver: null, admitted: 'yes', outcome: Object.hasOwn(c.outcome ?? {}, 'threw') ? { threw: c.outcome.threw } : { returned: c.outcome?.returned }, completed: c.reached ?? null, taken: c.taken ?? null, asked: !!c.world, search: c.search });
    }
  }
  const searched = search ? { search: search.summary } : {};
  // (int5 merge) the reach search's cases joined above: the load filter below applies to them too
  // (lane w9do) the test imports the unit once (testText): the cases kept are those whose loads answered as most usable
  // cases' loads did (the first case's on a tie), each other one counted. LEAN_BREAK=w9do-load-answers: no load is set
  { const keyOf = (c) => (c.loads && c.load?.answers?.length && !broken('w9do-load-answers') ? JSON.stringify(c.load.answers) : ''); const n = new Map(); for (const c of usable) n.set(keyOf(c), (n.get(keyOf(c)) ?? 0) + 1);
    if (n.size > 1) { const best = [...n].sort((a, b) => b[1] - a[1])[0][0]; const other = usable.filter((c) => keyOf(c) !== best); whys.set('loadOther', other.length); for (const [k, cnt] of [...n].sort((a, b) => b[1] - a[1]).slice(0, 3)) refusals.push(`load group of ${cnt}: ${k.slice(0, 400)}`); usable = usable.filter((c) => keyOf(c) === best); } } // (lane w9fe) the record names the load groups
  const closed = cases.filter((c) => !c.world).length, asked = cases.length - closed; // a call that asked the world (its own requests, its drives', a callback's, Math.random) is no closed call
  const via = through && !needsExport ? `through ${[...new Set(cases.map((c) => c.via.name))].join(', ')}, ` : ''; // (lane w9be) the calls are the callers'; (lane w9dq) the unit's own under an export
  // (lane w9bj) a member's reasons name what each receiver kind drew (a constructor not admitted, one that threw, a kind refused)
  const recvNote = own && receivers ? `; receivers: ${receiverNote(receivers)}` : '';
  // the reason no case is left: the gates' reasons counted, the surfaces no stub answers, (lane w9eb) the first outcome re-observed otherwise
  const noneLeft = () => {
    if (!cases.length) return cover(own ? `the member ${unit}: no admitted call on a receiver a test builds${recvNote}` : 'no closed call of the unit: every drawn input reached the world or was not admitted by the declared types', own ? { receiver: { class: own.class, tried: receivers } } : {});
    const counted = [...whys].map(([w, n]) => `${n} ${WHY[w]}`).join('; ');
    const why = refusals.length ? ` (needs a stub of a surface no test stubs: ${[...new Set(refusals)].slice(0, 2).join('; ').slice(0, 240)})` : ' (needs a stub)'; const differ = reobserved.first ? `; ${reobserved.first}` : '';
    return cover(via + (asked ? `${cases.length} call(s), ${asked} of them asking lean's world, none a test can restate: ${counted}${why}${differ}` : `${closed} closed call(s), none a test can restate by value: ${counted}${why}${differ}`) + recvNote, { ...(own ? { receiver: { class: own.class, tried: receivers } } : {}), ...(refusals.length ? { surfaces: [...new Set(refusals)].slice(0, 4) } : {}), ...(through ? { through: { tried: through.tried } } : {}), ...searched, ...(reobserved.tried ? { reobserved: reobservedNote() } : {}) });
  };
  const reobserved = { tried: 0, dropped: 0, unverified: 0, redrawn: 0, untyped: 0, untypedFirst: null, first: null };
  const reobservedNote = () => ({ tried: reobserved.tried, dropped: reobserved.dropped, unverified: reobserved.unverified, ...(reobserved.redrawn ? { redrawn: reobserved.redrawn } : {}), ...(reobserved.untyped ? { untyped: reobserved.untyped, untypedFirst: reobserved.untypedFirst } : {}), ...(reobserved.first ? { first: reobserved.first } : {}), ...(reobserved.firstHead ? { firstHead: reobserved.firstHead } : {}), ...(reobserved.reasons ? { reasons: reobserved.reasons } : {}), ...(reobserved.loadHead ? { loadHead: reobserved.loadHead, loadWhy: reobserved.loadWhy, loadOutcomes: reobserved.loadOutcomes } : {}), ...(reobserved.lastBody ? { lastBody: reobserved.lastBody, last: reobserved.last } : {}), ...(reobserved.untypedBody ? { untypedBody: reobserved.untypedBody } : {}) }); // firstHead (design/search-trace.md): the measuring aid, the mocks of the first dropped case's test
  if (!usable.length) { const refusal = noneLeft(); return observedRecord(refusal) ?? refusal; }
  // (lane r3-react-reader, design/hooks-in-render.md) a unit whose own body calls a React hook (hookCaller: a component, a
  // custom hook) throws on a plain call in the runner, outside a render (React's dispatcher is null: "Cannot read properties
  // of null (reading 'useMemo')"), whatever lean's world answered. A stated case calls it plainly, so none is written: the
  // observed form calls it inside a render (OBSERVED_RENDER) where the install on the way up holds react-dom; without one
  // the refusal says so. LEAN_BREAK=hooks-stated: the plain stated call, as before
  if (!broken('hooks-stated') && binding && hookCaller(candidate, unit)) { const refusal = cover(`the unit ${unit} calls a React hook in its own body: a plain call of it throws outside a render in the repository's runner, so no stated case calls it${rendersAt(placeOf(candidate, unit, runner, broken('new-test-source-name') ? null : sourceName).file) ? '' : '; no react-dom on the way up from the unit, installed or declared by the nearest package.json, so no render can call it either'}`); return observedRecord(refusal) ?? refusal; }
  if (!binding) return cover(`the unit ${unit} is a member (a class method or a property): the runner cannot call it by name (needs a stub)`);
  const place = placeOf(candidate, unit, runner, broken('new-test-source-name') ? null : sourceName); // LEAN_BREAK=new-test-source-name: named after the file lean read
  if (place.refused) return cover(place.refused); // (m-hard-ask, design/test-placement.md)
  { const typeRefused = nodeTypeRefusal(candidate, dialect); if (typeRefused) return cover(typeRefused); } // (lane m-hard-survivors-writer-faults, design/node-module-type.md)
  // (lane w9bg) a JavaScript script is imported by its file name with its extension (Node's ESM resolves no other); a
  // TypeScript one without, as the unit's own binding is
  // (lane w9dn) a JavaScript unit is imported with its extension whatever its kind (a script, a function, a member): an ESM
  // resolution names the file, and lean's own loader and the runner model resolve no extensionless `.mjs`; a TypeScript
  // unit keeps the bare name the runners resolve (bindingSpec rel does the same for a bound handle's module).
  // LEAN_BREAK=w9dn-js-import: a script alone keeps its extension, as before
  // (m-hard-ask, design/component-source.md) a component's test imports the component by the file the repository holds
  // (`./X.svelte`), which the runner's own plugin compiles; lean's emitted module (`./X.svelte.js`) is lean's file alone.
  // LEAN_BREAK=component-source: the emitted module's name, as before
  if (!componentSource && (scripted || !broken('w9dn-js-import')) && /^\.[cm]?js$/.test(path.extname(candidate))) place.importFrom += path.extname(candidate);
  // (m-reach, node-import-form) a TypeScript unit is imported by its whole file name (`./scale.ts`) where the runner loads
  // the test through node's own resolver (runner-table.mjs `loader`; the package's own tests over the row:
  // wholeNames): node resolves no extensionless relative specifier, and with type stripping it loads the `.ts` named.
  // Before, the bare name (`./scale`), on which node's run of the test ended ERR_MODULE_NOT_FOUND. The modules a bound
  // handle names are written the same way (bindingSpec `whole`), and the self-check loads the test as node does
  // (runTests `exact`). LEAN_BREAK=node-import-form: the bare name, as before
  const nodeWhole = !componentSource && /^\.[cm]?tsx?$/.test(path.extname(candidate)) && wholeNames(place.file, dialect);
  if (nodeWhole && !broken('node-import-form')) place.importFrom += path.extname(candidate);
  const header = environmentHeader(candidate, place.file, dialect); // (lane hs-test-environment) the kind lean read the unit under, when the runner would not apply it at the test's place
  // the test's text for a set of cases: its stubs, (lane w9cq) the module bindings a bound handle names, imported from the
  // test's folder (and, for lean's runner model, whose copy of the test sits beside the unit, from the unit's folder)
  // (lane hs-newunit-world, design/hs-newunit-world.md) what the unit's load held of the world: the globals lean answered
  // with a handle (new-unit.mjs hostGlobal), and the packages lean linked as handles that the install lacks (lacksInstall)
  const loadWorld = { from: candidate, globals: [...(heldGlobals ?? []), ...globalObjectLoads(candidate, place.file, dialect).filter((n) => !(heldGlobals ?? []).includes(n))] /* (lane q-runner, design/global-object-names.md) */, lacking: specifiers.filter((x) => ['package', 'undeclared', ...(broken('both-unresolved') ? [] : ['both-unresolved'])].includes(specifierKinds?.get?.(x)) && /* (lane m-hard-survivors-both-unresolved) a module neither version resolves */ ((declaredUp(packageOf(x), candidate) && lacksInstall(x, candidate)) || runnerLacks(x, candidate) || !!loadsLacking(x, candidate) || unreadInstall(x, candidate) || heldUndeclared(x, specifierKinds, candidate)) && /* (lane q-runner, design/held-undeclared.md) or a repository module lean's loader held as a handle */ /* (lane p-runner-fail) or one no manifest declares that nothing of the runner maps (runnerLacks); otherwise a module the loader linked (fake), never a handle's path; a package a manifest declares: an undeclared specifier is one the runner can only meet through its own config (a mapper, a setup's mock), which no lean mock overrides */ !TEST_MODULES.has(x) && !TEST_MODULES.has(packageOf(x)) && !loaderModel(x)).sort() }; // a runner's own module is the runner's, never a stub
  const textOf = (cs, { fresh = false } = {}) => {
    if (cs.some((c) => c.importValues || c.importCall)) fresh = true; // `fresh` (lane hs-call-time-load): each case its own load of the unit
    const callers = through && !needsExport ? [...new Map(cs.map((c) => [c.via.name, c.via])).values()] : null; // (lane w9dq) no caller when the test is the unit's own
    const links = new Map(); for (const c of cs) for (const [k, v] of c.world?.graph?.load?.links ?? []) links.set(k, new Set([...(links.get(k) ?? []), ...v]));
    const heldImports = new Map(), respec = new Map();
    for (const c of cs) for (const b of c.bound?.values() ?? []) {
      if (!b.held) continue;
      const at = bindingSpec(candidate, b.held.file, path.dirname(place.file), options, nodeWhole && !broken('node-import-form')), here = bindingSpec(candidate, b.held.file, path.dirname(path.resolve(candidate)), options, nodeWhole && !broken('node-import-form'));
      const spec = at ?? place.importFrom; if (at && here && at !== here) respec.set(at, here);
      const set = heldImports.get(spec) ?? new Map(); heldImports.set(spec, set); set.set(b.expr, b.held.name);
    }
    // (lane hs-own-location) a value under lean's copy of the repository is printed as its place under the runner (locatedScope)
    const scope = locatedScope({ candidate, importFrom: place.importFrom, esm: dialect === 'vitest' || esModuleAt(place.file) });
    // (lane m-tail-proof, design/value-kind-form.md) a class a value's prototype names, imported from the module of the load
    // that exports it (new-unit.mjs exportersOf), from the test's place; its path from the unit's folder for the self-check
    const classImports = new Map();
    if (scope && !broken('value-kind-form')) {
      scope.unnamed = [];
      const relFrom = (dirAt, abs) => { let r = path.relative(dirAt, abs).split(path.sep).join('/'); if (!r.startsWith('.')) r = `./${r}`; return /\.[cm]?js$/.test(abs) ? r : r.replace(/\.[cm]?[jt]sx?$/, '').replace(/\/index$/, ''); };
      scope.classOf = (c, ctor) => {
        let ex = null; try { ex = typeof c.exportersAtLoad === 'function' ? c.exportersAtLoad() : null; } catch { ex = null; }
        const hit = ex?.get(ctor); if (!hit || !/^[A-Za-z_$][\w$]*$/.test(hit.name)) return null;
        const own = path.resolve(hit.file) === path.resolve(candidate);
        const at = own ? place.importFrom : relFrom(path.dirname(place.file), hit.file);
        if (!own) { const here = relFrom(path.dirname(path.resolve(candidate)), hit.file); if (here !== at) respec.set(at, here); }
        const local = `cls_${hit.name}`; const m = classImports.get(at) ?? new Map(); classImports.set(at, m); m.set(local, hit.name);
        return local;
      };
    }
    return withLocated(scope, () => {
      const stubs = stubsOf(cs, dialect, imported, { typed: opts.typed, links, mocks, loadWorld, fresh: fresh && !scripted, envDraws: options?.envDraws ?? null }); if (fresh && !scripted) stubs.load ??= { set: [], undo: [], typed: opts.typed, held: [] }; for (const [spec, names] of heldImports) { if (stubs.load) stubs.load.held.push({ spec, names: [...names] }); else stubs.imports.push(`import { ${[...names].map(([local, name]) => (local === name ? name : `${name} as ${local}`)).join(', ')} } from '${spec}';`); }
      const isAsync = cs.some((c) => c.thenable) || !!spec?.isAsync;
      const names = [], asserts = [], title = callers ? `${unit} (through ${callers.map((c) => c.name).join(', ')})` : unit; // (lane hs-writer-route-fallback) each case's test name, the self-check's outcomes read by it
      let body = testText({ unit, binding, publicMember:routed?.member, defaultExport: exported === 'default', importFrom: place.importFrom, dialect, cases: cs, isAsync, stubs, script: scripted, title, own, fresh, names, asserts });
      if (classImports.size) { const ls = body.split('\n'); ls.splice(1, 0, ...[...classImports].map(([at, m]) => `import { ${[...m].map(([local, name]) => `${name} as ${local}`).join(', ')} } from '${at}';`)); body = ls.join('\n'); } // (lane m-tail-proof) the classes the expectations name
      const unsetLines = broken('env-unset-at-load') ? '' : [...new Set(cs.flatMap((c) => c.envUnset ?? []))].sort().map((n) => `// ran with ${n} unset, as the repository's test configuration leaves it\n`).join(''); // (design/program-facts.md) the evidence names each variable read unset
      const whole0 = (header ? `${header.line}\n` : '') + unsetLines + body, whole = renderEntry ? renderedText(whole0, place.importFrom, renderEntry, dialect) : whole0; // (m-hard-ask, design/component-render.md)
      const esm = dialect === 'jest' ? esmJestText(whole, place.file) : whole; // (m-hard-ask, design/jest-module-kind.md)
      if (esm === null) throw new Error(jestTestForm(place.file).unread ? `no jest test: ${jestTestForm(place.file).why}` : jestTestForm(place.file).cjs ? `no CommonJS form of the jest test: ${jestTestForm(place.file).why}, and the text keeps an import or export statement` : `no ES module form of the jest test: jest runs ${path.basename(place.file)} as an ES module (${jestModuleKind(place.file).why}) and the text needs require or a virtual module mock`); // (m-hard-ask, design/jest-module-kind.md)
      const text = untypedText(esm, place.file, dialect === 'jest' && tsJestAt(candidate)); // (lane hs-test-environment) the environment's docblock first; (lane p-runner-fail) untypedText
      return { text, stubs, respec, callers, isAsync, names: names.map((n) => `${title} > ${n}`), asserts, cases: cs, ...(() => { const got = new Set([...classImports.values()].flatMap((m) => [...m.values()])), unnamed = (scope?.unnamed ?? []).filter((n) => !got.has(n)).sort(); return unnamed.length || classImports.size ? { valueKinds: { imported: [...classImports].flatMap(([at, m]) => [...m.values()].map((n) => `${n} from ${at}`)).sort(), ...(unnamed.length ? { unnamed, why: "value's class not nameable from the test" } : {}) } } : {}; })(), /* a class named in one case and imported in another counts as imported */ location: scope && (scope.restated || scope.unplaced.length) ? { restated: scope.restated, ...(scope.unplaced.length ? { unplaced: scope.unplaced } : {}) } : null };
    });
  };
  // the self-check's run: the text under lean's runner model against the candidate; every case passes, the run asks nothing
  // of the world. Through callers, each caller's tests are selected by its own name (runTests reads one unit at a time)
  // (lane w9eb) each run its own file: the loader keeps what it read under a path, so a second text under the first's name runs the first
  let runs = 0;
  // `against` (lane hs-literal-redraw): the file the test runs against in place of the candidate (a mutant's virtual text);
  // on the candidate itself each outcome names the statements its test completed (runTests `reach`)
  const stateTest = unit + ' leaves the observed state';
  let stateText = null;
  const stateFailures = new Set();
  let observedInText;
  const checkOf = async ({ text, respec, callers }, { against = null, plain = false, probe = null, probeLoad = null } = {}) => {
    const virtual = path.join(path.dirname(path.resolve(candidate)), `.lean_test_${process.pid}_${unit.replace(/[^\w$]+/g, '_')}${pick.attempt ? `_r${pick.attempt}` : ''}${runs++ ? `_${runs}` : ''}.test${path.extname(candidate) || '.ts'}`); // (lane hs-writer-route-fallback) the second route's runs their own files
    readsAs(virtual, place.file); // (lane hs-test-environment) the copy runs under the environment of the test's place
    // (lane w9dq) the test imports the unit under the export the proposal adds: the self-check runs against a virtual sibling
    // of the candidate holding that edit (its own imports resolve from the same folder, as a mutant's do)
    const checked = needsExport && (!against || !broken('written-mutant-export'))
      ? exportedSibling(candidate, needsExport, against) : (against ?? candidate);
    let textAt = text.replaceAll(`'${place.importFrom}'`, `'./${path.basename(checked, (scripted || !broken('w9dn-js-import') || /^\.[cm]?tsx?$/.test(path.extname(place.importFrom))) && path.extname(place.importFrom) ? '' : path.extname(candidate))}'`);
    for (const [at, here] of respec) textAt = textAt.replaceAll(`'${at}'`, `'${here}'`); // (lane w9cq) a bound binding's module, from the unit's folder
    const s = { files: 0, selected: 0, passed: 0, failed: 0, world: 0, notModelled: 0, unsettled: 0 }, bad = [], outcomes = [];
    for (const name of callers ? [...new Set(callers.map((c) => c.binding))] : [(own || routed) ? binding : unit]) { // (lane w9bj) a member's tests name its class
      const r = await timedStage('test-check', () => runTests({ candidate: path.resolve(checked), unit: name, testFiles: [virtual], texts: new Map([[virtual, textAt]]), ms, seed, load: probeLoad ?? (plain ? (f, e, x) => load(f, e, { ...(x ?? {}), plain: true }) : load), graphWorld: () => [], options, mocks: true, runnerKind: dialect, exact: nodeWhole, reach: probe?.statements ?? (checked === candidate && !plain ? listed : null) })); // (lane w9al) the test's own stubs run as the runner runs them; (lane w9cs3) its matchers as that runner reads them
      if (expectedLoad && !against && r.summary.passed > 0 && r.summary.selected === r.summary.passed)
        observedInText = !r.summary.world && !r.summary.unsettled && !r.summary.notModelled &&
          JSON.stringify(r.loadWorld) === JSON.stringify(expectedLoad) ? text : undefined;
      for (const k of Object.keys(s)) s[k] += r.summary[k] ?? 0;
      outcomes.push(...(r.outcomes ?? []));
      bad.push(...r.records.filter((x) => x.kind !== 'new:coverage' || x.phase !== 'test' || !/does not import/.test(String(x.reason))));
    }
    if (against && text === stateText && bad.some((r) => r.kind === 'new:test' && r.test === stateTest && r.error?.assertion))
      stateFailures.add(against);
    return { s, bad, outcomes, why: bad.map((x) => x.reason ?? x.error?.assertion ?? x.error?.message ?? '').filter(Boolean) };
  };
  const checking = !broken('new-test-check') && !!load;
  // ----- (lane hs-call-time-load, design/hs-call-time-load.md) the cases of one file, each on its own load of the unit -----
  // lean draws every case on a fresh load of the unit's module, and a module the call imports (`await import('./x')` in the
  // call) loads in every case's call, its top level's requests (a construction, a call) among that case's, restated by its
  // stubs and asserted. The test imports the unit once, and the runner's registry keeps what the first case's call loaded:
  // a later case's restated load requests never happen (`expected spy to have been called 2 time(s) (calls [])`), and the
  // state the first case's run left in a module is the later cases' too. Where the text whose cases share one load fails
  // lean's runner model, the text whose cases each load the unit afresh (testText `fresh`: vi.resetModules() and the
  // import in a beforeEach, vitest's module mocks kept across the reset) is run, and kept when it passes: each case is then
  // the load and the call lean observed. vitest alone: jest.resetModules() empties the mock registry too (the test's own
  // imports of a mock are no longer the unit's), node:test has no registry reset. A test of one case is the same either
  // way. LEAN_BREAK=hs-call-time-load: the cases share one load whatever the run, as before
  const ownLoads = async (cs, was) => {
    if (!checking || broken('hs-call-time-load') || dialect !== 'vitest' || scripted || cs.length < 2) return { fresh: false, r: was };
    let built = null, r = null; try { built = textOf(cs, { fresh: true }); r = await checkOf(built); } catch { r = null; }
    return r && r.s.selected === cs.length && r.s.passed === cs.length ? { fresh: true, r, built } : { fresh: false, r: was };
  };
  // ----- (lane w9eb, design/w9eb-self-check-throws.md) an outcome on lean's handle is re-observed on the test's literal -----
  // A case whose test restates one of lean's handles as a literal (a stand-in, lean's handle for a type it cannot read; an
  // input handle; a handle the world made, lane w9cs3 rule 2) holds the outcome the unit had on the handle, which answers
  // what no literal does: it is callable, its every member is one more handle, it iterates, a host function handed it reads
  // it as a function. The literal is built from the reads lean recorded, so the outcome is restatable only when the unit
  // gives it on that literal too: the case is run under lean's runner model on the candidate before the mutants run and the
  // cases are kept, and a case whose outcome differs is no case of the test, counted by its reason (a stand-in's outcome,
  // a handle's outcome) with the first difference named. Whatever lean's machinery put into an outcome (a seeded fault the
  // stub restates as its own throw, a handle's answer) is the unit's only when the test's run gives it. Within REOBSERVE_MS
  // of CPU time; a case past the bound stays, unverified, and the self-check below stays the last guard.
  // LEAN_BREAK=w9eb-reobserve: no case is re-observed, as before
  // the cases the selection keeps are the ones re-observed (selectCases: by the statements, then, once the mutants ran, their
  // killers and the distinct errors); a case dropped is out of `usable`, and the selection is made again until it keeps none
  // to drop. The cases of one selection run together first (one run, the common case), each alone when that run fails
  const verdicts = new Map(), clock = clockBound(REOBSERVE_MS), lostReach = new Set(); // lostReach (the lead, design/reobserved-reach.md): the statements a dropped case completed
  // ----- (lane hs-literal-redraw, design/hs-literal-redraw.md) a case re-drawn on its literals -----
  // A case whose test fails on its literal inputs is still a case of the unit on those inputs: what the test must assert is
  // what the unit gives on them, measured by the test's own run (runTests' outcome: the failing assertion's index and the
  // value the run gave), never what lean saw on a handle. When the failing assertion is one of the case's value assertions
  // (its outcome, a handed-out function's form outcome: textOf's `asserts`, in text order), that value is replaced by the
  // run's (rendered; a function where lean's handed-out function stood stays that handle, the test reaches its drives
  // through it), the text rebuilt and checked again, at most REDRAWS rounds; a round whose value holds one of lean's world
  // ends the re-draw and the case is dropped as before (a function the run made, a cut, a cycle: nothing prints; lane
  // hs-stable-assertions asserts them by type in the expect dialects, redrawnValue `typed`). A case that passes
  // is `literal`: its `redrawn` names each value replaced (its route, the first difference), its `reached` is the statements
  // its passing run completed (the probes), and its mutants are judged by its test's run (literalRun). The case's own
  // reading stays (`handleReached`). Against the candidate only: an exported sibling's run (needsExport) has no probes.
  // LEAN_BREAK=hs-literal-redraw: the case is dropped, as before
  const unprintableTyped = (DIALECT[dialect] ?? DIALECT.vitest).style === 'expect' && !broken('hs-stable-unprintable');
  const ownFields = (DIALECT[dialect] ?? DIALECT.vitest).style === 'expect' && !broken('redraw-own-fields'); // (design/redraw-own-fields.md) toEqual: own keys only // (lane hs-stable-assertions, shape B)
  const redraw = async (c, built, r) => {
    if (broken('hs-literal-redraw') || needsExport || scripted || !built?.asserts) return false;
    { const no = literalPlaceRefused(c, declared, spec?.imports ?? null); if (no) { reobserved.untyped++; reobserved.untypedFirst ??= no.slice(0, 200); if (MEASURE_SEARCH) reobserved.untypedBody = String(built?.text ?? '').split('\ndescribe(').slice(1).join('\ndescribe(').slice(0, 6000); return false; } } // (lane hs-coerced-handles) a literal no value of its place
    const saved = { outcome: c.outcome, drives: c.drives, handed: c.handed }, notes = [];
    for (let round = 0; round < REDRAWS && !clock.over(); round++) {
      const o = r.outcomes.find((x) => x.test === built.names[0]);
      if (!o || o.outcome !== 'failed' || !Number.isInteger(o.index) || !Object.hasOwn(o, 'actual')) break;
      const route = built.asserts[0]?.[o.index]; if (!route) break; // a throw, a spy's call, a receiver field: no value to re-draw
      const was = valueAt(c, route), now = redrawnValue(was, o.actual, 0, unprintableTyped, ownFields);
      if (was === undefined || holdsWorld(withoutHandles(now))) break;
      setValueAt(c, route, now); notes.push({ at: routeText(route), ...firstDifference(was, now) }); Object.defineProperty(notes.at(-1), 'route', { value: JSON.stringify(route), enumerable: false }); c.redrawn = notes;
      if (c.handed) { const u = usableCase(c, { ...optsOf(c), stubbed: !broken('new-test-drive-stubs') }); if (!u.ok) break; }
      // (design/redraw-own-fields.md) a round whose text is the text that just failed ends the re-draw: run again on a fresh
      // load it fails the same way. LEAN_BREAK=redraw-same-text: it runs, up to REDRAWS rounds, as before
      try { const failed = built.text; built = textOf([c]); if (built.text === failed && !broken('redraw-same-text')) break; r = await checkOf(built); } catch { break; }
      const p = r.outcomes.find((x) => x.test === built.names[0]);
      if (r.s.selected === 1 && r.s.passed === 1 && Array.isArray(p?.reached)) { c.literal = true; c.redrawn = notes; c.handleReached = c.reached; c.reached = p.reached; return true; }
    }
    Object.assign(c, saved); delete c.redrawn; return false;
  };
  // (lane hs-hard-new-tests, design/hs-hard-new-tests.md) a case whose text states its fakes' call arguments one by one
  // (callsOf `stating`: the case's own handles by their names, an argument no value prints as expect.anything()) and fails
  // lean's runner model has its calls counted only, as before, and is checked again: what a text states never loses a case
  const countCalls = (cs) => { let n = 0; for (const c of cs) if (c.callsStated && (c.callsLevel ?? 0) < 2) { c.callsLevel = (c.callsLevel ?? 0) + 1; n++; } return n; };
  const reobserveRun = async (cs) => {
    const held = cs.filter((c) => { if (verdicts.has(c)) return false; try { return c.standIn || LITERAL_SURFACES.some((x) => textOf([c]).stubs.surfaces.has(x)); } catch { return false; } }); // a case no text holds is the text's own refusal, below
    if (!held.length) return false;
    let together = null; if (held.length > 1) { try { together = await checkOf(textOf(held)); } catch { together = null; } }
    if (together && together.s.selected === held.length && together.s.passed === held.length) { for (const c of held) verdicts.set(c, true); reobserved.tried += held.length; return false; }
    let dropped = false;
    for (const c of held) {
      if (clock.over()) { verdicts.set(c, true); reobserved.unverified++; continue; }
      reobserved.tried++;
      let built = textOf([c]), r = await checkOf(built);
      let holds = r.s.selected === 1 && r.s.passed === 1;
      while (!holds && countCalls([c])) { built = textOf([c]); r = await checkOf(built); holds = r.s.selected === 1 && r.s.passed === 1; } // (lane hs-hard-new-tests) its calls stated less, down to the count
      verdicts.set(c, holds);
      if (holds) continue;
      if (await redraw(c, built, r)) { verdicts.set(c, true); reobserved.redrawn++; dropped = true; continue; } // (lane hs-literal-redraw) kept on its literals: the mutants run again on it
      dropped = true; reobserved.dropped++; for (const t of c.reached ?? []) lostReach.add(t); const w = c.standIn ? 'standInOutcome' : 'handleOutcome'; whys.set(w, (whys.get(w) ?? 0) + 1);
      const m = c.outcome.threw?.message, fault = typeof m === 'string' && m.startsWith('fault: ') ? ` (lean's seeded fault at ${m.slice(7)}, met past the handle)` : '';
      reobserved.first ??= `${c.standIn ? 'a stand-in\'s outcome' : 'a handle\'s outcome'}: on lean's handle the call ${Object.hasOwn(c.outcome, 'threw') ? `threw ${JSON.stringify(c.outcome.threw)}${fault}` : `returned ${JSON.stringify(c.outcome.returned)}`}; on the test's literal input ${r.why[0] ?? 'the case did not run'}`.slice(0, MEASURE_SEARCH ? 900 : 300);
      if (MEASURE_SEARCH) reobserved.last = `on lean's handle the call ${Object.hasOwn(c.outcome, 'threw') ? `threw ${JSON.stringify(c.outcome.threw)}` : `returned ${JSON.stringify(c.outcome.returned)}`}; on the test's literal input ${r.why[0] ?? 'the case did not run'}`.slice(0, 700); // (design/search-trace.md) the last dropped case's reason, for the aid
      if (MEASURE_SEARCH) reobserved.lastBody = String(built?.text ?? '').split('\ndescribe(').slice(1).join('\ndescribe(').slice(0, 3000); // (design/search-trace.md) the last dropped case's test body, for the aid
      if (MEASURE_SEARCH) { const w0 = String(r.why[0] ?? 'the case did not run').slice(0, 110); (reobserved.reasons ??= {})[w0] = (reobserved.reasons[w0] ?? 0) + 1; if (reobserved.loadHead === undefined && w0.includes('did not load')) { reobserved.loadHead = String(built?.text ?? '').split('\ndescribe(')[0].slice(0, 60000); reobserved.loadWhy = (r.why ?? []).slice(0, 4).map((x) => String(x).slice(0, 500)); reobserved.loadOutcomes = (r.outcomes ?? []).slice(0, 3).map((o) => ({ outcome: o.outcome, why: String(o.why ?? '').slice(0, 300) })); } } // (design/search-trace.md) every drop's reason counted; the first text that did not load, whole
      if (MEASURE_SEARCH && reobserved.firstHead === undefined) reobserved.firstHead = String(built?.text ?? '').split('\ndescribe(')[0].slice(0, 60000); // (design/search-trace.md) the measuring aid alone reads it
    }
    if (dropped) usable = usable.filter((c) => verdicts.get(c) !== false);
    return dropped;
  };
  const reobserve = (cs) => timedStage('reobserve', () => reobserveRun(cs)); // (design/stage-cpu.md) the re-observation, its own stage
  // (lane hs-literal-redraw) a literal case against a file (a mutant's virtual text, or the candidate): null when its test
  // passes there, { how } when it does not (the mutant killed), { load } when the test selected nothing (the file did not
  // load). LEAN_BREAK=hs-literal-redraw-kills: replayed on lean's handles, as before
  const literalRun = broken('hs-literal-redraw-kills') ? null : async (virtual, c) => {
    let r; try { r = await checkOf(textOf([c]), { against: virtual === candidate ? null : virtual }); } catch (e) { return { load: `the case's test could not be run: ${String(e?.message ?? e).slice(0, 100)}` }; }
    if (!r.s.selected) return { load: String(r.why[0] ?? 'the case\'s test selected nothing against the file').slice(0, 120) };
    return r.s.passed === r.s.selected ? null : { how: `the case's test fails on it (${String(r.outcomes.find((o) => o.outcome !== 'passed')?.why ?? r.why[0] ?? '').slice(0, 100)})` };
  };
  const replayOf = (virtual, c) => (c.literal && literalRun ? literalRun(virtual ?? candidate, c) : replayCase(virtual ?? candidate, c, { spec, seed, ms, load, handedParams, scripted }));
  const reobserving = checking && !broken('w9eb-reobserve');
  if (reobserving) {
    while (usable.length && await reobserve(selectCases(usable, listed, null)));
    // (the lead, design/reobserved-reach.md) the statements only a dropped case completed were closed for the search by a
    // case no test holds: the search runs once more on what the usable cases leave, and there a case closes a statement
    // only when its own re-observation holds. LEAN_BREAK=reobserved-reach: no second pass, as before
    if (search && lostReach.size && !broken('reobserved-reach')) {
      const lost = listed.filter((t) => lostReach.has(t) && !usable.some((c) => (c.reached ?? []).includes(t)));
      if (lost.length) {
        const verify = async (c) => { await reobserve([c]); return verdicts.get(c) !== false; }; verify.why = () => reobserved.last ?? null; // why: the measuring aid
        const again = await timedStage('search', () => reachSearch({ searchOwn, listed, usable, cases, admit, seed, verify, indexFrom: search.cases.length }));
        for (const c of again.cases) { usable.push(c); for (const t of c.reached ?? []) reachedAny.add(t); }
        search.summary.again = { statements: lost.length, tried: again.summary.tried, kept: again.cases.length, refused: again.summary.refused, stop: again.summary.stop, ...(again.summary.trace ? { trace: again.summary.trace } : {}) };
        while (usable.length && await reobserve(selectCases(usable, listed, null)));
      }
    }
    if (!usable.length) { const refusal = noneLeft(); return observedRecord(refusal) ?? refusal; }
  }
  // (lane r3-round-trip, design/round-trip.md) a stated case is written only when its printed input, run alone on the
  // unit's code as written (the plain emit: none of lean's marks, probes or captures) in a fresh context, gives the
  // outcome lean recorded. For the cases that ask no world (no answer, no stand-in, no receiver, no drive, no callback):
  // their test run under lean's runner model is the unit on the printed input alone. A case that fails is dropped and
  // counted (`roundTrip`: tried, dropped, the first difference), so neither a printer that misstates the input lean ran
  // nor a mark that changes what the code does (an optional chain cut, d83aa6b905) can write a case JavaScript does not
  // give. Within REOBSERVE_MS of CPU time with reobserve. LEAN_BREAK=round-trip: no case is round-tripped, as before
  const tripCount = { tried: 0, dropped: 0, first: null };
  if (checking && !broken('round-trip') && !needsExport && !scripted) {
    const plainCase = (c) => !c.standIn && !c.receiver && !c.via && !(c.worldAnswers ?? []).length && !(c.drives ?? []).length && !(c.callbacks ?? []).length && !c.handed && Array.isArray(c.args) && c.args.every((x) => plainData(x));
    const out = [];
    for (const c of usable.filter(plainCase)) {
      if (clock.over()) break;
      let built; try { built = textOf([c]); } catch { continue; }
      let r; try { r = await checkOf(built, { plain: true }); } catch { continue; }
      if (!r.s.selected) continue; // nothing ran: the round trip says nothing of the case
      tripCount.tried++;
      if (r.s.passed === r.s.selected) continue;
      // a difference is the marks' only when lean's own run, loaded afresh with its marks, gives the recorded outcome again:
      // a load that asks the world (a file's mtime, the clock, the environment) draws a new answer on every load, so both
      // runs differ from the record for the world's reason, and the round trip says nothing of the case (`inconclusive`).
      // The plain run replaces nothing lean recorded (new_unit_test_load_files stampOf). LEAN_BREAK=round-trip-load: any
      // difference drops, as before
      if (!broken('round-trip-load')) { let m = null; try { m = await checkOf(built); } catch { m = null; } if (!m || !m.s.selected || m.s.passed !== m.s.selected) { tripCount.inconclusive = (tripCount.inconclusive ?? 0) + 1; continue; } }
      tripCount.dropped++; out.push(c); whys.set('roundTrip', (whys.get('roundTrip') ?? 0) + 1);
      tripCount.first ??= `case ${c.i}: lean's run ${Object.hasOwn(c.outcome ?? {}, 'threw') ? `threw ${JSON.stringify(c.outcome.threw)}` : `returned ${JSON.stringify(c.outcome?.returned)}`}; the printed input alone, on the unit's code as written: ${String(r.outcomes?.find((o) => o.outcome !== 'passed')?.why ?? r.why?.[0] ?? 'the case did not pass').slice(0, 200)}`.slice(0, 400);
    }
    if (out.length) usable = usable.filter((c) => !out.includes(c));
    // the round trip only removes cases: with none left the refusal stands as it is, and no observed test replaces it
    // (the guard never writes a test lean would not have written). LEAN_BREAK=round-trip-load: the observed fallback, as before
    if (!usable.length) { const refusal = { ...noneLeft(), roundTrip: tripCount }; return broken('round-trip-load') ? observedRecord(refusal) ?? refusal : refusal; }
  }
  let kills = await timedStage('mutants', () => killsOf({ candidate, unit, spec, cases: usable, seed, ms, load, project, handedParams, scripted, literal: literalRun }));
  // (lane hs-survivor-search) each surviving mutant searched for a case that tells it apart (survivorSearch): the case
  // drawn again with a move, through the caller it came by or the unit's own run; joined to the usable cases
  const loadKey = (c) => (c.loads && c.load?.answers?.length && !broken('w9do-load-answers') ? JSON.stringify(c.load.answers) : '');
  const memberSearched = !!searchOwn?.member && !broken('member-survivor-search'); // (m-hard-ask, design/member-survivor-search.md)
  const diagnostics = !broken('search-rejections');
  const earlyCounts = diagnostics && searchCounts();
  const rerun = async (c, recipe, rejected) => {
    if (c.via && !c.via.member) return (await drawCaller?.(c.via.name, recipe))?.cases?.[0] ?? null;
    if (!c.via && searchOwn && (!searchOwn.member || (memberSearched && c.receiver)))
      return (await searchOwn.run(recipe, rejected))?.case ?? null;
    return null;
  };
  const prepare = (c) => { c.runner = runnerSurface ?? (c.world ? runnerSurfaceOf(candidate) : null); c.drives = runnerDrives(c.drives, { trace: c.world?.trace, answers: c.world?.answers, outcome: c.outcome }, c.runner); };
  const told = !scripted && (!own || memberSearched) ? await timedStage('survivor-search', () => survivorSearch({ audit: earlyCounts || null, kills, usable, rerun, admit, prepare, sameLoad: (c) => loadKey(c) === loadKey(usable[0]), replay: replayOf, searchOwn, listed, at })) : null; // (lane hs-literal-redraw) a literal case by its test's run
  if (told) for (const c of told.cases) {
    usable.push(c);
    if (behaviourRecord) addInput(behaviourRecord, { i: c.i, family: 'search', step: c.step ?? null, args: c.args ?? null, receiver: null, admitted: 'yes', outcome: Object.hasOwn(c.outcome ?? {}, 'threw') ? { threw: c.outcome.threw } : { returned: c.outcome?.returned }, completed: c.reached ?? null, taken: c.taken ?? null, asked: !!c.world, search: c.search });
  } // a survivor case never raises the bar (reachedAny): it may be dropped below, and the test it leaves is held to the bar it had
  let kept = selectCases(usable, listed, kills);
  if (reobserving) while (await reobserve(kept)) { // a killer or a distinct error dropped: the mutants run again on the cases left
    if (!usable.length) { const refusal = noneLeft(); return observedRecord(refusal) ?? refusal; }
    kills = await timedStage('mutants', () => killsOf({ candidate, unit, spec, cases: usable, seed, ms, load, project, handedParams, scripted, literal: literalRun }));
    kept = selectCases(usable, listed, kills);
  }
  // (lane hs-survivor-search) a survivor's case is kept only where the test holding it passes lean's runner model: the
  // cases of one test share one import of the unit (a module the call loads, the state its load builds, is the first
  // case's), so a case lean drew on a fresh load may fail beside the others. When the test with them fails, the search's
  // cases are dropped (`searched.dropped`, the first failure named), their kills taken back, and the test is the one the
  // usable cases make without them. LEAN_BREAK=hs-survivor-search-check: they stay, the test fails the self-check
  const failingCases = (b, outcomes) => {
    if (!b?.names || !Array.isArray(outcomes)) return [];
    const named = (k) => outcomes.filter((o) => o.test === b.names[k]); // the runner's full name: the describe's title, then the test's (new-tests.mjs fullName)
    return b.cases.map((c, k) => { const os = named(k); const no = os.find((o) => o.outcome !== 'passed'); return !os.length ? { c, test: b.names[k], outcome: 'not selected', why: 'the run selected no test of this case' } : no ? { c, test: b.names[k], outcome: no.outcome, why: no.why ?? null } : null; }).filter(Boolean);
  };
  let joint = null;
  if (told?.cases.length && checking && kept.some((c) => told.cases.includes(c)) && !broken('hs-survivor-search-check')) {
    let r = null; try { r = await checkOf(textOf(kept)); } catch { r = null; }
    while (r && !(r.s.selected === kept.length && r.s.passed === kept.length) && countCalls(failingCases(textOf(kept), r.outcomes).map((x) => x.c))) { try { r = await checkOf(textOf(kept)); } catch { r = null; } } // (lane hs-hard-new-tests) the failing cases' calls stated less
    if (r && r.s.selected === kept.length && r.s.passed === kept.length) joint = { kept: [...kept], r };
    else if ((r = await ownLoads(kept, r)).fresh) joint = { kept: [...kept], r: r.r, fresh: true }; // (lane hs-call-time-load) each case its own load
    else {
      r = r.r;
      usable = usable.filter((c) => !told.cases.includes(c));
      for (const m of kills?.planted ?? []) if (m.killer !== null && m.killer >= SURVIVOR_INDEX) { m.killer = null; delete m.how; }
      kept = selectCases(usable, listed, kills);
      Object.assign(told.summary, { dropped: told.cases.length, droppedSites: told.summary.sites, kept: 0, told: 0, sites: [] });
      told.summary.droppedWhy = String(r ? r.why[0] ?? `selected ${r.s.selected}, passed ${r.s.passed}` : 'the test could not be written').slice(0, 300);
    }
  }
  // (lane hs-writer-route-fallback) the kept cases whose tests did not pass in a check's run, each with its outcome; a case
  // whose test the run never selected did not pass either
  const droppedNote = () => (droppedCases.length ? `; ${droppedCases.length} case(s) dropped as failing under lean's runner model (first: ${droppedCases[0].test}: ${droppedCases[0].why})`.slice(0, 300) : '') + (dropped.length ? `; ${dropped.length} case(s) dropped as no source prints them (first: case ${dropped[0].case}: ${dropped[0].reason})`.slice(0, 300) : '');
  // a mutant a dropped case killed: replayed on the cases the test still holds, in order, within the mutant loop's bound;
  // its kill taken back when none of them kills it (a case drawn in to kill it could fail as the dropped one did)
  const killsAgain = async (k, outIndex, left) => {
    for (const m of k?.planted ?? []) {
      if (m.killer === null || !outIndex.has(m.killer)) continue;
      m.killer = null; delete m.how;
      if (!m.virtual || k.clock?.over()) continue;
      for (const c of left) { const r = await replayOf(m.virtual, c); if (r?.load) { m.load = r.load; break; } if (r) { m.killer = c.i; m.how = r.how; break; } }
    }
  };
  // (lane hs-writer-route-fallback, design/hs-writer-route-fallback.md) a case whose test fails the self-check is dropped,
  // not the text: the first case whose test did not pass under lean's runner model (the run's outcomes, by test name, in
  // the run's order) is out of `usable`, round by round, a mutant one of them killed is replayed on the cases left (its kill taken back when none kills it), the
  // cases are selected again and held to the same bar (`reachedAny`: a statement only a dropped case completed refuses the
  // test, below the bar), and the text they make is checked again. The record names each dropped case and why
  // (`droppedCases`). No case is dropped when none or every one failed (a text that fails as a whole: one load, one
  // state), nor past CASES drops. LEAN_BREAK=hs-writer-case-drop: one failing case refuses the text, as before
  const droppedCases = [];
  // (lane hs-writer-partial, design/hs-writer-partial.md) a case no source prints is dropped, not the test: the printer's
  // refusals (inputsOf: a member of a handle read both as a value and as a handle, both read and called, ...) read one
  // case's own world answers, so a case the text refuses is refused alone too. When the kept cases' text cannot be
  // printed, every usable case is printed alone (print only, no run) and each one refused is out of `usable`, so the
  // selection made again never takes another; the kept ones among them are the test's losses (`dropped`: case index,
  // reason), the others counted (`unprintable`). A mutant one of them killed is replayed on the cases left, the cases
  // are selected again and held to the same bar (`missed`: a statement only a dropped case completed refuses the test,
  // the reason named beside it). When no kept case is refused alone (the set refuses as a whole) or every usable case
  // is, the text's refusal is the answer, as before. LEAN_BREAK=hs-writer-partial: one refused case refuses the text
  const dropped = []; let unprintable = 0;
  const refusedAlone = (fresh) => usable.map((c) => { try { textOf([c], { fresh }); return null; } catch (e) { return { c, reason: String(e?.message ?? e).slice(0, 160) }; } }).filter(Boolean);
  // ----- (lane hs-stable-assertions, design/hs-stable-assertions.md, shape A) a leaf two runs of one case disagree on -----
  // A kept case's value assertion that fails in the test beside the other cases, while the same case's test alone passes
  // (the same inputs, the same version of the unit: the value it asserts is the one that run gives), fails on a leaf the
  // inputs do not fix: a module counter's id, a clock, a value the earlier cases' runs left. Each leaf where the two runs
  // differ (the asserted value against the failing run's, both rendered, the same keys and lengths) is asserted by its
  // type (`expect.any(Number)`), the rest as before, and the text is checked again; the case is then `literal` (its mutants
  // judged by its test's run). A difference of shape (a key, a length, a type) is no leaf's: the case is dropped as before.
  // A leaf that differs between versions (the mutant's run against the candidate's) is never typed: only two runs on the
  // candidate decide. expect dialects only (node:assert has no type matcher). LEAN_BREAK=hs-stable-unstable: as before
  let stabilized = 0;
  const stabilize = async (b, bad, outcomes) => {
    if (broken('hs-stable-unstable') || !unprintableTyped || needsExport || scripted || !b?.asserts || !Array.isArray(outcomes)) return false;
    let changed = false;
    for (const { c } of bad) {
      const k = b.cases.indexOf(c), o = outcomes.find((x) => x.test === b.names[k] && x.outcome === 'failed');
      if (k < 0 || !o || !Number.isInteger(o.index) || !Object.hasOwn(o, 'actual')) continue;
      const route = b.asserts[k]?.[o.index]; if (!route) continue; // a throw, a spy's call: no value
      const was = valueAt(c, route), now = was === undefined ? null : typedLeaves(was, o.actual);
      if (!now) continue;
      let alone = null; try { const one = textOf([c]); alone = { one, r: await checkOf(one) }; } catch { alone = null; }
      const p = alone?.r.outcomes.find((x) => x.test === alone.one.names[0]);
      if (!alone || alone.r.s.selected !== 1 || alone.r.s.passed !== 1) continue; // the case alone does not give the value it asserts: no two runs agree
      setValueAt(c, route, now); changed = true;
      c.unstable = [...(c.unstable ?? []), { at: routeText(route), ...firstDifference(was, o.actual) }];
      if (!c.literal && literalRun && Array.isArray(p?.reached)) { c.literal = true; c.handleReached = c.reached; c.reached = p.reached; }
    }
    return changed;
  };
  for (;;) {
    const writtenOf = cs => writtenReach(cs, i => !broken('guard-targets') && changedTurn(spec, i) !== null);
    const reached = new Set(kept.flatMap((c) => c.reached ?? []));
    // (lane w9ct) the record's statement table with the kept cases and the planted mutants: the lines no input completes
    // (gaps, each with its reason) and the lines a kept case completes while no mutant planted there is told apart
    // (unseparated: a change on such a line this test repeats)
    const summary = behaviour(kept, kills);
    const named = summary ? { gaps: summary.gaps, unseparated: summary.unseparated, survivors: summary.survivors } : {};
    // the bar, reach all: every statement of the unit, or (through its callers) every statement any caller's call completed
    // (lane w9bj) a member's bar is every statement some receiver lets complete; a statement none does is reported with the
    // fields of the receiver it reads (the gate's), never a value guessed for them. LEAN_BREAK=new-test-receiver-reach: every
    // statement is the bar, and none is reported
    const ownReach = !!own && !broken('new-test-receiver-reach');
    // (lane w9et, design/w9et-bar-reachable.md) the bar is every statement lean reached, by any draw or the search's inputs:
    // a statement no input completes (`unreached`) is reported beside the test, never held against it, for a unit called
    // directly as for one reached through a caller or its receiver. LEAN_BREAK=w9et-bar-reachable: every listed statement
    // of a unit called directly is the bar, as before (a dead or unreachable statement left the unit with no test)
    const strict = !(through || ownReach) && broken('w9et-bar-reachable');
    // (lane hs-literal-redraw) a kept literal case's statements (`reached`) are its passing run's; the bar stays every
    // statement lean reached on any draw, a re-drawn case's handle reach (`handleReached`) included: a literal that
    // completes less than lean's handle did never lowers the bar (another route may reach them all)
    const missed = listed.filter((t) => !reached.has(t) && (strict || reachedAny.has(t))), unreached = listed.filter((t) => !reachedAny.has(t) && !reached.has(t)); // (lane hs-survivor-search) a kept survivor case's statements are reached
    let built, fresh = !!joint?.fresh && joint.kept.length === kept.length && joint.kept.every((c, k) => c === kept[k]);
    try { built = textOf(kept, { fresh }); }
    catch (e) {
      const refused = broken('hs-writer-partial') ? [] : refusedAlone(fresh), lost = refused.filter((x) => kept.includes(x.c));
      if (!lost.length || refused.length === usable.length) return cover(`no source for a case: ${String(e?.message ?? e).slice(0, 160)}${droppedNote()}`, { ...(dropped.length ? { dropped } : {}), ...(unprintable + refused.length ? { unprintable: unprintable + refused.length } : {}), ...(droppedCases.length ? { droppedCases } : {}) });
      for (const x of lost) dropped.push({ case: x.c.i, reason: x.reason });
      unprintable += refused.length;
      const out = new Set(refused.map((x) => x.c)), outIndex = new Set(refused.map((x) => x.c.i)), prior = kept.filter((c) => !out.has(c));
      usable = usable.filter((c) => !out.has(c));
      await killsAgain(kills, outIndex, prior);
      kept = selectCases(usable, listed, kills, { from: prior, extras: false });
      continue;
    }
    const { text, stubs, callers, location, valueKinds } = built;
    const record = withAbsent(candidate, { kind: 'new:proposed-test', unit, ...(needsExport ? { needs: { export: { name: needsExport.name, edits: needsExport.edits } }, through: { callers: [], tried: needsExport.tried, refused: needsExport.refused, direct: true } } : {}), file: path.relative(dir, place.file), runner: runner ?? 'unknown (vitest dialect)', dialect, ...runRecord(run, dir, place.file, mocks), cases: kept.length, closed, usable: usable.length, drives: { cases: kept.filter((c) => c.drives?.length && c.handed).length, calls: kept.reduce((n, c) => n + (c.drives?.length ? c.handed?.calls ?? 0 : 0), 0) }, callbacks: { cases: kept.filter((c) => c.callbacks?.length && c.handed).length, calls: kept.reduce((n, c) => n + (c.handed?.callbackCalls ?? 0), 0), ...(kept.some((c) => c.callbackArgsRestated) ? { restated: kept.filter((c) => c.callbackArgsRestated).length } : {}) }, ...restatedNote(), statements: { listed: listed.length, reached: reached.size, lines: listed.map(at), missed: missed.map(at), unreached: unreached.map(at), ...named }, ...(broken('written-reach') ? {} : { written: writtenOf(kept) }), mutants: mutantsOf(kills, told?.summary), ...(earlyCounts && told ? {exampleSearch:{survivor:earlyCounts.counts}} : {}), ...(scripted ? { script: { runs: cases.length, imported: place.importFrom } } : {}),
      world: { asked, stubs: stubs.stubs, calls: stubs.calls ?? 0, ...(kept[0].importCall ? { loadCalls: [kept[0].importCall] } : {}), ...(kept[0].importValues ? { linkedReferences: kept[0].importValues } : {}), surfaces: [...stubs.surfaces].sort(), ...(refusals.length ? { refused: [...new Set(refusals)].slice(0, 4) } : {}), ...(kept.some((c) => c.world?.graph?.load?.readOn) ? { readOn: kept.find((c) => c.world?.graph?.load?.readOn).world.graph.load.readOn } : {}), /* (lane w9dy2) a reach the draws' bound stopped before its first entries, read on by the writer */ ...(kept.some((c) => c.loads) ? { loads: [...new Set(kept.flatMap((c) => [...(c.loads ?? [])]))].sort(), bound: [...new Set(kept.flatMap((c) => [...(c.bound?.values() ?? [])].map((b) => b.expr)))].sort() } : {}) }, // (lane w9cq) the packages stubbed at load, the handles stated as bindings
      ...(callers ? { through: { callers: callers.map((c) => c.name), tried: through.tried, reaches: [...reached].map(at) } } : {}),
      ...searched, // (lane w3d) the reach search's summary: its targets, what the draws reached, the inputs tried and kept, its stop
      ...(reobserved.tried || reobserved.unverified ? { reobserved: reobservedNote() } : {}), ...(tripCount.tried ? { roundTrip: tripCount } : {}), // (lane r3-round-trip) // (lane w9eb) the cases run alone on their literal inputs, those dropped, the first difference
      ...(kept.some((c) => c.unstable) ? { unstable: kept.filter((c) => c.unstable).map((c) => ({ case: c.i, values: c.unstable })) } : {}), // (lane hs-stable-assertions) the leaves two runs of a case disagreed on, asserted by type
      ...(kept.some((c) => c.literal) ? { redrawn: kept.filter((c) => c.literal).map((c) => ({ case: c.i, ...(c.via ? { via: c.via.name } : {}), values: c.redrawn })) } : {}), // (lane hs-literal-redraw) the cases re-drawn on their literals: each value replaced, its first difference
      ...(own || kept.some((c) => c.receiver) ? { receiver: receiverRecord(kept, own, receivers, ownReach ? unreached.map((t) => ({ line: at(t), reads: readsAt(candidate, reading, unit, at(t)) })) : null) } : {}),
      ...(header ? { environment: { kind: header.kind, from: header.from, docblock: true } } : {}), ...((() => { const u = broken('env-unset-at-load') ? [] : [...new Set(kept.flatMap((c) => c.envUnset ?? []))].sort(); return u.length ? { envUnset: u } : {}; })()), // (design/program-facts.md) the variables read unset // (lane hs-test-environment) the kind the test states for itself, and where lean read it
      ...(kept.some((c) => c.unreadBindings?.length) ? { unreadBindings: [...new Map(kept.flatMap((c) => c.unreadBindings ?? []).map((b) => [`${b.entry}\u0000${b.at}`, b])).values()] } : {}), /* (lane m-speed, design/load-binding-readers.md) each load-time binding a world read set that a kept case's admission rests on: none of its readers ran in that case */
      ...(valueKinds ? { valueKinds } : {}), /* (lane m-tail-proof, design/value-kind-form.md) the classes the expectations import, and those no import reaches */ ...(location ? { location } : {}), /* (lane hs-own-location) the values printed as a place under the runner, and those under lean's run folder no place of the repository holds */ text });
    // (lane m-speed, design/verdict-first.md) a unit whose share cut its mutant loop or its survivor search keeps its verdict
    // and test; the record names what the cut left: the statements no kill reached ('completed': no mutant run on it,
    // 'unseparated': its mutants ran, none killed), each one only a kill would have made 'witnessed', and the cases only a
    // kill would have kept are not in the test
    { const cut = [kills?.budget, told?.summary?.stop].find((x) => /mutants not scored: budget/.test(String(x ?? ''))); if (cut && behaviourRecord?.statements.length) { const t = statementTable(behaviourRecord, { kept, mutants: kills?.planted ?? null }); record.budgetCut = { note: 'mutants not scored: budget', by: String(cut).slice(0, 200), statements: (Array.isArray(t) ? t : t?.statements ?? []).filter((x) => x.status === 'completed' || x.status === 'unseparated').map((x) => ({ line: x.line, status: x.status })) }; } }
    // (the lead, design/reach-gates.md "the bar") a statement some draw completed and no kept case completes (`missed`: the
    // draw's world answers are ones no test can restate) is reported beside the test, as a statement no input completes is
    // (`unreached`, lane w9et): the record's `statements.missed` names its lines. Held against the test, every answer
    // that let a draw run further took the unit's test away (a unit lean reached 5 statements of got a test; one it
    // reached 53 of, 18 by restatable calls, got none). A test that completes no statement is still none.
    // LEAN_BREAK=new-test-partial: a missed statement refuses the test, as before
    if (missed.length && (strict || !reached.size || broken('new-test-partial'))) return cover(`${via}a test from the ${scripted ? 'script\'s runs' : search?.cases.length ? 'closed calls and the searched inputs' : 'closed calls'} completes ${reached.size} of ${listed.length} statements of the unit (missed: lines ${missed.map(at).join(', ')}): below the bar, no test proposed${droppedNote()}`, { statements: record.statements, cases: kept.length, ...(droppedCases.length ? { droppedCases } : {}), ...(dropped.length ? { dropped, unprintable } : {}), ...searched, ...(reobserved.tried ? { reobserved: reobservedNote() } : {}), ...(own || kept.some((c) => c.receiver) ? { receiver: receiverRecord(kept, own, receivers, null) } : {}), ...(whys.size ? { refused: Object.fromEntries(whys), refusals: refusals.slice(0, 12) } : {}) }); // (lane w9fe) a member's record names the receivers tried, as a proposed test's does, and why the other cases were refused
    // the self-check, the last guard: the whole text, every kept case, as the runner will run it
    if (checking) {
      let { s, why, outcomes } = joint && joint.kept.length === kept.length && joint.kept.every((c, k) => c === kept[k]) ? joint.r : await checkOf(built); // (lane hs-survivor-search) the same text, checked above
      if (!fresh && (s.selected !== kept.length || s.passed !== kept.length)) { const o = await ownLoads(kept, { s, why, outcomes }); if (o.fresh) { ({ s, why, outcomes } = o.r); fresh = true; built = o.built; record.text = built.text; record.world.stubs = built.stubs.stubs; record.world.calls = built.stubs.calls ?? 0; } } // (lane hs-call-time-load) each case its own load
      if (fresh) record.load = { perCase: true }; // (lane hs-call-time-load) the record says the cases each load the unit
      record.check = s;
      if (s.selected !== kept.length || s.passed !== kept.length) {
        const bad = failingCases(built, outcomes);
        if (bad.length && countCalls(bad.map((x) => x.c))) { joint = null; continue; } // (lane hs-hard-new-tests) their calls counted only, checked again
        if (bad.length && stabilized < REDRAWS && await stabilize(built, bad, outcomes)) { stabilized++; continue; } // (lane hs-stable-assertions, shape A) its unstable leaves typed: checked again
        if (!broken('hs-writer-case-drop') && bad.length && bad.length < kept.length && droppedCases.length < CASES) {
          bad.splice(1); // the first in the run's order: a later failure may rest on the state the first one's run left
          for (const { c, test, outcome, why: w } of bad) droppedCases.push({ case: c.i, test: test.slice(test.indexOf(' > ') + 3), ...(c.via ? { via: c.via.name } : {}), outcome, why: String(w ?? '').slice(0, 200) });
          const out = new Set(bad.map((x) => x.c)), outIndex = new Set(bad.map((x) => x.c.i)), prior = kept.filter((c) => !out.has(c));
          usable = usable.filter((c) => !out.has(c));
          await killsAgain(kills, outIndex, prior);
          kept = selectCases(usable, listed, kills, { from: prior, extras: false });
          continue;
        }
        // (the lead, design/runner-decides-test.md) nothing failed under lean's runner model: the model could not follow
        // the test (it selected no case, the run asked the world, a construct it does not model). The model is no judge
        // of such a test and the repository's own runner is: the text is proposed with its check kept (record.check,
        // not passed; record.runnerDecides) and the checker's run of it decides. LEAN_BREAK=runner-decides-test: the
        // refusal, as before
        if (runnerDecides(s)) { record.runnerDecides = { selected: s.selected, world: s.world, notModelled: s.notModelled, unsettled: s.unsettled, why: why.slice(0, 2).join('; ').slice(0, 200) }; if (droppedCases.length) record.droppedCases = droppedCases; if (dropped.length) Object.assign(record, { dropped, unprintable }); return record; }
        return cover(`${via}the test does not pass under lean's runner model on the candidate (selected ${s.selected}, passed ${s.passed}, failed ${s.failed}, world ${s.world}, not modelled ${s.notModelled}, unsettled ${s.unsettled}; ${why.slice(0, 2).join('; ').slice(0, 200)})${droppedNote()}`, { statements: record.statements, cases: kept.length, ...(reobserved.tried || reobserved.unverified ? { reobserved: reobservedNote() } : {}), ...(droppedCases.length ? { droppedCases } : {}), ...(dropped.length ? { dropped, unprintable } : {}) });
      }
      if (droppedCases.length) record.droppedCases = droppedCases;
    }
    if (dropped.length) Object.assign(record, { dropped, unprintable }); // (lane hs-writer-partial) the kept cases no source prints, each with its reason; the usable ones it refused
    // (m-hard-ask, design/module-reader.md) M3: a unit that returns nothing, called directly, whose kept cases leave planted
    // changes alive: an export of its own module that takes no argument is its READER where a draw shows the reader's
    // outcome after the unit's call differs from its outcome on a fresh load without the call; the reader never asks the
    // world and gives the same outcome twice. Each such case is written as its own fresh load (vi.resetModules, the import
    // again), the unit called with the case's own printed inputs, then the reader's outcome asserted; the planted changes
    // are tried through the same two calls, and one the reader cannot see stays a survivor. The whole text is checked again
    // under lean's runner model; a check that does not pass every case leaves the record as it was.
    // LEAN_BREAK=module-reader: no reader is sought, as before
    const resetRow = runnerRow(dialect); // (m-hard-ask) the runner's row says whether a test file resets the module registry for an ES import
    if (!broken('module-reader') && checking && !!resetRow?.moduleReset && !own && !scripted && !through && !built.callers && record.check?.passed === record.check?.selected && kept.length && kept.every((c) => !c.via && !c.receiver && !c.script && Object.hasOwn(c.outcome ?? {}, 'returned') && (c.outcome.returned === undefined || JSON.stringify(c.outcome.returned) === '{"$undefined":true}')) && (kills?.planted ?? []).some((m) => m.killer === null && m.virtual)) {
      const opts = { spec, seed, ms, load, handedParams };
      let names = []; try { const env0 = Environment.writer(seed, 0); const l0 = await load(candidate, env0, {}); names = Object.keys(l0.exports ?? {}).filter((k) => k !== binding && k !== unit && typeof l0.exports[k] === 'function' && l0.exports[k].length === 0).sort(); } catch { names = []; }
      const tries = [];
      for (const reader of names.slice(0, 4)) {
        const rows = [];
        for (const c of kept.slice(0, 3)) {
          const args = (c.args ?? []).map((x) => x); if (!readerPlain(args)) continue;
          const a1 = await readerRun(candidate, c, reader, opts), a2 = await readerRun(candidate, c, reader, opts), b = await readerRun(candidate, c, reader, { ...opts, alone: true });
          if (a1.load || a2.load || b.load || a1.asked || a2.asked || b.asked) { rows.length = 0; tries.push({ reader, not: a1.asked || b.asked ? 'it asks the world' : a1.load || b.load || a2.load }); break; }
          if (JSON.stringify(a1.out) !== JSON.stringify(a2.out) || !Object.hasOwn(a1.out, 'returned') || !readerPlain(a1.out.returned)) continue; // twice alike, a value the test can state
          if (JSON.stringify(a1.out) !== JSON.stringify(b.out)) rows.push({ c, args, after: a1.out.returned });
        }
        if (!rows.length) { if (!tries.some((x) => x.reader === reader)) tries.push({ reader, not: 'its outcome does not follow the write' }); continue; }
        const told = [];
        for (const m of kills.planted) {
          if (m.killer !== null || !m.virtual) continue;
          for (const r of rows) { const x = await readerRun(m.virtual, r.c, reader, opts); if (x.load || JSON.stringify(x.out) !== JSON.stringify({ returned: r.after })) { told.push(m); break; } }
        }
        const api = resetRow.mockObject, apiModule = resetRow.globalsModule.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const head = new RegExp(`import \\{([^}]*)\\} from ['"]${apiModule}['"];`).exec(record.text);
        let text = head && !new RegExp(`\\b${api}\\b`).test(head[1]) ? record.text.replace(head[0], head[0].replace('{', `{ ${api},`)) : record.text;
        text += ['', `describe(${JSON.stringify(`${unit} through ${reader}`)}, () => {`, ...rows.map((r, k) => [`  it(${JSON.stringify(`${unit}(${r.args.map((x) => JSON.stringify(x)).join(', ')}) then ${reader}() #${k + 1}`)}, async () => {`, `    ${api}.${resetRow.moduleReset}();`, `    const m = await import('${place.importFrom}');`, `    await m.${binding}(${r.args.map((x) => JSON.stringify(x)).join(', ')});`, `    expect(await m.${reader}()).toEqual(${JSON.stringify(r.after)});`, '  });'].join('\n')), '});', ''].join('\n');
        const r2 = await checkOf({ ...built, text });
        if (r2.s.selected !== kept.length + rows.length || r2.s.passed !== r2.s.selected || r2.s.world) { tries.push({ reader, not: `the text through it does not pass lean's runner model (selected ${r2.s.selected}, passed ${r2.s.passed})` }); continue; }
        record.text = text; record.check = r2.s; record.cases = (record.cases ?? kept.length) + rows.length;
        record.throughReader = { reader, cases: rows.length, killed: told.length, claim: `the module's state the unit writes, asserted through ${reader}` };
        if (record.mutants) record.mutants = { ...record.mutants, killed: (record.mutants.killed ?? 0) + told.length };
        break;
      }
      if (!record.throughReader && tries.length) record.throughReader = { reader: null, tried: tries.slice(0, 4) };
    }
    // For a void command the argument left with its caller can be its only
    // observable result. Check the complete augmented text on the original
    // first. The ordinary written mutation loop below still decides its score.
    if (!broken('written-argument-state') && !broken('written-kills') && checking &&
        record.mutants?.planted > 0 && record.mutants.killed === 0 && !kills.clock?.over?.() &&
        record.check?.passed > 0 && record.check.passed === record.check.selected &&
        !own && !scripted && !through && !needsExport && !built.callers && binding) {
      const c = usable.find((c) => (c.argumentWrites?.length || c.exportWrites?.length) && !c.receiver && !c.via && !c.literal && !c.world && !c.callbacks?.length);
      if (c) {
        const target = exported === 'default' ? 'default' : binding;
        const defs = c.args.map((v, i) => `    const arg${i} = ${JSON.stringify(v)};`);
        const args = c.args.map((_, i) => `arg${i}`).join(', ');
        const assertions = (c.argumentWrites ?? []).map(({ index, after }) => DIALECT[dialect]?.style === 'assert'
          ? `    assert.deepStrictEqual(arg${index}, ${JSON.stringify(after)});`
          : `    expect(arg${index}).toStrictEqual(${JSON.stringify(after)});`);
        for (const { name, value } of c.exportWrites ?? []) {
          const read = `subject[${JSON.stringify(name)}]`;
          assertions.push(DIALECT[dialect]?.style === 'assert'
            ? `    assert.strictEqual(${read}, ${JSON.stringify(value)});`
            : `    expect(${read}).toBe(${JSON.stringify(value)});`);
        }
        const text = [record.text, `it(${JSON.stringify(stateTest)}, async () => {`,
          `    const subject = await import('${place.importFrom}');`, ...defs,
          `    await subject[${JSON.stringify(target)}](${args});`, ...assertions, '});', ''].join('\n');
        const check = await checkOf({ ...built, text });
        if (check.s.selected === record.check.selected + 1 && check.s.passed === check.s.selected && !check.s.world) {
          record.text = text;
          record.check = check.s;
          record.cases++;
          stateText = text;
          if (c.argumentWrites?.length) record.argumentState = { arguments: c.argumentWrites.map((w) => w.index), draw: c.i };
          if (c.exportWrites?.length) record.exportState = { bindings: c.exportWrites.map((w) => w.name), draw: c.i };
        }
      }
    }
    // (lane m-hard-survivors-written-kills, design/written-kills.md) a kill is the written text failing: the final text runs
    // under lean's runner model against each planted change (checkOf `against`, as the literal route runs a case's text),
    // within the mutant loop's bound; `confirmed` counts the changes the text fails on, each site says so (true, false, or
    // the run's stop), and `confirmStop` names the bound when it cut the runs. lean's own count (`killed`) stays beside it.
    // LEAN_BREAK=written-kills: no confirming run, as before
    const bodiesOf = c => indexedDrives(c).map(d => JSON.stringify(d.drivenBody));
    const requiredBodies = new Set(kept.flatMap(bodiesOf));
    let confirmedBodies = new Map();
    function confirmBody(bodies, mutant, result, selected) {
      if (!mutant.callbackBody || result.s.selected !== selected) return;
      const key = JSON.stringify(mutant.callbackBody);
      if (requiredBodies.has(key) && failingCases(built, result.outcomes).some(({ c, outcome }) => outcome === 'failed' && bodiesOf(c).includes(key))) {
        bodies.set(key, { kind: mutant.kind, lines: mutant.lines });
      }
    }
    if (!broken('written-kills') && checking && record.mutants && Array.isArray(kills?.planted) && kills.planted.length && Array.isArray(record.mutants.sites)) {
      const { ran, confirmed, stop, per, written } = await confirmWrittenChanges(kills.planted,
        () => kills.clock?.over?.(), async (virtual, mutant) => {
          const r = await timedStage('confirm', () => checkOf({ ...built, text: record.text }, { against: virtual }));
          confirmBody(confirmedBodies, mutant, r, kept.length);
          return r;
        });
      const { none: _was, ...kept0 } = record.mutants; // (design/written-kills.md) the text's count decides `none` where it ran: survived when it confirmed none
      record.mutants = { ...(broken('written-none') ? record.mutants : kept0), confirmed, ...(written ? { written } : {}), ...(!broken('written-none') && ran > 0 ? (confirmed === 0 ? { none: 'survived' } : {}) : _was ? { none: _was } : {}), ...(stop ? { confirmStop: stop } : {}), sites: record.mutants.sites.map((s, i) => ({ ...s, confirmed: per[i] ?? 'not run' })) };
    }
    if (!broken('written-score') && !broken('written-kills') && checking && record.mutants?.planted === 0) {
      record.mutants.written = { ran: 0, caught: 0, words: kills?.budget ? 'not evaluated: time' : 'not evaluated: no planted changes' };
    }
    if (record.argumentState || record.exportState) {
      // Credit only a failed assertion in the added case of the final written
      // text. A missing case, runner gap or expired budget earns nothing.
      for (const [i, m] of kills.planted.entries()) {
        if (!stateFailures.has(m.virtual) || record.mutants.sites[i]?.confirmed !== true) continue;
        record.mutants.killed++;
        record.mutants.kinds[m.kind].killed++;
      }
    }
    // Search only actual survivors of the written text. Candidate and mutant
    // probes use the runner's assertion observation, so a thrown exception,
    // missing import, absent case or world request provides no expected value.
    const argumentExamples = !broken('written-separating-examples');
    const preparedExamples = !(own && needsExport) && !broken('written-public-preparation') && !!resetRow?.moduleReset;
    const afterWrite = !broken('state-after-write') && !!resetRow?.moduleReset && !(own && needsExport);
    if ((argumentExamples || preparedExamples || afterWrite) && checking && !scripted && !built.callers &&
        (!through || needsExport) && binding && DIALECT[dialect]?.style === 'expect' &&
        record.check?.passed && record.check.selected === record.check.passed &&
        record.mutants?.sites?.some(s => s.confirmed === false)) {
      const audit = diagnostics ? searchCounts() : null;
      if (audit) (record.exampleSearch ??= {}).written = audit.counts;
      const cap = clockBound(killBound() * EXAMPLE_SHARE);
      const expired = () => {
        const over = cap.over() || kills.clock.over();
        if (over) audit?.stop('budget');
        return over;
      };
      let pending = 0, active = false;
      const reject = reason => { audit?.outcome(reason); active = false; };
      const originalRecord = { text: record.text, check: record.check, cases: record.cases, mutants: record.mutants };
      try {
        const added = [];
        const supplemental = new Map();
        let lastPassing = [];
        const subject = exported === 'default' ? 'default' : binding;
        const routes = preparedExamples ? preparationRoutes(reading, unit, expired) : [];
        const lookup = preparedExamples && own && constructorLookup(reading, unit);
        const observers = afterWrite && declared ? stateObservers(reading, unit, expired) : [];
        // An inline object literal also has to satisfy the compiler's check
        // for excess fields. Keep a draw as-is or move on to the next draw.
        const sourceTypes = new WeakMap();
        const fitsLiterals = (decl, args) => {
          if (!args.some(arg => arg !== null && typeof arg === 'object')) return true;
          if (!decl) return false;
          if (!sourceTypes.has(decl)) {
            // The draw spec marks inferred fields as extra. They may appear on
            // an existing object, but the declaration does not admit them in
            // a fresh literal. Keep the original draw spec for other routes.
            const source = JSON.parse(JSON.stringify(decl, (key, value) => {
              if (value?.kind !== 'record') return value;
              return {...value, fields: Object.fromEntries(Object.entries(value.fields).filter(([, f]) => !f.extra))};
            }));
            sourceTypes.set(decl, source);
          }
          const source = sourceTypes.get(decl);
          return args.every((arg, i) => arg === null || typeof arg !== 'object' ||
            fits(source.params[i]?.spec, arg, source.defs));
        };
        const declarations = new Map();
        for (const name of new Set(observers.flatMap(o => [o.name, ...o.seeds]))) {
          try {
            const spec = specOf(candidate, own ? own.class + '.' + name : name, {project, loaded:reading});
            if (spec.declared) declarations.set(name, spec);
          } catch { /* no declared call */ }
        }
        const routeTypes = new Map();
        for (const route of routes) {
          if (expired()) break;
          try {
            const routeSpec = specOf(candidate, own ? own.class + '.' + route : route, {project, loaded:reading});
            if (routeSpec.declared) routeTypes.set(route, routeSpec);
            else audit?.skip('undeclared-setup');
          } catch { audit?.skip('undeclared-setup'); }
        }
        await eachSurvivor(kills.planted.entries(), expired, async ([index, mutant]) => {
          if (record.mutants.sites[index].confirmed !== false || !mutant.virtual) return false;
          if (own && !lookup && !routeTypes.size && !observers.length) audit?.skip('no-preparation-route');
          if (added.length) {
            const current = await checkOf({...built, text:record.text}, {against:mutant.virtual});
            if (current.outcomes.some(o => added.includes(o.test) && o.outcome === 'failed' && o.index === 0 && observedReturn(o.actual))) return false;
          }
          const seen = new Set();
          async function* examples() {
            for (const observer of observers) {
              const spec = declarations.get(observer.name);
              if (!spec) continue;
              const used = new Set();
              for (const c of usable) {
                if (expired()) return;
                if (c.world || c.standIn || !literalData(c.args)) continue;
                // Keep the drawn field values in their original order. The
                // new command and its omission are both observed on this
                // exact literal before an expected value can be written.
                const commandArgs = c.args.map((arg, i) => {
                  const type = declared.params[i]?.spec;
                  const shape = type?.kind === 'ref' ? declared.defs?.[type.key] : type;
                  if (shape?.kind !== 'record' || !arg || typeof arg !== 'object' || Array.isArray(arg)) return arg;
                  return Object.fromEntries(Object.entries(arg).filter(([key]) =>
                    Object.hasOwn(shape.fields, key) && !shape.fields[key].extra));
                });
                if (!fitsLiterals(declared, commandArgs) || admitted(declared, commandArgs, {nullable, exactOptional}) !== 'yes') continue;
                const ctor = own ? c.receiver?.args ?? [] : [];
                if (!literalData(ctor) || (own && (c.receiver?.kind !== 'constructed' || (c.receiver.declared ?
                    (!fitsLiterals(c.receiver.declared, ctor) || admitted(c.receiver.declared, ctor, {nullable, exactOptional}) !== 'yes') : !(observer.implicitCtor && !ctor.length))))) continue;
                function argsFor(call) {
                  const drawn = render(inputsFor(call, seed, c.draw ?? c.i, Environment.writer(seed, c.draw ?? c.i)));
                  const count = call.declared.params.length;
                  if (!Array.isArray(drawn)) return [];
                  const same = [...commandArgs.slice(0, count), ...drawn.slice(commandArgs.length)];
                  return [same, drawn].filter(args => args.length <= count && literalData(args) && fitsLiterals(call.declared, args) &&
                    admitted(call.declared, args, {nullable, exactOptional}) === 'yes');
                }
                const readings = argsFor(spec).map(args => args.map(a => JSON.stringify(a)));
                const prefix = commandArgs.slice(0, spec.declared.params.length - 1);
                if (observer.option && prefix.length === spec.declared.params.length - 1 && fitsLiterals(spec.declared, prefix) && prefix.every((v, k) =>
                    member(spec.declared.params[k].spec, v, spec.declared.defs, {side:'input', nullable, exactOptional}) === 'yes')) {
                  readings.push([...prefix.map(a => JSON.stringify(a)), observer.option]);
                }
                for (const readingArgs of readings) {
                  for (const route of [null, ...observer.seeds]) {
                    if (route && !declarations.has(route)) continue;
                    for (const seedArgs of route ? argsFor(declarations.get(route)) : [[]]) {
                      const plan = {kind:'afterWrite',source:'public-observer',args:commandArgs,ctor,observer:observer.name,readingArgs,route,seedArgs};
                      const key = JSON.stringify(plan);
                      if (!used.has(key)) { used.add(key); yield plan; }
                    }
                  }
                }
              }
            }
            if (lookup && declared) {
              const base = kept.find(c => c.receiver?.kind === 'constructed' && literalData(c.receiver.args));
              for (const c of usable) {
                if (!base || expired()) break;
                if (c.world || c.standIn || c.receiver?.kind !== 'constructed' || !literalData(c.receiver.args) || !literalData(c.args)) continue;
                if (c.receiver.declared && admitted(c.receiver.declared, c.receiver.args, {nullable, exactOptional}) !== 'yes') continue;
                const value = c.receiver.args[lookup.slot];
                if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
                for (const key of Object.keys(value)) {
                  const args = [...c.args];
                  args[lookup.param] = key;
                  if (admitted(declared, args, {nullable, exactOptional}) === 'yes')
                    yield {args, ctor:c.receiver.args, baseCtor:base.receiver.args, kind:'prepared', source:'constructor'};
                }
              }
            }
            for (const [route, routeSpec] of routeTypes) {
              for (const c of usable) {
                if (expired()) return;
                if (c.world || c.standIn || !literalData(c.args) || (own && c.receiver?.kind !== 'constructed')) {
                  audit?.skip(c.world ? 'world-dependent-input' : 'input-not-printable'); continue;
                }
                const ctor = own ? c.receiver.args ?? [] : [];
                if (!literalData(ctor) || (c.receiver?.declared &&
                    admitted(c.receiver.declared, ctor, {nullable, exactOptional}) !== 'yes')) continue;
                const env = Environment.writer(seed, c.draw ?? c.i);
                const drawn = render(inputsFor(routeSpec, seed, c.draw ?? c.i, env));
                for (const seedArgs of [c.args, drawn]) {
                  if (literalData(seedArgs) && seedArgs.length <= routeSpec.declared.params.length && admitted(routeSpec.declared, seedArgs, {nullable, exactOptional}) === 'yes')
                    yield {args:c.args, route, seedArgs, ctor, kind:'prepared', source:'public-call'};
                  else audit?.skip('setup-input-not-admitted');
                }
              }
            }
            if (!argumentExamples || own) return;
            for (const c of usable) {
              if (!c.receiver && !c.world && !c.standIn && literalData(c.args) && Object.hasOwn(c.outcome ?? {}, 'returned'))
                yield {args:c.args, kind:'argument', source:'drawn'};
              else audit?.skip(c.world ? 'world-dependent-input' : 'no-printable-returning-call');
            }
            if (!searchOwn || searchOwn.member || expired()) return;
            const start = usable.find(c => !c.via && !c.receiver && !c.standIn);
            if (!start) return;
            const recipe = { from:start.draw ?? start.i, changes:[] };
            const statement = statementOf(listed, at, mutant.lines[0]);
            const moves = arrayMoves(reading?.sf, unit, mutant.lines, start.args);
            if (statement) moves.push(...await searchOwn.changes(recipe, searchOwn.plan([statement]).literals));
            for (const move of moves.slice(0, SURVIVOR_TRIES)) {
              if (expired()) return;
              let missing = 'no-case';
              const c = (await searchOwn.run({...recipe, changes:[move]}, audit && (why => { missing = why; })))?.case;
              if (c && !c.world && !c.standIn && literalData(c.args) && Object.hasOwn(c.outcome ?? {}, 'returned'))
                yield {args:c.args, kind:'argument', source:'aimed'};
              else audit?.skip(!c ? missing : c.world ? 'world-dependent-input' : 'no-printable-returning-call');
            }
            if (!behaviourRecord || broken('aim-floor') || expired()) return;
            const target = searchOwn.holding(...mutant.span);
            if (!target) return;
            const {literals} = searchOwn.plan([target]);
            const aim = completingAim({candidate:behaviourRecord}, 1,
              i => Number.isInteger(i) && i >= 0 && i < searchOwn.maxInputs,
              r => searchOwn.changes(r, literals), target);
            while (aim && !expired()) {
              const next = await aim.next(expired);
              if (!next || expired()) return;
              const result = await searchOwn.run(next);
              const c = result?.case;
              if (result?.hits.has(target) && c && !c.world && !c.standIn &&
                  literalData(c.args) && Object.hasOwn(c.outcome ?? {}, 'returned'))
                yield {args:c.args, kind:'argument', source:'statement-aim', target};
              else audit?.skip(!result?.hits.has(target) ? 'statement-not-reached' : c?.world ? 'world-dependent-input' : 'no-printable-returning-call');
            }
          }
          // An unavailable plan or a failed fresh load leaves this site as it was.
          async function* available() {
            try { yield* examples(); } catch { audit?.skip('plan-unavailable'); return; }
          }
          for await (const proposal of available()) {
            if (expired()) break;
            const key = JSON.stringify(proposal);
            if (seen.has(key)) { audit?.skip('duplicate'); continue; }
            active = true;
            seen.add(key);
            const title = unit + ' observed example ' + (added.length + 1);
            const prepared = proposal.kind === 'prepared';
            const api = resetRow?.mockObject;
            const argsText = args => args.map(a => JSON.stringify(a)).join(', ');
            const block = (expected, setup = true) => [
              'it(' + JSON.stringify(title) + ', async () => {',
              ...(prepared || proposal.observer ? ["  const {" + api + ": runner} = await import('" + resetRow.globalsModule + "');",
                '  runner.' + resetRow.moduleReset + '();'] : []),
              "  const subject = await import('" + place.importFrom + "');",
              ...(own ? ['  const instance = new subject[' + JSON.stringify(own.exported || own.class) + '](' + argsText(!setup && proposal.baseCtor ? proposal.baseCtor : proposal.ctor) + ');'] : []),
              ...(proposal.route && (setup || proposal.observer) ? ['  await ' + (own ? 'instance' : 'subject') + '[' + JSON.stringify(proposal.route) + '](' + argsText(proposal.seedArgs) + ');'] : []),
              ...(proposal.observer && setup ? ['  await ' + (own ? 'instance' : 'subject') + '[' +
                JSON.stringify(own ? unit.split('.').at(-1) : subject) + '](' + argsText(proposal.args) + ');'] : []),
              '  expect(await ' + (own ? 'instance' : 'subject') + '[' + JSON.stringify(proposal.observer ?? (own ? unit.split('.').at(-1) : subject)) + '](' +
                (proposal.observer ? proposal.readingArgs.join(', ') : argsText(proposal.args)) + ')).toStrictEqual(' + JSON.stringify(expected) + ');', '});', ''
            ].join('\n');
            const run = async (body, against) => checkOf({...built, text: record.text + '\n' + body}, {against});
            let probeFailure;
            const expected = await separatingValue(async (mutated) => {
              const result = await run(block({$probe:true}), mutated ? mutant.virtual : null);
              if (result.s.world || result.s.unsettled || result.s.notModelled) {
                probeFailure = result.s.world ? 'probe-asked-world' : result.s.unsettled ? 'probe-pending' : 'probe-not-modelled';
                return;
              }
              const outcome = result.outcomes.find(o => o.test === title && o.outcome === 'failed' && o.index === 0);
              if (!outcome) probeFailure = mutated ? 'plant-assertion-not-observed' : 'original-assertion-not-observed';
              return outcome?.actual;
            }, expired, why => { probeFailure ??= why; });
            if (expected === undefined || expired()) { reject(probeFailure ?? 'budget'); continue; }
            if (prepared || proposal.observer) {
              const before = await run(block(expected, false), null);
              if (before.s.world || !before.outcomes.some(o => o.test === title && o.outcome === 'failed' && o.index === 0 && Object.hasOwn(o, 'actual'))) { reject('setup-did-not-separate'); continue; }
            }
            const body = block(expected), original = await run(body, null);
            if (original.s.selected !== record.check.selected + 1 || original.s.passed !== original.s.selected || original.s.world || expired()) { reject(original.s.world ? 'original-asked-world' : original.s.selected !== record.check.selected + 1 || original.s.passed !== original.s.selected ? 'original-test-did-not-pass' : 'budget'); continue; }
            const passing = original.outcomes.find(o => o.test === title && o.outcome === 'passed');
            if (proposal.target && !passing?.reached?.includes(proposal.target)) { reject('statement-not-reached'); continue; }
            const changed = await run(body, mutant.virtual);
            if (!changed.outcomes.some(o => o.test === title && o.outcome === 'failed' && o.index === 0 && Object.hasOwn(o,'actual'))) { reject('plant-did-not-fail-assertion'); continue; }
            pending++; active = false;
            record.text += '\n' + body;
            record.check = original.s;
            record.cases++;
            record.examples ??= {};
            record.examples[proposal.kind] = (record.examples[proposal.kind] ?? 0) + 1;
            (record.examples.sites ??= []).push({source:proposal.source, kind:mutant.kind, lines:mutant.lines,
              ...(proposal.target ? {statement:proposal.target} : {})});
            const origin = proposal.source === 'drawn' && usable.find(c => c.args === proposal.args);
            supplemental.set(title, {i:title, args:proposal.args, target:proposal.target,
              draw:origin?.draw ?? origin?.i, recipe:proposal.source !== 'drawn', outcome:{returned:expected}});
            lastPassing = original.outcomes;
            added.push(title);
            return true;
          }
          return false;
        });
        if (added.length) {
          const previous = originalRecord.mutants;
          const score = structuredClone(previous);
          const witnesses = new Map();
          const finalBodies = new Map();
          let complete = [...supplemental].every(([title, c]) => !c.target ||
            lastPassing.some(o => o.test === title && o.outcome === 'passed' && o.reached?.includes(c.target)));
          let changed = 0;
          for (const [i, mutant] of kills.planted.entries()) {
            if (expired() || !mutant.virtual) { complete = false; break; }
            const r = await checkOf({...built, text:record.text}, {against:mutant.virtual});
            if (!r.s.selected || r.s.world || r.s.notModelled || r.s.unsettled) { complete = false; break; }
            const failed = r.s.passed < r.s.selected;
            if (previous.sites[i].confirmed === true && !failed) { complete = false; break; }
            confirmBody(finalBodies, mutant, r, record.check.selected);
            score.sites[i].confirmed = failed;
            const proved = r.outcomes.find(o => added.includes(o.test) && o.outcome === 'failed' && o.index === 0 && observedReturn(o.actual));
            if (failed && previous.sites[i].confirmed !== true && !proved) { complete = false; break; }
            if (proved && previous.sites[i].confirmed === false) {
              changed++;
              witnesses.set(i, proved.test);
              if (mutant.killer === null) { score.killed++; score.kinds[mutant.kind].killed++; }
            }
          }
          if (complete && changed && score.killed <= score.planted && finalBodies.size === requiredBodies.size) {
            score.confirmed = score.sites.filter(s => s.confirmed === true).length;
            if (score.written) score.written = writtenScore(score.sites.map(s => s.confirmed), score.confirmed, null);
            delete score.confirmStop;
            delete score.none;
            // Publish reach only for the accepted text, using its passing
            // original run. A proposed argument or an expired score earns none.
            if ([...supplemental.values()].some(c => c.target)) {
              const extras = lastPassing.filter(o => o.outcome === 'passed' && supplemental.has(o.test))
                .map(o => ({...supplemental.get(o.test), reached:o.reached ?? []}));
              const finalCases = [...kept, ...extras];
              const finalHits = new Set(finalCases.flatMap(c => c.reached ?? []));
              const inputs = extras.map(c => ({i:c.i, family:'written example', args:c.args,
                outcome:c.outcome, completed:c.reached, admitted:'yes', asked:false}));
              const planted = kills.planted.map((m, i) => witnesses.has(i) ? {...m, killer:witnesses.get(i)} : m);
              const finalWritten = record.written && writtenOf(finalCases);
              const final = behaviour(finalCases, {planted}, {...behaviourRecord, inputs:[...behaviourRecord.inputs, ...inputs]});
              record.statements = {...record.statements, reached:finalHits.size,
                missed:missed.filter(id => !finalHits.has(id)).map(at),
                unreached:unreached.filter(id => !finalHits.has(id)).map(at),
                gaps:final.gaps, unseparated:final.unseparated, survivors:final.survivors};
              if (finalWritten) record.written = finalWritten;
            }
            audit?.outcome('kept', pending); pending = 0;
            record.mutants = score;
            confirmedBodies = finalBodies;
          } else {
            Object.assign(record, originalRecord);
            delete record.examples;
          }
        }
      } catch {
        // Failure to prepare or evaluate a supplemental case leaves the
        // verified original text and its mutation accounting intact.
        Object.assign(record, originalRecord);
        delete record.examples;
        if (active) reject('probe-error');
      }
      audit?.outcome('final-score-not-confirmed', pending);
    }
    if (routed) {
      const passing = await checkOf({...built, text:record.text});
      if (!passing.s.selected || passing.s.passed !== passing.s.selected || passing.s.world ||
          passing.s.notModelled || passing.s.unsettled) return cover('the public call did not pass on the original');
      for (const [i, mutant] of kills.planted.entries()) {
        if (record.mutants?.sites[i]?.confirmed !== true || !mutant.virtual || !mutant.span || kills.clock.over()) continue;
        if (mutant.span[0] < routed.start || mutant.span[1] > routed.end) continue;
        const line = mutant.lines[0], marks = listed.filter(id => at(id) === line);
        if (marks.length !== 1) continue;
        const originals = new Set(passing.outcomes.filter(o => o.outcome === 'passed' && o.reached?.includes(marks[0])).map(o => o.test));
        if (!originals.size) continue;
        const proved = await proveRoute(mutant.virtual, async (probe, probeLoad) => {
          const marks = probe.statements.filter(id => probe.lines[id] === line);
          if (marks.length !== 1) return false;
          const result = await checkOf({...built,text:record.text},{against:mutant.virtual,probe,probeLoad});
          return result.s.selected === passing.s.selected && !result.s.world && !result.s.unsettled && !result.s.notModelled &&
            result.outcomes.some(o => originals.has(o.test) && o.outcome === 'failed' && o.reached?.includes(marks[0]) && Number.isInteger(o.index));
        });
        if (proved) {
          record.callableRoute = {path:[routed.binding,routed.member].filter(Boolean).join('.'), line, kind:mutant.kind};
          break;
        }
      }
      if (!record.callableRoute) return cover('no failing assertion reached a planted statement through the public call');
    }
    if (requiredBodies.size) {
      if (record.check?.selected !== record.cases || record.check?.passed !== record.cases || confirmedBodies.size !== requiredBodies.size) return cover('no confirmed change inside the driven closure body');
      record.callbackResult = { confirmed: true, sites: [...confirmedBodies.values()] };
    }
    if (observedInText === record.text && record.mutants?.confirmed > 0 && record.check?.selected === record.check?.passed) record.loadWorld = expectedLoad;
    if (record.mutants?.confirmed > 0 && record.check?.selected === record.check?.passed) {
      const writes = kept.flatMap(c => c.worldAnswers ?? []).filter(a => a.kind === 'page-write');
      if (writes.length) record.pageObservation = {surface:writes[0].area, operation:writes[0].member};
    }
    return record;
  }
}
