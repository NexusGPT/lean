// the PR's own tests of a unit no parent holds (design/w1h-new-units.md, "new:test"): a test the PR adds that calls the
// unit is part of the unit's declaration (what its author says it does), so it runs against the candidate, under the
// same sandbox and loader as the unit's draws (new-unit.mjs loadCandidate). A test that fails is `new:test`, a fact: this
// test, as written, fails on this unit. It is a fact only when the run never asked lean's world anything: a test whose
// module graph links a package lean fakes, whose load or run reached a fake (a clock, a global, a package), or whose code
// names a global the sandbox answers with a handle is `new:coverage` with that reason, never a failure; so is a test that
// uses a runner feature this module does not model (a module mock, a spy, fake timers, a matcher it does not hold), and one
// that does not settle within its bound. The runner here is a model of vitest's and jest's API, the part the tests read.
import path from 'node:path'; import { quietStop } from './quiet.mjs'; // (lane hs-unit-load) on this line: every later line keeps its number
import vm from 'node:vm';
import { isBuiltin } from 'node:module';
import { ts } from '../common.mjs';
import { Environment, BudgetError, render, isTimeout, constructedWith } from './fake.mjs';
import { guardedCall } from './run.mjs';
import { MEASURE_SEARCH } from './search.mjs'; // (design/search-trace.md) the measuring aid: where a test file's load threw
import { setVirtual, hasVirtual } from './new-unit.mjs';
import { broken } from '../break.mjs'; import { RUNNER_TABLE, runnerRow, runnersWith, scriptRun, mockRow, PACKAGE_MODELS } from './runner-table.mjs'; // the one --break convention (A6; names in tests/break.mjs); (lane m-reach) the runner dialect table
import fs from 'node:fs';
import { commandOf, readConfig } from './environment.mjs'; import { HOST_ROWS } from './world.mjs'; // (lane h34-ownacts) the host table: which host object is an output

