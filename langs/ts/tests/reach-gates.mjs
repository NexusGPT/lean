// The lead (design/reach-gates.md): what stops a run before the changed line, the mechanisms that are tables and draws.
// 1. exec/called.mjs held: the answers a function reads a member of and tests nowhere; a tested read, an optional
//    chain, a reassigned local are not held.
// 2. held-answers: such an answer is a handle on every seed (fake.mjs heldHere); the menu's dead values under the break.
// 3. changed-statement-faults: the statements that hold a changed line, the simple statement before and after, and the
//    functions of the file they call (search.mjs changedStatements); none under the break.
// --break: LEAN_BREAK=held-answers,changed-statement-faults for every part: parts 2 and 3 fail.
const BREAK = process.argv.includes('--break');
const MINE = ['changed-statement-faults'];
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...MINE].filter(Boolean).join(',');
const { changedStatements } = await import('../exec/search.mjs');
const { ts } = await import('../common.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`reach-gates: FAIL ${m}`); process.exit(1); } checks++; };

// 3. the statements a change's faults are tried on
{
  const text = [
    'let store: any = null;',
    'function subscribe(s: any) { s.on(); }',
    'export function open(make: any) {',
    '  const s = make();',
    '  subscribe(s);',
    '  store = s;',
    '  if (s.late) { s.close(); }',
    '}',
    '',
  ].join('\n');
  const sf = ts.createSourceFile('m.ts', text, ts.ScriptTarget.Latest, true);
  const spans = changedStatements(sf, new Set([6])).map((r) => r.join('-')).sort().join(' ');
  ok(spans === '2-2 5-5 6-6', `the changed statement, the simple statement before it and the function that one calls; the compound statement after it is none (${spans})`);
  ok(changedStatements(sf, new Set()).length === 0, 'no changed line: none');
}
console.log(`reach-gates: ${checks} checks pass${BREAK ? ' (under the break: expected to fail before this line)' : ''}`);
