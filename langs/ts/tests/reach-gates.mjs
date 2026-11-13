// The lead (design/reach-gates.md): what stops a run before the changed line, the mechanisms that are tables and draws.
// 1. exec/called.mjs held: the answers a function reads a member of and tests nowhere; a tested read, an optional
//    chain, a reassigned local are not held.
// 2. held-answers: such an answer is a handle on every seed (fake.mjs heldHere); the menu's dead values under the break.
// 3. changed-statement-faults: the statements that hold a changed line, the simple statement before and after, and the
//    functions of the file they call (search.mjs changedStatements); none under the break.
// --break: LEAN_BREAK=held-answers,changed-statement-faults for every part: parts 2 and 3 fail.
const BREAK = process.argv.includes('--break');
const MINE = ['held-answers', 'changed-statement-faults'];
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...MINE].filter(Boolean).join(',');
const { calledTable, noteSource } = await import('../exec/called.mjs');
const { Environment } = await import('../exec/fake.mjs');
const { changedStatements } = await import('../exec/search.mjs');
const { ts } = await import('../common.mjs');
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`reach-gates: FAIL ${m}`); process.exit(1); } checks++; };

// 1. the answers a function holds on to
const src = [
  'function f(a: any) {',
  '  const t = useTheme();',
  '  const s = useSel();',
  '  if (!s) return 0;',
  '  const { u } = useStore();',
  '  let w = useWork();',
  '  w = null;',
  '  const x = t.palette.primary.main;',
  '  return a.cfg.deep.x + (a.opt?.y ?? 0) + s.z + (w ? w.k : 0) + Container.get(X).run() + (await api.load()).rows + u;',
  '}',
  '',
].join('\n');
{
  const t = calledTable(src, 'f.ts');
  const at = (line, text) => [...t.entries()].find(([k]) => k.startsWith(`${line}:${text}`))?.[1];
  const holds = (line, text) => [...(at(line, text)?.holds ?? [])].sort().join(',');
  ok(holds(2, 'const t') === 'useTheme()', `a local read on (t.palette): its call's answer is held at the declaration (${holds(2, 'const t')})`);
  ok(holds(3, 'const s') === '', 'a local the function tests (`if (!s)`) keeps the menu');
  ok(holds(5, 'const { u }') === 'useStore()', 'a destructured answer is held');
  ok(holds(6, 'let w') === '', 'a local assigned again is not followed');
  ok(holds(8, 'const x') === 'palette,primary', `a chain holds each member read on (${holds(8, 'const x')})`);
  ok(holds(9, 'return') === 'cfg,deep,get(),load()', `members, a call's answer and an awaited call's answer; the optional chain's member is tested (${holds(9, 'return')})`);
}

// 2. a held answer is a handle on every seed
{
  const file = '/reach-gates/f.ts'; noteSource(file, src);
  let handles = 0; const N = 40;
  for (let seed = 1; seed <= N; seed++) {
    const env = new Environment(seed);
    env.siteState = { current: { site: { file, start: 8, text: 'const x = t.palette.primary.main;' } } };
    const v = env.answer('arg0.palette');
    if (v && v.__isFake === true) handles++;
  }
  ok(handles === N, `a member the statement reads a member of is a handle on every seed (${handles} of ${N})`);
}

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
