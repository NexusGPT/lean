// Observed calls (lane w9cz, design/w9cz-inputs-from-observation.md): a unit's first inputs are the calls the repository's
// own tests make of it; the drawn inputs come second. Three parts, nothing here names a repository, a runner's product or
// a construct:
//   findTests    the test files whose imports reach the unit's module: a test file is one whose name or folder says so
//                (test, tests, spec, __tests__), under the nearest package folder above the module; an import is followed
//                by the repository's own resolution (common.mjs resolveFrom: relative paths, tsconfig `paths`, workspace
//                packages), through the files in between, as the runners' `related` rules follow them; plus the PR's own
//                changed tests
//   observeCalls the found files run under lean's runner model (new-tests.mjs runTests, observe mode) with the unit
//                wrapped: its binding in the module's own text is replaced by a Proxy (the module's text, with the wrap
//                appended, is the virtual text of the file for the run) that records each call's arguments by value, its
//                receiver, what it returned or threw and the world requests made during the call
//   reviveCall   a recorded call made into an input on one side: fresh objects of the same values in that side's
//                environment; a value no rendering holds by value (a function, a promise, a symbol, a value of lean's
//                world, a value cut by the depth or size bound) is a handle of the world, as a drawn input would hold
// The observation never judges a test (a failing assertion is not a record) and reads no declared type: the values the
// repository's own test passed are inputs. LEAN_BREAK=w9cz-observed: no test is found or run, every row as before
import fs from 'node:fs';
import path from 'node:path';
import { ts, loadProgramOptions, resolveFrom, topLevelFunctions } from '../common.mjs';
import { projectConfigOf } from '../project-config.mjs';
import { broken } from '../break.mjs';
import { fits } from './spec.mjs';

