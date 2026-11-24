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
import { ts, topLevelFunctions } from '../common.mjs';
import { broken } from '../break.mjs';
import { fits } from './spec.mjs';
import { findTests, optionsFor } from './import-graph.mjs'; // (lane hs-env-kind) the import graph, moved unchanged
export { findTests, optionsFor };

export const SLOT = '__leanObserve'; // the global the wrapped module reads its recorder from
const MAX_TEST_FILES = 12, CAPTURE_NODES = 4000, CAPTURE_DEPTH = 8, MAX_RECORDED = 400;

const sameBytes = (a, b) => { try { return fs.readFileSync(a).equals(fs.readFileSync(b)); } catch { return false; } };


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
// `loader` (lane r3-replay): new-unit.mjs's loadCandidate and setVirtual and new-tests.mjs's runTests, handed in by a
// caller that is new-unit.mjs's own child: there the entry's module cycle is still evaluating (its top-level await), and a
// dynamic import of a module of that cycle waits on it for ever
export async function observeCalls({ parent = null, candidate, unit, aliases = [], prTests = [], seed = 1, ms = 2000, project = true, maxCalls = 30, budgetMs = 30000, tests = null, loader = null }) {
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
  const { runTests } = loader?.runTests ? loader : await import('./new-tests.mjs');
  const { loadCandidate, setVirtual } = loader ?? await import('./new-unit.mjs');
  const recorder = makeRecorder();
  const wrapped = []; // the targets whose text took the wrap
  try {
    for (const f of targets) { const w = wrapText(fs.readFileSync(f, 'utf8'), f, unit); if (w) { setVirtual(f, w); wrapped.push(f); } }
    if (!wrapped.length) { out.skipped = `the unit's binding cannot be wrapped from the module's top level (${unit})`; out.cpuMs = Math.round(cpu()); return out; }
    const sources = new Map(); // this run's compiled modules alone: the wrapped text never reaches another run
    const load = (file, env, extra) => loadCandidate(file, env, options, ms, sources, { ...extra, noDraw: true, allow: { has: () => true } }); // a test may load its helpers, test modules too
    for (const t of found.slice(0, MAX_TEST_FILES)) {
      if (cpu() > budgetMs) { out.stopped = `the observation's CPU share of ${Math.round(budgetMs / 1000)} s was spent after ${out.files.length} file(s)`; break; }
      if (t.depth > 1 && recorder.calls.length) { out.stopped = `${found.length - out.files.length} file(s) reaching the module only through other files not run: nearer files recorded ${recorder.calls.length} call(s)`; break; } // the nearest tests' calls are the inputs; a longer chain costs a load per file and is run only while none came
      const before = recorder.calls.length;
      recorder.state.file = t.file;
      let r;
      // (lane m-speed, design/observed-share.md) the share holds inside a file too: runTests reads this before each test
      // case. Before, it was read between files only, and one file ran past it (n8n#41959~h2: about 100 CPU s against 30).
      // LEAN_BREAK=observed-share: between files only, as before
      const stop = broken('observed-share') ? null : () => (cpu() > budgetMs ? `the observation's CPU share of ${Math.round(budgetMs / 1000)} s was spent inside this file` : null);
      try { r = await runTests({ candidate: abs, aliases: targets.filter((x) => x !== abs), unit, testFiles: [t.file], ms, seed, load, graphWorld: () => [], options, mocks: true, observe: { slot: SLOT, api: recorder }, stop }); }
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
// (lane r3-replay, design/recorded-replay.md) `ids`: one object per `$id` over the calls revived together (a receiver's
// earlier calls and the call itself, recorded.mjs): an argument and the receiver's state that held one object hold it
// again. The `$id` of a form is never a field. LEAN_BREAK=recorded-identity: every form a fresh object, as before
export function revive(form, env, at, classes = null, depth = 0, ids = null) {
  if (form === null || typeof form !== 'object') return form;
  if (Array.isArray(form)) return form.map((x, i) => revive(x, env, `${at}[${i}]`, classes, depth + 1, ids));
  const id = ids && !broken('recorded-identity') && Object.hasOwn(form, '$id') ? form.$id : undefined;
  if (id !== undefined && ids.has(id)) return ids.get(id);
  const keep = (o) => { if (id !== undefined) ids.set(id, o); return o; };
  if ('$undefined' in form) return undefined;
  if ('$nan' in form) return NaN;
  if ('$infinity' in form) return form.$infinity < 0 ? -Infinity : Infinity;
  if ('$negativeZero' in form) return -0;
  if ('$bigint' in form) return BigInt(form.$bigint);
  if ('$fake' in form) return env.fake(form.$fake);
  if ('$handle' in form) return env.fake(at);
  if ('$date' in form) return form.$date === 'invalid' ? new Date(NaN) : new Date(form.$date);
  if ('$regex' in form) { const m = /^\/([\s\S]*)\/([a-z]*)$/.exec(form.$regex); return m ? new RegExp(m[1], m[2]) : env.fake(at); }
  if ('$map' in form) { const o = keep(new Map()); for (const [i, [k, v]] of form.$map.entries()) o.set(revive(k, env, `${at}.key${i}`, classes, depth + 1, ids), revive(v, env, `${at}.get(${i})`, classes, depth + 1, ids)); return o; }
  if ('$set' in form) { const o = keep(new Set()); for (const [i, x] of form.$set.entries()) o.add(revive(x, env, `${at}[${i}]`, classes, depth + 1, ids)); return o; }
  if ('$error' in form) { const E = globalThis[form.$error] ?? Error; let e; try { e = new (typeof E === 'function' ? E : Error)(form.message); } catch { e = new Error(form.message); } keep(e); for (const [k, v] of Object.entries(form.fields ?? {})) e[k] = revive(v, env, `${at}.${k}`, classes, depth + 1, ids); return e; }
  if ('$typed' in form) { const T = globalThis[form.$typed]; const arr = typeof T === 'function' ? (form.$typed.startsWith('Big') ? T.from(form.values.map(BigInt)) : T.from(form.values)) : Uint8Array.from(form.values); return keep(form.buffer ? arr.buffer : arr); }
  if ('$instance' in form) {
    const C = classes?.get(form.$instance);
    const o = keep(C && C.prototype ? Object.create(C.prototype) : {});
    for (const [k, v] of Object.entries(form.fields ?? {})) o[k] = revive(v, env, `${at}.${k}`, classes, depth + 1, ids);
    return o;
  }
  const o = keep({}); for (const [k, v] of Object.entries(form)) if (k !== '$id') o[k] = revive(v, env, `${at}.${k}`, classes, depth + 1, ids); return o;
}
// the receiver's recorded own fields set on the side's receiver (run.mjs pickUnit's proxy, or the instance a branded
// class made) without a trace record: a define reaches the proxy's target
export function fillReceiver(receiver, form, env, at, classes = null, ids = null) {
  if (!receiver || !form || typeof form !== 'object' || !('$instance' in form || isPlainForm(form))) return false;
  const fields = '$instance' in form ? form.fields ?? {} : form; let n = 0;
  if (ids && !broken('recorded-identity') && Object.hasOwn(form, '$id') && !ids.has(form.$id)) ids.set(form.$id, receiver); // (lane r3-replay) the receiver is the object its id names
  for (const [k, v] of Object.entries(fields)) { if (k === '$id') continue; try { Object.defineProperty(receiver, k, { value: revive(v, env, `${at}.this.${k}`, classes, 0, ids), writable: true, enumerable: true, configurable: true }); n++; } catch { /* a field the receiver refuses: left to the world */ } }
  return n > 0;
}
const isPlainForm = (f) => f && typeof f === 'object' && !Array.isArray(f) && !Object.keys(f).some((k) => k.startsWith('$') && k !== '$id');
// for the record alone: whether the declared type admits the recorded value (spec.mjs fits, open records); a handle is
// a value of an opaque type and of no other. The admission decides nothing: the value is an input either way
const STATIC = { fake: () => Symbol('handle') };
export function admittedForm(spec, form, defs) { try { return fits(spec, revive(form, STATIC, 'x'), defs, 0, true); } catch { return false; } }
// the input of a recorded call on one side: its arguments revived (a declared `this` parameter first, spec.thisParam)
export function reviveCall(call, env, spec, i, classes = null, ids = null, at = `obs#${i}`) {
  const args = call.args.map((a, k) => revive(a, env, `${at}.arg${k}`, classes, 0, ids));
  if (spec.thisParam && !spec.isMethod) args.unshift(call.this ? revive(call.this, env, `${at}.this`, classes, 0, ids) : env.fake(`${at}.this`));
  return args;
}