// the specifiers the runner answers itself: the test frameworks' own modules
export const TEST_MODULES = new Set(['vitest', '@jest/globals', 'bun:test', 'node:test', 'node:assert', 'assert', 'node:assert/strict', 'assert/strict', 'qunit']);
// (lane w9cs3) of them, the runners' own: the modules makeRunner answers with the runner's API (registration, hooks, the
// mock API), whose requests a proposed test leaves to the runner (new-test.mjs ofRunner); the assertion modules are Node's
export const RUNNER_MODULES = new Set(['vitest', '@jest/globals', 'bun:test', 'node:test', 'qunit']);
// (lane m-mock-factory, design/mock-original.md) the runners' words by which a module mock's factory reads the module it
// replaces, the one place they are written: the factory's own first parameter (vitest's `importOriginal`: a function
// whose call is a promise of the original), and a call of the mock API naming a specifier (vitest's `vi.importActual`,
// a promise; jest's `jest.requireActual`, the module itself)
export const MOCK_ORIGINAL = { parameter: { promise: true }, calls: { importActual: { promise: true }, requireActual: { promise: false } } };
// (lane w9cs3; here since lane w9dj, read by the loader's readers and the writer alike) whether a trace path is the runner's
// own surface: one of its modules (`module:vitest.beforeEach`), or a global the test configuration declares for it
// (`surface.globals`: environment.mjs globals.runner; `global:vi.mock`); false with no surface
export function ofRunner(p, surface) {
  if (!surface) return false;
  const m = /^module:(.+)$/.exec(p);
  if (m) for (const s of RUNNER_MODULES) if (m[1] === s || m[1].startsWith(`${s}.`) || m[1].startsWith(`${s}#`) || m[1].startsWith(`${s}(`)) return true;
  const g = /^global:([A-Za-z_$][\w$]*)(?:$|[.#(])/.exec(p);
  return !!g && surface.globals.has(g[1]);
}
// ----- (lane hs-eval-units, design/hs-eval-units.md) a unit that is a test: a callback a test-runner call registers -----
// A callback handed to a registration call of the runner's API (`describe`, `it`, `test`, `suite`, their `.skip`/`.only`/
// `.each(…)`/`.concurrent` members), whose callee is the runner's own binding (an import of a runner module or a name the
// file never declares: the runner's global), in a file the repository's runner collects, runs only when the runner runs
// it: it is checked as the runner checks it, by running the file's tests under the runner model and reading the tests the
// callback registers (runTests `block`). The block is read off the unit's chain of holder calls (common.mjs callbackUnits:
// `describe('a')#1/it('b')#1`): each step's kind (a suite or a test), its literal name and its order among the steps of
// its scope with the same kind and name, which is the order the runner registers them in
const SUITE_CALLS = new Set(['describe', 'suite', 'context', 'fdescribe', 'xdescribe']);
const TEST_CALLS = new Set(['it', 'test', 'specify', 'fit', 'xit']);
const peel = (n) => { while (n && (ts.isParenthesizedExpression(n) || ts.isAsExpression(n) || ts.isNonNullExpression(n) || ts.isSatisfiesExpression?.(n))) n = n.expression; return n; };
// the runner binding a call's callee starts at (`describe`, `it.each(t)`, `test.skip`), with whether a table names its tests
function runnerCallee(call) {
  // (lane r3-runner-globals) QUnit's own registrations on its global object: `QUnit.module` a suite, `QUnit.test` (and its
  // only, skip, todo) a test; `QUnit.test.each` a table. LEAN_BREAK=runner-globals: not a runner call, as before
  { const pe = peel(call.expression), q = (x) => { x = peel(x); return ts.isIdentifier(x) && runnersWith('global').some(([, r]) => r.global === x.text) ? x : null; };
    if (!broken('runner-globals') && ts.isPropertyAccessExpression(pe)) {
      const head = ts.isPropertyAccessExpression(peel(pe.expression)) && q(peel(pe.expression).expression) ? peel(pe.expression) : pe, root = q(head.expression);
      if (root) { const bl = runnersWith('global').find(([, r]) => r.global === root.text)[1].blocks; const k = Object.hasOwn(bl, head.name.text) ? bl[head.name.text] : null; return k ? { root, kind: k, each: head !== pe && pe.name.text === 'each' } : null; }
    } }
  let e = peel(call.expression), each = false;
  for (;;) {
    if (ts.isCallExpression(e)) { e = peel(e.expression); continue; }
    if (ts.isPropertyAccessExpression(e)) { if (e.name.text === 'each' || e.name.text === 'for') each = true; e = peel(e.expression); continue; }
    if (ts.isTaggedTemplateExpression(e)) { each = true; e = peel(e.tag); continue; }
    break;
  }
  if (!ts.isIdentifier(e)) return null;
  const kind = SUITE_CALLS.has(e.text) ? 'suite' : TEST_CALLS.has(e.text) ? 'test' : null;
  return kind ? { root: e, kind, each } : null;
}
// whether a name is the runner's in the file: imported from a runner module, or declared nowhere in it (a global)
function runnersName(sf, name) {
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && st.importClause && ts.isStringLiteral(st.moduleSpecifier)) {
      const c = st.importClause, own = RUNNER_MODULES.has(st.moduleSpecifier.text);
      if (c.name?.text === name) return own;
      const nb = c.namedBindings;
      if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) if (el.name.text === name) return own;
      if (nb && ts.isNamespaceImport(nb) && nb.name.text === name) return own;
    }
  }
  let declared = false;
  const w = (n) => { if (declared) return; if ((ts.isVariableDeclaration(n) || ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n) || ts.isImportEqualsDeclaration(n)) && n.name && ts.isIdentifier(n.name) && n.name.text === name) declared = true; else ts.forEachChild(n, w); };
  w(sf);
  return !declared;
}
const literalName = (n) => (n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) ? n.text : null);
// the registration calls of a scope (a callback's body, or the file's top level), in source order, nested functions not
// entered: the calls the runner meets when it runs that body
function registrations(sf, scope) {
  const out = [];
  const w = (n) => {
    if (n !== scope && (ts.isFunctionLike(n) || ts.isClassLike(n))) return;
    if (ts.isCallExpression(n)) { const r = runnerCallee(n); if (r && runnersName(sf, r.root.text)) out.push({ call: n, ...r, name: literalName(n.arguments[0]) }); }
    ts.forEachChild(n, w);
  };
  w(scope ?? sf);
  return out;
}
// the block a unit registers: { steps: [{ kind, name, k }], line } when the unit is a callback a runner call registers,
// { unmapped } when it is one whose tests no step names (a computed name, a table's), null when it is no runner callback
export function runnerBlock(sf, u) {
  if (broken('hs-eval-units') || !u || u.form !== 'callback' || !u.call) return null;
  const chain = []; for (let x = u; x; x = x.enclosingUnit) chain.unshift(x);
  const steps = [];
  for (const x of chain) {
    if (x.form !== 'callback' || !x.call || !ts.isCallExpression(x.call)) return null;
    const r = runnerCallee(x.call);
    if (!r || !runnersName(sf, r.root.text) || x.argumentIndex < 1) return null;
    const name = literalName(x.call.arguments[0]);
    if (r.each || name === null) return { unmapped: `${x.call.expression.getText(sf)}: its tests are named at run time (a computed name or a table), so no registration names the unit` };
    const holder = x.enclosingUnit ? x.enclosingUnit.fn : null;
    const k = registrations(sf, holder ? holder.body : null).filter((s) => s.kind === r.kind && s.name === name).findIndex((s) => s.call === x.call) + 1;
    if (k < 1) return { unmapped: `${x.call.expression.getText(sf)}: its registration is not one its scope runs` };
    steps.push({ kind: r.kind, name, k });
  }
  return { steps, line: sf.getLineAndCharacterOfPosition(u.call.getStart(sf)).line + 1 };
}
// whether a registered test is in the block: its suites are the block's steps (the block a suite), or its suites and its
// own registration are (the block a test)
function inBlock(t, steps) {
  const scopes = []; for (let s = t.scope; s && s.name !== null; s = s.parent) scopes.unshift(s);
  const last = steps[steps.length - 1];
  const suites = last.kind === 'test' ? steps.slice(0, -1) : steps;
  if (scopes.length < suites.length || (last.kind === 'test' && scopes.length !== suites.length)) return false;
  if (!suites.every((st, i) => scopes[i].name === st.name && scopes[i].k === st.k)) return false;
  return last.kind !== 'test' || (t.own === last.name && t.k === last.k);
}
// the file is one the repository's runner collects: by its name (`.test.`, `.spec.`, a `__tests__` folder), or by the
// `include` of a config a test script of an ancestor manifest hands the runner (`vitest run --config evals/vitest.config.ts`,
// whose include is `**/*.eval.ts`), read from the folder the command runs in. Returns the config that collects it (null
// when its name does, or nothing does), with `collected`
const TEST_NAME = /(?:^|[/\\])__tests__(?:[/\\]|$)|\.(?:spec|test)\./;
export function collectedBy(file) {
  const abs = path.resolve(file);
  if (TEST_NAME.test(abs)) return { collected: true, config: null, via: 'name' };
  if (broken('hs-eval-units-config')) return { collected: false, config: null };
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  for (let d = path.dirname(abs), i = 0; i < 24; i++) {
    const pj = read(path.join(d, 'package.json'));
    const scripts = pj && typeof pj.scripts === 'object' && pj.scripts ? pj.scripts : {};
    for (const [name, t] of Object.entries(scripts)) {
      if (!/^test(?:$|[:_-])/.test(name) || typeof t !== 'string') continue;
      for (const part of t.split(/&&|\|\||;/)) {
        const c = commandOf(part); if (!c || (c.runner !== 'vitest' && c.runner !== 'jest')) continue;
        const at = c.flags.findIndex((f) => f === '--config' || f === '-c'), given = at >= 0 ? c.flags[at + 1] : c.flags.find((f) => /^(?:--config|-c)=/.test(f))?.replace(/^[^=]*=/, '');
        if (!given) continue;
        const config = path.resolve(d, given);
        let cfg; try { cfg = readConfig(config).default; } catch { continue; }
        const block = c.runner === 'vitest' ? cfg?.test : cfg;
        const globs = c.runner === 'vitest' ? block?.include : block?.testMatch;
        if (!Array.isArray(globs)) continue;
        const root = typeof (c.runner === 'vitest' ? cfg?.root : cfg?.rootDir) === 'string' ? path.resolve(path.dirname(config), c.runner === 'vitest' ? cfg.root : cfg.rootDir) : d;
        const rel = path.relative(root, abs).split(path.sep).join('/');
        if (!rel.startsWith('..') && globs.some((g) => typeof g === 'string' && globMatch(g.replace(/^<rootDir>\//, ''), rel))) return { collected: true, config, via: `the ${name} script of ${path.relative(d, path.join(d, 'package.json')) || 'package.json'}` };
      }
    }
    if (fs.existsSync(path.join(d, '.git'))) break;
    const up = path.dirname(d); if (up === d) break; d = up;
  }
  const entry = entryCollected(abs); // (lane r3-entry) a file an entry of a test script or of a page it names loads
  if (entry) return { collected: true, config: null, via: entry.via, ...(entry.dialects.length ? { dialects: entry.dialects } : {}) };
  return { collected: false, config: null };
}
// ----- (lane r3-entry, design/entry-collect.md) a test file collected through the entry a test script or its page loads -----
// Read, never run: each package.json from the file's folder up to the repository root, its scripts `test` and `test*`
// and the ones they call (`npm run x`, `yarn x`, `pnpm run x`), one level. In each command a word or a flag value that
// names a code file is an entry; one that names an HTML page (from the package's folder, else beside a code file the
// command names) gives the page's local `<script src>` files and its inline module scripts' relative imports as entries,
// and a remote script's URL that names a runner (qunit, mocha, jasmine) as the page's dialect. The entries' static
// relative imports are followed (depth 10, 3000 files); a file in that closure is collected. LEAN_BREAK=entry-collect
const ENTRY_CACHE = new Map(); // package folder -> [{ via, dialects, files: Set }]
const IMPORT_SPEC = /(?:\brequire\s*\(\s*|\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"])(\.{1,2}\/[^'"\n]+)\1/g;
const CODE_FILE = /\.(?:[cm]?[jt]sx?)$/;
function importClosure(entries) {
  const seen = new Set(), queue = entries.map((f) => [f, 0]);
  while (queue.length && seen.size < 3000) {
    const [f, depth] = queue.shift(); if (seen.has(f)) continue; seen.add(f);
    if (depth >= 10) continue;
    let text; try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
    for (const m of text.matchAll(IMPORT_SPEC)) {
      const at = path.resolve(path.dirname(f), m[2]);
      const hit = [at, ...['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx'].map((e) => at + e), ...['.js', '.ts'].map((e) => path.join(at, 'index' + e))].find((x) => { try { return fs.statSync(x).isFile(); } catch { return false; } });
      if (hit && !seen.has(hit)) queue.push([hit, depth + 1]);
    }
  }
  return seen;
}
function pageEntries(page) {
  let html; try { html = fs.readFileSync(page, 'utf8'); } catch { return { entries: [], dialects: [] }; }
  const entries = [], dialects = new Set(), dir = path.dirname(page);
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(m[1])?.[1];
    if (src && /^(?:https?:)?\/\//i.test(src)) { for (const [d] of runnersWith('pageScript')) if (new RegExp(`(?:^|[/@.-])${d}(?:[/@.-]|$)`, 'i').test(src)) dialects.add(d); continue; }
    if (src) { const f = path.resolve(dir, src.replace(/[?#].*$/, '')); if (CODE_FILE.test(f) && fs.existsSync(f)) entries.push(f); continue; }
    if (/\btype\s*=\s*["']module["']/i.test(m[1])) for (const im of m[2].matchAll(IMPORT_SPEC)) { const f = path.resolve(dir, im[2]); if (fs.existsSync(f)) entries.push(f); }
  }
  return { entries, dialects: [...dialects] };
}
function entryCollected(abs) {
  if (broken('entry-collect')) return null;
  abs = path.join(path.dirname(abs), path.basename(abs).replace(/^\.lean_(?:head|base)_\d+_/, '')); // pr.mjs reads a side from a sibling copy: its entry imports the file by its own name
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  for (let d = path.dirname(abs), i = 0; i < 24; i++) {
    const pj = read(path.join(d, 'package.json'));
    if (pj && pj.scripts && typeof pj.scripts === 'object') {
      if (!ENTRY_CACHE.has(d)) {
        const scripts = pj.scripts, names = Object.keys(scripts).filter((n) => /^test(?:$|[:_-])/.test(n)), seen = new Set(), list = [];
        const expand = (n, depth) => { if (seen.has(n) || typeof scripts[n] !== 'string') return; seen.add(n); for (const part of scripts[n].split(/&&|\|\||;/)) { const ws = part.trim().split(/\s+/); const run = scriptRun(ws); if (run && depth < 1) { expand(run, depth + 1); continue; } list.push({ script: n, words: ws }); } };
        for (const n of names) expand(n, 0);
        const groups = [];
        for (const { script, words } of list) {
          const vals = words.flatMap((w) => (w.startsWith('-') && w.includes('=') ? [w.slice(w.indexOf('=') + 1)] : w.startsWith('-') ? [] : [w])).map((w) => w.replace(/^["']|["']$/g, ''));
          const code = vals.filter((w) => CODE_FILE.test(w)).map((w) => path.resolve(d, w)).filter((f) => fs.existsSync(f));
          const entries = [...code], dialects = new Set();
          for (const w of vals.filter((x) => /\.html?$/i.test(x))) {
            const page = [path.resolve(d, w), ...code.map((c) => path.resolve(path.dirname(c), w))].find((f) => fs.existsSync(f));
            if (!page) continue;
            const pe = pageEntries(page); entries.push(...pe.entries); pe.dialects.forEach((x) => dialects.add(x));
          }
          if (entries.length) groups.push({ via: `the ${script} script's entry ${path.relative(d, entries[0]).split(path.sep).join('/')}`, dialects: [...dialects], files: importClosure(entries) });
        }
        ENTRY_CACHE.set(d, groups);
      }
      for (const g of ENTRY_CACHE.get(d)) if (g.files.has(abs)) return g;
    }
    if (fs.existsSync(path.join(d, '.git'))) break;
    const up = path.dirname(d); if (up === d) break; d = up;
  }
  return null;
}
const globMatch = (g, rel) => {
  let re = '', i = 0; const s = g.replace(/^\.\//, '');
  while (i < s.length) {
    const c = s[i];
    if (s.startsWith('**/', i)) { re += '(?:.*/)?'; i += 3; }
    else if (s.startsWith('**', i)) { re += '.*'; i += 2; }
    else if (c === '*') { re += '[^/]*'; i++; }
    else if (c === '?') { re += '[^/]'; i++; }
    else if (c === '{') { const e = s.indexOf('}', i); if (e < 0) { re += '\\{'; i++; continue; } re += `(?:${s.slice(i + 1, e).split(',').map((a) => a.replace(/[.+^$()|[\]\\*?]/g, '\\$&')).join('|')})`; i = e + 1; }
    else { re += /[.+^$()|[\]\\]/.test(c) ? '\\' + c : c; i++; }
  }
  return new RegExp(`^${re}$`).test(rel);
};

// a runner feature that replaces what an import or the clock means: the file's tests are not the code's behaviour alone
const MOCKS = /\b(?:vi|jest)\s*\.\s*(mock|doMock|unmock|hoisted|stubGlobal|stubEnv|useFakeTimers|spyOn|mocked|importActual|importMock|setSystemTime)\b/;

// (lane w9cs3) an error is of a class the test names: by the prototype chain, and for the language's own error classes
// by name along it too, since the unit's realm (lean's sandbox) and the test's may hold different copies of TypeError;
// under the runner they are one realm, and instanceof is the reading this approximates
const BUILTIN_ERRORS = new Set(['Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'EvalError', 'URIError', 'AggregateError']);
// (lane hs-newunit-world4, design/hs-newunit-world4.md) a class of the world lean fakes (a package the run lacks, its export
// `module:<pkg>.<Class>`) and an instance lean's fake made by `new` of it (path `new <that path>#<k>`): under the runner the
// test's class and the unit's are one (the package's, or the stub a repository test writes), and the instance is of it.
// Read by the paths, which asks nothing of the world: `instanceof` on the fake reads its `Symbol.hasInstance` and
// `prototype` through its traps (recorded requests) and answered false, so `toThrow(NotFoundError)` of a package's error
// failed as "the test reached the world". LEAN_BREAK=hs-newunit-world4-made-class: `instanceof` on the fake, as before
const fakePathOf = (v) => { try { return v != null && (typeof v === 'object' || typeof v === 'function') && v.__isFake === true ? v.__fakePath : null; } catch { return null; } };
function madeBy(v, cls) { // true or false where `cls` is a fake class, null otherwise (the engine's reading stands)
  if (broken('hs-newunit-world4-made-class')) return null;
  const c = typeof cls === 'function' ? fakePathOf(cls) : null; if (typeof c !== 'string') return null;
  const p = fakePathOf(v); const made = typeof p === 'string' && p.startsWith(`new ${c}#`) && /^\d+$/.test(p.slice(c.length + 5));
  if (made) judgedMade.add(p);
  return made;
}
// (lane hs-newunit-world4) the instances a matcher judged of their class by the path (above), this test's: the `new` that made
// one asks the world nothing the test's result rests on when the test reads nothing else of it (no entry under its path):
// the runner, with the package installed, judges the package's instance of the package's class alike. Any read of the
// instance (its message, a member, a call) keeps the construction the world's. LEAN_BREAK=hs-newunit-world4-judged-made:
// every construction the world's, as before
const judgedMade = new Set();
function judgedAside(trace, calls) {
  if (broken('hs-newunit-world4-judged-made') || !judgedMade.size) return trace;
  const left = new Map(); for (const t of trace) if (t.op === 'new') left.set(t.path, (left.get(t.path) ?? 0) + 1);
  const seen = new Map();
  return trace.filter((t) => {
    if (t.op !== 'new') return true;
    const i = (seen.get(t.path) ?? 0) + 1; seen.set(t.path, i);
    const k = (calls.get(t.path) ?? 0) - left.get(t.path) + i, inst = `new ${t.path}#${k}`;
    return !(judgedMade.has(inst) && !trace.some((u) => u.path === inst || u.path.startsWith(`${inst}.`) || u.path.startsWith(`${inst}[`) || u.path.startsWith(`${inst}#`)));
  });
}
// (lane q-world-tests, design/made-error-message.md) a throw matcher's message of an error lean's fake made: an instance of a
// lacking package's class (`new module:<pkg>.<Class>#k`) whose construction was handed a text first is read by that text,
// as an Error subclass's constructor writes `message` (`super(message)`): `rejects.toThrow('Session not found')` of a
// `new NotFoundError('Session not found')` failed on the handle lean answers for `.message`, before the test's next call
// of the unit. The construction stays an entry of the test's trace (a failure after it is the world's, as before); a
// later version of the class that writes its message otherwise fails the matcher as before. LEAN_BREAK=made-error-message: the handle's `.message`, as before
// (lane q-world-tests, design/spy-world-member.md) a PR test's `vi.spyOn(obj, key)` where the member is the world's: obj
// is lean's handle (an instance of a class that extends a lacking package's class: `super()` answers the fake's
// construction as `this`), or the member is reached through such a handle on obj's prototype chain. Under the runner the
// object is the package's and the member its method, and the spy replaces it there; lean's handle held no written member
// ("a member the model cannot replace") or answered a non-function. The spy is defined on the handle (fake.mjs
// defineProperty trap: read back as written, recorded `define` on the trace), or written on the real object; its own
// implementation calls the world's member when that is a function. LEAN_BREAK=spy-world-member: not modelled, as before
function worldMember(obj, key) {
  if (broken('spy-world-member')) return false;
  for (let p = obj, k = 0; p && k < 16; p = Object.getPrototypeOf(p), k++) { if (fakePathOf(p)) return true; if (Object.prototype.hasOwnProperty.call(p, key)) return false; }
  return false;
}
function madeMessage(err) {
  if (broken('made-error-message')) return null;
  const p = fakePathOf(err); if (typeof p !== 'string' || !p.startsWith('new module:')) return null;
  const args = constructedWith(err); return args && typeof args[0] === 'string' ? args[0] : null;
}
const instanceOf = (v, C) => madeBy(v, C) ?? v instanceof C;
function isA(err, cls) {
  const made = madeBy(err, cls); if (made !== null) return made;
  try { if (err instanceof cls) return true; } catch { return false; }
  if (broken('new-test-world-stubs') || typeof cls !== 'function' || !BUILTIN_ERRORS.has(cls.name)) return false;
  for (let p = err && typeof err === 'object' ? Object.getPrototypeOf(err) : null, k = 0; p && k < 32; p = Object.getPrototypeOf(p), k++) { let name; try { name = p.constructor?.name; } catch { name = null; } if (name === cls.name) return true; }
  return false;
}
class Gap extends Error { constructor(what) { super(`not modelled: ${what}`); this.gap = what; } }
// (lane hs-literal-redraw, design/hs-literal-redraw.md) a failed assertion carries its place among the test's assertions
// (`index`: the runner's count at the throw, less one) and, for a value matcher (toBe, toEqual, toStrictEqual,
// toBeUndefined, toBeNull; node:assert's equal forms), the value the test's run gave (`actual`): runTests reports both,
// so the writer can state a case on the value its own test's run gives (new-test.mjs reobserve)
class Failure extends Error { constructor(message, at = null) { super(message); this.name = 'AssertionError'; if (at) { this.index = at.index; if (Object.hasOwn(at, 'actual')) this.actual = at.actual; } } }

// ---- equality, as the runners define it (toEqual: recursive, undefined members ignored; toStrictEqual: they count) ----
const tagOf = (v) => Object.prototype.toString.call(v);
const ASYM = Symbol('lean.asymmetric');
// (lane hs-stable-assertions) `expect.any(Function)` as the test writes it names the test realm's constructor, the value it
// reads may be the host's (a spy the runner model made): a built-in constructor is read by its name, as the runners do
// (vitest and jest compare `Function`, `Object`, ... by typeof whatever realm made them)
const BUILTINS = new Map([['String', String], ['Number', Number], ['Boolean', Boolean], ['Function', Function], ['Object', Object]]);
const builtinOf = (C) => (typeof C === 'function' && BUILTINS.has(C.name) && C !== BUILTINS.get(C.name) && /\{\s*\[native code\]\s*\}\s*$/.test(Function.prototype.toString.call(C)) && !broken('hs-stable-unprintable') ? BUILTINS.get(C.name) : C);
function equals(a, b, strict, seen = []) {
  if (b && typeof b === 'object' && b[ASYM]) return b[ASYM](a);
  if (a && typeof a === 'object' && a[ASYM]) return a[ASYM](b);
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (a.__isFake || b.__isFake) throw new Gap('a comparison with a value of lean\'s world');
  const ta = tagOf(a); if (ta !== tagOf(b)) return false;
  if (seen.some(([x, y]) => x === a && y === b)) return true;
  seen = [...seen, [a, b]];
  if (ta === '[object Date]') return Object.is(a.getTime(), b.getTime());
  if (ta === '[object RegExp]') return a.source === b.source && a.flags === b.flags;
  if (ta === '[object Error]') return a.message === b.message && a.name === b.name;
  if (ta === '[object Map]') { if (a.size !== b.size) return false; for (const [k, v] of a) { if (!b.has(k) || !equals(v, b.get(k), strict, seen)) return false; } return true; }
  if (ta === '[object Set]') { if (a.size !== b.size) return false; const rest = [...b]; for (const x of a) { const i = rest.findIndex((y) => equals(x, y, strict, seen)); if (i < 0) return false; rest.splice(i, 1); } return true; }
  if (Array.isArray(a)) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) { if (strict && (i in a) !== (i in b)) return false; if (!equals(a[i], b[i], strict, seen)) return false; } return true; }
  if (strict && Object.getPrototypeOf(a)?.constructor?.name !== Object.getPrototypeOf(b)?.constructor?.name) return false;
  const keys = (o) => Object.keys(o).filter((k) => strict || o[k] !== undefined);
  const ka = keys(a), kb = keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.hasOwn(b, k) && equals(a[k], b[k], strict, seen));
}
function subset(a, b, seen = []) { // toMatchObject: every member of b is in a, recursively
  if (b && typeof b === 'object' && b[ASYM]) return b[ASYM](a);
  if (typeof b !== 'object' || b === null || typeof a !== 'object' || a === null) return equals(a, b, false);
  if (Array.isArray(b)) return Array.isArray(a) && a.length === b.length && b.every((x, i) => subset(a[i], x, seen));
  if (tagOf(b) !== '[object Object]') return equals(a, b, false);
  return Object.keys(b).every((k) => k in a && subset(a[k], b[k], seen));
}
// (lane w9am, design/w9am-handed-functions.md) the runners' spy, the part a test reads: `vi.fn()` / `jest.fn()`, with an
// implementation, answers once or always (a value, a promise), and its record (`mock.calls`, `mock.results`); a spy
// replaces nothing of the code's world, so a test that uses one is run (the module mocks and the clock stay MOCKS)
const SPIED = Symbol('lean.spy');
export function makeSpy(impl) {
  const once = []; let base = typeof impl === 'function' ? impl : null;
  const spy = function (...args) {
    spy.mock.calls.push(args); spy.mock.contexts.push(this);
    const f = once.length ? once.shift() : base; let r;
    try { r = f ? Reflect.apply(f, this, args) : undefined; } catch (e) { spy.mock.results.push({ type: 'throw', value: e }); throw e; }
    spy.mock.results.push({ type: 'return', value: r }); return r;
  };
  spy.mock = { calls: [], results: [], contexts: [] };
  Object.defineProperty(spy.mock, 'lastCall', { get: () => spy.mock.calls[spy.mock.calls.length - 1] });
  const chain = (fn) => (...a) => { fn(...a); return spy; };
  const clear = () => { spy.mock.calls.length = 0; spy.mock.results.length = 0; spy.mock.contexts.length = 0; };
  Object.assign(spy, {
    [SPIED]: true, _isMockFunction: true,
    mockReturnValue: chain((v) => { base = () => v; }), mockReturnValueOnce: chain((v) => { once.push(() => v); }),
    mockImplementation: chain((f) => { base = f; }), mockImplementationOnce: chain((f) => { once.push(f); }),
    mockResolvedValue: chain((v) => { base = () => Promise.resolve(v); }), mockResolvedValueOnce: chain((v) => { once.push(() => Promise.resolve(v)); }),
    mockRejectedValue: chain((v) => { base = () => Promise.reject(v); }), mockRejectedValueOnce: chain((v) => { once.push(() => Promise.reject(v)); }),
    mockClear: chain(clear), mockReset: chain(() => { clear(); base = null; once.length = 0; }),
    getMockImplementation: () => base, getMockName: () => 'spy', mockName: chain(() => {}),
  });
  return spy;
}
const spied = (v) => typeof v === 'function' && v[SPIED] === true;
const show = (v) => { try { return JSON.stringify(render(v)).slice(0, 200); } catch { return String(v).slice(0, 200); } };
// (lane w9eb) what a throw matcher expects: a class (`toThrow(TypeError)`, assert.throws(fn, TypeError)) is an error of that
// class, named so; render reads any function as a handle, so the message said `{"$fn":"host:TypeError"}`, a function where the
// matcher asks for an error. LEAN_BREAK=w9eb-throw-class: the class rendered as a function, as before
const expectedShown = (e) => (typeof e === 'function' && !broken('w9eb-throw-class') ? `an error of class ${fakePathOf(e) ?? (e.name || 'anonymous')}` : show(e));

function makeExpect(state) {
  const asym = (test) => ({ [ASYM]: test });
  function expect(actual, message) {
    const build = (negate, mode) => {
      const assert = (pass, text, valued = false) => { state.assertions++; if (pass === negate) throw new Failure(`${message ? message + ': ' : ''}expected ${show(actual)} ${negate ? 'not ' : ''}${text}`, { index: state.assertions - 1, ...(valued && !negate ? { actual } : {}) }); }; // (lane hs-literal-redraw) a value matcher's actual value
      const thrownBy = (fn) => { if (typeof fn !== 'function') throw new Failure(`expected a function, got ${show(fn)}`); try { fn(); } catch (e) { return { threw: true, error: e }; } return { threw: false }; };
      const m = {
        toBe: (e) => assert(Object.is(actual, e), `to be ${show(e)}`, true),
        toEqual: (e) => assert(equals(actual, e, false), `to equal ${show(e)}`, true),
        toStrictEqual: (e) => assert(equals(actual, e, true), `to strictly equal ${show(e)}`, true),
        toBeNull: () => assert(actual === null, 'to be null', true),
        toBeUndefined: () => assert(actual === undefined, 'to be undefined', true),
        toBeDefined: () => assert(actual !== undefined, 'to be defined'),
        toBeTruthy: () => assert(!!actual, 'to be truthy'),
        toBeFalsy: () => assert(!actual, 'to be falsy'),
        toBeNaN: () => assert(Number.isNaN(actual), 'to be NaN'),
        toBeTypeOf: (t) => assert(typeof actual === t, `to be of type ${t}`),
        toBeInstanceOf: (C) => assert(instanceOf(actual, C), `to be an instance of ${fakePathOf(C) ?? C?.name}`),
        toBeGreaterThan: (e) => assert(actual > e, `to be greater than ${show(e)}`),
        toBeGreaterThanOrEqual: (e) => assert(actual >= e, `to be at least ${show(e)}`),
        toBeLessThan: (e) => assert(actual < e, `to be less than ${show(e)}`),
        toBeLessThanOrEqual: (e) => assert(actual <= e, `to be at most ${show(e)}`),
        toBeCloseTo: (e, digits = 2) => assert((actual === Infinity && e === Infinity) || (actual === -Infinity && e === -Infinity) || Math.abs(e - actual) < 10 ** -digits / 2, `to be close to ${show(e)} (${digits} digits)`),
        toContain: (e) => assert(typeof actual === 'string' ? actual.includes(e) : actual != null && typeof actual[Symbol.iterator] === 'function' ? [...actual].includes(e) : false, `to contain ${show(e)}`),
        toContainEqual: (e) => assert(actual != null && typeof actual[Symbol.iterator] === 'function' && [...actual].some((x) => equals(x, e, false)), `to contain an element equal to ${show(e)}`),
        toHaveLength: (k) => assert(actual != null && actual.length === k, `to have length ${k}`),
        toMatch: (e) => assert(typeof actual === 'string' && (typeof e === 'string' ? actual.includes(e) : e.test(actual)), `to match ${String(e)}`),
        toMatchObject: (e) => assert(subset(actual, e), `to match the object ${show(e)}`),
        toHaveProperty: (p, ...v) => { const keys = Array.isArray(p) ? p : String(p).split('.'); let cur = actual, has = true; for (const k of keys) { if (cur == null || !(k in Object(cur))) { has = false; break; } cur = cur[k]; } assert(has && (!v.length || equals(cur, v[0], false)), `to have property ${keys.join('.')}${v.length ? ' equal to ' + show(v[0]) : ''}`); },
        toThrow: (e) => {
          const r = thrownBy(actual); const err = r.error; const msg = madeMessage(err) ?? (err && typeof err === 'object' ? String(err.message) : String(err));
          const textual = typeof e === 'string' || e instanceof RegExp || tagOf(e) === '[object RegExp]';
          // (design/vitest-throw-message.md) vitest reads toThrow(string | RegExp) as chai's assertThrows: a falsy thrown
          // value passes any message, a string thrown is its own message, any other value's own `message` is read as it
          // is; a string matcher on a message that is no string makes the matcher itself throw. jest reads String(value).
          // LEAN_BREAK=vitest-throw-message: jest's reading under vitest too, as before
          if (r.threw && textual && runnerRow(state.runnerKind)?.throwMessage === 'chai' && !broken('vitest-throw-message')) {
            const re = typeof e === 'string' ? (e === '' ? /^$/ : null) : e;
            const cmp = !err ? null : typeof err === 'string' ? err : (madeMessage(err) ?? err.message);
            if (err && !re && typeof cmp !== 'string') { state.assertions++; throw new Failure(`the runner's toThrow(${show(e)}) itself throws a TypeError: vitest reads the message of the thrown ${show(err)}, and it has no string message`, { index: state.assertions - 1 }); }
            const ok = !err || (re ? re.test(cmp) : cmp.includes(e));
            state.assertions++; if (ok === negate) throw new Failure(`expected the function ${negate ? 'not ' : ''}to throw ${expectedShown(e)}; it threw ${show(err)}`, { index: state.assertions - 1 });
            return;
          }
          const ok = r.threw && (e === undefined || (typeof e === 'string' ? (e === '' && runnerRow(state.runnerKind)?.throwMessage === 'chai' ? msg === '' : msg.includes(e)) : e instanceof RegExp || tagOf(e) === '[object RegExp]' ? e.test(msg) : typeof e === 'function' ? isA(err, e) : e && typeof e === 'object' ? msg === e.message : false));
          state.assertions++; if (ok === negate) throw new Failure(`expected the function ${negate ? 'not ' : ''}to throw${e === undefined ? '' : ' ' + expectedShown(e)}${r.threw ? `; it threw ${show(err)}` : '; it returned'}`, { index: state.assertions - 1 });
        },
      };
      m.toThrowError = m.toThrow;
      // a spy's calls (makeSpy): its count, a call equal to the arguments, the n-th call, the last call
      const calls = () => { if (!spied(actual)) throw new Failure(`expected a spy, got ${show(actual)}`); return actual.mock.calls; };
      const callsText = () => show(calls());
      Object.assign(m, {
        toHaveBeenCalled: () => assert(calls().length > 0, `to have been called (calls ${callsText()})`),
        toHaveBeenCalledTimes: (k) => assert(calls().length === k, `to have been called ${k} time(s) (calls ${callsText()})`),
        toHaveBeenCalledWith: (...a) => assert(calls().some((c) => equals(c, a, false)), `to have been called with ${show(a)} (calls ${callsText()})`),
        toHaveBeenNthCalledWith: (k, ...a) => assert(calls().length >= k && equals(calls()[k - 1], a, false), `to have been called the ${k}-th time with ${show(a)} (calls ${callsText()})`),
        toHaveBeenLastCalledWith: (...a) => assert(calls().length > 0 && equals(calls()[calls().length - 1], a, false), `to have been called last with ${show(a)} (calls ${callsText()})`),
      });
      Object.assign(m, { toBeCalled: m.toHaveBeenCalled, toBeCalledTimes: m.toHaveBeenCalledTimes, toBeCalledWith: m.toHaveBeenCalledWith, nthCalledWith: m.toHaveBeenNthCalledWith, lastCalledWith: m.toHaveBeenLastCalledWith });
      if (mode) { // resolves / rejects: the matchers wait for the promise, then judge what it settled to
        return new Proxy({}, { get: (t, k) => { if (k === 'then') return undefined; if (!Object.hasOwn(m, k)) throw new Gap(`matcher .${mode}.${String(k)}`); return async (...a) => { let v, ok; try { v = await actual; ok = true; } catch (e) { v = e; ok = false; } if (ok !== (mode === 'resolves')) throw new Failure(`expected the promise to ${mode === 'resolves' ? 'resolve' : 'reject'}; it ${ok ? 'resolved to' : 'rejected with'} ${show(v)}`); return expect(mode === 'rejects' && (k === 'toThrow' || k === 'toThrowError') ? () => { throw v; } : v, message)[negate ? 'not' : 'self'][k](...a); }; } }); // `.rejects.toThrow` judges the rejection as the error a call threw (the runners' own reading)
      }
      return m;
    };
    const base = build(false), not = build(true);
    return new Proxy(base, { get: (t, k) => {
      if (k === 'not') return not; if (k === 'self') return base;
      if (k === 'resolves' || k === 'rejects') { const p = build(false, k); const n = build(true, k); return new Proxy(p, { get: (t2, k2) => (k2 === 'not' ? n : t2[k2]) }); }
      if (k === 'then') return undefined;
      if (Object.hasOwn(base, k)) return base[k];
      throw new Gap(`matcher .${String(k)}`);
    } });
  }
  Object.assign(expect, {
    any: (C) => { C = builtinOf(C); return asym((v) => (C === String ? typeof v === 'string' || v instanceof String : C === Number ? typeof v === 'number' || v instanceof Number : C === Boolean ? typeof v === 'boolean' : C === Function ? typeof v === 'function' : C === Object ? v !== null && typeof v === 'object' : instanceOf(v, C))); },
    anything: () => asym((v) => v !== null && v !== undefined),
    objectContaining: (o) => asym((v) => v !== null && typeof v === 'object' && Object.keys(o).every((k) => k in v && equals(v[k], o[k], false))),
    arrayContaining: (xs) => asym((v) => Array.isArray(v) && xs.every((x) => v.some((y) => equals(y, x, false)))),
    stringContaining: (s) => asym((v) => typeof v === 'string' && v.includes(s)),
    stringMatching: (re) => asym((v) => typeof v === 'string' && (typeof re === 'string' ? v.includes(re) : re.test(v))),
    closeTo: (e, digits = 2) => asym((v) => typeof v === 'number' && Math.abs(e - v) < 10 ** -digits / 2),
  });
  return new Proxy(expect, { get: (t, k) => (Object.hasOwn(t, k) || k === 'prototype' || typeof k === 'symbol' ? t[k] : (() => { throw new Gap(`expect.${String(k)}`); })) });
}
function makeAssert(state) { // node:assert, the part tests read
  const fail = (pass, text, valued = undefined) => { state.assertions++; if (!pass) throw new Failure(text, { index: state.assertions - 1, ...(valued ? { actual: valued.actual } : {}) }); }; // (lane hs-literal-redraw) an equal form's actual value
  const a = (v, msg) => fail(!!v, msg ?? `expected ${show(v)} to be truthy`);
  Object.assign(a, {
    ok: a, equal: (x, y, msg) => fail(x == y, msg ?? `expected ${show(x)} == ${show(y)}`), notEqual: (x, y, msg) => fail(x != y, msg ?? `expected ${show(x)} != ${show(y)}`),
    strictEqual: (x, y, msg) => fail(Object.is(x, y), msg ?? `expected ${show(x)} to be ${show(y)}`, { actual: x }), notStrictEqual: (x, y, msg) => fail(!Object.is(x, y), msg ?? `expected ${show(x)} not to be ${show(y)}`),
    deepEqual: (x, y, msg) => fail(equals(x, y, false), msg ?? `expected ${show(x)} to deep-equal ${show(y)}`, { actual: x }), deepStrictEqual: (x, y, msg) => fail(equals(x, y, true), msg ?? `expected ${show(x)} to deep-strict-equal ${show(y)}`, { actual: x }),
    notDeepStrictEqual: (x, y, msg) => fail(!equals(x, y, true), msg ?? `expected ${show(x)} not to deep-strict-equal ${show(y)}`),
    throws: (fn, e, msg) => { let threw = false, err; try { fn(); } catch (x) { threw = true; err = x; } fail(threw && (e === undefined || typeof e === 'string' || (typeof e === 'function' ? isA(err, e) : e instanceof RegExp ? e.test(String(err?.message)) : true)), msg ?? (typeof e === 'string' ? e : `expected the function to throw${threw ? ' ' + expectedShown(e) : ''}`)); },
    match: (s, re, msg) => fail(typeof s === 'string' && re.test(s), msg ?? `expected ${show(s)} to match ${re}`),
    // (lane w9al) a promise (or a function returning one) that rejects; an object names fields the error must hold, as node:assert reads it
    rejects: async (p, e, msg) => { let threw = false, err; try { await (typeof p === 'function' ? p() : p); } catch (x) { threw = true; err = x; } fail(threw && (e === undefined || typeof e === 'string' || (typeof e === 'function' ? isA(err, e) : e instanceof RegExp ? e.test(String(err?.message)) : e && typeof e === 'object' ? Object.keys(e).every((k) => err != null && equals(err[k], e[k], false)) : true)), msg ?? (typeof e === 'string' ? e : `expected the promise to reject${threw ? ' with ' + show(e) + '; it rejected with ' + show(err) : ''}`)); },
  });
  a.strict = a;
  return new Proxy(a, { get: (t, k) => (Object.hasOwn(t, k) || typeof k === 'symbol' || k === 'prototype' ? t[k] : (() => { throw new Gap(`assert.${String(k)}`); })) });
}
// (lane w9cz) the assert object a QUnit test's callback takes, the part tests read; `async()` hands out a done function the
// runner waits for after the callback returned (state.waits), within the test's bound
function makeQAssert(state) {
  const fail = (pass, text) => { state.assertions++; if (!pass) throw new Failure(text); };
  const thrown = (fn) => { let threw = false, err; try { fn(); } catch (x) { threw = true; err = x; } return { threw, err }; };
  const matches = (err, e) => e === undefined || (typeof e === 'function' && madeBy(err, e) === null && !(e.prototype instanceof Error) && e !== Error ? !!e(err) : typeof e === 'function' ? isA(err, e) : e instanceof RegExp || tagOf(e) === '[object RegExp]' ? e.test(String(err?.message ?? err)) : typeof e === 'string' ? String(err?.message ?? err) === e : true);
  const a = {
    ok: (v, m) => fail(!!v, m ?? `expected ${show(v)} to be truthy`), notOk: (v, m) => fail(!v, m ?? `expected ${show(v)} to be falsy`),
    true: (v, m) => fail(v === true, m ?? `expected ${show(v)} to be true`), false: (v, m) => fail(v === false, m ?? `expected ${show(v)} to be false`),
    equal: (x, y, m) => fail(x == y, m ?? `expected ${show(x)} == ${show(y)}`), notEqual: (x, y, m) => fail(x != y, m ?? `expected ${show(x)} != ${show(y)}`),
    strictEqual: (x, y, m) => fail(x === y, m ?? `expected ${show(x)} to be ${show(y)}`), notStrictEqual: (x, y, m) => fail(x !== y, m ?? `expected ${show(x)} not to be ${show(y)}`),
    deepEqual: (x, y, m) => fail(equals(x, y, true), m ?? `expected ${show(x)} to deep-equal ${show(y)}`), notDeepEqual: (x, y, m) => fail(!equals(x, y, true), m ?? `expected ${show(x)} not to deep-equal ${show(y)}`),
    propEqual: (x, y, m) => fail(equals(x, y, false), m ?? `expected ${show(x)} to prop-equal ${show(y)}`), notPropEqual: (x, y, m) => fail(!equals(x, y, false), m ?? `expected ${show(x)} not to prop-equal ${show(y)}`),
    propContains: (x, y, m) => fail(subset(x, y), m ?? `expected ${show(x)} to contain ${show(y)}`), notPropContains: (x, y, m) => fail(!subset(x, y), m ?? `expected ${show(x)} not to contain ${show(y)}`),
    closeTo: (x, y, d, m) => fail(typeof x === 'number' && Math.abs(x - y) <= d, m ?? `expected ${show(x)} within ${d} of ${show(y)}`),
    throws: (fn, e, m) => { const r = thrown(fn); fail(r.threw && matches(r.err, typeof e === 'string' ? undefined : e), typeof e === 'string' ? e : m ?? `expected the function to throw${r.threw ? ' ' + expectedShown(e) + '; it threw ' + show(r.err) : ''}`); },
    rejects: async (p, e, m) => { let threw = false, err; try { await p; } catch (x) { threw = true; err = x; } fail(threw && matches(err, typeof e === 'string' ? undefined : e), typeof e === 'string' ? e : m ?? 'expected the promise to reject'); },
    expect: () => {}, step: () => {}, verifySteps: () => {}, timeout: () => {}, pushResult: (r) => fail(!!r?.result, r?.message ?? 'pushResult'),
    async: (count = 1) => { let left = Math.max(1, Number(count) || 1), resolve; state.waits.push(new Promise((r) => { resolve = r; })); return () => { if (--left <= 0) resolve(); }; },
  };
  a.raises = a.throws;
  return new Proxy(a, { get: (t, k) => (Object.hasOwn(t, k) || typeof k === 'symbol' || k === 'prototype' ? t[k] : (() => { throw new Gap(`assert.${String(k)}`); })) });
}

// (lane w9al) the runner's mock API, the part lean's own proposed test writes (new-test.mjs stubsOf): mock functions with
// their queued answers, a spy that replaces an object's member and restores it, a global stubbed and unstubbed on the
// unit's context, the Date of fake timers at a set instant, and the module mocks, made from their factories before the
// test file loads (as the runners hoist them) and linked in place of the package for every importer. Only a test lean
// wrote runs with it (runTests `mocks`); a test the PR adds that mocks stays not modelled, as before
function makeMocks(state, pr = false) {
  const all = [], spies = [], stubbed = [], envStubbed = new Set();
  let timers = null;
  const global = () => { if (!state.global) throw new Gap('a global stubbed before the context exists'); return state.global; };
  function fn(impl) { // (lane w9as) the one spy of the model (makeSpy), registered for the *AllMocks calls; a spyOn's reset keeps the original
    const f = makeSpy(impl), reset = f.mockReset;
    f.mockReset = () => { reset(); if (f.original) f.mockImplementation(function (...a) { return f.original.apply(this, a); }); return f; };
    f.mockRestore = () => { f.mockReset(); f.restore?.(); return f; };
    all.push(f);
    return f;
  }
  const spyOn = (obj, key, access) => {
    if (obj == null || (typeof obj !== 'object' && typeof obj !== 'function')) throw new Failure(`cannot spy on ${String(key)} of ${show(obj)}`);
    if (access !== undefined && pr) throw new Gap(`a spy on the ${String(access)} accessor of ${String(key)}`); // (lane hs-pr-test-mocks) an accessor's spy: not modelled
    const original = obj[key], world = pr && worldMember(obj, key);
    if (typeof original !== 'function' && !world) throw new Failure(`cannot spy on ${String(key)}: not a function`);
    const f = fn(function (...a) { return typeof original === 'function' ? original.apply(this, a) : undefined; });
    f.original = typeof original === 'function' ? original : undefined; f.restore = () => { obj[key] = original; };
    if (world && fakePathOf(obj)) { Object.defineProperty(obj, key, { value: f, writable: true, configurable: true }); spies.push(f); return f; } // (lane q-world-tests) worldMember
    // (lane hs-pr-test-mocks) a member the model cannot replace (a module namespace's export, a frozen object, a handle of
    // lean's world, whose member is the world's whatever is written) is no spy the unit meets: not modelled, never the
    // TypeError of the write. LEAN_BREAK=hs-pr-test-mocks: written, as before
    if (pr) { try { obj[key] = f; } catch { throw new Gap(`a spy on ${String(key)}, a member the model cannot replace`); } if (obj[key] !== f) throw new Gap(`a spy on ${String(key)}, a member the model cannot replace`); }
    else obj[key] = f;
    spies.push(f);
    return f;
  };
  const RealDate = Date;
  // (lane hs-writer-timers, design/hs-writer-timers.md) the runners' fake timers of the timer functions (vitest's `toFake`,
  // jest's `doNotFake`; with neither, every one and Date): a queue on a clock of its own, fired in due order (ties in arm
  // order) as the fake clock advances to each due instant, an interval re-armed after each turn; the async forms yield a
  // host turn before and between firings, as @sinonjs/fake-timers does. A handle is an object with Node's Timeout members.
  // LEAN_BREAK=hs-writer-timers: Date alone is faked, as before
  const TIMER_FNS = ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate'];
  let clock = null;
  const fakeClock = (names) => {
    const k = { now: 0, queue: [], next: 1, saved: [] }, g = global();
    const arm = (fn, ms, args, interval) => { if (typeof fn !== 'function') throw new Failure('a fake timer armed with no function'); const id = k.next++, d = Math.max(0, Number(ms) || 0); k.queue.push({ id, fn, args, due: k.now + d, interval: interval ? Math.max(1, d) : null }); const h = { ref: () => h, unref: () => h, hasRef: () => true, refresh: () => h, [Symbol.toPrimitive]: () => id }; return h; };
    const clear = (h) => { const id = h == null ? h : typeof h === 'object' ? h[Symbol.toPrimitive]?.() : h; const i = k.queue.findIndex((e) => e.id === id); if (i >= 0) k.queue.splice(i, 1); if (k.firing?.id === id) k.firing.cleared = true; };
    const fns = { setTimeout: (fn, ms, ...a) => arm(fn, ms, a, false), setInterval: (fn, ms, ...a) => arm(fn, ms, a, true), setImmediate: (fn, ...a) => arm(fn, 0, a, false), clearTimeout: clear, clearInterval: clear, clearImmediate: clear };
    for (const n of TIMER_FNS) if (names.has(n)) { k.saved.push([n, Object.getOwnPropertyDescriptor(g, n)]); g[n] = fns[n]; }
    const due = (until) => k.queue.filter((e) => e.due <= until).sort((a, b) => a.due - b.due || a.id - b.id)[0];
    const fire = (e) => { k.queue.splice(k.queue.indexOf(e), 1); if (e.due > k.now) k.now = e.due; k.firing = e; try { e.fn(...e.args); } finally { k.firing = null; } if (e.interval && !e.cleared) { e.due = k.now + e.interval; k.queue.push(e); } };
    const LOOP = 10000;
    k.tick = (ms) => { const until = k.now + Math.max(0, Number(ms) || 0); for (let n = 0, e; (e = due(until)); n++) { if (n >= LOOP) throw new Failure(`Aborting after running ${LOOP} timers`); fire(e); } k.now = until; };
    k.tickAsync = async (ms) => { const until = k.now + Math.max(0, Number(ms) || 0); await new Promise((r) => setImmediate(r)); for (let n = 0, e; (e = due(until)); n++) { if (n >= LOOP) throw new Failure(`Aborting after running ${LOOP} timers`); fire(e); await new Promise((r) => setImmediate(r)); } k.now = until; };
    k.runAll = async (yieldTurns) => { for (let n = 0; k.queue.length; n++) { if (n >= LOOP) throw new Failure(`Aborting after running ${LOOP} timers, assuming an infinite loop!`); const e = due(Infinity); fire(e); if (yieldTurns) await new Promise((r) => setImmediate(r)); } };
    k.uninstall = () => { for (const [n, d] of k.saved.reverse()) { if (d) Object.defineProperty(g, n, d); else delete g[n]; } k.queue.length = 0; };
    return k;
  };
  // (lane hs-pr-test-mocks) a PR's test may rest on fake timers its configuration installs (jest's `fakeTimers.enableGlobally`):
  // not modelled there, never a failure
  const timersOff = () => { if (pr) throw new Gap('timers moved with no fake timers the file installs'); throw new Failure('timers are not faked: call useFakeTimers first'); };
  const vi = {
    fn, spyOn, mocked: (x) => x, isMockFunction: spied,
    mock: (spec) => { if (!state.mocked?.has(spec)) throw new Gap(`a module mock the file does not hoist (${spec})`); }, // made before the load (mockModules)
    unstable_mockModule: (spec) => { if (!state.mocked?.has(spec)) throw new Gap(`a module mock the file does not hoist (${spec})`); }, // (m-hard-ask) jest's ES module mock, made before the load as well
    clearAllMocks: () => { for (const f of all) f.mockClear(); },
    resetAllMocks: () => { for (const f of all) f.mockReset(); },
    restoreAllMocks: () => { for (const f of spies.splice(0)) f.restore(); },
    stubGlobal: (name, v) => { const g = global(); stubbed.push([name, Object.getOwnPropertyDescriptor(g, name)]); g[name] = v; return vi; },
    unstubAllGlobals: () => { const g = global(); for (const [name, d] of stubbed.splice(0).reverse()) { if (d) Object.defineProperty(g, name, d); else delete g[name]; } return vi; },
    useFakeTimers: (opts) => {
      if (!timers) {
        const now = { t: typeof opts?.now === 'number' ? opts.now : opts?.now instanceof RealDate ? opts.now.getTime() : RealDate.now() };
        function FixedDate(...a) { if (!new.target) return new RealDate(now.t).toString(); return a.length ? new RealDate(...a) : new RealDate(now.t); }
        Object.assign(FixedDate, { now: () => now.t, UTC: RealDate.UTC, parse: RealDate.parse }); FixedDate.prototype = RealDate.prototype;
        const g = global(); timers = { now, saved: Object.getOwnPropertyDescriptor(g, 'Date') };
        // (lane hs-writer-timers) which functions are faked: vitest's `toFake`, jest's `doNotFake`, all of them and Date by default
        const faked = Array.isArray(opts?.toFake) ? new Set(opts.toFake) : new Set([...TIMER_FNS, 'Date'].filter((n) => !(Array.isArray(opts?.doNotFake) && opts.doNotFake.includes(n))));
        if (faked.has('Date') || broken('hs-writer-timers')) g.Date = FixedDate; else timers.saved = null;
        if (!broken('hs-writer-timers') && TIMER_FNS.some((n) => faked.has(n))) clock = fakeClock(faked);
      }
      return vi;
    },
    // (lane hs-writer-timers) the fake clock moved: the timers due by then fired; the Date the fake timers fix moves with it
    advanceTimersByTime: (ms) => { if (!clock) timersOff(); clock.tick(ms); if (timers?.saved) timers.now.t += Math.max(0, Number(ms) || 0); return vi; },
    advanceTimersByTimeAsync: async (ms) => { if (!clock) timersOff(); await clock.tickAsync(ms); if (timers?.saved) timers.now.t += Math.max(0, Number(ms) || 0); return vi; },
    runAllTimers: () => { if (!clock) timersOff(); for (let n = 0; clock.queue.length; n++) { if (n >= 10000) throw new Failure('Aborting after running 10000 timers, assuming an infinite loop!'); clock.tick(Math.max(0, Math.min(...clock.queue.map((e) => e.due)) - clock.now)); } return vi; },
    runAllTimersAsync: async () => { if (!clock) timersOff(); await clock.runAll(true); return vi; },
    clearAllTimers: () => { if (clock) clock.queue.length = 0; return vi; },
    getTimerCount: () => (clock ? clock.queue.length : 0),
    setSystemTime: (t) => { if (!timers) { if (pr) throw new Gap('vi.setSystemTime with no fake timers the file installs'); throw new Failure('setSystemTime without fake timers'); } timers.now.t = t instanceof RealDate ? t.getTime() : Number(t); return vi; },
    useRealTimers: () => { if (clock) { clock.uninstall(); clock = null; } if (timers) { const g = global(); if (timers.saved) Object.defineProperty(g, 'Date', timers.saved); timers = null; } return vi; },
    // (lane w9bg) the module registry emptied: the next import of a module evaluates it afresh (a script's case)
    resetModules: () => { if (!state.resetModules || broken('new-test-script')) throw new Gap('vi.resetModules'); state.resetModules(); state.resetDuringTest = true; return vi; },
  };
  // (lane hs-pr-test-mocks, design/hs-pr-test-mocks.md) the members a PR's own test reads besides those lean's tests write:
  // `vi.hoisted(cb)`, whose value the file's module mocks were made with (prMocks ran each callback once, before the
  // file loads, as the runner hoists it): the file's own call is answered that value, in source order; `vi.stubEnv(name,
  // value)` writes the variable on the unit's process (a write the run makes itself, so a later read of it asks the world
  // nothing: runTests envWorld), `vi.unstubAllEnvs()` forgets what it wrote (the variable is the world's again: its next
  // read asks); `vi.waitFor(cb)` / `vi.waitUntil(cb)` call the callback once per host turn (the fake clock moved by the
  // interval when timers are faked, as vitest does) until it holds, within the runner's own count of tries (timeout /
  // interval); a callback that never holds there is not modelled (the model's turns are not the runner's milliseconds),
  // never a failure
  // (lane hs-newunit-world) lean's own `vi.hoisted` preamble ran before the load (runTests): the file's own call is done
  if (!pr) Object.assign(vi, { hoisted: () => { if (!state.preambleRan) throw new Gap('a vi.hoisted call the file does not hoist'); return undefined; } });
  if (pr) Object.assign(vi, {
    hoisted: (cb) => { const h = state.hoisted; if (h?.collect) { const v = cb(); h.values.push(v); return v; } if (!h || h.at >= h.values.length) throw new Gap('a vi.hoisted call the file does not hoist'); return h.values[h.at++]; },
    stubEnv: (name, value) => {
      const pe = global().process?.env; if (!pe || typeof name !== 'string') throw new Gap('vi.stubEnv where the context holds no process.env');
      envStubbed.add(name);
      if (value === undefined) delete pe[name]; else pe[name] = String(value);
      return vi;
    },
    unstubAllEnvs: () => { const at = state.envOf?.trace.length ?? 0; for (const name of envStubbed) (state.envEvents ??= []).push({ at, forget: name }); envStubbed.clear(); return vi; },
    waitFor: (cb, o) => waitLoop(cb, o, false), waitUntil: (cb, o) => waitLoop(cb, o, true),
  });
  // (lane m-mock-factory) MOCK_ORIGINAL's calls: the originals runPrFactories loaded (a specifier a factory names), a
  // promise or the module as the runner's word gives it. LEAN_BREAK=mock-original: not modelled, as before
  if (pr && !broken('mock-original')) for (const [name, { promise }] of Object.entries(MOCK_ORIGINAL.calls)) vi[name] = (s) => { if (!state.actual) throw new Gap(`vi.${name} outside a module mock factory`); const v = state.actual(s); return promise ? Promise.resolve(v) : v; };
  async function waitLoop(cb, o, truthy) {
    if (typeof cb !== 'function') throw new Failure('vi.waitFor: the callback is no function');
    const timeout = typeof o === 'number' ? o : Number(o?.timeout ?? 1000), interval = Math.max(1, Number(o?.interval ?? 50));
    const tries = Math.min(200, Math.max(1, Math.ceil(timeout / interval)));
    for (let i = 0; i <= tries; i++) {
      try { let r = cb(); if (r && typeof r.then === 'function') r = await r; if (!truthy || r) return r; } catch (e) { if (e instanceof Gap) throw e; }
      if (clock) clock.tick(interval);
      await new Promise((r) => setImmediate(r));
    }
    throw new Gap(`vi.${truthy ? 'waitUntil' : 'waitFor'} whose callback did not hold within the runner's ${tries} tries`);
  }
  return new Proxy(vi, { get: (t, k) => (typeof k === 'symbol' ? undefined : Object.hasOwn(t, k) ? t[k] : () => { throw new Gap(`vi.${String(k)}`); }) });
}
// the module mocks a test file hoists: each top-level `vi.mock('<specifier>', factory)` (or `jest.mock`), its factory run
// before the file loads, on a context that holds the mock API alone; the factory's object stands for the package
// (lane hs-proposed-runs, design/hs-proposed-runs.md) `own`: lean's proposed test, whose factory starts from the original
// (`vi.importActual(spec)`, then lean's names over it: new-test.mjs overOriginal): the packages it stubs are the ones lean's
// world answered, so the original is none here (`importActual` rejects, the factory keeps lean's names alone), as where the
// package does not load; the factory's promise is awaited. A PR's test file keeps its refusals (`vi.importActual` not
// modelled, an async factory). LEAN_BREAK=hs-proposed-runs: as before
// (lane hs-newunit-world, design/hs-newunit-world.md) lean's own preamble (new-test.mjs loadPreamble): a top-level
// `vi.hoisted(cb)` is statements vitest runs before the file's imports: kept (`out.preamble`, the statements' text) for
// runTests to run in the unit's realm before the load. (jest's form is a statement before the unit's `require`, which the
// file's own evaluation runs.) LEAN_BREAK=hs-newunit-world-preamble-model: not read, as before (a hoisted call is a Gap)
function preambleOf(e, sf) {
  if (broken('hs-newunit-world-preamble-model') || !ts.isCallExpression(e) || !ts.isPropertyAccessExpression(e.expression) || !ts.isIdentifier(e.expression.expression)) return null;
  const who = e.expression.expression.text, what = e.expression.name.text, [a0] = e.arguments;
  const bodyOf = (f) => (f && (ts.isArrowFunction(f) || ts.isFunctionExpression(f)) && !f.parameters.length && ts.isBlock(f.body) ? f.body.statements : null);
  if (mockRow(who)?.hoistedCall === what && e.arguments.length === 1) { const b = bodyOf(a0); return b ? { statements: b.map((x) => x.getText(sf)) } : null; }
  return null;
}
async function mockModules(file, text, vi, own = false) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true), out = new Map();
  const ownForm = own && !broken('hs-proposed-runs');
  out.preamble = [];
  for (const st of sf.statements) {
    const e = ts.isExpressionStatement(st) ? st.expression : null;
    { const p = own && e ? preambleOf(e, sf) : null; if (p) { out.preamble.push(...p.statements); continue; } }
    if (!e || !ts.isCallExpression(e) || !ts.isPropertyAccessExpression(e.expression) || !ts.isIdentifier(e.expression.expression) || !['vi', 'jest'].includes(e.expression.expression.text) || !(e.expression.name.text === 'mock' || (e.expression.name.text === 'unstable_mockModule' && e.expression.expression.text === 'jest' && !broken('jest-module-kind')))) continue; // (m-hard-ask) jest's ES module mock is a module mock too
    const [spec, factory] = e.arguments;
    if (!spec || !ts.isStringLiteral(spec) || !factory || !(ts.isArrowFunction(factory) || ts.isFunctionExpression(factory))) throw new Gap('a module mock without a factory');
    if (factory.parameters.length) throw new Gap('a module mock whose factory takes the original module'); // (lane w9cz) `vi.mock(x, async (importOriginal) => …)`: the original is the loader's, which this reader runs before
    const js = ts.transpileModule(`(${factory.getText(sf)})`, { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText;
    const api = ownForm ? new Proxy(vi, { get: (t, k) => (k === 'importActual' ? () => Promise.reject(new Gap('the original of a mocked module')) : t[k]) }) : vi; // lean's world holds no original
    let value = vm.runInNewContext(js, { vi: api, jest: api }, { timeout: 1000 })();
    if (value && typeof value.then === 'function') {
      if (!ownForm) { value.then(() => {}, () => {}); throw new Gap('an async module mock factory'); } // never an unhandled rejection
      value = await value;
    }
    out.set(spec.text, value);
  }
  return out;
}

// ----- (lane hs-pr-test-mocks, design/hs-pr-test-mocks.md) the module mocks and hoisted values of a PR's own test file -----
// A test file the PR adds replaces what the unit meets through the runner's API: the runner hoists every top-level
// `vi.hoisted(cb)` and `vi.mock(specifier, factory)` (jest's `jest.mock`) above the file's imports, runs the hoisted
// callbacks once, and links the factory's object in place of the module the specifier names, for every importer of that
// module, whatever specifier the importer wrote (vitest and jest key a mock by the resolved module). Restated here: the
// hoisted statements and the factories are run once in the unit's own realm (compiled in the unit's context, so a class or an
// error the factory makes is the test's and the unit's alike), the hoisted values kept for the file's own calls
// (makeMocks `hoisted`), and the factory's object linked under every specifier by which a module of the test's graph
// imports the mocked module (the loader links a runner module by its specifier: new-unit.mjs link). A replacement this
// cannot restate keeps the file's tests out, named (`not modelled: …`): a mock with no factory (the runner's automock), a
// factory that takes the original (`importOriginal`) or is async, a factory or a hoisted callback that names the file's
// own bindings (the runner's TDZ, or a lazy closure over the file's scope lean's copy does not hold), JSX in a factory, a
// specifier lean resolves to no module, a specifier that names another module from another importer, and, after the
// load, a mocked module the loader still loaded as itself (an importer the walk did not see). A mock of the unit's own
// module replaces the unit: refused as before (OwnModule). LEAN_BREAK=hs-pr-test-mocks-keys: the factory's object is
// linked under the test's own specifier alone, so an importer that names the module otherwise loads the real one (and the
// post-load check says so); LEAN_BREAK=hs-pr-test-mocks-hoisted: a hoisted callback is not modelled
class OwnModule extends Error { constructor(spec) { super(`the unit's own module (${spec})`); this.spec = spec; } }
const viCall = (e, name) => !!e && ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && ts.isIdentifier(e.expression.expression) && !!mockRow(e.expression.expression.text)?.mockApi && e.expression.name.text === name;
const unAwait = (e) => (e && ts.isAwaitExpression(e) ? e.expression : e);
const boundNames = (name, out) => { if (ts.isIdentifier(name)) out.add(name.text); else if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) for (const el of name.elements) if (!ts.isOmittedExpression(el)) boundNames(el.name, out); return out; };
// the value bindings of the file's top level, but the runner's own names imported under their own name (`vi`): the
// runner's globals stand for those in the realm the factories run in
function topBindings(sf) {
  const out = new Set();
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && st.importClause && !st.importClause.isTypeOnly) {
      const c = st.importClause, runner = ts.isStringLiteral(st.moduleSpecifier) && RUNNER_MODULES.has(st.moduleSpecifier.text);
      if (c.name) out.add(c.name.text);
      const nb = c.namedBindings;
      if (nb && ts.isNamespaceImport(nb)) out.add(nb.name.text);
      if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) if (!el.isTypeOnly && !(runner && !el.propertyName)) out.add(el.name.text);
    }
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) boundNames(d.name, out);
    if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isEnumDeclaration(st)) && st.name) out.add(st.name.text);
  }
  return out;
}
// the names of `of` a callback reads that its own declarations do not bind
function namesOf(node, of) {
  const inner = new Set();
  const decl = (n) => { if (ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n)) boundNames(n.name, inner); if ((ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n) || ts.isFunctionExpression(n) || ts.isClassExpression(n)) && n.name) inner.add(n.name.text); ts.forEachChild(n, decl); };
  decl(node);
  const out = new Set();
  const w = (n) => {
    if (ts.isTypeNode(n)) return;
    if (ts.isIdentifier(n) && of.has(n.text) && !inner.has(n.text)) { const p = n.parent; if (!(p && (((ts.isPropertyAccessExpression(p) || ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p)) && p.name === n) || (ts.isBindingElement(p) && p.propertyName === n)))) out.add(n.text); }
    ts.forEachChild(n, w);
  };
  w(node);
  return [...out];
}
const holdsJsxNode = (node) => { let hit = false; const w = (n) => { if (hit) return; if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n)) hit = true; else ts.forEachChild(n, w); }; w(node); return hit; };
const SOURCE_EXT = /\.[cm]?[jt]sx?$/;
const isFileAt = (p) => { try { return fs.statSync(p).isFile(); } catch { return false; } };
// (m-reach, node-import-form) the first relative specifier of a test's text that names no file as written (nor a virtual
// file lean holds), as an absolute path; null when each does
export function unwrittenSpec(file, text) {
  for (const m of String(text).matchAll(IMPORT_SPEC)) { const at = path.resolve(path.dirname(file), m[2]); if (!isFileAt(at) && !hasVirtual(at)) return at; }
  return null;
}
// a specifier as the repository resolves it: a source file of the repository (TypeScript's resolution with the project's
// options, then a relative path with a source extension), else null (a package, a builtin, nothing)
function sourceResolver(options) {
  const memo = new Map();
  return (spec, from) => {
    const key = `${path.dirname(from)}\0${spec}`; if (memo.has(key)) return memo.get(key);
    let r = null;
    try { const m = ts.resolveModuleName(spec, from, options ?? {}, ts.sys).resolvedModule; const f = m?.resolvedFileName; if (f && !m.isExternalLibraryImport && !/[\\/]node_modules[\\/]/.test(f) && !/\.d\.[cm]?ts$/.test(f) && SOURCE_EXT.test(f)) r = path.resolve(f); } catch { /* unresolved */ }
    if (!r && (spec.startsWith('.') || path.isAbsolute(spec))) { const at = path.resolve(path.dirname(from), spec); r = [at, ...['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'].flatMap((e) => [at + e, path.join(at, `index${e}`)])].find((p) => SOURCE_EXT.test(p) && isFileAt(p)) ?? null; }
    memo.set(key, r); return r;
  };
}
// a bare specifier the repository declares as a package (a manifest's dependency of a folder above the file) or the
// platform's own module
function declaredPackage(spec, from) {
  if (isBuiltin(spec)) return true;
  const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
  for (let d = path.dirname(path.resolve(from)), i = 0; i < 24; i++) {
    let pj = null; try { pj = JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')); } catch { /* none here */ }
    if (pj && ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].some((k) => Object.hasOwn(pj[k] ?? {}, name))) return true;
    const up = path.dirname(d); if (up === d) break; d = up;
  }
  return false;
}
const WALK_FILES = 4000; // the repository files the walk for a mocked module's importers reads at most; past it the post-load check stands alone
export function prMocks(file, text, candidates, options) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const hoisted = [], mocks = [], held = new Set();
  for (const st of sf.statements) {
    if (ts.isVariableStatement(st)) {
      const ds = st.declarationList.declarations;
      if (ds.some((d) => viCall(unAwait(d.initializer), 'hoisted'))) { if (ds.length !== 1 || ts.isAwaitExpression(ds[0].initializer)) throw new Gap('a vi.hoisted declaration the model does not hoist (awaited, or beside others)'); hoisted.push({ st, cb: unAwait(ds[0].initializer).arguments[0] }); boundNames(ds[0].name, held); }
      continue;
    }
    const e = ts.isExpressionStatement(st) ? st.expression : null;
    if (viCall(unAwait(e), 'hoisted')) { if (ts.isAwaitExpression(e)) throw new Gap('an awaited vi.hoisted'); hoisted.push({ st, cb: e.arguments[0] }); continue; }
    if (viCall(e, 'mock')) mocks.push(e);
  }
  if (hoisted.length && broken('hs-pr-test-mocks-hoisted')) throw new Gap('vi.hoisted');
  const own = topBindings(sf); for (const n of held) own.delete(n);
  for (const { cb } of hoisted) { if (!cb || !(ts.isArrowFunction(cb) || ts.isFunctionExpression(cb))) throw new Gap('a vi.hoisted whose callback is no function literal'); const free = namesOf(cb, own); if (free.length) throw new Gap(`a vi.hoisted callback naming the file's own \`${free[0]}\``); }
  const specs = [], reads = new Map(); // (lane m-mock-factory) each mocked specifier -> the specifiers its factory reads the original of
  for (const e of mocks) {
    const [spec, factory] = e.arguments;
    if (!spec || !ts.isStringLiteralLike(spec)) throw new Gap('a module mock of a specifier that is no string');
    if (!factory) throw new Gap(`a module mock without a factory (${spec.text}: the runner's automock)`);
    if (!(ts.isArrowFunction(factory) || ts.isFunctionExpression(factory))) throw new Gap(`a module mock whose factory is no function literal (${spec.text})`);
    // (lane m-mock-factory, design/mock-original.md) a factory may read the module it replaces (MOCK_ORIGINAL) and may be
    // async: the specifiers it reads are kept, their originals loaded before the factories run (runPrFactories), the
    // factory awaited. LEAN_BREAK=mock-original: both refused, as before
    if (broken('mock-original')) {
      if (factory.parameters.length) throw new Gap(`a module mock whose factory takes the original module (${spec.text})`);
      if (factory.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword)) throw new Gap(`an async module mock factory (${spec.text})`);
    } else {
      if (factory.parameters.length > 1) throw new Gap(`a module mock factory with ${factory.parameters.length} parameters (${spec.text})`);
      reads.set(spec.text, originalsRead(factory, spec.text));
      if (factory.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword)) reads.async = true;
    }
    if (holdsJsxNode(factory)) throw new Gap(`a module mock factory holding JSX (${spec.text})`);
    const free = namesOf(factory, own); if (free.length) throw new Gap(`a module mock factory naming the file's own \`${free[0]}\` (${spec.text})`);
    specs.push(spec.text);
  }
  // each mocked module, by what the specifier names from the test file: a repository file, or a declared package
  const resolve = sourceResolver(options), abs = path.resolve(file);
  const targets = new Map();
  for (const s of specs) {
    const f = resolve(s, abs);
    if (!f && (s.startsWith('.') || path.isAbsolute(s))) throw new Gap(`a module mock of ${s}, a file lean does not resolve`);
    if (!f && !declaredPackage(s, abs)) throw new Gap(`a module mock of ${s}, a specifier lean resolves to no module`);
    if (f && candidates.some((c) => path.resolve(c) === f)) throw new OwnModule(s);
    // a builtin is one module by either name (`node:fs`, `fs`): the runner mocks both
    const bare = s.replace(/^node:/, ''), alias = !f && isBuiltin(s) && !broken('hs-pr-test-mocks-keys') ? [bare, `node:${bare}`].filter((x) => isBuiltin(x)) : [];
    targets.set(s, { file: f, keys: new Set([s, ...alias]) });
  }
  // the specifiers by which the test's graph imports each mocked file: every repository file the test file reaches by its
  // imports (static and literal dynamic ones), a mocked file not entered (its own imports never load)
  const byFile = new Map(); for (const t of targets.values()) if (t.file) byFile.set(t.file, t);
  const named = new Map(); // a specifier -> what it names from each importer that writes it
  if (byFile.size && !broken('hs-pr-test-mocks-keys')) {
    const seen = new Set([abs]), queue = [abs];
    while (queue.length) {
      const at = queue.shift(); let src; try { src = at === abs ? text : fs.readFileSync(at, 'utf8'); } catch { continue; }
      for (const { fileName: s } of ts.preProcessFile(src, true, true).importedFiles) {
        const r = resolve(s, at), t = r ? byFile.get(r) : null;
        if (t) t.keys.add(s);
        const set = named.get(s) ?? new Set(); named.set(s, set); set.add(r ?? `package:${s}`);
        if (r && !t && !seen.has(r) && seen.size < WALK_FILES) { seen.add(r); queue.push(r); }
      }
    }
  }
  for (const t of targets.values()) for (const k of t.keys) { const ns = named.get(k); if (ns && [...ns].some((x) => x !== (t.file ?? `package:${k}`))) throw new Gap(`a module mock whose specifier ${k} names another module from another importer`); }
  if (new Set(specs).size !== specs.length) throw new Gap('two module mocks of one specifier');
  const body = `(function (vi, jest) {\n${hoisted.map(({ st }) => st.getText(sf)).join('\n')}\nreturn [${mocks.map((e) => e.arguments[1].getText(sf)).join(',\n')}];\n})`;
  const js = ts.transpileModule(body, { fileName: 'lean-hoisted.ts', compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText.trim().replace(/;$/, '');
  // (lane m-mock-factory) only a file with a factory that reads an original or is async runs its factories the new way
  return { js, specs, targets, hoisted: hoisted.length, reads: reads.async || [...reads.values()].some((x) => x.size) ? reads : null };
}
// (lane m-mock-factory) the specifiers whose original a factory reads: its own (by the factory's parameter) and each
// literal of a MOCK_ORIGINAL call (`vi.importActual('<s>')`, `jest.requireActual('<s>')`); a computed one is not modelled
function originalsRead(factory, own) {
  const out = new Set(factory.parameters.length && MOCK_ORIGINAL.parameter ? [own] : []);
  const w = (n) => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && ts.isIdentifier(n.expression.expression) && mockRow(n.expression.expression.text) && Object.hasOwn(MOCK_ORIGINAL.calls, n.expression.name.text)) {
      const [a] = n.arguments;
      if (!a || !ts.isStringLiteralLike(a)) throw new Gap(`a module mock factory reading an original by a computed specifier (${own})`);
      out.add(a.text);
    }
    ts.forEachChild(n, w);
  };
  w(factory.body);
  return out;
}
// (lane hs-newunit-world) lean's preamble run in the unit's realm before its module loads, bounded as a test's call is
function runPreamble(statements, env, state, ms) {
  if (!env.ctx) throw new Gap('a preamble where the sandbox holds no context');
  const js = ts.transpileModule(`(function () {\n${statements.join('\n')}\n})`, { fileName: 'lean-preamble.ts', compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText.trim().replace(/;$/, '');
  try { const run = vm.runInContext(`(${js})`, env.ctx, { timeout: ms }); guardedCall(env, () => run(), ms); }
  catch (e) { if (e instanceof Gap) throw e; throw new Gap(`the file's preamble threw before its load (${String(e?.message ?? e).slice(0, 120)})`); }
  state.preambleRan = true;
}
// run the hoisted statements and the factories in the context's realm, bounded as a test's call is (guardedCall), and
// link each factory's object under its keys
function installPrMocks(pm, g, vi, state, modules, env, ms) {
  state.hoisted = { collect: true, values: [], at: 0 };
  let factories;
  try { if (!env.ctx) throw new Gap('module mocks where the sandbox holds no context'); const make = vm.runInContext(`(${pm.js})`, env.ctx, { timeout: ms }); factories = guardedCall(env, () => make(vi, vi), ms); }
  catch (e) { if (e instanceof Gap) throw e; throw new Gap(`the file's hoisted code threw before its load (${String(e?.message ?? e).slice(0, 120)})`); }
  finally { state.hoisted.collect = false; }
  state.mocked = new Map();
  if (pm.reads) { state.prFactories = factories; return; } // (lane m-mock-factory) the factories run later, before the file links (runPrFactories)
  pm.specs.forEach((spec, i) => {
    let value; try { value = guardedCall(env, () => factories[i](), ms); } catch (e) { if (e instanceof Gap) throw e; throw new Gap(`a module mock factory that throws (${spec}: ${String(e?.message ?? e).slice(0, 120)})`); }
    if (value && typeof value.then === 'function') { value.then(() => {}, () => {}); throw new Gap(`an async module mock factory (${spec})`); }
    if (value === null || (typeof value !== 'object' && typeof value !== 'function')) throw new Gap(`a module mock factory returning no module object (${spec})`);
    state.mocked.set(spec, value);
    for (const k of pm.targets.get(spec).keys) modules[k] = value;
  });
}
// (lane m-mock-factory, design/mock-original.md) the runner calls a module mock's factory at the mocked module's first
// import, hands it the module that import loads with no mock, awaits it and links its value for every importer. Here:
// each original a factory reads (pm.reads) is loaded first by the loader (`original`: what this load links for the
// specifier with no mock), then each factory runs in the unit's realm under the test's bound, its promise awaited within
// the same bound. Not trusted, so the file's tests are not modelled: a factory that throws, one that does not settle, one
// that asks the world itself (a request on the trace while it ran: the originals' own loads came before). A factory's
// value that holds every name of the original it read keeps the original's other names too (originalMember: a name an
// importer binds that the value lacks), as a spread of the real module would hold them
async function runPrFactories(pm, state, modules, env, ms, original) {
  const got = new Map();
  for (const s of new Set([...pm.reads.values()].flatMap((x) => [...x]))) {
    try { got.set(s, await original(s)); }
    catch (e) { if (e instanceof Gap) throw e; throw new Gap(`the original of a mocked module did not load (${s}: ${String(e?.message ?? e).slice(0, 120)})`); }
  }
  state.actual = (s) => { if (!got.has(s)) throw new Gap(`an original no factory names (${s})`); return got.get(s).value; };
  state.originalMembers = new Map();
  for (const [i, spec] of pm.specs.entries()) {
    const at = env.trace.length;
    let value;
    try { value = guardedCall(env, () => state.prFactories[i](() => Promise.resolve(state.actual(spec))), ms); }
    catch (e) { if (e instanceof Gap) throw e; throw new Gap(`a module mock factory that throws (${spec}: ${String(e?.message ?? e).slice(0, 120)})`); }
    if (value && typeof value.then === 'function') {
      let timer; const p = value; p.then(() => {}, () => {});
      const late = new Promise((_, rej) => { timer = setTimeout(() => rej(UNSETTLED), ms); });
      try { value = await Promise.race([p, late]); }
      catch (e) { if (e === UNSETTLED) throw new Gap(`a module mock factory that does not settle (${spec})`); if (e instanceof Gap) throw e; throw new Gap(`a module mock factory that throws (${spec}: ${String(e?.message ?? e).slice(0, 120)})`); }
      finally { clearTimeout(timer); }
    }
    if (env.trace.length > at) { const r = env.trace[at]; throw new Gap(`a module mock factory that asks the world (${spec}: ${r?.op ?? '?'} ${r?.path ?? '?'})`); }
    if (value === null || (typeof value !== 'object' && typeof value !== 'function')) throw new Gap(`a module mock factory returning no module object (${spec})`);
    state.mocked.set(spec, value);
    const o = got.get(spec);
    const whole = o && Object.keys(o.value).every((k) => k in value);
    for (const k of pm.targets.get(spec).keys) { modules[k] = value; if (whole) state.originalMembers.set(k, o.member); }
  }
}
const UNSETTLED = Symbol('lean.unsettled');

// (lane hs-pr-test-mocks) the runners' mock objects, `vitest-mock-extended` and `jest-mock-extended` (one API; restated from
// vitest-mock-extended 3.1.0 lib/index.cjs): `mock(impl = {}, opts)` is a proxy over `impl` whose member read the object
// does not hold makes, holds and answers a spy (`calledWithFn`), `then` and the library's own marks excepted (so a mock
// is no thenable); `mockDeep` makes each such member a mock of its own too; `fn.calledWith(...args)` answers the calls
// whose arguments meet `args` (a matcher's `asymmetricMatch`, else identity) with a spy of their own, the latest given
// first, the rest with the fallback; the matchers (`any()`, `anyString()`, …, `captor()`) are asymmetric matchers the
// runner model's equality reads too; `mockClear` / `mockReset` walk the mock's spies. A test that names this API had
// lean's package fake for it (a handle whose `.mockResolvedValue` is no spy's, n8n#41890). LEAN_BREAK=hs-pr-test-mocks-extended:
// the package is lean's fake, as before
function mockExtended(vi) {
  const MATCH = Symbol('lean.matcher');
  const matcher = (test, d) => ({ [MATCH]: true, [ASYM]: test, asymmetricMatch: test, toString: () => d, toAsymmetricMatcher: () => d });
  const matches = (m, v) => (m && (m[MATCH] || typeof m.asymmetricMatch === 'function') ? !!m.asymmetricMatch(v) : v === m);
  const calledWithFn = ({ fallbackMockImplementation: fallback } = {}) => {
    const fn = vi.fn(fallback); let stack = [];
    const check = (args) => { const hit = stack.find((s) => s.args.every((m, i) => matches(m, args[i]))); return hit ? hit.fn(...args) : fallback ? fallback(...args) : undefined; };
    fn.calledWith = (...args) => { const f2 = vi.fn(fallback), impl = fn.getMockImplementation(); if (!impl || impl === fallback) { fn.mockImplementation((...a) => check(a)); stack = []; } stack.unshift({ args, fn: f2 }); return f2; };
    return fn;
  };
  const handler = (opts) => ({
    ownKeys: (o) => Reflect.ownKeys(o),
    set: (o, p, v) => { o[p] = v; return true; },
    get: (o, p) => {
      if (!(p in o)) {
        if (p === '_isMockObject' || p === '_isMockFunction' || p === 'then' || typeof p === 'symbol') return undefined; // a symbol is the model's own read (a spy's mark, an asymmetric matcher's)
        if (opts?.useActualToJSON && p === 'toJSON') return JSON.stringify(o);
        const fn = calledWithFn({ fallbackMockImplementation: opts?.fallbackMockImplementation });
        if (opts?.deep && p !== 'calls') { o[p] = new Proxy(fn, handler(opts)); o[p]._isMockObject = true; } else o[p] = fn;
      }
      if (o instanceof Date && typeof o[p] === 'function') return o[p].bind(o);
      return o[p];
    },
  });
  const override = (obj, opts) => { const proxy = new Proxy(obj, handler(opts)); for (const name of Object.keys(obj)) proxy[name] = typeof obj[name] === 'object' && obj[name] !== null ? override(obj[name], opts) : obj[name]; return proxy; };
  const mock = (impl = {}, opts) => { impl._isMockObject = true; return override(impl, opts); };
  const walk = (m, how) => { for (const k of Object.keys(m)) { const v = m[k]; if (v === null || v === undefined) continue; if (v._isMockObject) walk(v, how); if (v._isMockFunction && how in v) v[how](); } if (!m._isMockObject) return m[how](); };
  const captor = () => { const c = { values: [], value: undefined, [MATCH]: true, toString: () => 'captor' }; c.asymmetricMatch = (v) => { c.value = v; c.values.push(v); return true; }; c[ASYM] = c.asymmetricMatch; return c; };
  const api = {
    mock, mockDeep: (a, b) => { const [opts, impl] = a && typeof a === 'object' && (typeof a.fallbackMockImplementation === 'function' || a.funcPropSupport === true) ? [a, b] : [{}, a]; return mock(impl, { deep: true, fallbackMockImplementation: opts.fallbackMockImplementation }); },
    mockFn: () => calledWithFn(), calledWithFn, mockClear: (m) => walk(m, 'mockClear'), mockReset: (m) => walk(m, 'mockReset'), mocked: (x) => x, mockedFn: (x) => x, captor,
    any: () => matcher(() => true, 'any()'), anyBoolean: () => matcher((v) => typeof v === 'boolean', 'anyBoolean()'), anyNumber: () => matcher((v) => typeof v === 'number' && !Number.isNaN(v), 'anyNumber()'),
    anyString: () => matcher((v) => typeof v === 'string', 'anyString()'), anyFunction: () => matcher((v) => typeof v === 'function', 'anyFunction()'), anySymbol: () => matcher((v) => typeof v === 'symbol', 'anySymbol()'),
    anyObject: () => matcher((v) => typeof v === 'object' && v !== null, 'anyObject()'), anyArray: () => matcher((v) => Array.isArray(v), 'anyArray()'), anyMap: () => matcher((v) => v instanceof Map, 'anyMap()'), anySet: () => matcher((v) => v instanceof Set, 'anySet()'),
    isA: (C) => matcher((v) => v instanceof C, 'isA()'), arrayIncludes: (x) => matcher((v) => Array.isArray(v) && v.includes(x), 'arrayIncludes()'), setHas: (x) => matcher((v) => v instanceof Set && v.has(x), 'setHas()'), mapHas: (x) => matcher((v) => v instanceof Map && v.has(x), 'mapHas()'),
    objectContainsKey: (k) => matcher((v) => typeof v === 'object' && v !== null && v[k] !== undefined, 'objectContainsKey()'), objectContainsValue: (x) => matcher((v) => typeof v === 'object' && v !== null && Object.values(v).includes(x), 'objectContainsValue()'),
    notNull: () => matcher((v) => v !== null, 'notNull()'), notUndefined: () => matcher((v) => v !== undefined, 'notUndefined()'), notEmpty: () => matcher((v) => v !== null && v !== undefined && v !== '', 'notEmpty()'), matches: (f) => matcher(f, 'matches()'),
  };
  return new Proxy(api, { get: (t, k) => (typeof k === 'symbol' ? undefined : Object.hasOwn(t, k) ? t[k] : k === 'default' ? t : () => { throw new Gap(`${String(k)} of the runner's mock objects`); }) });
}

// (lane hs-runner-manifest, design/hs-runner-manifest.md) node:test's `mock`, the part lean's own proposed test writes
// (new-test.mjs stubsOf under node:test's module mocks): `mock.fn(original?, implementation?)`, whose context counts its calls
// (`callCount()`, `calls[k].arguments`, `.result`, `.error`, `.this`) and takes an implementation for the call at an index
// (`mockImplementationOnce(fn, onCall = callCount())`, consumed by that call), `resetCalls`, `mockImplementation`, `restore`;
// `mock.module(specifier, { namedExports, defaultExport } | { exports })` links the module the next import of that specifier
// (the runner's linker reads `modules` as it links); `mock.timers.enable({ apis: ['Date'], now = 0 })` fixes the clock (the
// model's fake Date) and `reset` gives it back; every other member is a feature not modelled
function nodeMock(vi, modules) {
  const made = [];
  const fn = (original, implementation) => {
    const first = typeof original === 'function' ? original : null; let base = typeof implementation === 'function' ? implementation : first;
    const once = new Map(), calls = [];
    const f = function (...args) {
      const k = calls.length, impl = once.has(k) ? once.get(k) : base; once.delete(k);
      const call = { arguments: args, this: this, result: undefined, error: undefined };
      // (lane hs-package-class, design/hs-package-class.md) a mock called with `new` constructs its implementation, as node's mock
      // does (Reflect.construct): an arrow function is no constructor, so a test that answers a construction with one fails
      // here as under node. LEAN_BREAK=hs-package-class: applied, as before
      try { call.result = impl ? (new.target && !broken('hs-package-class') ? Reflect.construct(impl, args, new.target) : Reflect.apply(impl, this, args)) : undefined; } catch (e) { call.error = e; calls.push(call); throw e; }
      calls.push(call); return call.result;
    };
    f.mock = { calls, callCount: () => calls.length, mockImplementation: (g) => { base = g; }, mockImplementationOnce: (g, onCall) => { once.set(onCall ?? calls.length, g); }, resetCalls: () => { calls.length = 0; }, restore: () => { base = first; once.clear(); } };
    Object.defineProperty(f, SPIED, { value: true }); made.push(f);
    return f;
  };
  const module = (spec, opts = {}) => {
    if (typeof spec !== 'string') throw new Gap('a module mock of a specifier that is no string');
    const named = opts.exports ? Object.fromEntries(Object.entries(opts.exports).filter(([k]) => k !== 'default')) : { ...(opts.namedExports ?? {}) };
    const dflt = opts.exports ? opts.exports.default : opts.defaultExport;
    // a builtin is a CommonJS module: its named exports are defined onto the default, which must be an object (Node's own check)
    if (isBuiltin(spec) && Object.keys(named).length && (dflt === null || typeof dflt !== 'object')) throw new Failure('Cannot create mock because named exports cannot be applied to the provided default export.');
    const was = Object.getOwnPropertyDescriptor(modules, spec);
    modules[spec] = { ...named, default: dflt };
    return { restore: () => { if (was) Object.defineProperty(modules, spec, was); else delete modules[spec]; } };
  };
  const timers = {
    enable: (o = {}) => { const apis = o.apis ?? ['setInterval', 'setTimeout', 'setImmediate', 'Date']; if (apis.some((a) => a !== 'Date')) throw new Gap(`mock.timers.enable of ${apis.filter((a) => a !== 'Date').join(', ')}`); vi.useFakeTimers({ now: o.now ?? 0 }); vi.setSystemTime(o.now ?? 0); },
    reset: () => { vi.useRealTimers(); },
  };
  const api = { fn, module, timers: new Proxy(timers, { get: (t, k) => (typeof k === 'symbol' ? undefined : Object.hasOwn(t, k) ? t[k] : () => { throw new Gap(`mock.timers.${String(k)}`); }) }), reset: () => { for (const f of made) { f.mock.resetCalls(); f.mock.restore(); } }, restoreAll: () => { for (const f of made) f.mock.restore(); } };
  return new Proxy(api, { get: (t, k) => (typeof k === 'symbol' ? undefined : Object.hasOwn(t, k) ? t[k] : () => { throw new Gap(`mock.${String(k)}`); }) });
}

// (lane hs-writer-timers) a class of lean's sandbox whose static member its fake answers (AbortSignal.timeout on lean's clock,
// fakes/web/abort.mjs) takes a member the test assigns, as Node's own class does: a spy of `AbortSignal.timeout` replaces it
// for the unit too, and its restore puts lean's back. LEAN_BREAK=hs-writer-timers: the fake's member answers whatever is set
function settableStatics(g, name) {
  const C = g?.[name]; if (broken('hs-writer-timers') || typeof C !== 'function') return;
  const own = new Map();
  try { g[name] = new Proxy(C, { get: (t, p, r) => (own.has(p) ? own.get(p) : Reflect.get(t, p, r)), set: (t, p, v) => { own.set(p, v); return true; } }); } catch { /* a global the context does not let us replace: as before */ }
}
// the registration API: describe blocks run at load, tests and hooks are collected in their scope
// (lane r3-runner-globals, design/runner-globals.md) the globals of the test runner the file's package declares, beyond the
// names every dialect shares (describe, it, test, expect, the hooks): QUnit's `QUnit` object; mocha's TDD and BDD
// aliases (context, specify, suite, setup, teardown, suiteSetup, suiteTeardown, xit, xdescribe, xcontext, xspecify);
// jasmine's (fdescribe, fit, xdescribe, xit, spyOn, fail, pending, jasmine.createSpy). A runner is declared by a
// dependency or a script of a package.json from the file's folder up to the repository's root. A name a runner does
// not give stays unbound, as under that runner. LEAN_BREAK=runner-globals: the shared names alone, as before
// (lane m-reach) a runner is declared by its row's `packages` and `scriptWord` (exec/runner-table.mjs)
const declaredBy = () => runnersWith('packages');
function declaredDialects(file) {
  const out = new Set();
  for (let d = path.dirname(path.resolve(file)), i = 0; i < 24; i++) {
    let pj = null; try { pj = JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')); } catch { pj = null; }
    if (pj) {
      const deps = Object.keys({ ...(pj.dependencies ?? {}), ...(pj.devDependencies ?? {}), ...(pj.peerDependencies ?? {}) });
      const scripts = Object.values(pj.scripts ?? {}).filter((x) => typeof x === 'string').join(' ');
      for (const [k, row] of declaredBy()) if (deps.some((n) => row.packages.test(n)) || row.scriptWord.test(scripts)) out.add(k);
    }
    if (fs.existsSync(path.join(d, '.git'))) break;
    const up = path.dirname(d); if (up === d) break; d = up;
  }
  return out;
}
// (lane r3-entry) the globals a test file's evaluation reads, for a unit of it that is no runner block (a helper its tests
// call): the runner model's names and the declared dialect's, over a runner whose registrations run nothing
// (design/vitest-throw-message.md) the runner model's expect under a runner's reading, for the model's own tests
export function expectUnder(runnerKind) { return makeExpect({ tests: [], assertions: 0, global: null, mocked: null, waits: [], runnerKind }); }
export function runnerGlobalsFor(file) { const runner = makeRunner({ tests: [], assertions: 0, global: null, mocked: null, waits: [], runnerKind: null }, false, false); return { ...runner.api, ...dialectGlobals(file, runner) }; }
export function collectedByEntry(file) { return !!entryCollected(path.resolve(file)); }
function dialectGlobals(file, runner) {
  if (broken('runner-globals')) return {};
  const ds = declaredDialects(file); for (const x of entryCollected(path.resolve(file))?.dialects ?? []) ds.add(x); // (lane r3-entry) a page that loads a runner declares its dialect
  const a = runner.api, out = {};
  const skip = (f) => (f && typeof f.skip === 'function' ? f.skip : f), only = (f) => (f && typeof f.only === 'function' ? f.only : f);
  for (const [k, row] of runnersWith('globals')) if (ds.has(k)) Object.assign(out, row.globals(a, runner, { skip, only })); // (lane m-reach) each declared runner's row, in the table's order


  return out;
}
function makeRunner(state, mocks = false, pr = false) {
  const root = { name: null, parent: null, hooks: { beforeAll: [], beforeEach: [], afterEach: [], afterAll: [] }, ran: false };
  let scope = root;
  const fullName = (s, name) => { const parts = []; for (let x = s; x && x.name !== null; x = x.parent) parts.unshift(x.name); return [...parts, name].join(' > '); };
  const format = (name, row, i) => { const args = Array.isArray(row) ? row : [row]; let k = 0; let out = String(name).replace(/%[sdifjop#%]/g, (m) => (m === '%%' ? '%' : m === '%#' ? String(i) : show(args[k++]).replace(/^"|"$/g, ''))); if (row && typeof row === 'object' && !Array.isArray(row)) out = out.replace(/\$([\w.]+)/g, (m, key) => show(key.split('.').reduce((o, p) => o?.[p], row)).replace(/^"|"$/g, '')); return out; };
  // (lane hs-eval-units) each registration's own name and its order among its scope's registrations of the same kind and
  // name (`k`), as runnerBlock reads a unit's steps off the source
  const order = (s, kind, name) => { const key = `${kind}\0${name}`; s.counts ??= new Map(); const k = (s.counts.get(key) ?? 0) + 1; s.counts.set(key, k); return k; };
  // (lane hs-eval-units) and the world its file asked since the registration before it (a test registered or skipped on
  // what `process.env` answered): a registration that rests on lean's world is no reading of the file's own run
  const asked = () => { const tr = state.env?.trace; if (!tr) return null; const from = Math.min(state.registeredAt ?? 0, tr.length); state.registeredAt = tr.length; const xs = tr.slice(from).map(({ op, path: p }) => `${op} ${p}`); return xs.length ? [...new Set(xs)].slice(0, 6) : null; };
  const add = (name, fn, opts = {}) => { const world = asked(); state.tests.push({ name: fullName(scope, String(name)), own: String(name), k: order(scope, 'test', String(name)), fn, scope, ...(world ? { registeredOn: world } : {}), ...opts }); };
  const each = (register) => (table) => (name, fn) => { if (!Array.isArray(table)) throw new Gap('a tagged-template .each table'); table.forEach((row, i) => register(format(name, row, i), Object.assign(function () { return fn.apply(this, Array.isArray(row) ? row : [row]); }, { source: fn }))); }; // a row's test is read by the text of the callback it runs
  // (lane hs-eval-units) vitest's options form, `test(name, { timeout, skip, todo, … }, fn)`: the callback is the third
  // argument, `skip`/`todo` mark it so, any other option (a timeout, retries, meta) changes nothing the model reads;
  // `test(name, fn, timeout)` as before. LEAN_BREAK=hs-eval-units-options: an options object is not modelled, as before
  const optioned = (fn, more) => (fn && typeof fn === 'object' && !Array.isArray(fn) && !broken('hs-eval-units-options') ? { opts: fn, fn: more } : { opts: null, fn });
  const test = (name, a, b) => { const { opts, fn } = optioned(a, b); if (typeof fn !== 'function') { if (a && typeof a === 'object') throw new Gap('test options'); add(name, null, { skipped: 'todo' }); return; } if (opts?.skip || opts?.todo) { add(name, null, { skipped: opts.todo ? 'todo' : 'skip' }); return; } if (opts?.fails) throw new Gap('test.fails'); add(name, fn); };
  test.skip = (name) => add(name, null, { skipped: 'skip' }); test.todo = (name) => add(name, null, { skipped: 'todo' });
  test.only = test; test.concurrent = test; test.sequential = test;
  test.each = each(test); test.skip.each = () => (name) => add(name, null, { skipped: 'skip' }); test.only.each = test.each;
  test.skipIf = (c) => (c ? test.skip : test); test.runIf = (c) => (c ? test : test.skip);
  test.fails = () => { throw new Gap('test.fails'); };
  const describe = (name, a, b) => { const { opts, fn } = optioned(a, b); if (opts?.skip || opts?.todo) { order(scope, 'suite', String(name)); return; } if (typeof fn !== 'function') { if (fn && typeof fn === 'object') throw new Gap('describe options'); return; } const s = { name: String(name), k: order(scope, 'suite', String(name)), parent: scope, hooks: { beforeAll: [], beforeEach: [], afterEach: [], afterAll: [] }, ran: false }; const was = scope; scope = s; if (state.env?.trace) state.registeredAt = state.env.trace.length; try { const r = fn(); if (r && typeof r.then === 'function') throw new Gap('an async describe body'); } finally { scope = was; } };
  describe.skip = (name) => { order(scope, 'suite', String(name)); }; describe.only = describe; describe.concurrent = describe; describe.sequential = describe; describe.todo = () => {};
  describe.each = each(describe); describe.skipIf = (c) => (c ? describe.skip : describe); describe.runIf = (c) => (c ? describe : describe.skip);
  const hook = (kind) => (fn) => { scope.hooks[kind].push(fn); };
  const spies = { fn: makeSpy, isMockFunction: spied }; // (lane w9am) the spy; every other member is a feature not modelled
  const vi = mocks ? makeMocks(state, pr) : new Proxy(spies, { get: (t, k) => (typeof k === 'symbol' ? undefined : Object.hasOwn(t, k) ? t[k] : () => { throw new Gap(`vi.${String(k)}`); }) }); // (lane w9al) lean's own test: the mock API too
  const expect = makeExpect(state), assert = makeAssert(state);
  // (lane w9cz) the QUnit dialect, the part tests read: a module is a describe whose callback takes the hooks object, a
  // test's callback takes the assert object (makeQAssert), hooks may be given on the module's options; the runner
  // waits for every done function `assert.async()` handed out (state.waits) within the test's bound
  const qassert = makeQAssert(state);
  const withAssert = (fn) => Object.assign(function () { return fn.call(this, qassert); }, { source: fn }); // the callback is read by the text of the function it runs
  const qtest = (name, fn) => { if (typeof fn !== 'function') { add(name, null, { skipped: 'todo' }); return; } add(name, withAssert(fn)); };
  qtest.skip = (name) => add(name, null, { skipped: 'skip' }); qtest.todo = (name) => add(name, null, { skipped: 'todo' }); qtest.only = qtest;
  qtest.each = (name, table, fn) => { if (!Array.isArray(table)) throw new Gap('a QUnit test.each table'); table.forEach((row, i) => qtest(`${name} [${i}]`, function (a) { return fn.call(this, a, row); })); };
  const qhooks = () => ({ before: (h) => hook('beforeAll')(withAssert(h)), after: (h) => hook('afterAll')(withAssert(h)), beforeEach: (h) => hook('beforeEach')(withAssert(h)), afterEach: (h) => hook('afterEach')(withAssert(h)) });
  const qmodule = (name, a, b) => { const fn = typeof a === 'function' ? a : typeof b === 'function' ? b : null, opts = a && typeof a === 'object' ? a : null; describe(name, () => { const h = qhooks(); for (const k of ['before', 'after', 'beforeEach', 'afterEach']) if (typeof opts?.[k] === 'function') h[k](opts[k]); if (fn) { const r = fn(h); if (r && typeof r.then === 'function') throw new Gap('an async module body'); } }); };
  qmodule.skip = () => {}; qmodule.todo = () => {}; qmodule.only = qmodule;
  const QUnit = { module: qmodule, test: qtest, skip: qtest.skip, todo: qtest.todo, only: qtest, assert: qassert, config: { autostart: true }, begin: () => {}, done: () => {}, log: () => {}, testStart: () => {}, testDone: () => {}, moduleStart: () => {}, moduleDone: () => {}, on: () => {}, start: () => {}, extend: (a, b) => Object.assign(a, b) };
  const api = { describe, it: test, test, expect, assert, beforeAll: hook('beforeAll'), afterAll: hook('afterAll'), beforeEach: hook('beforeEach'), afterEach: hook('afterEach'), before: hook('beforeAll'), after: hook('afterAll'), vi, jest: vi, suite: describe, QUnit };
  const modules = {};
  for (const m of ['vitest', '@jest/globals', 'bun:test']) modules[m] = api;
  // (the lead, design/runner-surface.md) two names the real runners state beside these: vitest's `vitest` is its `vi`
  // object under a second name, bun:test's `mock(fn)` makes a mock function as `jest.fn(fn)` does (its other members are
  // not modelled). LEAN_BREAK=runner-surface: neither, as before
  if (!broken('runner-surface')) { modules.vitest = { ...api, vitest: vi }; modules['bun:test'] = { ...api, mock: new Proxy(function mock(impl) { return vi.fn(impl); }, { get: (t, k, r) => (typeof k === 'symbol' || Object.hasOwn(t, k) || k in Function.prototype ? Reflect.get(t, k, r) : () => { throw new Gap(`mock.${String(k)}`); }) }) }; }
  // a name an importer binds that a stand-in module does not state (a runner's module, a test's module mock): the import
  // links, and the name's use states the gap, as the runners fail a missing name where it is read and never at the link.
  // LEAN_BREAK=runner-surface-unstated: the link fails (`does not provide an export named`), as before
  const gapMember = (what) => new Proxy(function () {}, { apply() { throw new Gap(what); }, construct() { throw new Gap(what); }, get(t, k, r) { if (typeof k === 'symbol' || k === 'then' || Object.hasOwn(t, k)) return Reflect.get(t, k, r); throw new Gap(what); } });
  const unstated = broken('runner-surface-unstated') ? null : (spec, name) => gapMember(RUNNER_MODULES.has(spec) ? `${spec}: ${name}` : `the name ${name} of the stand-in for '${spec}'`);
  modules['node:test'] = { ...api, default: test, ...(mocks && !broken('hs-runner-manifest-mocks') ? { mock: nodeMock(vi, modules) } : {}) };
  for (const m of ['node:assert', 'assert', 'node:assert/strict', 'assert/strict']) modules[m] = { ...assert, default: assert };
  modules.qunit = { ...QUnit, default: QUnit };
  if (pr && !broken('hs-pr-test-mocks-extended')) { const x = mockExtended(vi); for (const m of PACKAGE_MODELS.mockExtended) modules[m] = x; } // (lane hs-pr-test-mocks) the runners' mock objects
  return { api, modules, root, unstated };
}

// the test files' tests that name the unit: the file imports the unit's binding from the candidate (a named import, the
// default when the unit is the default export, or a namespace's member); a test names it when its body, a hook of a
// describe around it, or a top-level helper of the file such a body names, names it (the helpers to a fixed point)
// (lane w9bg) a side-effect import of the candidate's file selects the unit too: a script exports nothing, and its body,
// which runs the unit, runs when the file is imported; a static `import './x'` runs it for every test of the file, a
// dynamic `import('./x')` for the tests whose body (or hook) holds it. LEAN_BREAK=new-test-script: neither selects
function selection(testFile, text, candidates, unit, options, proposed = false) { // `proposed` (lane hs-newunit-world): lean's own test text
  const sf = ts.createSourceFile(testFile, text, ts.ScriptTarget.Latest, true);
  const exportName = unit.includes('.') ? unit.split('.')[0] : unit;
  const names = new Set(), dynamic = new Set(); let all = false;
  const isCandidate = (spec) => {
    const found = ts.resolveModuleName(spec, testFile, options ?? {}, ts.sys).resolvedModule?.resolvedFileName;
    if (found) return candidates.includes(path.resolve(found));
    if (!spec.startsWith('.')) return false;
    const at = path.resolve(path.dirname(testFile), spec); // a script TypeScript does not resolve (an .mjs, a .js without allowJs): the file itself, or the file with its own extension
    return candidates.some((c) => c === at || c === `${at}${path.extname(c)}`);
  };
  if (!broken('new-test-script')) {
    for (const st of sf.statements) if (ts.isImportDeclaration(st) && !st.importClause && ts.isStringLiteral(st.moduleSpecifier) && isCandidate(st.moduleSpecifier.text)) all = true;
    const w = (n) => { if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && n.arguments.length && ts.isStringLiteralLike(n.arguments[0]) && isCandidate(n.arguments[0].text)) dynamic.add(n.arguments[0].text); ts.forEachChild(n, w); };
    w(sf);
  }
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !st.importClause || st.importClause.isTypeOnly || !ts.isStringLiteral(st.moduleSpecifier)) continue;
    if (!isCandidate(st.moduleSpecifier.text)) continue;
    const nb = st.importClause.namedBindings;
    if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) if ((el.propertyName ?? el.name).text === exportName && !el.isTypeOnly) names.add(el.name.text);
    if (nb && ts.isNamespaceImport(nb)) names.add(nb.name.text);
    if (st.importClause.name) names.add(st.importClause.name.text); // a default import: the candidate's default may be the unit; naming it is over-approximated, never under
  }
  // (lane hs-runner-manifest) a top-level `const { unit, x: y } = await import('<candidate>')` (a test that imports the unit
  // after its module mocks) binds the unit as a static import does. LEAN_BREAK=hs-runner-manifest-mocks: not read
  if (!broken('hs-runner-manifest-mocks')) for (const st of sf.statements) {
    if (!ts.isVariableStatement(st)) continue;
    for (const d of st.declarationList.declarations) {
      // (lane hs-newunit-world) lean's jest test requires the unit after its load's world is set (new-test.mjs jestRequire)
      const required = proposed && !broken('hs-newunit-world-load-globals') && d.initializer && ts.isCallExpression(d.initializer) && ts.isIdentifier(d.initializer.expression) && d.initializer.expression.text === 'require' ? d.initializer : null;
      const init = required ?? (d.initializer && ts.isAwaitExpression(d.initializer) ? d.initializer.expression : null);
      if (!init || !ts.isCallExpression(init) || (init !== required && init.expression.kind !== ts.SyntaxKind.ImportKeyword) || !init.arguments.length || !ts.isStringLiteralLike(init.arguments[0]) || !isCandidate(init.arguments[0].text)) continue;
      if (ts.isIdentifier(d.name)) names.add(d.name.text);
      else if (ts.isObjectBindingPattern(d.name)) for (const el of d.name.elements) { const key = el.propertyName ?? el.name; if (ts.isIdentifier(el.name) && (ts.isIdentifier(key) || ts.isStringLiteralLike(key)) && (key.text === exportName || key.text === 'default')) names.add(el.name.text); }
    }
  }
  if (!names.size && !all && !dynamic.size) return null;
  const mentions = (node, set) => { let hit = false; const w = (n) => { if (hit) return; if (ts.isIdentifier(n) && set.has(n.text) && !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)) hit = true; else ts.forEachChild(n, w); }; w(node); return hit; };
  const helpers = new Map();
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name) helpers.set(st.name.text, st);
    if (ts.isVariableStatement(st)) for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) helpers.set(d.name.text, d.initializer);
    if (ts.isClassDeclaration(st) && st.name) helpers.set(st.name.text, st);
  }
  for (let grew = true; grew;) { grew = false; for (const [name, node] of helpers) if (!names.has(name) && mentions(node, names)) { names.add(name); grew = true; } }
  return { names, all, dynamic: [...dynamic], mock: MOCKS.exec(text)?.[0] ?? null };
}
// whether a test's callback imports the candidate dynamically (selection `dynamic`)
const importsIn = (fn, specs) => { if (!specs.length) return false; let src; try { src = Function.prototype.toString.call(fn.source ?? fn); } catch { return true; } return specs.some((s) => new RegExp(`\\bimport\\(\\s*(['"\`])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\1\\s*\\)`).test(src)); };
// a ReferenceError naming a global Node holds: the sandbox lacks it (new-unit.mjs platformGap, the same reading)
const platformGlobal = (e) => { if (broken('platform-gap')) return null; try { const m = e && e.name === 'ReferenceError' && /^([A-Za-z_$][\w$]*) is not defined$/.exec(String(e.message)); return m && m[1] in globalThis ? m[1] : null; } catch { return null; } };
const namesIn = (fn, names) => { let src; try { src = Function.prototype.toString.call(fn.source ?? fn); } catch { return true; } return [...names].some((n) => new RegExp(`(?<![\\w$.])${n.replace(/\$/g, '\\$')}(?![\\w$])`).test(src)); };

