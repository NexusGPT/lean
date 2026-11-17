#!/usr/bin/env node
// tests/default-member-expr.mjs (design/default-member-expr.md): a value the unit read through a default import of a
// stubbed module is the value the written test asserts. A jest stand-in says __esModule (handle-protocols), so the
// runner's interop binds the default import to the stand-in's `default`, while the test's expression (boundOf) reads the
// module object (<alias>.<name>, or <alias>.default.<name>). Each check builds the stand-in text itself (exec/new-test.mjs
// handleStub), reads the unit's value through jest's interop (or vitest's ESM default), and compares it with the value of
// each expression boundOf gives for the two paths lean's loader names (with and without the default segment), both as
// the runner reads the stand-in (the factory's value) and, for jest, as lean's runner model reads it (a require answers the
// module's own names). vitest's form is read as the runner reads it only.
//   node tests/default-member-expr.mjs           each check green
//   node tests/default-member-expr.mjs --break   with default-member-expr off: the jest non-virtual check red
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'default-member-expr'].filter(Boolean).join(',');
const { handleStub, boundOf } = await import('../exec/new-test.mjs');
const spec = './chart.css', alias = 'stub_' + spec.replace(/[^\w$]+/g, '_');
async function moduleOf(text, D) {
  let factory = null;
  const api = { mock: (_s, f) => { factory = f; }, fn: () => function () {}, importActual: async () => ({}), requireActual: () => ({}) };
  new Function(D, text)(api);
  return await factory();
}
const interopDefault = (o) => (o && o.__esModule ? o : { default: o }); // babel's interopRequireDefault
const paths = [`module:${spec}.default.Current`, `module:${spec}.Current`];
const c = { outcome: { a: { $fake: paths[0] }, b: { $fake: paths[1] } }, drives: [], world: { graph: { load: { held: new Map() } } } };
let checks = 0, failed = 0;
for (const [D, virtual] of [['jest', false], ['jest', true], ['vi', false]]) {
  const tag = `${D}${virtual ? ' virtual' : ''}`;
  const mod = await moduleOf(handleStub(spec, new Set(), new Set(), D, false, false, [], virtual), D);
  const unit = (D === 'jest' ? interopDefault(mod) : mod).default.Current; // what `import styles from spec; styles.Current` reads
  const bound = boundOf(c, new Set([spec]), 'f', D === 'jest' ? 'jest' : 'vitest');
  const own = Object.fromEntries(Object.keys(mod).map((k) => [k, mod[k]])); // lean's runner model: a require answers the own names
  for (const p of paths) for (const [view, held] of D === 'jest' ? [['runner', mod], ['model', own]] : [['runner', mod]]) {
    const expr = bound.get(p)?.expr;
    let test; try { test = new Function(alias, `return ${expr};`)(held); } catch (e) { test = `threw ${e.message}`; }
    const ok = expr !== undefined && unit !== undefined && Object.is(unit, test);
    ok ? checks++ : failed++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${tag} (${view}): the test's ${expr} (path ${p.slice(7)}) reads the value the unit's default import read (${ok ? 'same' : `unit ${typeof unit}, test ${typeof test}`})`);
  }
}
if (failed) { console.log(`default-member-expr: ${failed} check(s) failed, ${checks} pass`); process.exit(1); }
console.log(`default-member-expr: ${checks} checks pass`);
