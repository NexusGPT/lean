// (lane m-hard-survivors-read-parity, design/read-parity.md) READ PARITY: lean's translation of the unit's own file reads,
// writes and throws exactly as the program does. A table of syntax forms, each a function of its first argument `o`,
// compiled twice: by lean's emit of a file of the pair under check (exec/run.mjs compileUnitForTest: the loader's marks,
// the call sites marked) and by TypeScript's plain emit (transpileModule). Both run in this process on the same counting
// stand-in (a proxy that counts each read, write, delete and `in` test by its path), once per value of the member the form
// uses (a function, undefined, null, a number). Compared per form and value: the reads and the writes per path, their
// ORDER (the sequence of events, the arguments' own reads included), the outcome (the value returned, or the thrown error's
// name and text), and four facts of a thrown error read in the program's own realm (instanceof TypeError, its constructor,
// its prototype, Object.prototype.toString). Each form runs in a context of its own (the program's realm), as the unit's
// code does in lean; lean's site object throws through exec/callee-trace.mjs notCallableIn(that context). Every count is
// a count, never a time.
//   node tests/read-parity.mjs [--json]      exit 0 when every form compares equal
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ts = (await import(pathToFileURL(path.join(here, '..', 'common.mjs')).href)).ts;
const { compileUnitForTest } = await import(pathToFileURL(path.join(here, '..', 'exec', 'run.mjs')).href);
const { notCallableIn } = await import(pathToFileURL(path.join(here, '..', 'exec', 'callee-trace.mjs')).href);
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-read-parity-'));

// the forms: each body runs with `o` the stand-in and `k` the member's name; `m` names the member the form calls or reads
const FORMS = [
  ['a plain member call', 'return o.m(1);'],
  ['a chained member call', 'return o.a.m(1);'],
  ['a call on a call\'s result', 'return o.get().m(1);'],
  ['an optional call', 'return o.m?.(1);'],
  ['a nullish form', 'return o.n?.(1) ?? o.m(1);'],
  ['a call of a member read twice by the program', 'const f = o.m; return o.m(f);'],
  ['a logical assignment', 'o.v ||= 1; return o.v;'],
  ['a compound assignment', 'o.v += 1; return o.v;'],
  ['an increment', 'o.v++; return o.v;'],
  ['a destructuring with defaults', 'const { v = 1, w = 2 } = o; return [v, w];'],
  ['a spread', 'return Object.keys({ ...o }).length;'],
  ['an in test', "return 'v' in o;"],
  ['a typeof', 'return typeof o.m;'],
  ['a delete', 'delete o.v; return 0;'],
  ['a for-in', 'let n = 0; for (const key in o) n++; return n;'],
  ['a template with a member', 'return `${o.v}`;'],
  ['a tagged call', 'return o.m`x${1}`;'],
  ['a method called through a computed key', 'return o[k](1);'],
  ['a getter read in a condition', 'if (o.flag) return 1; return 0;'],
  ['a call whose argument is an inline function', 'return o.m(() => 1);'],
  ['an identifier call of a parameter', 'const g = o.m; return g(1);'],
  ['a call in a try whose catch reads the error', 'try { return o.m(1); } catch (e) { return String(e && e.message); }'],
  ['a member call whose argument reads a member', 'return o.m(o.v);'],
  ['a chained call whose arguments read members', 'return o.a.m(o.v, o.w);'],
  ['an identifier call whose argument reads a member', 'const g = o.m; return g(o.v);'],
];
const VALUES = [['a function', (x) => (typeof x === 'number' ? x + 1 : 7)], ['undefined', undefined], ['null', null], ['a number', 3]];

