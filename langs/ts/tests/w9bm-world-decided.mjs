// Lane w9bm-world-decided (design/w9bm-world-decided.md): the reach search climbs the gates the world decides.
// 1. meet (w9bm-meet): meetTable finds the equalities and the one-argument lookups of a changed function; meetPairOf
//    records a pair that did not meet (a lookup's argument against the collection's primitive keys, a key the world
//    answered as a handle at its own path); meetValues and worldMeetChanges give the leaf changes that meet it (an
//    input's leaf, a primitive inside a typed answer of the same type, any primitive on an untyped path).
// 2. unblock (w9bm-unblock): unblockChanges sets the answers a run that threw consumed, latest first, to a handle (a
//    fault taken back); searchInputs climbs a run such a change took further though it reached no target.
// 3. free-this (w9bm-free-this): readsOwnThis, a free function's own `this` (never an arrow's, never a nested one's).
// 4. define-on-handle (w9bm-define-on-handle): Object.defineProperty on a handle is a recorded `define`, read back.
// 5. module-state (w9bm-module-state): stateCellsOf, an exported `let` that starts absent and a function assigns.
// 6. absorb (w9bm-absorb): meetTable's flag and product tests against 0, absorbPairOf.
// 7. The pairs through exec/run.mjs (lane B, --n 30, seed 1): world_meet_lookup, world_meet_field, world_unblock,
//    world_free_this, world_define_handle, world_module_state, world_flag_zero: WITNESS; each PASS-bounded under its
//    own break.
// --break: every mechanism of the lane broken (parts 1 to 7 fail); --break=<name>: that one, its parts fail.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const NAMES = ['w9bm-meet', 'w9bm-unblock', 'w9bm-free-this', 'w9bm-define-on-handle', 'w9bm-module-state', 'w9bm-absorb'];
const arg = process.argv.find((a) => a.startsWith('--break'));
const BREAK = arg ? (arg === '--break' ? NAMES : arg.slice('--break='.length).split(',')) : [];
if (BREAK.length) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...BREAK].filter(Boolean).join(',');
const { ts } = await import('../common.mjs');
const { meetTable, meetPairOf, meetHeld, meetValues, worldMeetChanges, unblockChanges, absorbPairOf, searchInputs, searchPlan, MEET_TIER } = await import('../exec/search.mjs');
const { readsOwnThis } = await import('../exec/spec.mjs');
const { stateCellsOf } = await import('../exec/run.mjs');
const { Environment } = await import('../exec/fake.mjs');
const { broken } = await import('../break.mjs');

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9bm-'));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const sfOf = (src, name = 'a.ts') => ts.createSourceFile(name, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);

