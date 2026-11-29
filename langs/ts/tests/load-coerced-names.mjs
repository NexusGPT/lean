// (the lead, design/load-coerced-names.md) A PACKAGE MEMBER THE LOAD COERCED IS A NAME ITS STAND-IN STATES.
// The stand-in of a package states the names the unit's importers bind; a member another module of the graph reads at
// load, whose value the load coerced, was left to the proxy, and a loader that asks the mock for its exports gave it as
// undefined: the written test file did not load under lean's runner model.
//   1. the stand-in states the coerced member beside the bound name
//   2. the coerced primitive is still restated (the path and its value)
//   3. control: a package with no coerced member states the bound name alone, with and without the rule
//   4. a coerced path of another package adds no name here
//   under LEAN_BREAK=load-coerced-names (the --break run) check 1 fails
//   node tests/load-coerced-names.mjs            green
//   node tests/load-coerced-names.mjs --break    LEAN_BREAK=load-coerced-names (red: check 1)
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'load-coerced-names'].filter(Boolean).join(',');
const { handleStub } = await import('../exec/new-test.mjs');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const stated = (text) => { const m = /const m = \{([^}]*)\}/.exec(text); return m ? m[1].split(',').map((x) => x.split(':')[0].trim()).filter(Boolean).sort() : null; };
const coerced = [{ path: 'module:span-kit.Spans.minutes.toMilliseconds', returns: 300 }, { path: 'module:other-kit.Rates.daily', returns: 7 }];
const a = handleStub('span-kit', new Set(['Flags']), new Set(), 'vi', true, false, [], false, false, coerced);
ok(JSON.stringify(stated(a)) === JSON.stringify(['Flags', 'Spans']), `1. the stand-in states the coerced member beside the bound name (stated: ${JSON.stringify(stated(a))})`);
ok(a.includes('"module:span-kit.Spans.minutes.toMilliseconds":[300]'), `2. the coerced primitive is restated (${a.slice(0, 200)})`);
const b = handleStub('span-kit', new Set(['Flags']), new Set(), 'vi', true, false, [], false, false, []);
ok(JSON.stringify(stated(b)) === JSON.stringify(['Flags']), `3. no coerced member: the bound name alone (stated: ${JSON.stringify(stated(b))})`);
ok(!(stated(a) ?? []).includes('Rates'), `4. a coerced path of another package adds no name (stated: ${JSON.stringify(stated(a))})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`load-coerced-names: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break load-coerced-names: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