const SRC = /\.(?:[cm]?[jt]sx?)$/;
const DECL = /\.d\.ts$/;
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.next', 'out', 'vendor', 'third_party', 'deps', '.lean', '.lean-run']); // vendored code and build output: no test of the repository's own lives there
const TEST_NAME = /(?:^|[._-])(?:test|tests|spec|specs)(?:[._-]|$)/i;
const TEST_DIRS = new Set(['test', 'tests', '__tests__', 'spec', 'specs']);
const IMPORT = /(?:\bimport\b[^'"`;]*?\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bexport\b[^'"`;]*?\bfrom\s*|^\s*import\s*)(['"])([^'"\n]+)\1/gm;
export const SLOT = '__leanObserve'; // the global the wrapped module reads its recorder from
const MAX_FILES = 6000, MAX_DEPTH = 6, MAX_TEST_FILES = 12, CAPTURE_NODES = 4000, CAPTURE_DEPTH = 8, MAX_RECORDED = 400;

const isTestFile = (rel) => { const parts = rel.split('/'); const stem = parts.at(-1).replace(SRC, ''); return TEST_NAME.test(stem) || parts.slice(0, -1).some((d) => TEST_DIRS.has(d)); };
const stemOf = (file) => path.basename(file).replace(SRC, '');
const sameBytes = (a, b) => { try { return fs.readFileSync(a).equals(fs.readFileSync(b)); } catch { return false; } };

// every source file under a folder (bounded), by its absolute path
function walk(dir) {
  const out = [], todo = [dir];
  while (todo.length && out.length < MAX_FILES) {
    const cur = todo.pop();
    let entries; try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
    for (const e of entries.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name) && !e.name.startsWith('.')) todo.push(path.join(cur, e.name)); }
      else if (e.isFile() && SRC.test(e.name) && !DECL.test(e.name)) out.push(path.join(cur, e.name));
    }
  }
  return out;
}
// the compiler options a file's own project gives (as new-unit.mjs runNew reads them), or lean's projectless ones
export function optionsFor(abs, project = true) {
  try {
    const config = project === false ? null : typeof project === 'string' ? projectConfigOf(abs, project) : projectConfigOf(abs);
    const options = loadProgramOptions(abs, config).options;
    if (config) {
      const raw = ts.readConfigFile(config, ts.sys.readFile);
      if (!raw.error) { const parsed = ts.parseJsonConfigFileContent(raw.config, ts.sys, path.dirname(config)); const base = parsed.options.baseUrl ?? parsed.options.pathsBasePath ?? path.dirname(config); options.paths ??= {}; for (const [key, targets] of Object.entries(parsed.options.paths ?? {})) options.paths[key] = targets.map((t) => path.resolve(base, t)); }
    }
    return options;
  } catch { return loadProgramOptions(abs, null).options; }
}
// a specifier resolved from a file: the project's own resolution, else the relative path with an extension or its index;
// an alias the repository declares in a file the checkout does not hold (a generated tsconfig) by the path suffix it
// names, when exactly one file of the walk ends with it (`bySuffix`)
function resolveSpec(spec, from, options, bySuffix = null) {
  spec = spec.split('?')[0];
  try { const r = resolveFrom(spec, from, options ?? {}).resolvedModule?.resolvedFileName; if (r) return path.resolve(r); } catch { /* the manual rule below */ }
  if (!spec.startsWith('.')) { const parts = spec.split('/'); const hits = bySuffix && parts.length >= 2 ? bySuffix(parts.slice(1).join('/')) : []; return hits.length === 1 ? hits[0] : null; }
  const at = path.resolve(path.dirname(from), spec);
  const tries = [at, ...['.ts', '.tsx', '.mts', '.cts', '.js', '.mjs', '.cjs', '.jsx'].map((e) => at + e), ...(SRC.test(at) ? ['.ts', '.tsx', '.mts', '.cts'].map((e) => at.replace(SRC, e)) : []), ...['.ts', '.tsx', '.js', '.mjs'].map((e) => path.join(at, 'index' + e))];
  for (const t of tries) { try { if (fs.statSync(t).isFile()) return t; } catch { /* next */ } }
  return null;
}
// the files of a walk by the path suffixes that name them: `a/b` names `…/a/b.ts`, `…/a/b/index.ts`; `a/b.js` names `…/a/b.ts`
function suffixIndex(files) {
  const keys = new Map(); const add = (k, f) => { if (!keys.has(k)) keys.set(k, []); keys.get(k).push(f); };
  for (const f of files) { const stem = f.replace(SRC, ''); add(stem, f); add(f, f); if (stem.endsWith('/index')) add(stem.slice(0, -6), f); }
  return (suffix) => { const s = suffix.replace(SRC, ''); const out = []; for (const [k, fs_] of keys) if (k === s || k.endsWith('/' + s)) out.push(...fs_); return [...new Set(out)]; };
}