// 1. meet
{
  const src = 'export function f(rows: Map<string, number>, a: string, b: string) {\n  if (rows.get(a) === undefined) return 0;\n  if (a !== b) return 1;\n  return [1].includes(2) ? 2 : 3;\n}\nconst x = 1 === 2;\n';
  const sf = sfOf(src), fn = sf.statements[0];
  const t = meetTable(sf, [[fn.getStart(sf), fn.end]]);
  ok(t.filter((e) => e.kind === 'lookup').length === 2 && t.filter((e) => e.kind === 'compare').length === 2, `meetTable: two lookups and two comparisons inside the function, none outside (${JSON.stringify(t.map((e) => e.kind))})`);
  const handle = new Proxy(function () {}, { get: (o, k) => (k === '__isFake' ? true : k === '__fakePath' ? 'svc.rows()#1[0].id' : undefined) });
  const pairs = meetPairOf(meetHeld(new Map([[handle, 1], ['k1', 2]])), 'mine');
  ok(Array.isArray(pairs) && pairs.some((p) => p.lookup && p.a === 'mine' && p.bs[0] === 'k1') && pairs.some((p) => p.at === 'svc.rows()#1[0].id' && p.bs[0] === 'mine'), `meetPairOf: a lookup's argument against the primitive key, a handle key at its own path (${JSON.stringify(pairs)})`);
  ok(meetPairOf(meetHeld(new Map([['mine', 1]])), 'mine') === null, 'meetPairOf: a key that meets is no pair');
  const cmp = meetPairOf(meetHeld('owner-a'), 'owner-b');
  ok(cmp && cmp.a === 'owner-a' && cmp.bs[0] === 'owner-b' && JSON.stringify(meetValues([cmp], 'owner-b')) === '["owner-a"]', `a compared pair is met from either side (${JSON.stringify(cmp)})`);
  const leaves = [{ path: 'this.started', keys: ['path'], value: 'p1' }, { path: 'svc.get()#1', keys: [], value: null }, { path: 'this.count', keys: ['n'], value: 3 }];
  const w = worldMeetChanges(leaves, [{ a: 'p2', bs: ['p1'] }, { a: 'id-9', bs: [null], lookup: true }, { a: 3, bs: ['three'] }], new Set(['svc.get()#1']));
  const has = (p, v) => w.some((c) => c.op === 'world' && c.at[1] === p && Object.is(c.value, v));
  ok(has('this.started', 'p2'), `a primitive inside a typed answer takes the other side's value of its type (${JSON.stringify(w)})`);
  ok(has('svc.get()#1', 'id-9'), 'an untyped answer holding a lookup\'s key takes the argument');
  ok(!has('this.count', 'three'), 'a typed number never takes a string');
  ok(w.every((c) => c.tier === MEET_TIER + 1) && !broken('w9bm-meet'), 'world meets go after the input\'s own');
}

// 2. unblock
{
  const answered = [{ path: 'a', kind: 'fake' }, { path: 'a.b', kind: 'null' }, { path: 'fault:a.c()#1', kind: 'fault' }, { path: 'a.d', kind: 'fake' }];
  const u = unblockChanges(answered, true);
  ok(u.length === 2 && u[0].at[1] === 'fault:a.c()#1' && u[0].value === 'ok' && u[1].at[1] === 'a.b' && u[1].value === 'fake', `unblockChanges: the answers that are no handle, latest first; a fault taken back (${JSON.stringify(u)})`);
  ok(unblockChanges(answered, false).length === 0, 'a run that did not throw has none');
  // a gate behind three answers a draw makes null: each unblock step takes the run one answer further, the third reaches the target
  const run = async (recipe) => { const set = new Set(recipe.changes.map((c) => c.at[1])); let k = 0; while (k < 3 && set.has(`w${k}`)) k++; return { status: 'equal', hits: new Set(k === 3 ? ['T'] : []), further: recipe.changes.length > 0 && recipe.changes.every((c) => c.unblock) }; };
  const changes = async (recipe) => { const set = new Set(recipe.changes.map((c) => c.at[1])); let k = 0; while (k < 3 && set.has(`w${k}`)) k++; return k < 3 ? unblockChanges([{ path: `w${k}`, kind: 'null' }], true) : []; };
  const r = await searchInputs({ seed: 1, targets: ['T'], start: [{ input: 0, hits: new Set() }], run, changes, maxInputs: 30, maxMs: 60_000, onDiff: () => false });
  ok(r.reached === 1 && r.tried === 3, `searchInputs climbs the runs an unblock change took further (${r.stop}, reached ${r.reached}, tried ${r.tried})`);
}

// 3. free-this
{
  const sf = sfOf('export function a(m) { return this.owner; }\nexport const b = (m) => this;\nexport function c(m) { return function () { return this; }; }\nexport function d(this: any, m) { return this.x; }\n');
  const [a, b, c] = [sf.statements[0], sf.statements[1].declarationList.declarations[0].initializer, sf.statements[2]];
  ok(readsOwnThis(a) && !readsOwnThis(b) && !readsOwnThis(c), 'readsOwnThis: a declaration\'s own `this`; never an arrow\'s, never a nested function\'s');
  // through the spec: a free function reading this is flagged, a declared `this` parameter is not
  const f = path.join(tmp, 'free.ts'); fs.writeFileSync(f, 'export function relay(m: string) { return (this as any).owner; }\nexport function bound(this: { owner: string }, m: string) { return this.owner; }\n');
  const { specOf } = await import('../exec/spec.mjs');
  const sp = (u) => { try { return specOf(f, u, { project: false }); } catch { return null; } };
  const r1 = sp('relay'), r2 = sp('bound');
  ok(r1?.freeThis === true && !r2?.freeThis && r2?.thisParam === true, `spec.freeThis: set for the undeclared receiver only (${r1?.freeThis}, ${r2?.freeThis})`);
}

