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
//   new-test-drives   exec/new-test.mjs usableCase/handedBody: a call that handed out functions is a case; the test binds
//                     what the unit returned and calls each handed-out function as lean drove it (handed.ts counter)
//   new-test-drive-types exec/new-unit.mjs handedDraws: a drive draws its arguments by the declared parameter types where
//                     the unit's value holds the function, and calls a method on its holder (handed.ts makeAdder, tally)
//   new-test-callbacks exec/new-unit.mjs callbackCalls: a call whose only requests call a callback it was handed is a
//                     case; the test passes a spy answering what lean's fake answered and asserts the calls (handed.ts mapAll)
//   new-test-world    exec/fake.mjs answerOf + exec/new-unit.mjs runNew + exec/new-test.mjs worldOf: a call that asked the
//                     world is a case with lean's answers (world.ts fetchJson: a test whose self-check passes, world 0)
//   new-test-stubs    exec/new-test.mjs stubsOf: the answers as the runner's stubs (world.ts readConfig: vi.mock of node:fs)
//   new-test-calls    exec/new-test.mjs callsOf: the requests asserted (world.ts saveNote: the write's path and content)
//   url-strings       exec/spec.mjs: a unit that hands a string to the URL parser meets URLs (fetchJson: a response stubbed)
//   hs-cov-newcode-url-callees exec/spec.mjs (lane hs-cov-newcode): through a local callee, and a constructor of a class
//                     whose member does (url-callees.ts StatusClient.settingsStatus: 2 of 2 statements)
//   hs-cov-newcode-regexp exec/spec.mjs 'regexp', gen.mjs, declared.mjs (lane hs-cov-newcode): a RegExp parameter is drawn
//                     as patterns (pattern.ts highlight: real patterns in the test, no stubbed exec)
//   new-test-drive-stubs exec/new-test.mjs usableCase/handedBody (lane w9as): a case that asked the world and handed out a
//                     function is called under the case's stubs, its drives' requests answered in request order (joint.ts
//                     loader: a drive's file read is node:fs mocked; since: the clock of the call, drives closed)
//   new-test-callback-stubs exec/new-unit.mjs callbackCalls `others` (lane w9as): a callback's calls beside a request the
//                     world's stubs answer get a spy (joint.ts tagAll: the spy and the clock)
//   w9eq-method-stubs exec/new-test.mjs methodStubs (lane w9eq): a refused request inside a receiver's own method's run makes
//                     that method the test's spy with its outcome; a closed method runs for real (in process)
// (lane w9au, design/w9au-import-follow.md) a unit whose reach crosses an import the checker follows only as the
// repository resolves it (fixtures/new-unit-test/imports, a workspace read with its own tsconfig files):
//   reach-resolve     common.mjs resolveFrom: an alias of another package's own tsconfig (later: a test), a workspace
//                     package's manifest entry read back to its source (gauge: the source's read of document is seen)
//   reach-packages    exec/new-unit.mjs importSurface: a declared package the checkout does not install (label: a test)
//   reach-builtins    exec/new-unit.mjs importSurface: node:net without Node's declarations (hostKind: a test)
//   reach-reason      exec/new-unit.mjs unitWorld: an import still not followed names why (bannerText)
// (lane w9bg, design/w9bg-scripts.md) a unit of a script, a module that exports nothing:
//   new-test-script   exec/new-unit.mjs isScript/scriptCases, exec/new-test.mjs writeNewTest, exec/new-tests.mjs selection:
//                     the body's runs are the cases, each test imports the script afresh under its stubs and asserts the
//                     requests (script.ts send; script-main.ts headers, reached through main's call chain)
//   new-test-script-reach exec/new-test.mjs writeNewTest: the unit's statements the runs never complete under the stubs
//                     are reported beside the test as unreached, the bar being what the runs reached (lane w9et; before:
//                     the bar, no test; script-main.ts main: the lines after a timer no stub fires)
//   new-test-env      exec/new-test.mjs surfaceOf/stubsOf, exec/new-unit.mjs envRead: an environment variable read is set
//                     (or deleted) as lean's process answered, put back after (env.ts greeting)
//   new-test-output   exec/new-test.mjs isOutput: a console call prints (script.ts: the run that completes logs)
//   new-test-source-name exec/new-test.mjs placeOf, pr.mjs, check.mjs --source-name: a unit lean reads from pr.mjs's
//                     temporary copy gets a test named after, and importing, the repository file (env.ts greeting)
// Plain checks (no mechanism of their own): the clock read once is fake timers (stamp); Math.random is spied (pick); an
// argument lean answers member by member is an object of its answers (describeUser); a unit that asks the world where no
// stub answers gets no test, its reason naming the surface (world.ts elapsed: performance); a helper no export reaches
// gets no test (calc.ts helper: "not exported"; lane w9be: now helpers.ts orphan, below); a promise-returning unit awaits (later: resolves); a handed-out function
// that asks the world where no stub answers gets no test, with that reason (handed.ts reader); the node:test dialect
// asserts a handed-out function and a callback's calls with node:assert alone (node-runner/handed.ts), and a callback's
// spy beside a hand stub of the clock restored in `finally` (node-runner/joint.ts).
// (lane w9be, design/w9be-unexported-helpers.md) a unit no export names (fixtures/new-unit-test/helpers.ts):
//   new-test-caller   exec/new-test.mjs throughCallers + exec/new-unit.mjs callerCases: the exported callers of the file are
//                     drawn with the helper's probes on, their calls that complete its statements are its cases (normalise
//                     through key: 2 of 2)
//   new-test-through  exec/new-test.mjs testText: the test imports and calls the caller, asserts its outcome; the mutants
//                     planted in the helper are killed through it (normalise: `import { key }`, killed >= 1)
// (lane w3d, design/w3d-writer-reach.md) a unit whose branch only a changed input reaches (pairs/new_unit_test_search route):
//   new-test-search   exec/new-test.mjs reachSearch + exec/new-unit.mjs ownSearch: the statements the closed calls leave
//                     uncompleted are the input search's targets; the input it keeps is a case (route: 6 of 6, line 9's
//                     `escalate:`), its recipe replayed against the mutants (a kill by the searched case)
//   new-test-caller-none  exec/new-test.mjs throughCallers: no exported caller reaches the helper on an admitted draw, the
//                     reason names the callers tried and the first statement none reached (special: label, line 16)
// Its plain checks: a helper nothing calls gets no test with the export proposal switched off (lane w9dq; helpers.ts orphan: "not exported"); a helper only a class member calls keeps the member
// limit and names the member (helpers.ts pad: Ticket.code); a helper two calls below its exported caller (helpers.ts quote
// through line); the shape of a private merge of two record lists (evidence.ts mergeNotes through buildPrompt); a helper
// only the module's top level calls names where (helpers.ts banner).
// (lane w9bh, design/w9bh-merge.md) the three lanes in one writer: a case through an exported caller is the same case as
// the unit's own (fixtures/new-unit-test/through.ts), and a script's unit takes the script's runs before any caller:
//   new-test-through-cases exec/new-unit.mjs callerCases/callCase: a caller's call is recorded as runNew records the unit's
//                     (its drives, the callbacks it was handed, every request its drives made), and the writer judges it
//                     through the caller's declaration (counterFrom through makeCounter: drives; readerAt through openDir:
//                     drives under node:fs stubs; stampEach through tagItems: a callback's spy beside the clock)
//   new-test-through-order exec/new-test.mjs writeNewTest: a unit of a script goes to the script's runs, never to callers
//                     (script.ts send: a script test, no `through`)
// (lane w9av, design/w9av-admitted-inputs.md) a parameter whose type lean cannot read (fixtures/new-unit-test/admitted.ts):
//   w9av-unresolved   exec/declared.mjs unresolvedHandle: a parameter whose type the program cannot resolve admits lean's
//                     handle as a stand-in; the test passes lean's input stub for it (lane w9cb: w9al inputArgs; admitted.ts spanLabel)
//   w9av-stand-in     exec/new-unit.mjs runNew: a stand-in's call is a case of the test alone, no fact (admitted.ts spanRequired)
//   w9av-cut-leaves   exec/spec.mjs cutSpec: a primitive leaf past the depth bound is read as itself (admitted.ts deepName)
//   w9av-unread-type  exec/declared.mjs unresolvedHandle: an object type lean reads no member of admits the handle, an input
//                     stub in the test (admitted.ts tagged)
//
// (lane w9bj, design/w9bj-methods.md) a class member on a receiver a test builds (fixtures/new-unit-test/members.ts):
//   new-test-receiver exec/new-unit.mjs memberCases/memberCall + exec/new-test.mjs callersOf/testText: the receiver is the
//                     class's constructor on drawn admitted arguments (Meter.record: a config object; Template.fill: its
//                     file read stubbed), else an object of the prototype holding the fields read (Shelf.count); a helper
//                     only a member calls is tested through it (helpers.ts pad through Ticket.code, the check that was
//                     "keeps the member limit"); the reason names what stops each receiver kind (members-timer.ts
//                     Timer.since) and a member of an unexported class (members.ts slugOf, Index.add)
//   new-test-receiver-reach exec/new-test.mjs writeNewTest/readsAt: a statement no receiver completes is reported with the
//                     fields it reads, the rest is the bar (Session.describe: this.#token)
//   new-test-receiver-need exec/new-unit.mjs memberCases: the plain object is drawn only where the constructed receiver
//                     leaves a need (Meter.record: every statement completed constructed, no object drawn)
//   new-test-static-and-getter exec/new-test.mjs calleeOf/callExpr: a static is called on its class (Meter.parse), a getter
//                     read (Meter.remaining), a setter assigned (Meter.allowance)
//
// (lane w9cq, design/w9cq-load-time-world-values.md) a value a module took from the world at load (pair new_unit_test_load):
//   w9cq-load-stubs   exec/new-unit.mjs unitWorld/withLoad + exec/new-test.mjs loadsOf/stubsOf: the packages loading asked,
//                     or the unit reads without a trap, are stubbed at load with handles of lean's kind (userForm: a schema
//                     built at load; isMissing: a package class read as instanceof's right side; Labels.label: a class a
//                     DI package decorates, whose method reads a constant set at load)
//   w9cq-held-bindings exec/new-test.mjs boundOf: a handle the outcome holds is the module binding that holds it (userForm,
//                     formFor's handed-out function: `schema: userSchema`) or the stub's member (targetOf: an enum member)
// Its plain check: a binding a behavioural fake set at load (fs-load.ts capped: a file read) keeps its refusal, naming the read.
// (lane w9do, design/w9do-load-answers.md) what a behavioural model answered at load (pair new_unit_test_load_answers):
//   w9do-load-answers exec/fake.mjs readAnswer + exec/new-unit.mjs loadAsk + exec/new-test.mjs loadsOf/stubsOf/testText: an
//                     environment variable read at load is set as lean answered it before the test imports the unit inside
//                     its first hook (endpoint.ts endpoint, beside a package stubbed at load: cline#13857's shape)
//   w9do-load-reasons exec/new-unit.mjs loadNamed + exec/new-test.mjs loadClosers: a refusal names every request that
//                     closed the load stubs (cores.ts workerCount: `call module:node:os.cpus`, behind another entry)
// (lane w9cs3, design/w9cs3-writer-world.md) the writer under the repository's runner (pairs new_unit_test_runner_surface,
// new_unit_test_world_stubs):
//   new-test-runner-surface exec/new-test.mjs runnerSurfaceOf/pastRunner/runnerDrives: the runner's modules and its declared
//                     globals are the runner's (hooks.ts resetAfter: the hook handed to afterEach is the runner's to run,
//                     and dropping the registration is no kill); the setup's requests are the environment's since lane
//                     w9dj (report.ts post, a script under a vitest setup that registers a hook, cline#13799's class: its
//                     check runs under w9dj-environment-trace, the sandbox's own mark)
//   new-test-world-stubs exec/new-test.mjs madeHandle/inputsOf: a handle a stubbed call answered is an object of lean's
//                     answers to its members (metrics.ts track: a lacking package's factory answers the client it calls)
// (lane w3e, design/w3e-class-members.md) a class member's receiver as the repository builds it (pair new_unit_test_receiver):
//   new-test-receiver-stand-in exec/new-unit.mjs memberCall/memberCases: a constructor's or a member's argument of a type the
//                     program cannot resolve admits lean's handle as a stand-in, as runNew's draws do (QuotaController.update:
//                     a handler on framework types; Notice.describe: a receiver built on an unresolved init)
//   new-test-constructor-unit exec/new-unit.mjs memberCall + exec/new-test.mjs callExpr/testText/handedBody/wroteLines: a
//                     constructor unit's call is `new C(...)`, its instance's own keys and fields asserted (Notice.constructor,
//                     members.ts Meter.constructor), never `self.constructor(...)`
//
//   node tests/new-unit-test.mjs           each check green
//   node tests/new-unit-test.mjs --break   each check once with its mechanism switched off: every one must be red
import { broken } from '../break.mjs';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { wrapWalk, resumeReach } from '../exec/new-unit.mjs'; // (int9) the two-wrap resume check, in process
import { worldOf } from '../exec/new-test.mjs'; // (lane w9ek rule 2) the package-free bound check, in process
import { methodStubs } from '../exec/new-test.mjs'; // (lane w9eq) the receiver method stubs, in process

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
// (the lead's observed-in-runner, 42f43a21bd, design/observed-in-runner.md) a unit whose every call asks lean's world gets
// either the refusal (no test, the coverage record names the surface) or the observed-in-runner form: a proposed test
// with `observed`, whose `observed.instead` carries the same refusal word for word. The refusal is matched by `re` in
// either place; under LEAN_BREAK=observed-in-runner only the old strict form passes (no test, the refusal)
const refusedOrObserved = (r, re, cut = re) => { // `cut`: the pattern read in observed.instead, which the writer cuts at 400 characters (new-test.mjs observedRecord)
  const t = proposed(r), c = coverageTest(r);
  if (broken('observed-in-runner')) return { ok: !t && !!c && re.test(c.reason), text: c?.reason ?? (t ? 'a test was proposed' : 'no coverage record') };
  if (t) return { ok: !!t.observed && cut.test(t.observed.instead ?? ''), text: t.observed ? `observed: ${String(t.observed.instead ?? '').slice(0, 200)}` : 'a test was proposed, not in the observed-in-runner form' };
  return { ok: !!c && re.test(c.reason), text: c?.reason ?? 'no coverage record' };
};
const calc = path.join(fixtures, 'calc.ts'), handed = path.join(fixtures, 'handed.ts'), world = path.join(fixtures, 'world.ts'), joint = path.join(fixtures, 'joint.ts');
const script = path.join(fixtures, 'script.ts'), scriptMain = path.join(fixtures, 'script-main.ts'), envFile = path.join(fixtures, 'env.ts');
const helpers = path.join(fixtures, 'helpers.ts'), evidence = path.join(fixtures, 'evidence.ts'), through = path.join(fixtures, 'through.ts'), admitted = path.join(fixtures, 'admitted.ts');
const urlCallees = path.join(fixtures, 'url-callees.ts'), pattern = path.join(fixtures, 'pattern.ts'); // (lane hs-cov-newcode)
const members = path.join(fixtures, 'members.ts'), membersTimer = path.join(fixtures, 'members-timer.ts'); // (lane w9bj)
const cache = new Map();
// (lane m-hard-ask, design/program-facts.md) rows whose script or module constants read environment variables at load
// and restate lean's drawn values: under env-unset-at-load a variable no test configuration defines reads unset at load,
// as in the runner (tests/new-unit-env.mjs states that expectation); these rows keep theirs with that switch off
const envDrawn = (m) => [m, 'env-unset-at-load'].filter(Boolean).join(',');
const run = (unit, file = calc, m = null, n = 24, project = null) => { const k = `${file}|${unit}|${m}|${n}|${project}`; if (!cache.has(k)) cache.set(k, lean(['--candidate', file, '--unit', unit, '--n', String(n)], m, project)); return cache.get(k); };
// (lane w9au) the workspace fixture, read with the app package's own tsconfig
const app = path.join(fixtures, 'imports', 'packages', 'app'), units = path.join(app, 'src', 'units.ts'), address = path.join(app, 'src', 'address.ts');
const inApp = (unit, m = null, file = units) => run(unit, file, m, 24, path.join(app, 'tsconfig.json'));
const loadPair = path.join(here, 'pairs', 'new_unit_test_load'), loadFile = path.join(loadPair, 'candidate.ts'); // (lane w9cq)
const onLoad = (unit, m = null, file = loadFile) => run(unit, file, m, 24, path.join(loadPair, 'tsconfig.json'));
const surfacePair = path.join(here, 'pairs', 'new_unit_test_runner_surface'), stubsPair = path.join(here, 'pairs', 'new_unit_test_world_stubs'); // (lane w9cs3)
const linkPair = path.join(here, 'pairs', 'new_unit_test_link_reads'), setupPair = path.join(here, 'pairs', 'new_unit_test_setup_unit'); // (lane w9dj)
const plainMjs = path.join(fixtures, 'plain.mjs'); // (lane w9dn)
const nodeEsm = path.join(fixtures, 'node-esm', 'scale.ts'), nodeEsmMoved = path.join(fixtures, 'node-esm-moved', 'src', 'scale.ts'), nodeBare = path.join(fixtures, 'node-bare', 'scale.ts'); // (m-reach, node-import-form)
const answersPair = path.join(here, 'pairs', 'new_unit_test_load_answers'); // (lane w9do)
const onAnswers = (unit, file, m = null) => run(unit, path.join(answersPair, file), m, 24, path.join(answersPair, 'tsconfig.json'));
const onSurface = (unit, file, m = null) => run(unit, path.join(surfacePair, file), m, 24, path.join(surfacePair, 'tsconfig.json'));
const loadOk = (t, spec) => !!t && t.world?.loads?.includes(spec) && t.text.includes(`vi.mock(${JSON.stringify(spec)}, () => { const handle = `) && t.check?.passed === t.cases && t.check.world === 0 && t.statements.missed.length === 0;
const searchFile = path.join(here, 'pairs', 'new_unit_test_search', 'candidate.ts'); // (lane w3d)
const receiverFile = path.join(here, 'pairs', 'new_unit_test_receiver', 'candidate.ts'); // (lane w3e)
const reachReason = (r) => records(r).find((x) => x.kind === 'new:coverage' && x.phase === 'draw')?.reason ?? coverageTest(r)?.reason ?? '';

