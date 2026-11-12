// lane hs-local-equal (design/hs-local-equal.md): local-equal.mjs proves a unit equal from its differing expressions.
// 1. proved: pairs whose differing expressions agree on every value their operands' trusted types allow;
// 2. refused: as many pairs (more) whose expressions differ on some value, or whose types are not true of the values;
// 3. break rows: LEAN_BREAK=hs-local-equal proves nothing; hs-local-equal-trust takes every type as true, so the
//    n8n#42766~h1 shape (`isNaN(value.getTime())`, `value` narrowed from unknown) is proved — the row that says the
//    trust rule is what refuses it.
//   node tests/hs-local-equal.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { localEqual } from '../local-equal.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-local-equal-'));
fs.writeFileSync(path.join(root, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, target: 'es2022', module: 'esnext', lib: ['es2022'] } }));
let n = 0;
// one pair: the unit `f` in a file with the shared lines, its body line `line` on the parent side, `cand` on the candidate
function pair(name, { decl = '', params, parent, candidate, ext = 'ts', ret = '' }) {
  const dir = path.join(root, `${++n}-${name}`); fs.mkdirSync(dir);
  const text = (body) => `${decl}\nexport function f(${params})${ret} {\n${body}\n}\nexport function g(v: any): any { return (v as any).x; }\n`;
  fs.writeFileSync(path.join(dir, `parent.${ext}`), text(parent)); fs.writeFileSync(path.join(dir, `candidate.${ext}`), text(candidate));
  return localEqual({ parent: path.join(dir, `parent.${ext}`), candidate: path.join(dir, `candidate.${ext}`), unit: 'f', project: path.join(root, 'tsconfig.json') });
}
const PROVED = {
  loose_to_strict_numbers: { params: 'a: number, b: number', parent: '  return a == b;', candidate: '  return a === b;' },
  or_to_nullish_object: { decl: 'type O = { x: number };', params: 'o: O | undefined, d: O', parent: '  return o || d;', candidate: '  return o ?? d;' },
  isnan_number: { params: 'n: number', parent: "  return isNaN(n) ? '' : String(n);", candidate: "  return Number.isNaN(n) ? '' : String(n);" },
  isnan_checked_return: { decl: 'function stamp(d: Date): number { return d.getTime(); }', params: 'd: Date', parent: "  return isNaN(stamp(d)) ? '' : d.toISOString();", candidate: "  return Number.isNaN(stamp(d)) ? '' : d.toISOString();" },
  nullish_after_checked_string: { decl: "function name(n: number): string { return n > 0 ? 'p' : 'q'; }", params: 'n: number', parent: "  return name(n) ?? 'undefined';", candidate: '  return name(n);' },
  optional_on_present: { decl: 'type O = { x: number };', params: 'o: O', parent: '  return o?.x;', candidate: '  return o.x;' },
  test_defined_object: { decl: 'type O = { x: number };', params: 'h: O | undefined', parent: '  if (h) return 1;\n  return 2;', candidate: '  if (h !== undefined) return 1;\n  return 2;' },
  erased_syntax: { params: 'a: number, b: number', parent: '  return Math.max(a, b,) + (a);', candidate: '  return Math.max(a, b) + a;' },
};
const REFUSED = {
  loose_string_number: { params: 'a: string, b: number', parent: '  return a == (b as unknown as string);', candidate: '  return a === (b as unknown as string);' },
  or_to_nullish_number: { params: 'n: number | undefined', parent: '  return n || 5;', candidate: '  return n ?? 5;' },
  isnan_string: { params: 's: string', parent: '  return isNaN(s as unknown as number);', candidate: '  return Number.isNaN(s as unknown as number);' },
  isnan_narrowed_unknown: { params: 'value: unknown', parent: "  if (value instanceof Date) return isNaN(value.getTime()) ? '' : value.toISOString();\n  return value;", candidate: "  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString();\n  return value;" },
  optional_on_absent: { decl: 'type O = { x: number };', params: 'o: O | undefined', parent: '  return o?.x;', candidate: '  return o!.x;' },
  loop_bound: { params: 'xs: number[]', parent: '  let s = 0;\n  for (let i = 0; i < xs.length; i++) s += 1;\n  return s;', candidate: '  let s = 0;\n  for (let i = 0; i <= xs.length; i++) s += 1;\n  return s;' },
  untyped_js: { params: 'a, b', parent: '  return a == b;', candidate: '  return a === b;', ext: 'js' },
  order_of_calls: { decl: 'declare function a(): boolean; declare function b(): boolean;', params: '', parent: '  return a() && b();', candidate: '  return b() && a();' },
  test_defined_number: { params: 'h: number | undefined', parent: '  if (h) return 1;\n  return 2;', candidate: '  if (h !== undefined) return 1;\n  return 2;' },
  unchecked_index: { decl: 'type O = { x: number };', params: 'xs: O[], d: O', parent: '  return xs[0] || d;', candidate: '  return xs[0] ?? d;' },
  // a library method's declared return is a claim TypeScript never checked (an own getTime may return anything)
  isnan_library_return: { params: 'd: Date', parent: "  return isNaN(d.getTime()) ? '' : d.toISOString();", candidate: "  return Number.isNaN(d.getTime()) ? '' : d.toISOString();" },
  // n8n#42766 hostValueToJson (a false proof the census found): JSON.stringify is typed string, returns undefined for undefined
  nullish_after_json_stringify: { decl: 'const safeStringify = JSON.stringify;', params: 'v: unknown', parent: "  return safeStringify(v) ?? 'undefined';", candidate: '  return safeStringify(v);' },
  nullish_after_declared_only: { decl: 'declare function ext(n: number): string;', params: 'n: number', parent: "  return ext(n) ?? 'undefined';", candidate: '  return ext(n);' },
  // a property is read twice: TypeScript narrows the second read by the first test, but a getter may answer otherwise
  reread_property_narrowed: { decl: 'type O = { a?: { b: number } };', params: 'o: O', parent: '  return o.a !== undefined && o.a.b;', candidate: '  return o.a !== undefined && o.a?.b;' },
  any_operand: { params: 'v: any', parent: '  return v || 1;', candidate: '  return v ?? 1;' },
  negative_zero: { params: 'n: number', parent: '  return n || 0;', candidate: '  return n ?? 0;' },
};
let bad = 0;
const show = (r) => (r.status === 'decided-equal' ? `PROVED (${r.evidence.sites.map((s) => `${s.cases} cases`).join(', ')})` : `not proved: ${r.why}`);
const env = process.env.LEAN_BREAK;
for (const [name, p] of Object.entries(PROVED)) { const r = pair(name, p); const ok = r.status === 'decided-equal'; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} proved  ${name}: ${show(r)}`); }
for (const [name, p] of Object.entries(REFUSED)) { const r = pair(name, p); const ok = r.status !== 'decided-equal'; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} refused ${name}: ${show(r)}`); }
// the break rows
process.env.LEAN_BREAK = 'hs-local-equal';
{ const r = pair('break_off', PROVED.loose_to_strict_numbers); const ok = r.status !== 'decided-equal'; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} break hs-local-equal: ${show(r)}`); }
process.env.LEAN_BREAK = 'hs-local-equal-trust';
{ const r = pair('break_trust', REFUSED.isnan_narrowed_unknown); const ok = r.status === 'decided-equal'; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} break hs-local-equal-trust proves the narrowed-unknown shape: ${show(r)}`); }
if (env === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = env;
fs.rmSync(root, { recursive: true, force: true });
console.log(bad ? `${bad} FAILED` : `all ${Object.keys(PROVED).length + Object.keys(REFUSED).length + 2} rows hold`);
process.exit(bad ? 1 : 0);
