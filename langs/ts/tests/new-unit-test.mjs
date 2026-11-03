#!/usr/bin/env node
// The new-unit test checks (design/new-unit-test.md): a unit no parent holds gets a test from its closed calls
// (exec/new-test.mjs), the record `new:proposed-test` beside the row. Each check names the mechanism it rests on:
//   new-reach         exec/new-unit.mjs newUnitProbes: the unit's statements are probed on the candidate-only path, so the
//                     record counts the statements the kept cases complete (bucket: 7 of 7)
//   new-test-cases    exec/new-unit.mjs runNew: every closed call is a case (bucket: 24 closed calls, cases kept)
//   new-test-source   exec/new-test.mjs toSource: a returned value prints as its JavaScript (bucket: ":zero")
//   new-test-check    exec/new-test.mjs writeNewTest: the text runs under lean's runner model against the candidate (the
//                     record's `check`: every kept case passes, no world)
//   new-test-mutants  exec/new-test.mjs killsOf: mutants planted in the unit, each told apart by a kept case (bucket: killed >= 1)
//   new-test          exec/new-unit.mjs runNew: the writer runs at all (a coverage record names why when no test is written)
//   new-test-world    exec/fake.mjs answerOf + exec/new-unit.mjs runNew + exec/new-test.mjs worldOf: a call that asked the
//                     world is a case with lean's answers (world.ts fetchJson: a test whose self-check passes, world 0)
//   new-test-stubs    exec/new-test.mjs stubsOf: the answers as the runner's stubs (world.ts readConfig: vi.mock of node:fs)
//   new-test-calls    exec/new-test.mjs callsOf: the requests asserted (world.ts saveNote: the write's path and content)
//   url-strings       exec/spec.mjs: a unit that hands a string to the URL parser meets URLs (fetchJson: a response stubbed)
// (lane w9au, design/w9au-import-follow.md) a unit whose reach crosses an import the checker follows only as the
// repository resolves it (fixtures/new-unit-test/imports, a workspace read with its own tsconfig files):
//   reach-resolve     common.mjs resolveFrom: an alias of another package's own tsconfig (later: a test), a workspace
//                     package's manifest entry read back to its source (gauge: the source's read of document is seen)
//   reach-packages    exec/new-unit.mjs importSurface: a declared package the checkout does not install (label: a test)
//   reach-builtins    exec/new-unit.mjs importSurface: node:net without Node's declarations (hostKind: a test)
//   reach-reason      exec/new-unit.mjs unitWorld: an import still not followed names why (bannerText)
// (lane w9be, design/w9be-unexported-helpers.md) a unit no export names (fixtures/new-unit-test/helpers.ts):
//   new-test-caller   exec/new-test.mjs throughCallers + exec/new-unit.mjs callerCases: the exported callers of the file are
//                     drawn with the helper's probes on, their calls that complete its statements are its cases (normalise
//                     through key: 2 of 2)
//   new-test-through  exec/new-test.mjs testText: the test imports and calls the caller, asserts its outcome; the mutants
//                     planted in the helper are killed through it (normalise: `import { key }`, killed >= 1)
//   new-test-caller-none  exec/new-test.mjs throughCallers: no exported caller reaches the helper on an admitted draw, the
//                     reason names the callers tried and the first statement none reached (special: label, line 16)
// Plain checks (no mechanism of their own): the clock read once is fake timers (stamp); Math.random is spied (pick); an
// argument lean answers member by member is an object of its answers (describeUser); a unit
// that asks the world where no stub answers gets no test, its reason naming the surface (world.ts elapsed: performance);
// a helper nothing calls gets no test (helpers.ts orphan: "not exported"); a helper only a class member calls keeps the member
// limit and names the member (helpers.ts pad: Ticket.code); a helper two calls below its exported caller (helpers.ts quote
// through line); the shape of a private merge of two record lists (evidence.ts mergeNotes through buildPrompt); a promise-returning unit awaits (later: resolves).
//
//   node tests/new-unit-test.mjs           each check green
//   node tests/new-unit-test.mjs --break   each check once with its mechanism switched off: every one must be red
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, 'fixtures', 'new-unit-test');
const brk = process.argv.includes('--break');

