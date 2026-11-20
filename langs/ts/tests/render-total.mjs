#!/usr/bin/env node
// The render is total or says so (lane m-merge-lean-render-total). Lane B compares what it renders (exec/fake.mjs
// render); a part of a value the render does not show is a change no run can see, and the unit reads "the same on the
// inputs drawn" falsely. Each case, from the lead's probes (/root/fast/kinds-lead.mjs, kinds-lead2.mjs): a made-up unit
// whose result (a function) or top-level value (the module unit) differs only in that kind, run by exec/run.mjs; every
// kind of both probes is a case (53), beside three controls.
//   readable kinds: shown, so the sides differ: WITNESS
//   a kind the render cannot show without changing it (an iterator, a WeakRef, a WeakMap): never the same, the row ASKs
//     and its reason names the kind
//   controls, the same value on both sides: PASS-bounded
// The module cases run with the local-name rule off (LEAN_BREAK=import-bind-local): the render alone decides them.
// Run: node langs/ts/tests/render-total.mjs   (LEAN_BREAK=render-total: red)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const lean = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-render-total-'));
let fail = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); if (!ok) fail++; };
const F = (body) => `export function use(x: number): unknown {\n  ${body}\n}\n`;
const MOD = (v) => `const V = ${v};\nexport function use(): unknown {\n  return V;\n}\n`;
// [unit, parent, candidate, expected verdict, words the reason must hold (ASK)]
const W = 'WITNESS', A = 'ASK', P = 'PASS-bounded';
// the module unit: a top-level value that changes, an unchanged function reads it (kinds-lead.mjs)
const MODULE = {
  number: ['3', '4', W], string: ["'a'", "'b'", W], bigint: ['3n', '4n', W], array: ['[1, 2]', '[1, 3]', W], object: ['{ a: 1 }', '{ a: 2 }', W],
  regexp_pattern: ['/^a$/', '/^b$/', W], regexp_flags: ['/a/', '/a/i', W], regexp_built: ["new RegExp('^a$')", "new RegExp('^b$')", W],
  date: ['new Date(0)', 'new Date(1)', W], noproto: ['{ __proto__: null, a: 1 }', '{ __proto__: null, a: 2 }', W],
  map: ["new Map([['a', 1]])", "new Map([['a', 2]])", W], set: ['new Set([1])', 'new Set([2])', W],
  typed_array: ['new Uint8Array([1])', 'new Uint8Array([2])', W], error: ["new Error('a')", "new Error('b')", W],
  url: ["new URL('https://a.example/')", "new URL('https://b.example/')", W], boxed: ['new String("a")', 'new String("b")', W],
  symbol: ["Symbol('a')", "Symbol('b')", W],
  func: ['(x: number) => x + 1', '(x: number) => x + 2', P], // a function value is a numbered handle: the local-name rule asks for it (off here)
  class_instance: ['new (class { v = 1 })()', 'new (class { v = 2 })()', W], getter: ['{ get a() { return 1; } }', '{ get a() { return 2; } }', W],
  nested_regexp: ['{ r: /^a$/ }', '{ r: /^b$/ }', W], array_of_regexp: ['[/^a$/]', '[/^b$/]', W],
  // (lane m-merge-lean-weak-count) was ASK naming WeakMap: the render could not know the map was whole. The sandbox's
  // WeakMap counts its entries now: none was written, the render reaches all of them (none), the map is whole
  weakmap: ['new WeakMap()', 'new WeakMap()', P],
};
// a function's result: its body changes so that the result differs on every input (kinds-lead2.mjs)
const RESULT = {
  returns_number: ['return x + 1;', 'return x + 2;', W],
  returns_regexp_literal: ['return /^a$/;', 'return /^b$/;', W],
  returns_regexp_flags: ['return /a/;', 'return /a/i;', W],
  returns_object_with_regexp: ['return { test: /\\.ts$/, n: x };', 'return { test: /\\.tsx?$/, n: x };', W],
  returns_array_of_regexp: ['return [/^a$/, x];', 'return [/^b$/, x];', W],
  returns_regexp_built: ["return new RegExp('^a$');", "return new RegExp('^b$');", W],
  returns_date: ['return new Date(x);', 'return new Date(x + 1);', W],
  returns_map: ["return new Map([['a', x]]);", "return new Map([['a', x + 1]]);", W],
  returns_set: ['return new Set([x]);', 'return new Set([x + 1]);', W],
  returns_typed_array: ['return new Uint8Array([1]);', 'return new Uint8Array([2]);', W],
  returns_array_buffer: ['return new Uint8Array([1]).buffer;', 'return new Uint8Array([2]).buffer;', W],
  returns_error: ["return new Error('a');", "return new Error('b');", W],
  throws_error: ["throw new Error('a');", "throw new Error('b');", W],
  throws_type: ["throw new TypeError('a');", "throw new RangeError('a');", W],
  returns_promise: ['return Promise.resolve(1);', 'return Promise.resolve(2);', W],
  returns_function: ['return (y: number) => y + 1;', 'return (y: number) => y + 2;', W],
  returns_class_instance: ['class A { v = 1 } return new A();', 'class A { v = 2 } return new A();', W],
  returns_instance_method: ['class A { m() { return 1; } } return new A();', 'class A { m() { return 2; } } return new A();', P], // the method is never called: the reach rule's (no input completes the line), not the render's
  returns_symbol: ["return Symbol('a');", "return Symbol('b');", W],
  // (lane m-merge-lean-render-whole) was ASK naming iterator: an iterator is now read by the steps lean takes (a drive's,
  // a program's commands, and at a program's end on to its end, both sides alike), and these yield 1 against 2
  returns_generator: ['function* g() { yield 1; } return g();', 'function* g() { yield 2; } return g();', W],
  returns_iterator: ['return [1][Symbol.iterator]();', 'return [2][Symbol.iterator]();', W],
  returns_weakref: ['return new WeakRef({ a: 1 });', 'return new WeakRef({ a: 2 });', A, /WeakRef/],
  returns_proxy: ['return new Proxy({}, { get: () => 1 });', 'return new Proxy({}, { get: () => 2 });', W],
  returns_nan_vs_zero: ['return NaN;', 'return 0;', W],
  returns_neg_zero: ['return 0;', 'return -0;', W],
  returns_undefined_vs_missing: ['return { a: undefined };', 'return {};', W],
  returns_sparse: ['return [1, , 3];', 'return [1, undefined, 3];', W],
  returns_nonenumerable: ["const o = {}; Object.defineProperty(o, 'h', { value: 1 }); return o;", "const o = {}; Object.defineProperty(o, 'h', { value: 2 }); return o;", W],
  returns_symbol_key: ["return { [Symbol.for('k')]: 1 };", "return { [Symbol.for('k')]: 2 };", W],
  returns_proto_field: ['return Object.create({ p: 1 });', 'return Object.create({ p: 2 });', W],
  // controls: the same value on both sides
  same_regexp: ['return /^a$/;', 'return /^a$/;', P],
  same_symbol_key: ["return { [Symbol.for('k')]: x };", "return { [Symbol.for('k')]: x };", P],
  same_array_buffer: ['return new Uint8Array([1]).buffer;', 'return new Uint8Array([1]).buffer;', P],
};
// [unit, parent, candidate, expected verdict, words the reason must hold (ASK)]
const CASES = {
  ...Object.fromEntries(Object.entries(MODULE).map(([k, [p, c, w, words]]) => [`module_${k}`, ['(module)', MOD(p), MOD(c), w, words]])),
  ...Object.fromEntries(Object.entries(RESULT).map(([k, [p, c, w, words]]) => [k, ['use', F(p), F(c), w, words]])),
};
for (const [k, [unit, p, c, want, words]] of Object.entries(CASES)) {
  const d = path.join(tmp, k); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'parent.ts'), p); fs.writeFileSync(path.join(d, 'candidate.ts'), c);
  const res = path.join(d, 'run.json');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, unit === '(module)' ? 'import-bind-local' : null].filter(Boolean).join(',') };
  if (!env.LEAN_BREAK) delete env.LEAN_BREAK;
  const r = spawnSync(process.execPath, [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--no-project', '--out', res], { cwd: lean, env, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 300000 });
  fs.writeFileSync(path.join(d, 'run.log'), `${r.stdout}\n${r.stderr}`);
  let j = {}; try { j = JSON.parse(fs.readFileSync(res, 'utf8')); } catch (e) { j = { verdict: null, reason: `no result: ${e.message}` }; }
  const ok = j.verdict === want && (!words || words.test(String(j.reason ?? '')));
  check(`${k}: ${want}${words ? ' naming ' + words.source : ''}`, ok, `verdict ${j.verdict}: ${String(j.reason ?? '').slice(0, 180)}`);
}
if (fail) console.log(`kept for reading: ${tmp}`); else fs.rmSync(tmp, { recursive: true, force: true });
console.log(fail ? `render-total: ${fail} check(s) failed` : 'render-total: every check passes');
process.exit(fail ? 1 : 0);