// (lane hs-literal-redraw) a failed assertion's place among the test's assertions and the value its run gave, rendered by
// value (fake.mjs render: a value of lean's world stays a `$fake`, a function a `$fn` handle)
const failedAt = (e) => { if (!(e instanceof Failure) || !Number.isInteger(e.index)) return {}; let actual; try { actual = Object.hasOwn(e, 'actual') ? { actual: render(e.actual) } : {}; } catch { actual = {}; } return { index: e.index, ...actual }; };
// (lane p-pr-tests, design/pr-quiet-faults.md) a pull request's own test file runs as the repository's runner runs it, where
// the package is installed and works: lean draws no seeded fault on its calls into a fake (the fault is the input search's
// probe of the program's error paths, never what the runner meets), so a test's set-up through a lacking package does not
// end before the unit. Each call is still on the test's trace: a test that fails after one is the world's, as before; no
// failure becomes a fact by this. LEAN_BREAK=pr-quiet-faults: faults drawn on the PR's tests' calls, as before
const quietPrFaults = (env, pr) => { if (pr && !broken('pr-quiet-faults')) env.quietFaults = true; };
// run every test file's tests in their order (a file's tests share its module state, as the runners run them), report
// the ones that name the unit
// (lane w9cz, exec/observed.mjs) `observe`: { slot, api } runs the files as an observation of the unit's calls: every test
// of a file whose imports reach the unit runs (a call through a helper is a call), the recorder is the context's global
// `slot`, the file's stubs run as the runner runs them, and no test is judged (no `new:test` record: the observation
// reads values, never outcomes). LEAN_BREAK=w9cz-observed-stubs: a file that stubs a module, a global or the clock is
// not modelled under the observation either, as it is not for the PR-test records
// `runnerKind` (lane w9cs3): the runner whose reading of a matcher differs where the runners differ (vitest reads
// `toThrow("")` as an empty message, vitest#6618; jest as any message); null: jest's reading, as before
// `reach` (lane hs-literal-redraw): the unit's statement keys (new-unit.mjs newUnitProbes): each outcome then names the
// statements the test's run completed (`reached`), read from the candidate's probes, which record into the run's
// `env.siteState.hits` while it is a Set: one set per test, from its hooks to its end
export async function runTests({ candidate, aliases = [], unit, testFiles, texts = null, ms = 2000, seed = 1, load, graphWorld, options, mocks = false, observe = null, runnerKind = null, block = null, named = null, reach = null, stop = null, exact = false }) { // (lane m-speed, design/observed-share.md) stop: read before each test case, a reason ends the file there
  const records = [], summary = { files: 0, selected: 0, passed: 0, failed: 0, notModelled: 0, world: 0, unsettled: 0, skipped: 0, tests: 0 };
  const ran = []; // (lane hs-eval-units) the block's tests, each with its outcome, in the order the runner ran them
  // (lane hs-writer-route-fallback) every selected test with its outcome, in run order: the writer's self-check drops the
  // case whose test did not pass, not the text (new-test.mjs writeNewTest)
  let loadWorld;
  const outcomes = [];
  const cover = (file, reason, tests) => records.push({ kind: 'new:coverage', phase: 'test', file: path.basename(file), reason, ...(tests ? { tests } : {}) });
  for (const file of testFiles) {
    let text; try { text = texts?.get(file) ?? (await import('node:fs')).readFileSync(file, 'utf8'); } catch (e) { cover(file, `unreadable: ${e.message}`); continue; }
    if (texts?.has(file)) setVirtual(file, text); // a proposed test (new-test.mjs): its module compiles from its text
    // (lane hs-eval-units) the unit is a block of the file's own tests: the tests it registers are the ones read
    const own = block && path.resolve(file) === path.resolve(candidate);
    const sel = own ? { names: new Set(), all: false, dynamic: [], mock: MOCKS.exec(text)?.[0] ?? null } : selection(file, text, [candidate, ...aliases], unit, options, !!texts?.has(file)) ?? (observe ? { names: new Set(), all: true, dynamic: [], mock: MOCKS.exec(text)?.[0] ?? null } : null);
    if (!sel) continue; // the file does not import the unit
    if (observe) sel.all = true; // an observation: every test of the file
    summary.files++;
    // (m-reach, node-import-form) a runner that loads the test through node's own resolver (`exact`: new-test.mjs, from
    // environment.mjs wholeNames) finds a relative module only by the name written: a test lean wrote whose relative
    // specifier names no file as written does not load there, nor here. LEAN_BREAK=node-import-load: it loads, as before
    if (exact && texts?.has(file) && !broken('node-import-load')) { const miss = unwrittenSpec(file, text); if (miss) { cover(file, `the test file did not load: Error [ERR_MODULE_NOT_FOUND]: Cannot find module '${miss}' imported from ${file} (the runner's loader resolves a relative specifier only by the name written)`); summary.failed++; continue; } } // node reports a file that does not load as a failed test
    // (lane hs-pr-test-mocks, design/hs-pr-test-mocks.md) a PR's own test file runs under the runner's mock API too (`pr`):
    // what it replaces is restated (makeMocks, prMocks) or its tests are not modelled, named; the unit's own module mocked
    // stays refused. LEAN_BREAK=hs-pr-test-mocks: every PR test file that names the mock API is refused before it loads
    const pr = !mocks && !observe && !broken('hs-pr-test-mocks');
    if (sel.mock && ((!mocks && !pr) || (observe && broken('w9cz-observed-stubs')))) { cover(file, `the file replaces a module, a global or the clock (${sel.mock}): its tests are not the unit's behaviour alone`); summary.notModelled++; continue; }
    let pm = null;
    if (pr) {
      try { pm = prMocks(file, text, [candidate, ...aliases], options); }
      catch (e) {
        if (e instanceof OwnModule) { cover(file, `the file replaces a module, a global or the clock (vi.mock of the unit's own module ${e.spec}): its tests are not the unit's behaviour alone`); summary.notModelled++; continue; }
        if (e instanceof Gap) { cover(file, `not modelled: ${e.gap}`); summary.notModelled++; continue; }
        throw e;
      }
    }
    const state = { tests: [], assertions: 0, global: null, mocked: null, waits: [], runnerKind };
    const runner = makeRunner(state, mocks || pr, pr);
    const env = new Environment(seed * 7919 + 104729);
    quietPrFaults(env, pr);
    if (named) env.environmentNamed = named;
    if (block) state.env = env; // (lane hs-eval-units) the config that collects the file, which its environment is read from
    if (pr) state.envOf = env;
    if (observe) { observe.api.state.env = env; observe.api.state.test = null; }
    let loaded;
    try {
      if (mocks) { state.mocked = await mockModules(file, text, runner.api.vi, !!texts?.has(file)); for (const [spec, value] of state.mocked) runner.modules[spec] = value; }
      loaded = await load(file, env, { allow: new Set([file]), globals: { ...runner.api, ...dialectGlobals(file, runner), ...(observe ? { [observe.slot]: observe.api } : {}) }, modules: runner.modules, unstated: runner.unstated, ...(pm?.reads ? { beforeLink: ({ original }) => runPrFactories(pm, state, runner.modules, env, Math.max(ms * 5, 5000), original), originalMember: (spec) => state.originalMembers?.get(spec) ?? null } : {}), onContext: (g) => { state.global = g; if (mocks || pr) settableStatics(g, 'AbortSignal'); if (state.mocked?.preamble?.length) runPreamble(state.mocked.preamble, env, state, Math.max(ms * 5, 5000)); if (pm && (pm.specs.length || pm.hoisted)) installPrMocks(pm, g, runner.api.vi, state, runner.modules, env, Math.max(ms * 5, 5000)); }, onReset: (reset) => { state.resetModules = reset; } });
    }
    catch (e) { if (e instanceof Gap) { cover(file, `not modelled: ${e.gap}`); summary.notModelled++; continue; } cover(file, `the test file did not load: ${String(e?.message ?? e).slice(0, 200)}${MEASURE_SEARCH ? ` [at: ${String(e?.stack ?? '').split('\n').filter((l) => /^\s+at /.test(l) && !/[\\/]exec[\\/]|node:|[\\/]node_modules[\\/]typescript/.test(l)).slice(0, 3).map((l) => l.trim().slice(3, 170)).join(' | ')}]` : ''}`); continue; } // the frames with the measuring aid alone
    if (testFiles.length === 1 && !pr && loaded.loadWorld && !state.mocked?.size) loadWorld = loaded.loadWorld(candidate);
    const replaced = !pr ? [] : [...new Set([...text.matchAll(new RegExp(MOCKS.source, 'g'))].map((m) => m[0].replace(/\s+/g, '')).concat(/['"]((?:vitest|jest)-mock-extended)['"]/.exec(text)?.[1] ?? []))]; // (lane hs-pr-test-mocks) the runner API the file replaced through, the mock objects' package too
    if (pm) { const missed = [...pm.targets].find(([, t]) => t.file && loaded.graph?.includes(t.file) && (!loaded.originals?.includes(t.file) || loaded.metUnmocked?.includes(t.file))); if (missed) { cover(file, `not modelled: a module mock of ${missed[0]} that an importer of the graph does not meet (the module loaded as itself)`); summary.notModelled++; continue; } }
    // (lane hs-pr-test-mocks) the trace read as the runner's process holds it: a variable of `process.env` the run wrote
    // itself (the test's `vi.stubEnv` or assignment, the unit's own write, a hoisted callback's), or the test configuration
    // sets, is that value: its later read asks the world nothing; so does reading the env object itself (each member read is
    // its own entry). A variable never written is the shell's: its read is the world's, as before. A variable
    // `vi.unstubAllEnvs` gave back is the shell's again. LEAN_BREAK=hs-pr-test-mocks-env: every entry is the world's
    const envKnown = new Set(pr && env.environmentEnv ? env.environmentEnv.keys() : []);
    const envWorld = (trace) => {
      if (!pr || broken('hs-pr-test-mocks-env')) return trace;
      const out = [], events = state.envEvents ?? [];
      const forget = (i) => { for (const ev of events) if (ev.at === i) envKnown.delete(ev.forget); };
      trace.forEach((t, i) => {
        forget(i);
        const m = /^module:process\.env(?:\.([^.[]+))?$/.exec(t.path);
        if (m && !m[1] && t.op === 'get') return;
        if (m && m[1] && (t.op === 'set' || t.op === 'delete')) { envKnown.add(m[1]); return; }
        if (m && m[1] && (t.op === 'get' || t.op === 'has') && envKnown.has(m[1])) return;
        out.push(t);
      });
      for (const ev of events) if (ev.at >= trace.length) envKnown.delete(ev.forget);
      state.envEvents = [];
      return out;
    };
    const worldAtLoad = pr ? graphWorld({ ...loaded, loadTrace: envWorld(loaded.loadTrace ?? []) }) : graphWorld(loaded);
    let tainted = worldAtLoad.length ? worldAtLoad.slice(0, 3).join('; ') : null; // once the file's state holds a world value, every later result may rest on it
    const timeout = Math.max(ms * 5, 5000);
    const bounded = async (p) => { let timer, quiet = null; try { return await Promise.race([p, new Promise((_, no) => { const expire = () => no(Object.assign(new Error('unsettled'), { unsettled: true })); timer = setTimeout(expire, timeout); quiet = quietStop(() => { clearTimeout(timer); expire(); }); })]); } finally { clearTimeout(timer); quiet?.(); } }; // (lane hs-unit-load) the bound fires once nothing can settle the promise (exec/quiet.mjs)
    const call = async (fn) => {
      if (fn.length > 0) throw new Gap('a done callback');
      let r = guardedCall(env, () => fn(), timeout);
      if (r && typeof r.then === 'function') r = await bounded(r);
      if (state.waits.length) await bounded(Promise.all(state.waits.splice(0))); // (lane w9cz) the done functions a QUnit callback took (assert.async), each called
      return r;
    };
    const chain = (s) => { const out = []; for (let x = s; x; x = x.parent) out.unshift(x); return out; };
    const selected = [];
    let caseAt = 0;
    // (lane h34-ownacts, design/own-acts.md) what a test's own set-up hook does on a path it sets and puts back (the
    // writer's restatement of a load's read: a host member defined, or an environment variable set, before the import, and
    // restored after it) is the test's own act: its entries in that hook's run, on a path the hook writes twice (a write,
    // then the write that restores), are left out of what the test asked of the world. A request the code makes of a value
    // no hook sets, and a hook's write it never puts back, stay the world's. LEAN_BREAK=own-acts: every entry is asked, as before
    const ownActs = new Set(), WRITES = new Set(['set', 'define', 'delete']);
    // (lane h34-ownacts, design/host-output.md) a read or a call of a host object lean's host table names an output
    // (exec/world.mjs HOST_ROWS `stub: 'output'`: the console) is an effect every runner performs alike; its model answers
    // undefined and keeps no state a later test reads. It is no request of the world and taints no later test. A write to
    // it (a test's spy) and every other host value (an environment variable, a platform object) stay as they are.
    // LEAN_BREAK=host-output: every such entry is asked, as before
    const hostOutput = (e) => { if (broken('host-output') || (e.op !== 'get' && e.op !== 'call')) return false; const m = /^module:([A-Za-z_$][\w$]*)(?:\.[A-Za-z_$][\w$]*)?$/.exec(String(e.path)); return !!m && Object.hasOwn(HOST_ROWS, m[1]) && HOST_ROWS[m[1]]?.stub === 'output'; };
    const setUp = async (h) => {
      const from = env.trace.length;
      try { await call(h); } finally {
        if (!broken('own-acts')) {
          const writes = new Map(), made = env.trace.slice(from);
          for (const e of made) if (WRITES.has(e.op)) writes.set(e.path, (writes.get(e.path) ?? 0) + 1);
          for (const e of made) if ((writes.get(e.path) ?? 0) >= 2) ownActs.add(e);
        }
      }
    };
    for (const t of state.tests) {
      if (stop) { const why = stop(); if (why) { cover(file, why, state.tests.length - caseAt); break; } } // (lane m-speed) the cases left are not run
      caseAt++;
      const scopes = chain(t.scope);
      const named = own ? inBlock(t, block.steps) : !!t.fn && (sel.all || namesIn(t.fn, sel.names) || importsIn(t.fn, sel.dynamic) || scopes.some((s) => [...s.hooks.beforeAll, ...s.hooks.beforeEach, ...s.hooks.afterEach].some((h) => namesIn(h, sel.names) || importsIn(h, sel.dynamic))));
      if (named) summary.selected++;
      if (!t.fn) { if (named) { summary.skipped++; outcomes.push({ test: t.name, outcome: 'skipped' }); if (own) ran.push({ test: t.name, outcome: t.skipped ?? 'skip', ...(t.registeredOn ? { registeredOn: t.registeredOn } : {}) }); } continue; }
      env.trace.length = 0; env.pending.length = 0; judgedMade.clear(); ownActs.clear();
      if (observe) { observe.api.state.test = t.name; summary.tests++; }
      let outcome, after = false;
      const hitsWas = env.siteState?.hits ?? null; if (reach && env.siteState) env.siteState.hits = new Set(); // (lane hs-literal-redraw) the test's own statements
      try {
        for (const s of scopes) if (!s.ran) { s.ran = true; for (const h of s.hooks.beforeAll) await setUp(h); }
        for (const s of scopes) for (const h of s.hooks.beforeEach) await setUp(h);
        state.assertions = 0;
        await call(t.fn);
        after = true;
        for (const s of [...scopes].reverse()) for (const h of s.hooks.afterEach) await call(h);
        outcome = { passed: true };
      } catch (e) {
        if (e instanceof BudgetError || isTimeout(e) || e?.unsettled) outcome = { unsettled: true };
        else if (e instanceof Gap) outcome = { gap: e.gap };
        else if (platformGlobal(e)) outcome = { gap: `the global \`${platformGlobal(e)}\`, which Node holds and lean's sandbox does not` }; // lean's sandbox, not the code
        else outcome = { failed: e };
      }
      // (lane w9cs3) the runners run a test's afterEach hooks when it failed too (a hook undoes its stubs: vi.resetAllMocks),
      // so a failed test leaves the next one the state the runner leaves; the failure stands. LEAN_BREAK=new-test-world-stubs:
      // they run after a passing test only, as before
      if (!after && !broken('new-test-world-stubs') && (outcome.failed || outcome.gap)) for (const s of [...scopes].reverse()) for (const h of s.hooks.afterEach) { try { await call(h); } catch { /* the test's own failure is its outcome */ } }
      const reached = reach && env.siteState?.hits ? reach.filter((t) => env.siteState.hits.has(t)) : null; if (reach && env.siteState) env.siteState.hits = hitsWas;
      const asked = judgedAside(envWorld(env.trace), env.calls).filter((e) => !ownActs.has(e) && !hostOutput(e)); judgedMade.clear(); // (lane hs-pr-test-mocks) the test's entries the world answered
      const world = broken('closed-test') ? null : tainted ?? (asked.length ? asked.slice(0, 3).map(({ op, path: p }) => `${op} ${p}`).join('; ') : null);
      if (asked.length && !tainted) tainted = `an earlier test or hook reached the world (${asked[0].op} ${asked[0].path})`;
      if (!named) continue;
      outcomes.push({ test: t.name, file, outcome: world && !outcome.passed ? 'world' : outcome.passed ? 'passed' : outcome.unsettled ? 'unsettled' : outcome.gap ? 'not modelled' : 'failed', ...(outcome.passed ? {} : { why: world ? `the test reached the world (${world})` : outcome.gap ? `not modelled: ${outcome.gap}` : outcome.unsettled ? 'the test did not settle within its bound' : String(outcome.failed instanceof Failure ? outcome.failed.message : outcome.failed?.message ?? outcome.failed).slice(0, 200) }), ...failedAt(outcome.failed), ...(reached ? { reached } : {}) }); // (lane hs-literal-redraw) the failing assertion's place and actual value, the statements completed
      if (own) ran.push({ test: t.name, ...(t.registeredOn ? { registeredOn: t.registeredOn } : {}), outcome: world && !outcome.passed ? 'world' : outcome.passed ? 'passed' : outcome.unsettled ? 'unsettled' : outcome.gap ? 'not modelled' : 'failed', ...(world && !outcome.passed ? { world } : outcome.gap ? { gap: outcome.gap } : {}) });
      // (lane hs-own-location) a test that failed with entries on its trace (a hook's own reads among them: the beforeAll that
      // restates the env and imports the unit) is counted with the world, and its reason names the failure before the
      // entries, so a record's reason tells an assertion that failed from a run that asked. LEAN_BREAK=hs-own-location-world-failure:
      // the entries alone, as before
      if (world && !outcome.passed) { summary.world++; selected.push({ test: t.name, world, failed: outcome.failed && !broken('hs-own-location-world-failure') ? String(outcome.failed?.message ?? outcome.failed).slice(0, 160) : null }); continue; }
      if (outcome.passed) { summary.passed++; continue; }
      if (outcome.unsettled) { summary.unsettled++; selected.push({ test: t.name, unsettled: true }); continue; }
      if (outcome.gap) { summary.notModelled++; selected.push({ test: t.name, gap: outcome.gap }); continue; }
      summary.failed++;
      if (observe) continue; // an observation judges no test: the calls it made are its record
      const e = outcome.failed;
      records.push({ kind: 'new:test', file: path.basename(file), test: t.name, error: e instanceof Failure ? { assertion: e.message } : e && typeof e === 'object' && typeof e.message === 'string' ? { name: String(e.name ?? 'Error'), message: render(e.message.slice(0, 300)) } : render(e), claim: own ? 'this test, which the unit registers (a callback a test-runner call is handed), fails when its file runs under lean\'s runner model, the run asking nothing of the world' : 'this test, which the PR adds and which names the unit, fails when run against the candidate (under lean\'s runner model, the run asking nothing of the world)', ...(replaced.length ? { replaces: replaced } : {}) }); // (lane hs-pr-test-mocks) what the file replaced through the runner's API, each restated
    }
    const gaps = selected.filter((x) => x.gap), worlds = selected.filter((x) => x.world), unsettled = selected.filter((x) => x.unsettled);
    if (gaps.length) cover(file, `not modelled: ${[...new Set(gaps.map((x) => x.gap))].slice(0, 3).join(', ')}`, gaps.length);
    if (worlds.length) cover(file, `the test reached the world${worlds[0].failed ? ` and failed (${worlds[0].failed})` : ''}: ${worlds[0].world}`, worlds.length);
    if (state.resetDuringTest) loadWorld = undefined;
    if (unsettled.length) cover(file, 'the test did not settle within its bound', unsettled.length);
  }
  return { records, summary, outcomes, ...(loadWorld?.length ? { loadWorld } : {}), ...(block ? { block: ran } : {}) };
}