// the counting stand-in: a target with the member set to the value, `a` and `get()` reaching an object with it too,
// `v` a number, `flag` a getter, `n` absent; every operation counted by its path
function standIn(value) {
  const counts = { reads: {}, writes: {}, order: [] };
  const add = (kind, p) => { counts[kind][p] = (counts[kind][p] ?? 0) + 1; counts.order.push(`${kind === 'reads' ? 'get' : 'set'} ${p}`); };
  const wrap = (obj, prefix) => new Proxy(obj, {
    get(t, key, r) { if (typeof key === 'symbol') return Reflect.get(t, key, r); const p = prefix + String(key); add('reads', p); const v = Reflect.get(t, key, r); return v !== null && typeof v === 'object' ? wrap(v, p + '.') : v; },
    set(t, key, v, r) { add('writes', prefix + String(key)); return Reflect.set(t, key, v, r); },
    deleteProperty(t, key) { add('writes', 'delete ' + prefix + String(key)); return Reflect.deleteProperty(t, key); },
    has(t, key) { add('reads', 'in ' + prefix + String(key)); return Reflect.has(t, key); },
  });
  const inner = { m: value };
  const target = { m: value, v: 1, a: inner, get: () => inner };
  Object.defineProperty(target, 'flag', { get() { return true; }, enumerable: true, configurable: true });
  return { o: wrap(target, 'o.'), counts };
}
const outcomeOf = (fn, facts) => { try { const v = fn(); return { returned: JSON.stringify(v) ?? String(v) }; } catch (e) { return { threw: `${e?.name}: ${e?.message}`, facts: facts(e) }; } };
const req = createRequire(import.meta.url);
function load(js, names, files = {}, ctx) {
  const mod = { exports: {} };
  const callbacks = { units: new Map(), capture: (n, fn) => fn };
  const others = new Set();
  const S = new Proxy({ f: (pos, t, g, ...a) => Reflect.apply(g, t, a), nf: notCallableIn(ctx), enter: () => {}, loadInit: (f, n, e) => { throw e; }, current: null, completed: null, fault: null, files: Object.assign(Object.create(null), files), hits: null }, {
    get(t, k) { if (k in t) return t[k]; if (typeof k === 'string') others.add(k); return () => undefined; },
  });
  const params = ['exports', 'require', 'module', '__filename', '__dirname', ...names];
  const fn = vm.compileFunction(js, params, { filename: path.join(tmp, 'unit.js'), parsingContext: ctx });
  fn.call(mod.exports, mod.exports, req, mod, path.join(tmp, 'unit.ts'), tmp, S, callbacks, vm.runInContext('globalThis', ctx));
  return { unit: mod.exports.unit, others };
}
const rows = [], usedOthers = new Set();
for (const [name, body] of FORMS) {
  const src = `export function unit(o: any, k: string = 'm'): unknown {\n  ${body}\n}\n`;
  const abs = path.join(tmp, `form-${rows.length}.ts`); fs.writeFileSync(abs, src);
  let lean = null, plain = null, err = null;
  const ctx = vm.createContext({}); // the program's realm, one per form, both emits in it
  const facts = vm.runInContext('(e) => JSON.stringify([e instanceof TypeError, e?.constructor === TypeError, Object.getPrototypeOf(e) === TypeError.prototype, Object.prototype.toString.call(e)])', ctx);
  try { const c = compileUnitForTest(src, abs); lean = load(c.js, [c.stateName, c.callbackName, c.globalName], { [abs]: c.sites }, ctx); for (const x of lean.others) usedOthers.add(x); } catch (e) { err = `lean emit: ${e?.message}`; }
  try { const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText; plain = load(js, ['__unused_a', '__unused_b', '__unused_c'], {}, ctx); } catch (e) { err = (err ? err + '; ' : '') + `plain emit: ${e?.message}`; }
  const per = [];
  for (const [vname, value] of VALUES) {
    if (err) { per.push({ value: vname, equal: false, why: err }); continue; }
    const a = standIn(value), b = standIn(value);
    const oa = outcomeOf(() => lean.unit(a.o), facts), ob = outcomeOf(() => plain.unit(b.o), facts);
    const same = (x, y) => JSON.stringify(Object.entries(x).sort()) === JSON.stringify(Object.entries(y).sort());
    const reads = same(a.counts.reads, b.counts.reads), writes = same(a.counts.writes, b.counts.writes), order = JSON.stringify(a.counts.order) === JSON.stringify(b.counts.order);
    const outcome = JSON.stringify(oa.returned ?? oa.threw) === JSON.stringify(ob.returned ?? ob.threw), factsSame = JSON.stringify(oa.facts ?? null) === JSON.stringify(ob.facts ?? null);
    per.push({ value: vname, equal: reads && writes && order && outcome && factsSame, ...(reads ? {} : { reads: { lean: a.counts.reads, plain: b.counts.reads } }), ...(writes ? {} : { writes: { lean: a.counts.writes, plain: b.counts.writes } }), ...(order ? {} : { order: { lean: a.counts.order, plain: b.counts.order } }), ...(outcome ? {} : { outcome: { lean: oa, plain: ob } }), ...(factsSame ? {} : { facts: { lean: oa.facts, plain: ob.facts } }) });
  }
  rows.push({ form: name, equal: per.every((x) => x.equal), per });
}
fs.rmSync(tmp, { recursive: true, force: true });
const bad = rows.filter((r) => !r.equal);
for (const r of rows) {
  console.log(`${r.equal ? 'ok  ' : 'FAIL'} ${r.form}`);
  for (const x of r.per) if (!x.equal) console.log(`       ${x.value}: ${JSON.stringify({ reads: x.reads, writes: x.writes, order: x.order, outcome: x.outcome, facts: x.facts, why: x.why })}`);
}
if (usedOthers.size) console.log(`note: the lean emit called site members the test answers with nothing: ${[...usedOthers].sort().join(', ')}`);
if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
const by = (k) => rows.filter((r) => r.per.some((x) => x[k])).map((r) => r.form);
console.log(`read-parity: by column, forms differing: reads ${by('reads').length}, writes ${by('writes').length}, order ${by('order').length}${by('order').length ? ` (${by('order').join('; ')})` : ''}, outcome ${by('outcome').length}, facts ${by('facts').length}${by('facts').length ? ` (${by('facts').join('; ')})` : ''}`);
console.log(`read-parity: ${rows.length - bad.length} of ${rows.length} forms equal${bad.length ? ` — differ: ${bad.map((r) => r.form).join('; ')}` : ''}`);
process.exit(bad.length ? 1 : 0);
