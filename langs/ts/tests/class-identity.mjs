// (lane m-hard-survivors-class-identity, design/class-identity.md) CLASS IDENTITY PARITY: lean's context against plain Node.
// One unit whose own code answers, for each value and the way it is made: instanceof its class; instanceof Object (Error
// for errors); .constructor === its class; Object.getPrototypeOf(value) === its class's .prototype;
// Object.prototype.toString; Array.isArray. Plain Node runs the plain emit with real arguments of the declared types; its
// record becomes the candidate's constant, and lane B (check.mjs) runs the parent inside lean's context against it: the
// WITNESS holds lean's record. The two instance-test columns must agree for every value; every other difference must be
// one of KNOWN (the constructor and prototype columns the larger route is to turn green, each named), and nothing else.
// Before route 1 (lean a7f4c467d4): 25 of 28 values and 52 of 168 cells of the first table differed. No time is read.
//   node tests/class-identity.mjs [--survey]      exit 0 when every check holds (--survey prints every difference)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ts = (await import(pathToFileURL(path.join(here, '..', 'common.mjs')).href)).ts;
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-class-identity-'));
const COLS = ['instanceof its class', 'instanceof Object or Error', 'constructor', 'prototype', 'toString', 'isArray'];
const UNIT = `import * as path from 'node:path';
import { Buffer } from 'node:buffer';
const one = (f: () => unknown): unknown => { try { return f(); } catch (e: any) { return 'threw: ' + String(e && e.message); } };
const facts = (v: any, C: any, also: any = Object): unknown[] => [one(() => v instanceof C), one(() => v instanceof also), one(() => v?.constructor === C), one(() => Object.getPrototypeOf(v) === C.prototype), one(() => Object.prototype.toString.call(v)), one(() => Array.isArray(v))];
const caught = (f: () => unknown): any => { try { f(); return 'no throw'; } catch (e) { return e; } };
class MyErr extends Error {}
class Plain {}
class SubArr extends Array {}
class Even { static [Symbol.hasInstance](n: unknown) { return typeof n === 'number' && n % 2 === 0; } }
export async function unit(p: Promise<number>, a: number[], rec: Record<string, number>, m: Map<string, number>, s: Set<number>, d: Date, r: RegExp, u: Uint8Array): Promise<string> {
  const out: Record<string, unknown> = {};
  const nul: any = null;
  out['engine TypeError (a member read of null)'] = one(() => facts(caught(() => nul.x), TypeError, Error));
  out['engine RangeError (an invalid array length)'] = one(() => facts(caught(() => new Array(-1)), RangeError, Error));
  // @ts-ignore
  out['engine ReferenceError (an undeclared name)'] = one(() => facts(caught(() => notDeclaredAnywhere), ReferenceError, Error));
  out['engine SyntaxError (JSON.parse of bad text)'] = one(() => facts(caught(() => JSON.parse('{')), SyntaxError, Error));
  out['engine URIError (a bad percent sequence)'] = one(() => facts(caught(() => decodeURIComponent('%')), URIError, Error));
  let rej: any = 'no throw'; try { await (async () => nul.x)(); } catch (e) { rej = e; }
  out['engine TypeError (a rejected await)'] = one(() => facts(rej, TypeError, Error));
  out['program new Error'] = one(() => facts(new Error('x'), Error, Error));
  out['program new TypeError'] = one(() => facts(new TypeError('x'), TypeError, Error));
  out['program subclass of Error'] = one(() => facts(new MyErr('x'), MyErr, Error));
  out['program array literal'] = one(() => facts([1], Array));
  out['program record literal'] = one(() => facts({ a: 1 }, Object));
  out['program promise (an async function result)'] = one(() => facts((async () => 1)(), Promise));
  out['program new Map'] = one(() => facts(new Map(), Map));
  out['program new Set'] = one(() => facts(new Set(), Set));
  out['program new Date'] = one(() => facts(new Date(0), Date));
  out['program regular expression'] = one(() => facts(/x/, RegExp));
  out['program new Uint8Array'] = one(() => facts(new Uint8Array(1), Uint8Array));
  out['handed Promise'] = one(() => facts(p, Promise));
  out['handed array'] = one(() => facts(a, Array));
  out['handed record'] = one(() => facts(rec, Object));
  out['handed Map'] = one(() => facts(m, Map));
  out['handed Set'] = one(() => facts(s, Set));
  out['handed Date'] = one(() => facts(d, Date));
  out['handed RegExp'] = one(() => facts(r, RegExp));
  out['handed Uint8Array'] = one(() => facts(u, Uint8Array));
  let fe: any = 'no throw'; try { await fetch('http://127.0.0.1:9/none'); } catch (e) { fe = e; }
  out['handed fetch failure'] = typeof fe === 'string' ? fe : one(() => facts(fe, TypeError, Error));
  out['builtin module value (path.parse)'] = one(() => facts(path.parse('/a/b.c'), Object));
  out['builtin module value (Buffer.from)'] = one(() => facts(Buffer.from('a'), Uint8Array));
  out['control: a plain class of the program'] = one(() => facts(new Plain(), Plain));
  out['control: a subclass of Array of the program'] = one(() => facts(new SubArr(), SubArr, Array));
  out['control: an array is no instance of a plain class'] = one(() => [[1] instanceof Plain, ({}) instanceof SubArr]);
  out['control: a record is no Array, a string no Object, an empty-prototype record no Object'] = one(() => [({}) instanceof Array, ('s' as any) instanceof Object, Object.create(null) instanceof Object]);
  out['control: a program own instance rule is kept'] = one(() => [(2 as any) instanceof Even, (3 as any) instanceof Even]);
  out['control: a right side that is no class throws'] = one(() => ({}) instanceof (5 as any));
  return JSON.stringify(out);
}
`;
// the differences route 1 leaves (the constructor and prototype columns, a lean stand-in's own shape): each by its cell
const KNOWN = new Set(JSON.parse(fs.readFileSync(path.join(here, 'class-identity.known.json'), 'utf8')));
const js = ts.transpileModule(UNIT, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const mod = { exports: {} }; new Function('exports', 'require', 'module', js)(mod.exports, createRequire(import.meta.url), mod);
const plain = JSON.parse(await mod.exports.unit(Promise.resolve(1), [1], { a: 1 }, new Map([['a', 1]]), new Set([1]), new Date(0), /x/, new Uint8Array([1])));
fs.writeFileSync(path.join(dir, 'parent.ts'), UNIT);
fs.writeFileSync(path.join(dir, 'candidate.ts'), UNIT.replace(/export async function unit\(([^)]*)\): Promise<string> \{[\s\S]*\n\}\n$/, (all, params) => `export async function unit(${params}): Promise<string> {\n  return ${JSON.stringify(JSON.stringify(plain))};\n}\n`));
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'unit', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', path.join(dir, 'verdict.json')], { encoding: 'utf8', timeout: 900000, env: process.env });
let v = null; try { v = JSON.parse(fs.readFileSync(path.join(dir, 'verdict.json'), 'utf8')); } catch { v = null; }
fs.rmSync(dir, { recursive: true, force: true });
if (!v) { console.log(`class-identity: no verdict (exit ${r.status}): ${String(r.stderr).slice(-300)}`); process.exit(1); }
const w = v.witness ?? {};
let lean = plain; // no WITNESS: lean's record is plain Node's on every input
if (w.parent?.outcome) { try { lean = JSON.parse(w.parent.outcome.returned); } catch { lean = null; } }
if (!lean) { console.log(`class-identity: lean's record unread: ${JSON.stringify(w.parent?.outcome ?? null).slice(0, 300)}`); process.exit(1); }
const diffs = [];
for (const k of Object.keys(plain)) {
  const P = plain[k], L = lean[k];
  if (Array.isArray(P) && Array.isArray(L) && P.length === L.length) { P.forEach((x, i) => { if (JSON.stringify(x) !== JSON.stringify(L[i])) diffs.push({ cell: `${k} | ${COLS[i] ?? i}`, plain: x, lean: L[i], instanceTest: i <= 1 }); }); }
  else if (JSON.stringify(P) !== JSON.stringify(L)) diffs.push({ cell: `${k} | whole`, plain: P, lean: L, instanceTest: true });
}
if (process.argv.includes('--survey')) { for (const d of diffs) console.log(JSON.stringify(d)); console.log(JSON.stringify(diffs.map((d) => d.cell))); }
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const inst = diffs.filter((d) => d.instanceTest);
// an instance-test cell may differ only where lean's draw of the parameter is a stand-in of another shape (KNOWN_DRAW)
const KNOWN_DRAW = new Set(['handed Uint8Array | instanceof its class']);
const instBad = inst.filter((d) => !KNOWN_DRAW.has(d.cell));
check('every instance-test cell agrees with plain Node (but a named draw stand-in)', instBad.length === 0, instBad.map((d) => `${d.cell} (plain ${JSON.stringify(d.plain)}, lean ${JSON.stringify(d.lean)})`).join('; '));
const unknown = diffs.filter((d) => !d.instanceTest && !KNOWN.has(d.cell));
check('every other difference is a known one', unknown.length === 0, unknown.map((d) => `${d.cell} (plain ${JSON.stringify(d.plain)}, lean ${JSON.stringify(d.lean)})`).join('; '));
const green = [...KNOWN].filter((k) => !diffs.some((d) => d.cell === k));
if (green.length) console.log(`now agreeing with plain Node (known before): ${green.join('; ')}`);
console.log(`class-identity: ${diffs.length} cells differ (${KNOWN.size} known); ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