// the test files whose imports reach any of `targets` (absolute paths of the unit's module: the candidate, the parent,
// the checkout's own copy), with the depth of the shortest chain (1: a direct import), and the PR's tests as given.
// A file is read as a possible importer only when its text names a target's stem (or its folder, for an index file):
// the texts are read once, the resolution runs on the matching specifiers alone
export function findTests({ targets, prTests = [], options = null, root = null }) {
  const abs = targets.map((t) => path.resolve(t)).filter((t) => fs.existsSync(t));
  if (!abs.length) return { tests: [], scanned: 0, root: null };
  const base = root ?? packageDirOf(abs[0]);
  const files = walk(base), bySuffix = suffixIndex(files);
  const texts = new Map(); const textOf = (f) => { if (!texts.has(f)) { try { texts.set(f, fs.readFileSync(f, 'utf8')); } catch { texts.set(f, ''); } } return texts.get(f); };
  const keyOf = (f) => { const s = stemOf(f); return s === 'index' ? [s, path.basename(path.dirname(f))] : [s]; };
  const importersOf = (frontier) => { // the files whose imports resolve to a file of the frontier
    const keys = new Set(frontier.flatMap(keyOf)), set = new Set(frontier), out = new Map();
    for (const f of files) {
      if (set.has(f)) continue;
      const text = textOf(f); let hit = false;
      for (const k of keys) if (text.includes(k)) { hit = true; break; }
      if (!hit) continue;
      for (const m of text.matchAll(IMPORT)) {
        const spec = m[2]; if (![...keys].some((k) => spec.includes(k))) continue;
        const r = resolveSpec(spec, f, options, bySuffix); if (r && set.has(r)) { out.set(f, spec); break; }
      }
    }
    return out;
  };
  const seen = new Set(abs), found = new Map();
  let frontier = abs;
  for (let depth = 1; depth <= MAX_DEPTH && frontier.length; depth++) {
    const next = [];
    for (const [f] of importersOf(frontier)) {
      if (seen.has(f)) continue; seen.add(f);
      const rel = path.relative(base, f);
      if (isTestFile(rel)) found.set(f, { file: f, depth, pr: false }); else next.push(f);
    }
    frontier = next;
  }
  for (const t of prTests) { const f = path.resolve(t); if (!fs.existsSync(f)) continue; const e = found.get(f); if (e) e.pr = true; else found.set(f, { file: f, depth: 0, pr: true }); } // the PR's own tests: run whether or not their imports are followed here (depth 0: given)
  const tests = [...found.values()].sort((a, b) => a.depth - b.depth || (a.file < b.file ? -1 : 1));
  return { tests, scanned: files.length, root: base };
}
function packageDirOf(file) { let d = path.dirname(file); for (let i = 0; i < 12; i++) { if (fs.existsSync(path.join(d, 'package.json'))) return d; const up = path.dirname(d); if (up === d) break; d = up; } return path.dirname(file); }

// ---- the wrap: the module's own text with its unit's binding replaced by the recorder's proxy at the end of the body ----
// the unit as common.mjs names it: `f`, `C.m`, `C.constructor`, `C.get_m`, `obj.key`; a default export is wrapped by its
// own name when it has one. null when the binding cannot be reached from the module's top level (an anonymous default,
// an accessor, a member of `exports` or `default`)
export function wrapText(text, file, unit) {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : /\.[cm]?js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS);
  const units = topLevelFunctions(sf);
  const u = units.get(unit); if (!u) return null;
  const q = (s) => JSON.stringify(s);
  const guard = (body) => `\n;(function () { var __o = globalThis[${q(SLOT)}]; if (!__o) return; try { ${body} } catch (e) { __o.failed(${q(unit)}, String(e && e.message || e)); } })();\n`;
  let out = text, body = null;
  const letOf = (name) => { // a `const` binding of that name at the top level becomes a `let`, so the wrap can reassign it
    for (const st of sf.statements) if (ts.isVariableStatement(st) && (st.declarationList.flags & ts.NodeFlags.Const) && st.declarationList.declarations.some((d) => ts.isIdentifier(d.name) && d.name.text === name)) {
      const at = st.declarationList.getStart(sf); if (out.slice(at, at + 5) === 'const') out = out.slice(0, at) + 'let  ' + out.slice(at + 5); return true; // the same length: every offset after it keeps its number
    }
    return true;
  };
  if (u.cls || u.className) {
    const cls = u.className ?? u.cls?.name?.text; if (!cls || cls === 'default') return null;
    const member = u.method ?? unit.split('.')[1];
    if (u.accessor) return null;
    if (member === 'constructor') { letOf(cls); body = `${cls} = __o.cls(${cls}, ${q(unit)});`; }
    else body = `__o.member(${u.isStatic ? cls : `${cls}.prototype`}, ${q(member)}, ${q(unit)});`;
  } else if (unit.includes('.')) { // a member of a module-level object literal (common.mjs literalMemberUnits)
    const at = unit.lastIndexOf('.'), holder = unit.slice(0, at), key = unit.slice(at + 1), root = holder.split('.')[0];
    if (root === 'exports' || root === 'default' || !/^[A-Za-z_$][\w$]*$/.test(root)) return null;
    body = `__o.member(${holder}, ${q(key)}, ${q(unit)});`;
  } else {
    if (unit === 'default' || !/^[A-Za-z_$][\w$]*$/.test(unit)) return null;
    letOf(unit); body = `${unit} = __o.fn(${unit}, ${q(unit)});`;
  }
  return out + guard(body);
}

