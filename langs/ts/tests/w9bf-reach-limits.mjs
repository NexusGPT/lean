// Lane w9bf-reach-limits (design/w9bf-reach-limits.md): four reach limits of lane B, each a general mechanism.
// 1. instances.mjs (reach-instanceof): the `instanceof` tests of a function read from its own text (a parameter, a
//    destructured field, a method's text), the class operands a module's shim reads back, a stand-in for a host class the
//    sandbox lacks, and a drawn value made an instance with its read fields drawn. Broken: no stand-in, no instance.
// 2. drives.mjs (reach-drive-callbacks): a changed line inside a function nested in the unit is found (not one an array
//    method or an immediate call runs during the unit's own call); such a unit's odd
//    inputs run with no seeded fault (fake.mjs faultDraw), a world recipe's explicit fault still applies. Broken: every
//    input keeps its faults.
// 3. search.mjs loopsOf and changesOf `grow` (reach-loop-depth): the loops that hold a changed line, the parameter chain of
//    the collection driving each and the counts its conditions name; the search grows the drawn collection to them,
//    first among its changes, copying the draw's own elements in turn. Broken: no loop is read, no grow.
// 4. usage.mjs `keys`, forin.mjs, spec.mjs and changesOf `only` (reach-for-in): a for-in, Object.keys or Object.entries
//    key gets a node, `obj[k]` the value node, a match its captured parts; the keys drawn are the literals in reach, a
//    pattern's sample with the captured part's literals appended, and the conversions' texts; the search keeps one key
//    alone, a key holding a literal of the condition over the changed line at tier 0. Broken: none of these.
// 5. The four pairs through exec/run.mjs, one unit each: WITNESS (under --break: PASS-bounded, so the checks fail).
// --break: LEAN_BREAK=reach-instanceof,reach-drive-callbacks,reach-loop-depth,reach-for-in: every part fails. Each name
// alone fails its own part.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ts, loadProgram } from '../common.mjs';
import { classOperands, classShim, instanceTests, instanceTestsOf, standIns, giveInstances } from '../exec/instances.mjs';
import { changeInHanded, quietInput } from '../exec/drives.mjs';
import { loopsOf, changesOf, applyChange, unitBranches, searchPlan } from '../exec/search.mjs';
import { usage } from '../exec/usage.mjs';
import { forInKeys } from '../exec/forin.mjs';
import { specOf } from '../exec/spec.mjs';
import { Environment } from '../exec/fake.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const NAMES = ['reach-instanceof', 'reach-drive-callbacks', 'reach-loop-depth', 'reach-for-in'];
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...NAMES].filter(Boolean).join(',');
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks++; };
const src = (text, name = 'a.ts') => ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true);
const fnOf = (sf, i = 0) => { const st = sf.statements[i]; return ts.isFunctionDeclaration(st) ? st : st.declarationList.declarations[0].initializer; };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9bf-'));
const write = (name, text) => { const f = path.join(tmp, name); fs.writeFileSync(f, text); return f; };

// 1. the instance draws
{
  ok(JSON.stringify(classOperands('a instanceof Key; b instanceof k_1.Key; c instanceof (D)')) === JSON.stringify(['Key', 'k_1.Key', 'D']), 'the class operands of a module, as written');
  ok(/__lean_classes/.test(classShim('x instanceof Key')) && classShim('let x = 1') === '', 'the shim reads the operands back, and is empty without one');
  const t1 = instanceTests(fnOf(src('function rate(e, n) { return e instanceof Key ? Number(e.key) + e.code : n; }')));
  ok(t1.length === 1 && t1[0].param === 0 && t1[0].path.length === 0 && t1[0].cls === 'Key' && t1[0].reads.join() === 'key,code', `a parameter tested, its read fields (${JSON.stringify(t1)})`);
  const t2 = instanceTests(fnOf(src('const f = ({ event }, x) => event instanceof KeyboardEvent ? event.key : x.y instanceof ns.Ev;')));
  ok(t2.length === 2 && JSON.stringify(t2[0].path) === '["event"]' && t2[0].reads.join() === 'key' && t2[1].param === 1 && JSON.stringify(t2[1].path) === '["y"]' && t2[1].cls === 'ns.Ev', `a destructured field and a chain (${JSON.stringify(t2)})`);
  ok(instanceTestsOf(function m(a) { return a instanceof Date; }).length === 1 && instanceTestsOf(({ ev }) => ev instanceof Map).length === 1 && instanceTestsOf({ m(z) { return z instanceof Set; } }.m).length === 1, 'the tests of function values: a function, an arrow, a method');
  const ctx = vm.createContext({});
  const classes = { KeyboardEvent: undefined, Local: undefined };
  const made = standIns({}, ctx, classes, new Set(['KeyboardEvent']), (code) => vm.runInContext(code, ctx));
  ok(made.join() === 'KeyboardEvent' && typeof ctx.KeyboardEvent === 'function' && classes.Local === undefined, `a stand-in for a host class the libs declare, none for another name (${JSON.stringify(made)})`);
  class Key { constructor(k) { this.key = k; } }
  const env = new Environment(7); env.instanceClasses = { Key }; env.shapes = { strings: ['', 'a'], literals: [] };
  const args = [{ code: 3 }, 'x'], args2 = ['prim'];
  ok(giveInstances(env, args, [{ param: 0, path: [], cls: 'Key', reads: ['key', 'code'] }], (t, f) => `i#${f}`) && args[0] instanceof Key && args[0].code === 3 && Object.hasOwn(args[0], 'key'), 'a drawn record made an instance: its own fields kept, a read field drawn');
  ok(giveInstances(env, args2, [{ param: 0, path: ['event'], cls: 'Key', reads: [] }], () => 'p') && args2[0].event instanceof Key, 'a holder that was a primitive becomes one, its field an instance');
}