function lean(args, mechanism, project = null) {
  const env = { ...process.env, ...(mechanism ? { LEAN_BREAK: mechanism } : {}) };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), ...args, ...(project ? ['--project', project] : ['--no-project']), '--json'], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  try { return JSON.parse(r.stdout); } catch { return { verdict: `unparsed (exit ${r.status})`, certificate: { newUnit: { records: [] } }, stderr: String(r.stderr).slice(-300) }; }
}
const records = (r) => r.certificate?.newUnit?.records ?? [];
const proposed = (r) => records(r).find((x) => x.kind === 'new:proposed-test') ?? null;
const coverageTest = (r) => records(r).find((x) => x.kind === 'new:coverage' && x.phase === 'test') ?? null;
const calc = path.join(fixtures, 'calc.ts'), world = path.join(fixtures, 'world.ts'), helpers = path.join(fixtures, 'helpers.ts'), evidence = path.join(fixtures, 'evidence.ts');
const cache = new Map();
const run = (unit, file = calc, m = null, n = 24, project = null) => { const k = `${file}|${unit}|${m}|${n}|${project}`; if (!cache.has(k)) cache.set(k, lean(['--candidate', file, '--unit', unit, '--n', String(n)], m, project)); return cache.get(k); };
// (lane w9au) the workspace fixture, read with the app package's own tsconfig
const app = path.join(fixtures, 'imports', 'packages', 'app'), units = path.join(app, 'src', 'units.ts'), address = path.join(app, 'src', 'address.ts');
const inApp = (unit, m = null, file = units) => run(unit, file, m, 24, path.join(app, 'tsconfig.json'));
const reachReason = (r) => records(r).find((x) => x.kind === 'new:coverage' && x.phase === 'draw')?.reason ?? coverageTest(r)?.reason ?? '';