const checks = [
  ['w9eq-method-stubs', 'a request a receiver\'s own method\'s run made that no stub answers: that method is spied with its outcome, a closed one runs for real', (m) => {
    // (lane w9eq, design/w9eq-receiver-method-stub.md) a case of `send` whose world holds `format` (closed: no request),
    // then `connect` (a request no stub answers, `call this.hub.watch` handing a function, then a read the stub's literal
    // answers); the judge refuses the callback request, as worldOf does
    const prev = process.env.LEAN_BREAK; if (m) process.env.LEAN_BREAK = m; else delete process.env.LEAN_BREAK;
    try {
      const watch = { op: 'call', path: 'ctor0.watch', args: ['a', { $fn: '#0' }], callback: true, shown: { returns: { $undefined: true } } };
      const after = { op: 'get', path: 'conn0.open', shown: { returns: true } };
      const c = { outcome: { returned: 'ok' }, drives: [{ $fn: '#0', args: ['x'], returned: { $undefined: true } }], left: { inbox: [], sent: 1 },
        world: { trace: [{ op: 'call', path: 'ctor0.watch', args: watch.args }], answers: [watch, after], pending: [], graph: [] },
        methods: [{ name: 'format', depth: 0, args: [1], from: [0, 0], to: [0, 0], outcome: { returns: '+1' }, wrote: [] }, { name: 'connect', depth: 0, args: ['a'], from: [0, 0], to: [1, 1], outcome: { resolves: { $fake: 'conn0' } }, wrote: ['inbox'] }] };
      const judge = (seen, made) => { const a = seen.world.answers.find((x) => x.callback); return a ? { refused: 'the unit hands the world a function', entry: a } : { answers: seen.world.answers.map((x) => ({ kind: 'input', root: made[0], op: x.op, path: x.path })) }; };
      const r = methodStubs(c, judge);
      const stub = r?.answers?.find((x) => x.kind === 'method');
      const ok = !!r?.ok && !!stub && stub.name === 'connect' && JSON.stringify(stub.shown) === JSON.stringify({ resolves: { $input: 'input_conn0' } }) && !r.answers.some((x) => x.name === 'format') && r.world.answers.length === 1 && r.world.trace.length === 0 && r.drives.length === 0 && r.wrote === null && r.handles.join() === 'conn0';
      return { ok, detail: r ? JSON.stringify({ ok: r.ok, refused: r.refused, stubs: r.answers?.filter((x) => x.kind === 'method').map((x) => x.name), world: r.world && [r.world.trace.length, r.world.answers.length], drives: r.drives?.length, wrote: r.wrote ? [...r.wrote] : r.wrote, handles: r.handles }) : 'no stub (null)' };
    } finally { if (prev === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = prev; }
  }],
  ['w9dv-resume-wraps', 'one memoised walk wrapped for two loads: the second wrap resumes after the first read the walk on, and throws nothing', (m) => {
    // (int9) lane w9dv memoises a unit's reach walk and wraps it per load (wrapWalk); lane w9ds's resume runs once on the raw
    // walk and nulls itself. The candidate's full 75 lost cline#13857~m1/~m2 and three.js#35267~m3 to "the test writer failed:
    // w.resume is not a function": the writer resumed one walk through a wrap made before another wrap had resumed it
    const prev = process.env.LEAN_BREAK; if (m) process.env.LEAN_BREAK = m; else delete process.env.LEAN_BREAK;
    try {
      let resumed = 0, capped = true;
      const raw = { entries: ['names fetch (global)'], notes: new Map(), loadSpecs: null, get complete() { return !capped; }, get early() { return capped; }, readOn: null, closedBy: null, resume: null };
      raw.resume = (over) => { resumed++; capped = false; raw.resume = null; raw.entries = ['names fetch (global)', 'imports remote-kit']; raw.readOn = { stopped: 'before its first three entries', whole: true }; return true; };
      const loaded = { links: new Map(), held: () => new Map() };
      const a = wrapWalk(raw, loaded), b = wrapWalk(raw, loaded);
      const first = resumeReach(a.load, () => false);
      let second, threw = null; try { second = resumeReach(b.load, () => false); } catch (e) { threw = String(e?.message ?? e); }
      const ok = first === true && second === true && threw === null && resumed === 1 && b.length === 2 && b.load.readOn?.whole === true;
      return { ok, detail: threw ? `the second wrap threw: ${threw}` : `first ${first}, second ${second}, raw resumed ${resumed} time(s), second wrap entries ${b.length}, readOn ${JSON.stringify(b.load.readOn)}` };
    } finally { if (prev === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = prev; }
  }],
  ['w9ek-package-free-reach', 'a walk its bounds stopped is no refusal by itself when the load linked no package as a fake; with a package, the bound refuses as before', (m) => {
    // (lane w9ek rule 2) three.js: the walk into the repository's built bundle three.core.js stops at the draws' bound and the
    // writer's resume budget; with no package to stub at load, the entries read are judged as they are and the trace judges the rest
    const prev = process.env.LEAN_BREAK; if (m) process.env.LEAN_BREAK = m; else delete process.env.LEAN_BREAK;
    try {
      const caseOf = (fakes) => { const graph = ['the reach not read whole (its walk stopped before its first three entries, past 2048 owners)']; Object.defineProperty(graph, 'load', { value: { notes: new Map(), loadSpecs: null, links: new Map(), held: new Map(), complete: false, resume: null, fakes }, enumerable: false }); return { world: { graph, trace: [], answers: [], pending: [] }, args: [], outcome: { returned: 1 } }; };
      const free = worldOf(caseOf([]), {}), withPkg = worldOf(caseOf(['@acme/store']), {});
      const ok = !free.refused && typeof withPkg.refused === 'string' && withPkg.refused.includes('the reach not read whole');
      return { ok, detail: `package-free: ${free.refused ?? 'no refusal'}; with a package: ${withPkg.refused ?? 'no refusal'}` };
    } finally { if (prev === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = prev; }
  }],
  ['new-reach', 'the statements of a unit no parent holds are probed and counted', (m) => {
    const t = proposed(run('bucket', calc, m)); const s = t?.statements ?? {};
    const ok = !!t && s.listed === 7 && s.reached === 7 && s.missed.length === 0;
    return { ok, detail: t ? `listed ${s.listed}, reached ${s.reached}, missed ${JSON.stringify(s.missed)}` : `no record: ${coverageTest(run('bucket', calc, m))?.reason ?? ''}` };
  }],
  ['new-reach', 'the record lists the lines of the statements it counted, so a reader knows which lines the test runs', (m) => {
    const t = proposed(run('bucket', calc, m)); const s = t?.statements ?? {}; const ls = s.lines;
    const ok = !!t && Array.isArray(ls) && ls.length > 0 && s.listed > 0 && ls.length === s.listed && ls.every(Number.isInteger) && ls.every((l, i) => i === 0 || l >= ls[i - 1]); // (22 Nov) an empty list passed every other clause
    return { ok, detail: t ? `lines ${JSON.stringify(ls)}, listed ${s.listed}` : `no record: ${coverageTest(run('bucket', calc, m))?.reason ?? ''}` };
  }],
  ['new-test-cases', 'every closed call is a case', (m) => {
    const r = run('bucket', calc, m); const t = proposed(r);
    const ok = !!t && t.closed === 24 && t.cases >= 3;
    return { ok, detail: t ? `closed ${t.closed}, cases ${t.cases}` : `no record: ${coverageTest(r)?.reason ?? ''}` };
  }],
  ['new-test-source', 'a returned value prints as its JavaScript', (m) => {
    const t = proposed(run('bucket', calc, m)); const text = t?.text ?? '';
    const ok = /toEqual\(":zero"\)/.test(text) && /toThrow\(new \w+\("not a number: /.test(text) && !/toEqual\(null\)/.test(text);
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
  ['hs-cov-newcode-url-callees', 'a member that requests through its class\'s own helper (`${this.baseUrl}${path}`) meets URLs, its receiver built by one: the requests are made and the test completes each statement (lane hs-cov-newcode)', (m) => {
    const t = proposed(run('StatusClient.settingsStatus', urlCallees, m)); const st = t?.statements;
    const ok = !!t && st?.listed > 0 && st.reached === st.listed && t.check?.passed === t.cases && /new StatusClient\("https?:\/\//.test(t.text ?? '');
    return { ok, detail: t ? `reached ${st?.reached} of ${st?.listed}, cases ${t.cases}` : coverageTest(run('StatusClient.settingsStatus', urlCallees, m))?.reason ?? 'no record' };
  }],
  ['hs-cov-newcode-regexp', 'a unit handed the platform\'s RegExp is called on patterns, not on a handle whose exec the test stubs: a match found and one missed, each statement completed (lane hs-cov-newcode)', (m) => {
    const t = proposed(run('highlight', pattern, m)); const st = t?.statements; const text = t?.text ?? '';
    const ok = !!t && st?.listed > 0 && st.reached === st.listed && t.check?.passed === t.cases && /highlight\([^\n]*, \/[^\n]*\/[gi]*\)\)\.toEqual/.test(text) && !/\.exec\)\.toHaveBeen/.test(text);
    return { ok, detail: t ? `reached ${st?.reached} of ${st?.listed}, cases ${t.cases}: ${text.split('\n').find((l) => /expect\(highlight/.test(l))?.trim().slice(0, 90)}` : coverageTest(run('highlight', pattern, m))?.reason ?? 'no record' };
  }],
  // (lane w9au) an import the reach could not follow is followed as the repository resolves it (design/w9au-import-follow.md)
  [null, 'an alias of another workspace package\'s own tsconfig is followed (`@lib/tick` from Clock.now): the unit gets a test (lane w9cs: an alias not followed is an undeclared module the world answers, and its trapped use is no stop, so the row is plain; the gauge row below is the mechanism\'s)', (m) => {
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
  ['reach-builtins,hs-newunit-world2-modelled', 'a Node builtin read without Node\'s declarations is a world surface lean answers (`isIP` of node:net, called): the unit gets a test (two mechanisms give it: the import read as a builtin surface, and a modelled builtin\'s in-memory member linked as Node\'s own; the break form turns off both)', (m) => {
    const r = inApp('hostKind', m); const t = proposed(r);
    const ok = !!t && t.check?.passed === t.cases && t.check.world === 0 && !/cannot follow/.test(reachReason(r));
    return { ok, detail: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}` : reachReason(r) || 'no record' };
  }],
  [null, 'reach-builtins: either mechanism alone keeps hostKind\'s test and its reach (reach-builtins off, then hs-newunit-world2-modelled off)', () => {
    const one = (m) => { const r = inApp('hostKind', m); const t = proposed(r); return { m, ok: !!t && t.check?.passed === t.cases && t.check.world === 0 && !/cannot follow/.test(reachReason(r)), why: t ? `cases ${t.cases}` : reachReason(r) || 'no record' }; };
    const rs = ['reach-builtins', 'hs-newunit-world2-modelled'].map(one);
    return { ok: rs.every((x) => x.ok), detail: rs.map((x) => `${x.m} off: ${x.ok ? 'green' : 'RED ' + x.why}`).join('; ') };
  }],
  ['reach-reason', 'an import still not followed names why (`@/meta/version`: the tsconfig path names no file)', (m) => {
    const r = inApp('bannerText', m); const why = reachReason(r);
    // (lane q-bindings, design/unloaded-bodies.md) `b` is lean's handle and banner.ts never loads, so Banner.text's read of VERSION
    // never happens in a case: the writer may propose a test (LEAN_BREAK=unloaded-bodies: refused, as before); the reason still names why
    const ok = (!proposed(r) || !broken('unloaded-bodies')) && /an import lean cannot follow: `VERSION` \(banner\.ts:5\): the tsconfig path for '@\/meta\/version' names no file/.test(why);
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
  ['new-test-caller-none', 'no exported caller reaches the helper on an admitted draw: the reason names the callers tried and the first statement none reached (the export proposal switched off, lane w9dq)', (m) => {
    const r = run('special', helpers, m ? `w9dq-export-test,${m}` : 'w9dq-export-test'); const c = coverageTest(r);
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
  // (lane w9bj) was 'a helper only a class member calls keeps the member limit': the member is now its caller
  ['new-test-receiver', 'a helper only a class member calls is tested through it, on a receiver its constructor builds (pad through Ticket.code)', (m) => {
    const r = run('pad', helpers, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && JSON.stringify(t.through?.callers) === '["Ticket.code"]' && /^import \{ Ticket \} from '\.\/helpers';$/m.test(text) && /const self = new Ticket\(-?\d+\);/.test(text) && /expect\(self\.code\(\)\)\.toEqual\("\d{4,}"\);/.test(text) && t.receiver?.kind === 'constructed' && t.statements.missed.length === 0 && t.mutants?.killed >= 1 && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `through ${JSON.stringify(t.through?.callers)}, receiver ${JSON.stringify(t.receiver?.kinds)}, mutants ${t.mutants?.killed}/${t.mutants?.planted}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  [null, 'a `.js` specifier naming a `.ts` file is followed (TypeScript\'s own resolution): the unit gets a test', () => {
    const r = inApp('quad'); const t = proposed(r);
    const ok = !!t && t.check?.passed === t.cases;
    return { ok, detail: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}` : reachReason(r) || 'no record' };
  }],
  // (lane hs-newunit-world2, design/hs-newunit-world2.md) was 'node:net called by the unit is mocked with lean's answers':
  // node:net's isIP touches no world (fakes/pure.mjs, a row of a modelled module), so it is Node's own in lean's run and in
  // the test, which mocks nothing; under the break the model's handle and the mock with lean's answers, as before
  ['hs-newunit-world2-modelled', 'node:net\'s isIP called by the unit is Node\'s own: the test mocks no node:net and asserts its answers', (m) => {
    const r = inApp('isAddress', m, address); const t = proposed(r); const text = t?.text ?? '';
    const ok = !/vi\.mock\("node:net", /.test(text) && /expect\(isAddress\(/.test(text) && t.check?.passed === t.cases && t.check.world === 0;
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
    const v = refusedOrObserved(run('elapsed', world), /performance/);
    return { ok: v.ok, detail: v.text };
  }],
  [null, 'a helper only the module\'s top level calls gets no test, and the reason says where it is called (the export proposal switched off, lane w9dq)', () => {
    const r = run('banner', helpers, 'w9dq-export-test'); const c = coverageTest(r);
    const ok = !proposed(r) && !!c && /no exported function of its file calls it; called at the module's top level/.test(c.reason);
    return { ok, detail: c?.reason ?? (proposed(r) ? 'a test was proposed' : 'no coverage record') };
  }],
  [null, 'a helper nothing calls gets no test, with the reason (the export proposal switched off, lane w9dq)', () => {
    const r = run('orphan', helpers, 'w9dq-export-test'); const c = coverageTest(r);
    const ok = !proposed(r) && !!c && /not exported/.test(c.reason);
    return { ok, detail: c?.reason ?? (proposed(r) ? 'a test was proposed' : 'no coverage record') };
  }],
  // (lane w9dq, design/w9dq-export-test.md) a helper no exported caller reaches gets a test of its own under the export the
  // proposal adds: the record's needs.export names the declaration line and the test imports the unit by name
  ['w9dq-export-test', 'a helper nothing calls gets a test under the export the proposal adds: needs.export names its declaration line, the test imports it by name (helpers.ts orphan)', (m) => {
    const r = run('orphan', helpers, m); const t = proposed(r); const e = t?.needs?.export?.edits ?? [];
    const ok = !!t && e.length === 1 && e[0].line === 30 && e[0].column === 1 && e[0].insert === 'export ' && /^function orphan\(/.test(e[0].line_text) && /^import \{ orphan \} from '\.\/helpers';$/m.test(t.text) && t.check?.passed === t.cases && t.check.world === 0 && t.through?.direct === true;
    return { ok, detail: t ? `needs ${JSON.stringify(t.needs)}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['w9dq-export-test', 'a helper only a member of an unexported class calls gets a test of its own too (members.ts slugOf)', (m) => {
    const r = run('slugOf', members, m); const t = proposed(r);
    const ok = !!t && (t.needs?.export?.edits?.length ?? 0) >= 1 && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `needs ${JSON.stringify(t.needs)}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['w9dq-export-test', 'a member of a class its module does not export gets a test under the export the proposal adds: the class is imported by name and built (members.ts Index.add)', (m) => {
    const r = run('Index.add', members, m); const t = proposed(r); const e = t?.needs?.export?.edits ?? [];
    const ok = !!t && t.needs?.export?.name === 'Index' && e.length >= 1 && /^class Index\b/.test(e[0].line_text) && /^import \{ Index \} from '\.\/members';$/m.test(t.text) && /new Index\(/.test(t.text) && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `needs ${JSON.stringify(t.needs)}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  [null, 'a promise-returning unit is awaited', () => {
    const t = proposed(run('later')); const text = t?.text ?? '';
    const ok = /async \(\) =>/.test(text) && /\.resolves\.toEqual\(/.test(text);
    return { ok, detail: text.split('\n').filter((l) => /resolves/.test(l)).slice(0, 1).join('') || 'no awaited case' };
  }],
  ['new-test-drives', 'a function the unit handed out is called by the test as lean drove it', (m) => {
    const t = proposed(run('counter', handed, m)); const text = t?.text ?? '';
    const ok = !!t && t.drives?.cases >= 1 && t.drives.calls >= 4 && /const out = counter\(/.test(text) && /expect\(out\.next\(\)\)\.toEqual\(\d+\)/.test(text) && /out\.reset\(\)/.test(text) && /next: expect\.any\(Function\)/.test(text) && t.check?.passed === t.cases && t.statements.missed.length === 0;
    return { ok, detail: t ? `drives ${JSON.stringify(t.drives)}, reached ${t.statements.reached} of ${t.statements.listed}, ${text.split('\n').filter((l) => /out\./.test(l)).slice(0, 2).join(' | ').trim()}` : coverageTest(run('counter', handed, m))?.reason ?? 'no record' };
  }],
  ['new-test-drive-types', 'a handed-out function is called on arguments its declared types admit, a method on its holder', (m) => {
    const a = proposed(run('makeAdder', handed, m)), b = proposed(run('tally', handed, m));
    const calls = [...(a?.text ?? '').matchAll(/out\(([^)]*)\)/g)].map((x) => x[1]);
    const ok = !!a && !!b && calls.length >= 3 && calls.every((x) => /^-?(?:\d+(?:\.\d+)?|Infinity)$/.test(x.trim())) && /expect\(out\.inc\(\)\)\.toEqual\(\d+\)/.test(b.text) && a.check?.passed === a.cases && b.check?.passed === b.cases;
    return { ok, detail: `makeAdder: ${a ? `out(${calls.slice(0, 4).join('), out(')})` : coverageTest(run('makeAdder', handed, m))?.reason ?? 'no record'}; tally: ${b ? 'proposed' : coverageTest(run('tally', handed, m))?.reason ?? 'no record'}` };
  }],
  ['new-test-callbacks', 'a callback the unit is handed is a spy answering what lean answered, its calls asserted', (m) => {
    const t = proposed(run('mapAll', handed, m)); const text = t?.text ?? '';
    const ok = !!t && t.callbacks?.cases >= 1 && t.callbacks.calls >= 1 && /const f = vi\.fn\(\)\.mockReturnValueOnce\(/.test(text) && /expect\(f\)\.toHaveBeenCalledTimes\([1-9]\)/.test(text) && /expect\(f\)\.toHaveBeenNthCalledWith\(1, /.test(text) && t.check?.passed === t.cases && t.statements.missed.length === 0;
    return { ok, detail: t ? `callbacks ${JSON.stringify(t.callbacks)}, ${text.split('\n').filter((l) => /vi\.fn|NthCalled/.test(l)).slice(0, 2).map((l) => l.trim()).join(' | ')}` : coverageTest(run('mapAll', handed, m))?.reason ?? 'no record' };
  }],
  // (lane w9cb, design/w9cb-merge.md) on the head the writer builds an argument handle as lean's input stub (lane w9al
  // inputArgs: an object of the answers it gave, none for one never read), so a stand-in's closed call is a test whose
  // self-check restates it on that stub; w9av's `an input the test cannot build` names a handle no input stub restates
  ['w9av-unresolved', 'a parameter whose declared type the program cannot resolve admits lean\'s handle; the test passes the input stub it builds', (m) => {
    const r = run('spanLabel', admitted, m, 12); const d = r.certificate?.newUnit?.declaration?.inputs ?? {}; const t = proposed(r);
    const f = run('spanRequired', admitted, m, 12), fd = f.certificate?.newUnit?.declaration?.inputs ?? {}; const faults = records(f).filter((x) => x.kind === 'new:fault').length; // a stand-in is no fact: no fault on it
    const ok = d.standIn?.closed > 0 && d.admitted === 0 && !!t && /const input_arg0 = \{\};/.test(t.text) && /expect\(spanLabel\(input_arg0, /.test(t.text) && t.check?.passed === t.cases && fd.standIn?.closed > 0 && faults === 0;
    return { ok, detail: `stand-in ${JSON.stringify(d.standIn ?? null)} of ${d.drawn}; ${t ? `${t.text.split('\n').find((l) => /expect\(/.test(l))?.trim()} check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record'}; spanRequired: stand-in ${JSON.stringify(fd.standIn ?? null)}, ${faults} new:fault` };
  }],
  ['w9av-stand-in', 'a stand-in is no fact: a call that throws without reading its unresolved argument claims no fault', (m) => {
    const f = run('spanRequired', admitted, m, 12), fd = f.certificate?.newUnit?.declaration?.inputs ?? {}; const faults = records(f).filter((x) => x.kind === 'new:fault').length;
    const draw = records(f).find((x) => x.kind === 'new:coverage' && x.phase === 'draw');
    const ok = fd.standIn?.closed > 0 && fd.admitted === 0 && faults === 0 && /admitted only through a stand-in/.test(draw?.reason ?? '');
    return { ok, detail: `stand-in ${JSON.stringify(fd.standIn ?? null)}, admitted ${fd.admitted}, ${faults} new:fault; ${String(draw?.reason ?? 'no draw record').slice(0, 120)}` };
  }],
  ['w9av-cut-leaves', 'a primitive leaf past lean\'s depth bound is drawn and admitted as its primitive: the unit gets a test', (m) => {
    const r = run('deepName', admitted, m, 12); const d = r.certificate?.newUnit?.declaration?.inputs ?? {}; const t = proposed(r);
    const ok = d.admitted > 0 && d.closed > 0 && !!t && /expect\(deepName\(\{ a: \{ b: \{ c: \{ d: \{ e: \{[^}]*name: "[^"]*"/.test(t.text) && t.check?.passed === t.cases;
    return { ok, detail: `admitted ${d.admitted} of ${d.drawn}, closed ${d.closed}; ${t ? t.text.split('\n').find((l) => /expect\(/.test(l))?.trim() : coverageTest(r)?.reason ?? 'no record'}` };
  }],
  ['w9av-unread-type', 'an object type lean reads no member of (an empty interface, a record past the depth bound) admits lean\'s handle; the test passes input stubs', (m) => {
    const r = run('tagged', admitted, m, 12); const d = r.certificate?.newUnit?.declaration?.inputs ?? {}; const t = proposed(r);
    const ok = d.standIn?.closed > 0 && !!t && /const input_arg0 = \{\};/.test(t.text) && /const input_arg1_a_b_c_d_e_held = \{\};/.test(t.text) && t.check?.passed === t.cases;
    return { ok, detail: `stand-in ${JSON.stringify(d.standIn ?? null)} of ${d.drawn}; ${t ? `${t.text.split('\n').filter((l) => /const input_/.test(l)).map((l) => l.trim()).slice(0, 2).join(' ')} check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record'}` };
  }],
  [null, 'a handed-out function that asks the world gets no test, with the reason', () => {
    const r = run('reader', handed); const c = coverageTest(r);
    const ok = !proposed(r) && !!c && /a handed-out function whose outcome holds a value of the world/.test(c.reason);
    return { ok, detail: c?.reason ?? (proposed(r) ? 'a test was proposed' : 'no coverage record') };
  }],
  [null, 'the node:test dialect asserts handed-out functions and callbacks with node:assert', () => {
    const file = path.join(fixtures, 'node-runner', 'handed.ts'); const a = proposed(run('counter', file)), b = proposed(run('mapAll', file));
    const ok = !!a && !!b && a.dialect === 'node:test' && /assert\.strictEqual\(typeof out\.next, 'function'\)/.test(a.text) && /assert\.deepStrictEqual\(out\.next\(\), \d+\)/.test(a.text) && /const fCalls: unknown\[\]\[\] = \[\];/.test(b.text) && /assert\.deepStrictEqual\(fCalls, \[\[/.test(b.text) && a.check?.passed === a.cases && b.check?.passed === b.cases;
    return { ok, detail: `${a ? a.dialect : 'counter: none'}; ${b ? (b.text.split('\n').find((l) => /fCalls, \[\[/.test(l)) ?? 'no call assertion').trim() : 'mapAll: none'}` };
  }],
  // (lane w9as) the two lanes in one case: a handed-out function or a callback beside the world's stubs (design/w9as-merge.md)
  ['new-test-drive-stubs', 'a handed-out function that asks the world is called under the stubs of lean\'s answers', (m) => {
    const a = proposed(run('loader', joint, m)), b = proposed(run('since', joint, m)); const ta = a?.text ?? '', tb = b?.text ?? '';
    const ok = !!a && !!b && a.drives?.calls >= 3 && a.world?.stubs >= 3 && /vi\.mock\("node:fs", /.test(ta) && /const out = loader\(/.test(ta) && /out\("[^"]*"\)/.test(ta) && /expect\(stub_node_fs\.readFileSync\)\.toHaveBeenNthCalledWith\(1, /.test(ta) && a.check?.passed === a.cases
      && b.drives?.calls >= 1 && /vi\.setSystemTime\(17\d{11}\);/.test(tb) && /const out = since\(/.test(tb) && /expect\(out\(\)\)\.toEqual\("[^"]*@17\d{11}"\)/.test(tb) && b.check?.passed === b.cases;
    return { ok, detail: `loader: ${a ? `drives ${JSON.stringify(a.drives)}, world ${JSON.stringify(a.world)}, check ${JSON.stringify(a.check)}` : coverageTest(run('loader', joint, m))?.reason ?? 'no record'}; since: ${b ? (tb.split('\n').find((l) => /out\(\)/.test(l)) ?? 'no drive').trim() : coverageTest(run('since', joint, m))?.reason ?? 'no record'}` };
  }],
  ['new-test-callback-stubs', 'a callback called beside a request of the world is a spy, the request a stub', (m) => {
    const t = proposed(run('tagAll', joint, m)); const text = t?.text ?? '';
    const ok = !!t && t.callbacks?.calls >= 1 && t.world?.surfaces.includes('clock') && /const f = vi\.fn\(\)\.mockReturnValueOnce\(/.test(text) && /vi\.setSystemTime\(17\d{11}\);/.test(text) && /expect\(f\)\.toHaveBeenNthCalledWith\(1, /.test(text) && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `callbacks ${JSON.stringify(t.callbacks)}, world ${JSON.stringify(t.world)}, check ${JSON.stringify(t.check)}` : coverageTest(run('tagAll', joint, m))?.reason ?? 'no record' };
  }],
  [null, 'the node:test dialect spies on a callback beside a hand stub of the clock, restored in finally', () => {
    const t = proposed(run('tagAll', path.join(fixtures, 'node-runner', 'joint.ts'))); const text = t?.text ?? '';
    const ok = !!t && t.dialect === 'node:test' && /const fCalls: unknown\[\]\[\] = \[\];/.test(text) && /Date\.now = \(\.\.\.args\) =>/.test(text) && /\} finally \{ Date\.now = nowStub\.saved; \}/.test(text) && t.check?.passed === t.cases;
    return { ok, detail: t ? `${t.dialect}; ${(text.split('\n').find((l) => /finally/.test(l)) ?? 'no restore').trim()}` : coverageTest(run('tagAll', path.join(fixtures, 'node-runner', 'joint.ts')))?.reason ?? 'no record' };
  }],
  // (lane w9bg) a unit of a script: the script imported under the stubs of the body's runs, its requests asserted
  ['new-test-script', 'a unit of a script gets a test that imports the script under the stubs of lean\'s answers and asserts its requests', (m) => {
    const r = run('send', script, envDrawn(m)); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && !!t.script && /vi\.resetModules\(\);/.test(text) && /await expect\(import\('\.\/script'\)\)\.rejects\.toThrow\(new \w+\("STATUS_TOKEN is required"\)\);/.test(text) && /delete process\.env\.STATUS_TOKEN;/.test(text) && /expect\(fetchStub\)\.toHaveBeenNthCalledWith\(1, "https:\/\/status\.example\.test\/report", /.test(text) && !/import \{ send \}/.test(text) && t.check?.passed === t.cases && t.check.world === 0 && t.statements.missed.length === 0;
    return { ok, detail: t ? `cases ${t.cases}, reached ${t.statements.reached} of ${t.statements.listed}, world ${JSON.stringify(t.world)}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-script', 'a script that only defines functions and calls one: a unit its call chain reaches gets the test', (m) => {
    const r = run('headers', scriptMain, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && !!t.script && /await import\('\.\/script-main'\);/.test(text) && /expect\(fetchStub\)\.toHaveBeenNthCalledWith\(1, "https:\/\/files\.example\.test\/files\/notes\.txt", \{ body: "notes\.txt", headers: \{ accept: "text\/plain", "x-api-key": "[^"]*" \}, method: "POST" \}\);/.test(text) && t.check?.passed === t.cases && t.statements.missed.length === 0;
    return { ok, detail: t ? `cases ${t.cases}, ${(text.split('\n').find((l) => /NthCalledWith/.test(l)) ?? 'no request asserted').trim().slice(0, 120)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-script-reach', 'a statement of a script\'s unit no run completes under the stubs is reported beside the test (unreached), never held against it: the bar is what the runs reached (lane w9et)', (m) => {
    const r = run('main', scriptMain, m); const t = proposed(r); const st = t?.statements ?? {};
    const ok = !!t && Array.isArray(st.unreached) && st.unreached.length === 2 && Array.isArray(st.missed) && st.missed.length === 0 && st.reached === 3 && st.listed === 5;
    return { ok, detail: t ? `a test was proposed (${t.cases} cases, statements ${JSON.stringify({ listed: st.listed, reached: st.reached, missed: st.missed, unreached: st.unreached })})` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-env', 'an environment variable the unit reads is set as lean\'s process answered, then put back', (m) => {
    const r = run('greeting', envFile, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && t.world?.surfaces.includes('env') && /process\.env\.GREETING_NAME = "[^"]*";/.test(text) && /delete process\.env\.GREETING_NAME;/.test(text) && /finally \{ for \(const \[k, v\] of envBefore\)/.test(text) && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `cases ${t.cases}, surfaces ${JSON.stringify(t.world.surfaces)}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-output', 'a console line the script prints is let through: the run that completes is a case', (m) => {
    const r = run('send', script, envDrawn(m)); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && /it\("the script completes", async \(\) => \{/.test(text) && t.check?.passed === t.cases;
    return { ok, detail: t ? `cases ${t.cases}: ${[...text.matchAll(/it\("([^"]*)"/g)].map((x) => x[1]).join('; ').slice(0, 140)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-source-name', 'a unit read from a temporary copy (pr.mjs .lean_head_<pid>_) gets a test named after the repository file, importing it', (m) => {
    const tmp = path.join(fixtures, `.lean_head_${process.pid}_env.ts`);
    fs.copyFileSync(envFile, tmp);
    let r; try { r = lean(['--candidate', tmp, '--unit', 'greeting', '--n', '24', '--source-name', 'env.ts'], m); } finally { fs.rmSync(tmp, { force: true }); }
    const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && t.file === 'env.greeting.lean.test.ts' && /^import \{ greeting \} from '\.\/env';$/m.test(text) && !/lean_head/.test(text) && t.check?.passed === t.cases;
    return { ok, detail: t ? `file ${t.file}; ${(text.split('\n').find((l) => /from '\./.test(l)) ?? 'no import').trim()}; check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  // (lane w9bh) a case through an exported caller carries drives, callbacks and the world's stubs as the unit's own would
  ['new-test-through-cases', 'a helper that hands out functions is tested through its caller: the test drives what the caller returned (counterFrom through makeCounter)', (m) => {
    const r = run('counterFrom', through, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && JSON.stringify(t.through?.callers) === '["makeCounter"]' && t.drives?.calls >= 4 && /const out = makeCounter\(/.test(text) && /expect\(out\.next\(\)\)\.toEqual\(\d+\)/.test(text) && !/counterFrom\(/.test(text) && t.statements.missed.length === 0 && t.check?.passed === t.cases;
    return { ok, detail: t ? `through ${JSON.stringify(t.through?.callers)}, drives ${JSON.stringify(t.drives)}, reached ${t.statements.reached} of ${t.statements.listed}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-through-cases', 'a helper whose handed-out function reads files is tested through its caller under node:fs stubs, the drives\' reads asserted (readerAt through openDir)', (m) => {
    const r = run('readerAt', through, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && JSON.stringify(t.through?.callers) === '["openDir"]' && t.drives?.calls >= 2 && /vi\.mock\("node:fs", /.test(text) && /const out = openDir\(/.test(text) && /expect\(stub_node_fs\.readFileSync\)\.toHaveBeenNthCalledWith\(1, /.test(text) && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `drives ${JSON.stringify(t.drives)}, world ${JSON.stringify(t.world)}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-through-cases', 'a helper that calls a callback beside the clock is tested through its caller: a spy and fake timers (stampEach through tagItems)', (m) => {
    const r = run('stampEach', through, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && JSON.stringify(t.through?.callers) === '["tagItems"]' && t.callbacks?.calls >= 1 && t.world?.surfaces.includes('clock') && /const f = vi\.fn\(\)\.mockReturnValueOnce\(/.test(text) && /vi\.setSystemTime\(17\d{11}\);/.test(text) && /expect\(tagItems\(/.test(text) && /expect\(f\)\.toHaveBeenNthCalledWith\(1, /.test(text) && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `callbacks ${JSON.stringify(t.callbacks)}, world ${JSON.stringify(t.world)}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-through-order', 'a unit of a script takes the script\'s runs, not the callers it cannot have (script.ts send: a script test, no `through`)', (m) => {
    const r = run('send', script, envDrawn(m)); const t = proposed(r);
    const ok = !!t && !!t.script && !t.through && /import\('\.\/script'\)/.test(t.text);
    return { ok, detail: t ? `script ${JSON.stringify(t.script)}, through ${JSON.stringify(t.through ?? null)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  // (lane w9bj, design/w9bj-methods.md) class members on receivers a test builds (fixtures/new-unit-test/members.ts)
  ['new-test-receiver', 'a method is called on a receiver its constructor builds from a drawn config object; the outcome and the receiver\'s fields are asserted (Meter.record)', (m) => {
    const r = run('Meter.record', members, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && t.receiver?.kind === 'constructed' && t.receiver.class === 'Meter' && /^import \{ Meter \} from '\.\/members';$/m.test(text) && /const self = new Meter\(\{ [^}]*limit: [^,]+, unit: "[^"]*" \}\);/.test(text) && /expect\(self\.record\([^)]*\)\)\.toEqual\(/.test(text) && /expect\(\(\) => self\.record\([^)]*\)\)\.toThrow\(new \w+\("a negative amount"\)\);/.test(text) && /expect\(self\["used"\]\)\.toEqual\(/.test(text) && t.statements.missed.length === 0 && t.statements.reached === t.statements.listed && t.mutants?.killed >= 5 && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `receiver ${JSON.stringify({ kind: t.receiver?.kind, kinds: t.receiver?.kinds, asserted: t.receiver?.asserted })}, reached ${t.statements.reached} of ${t.statements.listed}, mutants ${t.mutants?.killed}/${t.mutants?.planted}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-receiver-need', 'a constructed receiver that completes every statement: no plain object is drawn beside it (Meter.record: half the draws)', (m) => {
    const r = run('Meter.record', members, m); const t = proposed(r);
    const ok = !!t && /every probed statement completed on a constructed receiver/.test(t.receiver?.tried?.object?.skipped ?? '') && t.usable === t.receiver.tried.constructed.admitted && t.statements.missed.length === 0;
    return { ok, detail: t ? `tried ${JSON.stringify(t.receiver?.tried)}, usable ${t.usable}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-receiver', 'a constructor that reads a file: the read is stubbed with lean\'s answer before the receiver is built, and asserted (Template.fill)', (m) => {
    const r = run('Template.fill', members, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && /vi\.mock\("node:fs", /.test(text) && /vi\.mocked\(stub_node_fs\.readFileSync\)\.mockReturnValueOnce\(/.test(text) && /const self = new Template\("[^"]*"\);/.test(text) && /expect\(stub_node_fs\.readFileSync\)\.toHaveBeenNthCalledWith\(1, /.test(text) && t.receiver?.kinds?.constructed >= 1 && t.statements.missed.length === 0 && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `receiver ${JSON.stringify(t.receiver?.kinds)}, world ${JSON.stringify(t.world)}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-receiver', 'a constructor no draw reaches (its base\'s, in another module): the receiver is an object of the prototype holding the fields the method read (Shelf.count)', (m) => {
    const r = run('Shelf.count', members, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && t.receiver?.kind === 'object' && JSON.stringify(t.receiver.fields) === '["items","limit"]' && /inherited from Store, a class of another module/.test(t.receiver.tried?.constructed?.refused ?? '') && /const input_this = \{ items: new Map\(\[[^\]]*\]\), limit: -?\d+ \};/.test(text) && /const self = Object\.assign\(Object\.create\(Shelf\.prototype\), input_this\);/.test(text) && t.statements.missed.length === 0 && t.check?.passed === t.cases;
    return { ok, detail: t ? `receiver ${JSON.stringify({ kind: t.receiver?.kind, fields: t.receiver?.fields })}; ${(text.split('\n').find((l) => /input_this =/.test(l)) ?? '').trim()}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-receiver', 'no receiver a test builds: the reason names what stopped each kind (a constructor asking the world where no stub answers; a private name)', (m) => {
    const r = run('Timer.since', membersTimer, m); const c = coverageTest(r);
    const ok = !proposed(r) && !!c && /call performance\.now: a clock no runner fakes by itself|names performance \(members-timer\.ts:7\)/.test(c.reason) && /receivers: constructed: 24 of 24 draws admitted; plain object: Timer holds a private name \(#\)/.test(c.reason); // (lane w9cs) `performance.now()` is a trapped use of a host global the sandbox answers: no reach stop; the writer refuses the clock surface by name
    return { ok, detail: c?.reason ?? 'no coverage record' };
  }],
  ['new-test-receiver', 'a helper only a member of an unexported class calls: the reason names the class (the export proposal switched off, lane w9dq)', (m) => {
    const r = run('slugOf', members, m ? `w9dq-export-test,${m}` : 'w9dq-export-test'); const c = coverageTest(r);
    const ok = !proposed(r) && !!c && /called by Index\.add \(its class Index is not exported\)/.test(c.reason);
    return { ok, detail: c?.reason ?? 'no coverage record' };
  }],
  ['new-test-receiver-reach', 'a branch only another method opens (a private field): the test holds the rest, the branch reported with the field it reads (Session.describe)', (m) => {
    const r = run('Session.describe', members, m); const t = proposed(r);
    const u = t?.receiver?.unreached ?? [];
    const ok = !!t && u.length === 1 && JSON.stringify(u[0].reads) === '["this.#token"]' && t.statements.unreached.length === 1 && t.statements.missed.length === 0 && /const self = new Session\(\);/.test(t.text) && t.check?.passed === t.cases;
    return { ok, detail: t ? `unreached ${JSON.stringify(u)}, statements ${JSON.stringify(t.statements)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-static-and-getter', 'a static member is called on its class, no receiver built (Meter.parse)', (m) => {
    const r = run('Meter.parse', members, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && t.receiver?.kind === 'static' && /expect\(\(\) => Meter\.parse\("[^"]*"\)\)\.toThrow\(new \w+\("no unit in /.test(text) && /expect\(Meter\.parse\(/.test(text) && !/self/.test(text) && t.statements.missed.length === 0 && t.check?.passed === t.cases;
    return { ok, detail: t ? `${(text.split('\n').find((l) => /Meter\.parse\(/.test(l) && /expect/.test(l)) ?? '').trim().slice(0, 120)}; check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-static-and-getter', 'a getter is read as a property (Meter.remaining)', (m) => {
    const r = run('Meter.get_remaining', members, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && /expect\(self\.remaining\)\.toEqual\(-?\d+\);/.test(text) && !/self\.remaining\(/.test(text) && t.statements.missed.length === 0 && t.check?.passed === t.cases;
    return { ok, detail: t ? `${(text.split('\n').find((l) => /self\.remaining/.test(l)) ?? '').trim()}; check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-static-and-getter', 'a setter is assigned; what it leaves on the receiver is asserted (Meter.allowance)', (m) => {
    const r = run('Meter.set_allowance', members, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && /^    self\.allowance = [^;]+;$/m.test(text) && /expect\(\(\) => \{ self\.allowance = [^;]+; \}\)\.toThrow\(new \w+\("a negative allowance"\)\);/.test(text) && /expect\(self\["used"\]\)\.toEqual\(/.test(text) && t.statements.missed.length === 0 && t.check?.passed === t.cases;
    return { ok, detail: t ? `${(text.split('\n').find((l) => /self\.allowance =/.test(l)) ?? '').trim()}; asserted ${t.receiver?.asserted}; check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  [null, 'two runs of the writer on a member are byte-equal (Meter.record; Template.fill; Shelf.count; Meter.parse; Meter.get_remaining; Session.describe)', () => {
    const units = [['Meter.record', members], ['Template.fill', members], ['Shelf.count', members], ['Meter.parse', members], ['Meter.get_remaining', members], ['Session.describe', members]];
    const pairs = units.map(([u, f]) => [u, proposed(lean(['--candidate', f, '--unit', u, '--n', '24'], null)), proposed(run(u, f))]);
    const ok = pairs.every(([, a, b]) => !!a && !!b && a.text === b.text && JSON.stringify(a) === JSON.stringify(b));
    return { ok, detail: pairs.map(([u, a, b]) => `${u}: ${a && b ? `${a.text.length} bytes ${a.text === b.text && JSON.stringify(a) === JSON.stringify(b) ? 'equal' : 'differ'}` : 'no record'}`).join('; ') };
  }],
  [null, 'two runs of the writer through a caller are byte-equal (normalise through key; readerAt through openDir)', () => {
    const pairs = [['normalise', helpers], ['readerAt', through]].map(([u, f]) => [proposed(lean(['--candidate', f, '--unit', u, '--n', '24'], null)), proposed(run(u, f))]);
    const ok = pairs.every(([a, b]) => !!a && !!b && a.text === b.text && JSON.stringify(a) === JSON.stringify(b));
    return { ok, detail: pairs.map(([a, b], k) => `${k ? 'readerAt' : 'normalise'}: ${a && b ? `text ${a.text.length} bytes, ${a.text === b.text ? 'equal' : 'differs'}; record ${JSON.stringify(a) === JSON.stringify(b) ? 'equal' : 'differs'}` : 'no record'}`).join('; ') };
  }],
  ['w9cq-load-stubs', 'a schema a module builds at load from a package: the package is stubbed at load, the test passes (userForm)', (m) => {
    const r = onLoad('userForm', m); const t = proposed(r);
    return { ok: loadOk(t, 'schema-kit'), detail: t ? `loads ${JSON.stringify(t.world.loads)}; check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['w9cq-load-stubs', 'a package class read as a value (instanceof): the package is stubbed at load (isMissing)', (m) => {
    const r = onLoad('isMissing', m); const t = proposed(r);
    return { ok: loadOk(t, '@acme/errors'), detail: t ? `loads ${JSON.stringify(t.world.loads)}; check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['w9cq-load-stubs', 'a class a DI package decorates at load: the decorator stub keeps the class (Labels.label)', (m) => {
    const r = onLoad('Labels.label', m); const t = proposed(r);
    return { ok: loadOk(t, '@acme/di') && /const self = new Labels\(\);/.test(t.text), detail: t ? `loads ${JSON.stringify(t.world.loads)}; cases ${t.cases}; check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['w9cq-held-bindings', 'a handle the outcome holds is the module binding that holds it (userForm: schema: userSchema)', (m) => {
    const r = onLoad('userForm', m); const t = proposed(r); const text = t?.text ?? '';
    const ok = loadOk(t, 'schema-kit') && /^import \{ userSchema \} from '\.\/schema';$/m.test(text) && /schema: userSchema \}\);/.test(text) && t.world.bound.includes('userSchema');
    return { ok, detail: t ? `bound ${JSON.stringify(t.world.bound)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['w9cq-held-bindings', 'a handed-out function whose outcome holds the module\'s package value (formFor)', (m) => {
    const r = onLoad('formFor', m); const t = proposed(r); const text = t?.text ?? '';
    const ok = loadOk(t, 'schema-kit') && /expect\(out\(\)\)\.toEqual\(\{ kind: "[^"]*", schema: userSchema \}\);/.test(text) && t.drives.calls >= 1;
    return { ok, detail: t ? `drives ${JSON.stringify(t.drives)}; bound ${JSON.stringify(t.world.bound)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['w9cq-held-bindings', 'a package enum member held as a value is the stub\'s member (targetOf)', (m) => {
    const r = onLoad('targetOf', m); const t = proposed(r); const text = t?.text ?? '';
    const ok = loadOk(t, 'enum-kit') && /^import \* as stub_enum_kit from "enum-kit";$/m.test(text) && /target: stub_enum_kit\.Target\.(?:Latest|Legacy) \}/.test(text);
    return { ok, detail: t ? `bound ${JSON.stringify(t.world.bound)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  // (lane w3e, design/w3e-class-members.md) a receiver built as the repository builds it where a declared type is one the
  // program cannot resolve (pair new_unit_test_receiver), and a constructor unit, whose call is the construction
  ['new-test-receiver-stand-in', 'a handler taking framework types no declaration resolves: its controller built on the injected service, called with the stand-ins\' input stubs (QuotaController.update)', (m) => {
    const r = run('QuotaController.update', receiverFile, m, 30); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && t.receiver?.kind === 'constructed' && t.receiver.tried?.constructed?.standIn >= 1 && /const self = new QuotaController\(input_ctor0\);/.test(text) && /const input_arg0 = \{\};/.test(text) && /\)\)\.toThrow\(new \w+\("the limit is pinned"\)\);/.test(text) && t.statements.missed.length === 0 && t.mutants?.killed >= 1 && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `tried ${JSON.stringify(t.receiver?.tried)}, mutants ${t.mutants?.killed}/${t.mutants?.planted}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-receiver-stand-in', 'a constructor taking an init of a type the program cannot resolve: the method\'s receiver is built on its input stub, not an object of the prototype (Notice.describe)', (m) => {
    const r = run('Notice.describe', receiverFile, m, 30); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && t.receiver?.kind === 'constructed' && /const input_ctor1 = \{\};/.test(text) && /const self = new Notice\("[^"]*", input_ctor1, -?\d+\);/.test(text) && !/Object\.create/.test(text) && t.statements.missed.length === 0 && t.check?.passed === t.cases;
    return { ok, detail: t ? `receiver ${JSON.stringify(t.receiver?.kinds)}, tried ${JSON.stringify(t.receiver?.tried)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-constructor-unit', 'a constructor unit is constructed: the instance\'s own keys and fields are asserted, and its throw (Notice.constructor)', (m) => {
    const r = run('Notice.constructor', receiverFile, m, 30); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && /expect\(\(\) => \{ new Notice\("", input_arg1, -?\d+\); \}\)\.toThrow\(new \w+\("a notice needs a kind"\)\);/.test(text) && /const self = new Notice\("[^"]+", input_arg1, -?\d+\);/.test(text) && /expect\(Object\.keys\(self\)\.filter\(\(k\) => \["kind", "size", "handled"\]\.includes\(k\)\)\)\.toEqual\(\["kind", "size", "handled"\]\);/.test(text) && /expect\(self\["size"\]\)\.toEqual\(/.test(text) && !/self\.constructor/.test(text) && t.statements.missed.length === 0 && t.mutants?.killed >= 1 && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `mutants ${t.mutants?.killed}/${t.mutants?.planted}, check ${JSON.stringify(t.check)}; ${text.split('\n').filter((l) => /self|toThrow/.test(l)).slice(0, 2).join(' / ').trim().slice(0, 100)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-constructor-unit', 'a constructor with a parameter property is constructed, never called on an instance (Meter.constructor: no `self.constructor(...)`)', (m) => {
    const r = run('Meter.constructor', members, m); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && /const self = new Meter\(\{ [^}]*\}\);/.test(text) && /expect\(Object\.keys\(self\)\.filter\(\(k\) => \[[^\]]*\]\.includes\(k\)\)\)\.toEqual\(\[/.test(text) && /expect\(self\["config"\]\)\.toEqual\(\{/.test(text) && !/self\.constructor/.test(text) && t.check?.passed === t.cases;
    return { ok, detail: t ? text.split('\n').filter((l) => /self/.test(l)).slice(0, 2).join(' / ').trim().slice(0, 140) : coverageTest(r)?.reason ?? 'no record' };
  }],
  [null, 'a binding a behavioural fake set at load (a file read) keeps its refusal, naming the read (fs-load.ts capped)', () => {
    const v = refusedOrObserved(onLoad('capped', null, path.join(loadPair, 'fs-load.ts')), /set at load, and loading asked the world \(settings\.ts:12; loading: call module:node:fs\.existsSync(?:; the load stubs are closed by: [^)]*call module:node:fs\.existsSync[^)]*)?\)/, /set at load, and loading asked the world \(settings\.ts:12; loading: call module:node:fs\.existsSync/); // (lane w9do) rule 1 appends what closed the load stubs; the observed form's text is cut before the closing parenthesis
    const ok = v.ok, c = { reason: v.text };
    return { ok, detail: c?.reason?.slice(0, 160) ?? 'a test was proposed' };
  }],
  [null, 'two runs of the writer on a load-stubbed unit are byte-equal (userForm; targetOf)', () => {
    const pairs = ['userForm', 'targetOf'].map((u) => [proposed(lean(['--candidate', loadFile, '--unit', u, '--n', '24'], null, path.join(loadPair, 'tsconfig.json'))), proposed(onLoad(u))]);
    const ok = pairs.every(([a, b]) => !!a && !!b && a.text === b.text && JSON.stringify(a) === JSON.stringify(b));
    return { ok, detail: pairs.map(([a, b]) => (a && b ? `${a.text.length} bytes ${JSON.stringify(a) === JSON.stringify(b) ? 'equal' : 'differ'}` : 'no record')).join('; ') };
  }],
  // (lane w9cs3, design/w9cs3-writer-world.md) the writer under the repository's runner and the world model's answers
  ['w9dj-environment-trace', 'a script under a vitest setup that registers a hook: the setup\'s requests are the environment\'s (cut at the sandbox\'s mark, lane w9dj) and the runner\'s modules the runner\'s, the test is proposed (report.ts post)', (m) => {
    const r = onSurface('post', 'report.ts', m); const t = proposed(r);
    const ok = !!t && t.check?.passed === t.cases && t.check.world === 0 && t.statements.missed.length === 0 && t.mutants?.killed >= 1 && !/vitest\.beforeEach|vi\.mock\("vitest"/.test(t.text);
    return { ok, detail: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}, killed ${t.mutants?.killed}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-runner-surface', 'a unit that registers a hook with the runner: the hook is the runner\'s to run, the test is proposed, dropping the registration is no kill (hooks.ts resetAfter)', (m) => {
    const r = onSurface('resetAfter', 'hooks.ts', m); const t = proposed(r);
    const dropped = (t?.mutants?.sites ?? []).filter((s) => s.kind === 'dropped-effect' && /afterEach/.test(s.was));
    const ok = !!t && t.check?.passed === t.cases && t.check.world === 0 && !/vi\.mock\("vitest"/.test(t.text) && dropped.length >= 1 && dropped.every((s) => !s.how);
    return { ok, detail: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}, dropped registration ${JSON.stringify(dropped.map((s) => s.how ?? 'survived'))}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['new-test-world-stubs', 'a lacking package\'s factory answers a client the unit calls, beside an environment value: the client is a stub of lean\'s answers, the cases pass, a mutant is killed (metrics.ts track)', (m) => {
    const r = run('track', path.join(stubsPair, 'metrics.ts'), m, 24, path.join(stubsPair, 'tsconfig.json')); const t = proposed(r); const text = t?.text ?? '';
    const ok = !!t && t.check?.passed === t.cases && t.check.world === 0 && t.statements.missed.length === 0 && t.mutants?.killed >= 1 && /\.mockReturnValueOnce\(input_module_metrics_sdk_createClient_1\)/.test(text) && /process\.env\.METRICS_PREFIX = /.test(text) && t.world.surfaces.includes('answered-handle');
    return { ok, detail: t ? `cases ${t.cases}, statements ${t.statements.reached}/${t.statements.listed}, killed ${t.mutants?.killed}/${t.mutants?.planted}, surfaces ${JSON.stringify(t.world.surfaces)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  // (lane w9dj, design/w9dj-link-reads.md) the linker's reads and the environment's requests are no request of the program
  ['w9dj-link-reads,m-world-load-closed', 'two files import the same builtin binding: the second link read is the linker\'s, the unit reading a let set at load gets a test with no load stub (labels.ts labelFor; two mechanisms give it: the linker\'s reads told apart, and a module constant made from the program\'s own values holding no world value; the break form turns off both)', (m) => {
    const r = run('labelFor', path.join(linkPair, 'labels.ts'), m, 24, path.join(linkPair, 'tsconfig.json')); const t = proposed(r);
    const ok = !!t && t.check?.passed === t.cases && t.check.world === 0 && t.statements.missed.length === 0 && !/vi\.mock\(/.test(t.text) && !(t.world?.loads?.length);
    return { ok, detail: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}, loads ${JSON.stringify(t.world?.loads ?? [])}, mock ${/vi\.mock\(/.test(t.text)}` : coverageTest(r)?.reason ?? reachReason(r) ?? 'no record' };
  }],
  [null, 'w9dj-link-reads: either mechanism alone keeps labelFor\'s test with no load stub (w9dj-link-reads off, then m-world-load-closed off)', () => {
    const one = (m) => { const r = run('labelFor', path.join(linkPair, 'labels.ts'), m, 24, path.join(linkPair, 'tsconfig.json')); const t = proposed(r); return { m, ok: !!t && t.check?.passed === t.cases && t.check.world === 0 && t.statements.missed.length === 0 && !/vi\.mock\(/.test(t.text) && !(t.world?.loads?.length), why: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? reachReason(r) ?? 'no record' }; };
    const rs = ['w9dj-link-reads', 'm-world-load-closed'].map(one);
    return { ok: rs.every((x) => x.ok), detail: rs.map((x) => `${x.m} off: ${x.ok ? 'green' : 'RED ' + x.why}`).join('; ') };
  }],
  ['w9dj-environment-trace,m-world-load-closed', 'a vitest setup that calls a package and registers a hook: its requests are the runner\'s, the unit reading a let set at load gets a test (format.ts pad; two mechanisms give it: the setup\'s requests cut from the module\'s trace, and a module constant made from the program\'s own values holding no world value; the break form turns off both)', (m) => {
    const r = run('pad', path.join(setupPair, 'format.ts'), m, 24, path.join(setupPair, 'tsconfig.json')); const t = proposed(r);
    const ok = !!t && t.check?.passed === t.cases && t.check.world === 0 && t.statements.missed.length === 0 && !/vitest\.beforeEach|vi\.mock\("vitest"|vi\.mock\("store-kit"/.test(t.text);
    return { ok, detail: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}, loads ${JSON.stringify(t.world?.loads ?? [])}` : coverageTest(r)?.reason ?? reachReason(r) ?? 'no record' };
  }],
  [null, 'w9dj-environment-trace: either mechanism alone keeps pad\'s test (w9dj-environment-trace off, then m-world-load-closed off)', () => {
    const one = (m) => { const r = run('pad', path.join(setupPair, 'format.ts'), m, 24, path.join(setupPair, 'tsconfig.json')); const t = proposed(r); return { m, ok: !!t && t.check?.passed === t.cases && t.check.world === 0 && t.statements.missed.length === 0 && !/vitest\.beforeEach|vi\.mock\("vitest"|vi\.mock\("store-kit"/.test(t.text), why: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? reachReason(r) ?? 'no record' }; };
    const rs = ['w9dj-environment-trace', 'm-world-load-closed'].map(one);
    return { ok: rs.every((x) => x.ok), detail: rs.map((x) => `${x.m} off: ${x.ok ? 'green' : 'RED ' + x.why}`).join('; ') };
  }],
  // (lane w9do, design/w9do-load-answers.md) a behavioural model's answer at load, restated; the requests that closed the load stubs, named
  ['w9do-load-answers', 'module constants process.env set at load, beside a package enum member read at load: each variable is set as lean answered it before a dynamic import in the first hook, the test passes (endpoint.ts endpoint)', (m) => {
    const r = onAnswers('endpoint', 'endpoint.ts', envDrawn(m)); const t = proposed(r); const text = t?.text ?? '';
    const ok = loadOk(t, '@acme/flags') && /^  beforeAll\(async \(\) => \{$/m.test(text) && /\(\{ endpoint \} = await import\('\.\/endpoint'\)\);/.test(text) && !/^import \{ endpoint \}/m.test(text) && /process\.env\.ACME_PORT/.test(text) && t.world.surfaces.includes('load:env:ACME_PORT') && t.world.surfaces.includes('load:env:ACME_HOST');
    return { ok, detail: t ? `cases ${t.cases}, check ${JSON.stringify(t.check)}, surfaces ${JSON.stringify(t.world.surfaces)}` : coverageTest(r)?.reason ?? reachReason(r) ?? 'no record' };
  }],
  ['w9do-load-reasons', 'a constant os.cpus() set at load, read behind another reach entry: the refusal names the call that closed the load stubs (cores.ts workerCount)', (m) => {
    const r = onAnswers('workerCount', 'cores.ts', m); const c = coverageTest(r), v = refusedOrObserved(r, /the load stubs are closed by: call module:node:os\.cpus/);
    const ok = v.ok && (proposed(r) || (c?.surfaces ?? []).some((x) => x.includes('the load stubs are closed by: call module:node:os.cpus'))); // the refusal form also names the surface in its surfaces list
    return { ok, detail: v.text };
  }],
  // (lane w9dn) a JavaScript unit is imported with its extension
  ['w9dn-js-import', 'a function unit in a .mjs file: the proposed test imports it as ./plain.mjs and passes the self-check (plain.mjs clamp)', (m) => {
    const r = run('clamp', plainMjs, m, 24, null); const t = proposed(r);
    const ok = !!t && /from '\.\/plain\.mjs'/.test(t.text) && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `import ${(t.text.match(/from '[^']+'/) ?? ['none'])[0]}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  // (m-reach, node-import-form) a TypeScript unit run by node's own runner: node's loader resolves a relative specifier
  // only by the file's whole name (with type stripping, its `.ts`), so the written test names it so, and lean's self-check
  // loads the test as node does (an extensionless specifier of a source does not load); where the package's own tests
  // import their sources by the bare name (a loader of the package resolves it), the test follows them
  ['node-import-form', 'a TS unit of an ES module package run by node --test: the test imports ./scale.ts and passes the self-check (node-esm/scale.ts)', (m) => {
    const r = run('scale', nodeEsm, m); const t = proposed(r);
    const ok = !!t && t.dialect === 'node:test' && /from '\.\/scale\.ts'/.test(t.text) && !/from '\.\/scale'/.test(t.text) && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `import ${(t.text.match(/from '\.[^']+'/) ?? ['none'])[0]}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  ['node-import-load', 'the self-check loads the test as node does: written by the bare name (LEAN_BREAK=node-import-form), it does not load and no test is proposed (node-esm/scale.ts)', (m) => {
    const r = run('scale', nodeEsm, ['node-import-form', m].filter(Boolean).join(',')); const t = proposed(r), c = coverageTest(r);
    const why = JSON.stringify(records(r).filter((x) => x.kind === 'new:coverage'));
    const ok = !t && /Cannot find module '[^']*\/node-esm\/scale'/.test(why) && /ERR_MODULE_NOT_FOUND/.test(why);
    return { ok, detail: t ? `a test was proposed: import ${(t.text.match(/from '\.[^']+'/) ?? ['none'])[0]}, check ${JSON.stringify(t.check)}` : (c?.reason ?? why).slice(0, 300) };
  }],
  ['node-import-form', 'the test moved to the folder the package\'s node --test run selects imports ../src/scale.ts (node-esm-moved/src/scale.ts)', (m) => {
    const r = run('scale', nodeEsmMoved, m); const t = proposed(r);
    const ok = !!t && t.file === path.join('test', 'scale.scale.lean.test.ts') && !!t.placement?.moved && /from '\.\.\/src\/scale\.ts'/.test(t.text) && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `file ${t.file}, import ${(t.text.match(/from '\.[^']+'/) ?? ['none'])[0]}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  [null, 'a package whose own tests import their sources by the bare name: the test follows them, ./scale, and passes the self-check (node-bare/scale.ts)', () => {
    const r = run('scale', nodeBare); const t = proposed(r);
    const ok = !!t && t.dialect === 'node:test' && /from '\.\/scale'/.test(t.text) && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `import ${(t.text.match(/from '\.[^']+'/) ?? ['none'])[0]}, check ${JSON.stringify(t.check)}` : coverageTest(r)?.reason ?? 'no record' };
  }],
  // (lane w3d) the reach search: the draws complete 4 of 6 statements of route; the searched input completes lines 8 and 9
  ['new-test-search', 'a statement only a changed input completes is reached by the searched input: the test reaches all (route)', (m) => {
    const r = run('route', searchFile, m, 30); const t = proposed(r); const s = t?.statements ?? coverageTest(r)?.statements ?? {};
    const ok = !!t && s.listed === 6 && s.reached === 6 && s.missed.length === 0 && t.search?.kept >= 1 && /toEqual\("escalate:/.test(t.text) && t.check?.passed === t.cases && t.check.world === 0;
    return { ok, detail: t ? `reached ${s.reached} of ${s.listed}; search ${JSON.stringify(t.search?.recipes)}` : `${coverageTest(r)?.reason ?? 'no record'}` };
  }],
  ['new-test-search', 'the searched case is replayed against the mutants with its changes: it kills one (route)', (m) => {
    const t = proposed(run('route', searchFile, m, 30)); const sites = t?.mutants?.sites ?? [];
    const ok = sites.some((x) => x.killer >= 900000 && x.how === 'a different outcome') && !sites.some((x) => x.load);
    return { ok, detail: t ? `killers ${JSON.stringify([...new Set(sites.map((x) => x.killer))])}` : 'no record' };
  }],
  [null, 'two runs of the writer with the reach search are byte-equal (route)', () => {
    const a = proposed(lean(['--candidate', searchFile, '--unit', 'route', '--n', '30'], null)), b = proposed(run('route', searchFile, null, 30));
    const ok = !!a && !!b && JSON.stringify(a) === JSON.stringify(b);
    return { ok, detail: a && b ? `record ${JSON.stringify(a) === JSON.stringify(b) ? 'equal' : 'differs'}` : 'no record' };
  }],
  [null, 'two runs of the writer on a script are byte-equal', () => {
    const a = proposed(lean(['--candidate', script, '--unit', 'send', '--n', '24'], envDrawn(null))), b = proposed(run('send', script, envDrawn(null)));
    const ok = !!a && !!b && a.text === b.text && JSON.stringify(a) === JSON.stringify(b);
    return { ok, detail: a && b ? `text ${a.text.length} bytes, ${a.text === b.text ? 'equal' : 'differs'}; record ${JSON.stringify(a) === JSON.stringify(b) ? 'equal' : 'differs'}` : 'no record' };
  }],
  // (lane w9dx, design/w9dx-runner-root.md) a workspace package that declares no runner of its own is tested by the
  // runner declared above it (fixtures/new-unit-test/workspace-root: the root declares jest, packages/lib names none)
  ['w9dx-runner-root', 'a package with no runner of its own takes the runner declared above it, up to the repository root; the record and the text follow', (m) => {
    const file = path.join(fixtures, 'workspace-root', 'packages', 'lib', 'src', 'clamp.ts');
    const r = run('clamp', file, m); const t = proposed(r);
    const ok = !!t && t.runner === 'jest' && t.dialect === 'jest' && /from '@jest\/globals'/.test(t.text) && !/vitest/.test(t.text) && t.check?.passed === t.cases;
    return { ok, detail: t ? `runner ${t.runner}, dialect ${t.dialect}, file ${t.file}, head ${t.text.split('\n')[0]}, check ${JSON.stringify(t.check)}` : `no record: ${coverageTest(r)?.reason ?? ''}` };
  }],
  ['w9dx-runner-root', 'the test still lives in the unit\'s own package: its path is relative to that package, beside the unit', (m) => {
    const file = path.join(fixtures, 'workspace-root', 'packages', 'lib', 'src', 'clamp.ts');
    const t = proposed(run('clamp', file, m));
    const ok = !!t && t.runner === 'jest' && t.file === path.join('src', 'clamp.clamp.lean.test.ts');
    return { ok, detail: t ? `runner ${t.runner}, file ${t.file}` : 'no record' };
  }],
];

let red = 0;
const only = process.argv.includes('--only') ? new RegExp(process.argv[process.argv.indexOf('--only') + 1]) : null; // `--only <regex>`: the checks whose mechanism or text matches
for (const [mechanism, what, check] of checks) {
  if (brk && !mechanism) continue;
  if (only && !only.test(`${mechanism ?? 'plain'} ${what}`)) continue;
  const r = check(brk ? mechanism : null);
  const pass = brk ? !r.ok : r.ok;
  if (!pass) red++;
  console.log(`| ${mechanism ?? 'plain'} | ${what} | ${brk ? (r.ok ? 'GREEN (not caught)' : 'RED (caught)') : r.ok ? 'PASS' : 'FAIL'} | ${String(r.detail).slice(0, 160)} |`);
}
console.log(`new-unit-test${brk ? ' --break' : ''}: ${checks.filter(([m, w]) => (!brk || m) && (!only || only.test(`${m ?? 'plain'} ${w}`))).length} checks, ${red} failed`);
process.exit(red ? 1 : 0);
