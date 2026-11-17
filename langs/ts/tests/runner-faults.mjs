#!/usr/bin/env node
// (lane m-hard-survivors, design/runner-faults.md) lean's world seeds a fault on about one call in twelve (fake.mjs
// faultDraw) of the calls a unit asks of its world; a call of a test runner's own API (`describe`, `it`, playwright's
// `test.extend`, vitest's `it`) is the harness the test file is written against, not that world: it never faults. Before,
// a test file's `describe` read as a global stand-in faulted like any call (n8n#41937: "fault: global:describe"), so the
// test's own statements were never reached. Read through Environment.faultDraw over 600 seeds: the runner's calls fault
// on none, a call of the world (a module function, a global the program reads) still faults on some.
//   node tests/runner-faults.mjs           passes
//   node tests/runner-faults.mjs --break   runs with LEAN_BREAK=runner-faults and must fail
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'runner-faults'].filter(Boolean).join(',');
const { Environment } = await import('../exec/fake.mjs');
let failed = 0; const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) failed++; };
const faults = (p) => { let n = 0; for (let s = 1; s <= 600; s++) if (new Environment(s).faultDraw(p)) n++; return n; };
const runner = ['global:describe()#0', 'global:it()#3', 'global:beforeEach()#0', 'module:@playwright/test.test.extend()#0', 'module:vitest.it()#1', 'module:@jest/globals.describe()#0'];
const world = ['module:./db/migration.findOne()#0', 'global:fetch()#0', 'module:@n8n/i18n.useI18n()#0'];
for (const p of runner) { const n = faults(p); ok(n === 0, `the runner's own call ${p} faults on no seed (${n} of 600)`); }
for (const p of world) { const n = faults(p); ok(n > 0, `a call of the world ${p} still faults on some seeds (${n} of 600)`); }
if (failed) { console.log(`runner-faults: ${failed} check(s) failed${BREAK ? ' (as the break must)' : ''}`); process.exit(1); }
console.log(`runner-faults: ${runner.length + world.length} checks pass`);