const checks = [
  ['new-reach', 'the statements of a unit no parent holds are probed and counted', (m) => {
    const t = proposed(run('bucket', calc, m)); const s = t?.statements ?? {};
    const ok = !!t && s.listed === 7 && s.reached === 7 && s.missed.length === 0;
    return { ok, detail: t ? `listed ${s.listed}, reached ${s.reached}, missed ${JSON.stringify(s.missed)}` : `no record: ${coverageTest(run('bucket', calc, m))?.reason ?? ''}` };
  }],
  ['new-test-cases', 'every closed call is a case', (m) => {
    const r = run('bucket', calc, m); const t = proposed(r);
    const ok = !!t && t.closed === 24 && t.cases >= 3;
    return { ok, detail: t ? `closed ${t.closed}, cases ${t.cases}` : `no record: ${coverageTest(r)?.reason ?? ''}` };
  }],
  ['new-test-source', 'a returned value prints as its JavaScript', (m) => {
    const t = proposed(run('bucket', calc, m)); const text = t?.text ?? '';
    const ok = /toEqual\(":zero"\)/.test(text) && /toThrow\("not a number: /.test(text) && !/toEqual\(null\)/.test(text);
    return { ok, detail: text ? text.split('\n').filter((l) => /expect\(/.test(l)).slice(0, 2).join(' | ') : 'no text' };
  }],
  ['new-test-check', 'the text runs under the runner model against the candidate', (m) => {
    const t = proposed(run('bucket', calc, m)); const c = t?.check;
    const ok = !!c && c.selected === t.cases && c.passed === t.cases && c.world === 0;
    return { ok, detail: c ? JSON.stringify(c) : 'no check on the record' };
  }],
  ['new-test-mutants', 'mutants planted in the unit are told apart by the kept cases', (m) => {
    const t = proposed(run('bucket', calc, m)); const mu = t?.mutants;
    const ok = !!mu && !mu.error && mu.planted >= 5 && mu.killed >= 1 && mu.killed <= mu.planted;
    return { ok, detail: mu ? `planted ${mu.planted}, killed ${mu.killed}${mu.error ? ', ' + mu.error : ''}` : 'no mutants on the record' };
  }],
  ['new-test', 'the writer runs: a record, or the reason none is written', (m) => {
    const r = run('bucket', calc, m);
    const ok = !!proposed(r) || !!coverageTest(r);
    return { ok, detail: proposed(r) ? 'proposed' : coverageTest(r)?.reason ?? 'neither record' };
  }],
  // (lane w9al) a unit that asks the world: its test stubs lean's answers and asserts the requests (design/w9al-world-stubs.md)
  ['new-test-world', 'a unit that asks the world gets a test from its calls and lean\'s answers to them', (m) => {
    const r = run('fetchJson', world, m); const t = proposed(r); const c = t?.check;
    const ok = !!t && t.world?.asked > 0 && t.world.surfaces.includes('global:fetch') && !!c && c.selected === t.cases && c.passed === t.cases && c.world === 0;
    return { ok, detail: t ? `world ${JSON.stringify(t.world)}, check ${JSON.stringify(c)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-stubs', 'the answers are stubs in the runner\'s dialect, and the test passes under them', (m) => {
    const r = run('readConfig', world, m); const t = proposed(r); const text = t?.text ?? ''; const c = t?.check;
    const ok = /vi\.mock\("node:fs", /.test(text) && /vi\.mocked\(stub_node_fs\.readFileSync\)\.mock(?:ReturnValue|ImplementationOnce)/.test(text) && !!c && c.passed === t.cases && c.world === 0;
    return { ok, detail: t ? `${text.split('\n').filter((l) => /vi\.(?:mock|mocked)\(/.test(l)).slice(0, 2).join(' | ').slice(0, 140)}; check ${JSON.stringify(c)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-calls', 'the requests the unit made are asserted (a write\'s path and content)', (m) => {
    const r = run('saveNote', world, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && t.world?.calls > 0 && /expect\(stub_node_fs\.writeFileSync\)\.toHaveBeenNthCalledWith\(1, "[^"]*note\.txt", /.test(text) && t.check?.passed === t.cases;
    return { ok, detail: t ? `calls ${t.world?.calls}: ${text.split('\n').find((l) => /NthCalledWith/.test(l))?.trim() ?? 'none asserted'}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['url-strings', 'a unit that hands a string to the URL parser meets one it admits (the request is made)', (m) => {
    const t = proposed(run('fetchJson', world, m)); const text = t?.text ?? '';
    const ok = /mockResolvedValueOnce\(new Response\(/.test(text) && /\.resolves\./.test(text);
    return { ok, detail: text.split('\n').find((l) => /new Response/.test(l))?.trim().slice(0, 140) ?? coverageTest(run('fetchJson', world, m))?.reason ?? 'no response stubbed' };
  }],
  // (lane w9au) an import the reach could not follow is followed as the repository resolves it (design/w9au-import-follow.md)
  ['reach-resolve', 'an alias of another workspace package\'s own tsconfig is followed (`@lib/tick` from Clock.now): the unit gets a test', (m) => {
    const r = inApp('later', m); const t = proposed(r);
    const ok = !!t && t.check?.passed === t.cases && t.check.world === 0 && !/cannot follow/.test(reachReason(r));
    return { ok, detail: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}` : reachReason(r) || 'no record' };
  }],
  ['reach-resolve', 'a workspace package is read from its source, named by its manifest\'s build entry (dist/main.js from src/main.ts): what the source reads is seen', (m) => {
    const r = inApp('gauge', m); const why = reachReason(r);
    const ok = /names document \(main\.ts:3\)/.test(why);
    return { ok, detail: why.slice(0, 150) || 'no reason' };
  }],
  ['reach-packages', 'a package the repository declares and the checkout does not install is a package lean fakes (`v7` of uuid, called): the unit gets a test', (m) => {
    const r = inApp('label', m); const t = proposed(r);
    const ok = !!t && t.check?.passed === t.cases && t.check.world === 0 && !/cannot follow/.test(reachReason(r));
    return { ok, detail: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}` : reachReason(r) || 'no record' };
  }],
  ['reach-builtins', 'a Node builtin read without Node\'s declarations is a world surface lean answers (`isIP` of node:net, called): the unit gets a test', (m) => {
    const r = inApp('hostKind', m); const t = proposed(r);
    const ok = !!t && t.check?.passed === t.cases && t.check.world === 0 && !/cannot follow/.test(reachReason(r));
    return { ok, detail: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}` : reachReason(r) || 'no record' };
  }],
  ['reach-reason', 'an import still not followed names why (`@/meta/version`: the tsconfig path names no file)', (m) => {
    const r = inApp('bannerText', m); const why = reachReason(r);
    const ok = !proposed(r) && /an import lean cannot follow: `VERSION` \(banner\.ts:5\): the tsconfig path for '@\/meta\/version' names no file/.test(why);
    return { ok, detail: why.slice(0, 160) || 'no reason' };
  }],
  // (lane w9be) a unit no export names is tested through the exported functions that call it (design/w9be-unexported-helpers.md)
  ['new-test-caller', 'an unexported helper gets a test through its exported caller (normalise through key): every statement of the helper reached', (m) => {
    const r = run('normalise', helpers, m); const t = proposed(r); const s = t?.statements ?? {};
    const ok = !!t && JSON.stringify(t.through?.callers) === '["key"]' && s.listed === 2 && s.reached === 2 && s.missed.length === 0 && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `through ${JSON.stringify(t.through?.callers)}, listed ${s.listed}, reached ${s.reached}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-through', 'the test imports and calls the caller, asserting its outcome; mutants planted in the helper are killed through it', (m) => {
    const r = run('normalise', helpers, m); const t = proposed(r); const text = t?.text ?? ''; const mu = t?.mutants;
    const inHelper = (mu?.sites ?? []).filter((x) => x.lines[0] >= 3 && x.lines[1] <= 6);
    const ok = /^import \{ key \} from '\.\/helpers';$/m.test(text) && /expect\(key\(/.test(text) && !/normalise\(/.test(text) && inHelper.length > 0 && inHelper.length === mu.planted && mu.killed >= 1 && t.check?.passed === t.cases;
    return { ok, detail: t ? `${text.split('\n').find((l) => /expect\(/.test(l))?.trim().slice(0, 70)}; mutants planted ${mu?.planted} (in normalise ${inHelper.length}), killed ${mu?.killed}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-caller-none', 'no exported caller reaches the helper on an admitted draw: the reason names the callers tried and the first statement none reached', (m) => {
    const r = run('special', helpers, m); const c = coverageTest(r);
    const ok = !proposed(r) && !!c && /no exported caller completes a statement of it on a drawn input: tried label \(24 admitted call\(s\)\); the first statement none reached: line 16/.test(c.reason);
    return { ok, detail: c?.reason ?? (proposed(r) ? 'a test was proposed' : 'no coverage record') };
  }],
  [null, 'a helper two calls below its exported caller is tested through it (quote through line, by field)', () => {
    const r = run('quote', helpers); const t = proposed(r);
    const ok = !!t && JSON.stringify(t.through?.callers) === '["line"]' && t.statements.missed.length === 0 && /expect\(line\(/.test(t.text) && t.check?.passed === t.cases;
    return { ok, detail: t ? `through ${JSON.stringify(t.through?.callers)}, reached ${t.statements.reached} of ${t.statements.listed}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  [null, 'a private merge of two record lists is tested through its exported builder (mergeNotes through buildPrompt)', () => {
    const r = run('mergeNotes', evidence); const t = proposed(r);
    const ok = !!t && JSON.stringify(t.through?.callers) === '["buildPrompt"]' && t.statements.listed === 6 && t.statements.missed.length === 0 && t.mutants?.killed >= 1 && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `reached ${t.statements.reached} of ${t.statements.listed}, mutants ${t.mutants?.killed}/${t.mutants?.planted}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  [null, 'a helper only a class member calls keeps the member limit, and the reason names the member', () => {
    const r = run('pad', helpers); const c = coverageTest(r);
    const ok = !proposed(r) && !!c && /no exported function of its file calls it; called by Ticket\.code, a member the runner cannot call by name/.test(c.reason);
    return { ok, detail: c?.reason ?? (proposed(r) ? 'a test was proposed' : 'no coverage record') };
  }],
  [null, 'a `.js` specifier naming a `.ts` file is followed (TypeScript\'s own resolution): the unit gets a test', () => {
    const r = inApp('quad'); const t = proposed(r);
    const ok = !!t && t.check?.passed === t.cases;
    return { ok, detail: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}` : reachReason(r) || 'no record' };
  }],
  [null, 'node:net called by the unit is mocked with lean\'s answers', () => {
    const r = inApp('isAddress', null, address); const t = proposed(r); const text = t?.text ?? '';
    const ok = /vi\.mock\("node:net", /.test(text) && /vi\.mocked\(stub_node_net\.isIP\)/.test(text) && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? text.split('\n').filter((l) => /vi\.(?:mock|mocked)\(/.test(l)).map((l) => l.trim()).join(' | ').slice(0, 150) : reachReason(r) || 'no record' };
  }],
  [null, 'the clock read once is fake timers at lean\'s instant', () => {
    const t = proposed(run('stamp', world)); const text = t?.text ?? '';
    const ok = /vi\.useFakeTimers\(/.test(text) && /vi\.setSystemTime\(17\d{11}\);/.test(text) && t.check?.passed === t.cases;
    return { ok, detail: text.split('\n').filter((l) => /setSystemTime|toEqual/.test(l)).map((l) => l.trim()).join(' | ') || coverageTest(run('stamp', world))?.reason || 'no record' };
  }],
  [null, 'Math.random is spied with lean\'s draws', () => {
    const t = proposed(run('pick', world)); const text = t?.text ?? '';
    const ok = /vi\.spyOn\(Math, 'random'\)\.mockReturnValueOnce\(0\.\d+\)/.test(text) && t.check?.passed === t.cases;
    return { ok, detail: text.split('\n').find((l) => /spyOn/.test(l))?.trim() ?? coverageTest(run('pick', world))?.reason ?? 'no record' };
  }],
  [null, 'an argument lean answers member by member is passed as an object of its answers, its calls asserted', () => {
    const t = proposed(run('describeUser', world)); const text = t?.text ?? '';
    const ok = !!t && t.world?.surfaces.includes('input') && /const input_arg0 = \{ find: vi\.fn\(\)\.mock(?:Resolved|Rejected)ValueOnce\(/.test(text) && /expect\(input_arg0\.find\)\.toHaveBeenNthCalledWith\(1, /.test(text) && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? text.split('\n').find((l) => /const input_arg0/.test(l))?.trim().slice(0, 150) ?? 'no input stub' : coverageTest(run('describeUser', world))?.reason ?? 'no record' };
  }],
  [null, 'a unit that asks the world where no stub answers gets no test, and the reason names the surface', () => {
    const r = run('elapsed', world); const c = coverageTest(r);
    const ok = !proposed(r) && !!c && /performance/.test(c.reason);
    return { ok, detail: c?.reason ?? (proposed(r) ? 'a test was proposed' : 'no coverage record') };
  }],
  [null, 'a helper only the module\'s top level calls gets no test, and the reason says where it is called', () => {
    const r = run('banner', helpers); const c = coverageTest(r);
    const ok = !proposed(r) && !!c && /no exported function of its file calls it; called at the module's top level/.test(c.reason);
    return { ok, detail: c?.reason ?? (proposed(r) ? 'a test was proposed' : 'no coverage record') };
  }],
  [null, 'a helper nothing calls gets no test, with the reason', () => {
    const r = run('orphan', helpers); const c = coverageTest(r);
    const ok = !proposed(r) && !!c && /not exported/.test(c.reason);
    return { ok, detail: c?.reason ?? (proposed(r) ? 'a test was proposed' : 'no coverage record') };
  }],
  [null, 'a promise-returning unit is awaited', () => {
    const t = proposed(run('later')); const text = t?.text ?? '';
    const ok = /async \(\) =>/.test(text) && /\.resolves\.toEqual\(/.test(text);
    return { ok, detail: text.split('\n').filter((l) => /resolves/.test(l)).slice(0, 1).join('') || 'no awaited case' };
  }],
];

let red = 0;
for (const [mechanism, what, check] of checks) {
  if (brk && !mechanism) continue;
  const r = check(brk ? mechanism : null);
  const pass = brk ? !r.ok : r.ok;
  if (!pass) red++;
  console.log(`| ${mechanism ?? 'plain'} | ${what} | ${brk ? (r.ok ? 'GREEN (not caught)' : 'RED (caught)') : r.ok ? 'PASS' : 'FAIL'} | ${String(r.detail).slice(0, 160)} |`);
}
console.log(`new-unit-test${brk ? ' --break' : ''}: ${checks.filter(([m]) => !brk || m).length} checks, ${red} failed`);
process.exit(red ? 1 : 0);