// ---- the recorder: what the wrapped unit's calls are recorded as (host realm; the values come from the sandbox) ----
const tag = (v) => Object.prototype.toString.call(v);
const isPlain = (v) => { const p = Object.getPrototypeOf(v); if (p === null) return true; const c = p.constructor; return (!c || c.name === 'Object') && Object.getPrototypeOf(p) === null; };
// a value by value (fake.mjs render's vocabulary where it has one), a handle where no rendering holds it; `budget` bounds
// the nodes of one argument and `depth` its nesting; past either the argument is one handle
export function capture(v, state = { nodes: 0 }, depth = 0, seen = new Set()) {
  if (v === null) return null;
  const t = typeof v;
  if (t === 'undefined') return { $undefined: true };
  if (t === 'number') return Number.isNaN(v) ? { $nan: true } : v === Infinity ? { $infinity: 1 } : v === -Infinity ? { $infinity: -1 } : Object.is(v, -0) ? { $negativeZero: true } : v;
  if (t === 'boolean' || t === 'string') return v;
  if (t === 'bigint') return { $bigint: v.toString() };
  if (t === 'symbol') return { $handle: 'symbol' };
  let fake = false; try { fake = !!v.__isFake; } catch { /* a throwing getter: not a fake */ }
  if (fake) return { $fake: String(v.__fakePath) };
  if (t === 'function') return { $handle: 'function', name: typeof v.name === 'string' ? v.name.slice(0, 40) : '' };
  if (depth > CAPTURE_DEPTH) return { $handle: 'deep' };
  if (seen.has(v)) return { $handle: 'cycle' };
  if (++state.nodes > CAPTURE_NODES) throw new RangeError('capture budget');
  seen.add(v);
  try {
    const tg = tag(v);
    if (Array.isArray(v)) { const out = []; for (let i = 0; i < v.length; i++) out.push(capture(v[i], state, depth + 1, seen)); return out; }
    if (tg === '[object Date]') return { $date: Number.isNaN(v.getTime()) ? 'invalid' : v.toISOString() };
    if (tg === '[object RegExp]') return { $regex: String(v) };
    if (tg === '[object Map]') return { $map: [...v.entries()].map(([k, x]) => [capture(k, state, depth + 1, seen), capture(x, state, depth + 1, seen)]) };
    if (tg === '[object Set]') return { $set: [...v].map((x) => capture(x, state, depth + 1, seen)) };
    if (tg === '[object Error]' || v instanceof Error) { const fields = {}; for (const k of Object.keys(v)) if (k !== 'stack') fields[k] = capture(v[k], state, depth + 1, seen); return { $error: v.constructor?.name ?? 'Error', message: typeof v.message === 'string' ? v.message : String(v.message), fields }; }
    if (typeof v.then === 'function') return { $handle: 'promise' };
    const m = /^\[object ((?:Int|Uint|Float|BigInt|BigUint)\d+(?:Clamped)?Array)\]$/.exec(tg); if (m) return { $typed: m[1], values: Array.from(v, (x) => (typeof x === 'bigint' ? x.toString() : x)).slice(0, 4096) };
    if (tg === '[object ArrayBuffer]') return { $typed: 'Uint8Array', values: Array.from(new Uint8Array(v)).slice(0, 4096), buffer: true };
    if (tg !== '[object Object]' && tg !== '[object Arguments]') return { $handle: tg.slice(8, -1) }; // a platform object whose state is in internal slots (a URL, a stream): a handle
    const fields = {}; for (const k of Object.keys(v)) { const d = Object.getOwnPropertyDescriptor(v, k); fields[k] = d && 'value' in d ? capture(d.value, state, depth + 1, seen) : { $handle: 'accessor' }; }
    if (isPlain(v)) return fields;
    const name = Object.getPrototypeOf(v)?.constructor?.name; return { $instance: typeof name === 'string' && name ? name : 'anonymous', fields };
  } finally { seen.delete(v); }
}
const captureArg = (v) => { try { return capture(v); } catch { return { $handle: 'large' }; } };
const holdsHandle = (f) => (f && typeof f === 'object' ? ('$handle' in f || '$fake' in f || Object.values(f).some(holdsHandle)) : false);
export function makeRecorder() {
  const rec = { calls: [], env: null, file: null, test: null, failures: [], depth: 0, wrapped: 0 };
  const record = (unit, thisArg, args, run, construct = false) => {
    const from = rec.env?.trace?.length ?? 0, nested = rec.depth > 0;
    const entry = { unit, file: rec.file, test: rec.test, args: args.map(captureArg), this: construct || thisArg === undefined || thisArg === null || typeof thisArg !== 'object' && typeof thisArg !== 'function' ? null : captureArg(thisArg), nested, construct };
    rec.depth++;
    let r, threw = false, err;
    try { r = run(); } catch (e) { threw = true; err = e; } finally { rec.depth--; }
    entry.requests = (rec.env?.trace ?? []).slice(from).map(({ op, path: p }) => ({ op, path: p })).slice(0, 40);
    if (rec.calls.length < MAX_RECORDED) rec.calls.push(entry);
    if (threw) { entry.outcome = { threw: captureArg(err) }; throw err; }
    if (r && typeof r.then === 'function') { entry.outcome = { pending: true }; r.then((v) => { entry.outcome = { returned: captureArg(v), async: true }; }, (e) => { entry.outcome = { threw: captureArg(e), async: true }; }); return r; }
    entry.outcome = { returned: captureArg(r) };
    return r;
  };
  const proxyOf = (f, unit) => new Proxy(f, {
    apply(t, thisArg, args) { return record(unit, thisArg, args, () => Reflect.apply(t, thisArg, args)); },
    construct(t, args, nt) { return record(unit, null, args, () => Reflect.construct(t, args, nt === undefined ? t : nt), true); },
  });
  const api = {
    calls: rec.calls, failures: rec.failures, state: rec,
    fn(f, unit) { if (typeof f !== 'function') { rec.failures.push(`${unit}: not a function`); return f; } rec.wrapped++; return proxyOf(f, unit); },
    cls(C, unit) { if (typeof C !== 'function') { rec.failures.push(`${unit}: not a class`); return C; } rec.wrapped++; return proxyOf(C, unit); },
    member(holder, key, unit) {
      const d = holder && (typeof holder === 'object' || typeof holder === 'function') ? Object.getOwnPropertyDescriptor(holder, key) : null;
      if (!d || typeof d.value !== 'function') { rec.failures.push(`${unit}: no method ${key} on the holder`); return; }
      rec.wrapped++; Object.defineProperty(holder, key, { ...d, value: proxyOf(d.value, unit) });
    },
    failed(unit, message) { rec.failures.push(`${unit}: ${message}`); },
  };
  return api;
}

