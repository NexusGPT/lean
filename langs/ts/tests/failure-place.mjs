#!/usr/bin/env node
// (the lead, 28 Nov) A FAILURE OF THE TEST WRITER NAMES ITS PLACE (exec/new-test.mjs failurePlace): the reason of a
// coverage record "the test writer failed: <message>" ends with the first frame of lean's own folder, `(at file:line)`.
// `node tests/failure-place.mjs` passes.
import {failurePlace} from '../exec/new-test.mjs';
let failed = 0; const ok = (c, m) => { if (!c) { failed++; console.log(`FAIL: ${m}`); } };
const own = '/lean/langs/ts/exec/';
const e1 = { stack: `TypeError: Cannot convert undefined or null to object\n    at Function.keys (<anonymous>)\n    at program (/work/repo/src/a.mjs:3:9)\n    at inputsOf (file://${own}new-test.mjs:1855:12)\n    at writeRoute (file://${own}new-test.mjs:4070:3)` };
ok(failurePlace(e1, own) === ' (at new-test.mjs:1855)', `the first frame of lean's own folder is named, a frame of the program is not (${failurePlace(e1, own)})`);
ok(failurePlace({ stack: 'Error: x\n    at f (/work/repo/src/a.mjs:3:9)' }, own) === '', 'no frame of lean: no place');
ok(failurePlace(null, own) === '' && failurePlace({ message: 'x' }, own) === '', 'no stack: no place');
let here = ''; try { null.x; } catch (e) { here = failurePlace(e, new URL('.', import.meta.url).pathname); }
ok(/^ \(at failure-place\.mjs:\d+\)$/.test(here), `a real error thrown here names this file and a line (${here})`);
if (failed) { console.log(`failure-place: ${failed} check(s) failed`); process.exit(1); }
console.log('failure-place: 4 checks pass');
