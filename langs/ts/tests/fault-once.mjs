#!/usr/bin/env node
// (design/fault-once.md) fault-once where it lives: fake.mjs faultDraw over many seeds at one call site. With a fault
// end noted at that site (FAULT_ENDED, as run.mjs noteFaultEnd adds it), no seed draws a seeded fault there; an explicit
// fault a world recipe sets still stands. `node tests/fault-once.mjs` passes; `--break` (LEAN_BREAK=fault-once) must fail.
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'fault-once'].filter(Boolean).join(',');
const { Environment, FAULT_ENDED } = await import('../exec/fake.mjs');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const draw = (seed, worldSet = null, site = 'arg0.step') => Environment.prototype.faultDraw.call({ worldSet, drawSeed: seed, quietFaults: false, answered: [], loading: false, catchMove: null }, `${site}()#1`);
FAULT_ENDED.clear();
const before = Array.from({ length: 400 }, (_, s) => draw(s)).filter(Boolean).length;
ok(before > 5, `without a noted fault end the site faults on some seeds (${before} of 400)`);
FAULT_ENDED.add('arg0.step');
const after = Array.from({ length: 400 }, (_, s) => draw(s)).filter(Boolean).length;
ok(after === 0, `with the site's fault end noted no seed faults there (${after} of 400)`);
const other = Array.from({ length: 400 }, (_, s) => draw(s, null, 'arg0.other')).filter(Boolean).length;
ok(other > 5, `another site still faults on some seeds (${other} of 400)`);
ok(draw(1, new Map([['fault:arg0.step()#1', 'fault']])) === true, 'a world recipe\'s explicit fault at the site still stands');
FAULT_ENDED.clear();
if (failed) { console.log(`fault-once: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`fault-once: ${checks} checks pass`);
