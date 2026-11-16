// The recorder of a unit's calls inside the repository's own test runner (lane m-hard-survivors, design/real-recorder.md).
// It imports nothing: exec/record-plan.mjs inlines this text into the runner's setup file. It writes the calls in the
// form exec/recorded.mjs reads (lean-recorded-calls/v1; observed.mjs capture form): one entry per call, appended at the
// call's entry (`seq`, counted per test over every wrapped call; `parent`, the seq of the recorded call it was made inside),
// its outcome filled when it returns or settles; `receiver`, the `$id` of the object it was called on (a construction:
// of the object it made). Each object captured by value carries `$id`, one id per object over the calls of one test, so
// an argument and the receiver's state that hold one object hold it again after revival; a cycle inside one capture is
// the bare `{ $id }` of the object revival already made. Nothing here names a runner, a repository or a construct.
const NODES = 4000, DEPTH = 8, MAX_CALLS = 2000;
const tag = (v) => Object.prototype.toString.call(v);
const isPlain = (v) => { const p = Object.getPrototypeOf(v); if (p === null) return true; const c = p.constructor; return (!c || c.name === 'Object') && Object.getPrototypeOf(p) === null; };
export function makeRecorder() {
  let ids = new WeakMap(), nextId = 1, seq = 0; const stack = [];
  const st = { calls: [], failures: [], wrapped: 0, test: null, testFile: null };
  const idOf = (v) => { let k = ids.get(v); if (k === undefined) { k = nextId++; ids.set(v, k); } return k; };
  const cap = (v, s, depth, seen) => {
    if (v === null) return null;
    const t = typeof v;
    if (t === 'undefined') return { $undefined: true };
    if (t === 'number') return Number.isNaN(v) ? { $nan: true } : v === Infinity ? { $infinity: 1 } : v === -Infinity ? { $infinity: -1 } : Object.is(v, -0) ? { $negativeZero: true } : v;
    if (t === 'boolean' || t === 'string') return v;
    if (t === 'bigint') return { $bigint: v.toString() };
    if (t === 'symbol') return { $handle: 'symbol' };
    if (t === 'function') return { $handle: 'function', name: typeof v.name === 'string' ? v.name.slice(0, 40) : '' };
    if (depth > DEPTH) return { $handle: 'deep' };
    if (seen.has(v)) return Array.isArray(v) ? { $handle: 'cycle' } : { $id: idOf(v) };
    if (++s.nodes > NODES) throw new RangeError('capture budget');
    seen.add(v);
    try {
      const tg = tag(v), sub = (x) => cap(x, s, depth + 1, seen);
      if (Array.isArray(v)) { const out = []; for (let i = 0; i < v.length; i++) out.push(sub(v[i])); return out; }
      if (tg === '[object Date]') return { $date: Number.isNaN(v.getTime()) ? 'invalid' : v.toISOString() };
      if (tg === '[object RegExp]') return { $regex: String(v) };
      if (typeof v.then === 'function') return { $handle: 'promise' };
      const $id = idOf(v);
      if (tg === '[object Map]') return { $id, $map: [...v.entries()].map(([k, x]) => [sub(k), sub(x)]) };
      if (tg === '[object Set]') return { $id, $set: [...v].map(sub) };
      if (tg === '[object Error]' || v instanceof Error) { const fields = {}; for (const k of Object.keys(v)) if (k !== 'stack') fields[k] = sub(v[k]); return { $id, $error: v.constructor?.name ?? 'Error', message: typeof v.message === 'string' ? v.message : String(v.message), fields }; }
      const m = /^\[object ((?:Int|Uint|Float|BigInt|BigUint)\d+(?:Clamped)?Array)\]$/.exec(tg); if (m) return { $id, $typed: m[1], values: Array.from(v, (x) => (typeof x === 'bigint' ? x.toString() : x)).slice(0, 4096) };
      if (tg === '[object ArrayBuffer]') return { $id, $typed: 'Uint8Array', values: Array.from(new Uint8Array(v)).slice(0, 4096), buffer: true };
      if (tg !== '[object Object]' && tg !== '[object Arguments]') return { $handle: tg.slice(8, -1) };
      const fields = {}; for (const k of Object.keys(v)) { const d = Object.getOwnPropertyDescriptor(v, k); fields[k] = d && 'value' in d ? sub(d.value) : { $handle: 'accessor' }; }
      if (isPlain(v)) return { $id, ...fields };
      const name = Object.getPrototypeOf(v)?.constructor?.name; return { $instance: typeof name === 'string' && name ? name : 'anonymous', $id, fields };
    } finally { seen.delete(v); }
  };
  const capture = (v) => { try { return cap(v, { nodes: 0 }, 0, new Set()); } catch { return { $handle: 'large' }; } };
  const isObj = (x) => x !== null && (typeof x === 'object' || typeof x === 'function');
  const record = (unit, file, thisArg, args, run, construct) => {
    const entry = { unit, file, args: args.map(capture), this: construct || !isObj(thisArg) ? null : capture(thisArg), construct, outcome: { pending: true }, test: st.test, testFile: st.testFile, seq: seq++, receiver: construct || !isObj(thisArg) ? null : idOf(thisArg), parent: stack.length ? stack[stack.length - 1] : null };
    if (st.calls.length < MAX_CALLS) st.calls.push(entry);
    stack.push(entry.seq);
    let r;
    try { r = run(); } catch (e) { entry.outcome = { threw: capture(e) }; throw e; } finally { stack.pop(); }
    if (construct && isObj(r)) entry.receiver = idOf(r);
    if (r && typeof r.then === 'function') { r.then((v) => { entry.outcome = { returned: capture(v), async: true }; }, (e) => { entry.outcome = { threw: capture(e), async: true }; }); return r; }
    entry.outcome = { returned: capture(r) };
    return r;
  };
  const wrapFn = (f, unit, file) => new Proxy(f, {
    apply(t, thisArg, args) { return record(unit, file, thisArg, args, () => Reflect.apply(t, thisArg, args), false); },
    construct(t, args, nt) { return record(unit, file, null, args, () => Reflect.construct(t, args, nt === undefined ? t : nt), true); },
  });
  const method = (holder, key, unit, file) => { const d = Object.getOwnPropertyDescriptor(holder, key); if (!d || typeof d.value !== 'function') return false; Object.defineProperty(holder, key, { ...d, value: wrapFn(d.value, unit, file) }); st.wrapped++; return true; };
  return {
    state: st,
    // a test begins: its name and file name the calls; ids and seq start again (one test's objects)
    startTest(test, testFile) { st.test = test ?? null; st.testFile = testFile ?? null; ids = new WeakMap(); nextId = 1; seq = 0; stack.length = 0; },
    fn(f, unit, file) { if (typeof f !== 'function') { st.failures.push(`${unit}: not a function`); return f; } st.wrapped++; return wrapFn(f, unit, file); },
    // a class: its construction (`C.constructor`) and every method of its prototype and every static one (`C.m`), so a
    // receiver's construction and its earlier calls are recorded beside the unit's own
    cls(C, name, file) {
      if (typeof C !== 'function') { st.failures.push(`${name}: not a class`); return C; }
      for (const k of Object.getOwnPropertyNames(C.prototype ?? {})) if (k !== 'constructor') method(C.prototype, k, `${name}.${k}`, file);
      for (const k of Object.getOwnPropertyNames(C)) if (!['prototype', 'length', 'name', 'caller', 'arguments'].includes(k)) method(C, k, `${name}.${k}`, file);
      st.wrapped++; return wrapFn(C, `${name}.constructor`, file);
    },
    member(holder, key, unit, file) { if (!method(holder, key, unit, file)) st.failures.push(`${unit}: no method ${key} on the holder`); },
    failed(unit, message) { st.failures.push(`${unit}: ${message}`); },
  };
}
