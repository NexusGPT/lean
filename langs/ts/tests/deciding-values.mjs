// The lead (design/deciding-values.md): the values that decide a test come from the test, whatever its form.
// --break: LEAN_BREAK=deciding-values: the pool holds the unit's own condition literals alone.
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'deciding-values'].filter(Boolean).join(',');
const { branchTable, unitBranches } = await import('../exec/search.mjs');
const { ts } = await import('../common.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`deciding-values: FAIL ${m}`); process.exit(1); } checks++; };
const text = [
  'function onWindows(agent: string): boolean {',
  '  return agent !== "none" && /Windows/i.test(agent);',
  '}',
  'function unused(): string { return "never-called"; }',
  'export function title(agent: string, code: string): string {',
  '  if (!onWindows(agent)) {',
  '    return "plain";',
  '  }',
  '  if (/^v\\d+$/.test(code)) {',
  '    return "versioned";',
  '  }',
  '  return "bar";',
  '}',
  '',
].join('\n');
const sf = ts.createSourceFile('t.ts', text, ts.ScriptTarget.Latest, true);
const table = branchTable(sf);
const b = unitBranches(sf, 'title', table, new Set([7, 10]), [], true);
const near = b.literals.near.strings;
ok(near.some((s) => /Windows/i.test(s)), `a helper the guard calls: a string its pattern matches is near (${JSON.stringify(near)})`);
ok(near.includes('none'), 'the helper\'s own string literal is near');
ok(near.some((s) => /^v\d+$/.test(s)), `a pattern in the unit's own condition gives a match (${JSON.stringify(near)})`);
ok(!near.includes('never-called'), 'a function the condition does not call gives nothing');
console.log(`deciding-values: ${checks} checks pass`);