// 2. the drives
{
  const sf = src(['export function acts(t: any) {', '  const a = t("x");', '  return { on: (k: number) => Math.ceil(k / 3) };', '}'].join('\n'));
  ok(changeInHanded(sf, 'acts', new Set([3])) && !changeInHanded(sf, 'acts', new Set([2])), 'a changed line inside a callback the unit hands out, and one outside it');
  const sf2 = src(['export function u(xs: number[]) {', '  const a = xs.map((x) => Math.ceil(x));', '  const b = (() => 1)();', '  return { a, b, on: (k: number) => k + 1 };', '}'].join('\n'));
  ok(!changeInHanded(sf2, 'u', new Set([2])) && !changeInHanded(sf2, 'u', new Set([3])) && changeInHanded(sf2, 'u', new Set([4])), 'an array method\'s callback and an immediately invoked function are no handed-out function');
  ok(quietInput(true, 1) && !quietInput(true, 2) && !quietInput(false, 1), 'the odd inputs of such a unit run with no seeded fault');
  const env = new Environment(3); let faults = 0;
  for (let k = 0; k < 200; k++) if (env.faultDraw(`p()#${k}`)) faults++;
  env.quietFaults = true; let quiet = 0;
  for (let k = 0; k < 200; k++) if (env.faultDraw(`p()#${k}`)) quiet++;
  env.worldSet = new Map([['fault:p()#1', 'fault']]);
  ok(faults > 5 && quiet === 0 && env.faultDraw('p()#1'), `a quiet input draws no fault (${faults} of 200 before, ${quiet} after), a world recipe's fault still applies`);
}

// 3. the loop depth
{
  const sf = src(['export function tail(xs: number[], o: { rows: { q: number }[] }) {', '  let s = 0, n = 0;', '  for (let i = 0; i < xs.length; i++) {', '    if (i >= 8) s += Math.ceil(xs[i]);', '  }', '  for (const r of o.rows) { n++; if (n % 6 === 0) s += Math.ceil(r.q); }', '  return s;', '}'].join('\n'));
  const node = sf.statements[0];
  const L1 = loopsOf(sf, node, new Set([4])), L2 = loopsOf(sf, node, new Set([6]));
  ok(L1.length === 1 && JSON.stringify(L1[0].at) === '[0]' && L1[0].to.slice(0, 3).join() === '9,8,10', `a counted loop over a parameter: the count one past first (${JSON.stringify(L1)})`);
  ok(L2.length === 1 && JSON.stringify(L2[0].at) === '[1,"rows"]' && L2[0].to[0] === 7, `a for-of over a field of a parameter (${JSON.stringify(L2)})`);
  ok(loopsOf(sf, node, new Set([2])).length === 0, 'no loop holds a line outside the loops');
  const params = [{ spec: { kind: 'array', of: { kind: 'number' } } }, { spec: { kind: 'record', fields: { rows: { spec: { kind: 'array', of: { kind: 'record', fields: { q: { spec: { kind: 'number' } } } } } } } } }];
  const inputs = [[1, 2, 3], { rows: [{ q: 1 }] }];
  const cs = changesOf(inputs, params, {}, { strings: [], numbers: [], loops: [...L1, ...L2] });
  const grows = cs.filter((c) => c.op === 'grow');
  ok(grows.length >= 4 && cs.findIndex((c) => c.op === 'grow') < cs.findIndex((c) => c.op === 'set' && JSON.stringify(c.at) === '[0,0]') && grows.every((c) => c.tier === 0), 'the grow changes, at tier 0, before the elements\' own');
  const g = grows.find((c) => JSON.stringify(c.at) === '[0]' && c.to === 9);
  ok(g && applyChange(inputs, g) && inputs[0].length === 9 && inputs[0][8] === 3 && inputs[0][3] === 1, `grown to the count, the draw's own elements in turn (${JSON.stringify(inputs[0])})`);
}

