#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md, the trigger) a unit whose only world stop is a call no stub answers, where the
// surface the stop names is the unit's load asking a package, gets a second attempt (pr.mjs realQualifies); one whose
// surface is a host read at load (a core module, the process) or a call of the world does not. The rows are lean's own
// words, as cline#13799 SdkCloudSessionCoordinator.reset and getWorkspaceCloudDefaults stop on its first attempt.
// `node tests/real-load-surface.mjs` passes; `--break` (real-load-surface off) must fail.
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'real-load-surface'].filter(Boolean).join(',');
const { realQualifies } = await import('../pr.mjs');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const row = (reason) => ({ verdict: 'NEW', coverage: 'checked', reason: 'new file: no parent to compare with', records: [{ kind: 'new:coverage', reason }] });
const pkg = row("the test reached the world: loading: keys module:wslib.TABLE; loading: get module:schemalib.number | 105 call(s), 105 of them asking lean's world, none a test can restate: 105 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a module binding the call reads was set at load, and loading asked the world (sessions.ts:72; loading: keys module:wslib.TABLE; the load stubs are closed by: get module:process.env))");
const host = row("51 call(s), 51 of them asking lean's world, none a test can restate: 51 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: the unit's reach: a module binding the call reads was set at load, and loading asked the world (defaults.ts:10; loading: get module:process.env; the load stubs are closed by: get module:process.env))");
const world = row("the test reached the world: loading: get module:schemalib.number | 10 call(s), 10 of them asking lean's world, none a test can restate: 10 a call that asks the world where no stub answers (needs a stub of a surface no test stubs: call module:node:fs/promises.readFile)");
const a = realQualifies(pkg, null), b = realQualifies(host, null), c = realQualifies(world, null);
console.log(`package load: ${JSON.stringify(a)}; host load: ${JSON.stringify(b)}; world call: ${JSON.stringify(c)}`);
ok(Array.isArray(a) && a.length > 0, 'a world call whose surface is the load asking a package qualifies');
ok(b === null, 'a world call whose surface is a host read at load does not');
ok(c === null, 'a world call of the world (a file read) does not');
if (failed) { console.log(`real-load-surface: ${failed} check(s) failed`); process.exit(1); }
console.log('real-load-surface: 3 checks pass');