// ---- the observation run ----
// `targets`: the files the tests may resolve the unit's module to (the candidate, the parent, the checkout's own copy);
// each that exists is loaded with the wrap. The files are run one at a time under a CPU share; the calls recorded are
// deduplicated by value, the top-level ones first, at most `maxCalls`
export async function observeCalls({ parent = null, candidate, unit, aliases = [], prTests = [], seed = 1, ms = 2000, project = true, maxCalls = 30, budgetMs = 30000, tests = null }) {
  const out = { calls: [], files: [], found: { direct: 0, transitive: 0, pr: 0, recorded: 0 }, cpuMs: 0 };
  if (broken('w9cz-observed')) return { ...out, skipped: 'LEAN_BREAK=w9cz-observed' };
  const abs = path.resolve(candidate);
  const targets = [...new Set([abs, ...(parent ? [path.resolve(parent)] : []), ...aliases.map((a) => path.resolve(a))].filter((f) => fs.existsSync(f)))];
  const options = optionsFor(abs, project);
  const t0 = process.cpuUsage();
  const cpu = () => { const u = process.cpuUsage(t0); return (u.user + u.system) / 1000; };
  const found = tests ?? findTests({ targets, prTests, options }).tests;
  out.found.direct = found.filter((t) => t.depth === 1).length; out.found.transitive = found.filter((t) => t.depth > 1).length; out.found.pr = found.filter((t) => t.pr).length;
  if (!found.length) { out.cpuMs = Math.round(cpu()); return out; }
  const { runTests } = await import('./new-tests.mjs');
  const { loadCandidate, setVirtual } = await import('./new-unit.mjs');
  const recorder = makeRecorder();
  const wrapped = []; // the targets whose text took the wrap
  try {
    for (const f of targets) { const w = wrapText(fs.readFileSync(f, 'utf8'), f, unit); if (w) { setVirtual(f, w); wrapped.push(f); } }
    if (!wrapped.length) { out.skipped = `the unit's binding cannot be wrapped from the module's top level (${unit})`; out.cpuMs = Math.round(cpu()); return out; }
    const sources = new Map(); // this run's compiled modules alone: the wrapped text never reaches another run
    const load = (file, env, extra) => loadCandidate(file, env, options, ms, sources, { ...extra, allow: { has: () => true } }); // a test may load its helpers, test modules too
    for (const t of found.slice(0, MAX_TEST_FILES)) {
      if (cpu() > budgetMs) { out.stopped = `the observation's CPU share of ${Math.round(budgetMs / 1000)} s was spent after ${out.files.length} file(s)`; break; }
      if (t.depth > 1 && recorder.calls.length) { out.stopped = `${found.length - out.files.length} file(s) reaching the module only through other files not run: nearer files recorded ${recorder.calls.length} call(s)`; break; } // the nearest tests' calls are the inputs; a longer chain costs a load per file and is run only while none came
      const before = recorder.calls.length;
      recorder.state.file = t.file;
      let r;
      try { r = await runTests({ candidate: abs, aliases: targets.filter((x) => x !== abs), unit, testFiles: [t.file], ms, seed, load, graphWorld: () => [], options, mocks: true, observe: { slot: SLOT, api: recorder } }); }
      catch (e) { r = { summary: null, records: [{ kind: 'new:coverage', reason: `the run failed: ${String(e && e.message).slice(0, 160)}` }] }; }
      const cov = (r.records ?? []).find((x) => x.kind === 'new:coverage');
      out.files.push({ file: t.file, depth: t.depth, pr: t.pr, tests: r.summary?.tests ?? 0, calls: recorder.calls.length - before, ...(cov ? { note: cov.reason } : {}) });
    }
  } finally { for (const f of wrapped) setVirtual(f, undefined); }
  await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r)); // an async call's outcome settles
  out.found.recorded = recorder.calls.length;
  if (recorder.failures.length) out.wrapFailures = [...new Set(recorder.failures)].slice(0, 4);
  const seen = new Set(), picked = [];
  for (const c of [...recorder.calls.filter((c) => !c.nested), ...recorder.calls.filter((c) => c.nested)]) {
    const key = JSON.stringify([c.args, c.this, c.construct]); if (seen.has(key)) continue; seen.add(key);
    picked.push({ file: c.file, test: c.test, args: c.args, this: c.this, construct: c.construct, nested: c.nested, outcome: c.outcome ?? { pending: true }, requests: c.requests, handles: c.args.some(holdsHandle) || holdsHandle(c.this) });
    if (picked.length >= maxCalls) break;
  }
  out.calls = picked;
  out.cpuMs = Math.round(cpu());
  return out;
}