// 4. the for-in keys
{
  const f = write('forin.ts', [
    'const ATTR = /^(\\w+)\\s+(.+)$/;',
    'export function keyed(data: any, table: Record<string, number>): number {',
    '  let t = 0;',
    '  for (const key in data) {',
    '    if (key === "skip") continue;',
    '    if (key.startsWith("rel ")) continue;',
    '    const m = key.match(ATTR);',
    '    if (m && m[2].endsWith(".samples") && typeof data[key] === "object") for (const fk in data[key]) t += parseFloat(fk);',
    '  }',
    '  for (const [k, v] of Object.entries(table)) if (k === "gold") t += Math.ceil(v);',
    '  return t;',
    '}',
  ].join('\n'));
  const { sf, checker } = loadProgram(f, { project: false });
  const u = usage(sf, 'keyed', checker);
  const d = u.params[0].node, tb = u.params[1].node;
  ok(d.keys && d.keys.compares.includes('skip') && d.keys.includes.includes('rel ') && d.keys.matches.length === 1 && d.keys.groups?.includes.includes('.samples'), 'a for-in key: its compared literals, its prefix, its pattern and the captured part\'s suffix');
  ok(d.value && d.value.typeofs.includes('object') && d.value.keys?.converts.includes('parse'), 'obj[k]: the value node, its own keys converted');
  ok(tb.keys?.compares.includes('gold') && tb.value?.converts.includes('round'), 'Object.entries: the pair\'s key and value');
  const keys = forInKeys(d);
  ok(keys.includes('skip') && keys.includes('rel ') && keys.some((k) => /^\w+\s+.+\.samples$/.test(k)), `the keys drawn: the literals and a pattern's sample with its captured part's suffix (${JSON.stringify(keys)})`);
  ok(forInKeys(d.value).includes('') && forInKeys(d.value).includes('12px'), 'the keys a conversion takes: the texts its family disagrees on');
  const spec = specOf(f, 'keyed', { project: false, usageFrom: f });
  const rec = spec.params[0].spec.options?.find((o) => o.forIn);
  ok(rec && rec.forIn.length === keys.length && keys.every((k) => rec.fields[k]), 'the drawn object holds the keys');
  const bare = JSON.stringify(rec ? rec.fields[keys.find((k) => k.endsWith('.samples'))].spec.boundary?.cmp ?? [] : ['x']);
  ok(!bare.includes('{"t":"object"}'), `a value whose keys a for-in reads is never the bare {} tag (${bare.slice(0, 120)})`);
  const v = Object.fromEntries(keys.map((k) => [k, { '': 1 }]));
  const cs = changesOf([v, {}], spec.params, spec.defs, { strings: [], numbers: [], near: { strings: [], numbers: [], inner: ['.samples'] } });
  const only = cs.filter((c) => c.op === 'only' && c.at.length === 2);
  const deep = only.find((c) => c.at[1].endsWith('.samples'));
  ok(only.length === keys.length && only.every((c) => (c.tier === 0) === c.at[1].endsWith('.samples')), `one key kept alone, the one under the changed line's condition at tier 0 (${only.length} of ${keys.length}: ${JSON.stringify(only.map((c) => [c.at[1], c.tier]))})`);
  const w = [JSON.parse(JSON.stringify(v))];
  ok(applyChange(w, deep) && Object.keys(w[0]).length === 1 && Object.keys(w[0])[0] === deep.at[1], 'the key kept alone');
  const p = write('inner.ts', 'export function f(o: any) {\n  for (const k in o) {\n    if (k === "a") continue;\n    if (k.endsWith(".t")) {\n      return Number(k);\n    }\n  }\n  return 0;\n}\n');
  const b = unitBranches(src(fs.readFileSync(p, 'utf8'), p), 'f', searchPlan(p, p, 'f', (x) => fs.readFileSync(x, 'utf8')).files[path.resolve(p)].table, new Set([5]));
  ok(JSON.stringify(b.literals.near.inner) === '[".t"]', `the literals of the innermost condition over the changed line (${JSON.stringify(b.literals.near.inner)})`);
}

// 5. the pairs, one unit each, through exec/run.mjs
for (const [pair, unit] of [['reach_instanceof', 'keyActions'], ['reach_drive_callbacks', 'rateActions'], ['reach_loop_depth', 'tail'], ['reach_for_in', 'extract']]) {
  const d = path.join(here, 'pairs', pair), out = path.join(tmp, `${pair}.json`);
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--out', out], { encoding: 'utf8', env: { ...process.env, LEAN_SEARCH: '1' }, maxBuffer: 1 << 26 });
  ok(r.status === 0 || r.status === 2, `${pair}: exec/run.mjs ran (exit ${r.status}: ${(r.stderr || '').slice(-300)})`);
  const res = JSON.parse(fs.readFileSync(out, 'utf8'));
  ok(res.verdict === 'WITNESS', `${pair} ${unit}: WITNESS (${res.verdict})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9bf-reach-limits: ${checks} checks pass${BREAK ? ' (--break: expected to fail)' : ''}`);