// 4. define-on-handle
{
  const env = new Environment(1);
  const h = env.fake('arg0');
  Object.defineProperty(h, 'label', { configurable: true, get() { return 'L'; } });
  ok(env.trace.some((e) => e.op === 'define' && e.path === 'arg0.label' && e.args[0] === 'accessor:get'), `the define is a recorded request (${JSON.stringify(env.trace.map((e) => e.op + ' ' + e.path))})`);
  ok(h.label === 'L', 'a read of the defined property is what was defined');
  delete h.label;
  ok(h.label !== 'L', 'deleted, the property is the world\'s again');
}

// 5. module-state
{
  const cells = stateCellsOf(sfOf('export let a = null;\nexport let b;\nexport let c = 1;\nexport const d = null;\nlet e = null;\nexport let f = undefined;\nexport function set(x) { a = x; b = x; c = x; e = x; }\n'));
  ok(JSON.stringify(cells.sort()) === '["a","b"]', `stateCellsOf: exported, starting absent, assigned in a function (${JSON.stringify(cells)})`);
}

// 6. absorb
{
  const src = 'export function g(e) { if ((e.f & FLAG) !== 0) return 1; if (0 === e.n * e.w) return 2; if ((e.f | FLAG) !== 0) return 3; return 4; }\nconst FLAG = 4;\n';
  const sf = sfOf(src), fn = sf.statements[0];
  const t = meetTable(sf, [[fn.getStart(sf), fn.end]]);
  ok(t.filter((e) => e.kind === 'absorb').length === 2, `meetTable: the & and the * compared with 0, not the | (${JSON.stringify(t.map((e) => e.kind))})`);
  const handle = new Proxy(function () {}, { get: (o, k) => (k === '__isFake' ? true : k === '__fakePath' ? 'state:ctx.ts.current.f' : undefined) });
  ok(JSON.stringify(absorbPairOf(handle)) === JSON.stringify({ at: 'state:ctx.ts.current.f', bs: [0] }) && absorbPairOf(0) === null && absorbPairOf(7)?.bs[0] === 0, 'absorbPairOf: a handle at its path, a nonzero number, met with 0');
}

// 7. the pairs through lane B
const PAIRS = [['world_meet_lookup', 'Planner.plan', 'w9bm-meet'], ['world_meet_field', 'Runner.restart', 'w9bm-meet'], ['world_unblock', 'reload', 'w9bm-unblock'], ['world_free_this', 'relay', 'w9bm-free-this'], ['world_define_handle', 'track', 'w9bm-define-on-handle'], ['world_module_state', 'announce', 'w9bm-module-state'], ['world_flag_zero', 'reload', 'w9bm-absorb,w9bm-unblock']];
for (const [pair, unit, mech] of PAIRS) {
  const d = path.join(here, 'pairs', pair), out = path.join(tmp, `${pair}.json`);
  const r = spawnSync('node', [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env: process.env, maxBuffer: 1 << 26 });
  let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none */ }
  ok(got?.verdict === 'WITNESS', `pair ${pair} ${unit}: WITNESS (${got?.verdict ?? `exit ${r.status}: ${(r.stderr || '').slice(-200)}`}; PASS-bounded under ${mech})`);
}

fs.rmSync(tmp, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`w9bm-world-decided: ${checks} checks, ${failed.length} failed${BREAK.length ? ` (--break ${BREAK.join(',')}: expected to fail)` : ''}`);
process.exit(failed.length ? 1 : 0);