// ---- revival: a recorded call as an input of one side ----
// `classes`: the side's classes by name (run.mjs: the classes its loader met, the module's own first); an instance of
// a class the side holds is made on its prototype with the recorded fields; of one it does not, a plain object of the
// fields (the data the test built, without the behaviour lean cannot see). `path` names the handles: `obs#<i>.arg<k>`
export function revive(form, env, at, classes = null, depth = 0) {
  if (form === null || typeof form !== 'object') return form;
  if (Array.isArray(form)) return form.map((x, i) => revive(x, env, `${at}[${i}]`, classes, depth + 1));
  if ('$undefined' in form) return undefined;
  if ('$nan' in form) return NaN;
  if ('$infinity' in form) return form.$infinity < 0 ? -Infinity : Infinity;
  if ('$negativeZero' in form) return -0;
  if ('$bigint' in form) return BigInt(form.$bigint);
  if ('$fake' in form) return env.fake(form.$fake);
  if ('$handle' in form) return env.fake(at);
  if ('$date' in form) return form.$date === 'invalid' ? new Date(NaN) : new Date(form.$date);
  if ('$regex' in form) { const m = /^\/([\s\S]*)\/([a-z]*)$/.exec(form.$regex); return m ? new RegExp(m[1], m[2]) : env.fake(at); }
  if ('$map' in form) return new Map(form.$map.map(([k, v], i) => [revive(k, env, `${at}.key${i}`, classes, depth + 1), revive(v, env, `${at}.get(${i})`, classes, depth + 1)]));
  if ('$set' in form) return new Set(form.$set.map((x, i) => revive(x, env, `${at}[${i}]`, classes, depth + 1)));
  if ('$error' in form) { const E = globalThis[form.$error] ?? Error; let e; try { e = new (typeof E === 'function' ? E : Error)(form.message); } catch { e = new Error(form.message); } for (const [k, v] of Object.entries(form.fields ?? {})) e[k] = revive(v, env, `${at}.${k}`, classes, depth + 1); return e; }
  if ('$typed' in form) { const T = globalThis[form.$typed]; const arr = typeof T === 'function' ? (form.$typed.startsWith('Big') ? T.from(form.values.map(BigInt)) : T.from(form.values)) : Uint8Array.from(form.values); return form.buffer ? arr.buffer : arr; }
  if ('$instance' in form) {
    const C = classes?.get(form.$instance);
    const o = C && C.prototype ? Object.create(C.prototype) : {};
    for (const [k, v] of Object.entries(form.fields ?? {})) o[k] = revive(v, env, `${at}.${k}`, classes, depth + 1);
    return o;
  }
  const o = {}; for (const [k, v] of Object.entries(form)) o[k] = revive(v, env, `${at}.${k}`, classes, depth + 1); return o;
}
// the receiver's recorded own fields set on the side's receiver (run.mjs pickUnit's proxy, or the instance a branded
// class made) without a trace record: a define reaches the proxy's target
export function fillReceiver(receiver, form, env, at, classes = null) {
  if (!receiver || !form || typeof form !== 'object' || !('$instance' in form || isPlainForm(form))) return false;
  const fields = '$instance' in form ? form.fields ?? {} : form; let n = 0;
  for (const [k, v] of Object.entries(fields)) { try { Object.defineProperty(receiver, k, { value: revive(v, env, `${at}.this.${k}`, classes), writable: true, enumerable: true, configurable: true }); n++; } catch { /* a field the receiver refuses: left to the world */ } }
  return n > 0;
}
const isPlainForm = (f) => f && typeof f === 'object' && !Array.isArray(f) && !Object.keys(f).some((k) => k.startsWith('$'));
// for the record alone: whether the declared type admits the recorded value (spec.mjs fits, open records); a handle is
// a value of an opaque type and of no other. The admission decides nothing: the value is an input either way
const STATIC = { fake: () => Symbol('handle') };
export function admittedForm(spec, form, defs) { try { return fits(spec, revive(form, STATIC, 'x'), defs, 0, true); } catch { return false; } }
// the input of a recorded call on one side: its arguments revived (a declared `this` parameter first, spec.thisParam)
export function reviveCall(call, env, spec, i, classes = null) {
  const at = `obs#${i}`;
  const args = call.args.map((a, k) => revive(a, env, `${at}.arg${k}`, classes));
  if (spec.thisParam && !spec.isMethod) args.unshift(call.this ? revive(call.this, env, `${at}.this`, classes) : env.fake(`${at}.this`));
  return args;
}
