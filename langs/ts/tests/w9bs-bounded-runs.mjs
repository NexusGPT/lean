// Lane w9bs-bounded-runs (design/w9bs-bounded-runs.md): hard bugs whose bounded runs saw no difference because the input
// that separates the versions was never drawn or never completed.
// 1. spec.mjs (jsdoc-this): a free function whose JSDoc declares its receiver (`@this {T}`) draws it from T as its first
//    slot, as a TypeScript `this` parameter is drawn; a function without one, a TypeScript `this` parameter and a method
//    keep their slots. Broken: no receiver slot.
// 2. fake.mjs (fake-define): a property defined on a world object is a write on the trace, with its value or the
//    accessors it installs, as a set and a delete are. Broken: no such record.
// 3. fake.mjs (fake-finite-depth): a member the world answers past FAKE_DEPTH reads, or FAKE_PATH characters, is a leaf
//    (null), on an ordinary input and on a full-world input; a walk along the world's links ends there on every seed,
//    and an answer above the depth is the same as without the rule. Broken: the walk reaches the path budget.
// The pairs jsdoc_this and world_walk (tests/run.mjs, tests/lib-break.mjs) run the three end to end.
// --break: LEAN_BREAK=jsdoc-this,fake-define,fake-finite-depth: parts 1 to 3 fail. Each name alone fails its own part.
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { specOf } from '../exec/spec.mjs';
import { Environment, BudgetError, enterWorld, FAKE_DEPTH, FAKE_PATH } from '../exec/fake.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'jsdoc-this', 'fake-define', 'fake-finite-depth'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { assert.ok(c, m); checks++; };
const part = (name, f) => { try { f(); } catch (e) { failed.push(`${name}: ${e.message}`); } };
const pair = (name, file) => path.join(here, 'pairs', name, file);

// 1. the receiver a JSDoc `@this` declares
part('jsdoc-this', () => {
  const clip = specOf(pair('jsdoc_this', 'parent.js'), 'clip', { project: false });
  ok(clip.thisParam === true && clip.params.length === 2 && clip.params[0].name === 'this' && clip.params[1].name === 'text', `clip: the receiver is the first slot (${JSON.stringify(clip.params.map((p) => p.name))})`);
  const recv = clip.params[0].spec.kind === 'ref' ? clip.defs[clip.params[0].spec.key] : clip.params[0].spec;
  ok(recv?.kind === 'record' && recv.fields.prefix?.spec.kind === 'string' && recv.fields.limit?.spec.kind === 'number', `clip: the receiver is drawn from its declared type (${JSON.stringify(recv)})`);
  ok(clip.declared.params[0].name === 'this', 'clip: the declaration a new unit is checked against holds the receiver too');
  const relay = specOf(pair('jsdoc_this', 'parent.js'), 'relay', { project: false });
  ok(relay.thisParam === true && relay.params[0].name === 'this' && relay.params[1].name === 'sig', 'relay: the receiver, then the signal');
  // a function with no @this, and a TypeScript `this` parameter, keep their slots
  const plain = specOf(pair('world_walk', 'parent.js'), 'climb', { project: false });
  ok(plain.thisParam === false && plain.params.map((p) => p.name).join() === 'id', 'climb: no receiver declared, no slot');
});

// 2. a define on a world object
part('fake-define', () => {
  const env = new Environment(1);
  const sig = env.fake('arg0');
  Object.defineProperty(sig, 'handledBy', { configurable: true, get: () => 1 });
  Object.defineProperty(sig, 'mark', { configurable: true, value: 7 });
  delete sig.handledBy;
  const ops = env.trace.map((e) => `${e.op} ${e.path} ${JSON.stringify(e.args)}`);
  ok(ops.includes('define arg0.handledBy ["accessor:get"]'), `the accessor define is on the trace (${JSON.stringify(ops)})`);
  ok(ops.includes('define arg0.mark [7]'), 'the data define is on the trace with its value');
  ok(ops.indexOf('define arg0.handledBy ["accessor:get"]') < ops.indexOf('delete arg0.handledBy []'), 'in the order the unit made them');
  const env2 = new Environment(1); env2.fake('arg0').plain = 1;
  ok(env2.trace.length === 1 && env2.trace[0].op === 'set', 'a set stays a set');
});

// 3. a fake tree is finite
part('fake-finite-depth', () => {
  ok(FAKE_DEPTH >= 16 && FAKE_PATH < 400, 'the leaf comes past any chain a unit writes out and before the path budget');
  const walk = (env) => { // the walk of the world_walk pair, on the fake environment
    let node = env.fake('module:region-store').locate('x'), steps = 0;
    while (node !== null && node !== undefined) {
      const links = [node.enclosingContainer, node.attachedHolder, node.owningRegion, node.surroundingGroup, node.outerScopeRef, node.hostingParent];
      node = links.find((x) => x !== null && (typeof x === 'object' || typeof x === 'function')) ?? null; steps++;
    }
    return steps;
  };
  for (let seed = 1; seed <= 6; seed++) {
    let r; try { r = walk(new Environment(seed)); } catch (e) { r = e instanceof BudgetError ? `budget: ${e.message}` : `threw ${e.message}`; }
    ok(typeof r === 'number', `seed ${seed}: the walk ends (${r})`);
  }
  // a full-world input: every read a handle, but the tree still ends
  const env = new Environment(1); enterWorld(env, { params: [], walkFrom: 0 }, 4, []);
  ok(env.world, 'input 4 is a full-world input');
  let r; try { r = walk(env); } catch (e) { r = `budget: ${e.message}`; }
  ok(typeof r === 'number' && r > 8, `the full-world walk ends past eight steps (${r})`);
  // above the depth, the answer is the one the world gave before the rule
  const a = new Environment(3), b = new Environment(3);
  const saved = process.env.LEAN_BREAK; process.env.LEAN_BREAK = 'fake-finite-depth';
  const before = ['x.a', 'x.a.b', 'x.a.b.c.d'].map((p) => String(b.answer(p)?.__fakePath ?? b.answer(p)));
  process.env.LEAN_BREAK = saved ?? '';
  const after = ['x.a', 'x.a.b', 'x.a.b.c.d'].map((p) => String(a.answer(p)?.__fakePath ?? a.answer(p)));
  ok(JSON.stringify(before) === JSON.stringify(after), `shallow answers unchanged (${JSON.stringify(after)})`);
  ok(a.answer('x' + '.next'.repeat(FAKE_DEPTH + 1)) === null, 'a member past the depth is a leaf');
});

if (failed.length) { for (const f of failed) console.log(`FAIL ${f}`); console.log(`w9bs-bounded-runs${BREAK ? ' --break' : ''}: ${checks} checks pass, ${failed.length} parts failed`); process.exit(1); }
console.log(`w9bs-bounded-runs: ${checks} checks pass`);
