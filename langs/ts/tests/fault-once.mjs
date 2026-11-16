#!/usr/bin/env node
// (design/fault-once.md) fault-once where it lives: fake.mjs faultDraw over 400 seeds at one call site. With the site's
// fault end noted and a target still unreached (FAULT_RATION.active), the site's seeded faults are rationed to one draw in
// FAULT_SHARE, not removed; with no unreached target, faults are drawn as before; a world recipe's explicit fault stands.
// `node tests/fault-once.mjs` passes; `--break` (LEAN_BREAK=fault-once) must fail.
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'fault-once'].filter(Boolean).join(',');
const { Environment, FAULT_ENDED, FAULT_RATION } = await import('../exec/fake.mjs');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const draw = (seed, worldSet = null, site = 'arg0.step') => Environment.prototype.faultDraw.call({ worldSet, drawSeed: seed, quietFaults: false, answered: [], loading: false, catchMove: null }, `${site}()#1`);
const count = (site = 'arg0.step') => Array.from({ length: 400 }, (_, s) => draw(s, null, site)).filter(Boolean).length;
FAULT_ENDED.clear(); FAULT_RATION.active = false;
const before = count();
ok(before > 5, `without a noted fault end the site faults on some seeds (${before} of 400)`);
FAULT_ENDED.add('arg0.step'); FAULT_RATION.active = true;
const rationed = count();
ok(rationed > 0 && rationed <= before / 2, `while a target is unreached the noted site's faults are rationed, not removed (${rationed} of 400, before ${before})`);
ok(count('arg0.other') === Array.from({ length: 400 }, (_, s) => draw(s, null, 'arg0.other')).filter(Boolean).length && count('arg0.other') > 5, 'another site still faults as before');
FAULT_RATION.active = false;
ok(count() === before, `with no unreached target the noted site faults as before (${count()} of ${before})`);
FAULT_RATION.active = true;
ok(draw(1, new Map([['fault:arg0.step()#1', 'fault']])) === true, 'a world recipe\'s explicit fault at the site still stands');
FAULT_ENDED.clear(); FAULT_RATION.active = false;
if (failed) { console.log(`fault-once: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`fault-once: ${checks} checks pass`);
