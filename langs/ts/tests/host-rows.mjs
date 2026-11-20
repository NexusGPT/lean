#!/usr/bin/env node
// (lane m-hard-ask-world-holds) the counted world table: HOST_ROWS (exec/world.mjs) holds the 20 host names of lead/c22
// b1a7dea8b7, each by its own row, and the readers of the table name console and crypto as host objects: globalKind (the
// world record's provenance) and new-test.mjs stubbedByName (the writer's member stub). 05e85f0161 put a comment in the
// middle of the process row's line and cut the console and crypto rows into it: this test is red there.
//   node tests/host-rows.mjs   (exit 0 green, 1 red)
const { HOST_ROWS, globalKind, hostHolds } = await import('../exec/world.mjs');
const { stubbedByName } = await import('../exec/new-test.mjs');
const WANT = ['process', 'console', 'crypto', 'performance', 'Date', 'Math', 'fetch', 'setTimeout', 'setInterval', 'setImmediate', 'requestAnimationFrame', 'requestIdleCallback', 'queueMicrotask', 'localStorage', 'sessionStorage', 'AbortSignal', 'window', 'globalThis', 'global', 'self'];
let failed = 0; const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) failed++; };
const keys = Object.keys(HOST_ROWS);
ok(keys.length === WANT.length && WANT.every((k) => keys.includes(k)), `HOST_ROWS holds the ${WANT.length} host names of lead/c22 (${keys.length} now; missing: ${WANT.filter((k) => !keys.includes(k)).join(', ') || 'none'})`);
ok(HOST_ROWS.console?.model === 'console' && HOST_ROWS.console?.stub === 'output', 'console: the output model, its stub the output');
ok(HOST_ROWS.crypto?.model === 'crypto' && HOST_ROWS.crypto?.stub === 'member', 'crypto: the crypto model, a member stub');
ok(globalKind('console') === 'host' && globalKind('crypto') === 'host', `globalKind: console and crypto are host names (${globalKind('console')}, ${globalKind('crypto')})`);
ok(stubbedByName('console') && stubbedByName('crypto'), 'the writer stubs console and crypto by name');
ok(hostHolds('module:node:process.default.env.HOST', null) === false && hostHolds('module:node:process.default.env.HOST', 'x') === true && hostHolds('module:node:process.default.env.HOST', undefined) === true, 'process env holds text or absent, never null');
if (failed) { console.log(`host-rows: ${failed} failed`); process.exit(1); }
console.log('host-rows: all pass');
