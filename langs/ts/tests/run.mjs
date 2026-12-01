#!/usr/bin/env node
// lean-ts test run: lints and translates every fixture under fixtures/shared and fixtures/escapes.
//  - shared fixtures: ts.ts must lint clean, translate with the gate-written theorem (theorems.json),
//    and the result must verify in Dafny; the hand-written core.dfy must verify with the same theorem
//    and carry the same signature as the translation.
//  - escapes: lint must exit 1 and name the expected rule (first line `// expect: <rule>`);
//    translate must refuse too when the file has a function.
// Prints a table; exit 0 only when every row passes.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ts, dn, artifactName, loadProgram, topLevelFunctions, formatUnitList } from '../common.mjs';
import { restsOf, restsClosure, provedLemma, commentAdapters, agreeCore, canonPartsOf, dafnyName } from '../check.mjs';
import { restsOnFunctionText } from '../exec/fake.mjs';
import { cachedRun, cachedRunAsync, stepCacheStats, CACHE_DIR, sweepStepCache, sweepLine } from './stepcache.mjs'; // the step cache: a command keyed by what it reads (design: the owner's rule, the tests run fast on merges)
import { createPool, spawnCollect } from './pool.mjs';
import { faithfulPlacement, checkWallCapMs } from '../check.mjs';
import { solveUnit } from '../solve/fp.mjs';
import { dafnyVerifyArgs } from '../exec/dafny-args.mjs'; // the one bound and the one Z3 (solve/z3.mjs) of every `dafny verify`: the Z3 the certificate names is the one the suite's Dafny runs
import { topLevelFunctions as unitsOfFile, loadProgram as loadForUnits } from '../common.mjs';
import { breakRows } from './break.mjs';
import { JOINED, EXPECTED_RED } from './suite-files.mjs'; // (lane m-merge-lean, 22 Nov) every test file the rows below do not start, and the files expected red
const SUITE_TABLE = JSON.parse(fs.readFileSync(new URL('./suite-table.json', import.meta.url), 'utf8')); // their findings (tests/suite-whole.mjs keeps it whole)
import { pullRequestOnly } from './fixture-mode.mjs';
import { recordsMatch } from './records-match.mjs'; // (lane r3-observed-two-form) a new unit's records, either form
import { opaqueGrade } from '../lint/lint.mjs'; import { opaqueCallsForm } from '../lint/opaque-calls.mjs'; // the opaque column: a graded rule's escape is named with its grade // the one --break convention (amendment A6)
import { opaqueLines } from '../translate/opaque.mjs'; // the opaque steps a translation lists (design/w1a-opaque-mutation.md)

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const lint = path.join(here, '../lint/lint.mjs');
const translate = path.join(here, '../translate/translate.mjs');
const theorems = JSON.parse(fs.readFileSync(path.join(here, 'theorems.json'), 'utf8'));
// The run: every section at once on one pool of JOBS child processes (tests/pool.mjs; default: the CPU count minus one,
// the owner, 29 Oct: "We can have also more workers and parallelise section better"); each pair in a child of this
// script (`--pair <name>`) that writes its rows to `--result`; each section keeps its own rows and the table prints the
// sections in their order, each in its own order, so the table is the same as a sequential run.
// The pool admits a child while the weights of the children running stay at or under JOBS; a job's weight is the cores
// its children keep busy, measured by tests/measure-weights.mjs into suite-weights.json (read from LEAN_SUITE_WEIGHTS,
// else beside the durations file, else tests/suite-weights.json, committed). The environment: JOBS, LEAN_PAIRS,
// LEAN_CONFORMANCE, LEAN_STEP_CACHE_DIR, LEAN_STEP_CACHE=0, LEAN_SUITE_DURATIONS (default: suite-durations.json in the
// step cache folder), LEAN_SUITE_WEIGHTS, LEAN_SUITE_TRACE (a `<pid> <job key>` line per child, for measure-weights).
const argvAt = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const PAIR_ONLY = argvAt('--pair');
const RESULT_FILE = argvAt('--result');
// the pin (solve/pin.mjs): Z3 4.12.1 and LC_ALL en_US.UTF-8 or C.UTF-8, or the run is refused before anything starts
// (LEAN_PIN=warn runs anyway); a pair child of the suite (`--result`) inherits the environment its parent checked
if (!RESULT_FILE) { const { checkPin } = await import('../solve/pin.mjs'); checkPin('tests/run.mjs', { refuse: true }); }
const JOBS = Math.max(1, Number(process.env.JOBS ?? Math.max(1, os.cpus().length - 1)) || 1);
const tmp = argvAt('--tmp') ?? fs.mkdtempSync(path.join(os.tmpdir(), 'lean-ts-'));
// the idle-core CPU rate, measured once before any child runs and handed to every child: lane B stretches a unit's
// CPU bound by the unit's own measured slowdown against it (exec/run.mjs cpuContention), so a unit near its bound keeps
// its verdict when the pool shares the cores
if (!process.env.LEAN_CPU_BASELINE && !PAIR_ONLY) { const { cpuRateNsPerIter } = await import('../exec/run.mjs'); process.env.LEAN_CPU_BASELINE = String(cpuRateNsPerIter()); }
// every lane B worker's heap is its equal share of 60 percent of the machine (exec/run.mjs workerFlags): the heaps of JOBS workers must fit, or the operating system, not V8's limit, ends a spinning unit
if (!process.env.LEAN_WORKER_HEAP_MB && !PAIR_ONLY) process.env.LEAN_WORKER_HEAP_MB = String(Math.max(1024, Math.floor(os.totalmem() * 0.6 / JOBS / 1048576)));
// the branch-guided input search (exec/search.mjs, design/w3c-search-inputs.md) is on in the suite: lane B searches the
// typed input space after its draws agree; LEAN_SEARCH=0 runs the suite without it
process.env.LEAN_SEARCH ??= '1';
const t0 = Date.now();
// (lane m-merge-lean, the lead's word of 22 Nov) the tree's status at the start: after the suite it must hold nothing more
const treeStatus = () => { const g = spawnSync('git', ['-C', path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), 'status', '--porcelain', '--untracked-files=all', '--', '.'], { encoding: 'utf8' }); return g.status === 0 ? g.stdout.split('\n').filter(Boolean) : null; };
const treeAtStart = treeStatus();

// (m-hard-ask, design/host-closed.md) the suite starts lean's entries as a real run does: with the option, so it pays no second
// start; not under LEAN_BREAK=host-code-open (the process's or the row's own), which keeps the host realm open on purpose.
// tests/host-closed.mjs starts its entries itself, without the option, to test the second start.
const ENTRY = /(?:^|[\\/])(?:check|pr|run|replay-witness)\.mjs$/;
const closedArgs = (cmd, args, env) => (cmd === 'node' && args.length && ENTRY.test(String(args[0])) && ![process.env.LEAN_BREAK, env?.LEAN_BREAK].some((b) => String(b ?? '').split(/[,+]/).includes('host-code-open')) ? ['--disallow-code-generation-from-strings', ...args] : args);
const run = (cmd, args, env) => spawnSync(cmd, closedArgs(cmd, args, env), { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26, env: env ? { ...process.env, ...env } : process.env });
const NORMALISE = [[tmp, '<tmp>'], [path.join(here, 'pairs'), '<pairs>'], [root, '<root>']];
// the same, through the step cache: `files` what the command reads, `outs` what it writes (restored on a hit)
const crun = (cmd, args, { files = [], outs = [], env = null } = {}) => cachedRun(run, cmd, args, { root, files, outs, env, normalise: NORMALISE });
// a `node check.mjs` child under its wall cap: three times the bounds its arguments state plus 60 s (check.mjs
// checkWallCapMs); on the cap it is killed with every process under it (exec/capped.mjs) and the run log names it
const checkMjs = path.join(here, '../check.mjs');
const capRun = (args) => async (cmd, a, env) => { const r = await spawnCollect(cmd, closedArgs(cmd, a, env), { cwd: root, maxBuffer: 1 << 26, env: env ? { ...process.env, ...env } : process.env, dir: tmp, wallCapMs: checkWallCapMs(args) }); if (r.error?.code === 'ETIMEDOUT') console.error(`check.mjs ${args.join(' ')}: ${r.stderr.trim().split('\n').pop()}`); return r; };
const runCheck = (args, env) => capRun(args)('node', [checkMjs, ...args], env);
const crunCheck = (args, { files = [], outs = [], env = null } = {}) => cachedRunAsync(capRun(args), 'node', [checkMjs, ...args], { root, files, outs, env, normalise: NORMALISE });
// a Dafny run past its wall cap (pool.mjs spawnCollect) is not proved, its summary the cap's own line
const dafnyCapped = (r) => r.error?.code === 'ETIMEDOUT';
const dafnyResult = (r) => {
  const text = (r.stdout ?? '') + (r.stderr ?? '');
  const m = text.match(/finished with (\d+) verified, (\d+) errors?/);
  if (dafnyCapped(r)) return { ok: false, text, summary: (r.stderr ?? '').trim().split('\n').pop() };
  return { ok: r.status === 0 && !!m && m[2] === '0', text, summary: m ? `${m[1]} verified, ${m[2]} errors` : (text.trim().split('\n').pop() || 'no output') };
};
const signature = (dfy) => {
  const m = dfy.match(/^(?:function|method)\s+(\w+)\s*\(([^)]*)\)\s*(?::|returns)\s*\(result:\s*([^)]+)\)/m);
  return m ? `${m[1]}(${m[2].replace(/\s+/g, ' ').trim()}) -> ${m[3].trim()}` : null;
};

const LSC = process.env.LSC_BIN || '/Users/assem/nexus/nexus-organisation/work/lean-tools/node_modules/.bin/lsc';
const row = (kind, name, check, ok, detail, lsc = '') => ({ kind, name, check, ok, detail, lsc });
const rows = []; // the rows of a `--pair` child (its result file)
const addChildRow = (...a) => rows.push(row(...a));

const sharedDir = path.join(root, 'fixtures/shared');
const pairFile = (d, side) => [side + '.tsx', side + '.ts', side + '.js'].map((f) => path.join(d, f)).find((f) => fs.existsSync(f)) ?? path.join(d, side + '.ts'); // a JavaScript pair (lane w9bs) is read as the checker reads a .js file
// every file of a pair's folder: what a lane B run of the pair may read (a module the two sides import, a package.json, a
// tsconfig), so its step-cache key changes when any of them does, not only when a side's own file does
const pairFolderFiles = (d) => { const out = []; const walk = (x) => { for (const e of fs.readdirSync(x, { withFileTypes: true })) { const p = path.join(x, e.name); if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else out.push(p); } }; walk(d); return out.sort(); };
const casesDir = path.join(here, 'cases');
const cases = JSON.parse(fs.readFileSync(path.join(here, 'cases.json'), 'utf8'));
const tflags = (c, withInv) => {
  const a = [...(c.flags ?? [])];
  for (const e of c.ensures ?? []) a.push('--ensures', e);
  for (const r of c.requires ?? []) a.push('--requires', r);
  if (withInv) for (const i of c.invariants ?? []) a.push('--invariant', i);
  return a;
};
const snake = (n) => n.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1_$2').toLowerCase();
const dfyLit = (v) => (Array.isArray(v) ? `[${v.map(dfyLit).join(', ')}]` : typeof v === 'string' ? JSON.stringify(v) : String(v));
const show = (v) => (Array.isArray(v) ? `[${v.map(show).join(', ')}]` : String(v));

// ----- pairs: parent against candidate through the theorem and Dafny (one pair: runPairStep) -----
const pairsDir = path.join(here, 'pairs');
// LEAN_PAIRS=a,b runs these pairs only (a merge smoke); the full suite is the gate, this is never it
const huntA = new Map(); // pair name -> lane A's reading of each lemma, for the proof-hunt step
const onlyPairs = process.env.LEAN_PAIRS ? new Set(process.env.LEAN_PAIRS.split(',').map((x) => x.trim()).filter(Boolean)) : null;
const pairNames = fs.existsSync(pairsDir) ? fs.readdirSync(pairsDir).sort().filter((n) => !onlyPairs || onlyPairs.has(n)) : [];
// (lane m-hard-ask-component-setting) the variables a pair's pull-request read links (expect.json pr.link, e.g.
// LEAN_COMPONENT_MODULES) that are unset or name no folder: the whole suite names each once in a red `setup` row, and
// those pairs skip their `pr link` row (LEAN_UNLINKED_NAMED, set by the suite for its pair children); a `--pair` run of
// one such pair keeps its own red `pr link` row
const unsetLinks = (exp) => Object.values(exp?.pr?.link ?? {}).filter((v) => !process.env[v] || !fs.existsSync(process.env[v]));
let unlinkedNamed = process.env.LEAN_UNLINKED_NAMED === '1';
// the setup rows: one red row per unset link variable, naming the pairs whose pull-request rows it keeps from running
function setupRowsOf(names) {
  const by = new Map();
  for (const name of names) { let exp = null; try { exp = JSON.parse(fs.readFileSync(path.join(pairsDir, name, 'expect.json'), 'utf8')); } catch { continue; } for (const v of unsetLinks(exp)) by.set(v, [...(by.get(v) ?? []), name]); }
  return [...by].map(([v, ns]) => row('setup', v, `the ${ns.length} pair(s) that link it are read as pull requests`, false, `${v} is unset or names no folder: their pr rows are not run: ${ns.join(', ')}`));
}
// --list: the setup rows, printed as the table prints a row, without running any pair or section; exit 0
if (process.argv.includes('--list')) {
  const rs = setupRowsOf(pairNames);
  for (const r of rs) console.log(`| ${r.kind} | ${r.name} | ${r.check} | ${r.ok ? 'PASS' : 'FAIL'} | | ${r.detail}`);
  console.log(`| LIST | ${pairNames.length} pair(s), ${rs.length} setup row(s), nothing run |`);
  process.exit(0);
}
async function runPairStep(name, add = addChildRow) { // add: where its rows go (a `--pair` child's rows, or the pairs section when the pairs run in this process)
  const d = path.join(pairsDir, name);
  const exp = JSON.parse(fs.readFileSync(path.join(d, 'expect.json'), 'utf8'));
  const tmpd = path.join(tmp, `pair_${name}`); fs.mkdirSync(tmpd, { recursive: true });
  // the pair read as a pull request (tests/pr-pair.mjs): the rows and directive records pr.mjs gives between its two commits
  if (exp.pr && unlinkedNamed && unsetLinks(exp).length) { if (pullRequestOnly(exp)) return; } // named once by the suite's `setup` row
  else if (exp.pr) {
    const { prPair } = await import('./pr-pair.mjs');
    for (const r of await prPair(d, { tmp: tmpd })) add('pair', name, r.check, r.ok, r.detail);
    if (pullRequestOnly(exp)) return;
  }
  if (exp.candidateOnly) {
    for (const [i, want] of exp.candidateOnly.entries()) {
      const out = path.join(tmpd, `new_${i}.json`);
      const testFiles = (want.tests ?? []).map((t) => path.join(d, t)); // the PR's tests of a unit no parent holds (check.mjs --tests)
      await crunCheck([...(want.parent ? ['--parent', path.join(d, want.parent)] : []), '--candidate', path.join(d, want.file), '--unit', want.unit, '--n', '30', ...(want.project ? [] : ['--no-project']), ...(testFiles.length ? ['--tests', testFiles.join(',')] : []), '--out', out], { files: [...new Set([...(want.parent ? [path.join(d, want.parent)] : []), path.join(d, want.file), ...testFiles, ...pairFolderFiles(d)])], outs: [out], ...(process.env.LEAN_BREAK || want.breaks ? { env: { LEAN_BREAK: [process.env.LEAN_BREAK, ...(want.breaks ?? [])].filter(Boolean).join(',') } } : {}) }); // (m-hard-ask) `breaks`: an entry whose expectation rests on a rule being off runs with it off, its expectation unchanged
      let got = {}; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* missing output fails */ }
      const ok = got.verdict === want.verdict && (!want.kind || got.kind === want.kind) && (!want.environmentClass || got.environmentClass === want.environmentClass) && (!want.phase || got.phase === want.phase) && (!want.linkKind || got.link?.kind === want.linkKind) && (!want.reason || got.reason?.includes(want.reason)) && (!want.laneA || JSON.stringify(got.certificate?.lanes?.A ?? null).includes(want.laneA)) && (want.inputs === undefined || got.inputs === want.inputs) && (want.faults === undefined || got.faults === want.faults) && (got.verdict !== 'NEW' || (got.loaded === true && got.seed === 1 && Array.isArray(got.fakes) && got.traceShape?.reduce((n, s) => n + s.inputs, 0) === got.inputs && !got.certificate?.lanes?.A));
      add('pair', name, `${want.file} ${want.unit} ${want.verdict}${want.laneA ? ' (lane A ' + want.laneA + ')' : ''}${want.breaks ? ` (run with LEAN_BREAK=${want.breaks.join(',')} on purpose)` : ''}`, ok, JSON.stringify({ verdict: got.verdict, inputs: got.inputs, faults: got.faults, reason: got.reason, ...(want.laneA ? { laneA: String(got.certificate?.lanes?.A?.detail ?? got.certificate?.lanes?.A?.verdict ?? '').slice(-160) } : {}) }));
      // the records of a unit checked against its declaration (design/w1h-new-units.md): `records` each match one record
      // of the certificate's newUnit (every key listed, by value), `absent` names kinds no record may have
      if (want.records || want.absent) {
        const recs = got.certificate?.newUnit?.records ?? [];
        // (lane r3-observed-two-form) tests/records-match.mjs: the same matching; an entry marked `orObserved` also takes the
        // observed-in-runner form, which names the same surface (strict under LEAN_BREAK=observed-in-runner)
        const { ok: matched, missing, present, form } = recordsMatch(want, recs, { strict: (process.env.LEAN_BREAK ?? '').split(',').includes('observed-in-runner') });
        add('pair', name, `${want.file} ${want.unit} records${(want.records ?? []).map((w) => ' ' + w.kind).join('')}${(want.absent ?? []).map((k) => ' no ' + k).join('')}`, !!got.certificate?.newUnit && matched, JSON.stringify({ missing, present, ...(form === 'observed' ? { form } : {}), records: recs.map((r) => ({ kind: r.kind, input: r.input, edge: r.edge, test: r.test, reason: r.reason })) }).slice(0, 600));
      }
    }
    return;
  }
  // `project` in expect.json: the pair is read with the tsconfig it names (beside the pair's files), in both lanes, so a
  // pair can state a project's options (the class-field emit mode, common.mjs classFieldsDefine); else each file alone
  const projectArgs = exp.project ? ['--project', path.join(d, exp.project)] : ['--no-project'];
  const projectFiles = exp.project ? [path.join(d, exp.project)] : [];
  if (!exp.laneBOnly) { // a pair whose units lane A refuses by design (closures over mutable cells) checks lane B alone
  const tr = (which, extra) => crun('node', [translate, pairFile(d, which), '--core', '--suffix', which, '--out', path.join(tmpd, `${which}.dfy`), '--prelude', path.join(tmpd, `${which}.pre.dfy`), ...projectArgs, ...(exp.heap !== false ? ['--heap'] : []), ...extra], { files: [pairFile(d, which), ...projectFiles], outs: [path.join(tmpd, `${which}.dfy`), path.join(tmpd, `${which}.pre.dfy`)] });
  // the heap core agreed on the units both sides hold (check.mjs agreeCore): a unit in the core on one side only would change its signature; a unit one side holds alone (a callee inlined away) takes its own side's core
  agreeCore({ files: { parent: pairFile(d, 'parent'), candidate: pairFile(d, 'candidate') }, dfyOf: (which) => path.join(tmpd, `${which}.dfy`), heap: exp.heap !== false, tr: (which, eff, units) => tr(which, [...(eff ? ['--effectful', eff] : []), ...(units !== undefined ? ['--heap-units', units || '-'] : [])]) });
  const adapters = typeof exp.adapters === 'string' ? JSON.parse(fs.readFileSync(path.join(d, exp.adapters), 'utf8')).adapters : exp.adapters; // a changed signature proves through the adapter the pair's scope file declares, the comment door included (check.mjs reads it from the candidate)
  const commentDoor = commentAdapters(pairFile(d, 'candidate'));
  const allAdapters = { ...commentDoor, ...(adapters ?? {}) };
  fs.writeFileSync(path.join(tmpd, 'scope.json'), JSON.stringify({ functions: Object.fromEntries(exp.scope.map((f) => [f, { in_scope: 'false' }])), summaries: true, ...(Object.keys(allAdapters).length ? { adapters: allAdapters } : {}) }));
  fs.writeFileSync(path.join(tmpd, 'edit.json'), '{}');
  const th = crun('python3', ['-I', path.join(root, 'spec/theorem.py'), '--parent', path.join(tmpd, 'parent.dfy'), '--candidate', path.join(tmpd, 'candidate.dfy'), '--scope', path.join(tmpd, 'scope.json'), '--edit', path.join(tmpd, 'edit.json'), '--out', path.join(tmpd, 'theorem.dfy')], { files: ['parent.dfy', 'candidate.dfy', 'parent.pre.dfy', 'candidate.pre.dfy', 'scope.json', 'edit.json'].map((f) => path.join(tmpd, f)), outs: [path.join(tmpd, 'theorem.dfy')] }); // the preludes too: theorem.py reads each side's include, and a prelude can change while the main text does not
  // `theoremRefusal` in expect.json: the theorem must refuse the pair with that text (an opaque step whose callee differs,
  // design/w1a-opaque-mutation.md A3); lane A then proves nothing, the break rows and lane B still run
  const thText = (th.stderr || th.stdout || '').trim();
  const refusedAsExpected = !!exp.theoremRefusal && th.status !== 0 && thText.includes(exp.theoremRefusal);
  if (exp.theoremRefusal) add('pair', name, `theorem refused: ${exp.theoremRefusal}`, refusedAsExpected, th.status === 0 ? 'generated' : thText.slice(-160));
  else add('pair', name, 'theorem generated', th.status === 0, th.status === 0 ? 'ok' : thText.slice(-160));
  // `planted` in expect.json: the candidate's unit is exec/mutate.mjs's planted change of the parent's at that index
  for (const [unit, index] of Object.entries(exp.planted ?? {})) {
    const out = path.join(tmpd, `planted_${artifactName(unit)}.ts`);
    const r = run('node', [path.join(here, '../exec/mutate.mjs'), pairFile(d, 'parent'), '--unit', unit, '--index', String(index), '--out', out]);
    const unitText = (f) => { try { const L = loadForUnits(f, { project: false }); const u = unitsOfFile(L.sf).get(unit); return u ? u.node.getText(L.sf) : null; } catch { return null; } };
    const a = r.status === 0 ? unitText(out) : null, b = unitText(pairFile(d, 'candidate'));
    add('pair', name, `planted ${unit} is mutate.mjs index ${index}`, !!a && a === b, r.status !== 0 ? (r.stderr || r.stdout).trim().slice(-160) : a === b ? 'same text' : 'differs');
  }
  if (th.status !== 0 && !refusedAsExpected) return;
  let doublesFor = null; // the doubles reading of a lemma's unit (below), which the break rows read too
  if (!refusedAsExpected) {
  // lane A is bounded by the solver's resource count (exec/dafny-args.mjs), the same whatever the load; the cores
  // split across the pairs running at once only changes how long it takes
  // the one Dafny of the pair runs through the async runner: its wall cap kills Dafny and its solvers (pool.mjs spawnCollect)
  const v = await cachedRunAsync((cmd, args, env) => spawnCollect(cmd, args, { cwd: root, env: env ? { ...process.env, ...env } : process.env, maxBuffer: 1 << 26, dir: tmp }), 'dafny', ['verify', ...dafnyVerifyArgs(), '--cores', String(Math.max(1, Math.floor(os.cpus().length / JOBS))), path.join(tmpd, 'theorem.dfy')], { root, files: [path.join(tmpd, 'theorem.dfy')], normalise: NORMALISE }); // the cores split across the pairs running at once
  const text = v.stdout + v.stderr;
  const lines = fs.readFileSync(path.join(tmpd, 'theorem.dfy'), 'utf8').split('\n');
  const spans = {}; let cur = null;
  lines.forEach((ln, i) => { const m = ln.match(/^lemma (?:\{[^}]*\}\s+)*(Equal(?:Canon|Direct)?_\w+)(?:<[^>]*>)?\(/); if (m) { cur = m[1]; spans[cur] = [i + 1, null]; } if (/^\} \/\/ END Equal(Canon|Direct)?_/.test(ln) && cur) spans[cur][1] = i + 1; });
  const errs = [...text.matchAll(/theorem\.dfy\((\d+),\d+\): Error/g)].map((m) => Number(m[1]));
  const finished = /finished with \d+ verified/.test(text); // no verdict line: a resolution error, nothing is proved
  const rests = restsOf(lines); // a caller's lemma rests on its callees' summaries: proved only when every lemma it rests on is proved
  const spanClean = (k) => finished && !!spans[k] && !errs.some((L) => spans[k][0] <= L && L <= spans[k][1]);
  // the doubles reading (check.mjs, design/doubles.md): a number-bearing unit's lemma is decided over IEEE-754 binary64,
  // the real lemma alone proves it no longer; `witness` in expect.json: the solver's counterexample, replayed in Node
  const unitByLemma = (() => { try { return new Map([...unitsOfFile(loadForUnits(pairFile(d, 'candidate'), { project: false }).sf).keys()].map((u) => [dafnyName(u), u])); } catch { return new Map(); } })();
  const doublesOf = new Map();
  const doubles = doublesFor = async (f) => { if (!doublesOf.has(f)) { const u = unitByLemma.get(f); doublesOf.set(f, u ? await solveUnit({ parent: pairFile(d, 'parent'), candidate: pairFile(d, 'candidate'), unit: u, project: exp.project ? path.join(d, exp.project) : false, keep: tmpd }) : { bearing: null }); } return doublesOf.get(f); };
  for (const [f, want] of Object.entries(exp.equal)) {
    const sp = spans[`Equal_${f}`];
    const viaRests = provedLemma(`Equal_${f}`, spanClean, rests);
    const through = viaRests || !spanClean(`Equal_${f}`) ? [] : restsClosure(rests, `Equal_${f}`).filter((k) => !provedLemma(k, spanClean, rests));
    const whole = finished && !!sp && viaRests;
    const parts = canonPartsOf(Object.keys(spans), f); // the canonical-heap certificate: every part must hold (check.mjs canonPartsOf: this unit's parts only)
    const canon = finished && parts.length > 0 && parts.every((k) => !errs.some((L) => spans[k][0] <= L && L <= spans[k][1]));
    const real = whole || canon;
    const withheld = lines.find((ln) => ln.startsWith(`// UNGUARDED Equal_${f}: `));
    const fp = await doubles(f);
    const faithful = faithfulPlacement(tmpd, f); // rule C: the real lemma was read faithfully; placed on both sides, it decides a unit the doubles reading leaves unknown
    const proved = fp.bearing ? finished && !!sp && (fp.verdict === 'proved' || (fp.verdict === 'unknown' && faithful.placed && real)) : real;
    const realText = real ? (whole ? 'proved' : 'proved (canonical heap)') : through.length ? `not proved through ${through.map((k) => k.slice(6)).join(', ')}` : dafnyCapped(v) ? `not proved: ${dafnyResult(v).summary}` : 'not proved';
    const got = sp ? (fp.bearing ? `${fp.verdict === 'unknown' && faithful.placed && real ? `faithful ${faithful.congruence ? 'congruence' : 'exact'} proved; ` : fp.verdict === 'unknown' && !faithful.placed ? `unplaced (${(faithful.reasons ?? [])[0] ?? ''}); ` : ''}doubles ${fp.verdict}${fp.verdict === 'witness' ? ' at ' + JSON.stringify(fp.input).slice(0, 60) : fp.reason ? ': ' + fp.reason.slice(0, 80) : ''} (${fp.seconds ?? 0} s); real lemma ${realText}` : realText) : withheld ? `withheld: ${withheld.slice(withheld.indexOf(': ') + 2, withheld.indexOf(': ') + 120)}` : 'lemma missing';
    // "withheld": the identity guard must have withheld the lemma; "witness": the doubles reading's replayed counterexample;
    // "real-only": the real lemma proves, the doubles reading does not read the unit whole (unknown) and the faithful
    // reading does not place it, so lane A does not prove it (design/doubles.md): the row keeps the proof under test
    const ok = want === 'withheld' ? !!withheld : want === 'witness' ? !!sp && fp.verdict === 'witness' : want === 'real-only' ? real && fp.bearing && fp.verdict === 'unknown' && !faithful.placed && !withheld : proved === want && !(want && withheld);
    add('pair', name, `Equal_${f} ${want === 'withheld' ? 'withheld' : want === 'witness' ? 'witness (doubles)' : want === 'real-only' ? 'real only (doubles unknown)' : want ? 'proved' : 'not proved'}`, ok, got);
    if (exp.canon && f in exp.canon) add('pair', name, `EqualCanon_${f} ${exp.canon[f] ? 'proved' : 'not proved'}`, canon === exp.canon[f] && (!exp.canon[f] || !whole), `${parts.length} parts: ${parts.filter((k) => errs.some((L) => spans[k][0] <= L && L <= spans[k][1])).map((k) => k.slice(k.lastIndexOf('_') + 1)).join(', ') || 'all hold'}${whole ? '; whole heap also proved' : ''}`); // "canon": the canonical reading alone proves it (the whole-heap lemma fails)
  }
  // the proof-hunt step reads lane A's result on every lemma of the pair, listed in expect.json or not (below)
  for (const unit of Object.keys(exp.b ?? {})) if (finished && spans[`Equal_${dafnyName(unit)}`]) await doubles(dafnyName(unit)); // the proof-hunt step reads the doubles reading of every unit lane B ran
  huntA.set(name, { adapters: Object.keys(allAdapters), bearing: (f) => !!doublesOf.get(f)?.bearing, proved: (f) => { if (!finished || !spans[`Equal_${f}`]) return null; const fp = doublesOf.get(f); if (fp?.bearing && fp.verdict !== 'unknown') return fp.verdict === 'proved'; if (fp?.bearing && !faithfulPlacement(tmpd, f).placed) return false; const parts = canonPartsOf(Object.keys(spans), f); return provedLemma(`Equal_${f}`, spanClean, rests) || (parts.length > 0 && parts.every((k) => !errs.some((L) => spans[k][0] <= L && L <= spans[k][1]))); } });
  } // lane A on the generated theorem
  // `opaque` in expect.json: the opaque steps the candidate's translation lists for a unit (its `// OPAQUE` line, the
  // certificate's lanes.A.opaque), each listed rule among them (design/w1a-opaque-mutation.md)
  if (exp.opaque) { const listed = opaqueLines(fs.readFileSync(path.join(tmpd, 'candidate.dfy'), 'utf8')); for (const [f, want] of Object.entries(exp.opaque)) { const steps = listed.get(`${f}_candidate`)?.steps ?? []; const rules = new Set(steps.flatMap((x) => String(x.rule).split(','))); add('pair', name, `opaque ${f}: ${want.join(', ')}`, (want.length ? want.every((r) => rules.has(r)) && steps.length > 0 : steps.length === 0), steps.length ? `${steps.length} step(s): ${steps.map((x) => `${x.rule} at line ${x.line}, reads ${x.reads.join(' ')}, writes ${x.writes.join(' ')}`).join('; ')}` : 'no opaque step listed'); } }
  // `break` in expect.json (tests/break.mjs, the one convention): both sides translated again with LEAN_BREAK=<mechanism>;
  // each listed lemma, expected not proved above, must prove now: without the mechanism the reading proves a false
  // equality, so the mechanism is what keeps the pair honest (the row passes when the broken run is wrong)
  for (const { mechanism, unit, proves } of breakRows(exp).filter((r) => r.lane === 'A')) { // lane B's rows are tests/lib-break.mjs's
    const bd = path.join(tmpd, `break_${mechanism}`); fs.mkdirSync(bd, { recursive: true });
    const env = { LEAN_BREAK: mechanism };
    for (const which of ['parent', 'candidate']) crun('node', [translate, pairFile(d, which), '--core', '--suffix', which, '--out', path.join(bd, `${which}.dfy`), '--prelude', path.join(bd, `${which}.pre.dfy`), ...projectArgs, ...(exp.heap !== false ? ['--heap'] : [])], { files: [pairFile(d, which), ...projectFiles], outs: [path.join(bd, `${which}.dfy`), path.join(bd, `${which}.pre.dfy`)], env });
    const bth = crun('python3', ['-I', path.join(root, 'spec/theorem.py'), '--parent', path.join(bd, 'parent.dfy'), '--candidate', path.join(bd, 'candidate.dfy'), '--scope', path.join(tmpd, 'scope.json'), '--edit', path.join(tmpd, 'edit.json'), '--out', path.join(bd, 'theorem.dfy')], { files: ['parent.dfy', 'candidate.dfy', 'parent.pre.dfy', 'candidate.pre.dfy'].map((f) => path.join(bd, f)).concat([path.join(tmpd, 'scope.json')]), outs: [path.join(bd, 'theorem.dfy')] });
    let ok = false, got = (bth.stderr || bth.stdout || '').trim().slice(-160), provedUnder = false;
    if (bth.status === 0) {
      const bv = await cachedRunAsync((cmd, args, e2) => spawnCollect(cmd, args, { cwd: root, env: e2 ? { ...process.env, ...e2 } : process.env, maxBuffer: 1 << 26, dir: tmp }), 'dafny', ['verify', ...dafnyVerifyArgs(), '--cores', String(Math.max(1, Math.floor(os.cpus().length / JOBS))), path.join(bd, 'theorem.dfy')], { root, files: [path.join(bd, 'theorem.dfy')], normalise: NORMALISE });
      const bt = bv.stdout + bv.stderr, bl = fs.readFileSync(path.join(bd, 'theorem.dfy'), 'utf8').split('\n');
      const bs = {}; let bc = null; bl.forEach((ln, i) => { const m = ln.match(/^lemma (?:\{[^}]*\}\s+)*(Equal(?:Canon|Direct)?_\w+)(?:<[^>]*>)?\(/); if (m) { bc = m[1]; bs[bc] = [i + 1, null]; } if (/^\} \/\/ END Equal(Canon|Direct)?_/.test(ln) && bc) bs[bc][1] = i + 1; });
      const be = [...bt.matchAll(/theorem\.dfy\((\d+),\d+\): Error/g)].map((m) => Number(m[1]));
      const bfin = /finished with \d+ verified/.test(bt);
      const realUnder = bfin && provedLemma(`Equal_${unit}`, (k) => bfin && !!bs[k] && !be.some((L) => bs[k][0] <= L && L <= bs[k][1]), restsOf(bl));
      // lane A's decision as above: a number-bearing unit proves by the doubles reading, or, where that is unknown, by the
      // real lemma read faithfully (its NUMBERS placement in the broken translation)
      const fp = doublesFor ? await doublesFor(unit) : { bearing: null };
      provedUnder = fp.bearing ? bfin && !!bs[`Equal_${unit}`] && (fp.verdict === 'proved' || (fp.verdict === 'unknown' && faithfulPlacement(bd, unit).placed && realUnder)) : realUnder;
      got = provedUnder ? `proved under LEAN_BREAK=${mechanism}${proves ? ': the mechanism is what refuses it' : ': the mechanism is not what proves it'}` : !bs[`Equal_${unit}`] ? 'lemma missing under the break' : !bfin ? `not proved under LEAN_BREAK=${mechanism}: ${(bt.match(/theorem\.dfy\(\d+,\d+\): Error: [^\n]*/) ?? ['the theorem does not resolve'])[0].replace(/^.*?Error: /, '').slice(0, 120)}` : `not proved under LEAN_BREAK=${mechanism}${proves ? ': the mechanism is not what refuses it' : ': the mechanism is what proves it'}`;
    }
    ok = proves ? provedUnder : !provedUnder && bth.status === 0; // a lost proof counts only where the broken reading still yields a theorem (a crash is not the mechanism's work)
    add('pair', name, proves ? `break ${mechanism}: Equal_${unit} flips to proved (a false PASS-proved without the mechanism)` : `break ${mechanism}: Equal_${unit} flips to not proved (the mechanism is what proves it)`, ok, got);
  }
  }
  // lane B on the same pair
  // (m-hard-ask, design/idle-moves.md) `bSeed` in expect.json: lane B's seed for every lane B run of the pair (default 1)
  const seedArgs = Number.isInteger(exp.bSeed) ? ['--seed', String(exp.bSeed)] : [];
  // (m-hard-ask, design/host-closed.md) `bBreaks` in expect.json: { unit: [rule] }, a lane B or netDeny row whose expectation rests
  // on those rules being off runs with them off, its expectation unchanged and its text naming them; `bClosed` and
  // `netDenyClosed`: the same units under the default (the suite's escape units: the reach refused), their own expectations
  const breaksOf = (unit) => (exp.bBreaks?.[unit] ?? []), envOf = (unit, extra = {}) => (breaksOf(unit).length || Object.keys(extra).length ? { ...extra, ...(breaksOf(unit).length ? { LEAN_BREAK: [process.env.LEAN_BREAK, ...breaksOf(unit)].filter(Boolean).join(',') } : {}) } : null);
  const said = (unit) => (breaksOf(unit).length ? ` (run with LEAN_BREAK=${breaksOf(unit).join(',')} on purpose)` : '');
  for (const [section, closed] of [[exp.b, false], [exp.bClosed, true]]) for (const [unit, want] of Object.entries(section ?? {})) {
    const tag = closed ? 'bc_' : 'b_';
    const r = crun('node', [path.join(here, '../exec/run.mjs'), '--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), ...(exp.parentAs ? ['--parent-as', path.join(d, exp.parentAs)] : []), '--unit', unit, '--n', '30', ...seedArgs, ...projectArgs, '--out', path.join(tmpd, `${tag}${artifactName(unit)}.json`)], { files: pairFolderFiles(d), outs: [path.join(tmpd, `${tag}${artifactName(unit)}.json`)], env: closed ? null : envOf(unit) });
    let got = 'no result', why = ''; // (the lead, 25 Nov) a row that fails says the run's own reason: it is gone with the suite's work folder otherwise
    try { const res = JSON.parse(fs.readFileSync(path.join(tmpd, `${tag}${artifactName(unit)}.json`), 'utf8')); got = res.verdict; why = String(res.reason ?? ''); } catch { /* keep */ }
    add('pair', name, `lane B ${unit} ${want}${closed ? ' (the host realm closed: the default)' : said(unit)}`, got === want, got === want || !why ? got : `${got}: ${why.replace(/[|\s]+/g, ' ').slice(0, 300)}`);
  }
  // lane B under a stated environment (`bUnder` in expect.json: `{ "K=V,K2=V2": { unit: verdict } }`): the same run with
  // those variables set, the `--break` of a mechanism a switch turns off (LEAN_FAKES=recording: the behavioural fakes
  // off, every outside value the recording proxy's, exec/fake.mjs BEHAVIOURAL), so a pair states the verdict the
  // mechanism gives and the verdict lean gave without it
  for (const [vars, units] of Object.entries(exp.bUnder ?? {})) {
    const env = Object.fromEntries(vars.split(',').map((kv) => [kv.slice(0, kv.indexOf('=')), kv.slice(kv.indexOf('=') + 1)]));
    for (const [unit, want] of Object.entries(units)) {
      const out = path.join(tmpd, `bunder_${artifactName(vars)}_${artifactName(unit)}.json`);
      crun('node', [path.join(here, '../exec/run.mjs'), '--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), ...(exp.parentAs ? ['--parent-as', path.join(d, exp.parentAs)] : []), '--unit', unit, '--n', '30', ...seedArgs, ...projectArgs, '--out', out], { files: pairFolderFiles(d), outs: [out], env });
      let got = 'no result'; try { got = JSON.parse(fs.readFileSync(out, 'utf8')).verdict; } catch { /* keep */ }
      add('pair', name, `lane B ${unit} under ${vars}: ${want}`, got === want, got);
    }
  }
  // (m-hard-ask, design/idle-moves.md) `bTries` in expect.json: `{ unit: { max, break } }`: the input search finds the
  // unit's witness within `max` tries (bound.search.tried, the search's own count: no machine's speed in it), and with the
  // mechanism `break` switched off it does not (more tries, or no witness by the search)
  for (const [unit, { max, break: mech }] of Object.entries(exp.bTries ?? {})) {
    for (const off of [false, ...(mech ? [true] : [])]) {
      const out = path.join(tmpd, `btries_${off ? 'off_' : ''}${artifactName(unit)}.json`);
      crun('node', [path.join(here, '../exec/run.mjs'), '--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), ...(exp.parentAs ? ['--parent-as', path.join(d, exp.parentAs)] : []), '--unit', unit, '--n', '30', ...seedArgs, ...projectArgs, '--out', out], { files: pairFolderFiles(d), outs: [out], env: off ? { LEAN_BREAK: [process.env.LEAN_BREAK, mech].filter(Boolean).join(',') } : null });
      let r = null; try { r = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* keep */ }
      const tried = r?.bound?.search?.tried ?? null, bySearch = r?.verdict === 'WITNESS' && (r.witnesses ?? []).some((w) => w?.input?.source === 'search'), within = bySearch && Number.isInteger(tried) && tried <= max;
      add('pair', name, off ? `lane B ${unit}: without ${mech} the search does not find the witness within ${max} tries` : `lane B ${unit}: the search finds the witness within ${max} tries`, off ? !within : within, `${r?.verdict ?? 'no result'}; search tried ${tried}${bySearch ? ', witness by the search' : ''}`);
    }
  }
  // lane B under the network-denied mode (LEAN_NET=deny, design/sandbox-boundary.md): the verdict, and the record's
  // sandbox entry naming the mode and every connection attempt it refused, each as `<api> <host>:<port>`
  for (const [section, closed] of [[exp.netDeny, false], [exp.netDenyClosed, true]]) for (const [unit, want] of Object.entries(section ?? {})) {
    const out = path.join(tmpd, `${closed ? 'bnetc_' : 'bnet_'}${artifactName(unit)}.json`);
    crun('node', [path.join(here, '../exec/run.mjs'), '--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), ...(exp.parentAs ? ['--parent-as', path.join(d, exp.parentAs)] : []), '--unit', unit, '--n', '30', '--no-project', '--out', out], { files: [pairFile(d, 'parent'), pairFile(d, 'candidate')], outs: [out], env: closed ? { LEAN_NET: 'deny' } : envOf(unit, { LEAN_NET: 'deny' }) });
    let got = null; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* keep */ }
    const sb = got?.record?.sandbox;
    const denied = [...new Set((sb?.denied ?? []).map((a) => `${a.api} ${a.target}`))].sort();
    const ok = got?.verdict === want.verdict && sb?.network === 'deny' && JSON.stringify(denied) === JSON.stringify([...want.denied].sort());
    add('pair', name, `lane B ${unit} under LEAN_NET=deny: ${want.verdict}, denied ${JSON.stringify(want.denied)}${closed ? ' (the host realm closed: the default)' : said(unit)}`, ok, `${got?.verdict ?? 'no result'}; sandbox ${sb ? `${sb.network}, denied ${JSON.stringify(denied)}` : 'not recorded'}`);
  }
  // the input search (exec/search.mjs): `search` in expect.json names a unit's verdict without the search (`off`, lane B
  // with --no-search) and with it (`on`, check.mjs, the certificate's witness naming `source: search`)
  for (const [unit, want] of Object.entries(exp.search ?? {})) {
    const outOff = path.join(tmpd, `search_off_${artifactName(unit)}.json`), outOn = path.join(tmpd, `search_on_${artifactName(unit)}.json`);
    crun('node', [path.join(here, '../exec/run.mjs'), '--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), ...(exp.parentAs ? ['--parent-as', path.join(d, exp.parentAs)] : []), '--unit', unit, '--n', '30', ...projectArgs, '--no-search', '--out', outOff], { files: [pairFile(d, 'parent'), pairFile(d, 'candidate'), ...projectFiles], outs: [outOff] });
    await crunCheck(['--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), ...(exp.parentAs ? ['--parent-as', path.join(d, exp.parentAs)] : []), '--unit', unit, '--n', '30', ...projectArgs, '--dafny-seconds', '30', '--out', outOn], { files: [pairFile(d, 'parent'), pairFile(d, 'candidate'), ...projectFiles], outs: [outOn], env: { LEAN_SEARCH: '1' } });
    let off = null, on = null; try { off = JSON.parse(fs.readFileSync(outOff, 'utf8')); } catch { /* keep */ } try { on = JSON.parse(fs.readFileSync(outOn, 'utf8')); } catch { /* keep */ }
    const w = on?.certificate?.lanes?.B?.witnesses?.[0];
    add('pair', name, `search ${unit}: ${want.off} without the search`, off?.verdict === want.off, off?.verdict ?? 'no result');
    add('pair', name, `search ${unit}: ${want.on} with it${want.on === 'WITNESS' ? ' (source: search)' : ''}`, on?.verdict === want.on && (want.on !== 'WITNESS' || w?.input?.source === 'search'), `${on?.verdict ?? 'no result'}${w ? `; ${JSON.stringify(w.input)}` : ''}`);
  }
  // the states lane B reached (bound.states, for the gate's rendering check): one per input that ran on both sides, each
  // with its index and its arguments as drawn; `states` in expect.json names the unit and the count of inputs it ran
  for (const [unit, want] of Object.entries(exp.states ?? {})) {
    let got = null; try { got = JSON.parse(fs.readFileSync(path.join(tmpd, `b_${artifactName(unit)}.json`), 'utf8')); } catch { /* keep */ }
    const st = got?.bound?.states;
    const ok = Array.isArray(st) && st.length === want && st.every((x, i) => x.input === i && Array.isArray(x.args));
    add('pair', name, `states ${unit} ${want}`, ok, Array.isArray(st) ? `${st.length} states, first ${JSON.stringify(st[0] ?? null).slice(0, 80)}` : `no states (${got?.verdict ?? 'no result'})`);
  }
  // the retained-state programs lane B ran for a class unit (programs.mjs): the verdict, the shrunk program's length, whether the divergence names this unit
  for (const [unit, want] of Object.entries(exp.programs ?? {})) {
    let got = null; try { got = JSON.parse(fs.readFileSync(path.join(tmpd, `b_${artifactName(unit)}.json`), 'utf8')); } catch { /* keep */ }
    const pr = got?.bound?.programs ?? null; const div = pr?.divergence ?? null;
    const ok = !!pr && (want.verdict !== 'WITNESS' ? got.verdict === want.verdict && !div : !!div) && (want.commands === undefined || div?.commands === want.commands) && (want.mine === undefined || div?.mine === want.mine);
    add('pair', name, `programs ${unit} ${want.verdict}${want.commands ? ' in ' + want.commands : ''}`, ok, pr ? `${pr.programs} programs, ${pr.commands} commands${div ? `; divergence at ${div.method} after ${div.commands} command(s)${div.mine ? '' : ' (another unit)'}` : ''}` : 'no programs summary');
  }
  // the environment programs lane B ran for a free function (program.mjs on fast-check): the verdict, the shrunk program's length, the replay
  for (const [unit, want] of Object.entries(exp.envPrograms ?? {})) {
    let got = null; try { got = JSON.parse(fs.readFileSync(path.join(tmpd, `b_${artifactName(unit)}.json`), 'utf8')); } catch { /* keep */ }
    const ep = got?.bound?.environmentPrograms ?? null; const w = got?.witnesses?.find((x) => x.input === 'environment program') ?? null;
    const ok = !!ep && got.verdict === want.verdict && (want.verdict !== 'WITNESS' || (!!w && w.replayed === true && (want.commands === undefined || w.program.length === want.commands)));
    add('pair', name, `environment programs ${unit} ${want.verdict}${want.commands ? ' in ' + want.commands : ''}`, ok, ep ? (w ? `${w.program.join(', ')}; seed ${w.seed}, path ${w.path}, replayed ${w.replayed}` : `${ep.runs} programs of up to ${ep.maxCommands} commands, no divergence`) : 'no environment-programs summary');
  }
  // deep render (moonshot 7): the unit run twice by lane B, with --deep (same-package children rendered one level down) and without (a tree of names)
  for (const [unit, want] of Object.entries(exp.deep ?? {})) {
    const got = {};
    for (const mode of ['deep', 'names']) { const out = path.join(tmpd, `deep_${mode}_${artifactName(unit)}.json`); run('node', [path.join(here, '../exec/run.mjs'), '--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), ...(exp.parentAs ? ['--parent-as', path.join(d, exp.parentAs)] : []), '--unit', unit, '--n', '20', '--no-project', ...(mode === 'deep' ? ['--deep'] : []), '--out', out]); try { got[mode] = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { got[mode] = null; } }
    const ok = !!got.deep && !!got.names && got.deep.verdict === want.deep && got.names.verdict === want.names && /one level down/.test(got.deep.bound?.frontEnd?.components ?? '');
    add('pair', name, `deep render ${unit} ${want.deep} / names ${want.names}`, ok, `deep ${got.deep?.verdict ?? 'no result'}, names ${got.names?.verdict ?? 'no result'}`);
  }
  // the schedule explorer (moonshot 9): the clock as a command, every order of the timers due at one instant; the verdict, the witness sequence, the timer bound
  for (const [unit, want] of Object.entries(exp.schedules ?? {})) {
    let got = null; try { got = JSON.parse(fs.readFileSync(path.join(tmpd, `b_${artifactName(unit)}.json`), 'utf8')); } catch { /* keep */ }
    const sc = got?.bound?.schedules ?? null; const w = got?.witnesses?.find((x) => x.schedule) ?? null;
    const ok = !!sc && got.verdict === want.verdict && (want.sequence === undefined || JSON.stringify(w?.sequence ?? null) === JSON.stringify(want.sequence)) && (want.timers === undefined || sc.timers === want.timers);
    add('pair', name, `schedules ${unit} ${want.verdict}${want.sequence ? ' by ' + want.sequence.join(', ') : ''}`, ok, sc ? `${sc.timers} timer(s), ${sc.paths ?? '?'} paths${w ? `; witness ${w.sequence.join(', ')} at step ${w.step}` : ''}` : 'no schedules summary');
  }
  // races (design/schedules.md): two callers on one receiver, every promise the world answers held by the scheduler, the
  // orders bounded by conflicts; a WITNESS carries both orders, the dependent pair and its replay; a clean run its order count
  for (const [unit, want] of Object.entries(exp.races ?? {})) {
    let got = null; try { got = JSON.parse(fs.readFileSync(path.join(tmpd, `b_${artifactName(unit)}.json`), 'utf8')); } catch { /* keep */ }
    const rc = got?.bound?.races ?? null; const w = got?.witnesses?.find((x) => x.race) ?? null; const runs = rc?.orders ? rc.orders.parent + rc.orders.candidate : null;
    const pairOk = (x) => !!x && (want.pair === undefined || (x.dependentPair?.moved === want.pair[0] && x.dependentPair?.before === want.pair[1])) && (want.cells === undefined || JSON.stringify(x.dependentPair?.cells) === JSON.stringify(want.cells));
    const ok = !!rc && got.verdict === want.verdict && rc.liveCalls === 2 && /complete only within the stated bound/.test(rc.bound ?? '') && (want.verdict === 'WITNESS' ? pairOk(w) && w.replayed === true && w.orders?.default?.order?.length > 0 && JSON.stringify(w.orders.default.order) !== JSON.stringify(w.orders.distinguishing?.order) && (want.side === undefined || w.side === want.side) && (want.lines === undefined || ['parent', 'candidate'].every((k) => w.where?.lines?.[k]?.file?.endsWith(`/${k}.ts`) && w.where.lines[k].start >= 1 && w.where.lines[k].text.includes(want.lines[k]))) : !w && rc.complete === true && (want.orders === undefined || runs === want.orders));
    add('pair', name, `races ${unit} ${want.verdict}${want.pair ? ' by ' + want.pair.join(' before ') : ''}${want.orders ? ' in ' + want.orders + ' orders' : ''}`, ok, rc ? (w ? `${w.side}: ${w.orders.distinguishing.order.join(', ')} against ${w.orders.default.order.join(', ')}; pair ${w.dependentPair.moved} before ${w.dependentPair.before} on ${w.dependentPair.cells.join(', ')}; replayed ${w.replayed}` : `${runs} orders over ${rc.programs} programs (b ${rc.preemptions}, ${rc.dependentPairs} dependent pairs, ${rc.drawn} drawn), complete ${rc.complete}${rc.ask ? '; ' + rc.ask : ''}`) : 'no races summary');
  }
  // the element-tree patch a front-end WITNESS carries (patch.mjs): the kinds of its ops, in order, and its summary line
  for (const [unit, want] of Object.entries(exp.patch ?? {})) {
    let got = null; try { got = JSON.parse(fs.readFileSync(path.join(tmpd, `b_${artifactName(unit)}.json`), 'utf8')); } catch { /* keep */ }
    const w = got?.witnesses?.[0] ?? null; const kinds = Array.isArray(w?.patch) ? w.patch.map((o) => o.kind) : null;
    const ok = got?.verdict === 'WITNESS' && !!kinds && JSON.stringify(kinds) === JSON.stringify(want.kinds) && (want.summary === undefined || w.patchSummary === want.summary);
    add('pair', name, `patch ${unit} ${want.kinds.join(', ') || 'empty'}`, ok, w ? `${w.patchSummary ?? 'no summary'}; ${kinds ? kinds.join(', ') || 'no ops' : 'no patch'}` : `no witness (${got?.verdict ?? 'no result'})`);
  }
  // the whole verdict of check.mjs for a unit (both lanes, the pair's scope file with its adapters): an adapted unit is
  // PASS-proved through its adapter, a changed signature without one is ASK:interface naming the door whatever lane B found
  for (const [unit, want] of Object.entries(exp.check ?? {})) {
    const out = path.join(tmpd, `check_${artifactName(unit)}.json`);
    await crunCheck(['--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), ...(exp.parentAs ? ['--parent-as', path.join(d, exp.parentAs)] : []), '--unit', unit, '--n', '30', '--no-project', '--dafny-seconds', '30', ...(typeof exp.adapters === 'string' ? ['--scope', path.join(d, exp.adapters)] : []), '--out', out], { files: [pairFile(d, 'parent'), pairFile(d, 'candidate'), ...(typeof exp.adapters === 'string' ? [path.join(d, exp.adapters)] : [])], outs: [out] });
    let got = {}; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* missing output fails */ }
    const A = got.certificate?.lanes?.A ?? {};
    const ok = got.verdict === want.verdict && (!want.laneA || A.verdict === want.laneA) && (!want.reason || (got.reason ?? '').includes(want.reason)) && (!want.door || A.adapter?.door === want.door);
    add('pair', name, `check ${unit} ${want.verdict}${want.laneA ? ' (' + want.laneA + ')' : ''}`, ok, `${got.verdict ?? 'no result'} | A: ${A.verdict ?? '-'} | B: ${got.certificate?.lanes?.B?.verdict ?? '-'} | ${(got.reason ?? '').slice(0, 140)}`);
  }
  // the solver's counterexample replayed as a witness (solve/counterexample.mjs, design/w3a-counterexample.md): check.mjs
  // on the unit; a WITNESS must come from the counterexample, carry the input value stated, and stand when this process
  // replays that value from the certificate alone (replayWitness: fresh sandboxes, both sides, the observations the
  // certificate records); any other verdict names its lane A verdict, the step's status and its reason. Each mechanism
  // under `breaks` is switched off (LEAN_BREAK) and the same acceptance must then refuse
  for (const [unit, want] of Object.entries(exp.counterexample ?? {})) {
    const { replayWitness } = await import('../solve/counterexample.mjs');
    // `search: false`: lane B's input search off for this acceptance (LEAN_SEARCH=0), so a WITNESS can come only from the
    // draws or the counterexample: a pair whose input the search also meets (w9bm) keeps checking the counterexample's
    // route; its `search` rows state what the search finds (lane w9dd)
    const accept = async (env0) => {
      const env = want.search === false ? { LEAN_SEARCH: '0', ...(env0 ?? {}) } : env0;
      const out = path.join(tmpd, `cex_${artifactName(unit)}${env0 ? '_' + env0.LEAN_BREAK : ''}${want.search === false ? '_nosearch' : ''}.json`);
      await crunCheck(['--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), ...(exp.parentAs ? ['--parent-as', path.join(d, exp.parentAs)] : []), '--unit', unit, '--n', '30', ...projectArgs, '--dafny-seconds', '30', '--out', out], { files: [pairFile(d, 'parent'), pairFile(d, 'candidate'), ...projectFiles], outs: [out], env });
      let got = {}; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* missing output fails */ }
      const A = got.certificate?.lanes?.A ?? {}, cx = A.counterexample ?? {}, w = got.witness ?? null;
      const head = `${got.verdict ?? 'no result'} | A: ${A.verdict ?? '-'} | B: ${got.certificate?.lanes?.B?.verdict ?? '-'} | step ${cx.status ?? '-'}`;
      if (got.verdict !== want.verdict) return { ok: false, detail: `${head} | ${(cx.reason ?? got.reason ?? '').slice(0, 120)}` };
      if (want.verdict === 'WITNESS') {
        if (w?.source !== 'counterexample' || JSON.stringify(w.value) !== JSON.stringify(want.value)) return { ok: false, detail: `${head} | source ${w?.source ?? '-'}, value ${JSON.stringify(w?.value ?? null)}` };
        const rp = await replayWitness({ parent: pairFile(d, 'parent'), candidate: pairFile(d, 'candidate'), unit, project: exp.project ? path.join(d, exp.project) : false, witness: w });
        return { ok: rp.ok, detail: `${head} | input ${JSON.stringify(w.args)} | replayed from the certificate: ${rp.ok ? `differs at ${rp.where?.field}` : 'refused: ' + rp.why}` };
      }
      const ok = (!want.laneA || A.verdict === want.laneA) && cx.status === want.status && (cx.reason ?? '').includes(want.reason) && (want.status !== 'unconfirmed' || (got.unconfirmed?.reason === cx.reason && JSON.stringify(got.unconfirmed?.input) === JSON.stringify(cx.input)));
      return { ok, detail: `${head} | ${(cx.reason ?? '').slice(0, 120)}${got.unconfirmed ? ` | unconfirmed ${JSON.stringify(got.unconfirmed.input).slice(0, 60)}` : ''}` };
    };
    const r = await accept(null);
    add('pair', name, `counterexample ${unit} ${want.verdict}${want.status ? ' (' + want.status + ')' : ''}`, r.ok, r.detail);
    for (const b of want.breaks ?? []) { const x = await accept({ LEAN_BREAK: b }); add('pair', name, `counterexample ${unit} LEAN_BREAK=${b} refused`, !x.ok, x.detail); }
  }
  // the layered UI certificate (design/ui-layers.md): check.mjs on the unit, at the stated depth; the tree layer (its verdict,
  // the depth, the children rendered and left as handles, each context read and where it came from) and the styles layer
  // (its verdict, the classes it could not read), each carrying its assumptions
  for (const [i, want] of (exp.layers ?? []).entries()) {
    const out = path.join(tmpd, `layers_${i}_${want.unit}.json`);
    await runCheck(['--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), '--unit', want.unit, '--n', '30', '--no-project', '--dafny-seconds', '30', ...(want.deep ? [`--deep=${want.deep}`] : []), '--out', out]);
    let got = {}; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* missing output fails */ }
    const L = got.certificate?.layers ?? null, T = L?.tree ?? {}, S = L?.styles ?? {};
    const names = (xs) => JSON.stringify((xs ?? []).map((x) => x.component).sort());
    const ok = !!L && (want.verdict === undefined || got.verdict === want.verdict) && (want.tree === undefined || T.verdict === want.tree) && T.depth === (want.deep ?? 0) && (want.rendered === undefined || names(T.rendered) === JSON.stringify([...want.rendered].sort())) && (want.handles === undefined || names(T.handles) === JSON.stringify([...want.handles].sort())) && (want.contexts ?? []).every((c) => (T.contexts ?? []).some((x) => x.frame === c.frame && x.from === c.from)) && (want.styles === undefined || S.verdict === want.styles) && (want.unsupported ?? []).every((c) => (S.unsupported ?? []).some((x) => x.class === c)) && (T.assumptions ?? []).length > 0 && (S.assumptions ?? []).length > 0 && /pixels/.test(L.notObserved ?? '');
    add('pair', name, `layers ${want.unit}${want.deep ? ' deep ' + want.deep : ''}: tree ${want.tree ?? '-'}, styles ${want.styles ?? '-'}`, ok, L ? `${got.verdict} | tree ${T.verdict} depth ${T.depth}, rendered ${names(T.rendered)}, handles ${names(T.handles)}, contexts ${(T.contexts ?? []).map((x) => `${x.frame}:${x.from}`).join(' ') || 'none'} | styles ${S.verdict}${(S.unsupported ?? []).length ? ', unsupported ' + S.unsupported.map((x) => x.class).join(' ') : ''}` : `no layers (${got.verdict ?? 'no result'})`);
  }
  // the render row of the certificate (lanes.B.bound.render, design/certificate-timing.md, 2026-10-31): the five fields the pixel-diff lane
  // reads beside the states, one row per field, each failing when the field is missing or wrong. The clock epoch and the
  // head are the witness record's own (exec/record.mjs witnessRecord, the unit record lane B writes)
  for (const [unit, want] of Object.entries(exp.render ?? {})) {
    const out = path.join(tmpd, `render_${artifactName(unit)}.json`);
    await runCheck(['--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), ...(exp.parentAs ? ['--parent-as', path.join(d, exp.parentAs)] : []), '--unit', unit, '--n', '30', '--no-project', '--dafny-seconds', '30', '--out', out]);
    let got = {}; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* missing output fails */ }
    const B = got.certificate?.lanes?.B ?? {}, R = B.bound?.render ?? null, J = (x) => JSON.stringify(x);
    const { witnessRecord } = await import('../exec/record.mjs'); const epoch = witnessRecord({ seed: 1, leanHead: 'h', input: 0, sides: {} }).clockEpoch;
    add('pair', name, `render ${unit} component ${want.component}`, typeof R?.component === 'boolean' && R.component === want.component, R ? `component ${J(R.component)}` : `no render row (${got.verdict ?? 'no result'})`);
    add('pair', name, `render ${unit} clock.epoch ${epoch}`, Number.isInteger(R?.clock?.epoch) && R.clock.epoch === epoch, R ? `clock ${J(R.clock ?? null)}` : 'no render row');
    add('pair', name, `render ${unit} leanHead`, typeof R?.leanHead === 'string' && /^[0-9a-f]{40}$/.test(R.leanHead) && R.leanHead === B.record?.leanHead, R ? `leanHead ${J(R.leanHead ?? null)}, record ${J(B.record?.leanHead ?? null)}` : 'no render row');
    // sequences: every one named walked, with an input of the states, and every walked one a list of labels; a WITNESS's own sequence rides in its witness
    const seqs = Array.isArray(R?.sequences) ? R.sequences : null, inputs = new Set((B.bound?.states ?? []).map((s) => s.input));
    const seqOk = !!seqs && seqs.every((s) => Number.isInteger(s.input) && inputs.has(s.input) && Array.isArray(s.labels) && s.labels.length > 0) && (want.sequences ?? []).every((w) => seqs.some((s) => J(s.labels) === J(w))) && (want.sequences?.length !== 0 || seqs.length === 0) && (want.witnessSequence === undefined || (got.verdict === 'WITNESS' && J(got.certificate?.lanes?.B?.witnesses?.[0]?.where?.command) === J(want.witnessSequence[want.witnessSequence.length - 1])));
    add('pair', name, `render ${unit} sequences${want.sequences ? ' ' + (want.sequences.map((s) => s.join(' > ')).join(', ') || 'none') : ''}${want.witnessSequence ? ' witness ' + want.witnessSequence.join(' > ') : ''}`, seqOk, seqs ? `${seqs.length} sequence(s): ${seqs.slice(0, 6).map((s) => `${s.input}:${s.labels.join('>')}`).join(', ')}; ${got.verdict ?? 'no result'}` : 'no sequences');
    const tg = Array.isArray(R?.targets) ? R.targets : null, FIELDS = ['label', 'path', 'key', 'id', 'testid', 'role', 'name'];
    const tgOk = !!tg && tg.every((t) => J(Object.keys(t)) === J(FIELDS)) && want.targets.every((w) => tg.some((t) => J(t) === J(w))) && (want.targets.length !== 0 || tg.length === 0);
    add('pair', name, `render ${unit} targets ${want.targets.map((t) => t.label).join(', ') || 'none'}`, tgOk, tg ? tg.map((t) => J(t)).join(' ').slice(0, 300) || 'no targets' : 'no targets');
    // the bridge calls the fake for an unset global answered and the callbacks it fired (design/bridge-fake.md): how much of the mount rested on fakes
    if (want.bridge) add('pair', name, `render ${unit} bridge ${want.bridge.calls} call(s), ${want.bridge.callbacks} callback(s)`, R?.bridge?.calls === want.bridge.calls && R?.bridge?.callbacks === want.bridge.callbacks, R ? `bridge ${J(R.bridge ?? null)}` : 'no render row');
  }
  // the callee a WITNESS came through (exec/callees.mjs): a unit whose own text is equal on both sides names the changed same-file callees on its call path, with where.cause 'callee'; an empty list: the witness names none and keeps its own cause
  for (const [unit, want] of Object.entries(exp.through ?? {})) {
    let got = null; try { got = JSON.parse(fs.readFileSync(path.join(tmpd, `b_${artifactName(unit)}.json`), 'utf8')); } catch { /* keep */ }
    const w = got?.witnesses?.[0] ?? null; const names = (w?.through ?? []).map((t) => t.callee);
    const ok = got?.verdict === 'WITNESS' && JSON.stringify(names) === JSON.stringify(want) && (want.length ? w.where?.cause === 'callee' && got.unitTextEqual === true : w.where?.cause !== 'callee');
    add('pair', name, `through ${unit} ${want.join(', ') || 'none'}`, ok, w ? `${names.join(', ') || 'no callee'}; cause ${w.where?.cause ?? w.where?.field ?? 'none'}; unit text ${got.unitTextEqual ? 'equal' : 'changed'}` : `no witness (${got?.verdict ?? 'no result'})`);
  }
  // the statement a WITNESS names on each side (where.lines): its kind, and the text of the parent's and the candidate's statement
  for (const [unit, want] of Object.entries(exp.statement ?? {})) {
    let got = null; try { got = JSON.parse(fs.readFileSync(path.join(tmpd, `b_${artifactName(unit)}.json`), 'utf8')); } catch { /* keep */ }
    const L = got?.witnesses?.[0]?.where?.lines ?? null;
    const ok = got?.verdict === 'WITNESS' && !!L && L.kind === want.kind && ['parent', 'candidate'].every((k) => L[k]?.file?.endsWith(`/${k}.ts`) && L[k].start >= 1 && L[k].text === want[k]);
    add('pair', name, `statement ${unit} ${want.kind}`, ok, L ? `${L.kind}: parent ${L.parent ? `${L.parent.start}-${L.parent.end} ${JSON.stringify(L.parent.text)}` : 'none'}; candidate ${L.candidate ? `${L.candidate.start}-${L.candidate.end} ${JSON.stringify(L.candidate.text)}` : 'none'}` : `no statement (${got?.verdict ?? 'no result'})`);
  }
  // the small heaps lane B enumerated for the unit (korat.mjs): at least `min` non-isomorphic graphs, reported in bound.heaps
  for (const [unit, want] of Object.entries(exp.heaps ?? {})) {
    let got = null; try { got = JSON.parse(fs.readFileSync(path.join(tmpd, `b_${artifactName(unit)}.json`), 'utf8')).bound?.heaps ?? null; } catch { /* keep */ }
    add('pair', name, `heaps ${unit} enumerated`, !!got && got.enumerated >= want.min, got ? `${got.enumerated} distinct of ${got.assignments} assignments (space ${got.space}, pool ${got.pool})` : 'no heaps summary');
  }
  // the handler interpreter (moonshot 6b): at every fire of the sequences and the finite lane, each readable descriptor applied to the slots agrees with the real invocation
  for (const [unit, want] of Object.entries(exp.handlers ?? {})) {
    let got = null; try { got = JSON.parse(fs.readFileSync(path.join(tmpd, `b_${artifactName(unit)}.json`), 'utf8')).bound?.frontEnd?.handlers ?? null; } catch { /* keep */ }
    const ok = !!got && typeof got === 'object' && Array.isArray(got.defects) && got.defects.length === 0 && got.agreed === got.interpretable && got.interpretable >= (want.interpretable ?? 0);
    add('pair', name, `handlers ${unit} agree`, ok, got && typeof got === 'object' ? `${got.agreed} of ${got.interpretable} interpretable agreed (${got.readable} readable, ${got.fired} fired); ${got.defects?.length ?? '?'} defects` : 'no handlers summary');
  }
  // the library table validated by the run: the built-in calls made from the unit's files, each checked against its row
  const libraryOf = (unit, env, out) => { run('node', [path.join(here, '../exec/run.mjs'), '--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), ...(exp.parentAs ? ['--parent-as', path.join(d, exp.parentAs)] : []), '--unit', unit, '--n', '30', '--no-project', '--out', out], env); try { return JSON.parse(fs.readFileSync(out, 'utf8')).bound?.library ?? null; } catch { return null; } };
  for (const [unit, want] of Object.entries(exp.library ?? {})) {
    const L = libraryOf(unit, undefined, path.join(tmpd, `lib_${artifactName(unit)}.json`));
    const ok = !!L && (want.ops ?? []).every((op) => (L.ops[op] ?? 0) > 0) && L.defects.length === (want.defects ?? 0);
    add('pair', name, `library ${unit} recorded`, ok, L ? `${L.records} records: ${Object.keys(L.ops).join(', ')}; ${L.defects.length} defects` : 'no library summary');
  }
  for (const [unit, want] of Object.entries(exp.libraryWrong ?? {})) { // a row the engine contradicts is a defect naming its operation
    const L = libraryOf(unit, { LEAN_LIBRARY_TABLE: path.join(here, want.table) }, path.join(tmpd, `libw_${artifactName(unit)}.json`));
    const hit = L ? L.defects.find((x) => x.op === want.op) : null;
    add('pair', name, `library ${unit} wrong table refuted`, !!hit, hit ? `${hit.op}: ${hit.why} (expected ${hit.expected})` : (L ? `${L.defects.length} defects, none on ${want.op}` : 'no library summary'));
  }
  for (const [unit, want] of Object.entries(exp.libraryCheck ?? {})) { // the proof lane refuses the operation while the row is wrong; lane B's own verdict stands
    const out = path.join(tmpd, `libc_${artifactName(unit)}.json`);
    await runCheck(['--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), ...(exp.parentAs ? ['--parent-as', path.join(d, exp.parentAs)] : []), '--unit', unit, '--n', '30', '--no-project', '--dafny-seconds', '30', '--out', out], { LEAN_LIBRARY_TABLE: path.join(here, want.table) });
    let got = {}; try { got = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* missing output fails */ }
    const ok = got.verdict === want.verdict && new RegExp(want.reason).test(got.reason ?? '') && got.certificate?.lanes?.A?.verdict === 'ASK:library-model';
    add('pair', name, `library ${unit} proof refused on a wrong row`, ok, `${got.verdict ?? 'no result'}: ${(got.reason ?? '').slice(0, 120)} | A: ${got.certificate?.lanes?.A?.verdict ?? '-'} | B: ${got.certificate?.lanes?.B?.verdict ?? '-'}`);
  }
}

// one pair in this process (`--pair`): its rows and its lane A reading go to the result file, nothing else runs
if (PAIR_ONLY) {
  await runPairStep(PAIR_ONLY);
  const A = huntA.get(PAIR_ONLY) ?? null;
  let exp = {}; try { exp = JSON.parse(fs.readFileSync(path.join(pairsDir, PAIR_ONLY, 'expect.json'), 'utf8')); } catch { /* a pair without expectations has no hunt */ }
  const provedBy = A ? Object.fromEntries(Object.keys(exp.b ?? {}).map((u) => [dafnyName(u), A.proved(dafnyName(u))])) : null;
  if (RESULT_FILE) { fs.writeFileSync(RESULT_FILE, JSON.stringify({ rows, hunt: A ? { adapters: A.adapters, provedBy, bearing: Object.fromEntries(Object.keys(provedBy).map((f) => [f, A.bearing(f)])) } : null, cache: stepCacheStats() })); process.exit(0); } // the hunt entry crosses the process boundary whole: adapters, each lemma's proof and whether the doubles reading bears on it
  // run by hand (no `--result`): the pair's own table, as the whole suite prints it, and the exit code of its rows
  const cols = ['kind', 'name', 'check']; const widths = Object.fromEntries(cols.map((c) => [c, Math.max(c.length, ...rows.map((r) => String(r[c]).length))]));
  console.log(`| ${cols.map((c) => c.padEnd(widths[c])).join(' | ')} | res  | lsc accepts | detail`);
  for (const r of rows) console.log(`| ${cols.map((c) => String(r[c]).padEnd(widths[c])).join(' | ')} | ${r.ok ? 'PASS' : 'FAIL'} | ${r.lsc.padEnd(11)} | ${r.detail}`);
  const failed = rows.filter((r) => !r.ok).length;
  console.log(sweepLine(sweepStepCache(root))); // the run's end: the step cache's bound (design/step-cache-age.md)
  console.log(`| TOTAL | ${rows.length} checks | ${failed === 0 ? 'ALL PASS' : `${failed} FAILED`} |`);
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(failed === 0 ? 0 : 1);
}

// ----- the run: every section starts at once; their children share the pool (tests/pool.mjs) -----
// The measured wall seconds of each job are kept beside the step cache (LEAN_SUITE_DURATIONS moves them): the next run
// starts the longest jobs first. A section waits only for what it reads: the steps that read the pairs' lane B results
// wait for the pair step, witness args (which runs lane B where a pair did not) for the steps that count those results.
// the weights: LEAN_SUITE_WEIGHTS, else suite-weights.json beside the durations file, else the measured table committed
// here (tests/suite-weights.json; tests/measure-weights.mjs writes it); LEAN_SUITE_TRACE: the pid and job key of each child
const durationsFile = process.env.LEAN_SUITE_DURATIONS || path.join(CACHE_DIR, 'suite-durations.json');
const weightsFile = process.env.LEAN_SUITE_WEIGHTS || [path.join(path.dirname(durationsFile), 'suite-weights.json'), path.join(here, 'suite-weights.json')].find((f) => fs.existsSync(f)) || null;
const pool = createPool(JOBS, { historyFile: durationsFile, outDir: tmp, weightsFile, traceFile: process.env.LEAN_SUITE_TRACE || null });
// a runner given --jobs takes that many slots: half the pool, so two of them run beside each other and the rest
const WIDE = Math.max(1, Math.floor(JOBS / 2));
const withEnv = (env) => (env ? { ...process.env, ...env } : process.env);
// one job's runners: run, crun and dafny as above, each child on the pool; an item of a fan-out names its group
const runner = (key, group = null) => {
  const job = pool.job(key, { group });
  const prun = (cmd, args, env, { cwd = root, maxBuffer = 1 << 26, wallCapMs } = {}) => job.run(cmd, closedArgs(cmd, args, env), { cwd, env: withEnv(env), maxBuffer, ...(wallCapMs ? { wallCapMs } : {}) });
  return {
    job,
    run: prun,
    crun: (cmd, args, { files = [], outs = [], env = null } = {}) => cachedRunAsync(prun, cmd, args, { root, files, outs, env, normalise: NORMALISE }),
    dafny: async (file) => dafnyResult(await prun('dafny', ['verify', ...dafnyVerifyArgs(), file])),
    // "lsc accepts": does LemmaScript's `lsc gen --backend=dafny` take the file (exit 0)? Reach comparison only.
    lsc: async (file) => {
      if (!fs.existsSync(LSC)) return 'no binary';
      const d = fs.mkdtempSync(path.join(tmp, 'lsc-'));
      const f = path.join(d, 'x.ts');
      fs.copyFileSync(file, f);
      const r = await job.run(LSC, ['gen', '--backend=dafny', f], { cwd: d, env: process.env, maxBuffer: 1024 * 1024 });
      return r.status === 0 ? 'yes' : 'no';
    },
  };
};
// the items of a section at once: each item its own rows, appended in item order
const each = async (add, items, fn) => {
  const lists = items.map(() => []);
  await Promise.all(items.map((item, i) => fn(item, (...a) => lists[i].push(a))));
  for (const list of lists) for (const a of list) add(...a);
};
const later = () => { let open; const p = new Promise((r) => { open = r; }); p.open = open; return p; };
const pairsDone = later(), countedDone = later(), witnessArgsDone = later();
const { conformanceSelection } = await import('../conformance/select.mjs');
const childCache = { hits: 0, misses: 0 };

// ----- shared fixtures -----
async function sharedFixtures(add) {
  await each(add, fs.readdirSync(sharedDir).sort(), async (name, add) => {
    const ts = path.join(sharedDir, name, 'ts.ts');
    if (!fs.existsSync(ts)) return;
    const th = theorems[name];
    if (!th) { add('shared', name, 'theorem', false, 'no entry in tests/theorems.json'); return; }
    const R = runner(`shared/${name}`, 'shared');
    const l = await R.run('node', [lint, ts]);
    add('shared', name, 'lint', l.status === 0, l.status === 0 ? 'inside the subset' : l.stdout.trim().split('\n')[0], await R.lsc(ts));
    const out = path.join(tmp, `${name}.dfy`);
    const args = [translate, ts, '--fn', th.fn, '--out', out];
    for (const e of th.ensures ?? []) args.push('--ensures', e);
    for (const r of th.requires ?? []) args.push('--requires', r);
    for (const i of th.invariants ?? []) args.push('--invariant', i);
    const t = await R.run('node', args);
    add('shared', name, 'translate', t.status === 0, t.status === 0 ? `${th.fn} -> Dafny` : (t.stderr || t.stdout).trim().split('\n')[0]);
    if (t.status !== 0) return;
    const dv = await R.dafny(out);
    add('shared', name, 'verify translation', dv.ok, dv.summary);
    const core = path.join(sharedDir, name, 'core.dfy');
    if (!fs.existsSync(core)) { add('shared', name, 'reference core.dfy', false, 'missing'); return; }
    const rv = await R.dafny(core);
    add('shared', name, 'verify core.dfy', rv.ok, rv.summary);
    const s1 = signature(fs.readFileSync(out, 'utf8')), s2 = signature(fs.readFileSync(core, 'utf8'));
    add('shared', name, 'same signature', !!s1 && s1 === s2, s1 === s2 ? s1 : `${s1} vs ${s2}`);
  });
}

// ----- constructs: one small function per construct, translated both ways -----
async function constructs(add) {
  await each(add, cases, async (c, add) => {
    const file = path.join(casesDir, c.file);
    const R = runner(`constructs/${c.name}`, 'constructs');
    const l = await R.run('node', [path.join(here, 'construct-lint.mjs'), file, c.fn]); // lintFile on the case, its unit's findings (construct-lint.mjs)
    let found; try { found = JSON.parse(l.stdout); } catch { throw new Error(`construct lint ${c.name}: exit ${l.status}: ${(l.stderr || l.stdout).trim().slice(-400)}`); }
    add('construct', c.name, 'lint', found.count === 0, found.count ? `${found.first.rule}: ${found.first.msg}` : 'inside the subset', await R.lsc(file));
    const out = path.join(tmp, `case_${c.name}.dfy`);
    if (!c.coreOnly) { // the proof-shape mode (methods for loops) cannot call a unit that assigns from an expression; the gate runs --core
      const t = await R.run('node', [translate, file, '--fn', c.fn, '--out', out, ...tflags(c, true)]);
      if (t.status !== 0) { add('construct', c.name, 'translate', false, (t.stderr || t.stdout).trim().split('\n')[0]); return; }
      const dv = await R.dafny(out);
      add('construct', c.name, 'verify (proof shape)', dv.ok, dv.summary);
    }
    if (c.core) {
      const oc = path.join(tmp, `case_${c.name}_core.dfy`);
      const tc = await R.run('node', [translate, file, '--core', '--exact-numbers', '--fn', c.fn, '--out', oc, ...tflags(c, false)]); // a spec proof of one program: the exact reading (design/doubles.md)
      if (tc.status !== 0) { add('construct', c.name, 'translate --core', false, (tc.stderr || tc.stdout).trim().split('\n')[0]); return; }
      const dc = await R.dafny(oc);
      add('construct', c.name, 'verify (--core)', dc.ok, dc.summary);
    }
  });
}

// ----- numbers per file: a float literal makes the file real; --real forces it -----
async function numbersPerFile(add) {
  const f = path.join(casesDir, 'float_literal.ts');
  await each(add, ['literal', 'real'], async (step, add) => {
    const R = runner(`numbers/${step}`, 'numbers');
    if (step === 'literal') {
      const t = await R.run('node', [translate, f, '--fn', 'drift', '--out', path.join(tmp, 'drift.dfy')]);
      const driftDfy = t.status === 0 && fs.existsSync(path.join(tmp, 'drift.dfy')) ? fs.readFileSync(path.join(tmp, 'drift.dfy'), 'utf8') : '';
      add('construct', 'float_literal', 'a float literal makes the file real', t.status === 0 && /:\s*real\b/.test(driftDfy), t.status === 0 ? (/:\s*real\b/.test(driftDfy) ? 'real' : 'int') : 'refused');
    } else {
      const r = await R.run('node', [translate, f, '--fn', 'drift', '--out', path.join(tmp, 'drift_real.dfy'), '--real']);
      add('construct', 'float_literal', '--real accepts 0.1', r.status === 0, r.status === 0 ? 'translated' : r.stderr.trim());
    }
  });
}

// ----- differential run: the translation and the TypeScript give the same answers on sample inputs -----
async function differential(R, add, label, tsFile, entries) {
  const src = fs.readFileSync(tsFile, 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const mod = { exports: {} };
  new Function('exports', 'module', js)(mod.exports, mod);
  const dfy = path.join(tmp, `diff_${label}.dfy`);
  const t = await R.run('node', [translate, tsFile, '--core', '--exact-numbers', '--only', formatUnitList(entries.map(e => e.fn)), '--out', dfy]); // executed by Dafny: the exact reading
  if (t.status !== 0) { add('differential', label, 'translate --core', false, (t.stderr || t.stdout).trim().split('\n')[0]); return; }
  const lines = [], want = [];
  for (const { fn, samples } of entries) for (const args of samples) {
    lines.push(`  print ${dn(snake(fn))}(${args.map(dfyLit).join(', ')}), "\\n";`); // the unit's Dafny name as the translator writes it (common.mjs dn)
    want.push(show(mod.exports[fn](...args)));
  }
  fs.appendFileSync(dfy, `\nmethod Main() {\n${lines.join('\n')}\n}\n`);
  const r = await R.run('dafny', ['run', '--no-verify', '--target:py', dfy]);
  const got = (r.stdout ?? '').trim().split('\n').slice(-want.length);
  const same = r.status === 0 && got.length === want.length && got.every((g, i) => g.trim() === want[i]);
  add('differential', label, `${want.length} inputs, TS vs Dafny`, same, same ? 'same answers' : `want ${want.join('|')} got ${got.join('|')} ${r.status === 0 ? '' : (r.stderr || '').trim().split('\n')[0]}`);
}
async function differentialRun(add) {
  const items = [
    ...['sum_positive', 'filter_then_sum'].map((f) => ({ key: f, go: (R, add) => differential(R, add, f, path.join(sharedDir, f, 'ts.ts'), [{ fn: theorems[f].fn, samples: theorems[f].samples }]) })),
    ...cases.filter((x) => x.samples).map((c) => ({ key: c.name, go: (R, add) => differential(R, add, c.name, path.join(casesDir, c.file), [{ fn: c.fn, samples: c.samples }]) })),
    // concrete string helpers, including whitespace, empty separators and replacement tokens
    { key: 'string_helpers', go: async (R, add) => {
      const r = await R.run('node', [path.join(here, 'strings/run.mjs'), path.join(tmp, 'string_helpers.dfy')]);
      const text = (r.stdout ?? '') + (r.stderr ?? '');
      add('construct', 'string_helpers', 'concrete Dafny assertions', r.status === 0, text.trim().split('\n').pop());
    } },
    // concrete numeric helpers, including sign bits, shift masking and real truncation
    { key: 'number_helpers', go: async (R, add) => {
      const r = await R.run('node', [path.join(here, 'numbers_bits/run.mjs'), path.join(tmp, 'number_helpers.dfy')]);
      const text = (r.stdout ?? '') + (r.stderr ?? '');
      add('construct', 'number_helpers', 'concrete Dafny execution', r.status === 0, text.trim().split('\n').pop());
    } },
  ];
  await each(add, items, (it, add) => it.go(runner(`differential/${it.key}`, 'differential'), add));
}

// ----- negative controls: a false theorem must NOT verify, in both shapes -----
async function negativeControls(add) {
  const ts = path.join(root, 'fixtures/shared/sum_positive/ts.ts');
  const items = [
    async (R, add) => {
      const out = path.join(tmp, 'neg_sum.dfy');
      await R.run('node', [translate, ts, '--fn', 'sumPositive', '--out', out, '--ensures', 'result > 0', '--invariant', 'total >= 0']);
      const d1 = await R.dafny(out);
      add('control', 'false theorem', 'proof shape refuted', !d1.ok, d1.ok ? 'VERIFIED A FALSE THEOREM' : d1.summary);
    },
    async (R, add) => {
      const outc = path.join(tmp, 'neg_sum_core.dfy');
      await R.run('node', [translate, ts, '--core', '--exact-numbers', '--fn', 'sumPositive', '--out', outc, '--ensures', 'result > 0']);
      const d2 = await R.dafny(outc);
      add('control', 'false theorem', '--core refuted', !d2.ok, d2.ok ? 'VERIFIED A FALSE THEOREM' : d2.summary);
    },
    // an invariant that the proof needs: without it the loop proof must fail
    async (R, add) => {
      const cd = fs.readFileSync(path.join(casesDir, 'count_down.ts'), 'utf8').split('\n').filter((l) => !l.includes('@invariant')).join('\n');
      const cdFile = path.join(tmp, 'count_down_nohint.ts');
      fs.writeFileSync(cdFile, cd);
      const outn = path.join(tmp, 'neg_nohint.dfy');
      await R.run('node', [translate, cdFile, '--fn', 'countDown', '--out', outn, '--requires', 'n >= 0', '--ensures', 'result == n']);
      const d3 = await R.dafny(outn);
      add('control', 'missing invariant', 'proof shape refuted', !d3.ok, d3.ok ? 'VERIFIED WITHOUT AN INVARIANT' : d3.summary);
    },
  ];
  await each(add, items, (go, add) => go(runner(`negative/${items.indexOf(go)}`, 'negative'), add));
}

// ----- --changed: only the changed functions are checked -----
async function changedOnly(add) {
  const f = path.join(casesDir, 'mixed.ts');
  const items = [
    async (R, add) => { const unchanged = await R.run('node', [lint, f, '--changed', path.join(casesDir, 'mixed_good.json')]); add('changed', 'mixed.ts', 'bad function untouched: accepted', unchanged.status === 0, unchanged.status === 0 ? 'exit 0' : unchanged.stdout.trim().split('\n')[0]); },
    async (R, add) => { const touched = await R.run('node', [lint, f, '--changed', path.join(casesDir, 'mixed_bad.json')]); add('changed', 'mixed.ts', 'bad function changed: refused', touched.status === 1 && /\sdynamic-eval\s/.test(touched.stdout), touched.status === 1 ? 'exit 1, dynamic-eval' : 'ACCEPTED'); },
    async (R, add) => { const all = await R.run('node', [lint, f]); add('changed', 'mixed.ts', 'no ranges: refused', all.status === 1, all.status === 1 ? 'exit 1' : 'ACCEPTED'); },
  ];
  await each(add, items, (go, add) => go(runner(`changed/${items.indexOf(go)}`, 'changed'), add));
}

// ----- pairs: one child per pair on the pool, the rows replayed in pair order -----
const spawnPair = (args, onSpawn) => new Promise((resolve) => { const c = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, LEAN_PAIRS: '', ...(unlinkedNamed ? { LEAN_UNLINKED_NAMED: '1' } : {}) } }); if (c.pid !== undefined) onSpawn(c.pid); c.on('close', (code, signal) => resolve({ code, signal })); c.on('error', () => resolve({ code: null, signal: 'spawn-error' })); });
async function pairs(add) {
  try {
    { const rs = setupRowsOf(pairNames); for (const r of rs) add(r.kind, r.name, r.check, r.ok, r.detail); unlinkedNamed = rs.length > 0; }
    if (JOBS > 1 && pairNames.length > 1) {
      await Promise.all(pairNames.map((name) => { const result = path.join(tmp, `pair_${name}.result.json`); fs.rmSync(result, { force: true }); const job = pool.job(`pairs/${name}`, { group: 'pairs' }); return job.slots(job.weight, () => spawnPair([fileURLToPath(import.meta.url), '--pair', name, '--result', result, '--tmp', tmp], job.onSpawn)); }));
      for (const name of pairNames) {
        let res = null; try { res = JSON.parse(fs.readFileSync(path.join(tmp, `pair_${name}.result.json`), 'utf8')); } catch { /* no result: the worker died */ }
        if (!res) { add('pair', name, 'pair worker', false, 'the pair worker wrote no result (it died or was killed)'); continue; }
        for (const r of res.rows) add(r.kind, r.name, r.check, r.ok, r.detail, r.lsc);
        if (res.hunt) huntA.set(name, { adapters: res.hunt.adapters, bearing: (f) => !!res.hunt.bearing?.[f], proved: (f) => (f in res.hunt.provedBy ? res.hunt.provedBy[f] : null) });
        childCache.hits += res.cache?.hits ?? 0; childCache.misses += res.cache?.misses ?? 0;
      }
    } else await pool.job('pairs/in-process').slots(1, async () => { for (const name of pairNames) await runPairStep(name, add); }); // its children run synchronously in this process: it holds one slot throughout
  } finally { pairsDone.open(); }
}

// ----- proof hunt: lane A beside lane B on every unit the pair step ran (langs/ts/design/proof-hunt.md) -----
async function proofHunt(add) {
  await pairsDone;
// check.mjs answers lane B first, so a lane A proof of two different behaviours is hidden whenever lane B witnesses.
// Here both are read: a unit lane B witnessed whose lemma lane A proved is a hidden false proof and fails, unless the
// pair declares an adapter for that unit (the scope file's adapters or a // lean-adapter comment: the adapted claim
// f_candidate(A(x)) == f_parent(x) is not the raw same-input comparison lane B ran), or lane B witnessed on special
// numbers only. The step prints its own TOTAL line.
{
  let both = 0, hidden = 0, exempt = 0;
  for (const [name, A] of huntA) if (typeof A.bearing !== 'function' || typeof A.proved !== 'function' || !Array.isArray(A.adapters)) add('proof-hunt', name, 'hunt entry shape', false, 'the pair step handed the hunt an entry without adapters, bearing or proved: the two paths that build it (in-process and the pair worker) must agree'); // a shape defect is a failing row, never an uncaught exception that ends the suite with no table
  for (const [name, A] of huntA) {
    if (typeof A.bearing !== 'function' || typeof A.proved !== 'function') continue;
    const d = path.join(pairsDir, name), exp = JSON.parse(fs.readFileSync(path.join(d, 'expect.json'), 'utf8'));
    for (const unit of Object.keys(exp.b ?? {})) {
      let B = null; try { B = JSON.parse(fs.readFileSync(path.join(tmp, `pair_${name}`, `b_${artifactName(unit)}.json`), 'utf8')); } catch { /* no lane B result: not counted */ }
      const f = dafnyName(unit), a = A.proved(f), b = B?.verdict;
      if (!b || a === null) continue;
      both++;
      if (!(a && b === 'WITNESS')) continue;
      // two doors only: a declared adapter, and, on a unit the doubles reading does not decide (no number operation:
      // its lemma is the real one), a witness whose every input holds NaN or an infinity (design/special-numbers.md). A
      // number-bearing unit is decided over binary64, which holds -0, NaN and the infinities, so it has no door; the -0
      // door (row 0d8976c3) is closed by the doubles reading (design/doubles.md); any other witness is hidden
      const door = A.adapters.includes(f) ? 'the pair declares an adapter door for this unit' : !A.bearing(f) && (B.witnesses ?? []).length && B.witnesses.every((w) => /"\$(nan|infinity)"/.test(JSON.stringify(w.args ?? w.input ?? null))) ? 'every witness input holds NaN or an infinity, and the unit has no number operation (its lemma is the real reading)' : null;
      if (door) exempt++; else hidden++;
      add('proof-hunt', name, `${unit}: lane A proved, lane B WITNESS`, !!door, door ? `exempt: ${door}` : `HIDDEN FALSE PROOF: lane A proved a unit lane B witnessed at ${JSON.stringify(B.witnesses?.[0]?.args ?? null).slice(0, 120)}`);
    }
  }
  add('proof-hunt', 'all pairs', `${both} units read by both lanes`, hidden === 0, `${hidden} hidden false proofs, ${exempt} exempt by a door (adapter, NaN or infinity on a unit with no number operation)`);
  console.log(`| PROOF-HUNT TOTAL | ${both} units read by both lanes | ${hidden === 0 ? 'NO HIDDEN FALSE PROOF' : `${hidden} HIDDEN FALSE PROOFS`} | ${exempt} exempt by a door (adapter, NaN or infinity on a unit with no number operation) |`);
}
}

// ----- model conformance (design/model-conformance.md): its running rule (conformance/select.mjs), tested first, then the
// step on the pairs the rule selects: LEAN_PAIRS as given, every pair under LEAN_CONFORMANCE=full (the admission suite),
// else the pairs changed since the baseline commit; the selection is printed and stands in the row's detail. The rule's
// test and the step run at once (the step reads the rule, never its test); the step's own workers take WIDE slots -----
async function modelConformance(add) {
  const selectTest = runner('conformance/select').run('node', [path.join(here, '../conformance/select.test.mjs')]);
  const causeTest = runner('conformance/cause').run('node', [path.join(here, '../conformance/cause.test.mjs')]);
  // one reading of a number on the bridges (design/number-model.md): green as is, red under --break (number-zero-sign, number-cex-exact)
  const numberTest = runner('conformance/number').run('node', [path.join(here, '../conformance/number.test.mjs')]);
  const numberBreak = runner('conformance/number --break').run('node', [path.join(here, '../conformance/number.test.mjs'), '--break']);
  // the protocol test of every behavioural fake against the real module (conformance/fakes.mjs, design/w2e-fake-conformance.md):
  // green on every fake under exec/fakes and the good fixtures, the wrong fixtures refused; under --break (no comparison) it must go red
  const fakesFile = path.join(here, '../conformance/fakes.mjs'), fakesJson = path.join(tmp, 'fakes.json');
  const fakesRun = runner('conformance/fakes').run('node', [fakesFile, '--json', fakesJson]);
  const fakesBreak = runner('conformance/fakes --break').run('node', [fakesFile, '--break']);
  let sel; try { sel = conformanceSelection({ root, pairsDir: path.join(here, 'pairs'), knownFile: path.join(here, '../conformance/known-findings.json') }); } catch (e) { sel = { error: e.message }; }
  console.log(`conformance: ${sel.error ?? sel.why}`);
  const modelJob = sel.error || (sel.pairs && !sel.pairs.length) ? null : pool.job(`conformance/model ${sel.pairs ? sel.pairs.join(',') : 'every pair'}`);
  const step = !modelJob ? null : modelJob.slots(WIDE, (n) => spawnCollect('node', [path.join(here, '../conformance/run.mjs'), '--jobs', String(n), '--work', path.join(tmp, 'conformance'), '--json', path.join(tmp, 'model-conformance.json')], { cwd: root, env: withEnv({ LEAN_PAIRS: sel.pairs ? sel.pairs.join(',') : '' }), maxBuffer: 1 << 26, dir: tmp, onSpawn: modelJob.onSpawn }));
  const t = await selectTest;
  add('conformance', 'select', 'the running rule: a changed pair runs, an unchanged one is skipped (conformance/select.test.mjs)', t.status === 0, (t.stdout ?? '').trim().split('\n').pop() || (t.stderr ?? '').trim().slice(-200));
  const c = await causeTest;
  add('conformance', 'cause', "a disagreement's cause on the bridge's own difference: two exact bigints are a value difference, past 2^53 is a binary64 number (conformance/cause.test.mjs)", c.status === 0, (c.stdout ?? '').trim().split('\n').pop() || (c.stderr ?? '').trim().slice(-200));
  {
    const [nt, nb] = [await numberTest, await numberBreak];
    add('conformance', 'number', 'one reading of a number on the bridges: a -0 handed in is -0 out, a key +0, a model integer past 2^53 handed to Node as its double; red with the mechanisms off (conformance/number.test.mjs, --break)', nt.status === 0 && nb.status === 1, `${(nt.stdout ?? '').trim().split('\n').pop() || (nt.stderr ?? '').trim().slice(-200)}; --break: ${(nb.stdout ?? '').trim().split('\n').pop() || (nb.stderr ?? '').trim().slice(-200)} (exit ${nb.status})`);
  }
  {
    const [f, b] = [await fakesRun, await fakesBreak];
    const total = (r) => ((r.stdout ?? '').trim().split('\n').pop() ?? '').startsWith('| FAKE-CONFORMANCE TOTAL') ? r.stdout.trim().split('\n').pop() : null;
    let per = []; try { per = JSON.parse(fs.readFileSync(fakesJson, 'utf8')).results.filter((r) => r.kind === 'fake' && !r.skipped).map((r) => `${r.file.replace(/^exec\/fakes\//, '')} ${r.ok ? 'pass' : 'FAIL'}: ${r.clauses.map((c) => `${c.family}/${c.clause} ${c.n}${c.first ? ' FAIL' : ''}`).join(', ')}`); } catch { /* no JSON: the TOTAL line or its absence says why */ }
    const ok = f.status === 0 && !!total(f) && b.status === 1 && !!total(b) && / 0 of \d+ wrong fixtures refused /.test(total(b));
    const detail = `${total(f) ?? `exit ${f.status}, no TOTAL line: ${(f.stderr ?? '').trim().slice(-200)}`}; --break: ${total(b) ? `exit ${b.status}, ${(total(b).match(/(\d+ of \d+) wrong fixtures refused/) ?? [])[1] ?? '?'} wrong fixtures refused` : `exit ${b.status}, no TOTAL line`}; ${per.length ? per.join('; ') : 'no fake under exec/fakes yet'}`;
    add('conformance', 'fakes', 'every fake under exec/fakes and every good fixture keeps its protocol against the real module; each wrong fixture refused on its clause, and admitted under --break (conformance/fakes.mjs)', ok, detail);
  }
  if (sel.error) add('conformance', 'model', "each unit's two Dafny models against Node on lane B's inputs (conformance/run.mjs)", false, sel.error);
  else if (sel.pairs && !sel.pairs.length) add('conformance', 'model', "each unit's two Dafny models against Node on lane B's inputs (conformance/run.mjs)", true, `not run: ${sel.why}`);
  else {
    const r = await step;
    // the TOTAL line is the step's last line; when it is missing the step died before it, and its stderr says why
    const last = (r.stdout ?? '').trim().split('\n').pop() ?? '';
    const detail = last.startsWith('| MODEL-CONFORMANCE TOTAL') ? last : `exit ${r.status}${r.signal ? ` (${r.signal})` : ''}, no TOTAL line: ${(r.stderr ?? '').trim().split('\n').slice(-3).join(' ').slice(-300)}`;
    add('conformance', 'model', `each unit's two Dafny models against Node on lane B's inputs (conformance/run.mjs) on ${sel.mode === 'changed' ? `the ${sel.pairs.length} changed pair(s)` : sel.mode === 'named' ? 'the LEAN_PAIRS set' : 'every pair'}`, r.status === 0, detail);
  }
}

// ----- text-only witnesses: a WITNESS rests on an observable the specification defines (design/callbacks.md) -----
async function textOnlyWitnesses(add) {
  await pairsDone;
// A lane B WITNESS must carry a difference in the outcome, the trace, the tree, the heap or a drive; a function's source
// text is none of these. Every WITNESS the pair step wrote is read: with the `src` of every `$fn` rendering removed, the
// parent's and the candidate's observations must still differ. A planted witness that differs only there must be caught.
{
  const textOnly = (w) => restsOnFunctionText(w.parent ?? null, w.candidate ?? null);
  const planted = { parent: { outcome: { returned: { $undefined: true } }, trace: [{ op: 'call', path: 'module:lib.on', args: [{ $fn: 'anonymous', src: 'aaaaaaaaaaaa' }] }] }, candidate: { outcome: { returned: { $undefined: true } }, trace: [{ op: 'call', path: 'module:lib.on', args: [{ $fn: 'anonymous', src: 'bbbbbbbbbbbb' }] }] } };
  const real = { parent: { trace: [{ op: 'call', path: 'module:lib.on', args: [1, { $fn: 'anonymous', src: 'aaaaaaaaaaaa' }] }] }, candidate: { trace: [{ op: 'call', path: 'module:lib.on', args: [2, { $fn: 'anonymous', src: 'bbbbbbbbbbbb' }] }] } };
  add('text-only witness', 'planted', 'a witness resting on $fn.src alone is caught', textOnly(planted) === true, textOnly(planted) ? 'caught' : 'MISSED: the detector accepted a text-only witness');
  add('text-only witness', 'planted', 'a witness with another difference beside the text is kept', textOnly(real) === false, textOnly(real) ? 'WRONG: a real difference read as text-only' : 'kept');
  let read = 0, bad = 0;
  for (const name of fs.existsSync(pairsDir) ? fs.readdirSync(pairsDir).sort().filter((n) => !onlyPairs || onlyPairs.has(n)) : []) {
    let exp = null; try { exp = JSON.parse(fs.readFileSync(path.join(pairsDir, name, 'expect.json'), 'utf8')); } catch { continue; }
    for (const unit of Object.keys(exp.b ?? {})) {
      let B = null; try { B = JSON.parse(fs.readFileSync(path.join(tmp, `pair_${name}`, `b_${unit}.json`), 'utf8')); } catch { continue; }
      if (B.verdict !== 'WITNESS') continue;
      for (const w of B.witnesses ?? []) { read++; if (textOnly(w)) { bad++; add('text-only witness', name, `${unit}: a witness rests on function text alone`, false, `input ${JSON.stringify(w.input)}`); } }
    }
  }
  add('text-only witness', 'all pairs', `${read} witnesses read`, bad === 0, `${bad} rest on function text alone`);
  console.log(`| TEXT-ONLY WITNESS TOTAL | ${read} witnesses read | ${bad === 0 ? 'NONE RESTS ON FUNCTION TEXT' : `${bad} REST ON FUNCTION TEXT`} |`);
}
}

// ----- escapes -----
async function escapes(add) {
  const escDir = path.join(root, 'fixtures/escapes/ts');
  await each(add, fs.readdirSync(escDir).filter((x) => x.endsWith('.ts')).sort(), async (f, add) => {
    const file = path.join(escDir, f);
    const src = fs.readFileSync(file, 'utf8');
    const want = (src.match(/^\/\/ expect:\s*(\S+)/m) ?? [])[1];
    const name = f.replace(/\.ts$/, '');
    if (!want) { add('escape', name, 'expect line', false, 'missing `// expect: <rule>`'); return; }
    const R = runner(`escapes/${name}`, 'escapes');
    const candidateUnit = (src.match(/^\/\/ candidate-unit:\s*(\S+)/m) ?? [])[1];
    const l = await R.run('node', [lint, ...(candidateUnit ? ['--candidate', file, '--unit', candidateUnit, '--n', '1', '--no-project'] : [file])]);
    const hit = l.stdout.split('\n').some((line) => new RegExp(`\\s${want}\\s`).test(line));
    // a rule the opaque column grades (lint/lint.mjs OPAQUE_ROWS, or the calls column lint/opaque-calls.mjs OPAQUE_CALLS:
    // design/w1c-opaque-calls.md): the lint names the finding with its grade (the unit is read with an opaque step,
    // design/w1a-opaque-mutation.md); the proof shape below still refuses it
    const grade = opaqueGrade(want) !== 'none' ? opaqueGrade(want) : opaqueCallsForm(want)?.form ?? 'none';
    const graded = grade !== 'none' ? l.stdout.split('\n').some((line) => new RegExp(`\\s${want}\\s+\\[opaque: `).test(line)) : false;
    if (grade !== 'none') add('escape', name, 'lint names it, graded opaque or refused', graded || (l.status === 1 && hit), graded ? `graded: ${want} [opaque: ${grade}]` : l.status === 1 ? (hit ? `refused: ${want}` : `refused, but not for ${want}`) : 'ACCEPTED', await R.lsc(file));
    else add('escape', name, 'lint refuses', l.status === 1 && hit, l.status === 1 ? (hit ? `refused: ${want}` : `refused, but not for ${want}`) : 'ACCEPTED', await R.lsc(file));
    const fn = (src.match(/^export (?:async )?function (\w+)/m) ?? [])[1];
    if (fn && !candidateUnit) {
      const t = await R.run('node', [translate, file, '--fn', fn, '--out', path.join(tmp, `esc_${name}.dfy`)]);
      add('escape', name, 'translate refuses', t.status === 1, t.status === 1 ? 'refused' : 'TRANSLATED');
    }
  });
}

// ----- advice labels: the label of the rewrite the lint advises, as --json reports it (first line `// expect: <rule> <label>`) -----
// then the runtime scripts, each a job of its own, their rows in this order
const scriptRow = (kind, name, check, args, detail, { env, echoStderr = false } = {}) => async (R, add) => {
  const r = await R.run('node', args, env);
  if (echoStderr && r.stderr) process.stderr.write(r.stderr);
  add(kind, name, check, r.status === 0, detail(r));
};
const lastLine = (r) => (r.stdout + r.stderr).trim().split('\n').pop();
async function adviceLabels(add) {
  const advDir = path.join(here, 'fixtures/advice');
  const advice = (fs.existsSync(advDir) ? fs.readdirSync(advDir).filter((x) => x.endsWith('.ts')).sort() : []).map((f) => ({ key: `advice/${f}`, group: 'advice', go: async (R, add) => {
    const src = fs.readFileSync(path.join(advDir, f), 'utf8');
    const [, rule, label] = src.match(/^\/\/ expect:\s*(\S+)\s+(proved|conditional|migration|flag-only)(?![\w-])/m) ?? [];
    const name = f.replace(/\.ts$/, '');
    if (!rule) { add('advice', name, 'expect line', false, 'missing `// expect: <rule> <label>`'); return; }
    // an any_* fixture runs with --any-type; `// expect-none: <rule>` names a rule that must not fire (an any from an
    // unresolved import is unresolved-module only)
    const none = (src.match(/^\/\/ expect-none:\s*(\S+)/m) ?? [])[1];
    // a finding the opaque column grades is listed with the advice (`graded`, label and advice kept) and refuses
    // nothing, so the lint exits 1 exactly when a refusal is listed (design/w1a-opaque-mutation.md)
    const l = await R.run('node', [lint, path.join(advDir, f), '--json', '--advice', ...(f.startsWith('any_') ? ['--any-type'] : [])]);
    let all = [], found = []; try { all = JSON.parse(l.stdout); found = all.filter((x) => x.rule === rule); } catch { /* not JSON: fails below */ }
    const tag = label === 'conditional' ? '[conditional: ' : `[${label}]`;
    // a finding the opaque column grades is listed with the advice (`graded`, label and advice kept) and refuses
    // nothing, so the lint exits 1 exactly when a refusal is listed (design/w1a-opaque-mutation.md)
    const ok = l.status === (all.some((x) => x.graded === undefined) ? 1 : 0) && found.length > 0 && found.every((x) => x.label === label && (x.advice ?? '').startsWith(tag) && (label !== 'conditional' || !!x.precondition)) && (!none || !all.some((x) => x.rule === none));
    add('advice', name, `${rule} ${label}${none ? `, no ${none}` : ''}`, ok, found.length ? found.map((x) => `${x.label}${x.labelDecided ? ' (decided at the site)' : ''}`).join(', ') + (none && all.some((x) => x.rule === none) ? `; ${none} fired` : '') : `no ${rule} finding (exit ${l.status})`);
  } }));
  const runtime = [
    // seeded clock values retain their native shapes and ordered observations
    ['clock-read', scriptRow('runtime', 'clock-read', 'seeded recording fakes', [path.join(here, 'clock-read.mjs')], (r) => (r.stdout + r.stderr).trim())],
    // the purity check's second render starts from the state the first started from: the world's writes to handed objects are journaled, undone and replayed (R8's BoardRow and its four mutants)
    // every behavioural fake of Node core against the real module on its stated protocol, and red under --break (design/w2b-node-fakes.md)
    ['fake-protocols', scriptRow('runtime', 'fake-protocols', 'each Node core fake agrees with the real module on its protocol; each goes red with the recording proxy alone', [path.join(here, '../exec/fakes/protocols.mjs')], lastLine)],
    // the module rows: path.join on strings is one pure function for the lint and the translator; a non-string argument and path.resolve stay transitions
    ['no-hidden-imports', scriptRow('runtime', 'no-hidden-imports', 'no name inside a function of exec/*.mjs hides a binding its module imports, unless a builtin read only as the local or listed with its reason (the dead w9l-typed guard, d4d23765b9)', [path.join(here, 'no-hidden-imports.mjs')], lastLine)], // (lane r3-hidden-imports)
    ['module-rows', scriptRow('runtime', 'module-rows', 'node:path rows read as pure functions by the lint and the translator; the rest of the module stays transitions', [path.join(here, 'module-rows.mjs')], lastLine)],
    // the opacity ladder's shared helper (translate/opaque.mjs): the key is the construct's tokens, the step's shape, the
    // column, the reference test; with its mechanism removed (--break, LEAN_BREAK=opaque-drop-read) the test must go red
    ['opaque-unit', scriptRow('runtime', 'opaque-unit', 'the opaque step helper', [path.join(here, 'opaque-unit.mjs')], lastLine)],
    ['opaque-unit-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'opaque-unit.mjs'), '--break']); add('runtime', 'opaque-unit --break', 'red without the mechanism', r.status !== 0, (r.stdout + r.stderr).trim().split('\n')[0]); }],
    // the count of tool names in lean's own source (tests/toolcount.mjs: the ratchet on toolcount-ceilings.json and
    // toolcount-declared.json), run by no row before 21 Nov; with its counter off (--break, LEAN_BREAK=toolcount) it must go red
    ['toolcount', scriptRow('runtime', 'toolcount', 'no tool count passes its ceiling unless declared', [path.join(here, 'toolcount.mjs')], lastLine)],
    ['toolcount-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'toolcount.mjs'), '--break']); add('runtime', 'toolcount --break', 'red without the counter', r.status !== 0, (r.stdout + r.stderr).trim().split('\n').pop()); }],
    // (the lead, 1 Dec, lane h45) lean's own code names no project of the corpus it is measured on: code, comments by a
    // ratchet, file names (tests/corpus-names.mjs; the names are data, tests/corpus-names.json)
    ['corpus-names', scriptRow('runtime', 'corpus-names', 'no code line, new comment or file name of lean names a project of the corpus', [path.join(here, 'corpus-names.mjs')], lastLine)],
    ['render-handed', scriptRow('runtime', 'render-handed', 'world writes to handed objects in the purity check', [path.join(here, 'render-handed.mjs')], lastLine)],
    // lean's own reading of a live value is no request of the unit's (design/w9g34-search-reads.md); red with the mechanism off
    ['w9g34-search-reads', scriptRow('runtime', 'w9g34-search-reads', "the search's reading of a draw leaves no request, no answer and no fault", [path.join(here, 'w9g34-search-reads.mjs')], lastLine)],
    ['w9g34-search-reads-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'w9g34-search-reads.mjs'), '--break']); add('runtime', 'w9g34-search-reads --break', 'red without the mechanism', r.status !== 0, (r.stdout + r.stderr).split('\n').find((l) => /fault: /.test(l))?.trim() ?? 'no fault named'); }],
    ['rest_param-paths', async (R, add) => { const r = await R.run('node', ['--test', path.join(here, 'pairs/rest_param/paths.test.mjs')]); const t = r.stdout + r.stderr; const pass = t.match(/ℹ pass (\d+)/), fail = t.match(/ℹ fail (\d+)/); add('runtime', 'rest_param/paths.test.mjs', 'drawn rest slot spread at every call boundary', r.status === 0, pass ? `${pass[1]} pass, ${fail ? fail[1] : '?'} fail` : t.trim().slice(-160)); }],
    // a run never ends without a verdict: a drained loop and a budget stop are ASK, exit 2; a wide record, a deep nesting and an `@/` alias get verdicts
    // an element's children read one way (kidsOf) by every reader: a single object or a string child is diffed, printed and
    // handler-compared, and the op printer is total (a witness is never lost to its rendering)
    ['patch-children', scriptRow('runtime', 'patch-children', 'single-object and string children diffed and printed; the printer is total', [path.join(here, 'patch-children.mjs')], lastLine)],
    // every children shape (array, element, text, number, a depth-cut {$deep}, null, undefined) read as kidsOf reads it by every
    // exported reader, and every element-tree `.children` in lean's source read through kidsOf or a named exception
    ['children-shapes', scriptRow('runtime', 'children-shapes', 'seven children shapes read one way; no raw children reader outside the named exceptions', [path.join(here, 'children-shapes.mjs')], lastLine)],
    // lane B's input generator keeps its stated invariants (a special number's value depends on the input's turn and its field, arrays
    // of two or more, null beside the special value), so a witness found once is found again (lane lost-witnesses)
    // a child past its wall cap is killed with every process under it and reads as a timeout; every Dafny child carries one (pool.mjs, design/suite.md)
    ['wall-cap', scriptRow('runtime', 'wall-cap', 'a 2 s cap kills a fake Dafny and its sleeping child within 5 s, shaped as a timeout; a run under the cap unchanged', [path.join(here, 'wall-cap.mjs')], lastLine)],
    // a proof's verdict never depends on the machine's load: every dafny verify is bounded by resources (exec/dafny-args.mjs, design/suite.md)
    // units outside every function (design/w1f-module-units.md): the module unit, the typed reading, directive records, JavaScript units, each pair read as a pull request and red under its --break
    ['w1f-module-units', scriptRow('runtime', 'w1f-module-units', 'module, types and JavaScript units and directive records in pr.mjs rows; every --break turns its pair red', [path.join(here, 'w1f-module-units.mjs'), '--breaks'], lastLine)],
    // a changed file's kind from its extension and its text, never a word in its path (design/da-file-kind.md): the four file_kind_ pairs (run green by the pairs section) red with the path rule back
    ['da-file-kind', scriptRow('runtime', 'da-file-kind', 'a module in a config, tests or generated folder is code; a JSON file takes its kind from its keys; --break da-file-kind-path turns every pair red', [path.join(here, 'da-file-kind.mjs'), '--breaks'], lastLine)],
    // new code gets a decision (design/hs-new-code.md): an added file's types unit by its own text taken out, the record of an added file's evaluation and of a new unit's draws, a module's top-level throw read as its outcome; each pair (run green by the pairs section) red under its --break
    ['hs-new-code', scriptRow('runtime', 'hs-new-code', 'an added file\'s types unit is PASS-typed when the head without its own edits emits the head\'s JavaScript in every file that imports it; an added module\'s evaluation and a new unit\'s draws are recorded; a module\'s top-level throw is its outcome; every --break turns its pair red', [path.join(here, 'hs-new-code.mjs'), '--breaks'], lastLine)],
    // (lane m-hard-survivors-unit-budget, design/unit-budget.md) a run of more units than its base budget holds sets its budget once from its deciding units, up to the ceiling --time-budget-max hands; the typed reading's share is of it; the supervisor's deadline is the ceiling; a stopped worker's stop keeps reached, total and the budget
    // (lane m-hard-survivors-both-unresolved, design/both-unresolved.md) a module neither version resolves is the environment's; one only the new version lacks stays refused
    ['both-unresolved', scriptRow('runtime', 'both-unresolved', 'pairs both_unresolved_alias (NEW, the module named), both_unresolved_new_only and both_unresolved_removed (REFUSE, the controls): every check holds', [path.join(here, 'both-unresolved.mjs')], lastLine)],
    // (lane m-hard-survivors-guard-restore, design/guard-host-state.md) the guards put back the host state a stop leaves changed; every host state lean sets is in a table
    ['guard-host-state', scriptRow('runtime', 'guard-host-state', 'a stop inside callerFile\'s window and inside a process.env window leaves the host as before, the next call\'s stack a string; with no stop nothing is put back', [path.join(here, 'guard-host-state.mjs')], lastLine)],
    // (lane m-hard-survivors-read-parity, design/read-parity.md) lean's translation reads, writes and throws as the program does
    ['reach-not-started', scriptRow('runtime', 'reach-not-started', 'a world phase the gate did not start: the gate\'s sentence, no infected count; one that ran with none infected keeps its words', [path.join(here, 'reach-not-started.mjs')], lastLine)],
    ['read-parity', scriptRow('runtime', 'read-parity', 'a table of syntax forms, lean\'s emit of a fact file against the plain emit on a counting stand-in: reads, writes and the thrown text equal per form', [path.join(here, 'read-parity.mjs')], lastLine)],
    // (lane m-hard-survivors-class-identity, design/class-identity.md) the instance test of a class name answers for both realms
    ['same-argument-row', scriptRow('runtime', 'same-argument-row', 'the row keeps lane B\'s count of the inputs drawn, compared and dropped (its key sameArgument), for a function unit and a module unit', [path.join(here, 'same-argument-row.mjs')], lastLine)],
    ['one-argument-decision', scriptRow('runtime', 'one-argument-decision', 'the one-argument decision with stand-in counts: all dropped ASK with the cause, some dropped the number compared in the words, none dropped as before', [path.join(here, 'one-argument-decision.mjs')], lastLine)],
    ['one-argument', scriptRow('runtime', 'one-argument', 'one input is one argument on both sides: an input the two sides cannot be handed alike is dropped on both and counted (bound.sameArgument)', [path.join(here, 'one-argument.mjs')], lastLine)],
    ['builtin-draw', scriptRow('runtime', 'builtin-draw', 'an instance draw of a builtin class is a real value of it, one argument on both sides', [path.join(here, 'builtin-draw.mjs')], lastLine)],
    ['snapshot-brand', scriptRow('runtime', 'snapshot-brand', 'a Map or a Set whose prototype one version reads is no false WITNESS: the snapshot never throws into the program', [path.join(here, 'snapshot-brand.mjs')], lastLine)],
    ['class-identity', scriptRow('runtime', 'class-identity', 'lean\'s context against plain Node: the instance-test columns agree for every value, the other differences are the known ones', [path.join(here, 'class-identity.mjs')], lastLine)],
    ['class-identity-pairs', scriptRow('runtime', 'class-identity-pairs', 'an instanceof test of a caught engine error or a literal array is no false WITNESS, and a real change behind it is one', [path.join(here, 'class-identity-pairs.mjs')], lastLine)],
    ['read-parity-realm', scriptRow('runtime', 'read-parity-realm', 'a non-function called in the unit\'s file and in a helper: the caught error\'s facts and the thrown value agree (member, identifier, uncaught)', [path.join(here, 'read-parity-realm.mjs')], lastLine)],
    ['read-parity-pair', scriptRow('runtime', 'read-parity-pair', 'a call moved into a helper module is no WITNESS of a read; a program that really reads twice stays one', [path.join(here, 'read-parity-pair.mjs')], lastLine)],
    ['host-truth', scriptRow('runtime', 'host-truth', 'a leak made outside a guard is set back to the true value and noted once; a program\'s own hook is kept between its calls and noted as another\'s', [path.join(here, 'host-truth.mjs')], lastLine)],
    ['host-windows', scriptRow('runtime', 'host-windows', 'every host state lean\'s own code sets is in HOST_HELD or HOST_NOT_HELD, no row stale', [path.join(here, 'host-windows.mjs')], lastLine)],
    ['unit-budget', scriptRow('runtime', 'unit-budget', 'pairs unit_budget_many, unit_budget_small, typed_share_many, unit_budget_callers, unit_budget_callers_fit and the injected hang: every check holds', [path.join(here, 'unit-budget.mjs')], lastLine)],
    // (m-hard-ask, design/unit-share.md) the unit share: a first pass of every unit at a share under the floor, then a second pass by files
    // (m-hard-ask, design/handed-out.md) a function the unit hands out, holding a changed line, kept by the program and never called: driven after the run
    // (m-hard-ask, design/drive-boundaries.md) a rendered command's event answers the constants a state it sets is compared with
    ['drive-boundaries', scriptRow('runtime', 'drive-boundaries', 'pair rendered_state_meets: a state set from an event and compared with 3 in another handler: WITNESS; under the switch PASS-bounded', [path.join(here, 'drive-boundaries.mjs')], lastLine)],
    ['drive-boundaries-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'drive-boundaries.mjs'), '--break']); add('runtime', 'drive-boundaries --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').pop()); }],
    ['handed-out', scriptRow('runtime', 'handed-out', 'pairs handed_out_stored, handed_out_subscribe, handed_out_returned: a kept callback with a changed line is driven after the run (WITNESS, via handed-out); the control unchanged', [path.join(here, 'handed-out.mjs')], lastLine)],
    ['handed-out-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'handed-out.mjs'), '--break']); add('runtime', 'handed-out --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').pop()); }],
    ['unit-share', scriptRow('runtime', 'unit-share', 'pairs unit_share_files and unit_share_order: every unit begun; the second pass closes the file of fewest open units first; a first-pass-only same reads ASK', [path.join(here, 'unit-share.mjs')], lastLine)],
    ['unit-share-break', scriptRow('runtime', 'unit-share-break', '--break unit-share turns unit_share_files red', [path.join(here, 'unit-share.mjs'), '--breaks'], lastLine)],
    ['unit-budget-break', scriptRow('runtime', 'unit-budget-break', '--break unit-budget turns unit_budget_many and typed_share_many red; unit-budget-callers turns unit_budget_callers_fit red', [path.join(here, 'unit-budget.mjs'), '--breaks'], lastLine)],
    // (lane m-hard-survivors-unit-budget, design/draws-pass.md) a unit lane B's bound ended runs again, once every unit had its turn, on what the budget left; the cut is injected (a count of turns, never a time)
    ['draws-pass', scriptRow('runtime', 'draws-pass', 'the injected cut of unit a: rule removed it stays cut; with the rule it is decided (one cut) or cut again (two), both passes named; no budget left: no pass, said so; no cut unit: as before', [path.join(here, 'draws-pass.mjs')], lastLine)],
    // edits outside every listed unit (design/hs-edits-outside.md): the module, types and deferred units read by their own hunks, the deferred unit's route; each pair (run green by the pairs section) red under its --break, and w1f-closure's false PASS-typed on a pseudo-unit's own hunks
    ['hs-edits-outside', scriptRow('runtime', 'hs-edits-outside', 'a pseudo-unit is PASS-typed when the head with its own hunks put back emits the head\'s JavaScript in every file its types reach; a class field outside every unit is the deferred unit\'s; every --break turns its pair red', [path.join(here, 'hs-edits-outside.mjs'), '--breaks'], lastLine)],
    // (lane hs-load-rest, design/hs-load-rest.md) a types unit whose hunk another unit's edits share is read by declaration; its --break and w1f-closure turn the pair red
    ['hs-load-rest', scriptRow('runtime', 'hs-load-rest', 'a types unit whose -U0 hunk is shared with another unit\'s edits is PASS-typed when the head with its own declarations put back (its comments blanked) emits the head\'s JavaScript in every file its types reach; a removed unit whose every parent reference lies in a unit with its own row, and that no file of the head names, is covered by those units; every --break turns its pair red', [path.join(here, 'hs-load-rest.mjs'), '--breaks'], lastLine)],
    // a file's text is compiled as the file has it (design/hs-meta-node.md): the loader's import.meta rewrite is a transform of the tree, so a probe's position holds whatever the path's length
    ['hs-meta-node', scriptRow('runtime', 'hs-meta-node', 'pair esm_extension_emit under folders of 61, 62 and 63 characters is a WITNESS; --break meta-as-node (the text rewrite) fails the 62-character folder\'s load', [path.join(here, 'hs-meta-node.mjs')], lastLine)],
    // the typed reading on a large project (lane typed-reuse-gate): SourceFiles reused from the old program, a unit's reading stopped at its first difference; every --break turns its check red
    ['typed-reuse-gate', scriptRow('runtime', 'typed-reuse-gate', 'the typed reading reuses unchanged SourceFiles and stops a unit at its first differing file, its decisions unchanged; every --break turns its check red', [path.join(here, 'typed-reuse-gate.mjs')], lastLine)],
    // the cost of a whole pull request (lane da-speed): each mechanism leaves the decisions as they were and its --break turns its cost check red
    ['da-speed', scriptRow('runtime', 'da-speed', 'a let\'s references are read once per checker; a pull request\'s units run in a pool, two or more lane B workers at once; the decisions unchanged; every --break turns its check red', [path.join(here, 'da-speed.mjs')], lastLine)],
    ['dafny-resource-limit', scriptRow('runtime', 'dafny-resource-limit', 'every dafny verify passes the resource limit; one proof alone and eleven at once: the same verdict and resource count', [path.join(here, 'dafny-resource-limit.mjs')], lastLine)],
    // the branch-guided input search: targets from the diff, the kept inputs, the pairs off and on, determinism (exec/search.mjs, design/w3c-search-inputs.md)
    ['search-inputs', scriptRow('runtime', 'search-inputs', 'the diff mapped to the unit\'s branches; a kept input continued; two pairs PASS-bounded off and WITNESS by search on; byte-equal reruns', [path.join(here, 'search-inputs.mjs')], lastLine)],
    // the method programs of a class unit take a share of the unit's CPU bound, so slow commands leave the draws their bound (exec/programs.mjs, lane w9o); red without the share
    ['programs-share', scriptRow('runtime', 'programs-share', 'the programs stop at their share of the unit\'s CPU bound, a quarter of the bound the parent enforces', [path.join(here, 'programs-share.mjs')], lastLine)],
    // (m-merge-lean, design/target-reach.md, design/parser-coerced.md) the target-reach pairs: every gate kind's pair reaches its
    // target and every control stays unreached saying why; under the break the two coerced-parser pairs stay unreached
    ['target-reach', scriptRow('runtime', 'target-reach', 'every target-reach pair reaches its changed statement, every control stays unreached and says why', [path.join(here, 'target-reach.mjs')], lastLine)],
    ['target-reach-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'target-reach.mjs'), '--break']); add('runtime', 'target-reach --break', 'red without the coerced parser meet', r.status !== 0, (r.stdout + r.stderr).trim().split('\n').pop()); }],
    // (m-merge-lean, design/load-builtin-answers.md) a builtin value call a module makes at load is restated by the written test
    ['load-builtin-answers', scriptRow('runtime', 'load-builtin-answers', 'a builtin value call of the counted table at load is restated before the import; one outside it closes as before; an unread one is not restated; one more call throws', [path.join(here, 'load-builtin-answers.mjs')], lastLine)],
    ['load-builtin-answers-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'load-builtin-answers.mjs'), '--break']); add('runtime', 'load-builtin-answers --break', 'red without the mechanism', r.status !== 0, (r.stdout + r.stderr).trim().split('\n').pop()); }],
    ['programs-share-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'programs-share.mjs'), '--break']); add('runtime', 'programs-share --break', 'red without the mechanism', r.status !== 0, (r.stdout + r.stderr).trim().split('\n')[0]); }],
    // (m-hard-ask, design/own-names.md) lean's own names made one by one function at every site the two sides are compared by
    ['own-names', scriptRow('runtime', 'own-names', 'lean\'s own names (the files each side ran from) are made one by leanNamesOut at every site a compared value is made (a search of exec/, counted), so two identical sides that hand a stack to a call are the same, and a path string of the program\'s own still differs', [path.join(here, 'own-names.mjs')], lastLine)],
    // (m-hard-ask, design/witness-replay.md) a replay that throws names its place; a witness with no input is answered
    ['replay-throw', scriptRow('runtime', 'replay-throw', 'a replay that throws answers with its first frames inside lean (at most 3, 600 characters), and a witness with no input is cannot be replayed, not a throw (counted)', [path.join(here, 'replay-throw.mjs')], lastLine)],
    ['hunk-search-key', scriptRow('runtime', 'hunk-search-key', 'the row says what lean did for a hunk the draws left with no witness: row.hunkSearch', [path.join(here, 'hunk-search-key.mjs')], lastLine)],
    ['revert-marks', scriptRow('runtime', 'revert-marks', 'one emit path for a reversion: a hunk that changes nothing on the walked path gets no witness under either read-parity setting', [path.join(here, 'revert-marks.mjs')], lastLine)],
    ['written-kinds', scriptRow('runtime', 'written-kinds', 'planted changes where nothing was planted: a pass-through, an awaited call, a built collection', [path.join(here, 'written-kinds.mjs')], lastLine)],
    ['unit-route-record', scriptRow('runtime', 'unit-route-record', 'static callable routes', [path.join(here, 'unit-route-record.mjs')], lastLine)],
    ['closed-observation', scriptRow('runtime', 'closed-observation', 'closed-area observed proposals', [path.join(here, 'closed-observation.mjs')], lastLine)],
    ['search-rejections', scriptRow('runtime', 'search-rejections', 'bounded rejection counts', [path.join(here, 'search-rejections.mjs')], lastLine)],
    ['common-domain', scriptRow('runtime', 'common-domain', 'admitted positional arguments', [path.join(here, 'common-domain.mjs')], lastLine)],
    ['separating-examples', scriptRow('runtime', 'separating-examples', 'stable bounded observations', [path.join(here, 'separating-examples.mjs')], lastLine)],
    ['open-units', scriptRow('runtime', 'open-units', 'the measuring selection runs only its named units', [path.join(here, 'open-units.mjs')], lastLine)],
    ['declared-object', scriptRow('runtime', 'declared-object', 'only nonprimitive declarations admit the plain object draw', [path.join(here, 'declared-object.mjs')], lastLine)],
    ['receiver-lineage', scriptRow('runtime', 'receiver-lineage', 'use the declared zero argument constructor of a relative base', [path.join(here, 'receiver-lineage.mjs')], lastLine)],
    ['page-observations', scriptRow('runtime', 'page-observations', 'restate observations of declared page stand-ins', [path.join(here, 'page-observations.mjs')], lastLine)],
    ['guard-record-input', scriptRow('runtime', 'guard-record-input', 'combine record requirements from a guard and a directly called reader', [path.join(here, 'guard-record-input.mjs')], lastLine)],
    ['state-after-write', scriptRow('runtime', 'state-after-write', 'a public observer distinguishes the planted write', [path.join(here, 'state-after-write.mjs')], lastLine)],
    ['load-time-world', scriptRow('runtime', 'load-time-world', 'original load references', [path.join(here, 'load-time-world.mjs')], lastLine)],
    ['load-world-retry', scriptRow('runtime', 'load-world-retry', 'admitted load retry', [path.join(here, 'load-world-retry.mjs')], lastLine)],
    ['callable-route', scriptRow('runtime', 'callable-route', 'observed public calls', [path.join(here, 'callable-route.mjs')], lastLine)],
    ['installed-load-inputs', scriptRow('runtime', 'installed-load-inputs', 'admitted import values', [path.join(here, 'installed-load-inputs.mjs')], lastLine)],
    ['written-confirm', scriptRow('runtime', 'written-confirm', 'a kill is the written text failing: confirmed beside lean count; a thrown message asserted whole', [path.join(here, 'written-confirm.mjs')], lastLine)],
    ['written-none', scriptRow('runtime', 'written-none', 'the written test row says why nothing was killed: no site, budget, survived', [path.join(here, 'written-none.mjs')], lastLine)],
    ['replay-throw-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'replay-throw.mjs'), '--break']); add('runtime', 'replay-throw --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    // (the lead, design/witness-replay.md "A difference that holds at one place") the judge reads the places of a difference
    ['witness-replay-stable', scriptRow('runtime', 'witness-replay-stable', 'a found difference repeats when one place of the two results keeps its pair of values with the clock and the random source moved; a record not given again is recorded again from two fresh runs; a difference the clock or the random source alone makes does not repeat (counted)', [path.join(here, 'witness-replay-stable.mjs')], lastLine)],
    ['witness-replay-stable-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'witness-replay-stable.mjs'), '--break']); add('runtime', 'witness-replay-stable --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    ['sandbox-trust', async (R, add) => { const r = await R.run('node', ['--test', path.join(here, '../exec/sandbox-trust.test.mjs')], { LEAN_BREAK: [process.env.LEAN_BREAK, 'host-code-open'].filter(Boolean).join(',') }); const t = r.stdout + r.stderr; const pass = t.match(/ℹ pass (\d+)/), fail = t.match(/ℹ fail (\d+)/); add('runtime', 'sandbox-trust', 'a project\'s list widens the sandbox only on the operator\'s word; lean\'s own git runs nothing of the checkout (run with LEAN_BREAK=host-code-open on purpose)', r.status === 0, pass ? `${pass[1]} pass, ${fail ? fail[1] : '?'} fail` : t.trim().slice(-160)); }],
    // (m-hard-ask, design/host-closed.md) code under check makes no code from text in lean's realm: a host class's function maker is refused
    ['host-closed', scriptRow('runtime', 'host-closed', 'each entry starts itself closed: a load that reaches for the worker through a host class\'s function maker changes nothing of its own unit or of the next file\'s; the program\'s own eval and function maker and lodash\'s template work as in plain Node (counted)', [path.join(here, 'host-closed.mjs')], lastLine)],
    ['host-closed-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'host-closed.mjs'), '--break']); add('runtime', 'host-closed --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    ['host-closed-sandbox-trust', scriptRow('runtime', 'host-closed-sandbox-trust', 'the default row of sandbox-trust: with a trusted list that allows sh and a write, the reach is refused, nothing starts, nothing is written', [path.join(here, 'host-closed-sandbox.mjs'), '--trust'], lastLine)],
    ['host-closed-sandbox-list', scriptRow('runtime', 'host-closed-sandbox-list', 'the default row of sandbox-list: with no list, the reach is refused, nothing starts, nothing is written', [path.join(here, 'host-closed-sandbox.mjs'), '--list'], lastLine)],
    ['host-closed-sandbox-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'host-closed-sandbox.mjs'), '--trust', '--break']); add('runtime', 'host-closed-sandbox --break', 'red without the mechanism (the reach probe alone: nothing starts)', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    // (m-hard-ask, design/run-settings.md) the run says its settings, and a row made under a test-only name carries a mark
    // (m-hard-ask, design/budget-input.md) every budget stop lean raises in one table; an input both sides stopped at any is skipped and counted
    ['budget-stops', scriptRow('runtime', 'budget-stops', 'every BudgetError message of exec/ is in the table; both sides stopped at a timer loop or a callback overflow on some inputs: those inputs skipped and counted, the others decide (counted)', [path.join(here, 'budget-stops.mjs')], lastLine)],
    ['budget-stops-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'budget-stops.mjs'), '--break']); add('runtime', 'budget-stops --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    // (lane m-catch-deleted-change, design/deleted-place.md) a side that lost lines has the change at the place of the loss: a deleted or added cleanup in a catch before a rethrow is a WITNESS, a cleanup of a local that dies with the throw stays PASS-bounded
    ['deleted-place', scriptRow('runtime', 'deleted-place', 'changedLines gives a side that lost lines a gap and a replacement none; pair deleted_place through pr.mjs: a cleanup deleted from or added to a catch is a WITNESS, a local\'s cleanup stays PASS-bounded, a catch no input enters stays ASK', [path.join(here, 'deleted-place.mjs')], lastLine)],
    ['deleted-place-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'deleted-place.mjs'), '--break']); add('runtime', 'deleted-place --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    // (lane m-catch-deleted-change, design/completing-floor.md) a bounded PASS names the inputs that complete its changed statements (reach.completing) and asks under the floor
    ['replay-retired', scriptRow('runtime', 'replay-retired', 'retire ordinary-equal witnesses and replay retained alternatives', [path.join(here, 'replay-retired.mjs')], lastLine)],
    ['replay-resume', scriptRow('runtime', 'replay-resume', 'resume one unit inside the remaining pull request budget', [path.join(here, 'replay-resume.mjs')], lastLine)],
    ['replay-world-choices', scriptRow('runtime', 'replay-world-choices', 'mount the effective choices of the witnessing fake', [path.join(here, 'replay-world-choices.mjs')], lastLine)],
    ['search-trace', scriptRow('runtime', 'search-trace', 'a measuring aid: with the operator setting the input search keeps its tries on the record', [path.join(here, 'search-trace.mjs')], lastLine)],
    ['list-receivers', scriptRow('runtime', 'list-receivers', 'what a list method with a callback is called on is a list; the names its callback unpacks are members of its elements', [path.join(here, 'list-receivers.mjs')], lastLine)],
    ['diff-steps', scriptRow('runtime', 'diff-steps', 'a try whose two sides differ through another hunk is still a step of the climb', [path.join(here, 'diff-steps.mjs')], lastLine)],
    ['past-reach', scriptRow('runtime', 'past-reach', 'the search goes on past reach, aimed at what reads what the changed statement wrote', [path.join(here, 'past-reach.mjs')], lastLine)],
    ['past-empty', scriptRow('runtime', 'past-empty', 'past reach, a list a later read loops over may be empty', [path.join(here, 'past-empty.mjs')], lastLine)],
    ['clock-boundary', scriptRow('runtime', 'clock-boundary', 'an order compare of a parsed time meets the text at the boundary', [path.join(here, 'clock-boundary.mjs')], lastLine)],
    ['copy-source', scriptRow('runtime', 'copy-source', 'a member absent on a spread copy is a member of what was spread', [path.join(here, 'copy-source.mjs')], lastLine)],
    ['reply-parse-reads', scriptRow('runtime', 'reply-parse-reads', 'a member read on the parse of a reply body is a member of the body text', [path.join(here, 'reply-parse-reads.mjs')], lastLine)],
    ['reply-member-texts', scriptRow('runtime', 'reply-member-texts', 'a member of a reply parse handed to a parser is a text of the body', [path.join(here, 'reply-member-texts.mjs')], lastLine)],
    ['reply-member-kinds', scriptRow('runtime', 'reply-member-kinds', 'an absent member of an untyped reply takes each kind a JSON text holds', [path.join(here, 'reply-member-kinds.mjs')], lastLine)],
    ['diff-steps-asks', scriptRow('runtime', 'diff-steps-asks', 'a differing try that set a reply body whose run read a member the body lacks is a start', [path.join(here, 'diff-steps-asks.mjs')], lastLine)],
    ['truth-receivers', scriptRow('runtime', 'truth-receivers', 'a member a truth test reads on a primitive or a list the world answered makes the answer an object', [path.join(here, 'truth-receivers.mjs')], lastLine)],
    ['truth-answers', scriptRow('runtime', 'truth-answers', 'a member of a handle that a truth test reads and the world answered falsy takes the object kind', [path.join(here, 'truth-answers.mjs')], lastLine)],
    ['truth-guards', scriptRow('runtime', 'truth-guards', 'a truth test whose guarded code holds no changed line gives no object kind', [path.join(here, 'truth-guards.mjs')], lastLine)],
    ['truth-read-steps', scriptRow('runtime', 'truth-read-steps', 'a truth test the run reads for the first time is a read step', [path.join(here, 'truth-read-steps.mjs')], lastLine)],
    ['truth-writer-changes', scriptRow('runtime', 'truth-writer-changes', 'the writer search offers the changes the truth hook noted', [path.join(here, 'truth-writer-changes.mjs')], lastLine)],
    ['truth-falsy', scriptRow('runtime', 'truth-falsy', 'a member a truth test read truthy takes a falsy answer', [path.join(here, 'truth-falsy.mjs')], lastLine)],
    ['read-steps-any', scriptRow('runtime', 'read-steps-any', 'a try that is no meet change and whose run reads a site its entry never read is a step of the writer search', [path.join(here, 'read-steps-any.mjs')], lastLine)],
    ['kind-placed', scriptRow('runtime', 'kind-placed', 'a kind set whose run compares a member of the object it made is a step', [path.join(here, 'kind-placed.mjs')], lastLine)],
    ['used-lists', scriptRow('runtime', 'used-lists', 'past reach, the list a later loop reads is moved, with the later lookup\'s join in one input', [path.join(here, 'used-lists.mjs')], lastLine)],
    ['new-difference-cause', scriptRow('runtime', 'new-difference-cause', 'a new difference on an input that ran an open hunk names its causes', [path.join(here, 'new-difference-cause.mjs')], lastLine)],
    ['tparam-answers-held', scriptRow('runtime', 'tparam-answers-held', 'a call place names the answer of a generic method of a value the unit holds', [path.join(here, 'tparam-answers-held.mjs')], lastLine)],
    ['method-kinds', scriptRow('runtime', 'method-kinds', 'a method only one primitive kind has names the kind of its receiver', [path.join(here, 'method-kinds.mjs')], lastLine)],
    ['reply-places', scriptRow('runtime', 'reply-places', 'the type guard of the re-draw reads the place of a reply', [path.join(here, 'reply-places.mjs')], lastLine)],
    ['stable-member-reads', scriptRow('runtime', 'stable-member-reads', 'a raised loop bound over a typed array the unit built is proved equal, naming stable member reads only when the proof used them', [path.join(here, 'stable-member-reads.mjs')], lastLine)],
    ['render-program-class', scriptRow('runtime', 'render-program-class', 'an object of a class of the program is read whole, its tag named', [path.join(here, 'render-program-class.mjs')], lastLine)],
    ['idle-climb-own', scriptRow('runtime', 'idle-climb-own', 'a change marked climb is climbed once, idle or not', [path.join(here, 'idle-climb-own.mjs')], lastLine)],
    ['creation-gates', scriptRow('runtime', 'creation-gates', 'the gates on the way to a callback, a coerced read and an absent key lead the search into the callback', [path.join(here, 'creation-gates.mjs')], lastLine)],
    ['load-coerced-names', scriptRow('runtime', 'load-coerced-names', 'a package member the load coerced is a name its stand-in states: the test file loads under the runner model', [path.join(here, 'load-coerced-names.mjs')], lastLine)],
    ['arm-steps', scriptRow('runtime', 'arm-steps', 'a try that left a target arm its entry ran is no step: the search stays in the branch of the changed statement', [path.join(here, 'arm-steps.mjs')], lastLine)],
    ['arm-steps-meets', scriptRow('runtime', 'arm-steps-meets', 'arm-steps refuses a meet that left the arm, never an unblock or a climb whose answer the arm\'s guard reads', [path.join(here, 'arm-steps-meets.mjs')], lastLine)],
    ['typed-member-places', scriptRow('runtime', 'typed-member-places', 'a member of the world answer of an imported function has a place: a gate on it takes a change', [path.join(here, 'typed-member-places.mjs')], lastLine)],
    ['script-runtime-global', scriptRow('runtime', 'script-runtime-global', 'a script for another runtime gets a test that states its global and asserts its console line', [path.join(here, 'script-runtime-global.mjs')], lastLine)],
    ['unread-install', scriptRow('runtime', 'unread-install', 'at a checkout with no install, a declared package the load held is mocked in the written test', [path.join(here, 'unread-install.mjs')], lastLine)],
    ['skip-steps', scriptRow('runtime', 'skip-steps', 'a try skipped for its outcome is still a step', [path.join(here, 'skip-steps.mjs')], lastLine)],
    ['redraw-own-fields', scriptRow('runtime', 'redraw-own-fields', 'a re-drawn instance is restated by its own fields and a round that changes no text ends the re-draw', [path.join(here, 'redraw-own-fields.mjs')], lastLine)],
    ['host-output', scriptRow('runtime', 'host-output', 'a write to the host output is no request of the world and taints no later test', [path.join(here, 'host-output.mjs')], lastLine)],
    ['own-acts', scriptRow('runtime', 'own-acts', 'the own set-up of a written test is its act, not a request of the world', [path.join(here, 'own-acts.mjs')], lastLine)],
    ['ctor-moves', scriptRow('runtime', 'ctor-moves', 'the constructor arguments of a constructed receiver are places of the search of its member', [path.join(here, 'ctor-moves.mjs')], lastLine)],
    ['omitted-defaults', scriptRow('runtime', 'omitted-defaults', 'a changed default is searched with its argument left out', [path.join(here, 'omitted-defaults.mjs')], lastLine)],
    ['quiet-pending', scriptRow('runtime', 'quiet-pending', 'a promise nothing settles is an outcome on the pair path', [path.join(here, 'quiet-pending.mjs')], lastLine)],
    ['drive-draws-answered', scriptRow('runtime', 'drive-draws-answered', 'a member drawn through a drive\'s argument is an answer the search changes', [path.join(here, 'drive-draws-answered.mjs')], lastLine)],
    ['drive-throw-unblock', scriptRow('runtime', 'drive-throw-unblock', 'a drive\'s throw gives the search its unblock moves', [path.join(here, 'drive-throw-unblock.mjs')], lastLine)],
    ['held-values', scriptRow('runtime', 'held-values', 'the value the receiver\'s collection was made to hold is restated, and the test holds the one object in both places', [path.join(here, 'held-values.mjs')], lastLine)],
    ['spied-answers', scriptRow('runtime', 'spied-answers', 'a spied callback\'s handle answer is restated as a literal the spy returns', [path.join(here, 'spied-answers.mjs')], lastLine)],
    ['bound-receivers', scriptRow('runtime', 'bound-receivers', 'a lookup bound to a name a method is called on answers an object', [path.join(here, 'bound-receivers.mjs')], lastLine)],
    ['redraw-open-places', scriptRow('runtime', 'redraw-open-places', 'the re-draw admits a literal where no declaration constrains its place', [path.join(here, 'redraw-open-places.mjs')], lastLine)],
    ['workspace-closure', scriptRow('runtime', 'workspace-closure', 'a workspace member whose closure is the repository\'s own code loads as code', [path.join(here, 'workspace-closure.mjs')], lastLine)],
    ['survivor-clock-meets', scriptRow('runtime', 'survivor-clock-meets', 'a world number met with the clock\'s reading is a survivor search move, so a conversion of the time left tells the versions apart', [path.join(here, 'survivor-clock-meets.mjs')], lastLine)],
    ['replay-armed', scriptRow('runtime', 'replay-armed', 'a mutant\'s replay draws as its case\'s run drew (armed), so a change the case cannot tell is no kill', [path.join(here, 'replay-armed.mjs')], lastLine)],
    ['member-holds-stated', scriptRow('runtime', 'member-holds-stated', 'the written test states what the collection of the receiver was made to hold', [path.join(here, 'member-holds-stated.mjs')], lastLine)],
    ['held-refs', scriptRow('runtime', 'held-refs', 'two places the search made one object are one object in the written test', [path.join(here, 'held-refs.mjs')], lastLine)],
    ['answer-holds', scriptRow('runtime', 'answer-holds', 'a looked-up plain object the world answered is named by its place', [path.join(here, 'answer-holds.mjs')], lastLine)],
    ['bound-numbers', scriptRow('runtime', 'bound-numbers', 'an order compare of a handle with a number is separated', [path.join(here, 'bound-numbers.mjs')], lastLine)],
    ['failure-place', scriptRow('runtime', 'failure-place', 'a failure of the test writer names its place', [path.join(here, 'failure-place.mjs')], lastLine)],
    ['primitive-receivers', scriptRow('runtime', 'primitive-receivers', 'a member compared on a primitive the world answered makes the answer a record', [path.join(here, 'primitive-receivers.mjs')], lastLine)],
    ['absent-bounds', scriptRow('runtime', 'absent-bounds', 'the absent side of an order compare is met by its boundary', [path.join(here, 'absent-bounds.mjs')], lastLine)],
    ['stage-cpu', scriptRow('runtime', 'stage-cpu', 'the measuring aid records a new unit\'s CPU by stage', [path.join(here, 'stage-cpu.mjs')], lastLine)],
    ['handed-drives', scriptRow('runtime', 'handed-drives', 'a function the unit handed the world is no drive the test must restate', [path.join(here, 'handed-drives.mjs')], lastLine)],
    ['new-unit-read-steps', scriptRow('runtime', 'new-unit-read-steps', 'a new unit\'s search keeps a step that first reads a compared site', [path.join(here, 'new-unit-read-steps.mjs')], lastLine)],
    ['reobserved-reach', scriptRow('runtime', 'reobserved-reach', 'the statements only a dropped case completed are searched again', [path.join(here, 'reobserved-reach.mjs')], lastLine)],
    ['handed-instances', scriptRow('runtime', 'handed-instances', 'a callback handed an object of the unit own making is still a spy', [path.join(here, 'handed-instances.mjs')], lastLine)],
    ['parser-input-texts', scriptRow('runtime', 'parser-input-texts', 'a plain string a built-in parser throws on is met by its value', [path.join(here, 'parser-input-texts.mjs')], lastLine)],
    ['text-leaves', scriptRow('runtime', 'text-leaves', 'a member the unit or a callee reads as a text takes the unit own texts', [path.join(here, 'text-leaves.mjs')], lastLine)],
    ['common-world', scriptRow('runtime', 'common-world', 'one world for the two sides of an input: the first asker draws, the other side takes it', [path.join(here, 'common-world.mjs')], lastLine)],
    ['cpu-cut-inputs', scriptRow('runtime', 'cpu-cut-inputs', 'read input cost and size from the existing processor-cut record', [path.join(here, 'cpu-cut-inputs.mjs')], lastLine)],
    ['replay-history-stop', scriptRow('runtime', 'replay-history-stop', 'keep the completed comparison when history stops', [path.join(here, 'replay-history-stop.mjs')], lastLine)],
    ['replay-key-order', scriptRow('runtime', 'replay-key-order', 'compare the recorded key order', [path.join(here, 'replay-key-order.mjs')], lastLine)],
    ['replay-draw-history', scriptRow('runtime', 'replay-draw-history', 'replay the original prefix after an equal early fault', [path.join(here, 'replay-draw-history.mjs')], lastLine)],
    ['replay-nonrepeat-detail', scriptRow('runtime', 'replay-nonrepeat-detail', 'bounded observations from a nonrepeating exact replay', [path.join(here, 'replay-nonrepeat-detail.mjs')], lastLine)],
    ['clock-timeline', scriptRow('runtime', 'clock-timeline', 'the seed and fired timers drive one observable timeline', [path.join(here, 'clock-timeline.mjs')], lastLine)],
    ['timeout-detail', scriptRow('runtime', 'timeout-detail', 'record the bound and phase of a side cut on input zero', [path.join(here, 'timeout-detail.mjs')], lastLine)],
    ['written-score', scriptRow('runtime', 'written-score', 'distinguish a timed-out written test score from caught none', [path.join(here, 'written-score.mjs')], lastLine)],
    ['reach-target-record', scriptRow('runtime', 'reach-target-record', 'retain each changed statement and its observed obstacle', [path.join(here, 'reach-target-record.mjs')], lastLine)],
    ['aim-floor', scriptRow('runtime', 'aim-floor', 'aim at a statement below its completing floor', [path.join(here, 'aim-floor.mjs')], lastLine)],
    ['completing-floor', scriptRow('runtime', 'completing-floor', 'pair completing_floor through pr.mjs: one completing input reads ASK "compared on 1 input(s) that reach the change", thirty stay PASS-bounded; LEAN_COMPLETING_FLOOR=0 leaves the count and no floor; the floor is the smaller of the setting and the inputs drawn', [path.join(here, 'completing-floor.mjs')], lastLine)],
    ['completing-floor-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'completing-floor.mjs'), '--break']); add('runtime', 'completing-floor --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    // (lane m-catch-deleted-change, design/same-keys.md) every bounded PASS says its clock cuts and its K, or why it has none, module units included
    ['same-keys', scriptRow('runtime', 'same-keys', 'sameKeys on rows (no record: words; a module unit: its K from the module evaluations; a typed pass left alone); pair same_keys through pr.mjs: module and named unit, clockCuts and K; the draws-only bounded PASS keeps the draws\' counts beside the kill', [path.join(here, 'same-keys.mjs')], lastLine)],
    ['same-keys-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'same-keys.mjs'), '--break']); add('runtime', 'same-keys --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    // (lane m-catch-deleted-change, design/module-statement-count.md) a module unit's changed statements carry the compared loads that completed them; a statement no load completed opens the row with its why
    ['module-statement-count', scriptRow('runtime', 'module-statement-count', 'six pairs through pr.mjs: a branch some loads take passes with its count, a branch none takes and a statement after a shared load failure are ASK with their why, one load is under the floor, a change before or at the failing statement passes; reach.statements holds the loads', [path.join(here, 'module-statement-count.mjs')], lastLine)],
    ['module-statement-count-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'module-statement-count.mjs'), '--break']); add('runtime', 'module-statement-count --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    // (m-hard-ask, design/realm-guard.md) a unit whose run changes a builtin of lean's own realm reads ASK; the same additions on both sides keep the verdict
    ['realm-guard', scriptRow('runtime', 'realm-guard', 'a polyfill on one side, a freeze, a replaced builtin method: ASK host-realm-changed naming the member; the same additions on both sides: the verdict kept with the key; the context\'s own prototypes, a read, no change: no key (counted)', [path.join(here, 'realm-guard.mjs')], lastLine)],
    ['realm-guard-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'realm-guard.mjs'), '--break']); add('runtime', 'realm-guard --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    // (m-hard-ask, design/run-settings.md) exec/env-names.json names every environment name lean reads, with its class
    ['env-names', scriptRow('runtime', 'env-names', 'exec/env-names.json names every environment name lean\'s code reads, each with a class, and no name no code reads (counted by a search)', [path.join(here, 'env-names.mjs')], lastLine)],
    ['env-names-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'env-names.mjs'), '--break']); add('runtime', 'env-names --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    ['run-settings', scriptRow('runtime', 'run-settings', 'pr.mjs and check.mjs name the switches, the test-only names and the operator settings read at the process start; a row made under a test-only name or an open host realm carries settingsMark (counted)', [path.join(here, 'run-settings.mjs')], lastLine)],
    ['run-settings-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'run-settings.mjs'), '--break']); add('runtime', 'run-settings --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    ['own-names-key', scriptRow('runtime', 'own-names-key', 'the fetch fake\'s request key reads lean\'s own names made one: with the roots lane B sets, two bodies that differ only by the side files\' names are one key, a path of the program\'s own two (counted)', [path.join(here, 'own-names-key.mjs')], lastLine)],
    ['own-names-key-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'own-names-key.mjs'), '--break']); add('runtime', 'own-names-key --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    ['own-names-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'own-names.mjs'), '--break']); add('runtime', 'own-names --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    // (m-hard-ask, design/clock-cuts.md) the module unit's row keeps its clock cuts too
    ['clock-cuts-module', scriptRow('runtime', 'clock-cuts-module', 'a module unit\'s row keeps every input a clock cut, its side and bound, and the inputs completed on both sides, read by an injected cut (a count)', [path.join(here, 'clock-cuts-module.mjs')], lastLine)],
    ['clock-cuts-module-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'clock-cuts-module.mjs'), '--break']); add('runtime', 'clock-cuts-module --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    ['clock-cuts-injected', scriptRow('runtime', 'clock-cuts-injected', 'the row keeps every input a clock cut, its place, side and bound, the inputs completed on both sides, a new unit\'s draws too, read by an injected cut (a count)', [path.join(here, 'clock-cuts-injected.mjs')], lastLine)],
    ['clock-cuts-injected-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'clock-cuts-injected.mjs'), '--break']); add('runtime', 'clock-cuts-injected --break', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    ['held-witness-first', scriptRow('runtime', 'held-witness-first', 'the first witness is held at once and controlled before more draws; a kill during its control reads ASK with heldWitness', [path.join(here, 'held-witness-first.mjs')], lastLine)],
    ['timing-reused', scriptRow('runtime', 'timing-reused', 'a row reused from the cache carries this run\'s lap, marked reused', [path.join(here, 'timing-reused.mjs')], lastLine)],
    ['phase-seconds', scriptRow('runtime', 'phase-seconds', 'the processor seconds per phase reach the row and the report, never the certificate: two runs of one pair give byte-equal certificates but for timing', [path.join(here, 'phase-seconds.mjs')], lastLine)],
    ['draws-cut', scriptRow('runtime', 'draws-cut', 'a cut during lane B\'s draws keeps the inputs both sides completed (bound.drawsCut) and says so', [path.join(here, 'draws-cut.mjs')], lastLine)],
    ['phase-keeps', scriptRow('runtime', 'phase-keeps', 'a later phase never costs the draws their result: the world phase held to what is left of the bound, the draws\' bounded PASS kept (draws only) at a kill past the draws, withdrawn when a later run differs', [path.join(here, 'phase-keeps.mjs')], lastLine)],
    ['phase-keeps-world-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'phase-keeps.mjs'), '--break=phase-keeps-world']); add('runtime', 'phase-keeps --break=phase-keeps-world', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    ['phase-keeps-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'phase-keeps.mjs'), '--break=phase-keeps']); add('runtime', 'phase-keeps --break=phase-keeps', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    ['phase-keeps-withdraw-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'phase-keeps.mjs'), '--break=phase-keeps-withdraw']); add('runtime', 'phase-keeps --break=phase-keeps-withdraw', 'red without the mechanism', r.status === 1, (r.stdout + r.stderr).trim().split('\n').filter((l) => l.startsWith('FAIL')).join(' | ').slice(0, 300)); }],
    ['gen-invariants', scriptRow('runtime', 'gen-invariants', 'the input generator keeps its stated invariants over seeds 1 to 20', [path.join(here, '../exec/gen.test.mjs')], lastLine)],
    // the enumerated small heaps draw every slot within the suite's 30 inputs, the absent value of a nullable item or key, and a Map's record values from the pool (exec/korat.mjs, heap-stage5.md 16c)
    ['korat-order', scriptRow('runtime', 'korat-order', 'every slot within 30 enumerated heaps; a nullable item or key draws null; a Map\'s record values pooled', [path.join(here, '../exec/korat.test.mjs')], lastLine)],
    // one bound for a new unit's child and for the file's child that runs every unit of a file, once per unit (exec/new-unit.mjs newUnitSeconds, newFileSeconds)
    ['new-unit-bounds', scriptRow('runtime', 'new-unit-bounds', 'a new unit\'s bound from n, ms and the search share; a file\'s child gets it once per unit, never a fixed 300 s', [path.join(here, '../exec/new-unit.test.mjs')], lastLine)],
    ['no-silent-exit', scriptRow('runtime', 'no-silent-exit', 'ASK on a drained loop or a budget stop; verdicts on wide, nested and aliased inputs', [path.join(here, 'no-silent-exit.mjs')], lastLine)],
    // an importer's error outside a unit run exits 1; pr.mjs without git history names lean unknown
    ['no-silent-exit-importers', scriptRow('runtime', 'no-silent-exit-importers', 'exit 1 outside a unit run; late error recorded inside; pr.mjs lean unknown', [path.join(here, 'no-silent-exit-importers.mjs')], lastLine)],
    ['lowering-cache', scriptRow('runtime', 'lowering-cache', 'shared file analyses and content/source-keyed lowering', [path.join(here, 'lowering-cache.mjs')], (r) => (r.stdout + r.stderr).trim())],
    // the admission contract: a reading withdrawn by name is refused alike by the lint, the translator and the record, and proves nothing (design/admission-contract.md)
    // a unit no parent holds is read against its declaration (design/w1h-new-units.md): each w1h pair goes red with each of
    // its mechanisms switched off (LEAN_BREAK), and pr.mjs reads an added file's units and its added test
    ['w1h-breaks', scriptRow('runtime', 'w1h-breaks', 'every w1h pair goes red with each of its mechanisms switched off', [path.join(here, 'w1h-new-units.mjs'), '--break'], lastLine)],
    // (lane w9ct, design/w9ct-behaviour-records.md) one behaviour record per unit per version: its gaps named in both paths; each pair red under its breaks
    // (lane hs-unit-cost, design/hs-unit-cost.md) the search's stops stated in evidence: no turn on completed changed code, no search past every hunk's witness; each red under its break
    ['hs-unit-cost', scriptRow('runtime', 'hs-unit-cost', 'no turn once every changed statement is completed, no search past a witness once every hunk holds one, a turn still finds an unreached statement\'s witness; each check red under its break', [path.join(here, 'hs-unit-cost.mjs')], lastLine)],
    ['w9ct-behaviour-records', scriptRow('runtime', 'w9ct-behaviour-records', 'the behaviour record names the statements no input completes, the unseparated lines and the agreeing inputs; every pair green', [path.join(here, 'w9ct-behaviour-records.mjs')], lastLine)],
    ['w9ct-breaks', scriptRow('runtime', 'w9ct-breaks', 'every w9ct pair goes red with each of its mechanisms switched off', [path.join(here, 'w9ct-behaviour-records.mjs'), '--break'], lastLine)],
    ['w1h-pr-new-file', scriptRow('runtime', 'w1h-pr-new-file', 'an added file\'s units are NEW with their records; its added test is run; the report shows them', [path.join(here, 'w1h-new-units.mjs'), '--pr'], lastLine)],
    // each w1e pair run with its mechanism switched off (LEAN_BREAK) goes red: an admitting mechanism leaves a proved row
    // unproved, a keying mechanism lets a change outside the construct be proved falsely (design/w1e-opaque-this-globals.md)
    ['w1e-breaks', scriptRow('runtime', 'w1e-breaks', 'every w1e pair goes red with each of its mechanisms switched off', [path.join(here, 'w1e-opaque-this-globals.mjs'), '--break'], lastLine)],
    ['withdrawal', scriptRow('runtime', 'withdrawal', 'a withdrawn reading refused identically; no proof; every decision site catalogued', [path.join(here, 'withdrawal.mjs')], lastLine)],
    ['translator-crashes', scriptRow('runtime', 'translator-crashes', 'node shapes read without translator crashes', [path.join(here, 'translator-crashes.mjs')], (r) => `exit ${r.status}: ${r.stdout.trim()}`, { echoStderr: true })],
    // a module literal's member is named by the path code reaches it by; a same-named class keeps its own units (design/exported-units.md)
    ['unit-listing', scriptRow('runtime', 'unit-listing', 'a class and an exports-property literal sharing a name list two units, each refusal attributed to its own', [path.join(here, 'unit-listing.mjs')], lastLine)],
    // lane B's child reads the node_modules folders module resolution visits, a link out of the tree included (exec/run.mjs workerReads; design/microtask-worker.md)
    // --list prints the setup rows without running a pair or a section: an unset link variable is one red row naming its pairs (tests/suite-list.mjs; lane m-hard-ask-component-setting)
    ['suite-list', scriptRow('runtime', 'suite-list', 'run.mjs --list names an unset link variable once, with its pairs, and not when it names a folder', [path.join(here, 'suite-list.mjs')], lastLine)],
    ['linked-dependencies', scriptRow('runtime', 'linked-dependencies', 'a declaration behind a node_modules link out of the tree reaches the lane B child', [path.join(here, 'linked-dependencies.mjs')], lastLine)],
    // a finite exploration where every handler fire threw one same error on both sides is ASK naming it, never PASS-decided (exec/finite.mjs; design/microtask-worker.md)
    ['same-error', scriptRow('runtime', 'same-error', 'a component whose every handler threw the same sandbox error is ASK, not PASS-decided', [path.join(here, 'same-error.mjs')], lastLine)],
    // the converter: a dry run writes no source file even when killed mid-round; census.mjs answers --help; a forEach rewrite is refused when the list's type rests on an assertion (converter lane, 2026-10-30)
    ['convert-dry-run-kill', scriptRow('runtime', 'convert-dry-run-kill', 'a converter dry run killed mid-round leaves the tree byte-identical', [path.join(here, 'convert_dry_run_kill.mjs')], lastLine)],
    ['census-usage', scriptRow('runtime', 'census-usage', 'census.mjs prints usage on --help (exit 0) and on no arguments (exit 2)', [path.join(here, 'census_usage.mjs')], lastLine)],
    // a census refusal example carries the finding's message, the form the rule refused (types inventory lane, 2026-10-30)
    // an incomplete census (its walk killed, or ended early with exit 0) exits non-zero, names the files not walked and writes partial: true (design/2026-10-31-census-partial.md)
    ['census-partial', scriptRow('runtime', 'census-partial', 'a census whose walk is killed or ends early exits non-zero, names the files not walked, and writes partial: true with their count', [path.join(here, 'census_partial.mjs')], lastLine)],
    ['census-example-message',scriptRow('runtime', 'census-example-message', 'each refusal example carries its finding\'s message', [path.join(here, 'census_example_message.mjs')], lastLine)],
    // a unit refused only on a value whose type does not resolve is environment-blocked, named by the symbol and its import; one refused on resolved types keeps its reading (census-environment lane, 2026-10-31)
    ['census-environment', scriptRow('runtime', 'census-environment', 'a refusal judged on an unresolved import is environment, one on resolved types keeps its reading', [path.join(here, 'census_environment.mjs')], lastLine)],
    // census --callees: a unit refused only on an unmodelled outside call counts once under that callee; a refusal judging a larger value names no call; a library row's callee is modelled (w2a-callee-census lane, 2026-11-01)
    ['census-callees', scriptRow('runtime', 'census-callees', 'a unit whose every refusal names an unmodelled outside call counts once under it, in a known table', [path.join(here, 'census_callees.mjs')], lastLine)],
    // a const second name of a parameter's instance of a class of this file is carried by the value reading: a write through either rebinds the other; a pair it cannot carry stays refused (conformance-causeof-spill lane, 2026-10-31)
    ['carried-alias', scriptRow('runtime', 'carried-alias', 'a write through a carried second name of a parameter rebinds the other name, in a loop too; handed, rebound or closed over, it is refused', [path.join(here, 'carried-alias.mjs')], lastLine)],
    // the identity reading (design/model-identity.md): the value reading decides an identity test of two objects from the operands' origins, an undecided one is the uninterpreted test the guard withholds, and the conformance bridge reads one object at two places of a written input as outside the value reading's domain; red under LEAN_BREAK=model-identity (lane w9de, 2026-11-05)
    ['model-identity', scriptRow('runtime', 'model-identity', 'an identity test reads origins, never contents; a shared written input is outside the value reading', [path.join(here, 'model-identity.mjs')], lastLine)],
    ['model-identity-break', async (R, add) => { const r = await R.run('node', [path.join(here, 'model-identity.mjs'), '--break']); add('runtime', 'model-identity --break', 'red without the mechanism', r.status !== 0, (r.stdout + r.stderr).trim().split('\n').pop()); }],
    // the project's sandbox list, .gate/sandbox.json of the parent commit, holds lane B's reads, writes, programs and packages; every refusal is a certificate row (exec/sandbox-list.mjs, lane lean-allow-list, 2026-10-31)
    // the web fakes' protocols (exec/fakes/web/web.test.mjs, design/w2c-web-fakes.md): every test passes with the fakes, and every one fails under LEAN_FAKES=recording (the break: the fakes off), so no test passes without the mechanism it tests
    ['web-fakes', async (R, add) => { const count = (r) => { const t = r.stdout + r.stderr; return { pass: Number(t.match(/ℹ pass (\d+)/)?.[1] ?? NaN), fail: Number(t.match(/ℹ fail (\d+)/)?.[1] ?? NaN) }; }; const file = path.join(here, '../exec/fakes/web/web.test.mjs'); const on = count(await R.run('node', ['--test', file])), off = count(await R.run('node', ['--test', file], { LEAN_FAKES: 'recording' })); add('runtime', 'web-fakes', 'each web fake keeps its protocol (fetch keyed by request, storage a record, the virtual-clock abort, platform objects rendered by their state); every test fails with the fakes off', on.pass > 0 && on.fail === 0 && off.pass === 0 && off.fail === on.pass, `${on.pass} pass, ${on.fail} fail; under LEAN_FAKES=recording ${off.pass} pass, ${off.fail} fail`); }],
    // (m-hard-ask, design/host-closed.md) the sandbox tests' units leave the context through Buffer's function maker to test the
    // permission model behind it: they run with the host realm open on purpose (LEAN_BREAK=host-code-open), their
    // expectations unchanged; host-closed-sandbox-* are their rows under the default (the reach refused)
    ['sandbox-list', async (R, add) => { const r = await R.run('node', ['--test', path.join(here, '../exec/sandbox-list.test.mjs')], { LEAN_BREAK: [process.env.LEAN_BREAK, 'host-code-open'].filter(Boolean).join(',') }); const t = r.stdout + r.stderr; const pass = t.match(/ℹ pass (\d+)/), fail = t.match(/ℹ fail (\d+)/); add('runtime', 'sandbox-list', 'the list of the parent commit allows and refuses reads, writes, programs and packages, each refusal a certificate row; absent, today\'s sandbox (run with LEAN_BREAK=host-code-open on purpose)', r.status === 0, pass ? `${pass[1]} pass, ${fail ? fail[1] : '?'} fail` : t.trim().slice(-160)); }],
    // the solver's counterexample read and carried by value (solve/counterexample.mjs, design/w3a-counterexample.md): the parts that need no solver
    ['counterexample-reading', async (R, add) => { const r = await R.run('node', ['--test', path.join(here, 'counterexample.test.mjs')]); const t = r.stdout + r.stderr; const pass = t.match(/ℹ pass (\d+)/), fail = t.match(/ℹ fail (\d+)/); add('runtime', 'counterexample-reading', "Dafny's counterexample text read into the unit's values, the elements read after the reads, the input by value round-tripped", r.status === 0, pass ? `${pass[1]} pass, ${fail ? fail[1] : '?'} fail` : t.trim().slice(-160)); }],
    ['refusal-path-space', scriptRow('runtime', 'refusal-path-space', 'a translator refusal in a path with a space keeps its rule', [path.join(here, 'refusal-path-space.mjs')], lastLine)],
    ['convert-async-foreach', scriptRow('runtime', 'convert-async-foreach', 'a forEach over a list whose array type rests on a cast is listed, never rewritten', [path.join(here, 'convert_async_foreach.mjs')], lastLine)],
    // the mutation family's transforms: the advice table names each transform; each guard refuses its near shape, whose unguarded rewrite is a WITNESS (w4a, 2026-11-01)
    ['convert-mutation', scriptRow('runtime', 'convert-mutation', 'closure-counter, hoist-update, rebuild-by-spread, param-copy, explicit-return: each guard refuses its near shape, whose unguarded rewrite is a WITNESS (the fixtures run in the convert section)', [path.join(here, 'convert_mutation.mjs'), '--no-fixtures'], lastLine)],
    // a proof under a declared fact (a @sealed receiver) names it in the certificate (design/conformance-readings.md)
    // a proof under a callee fact lane B's record confirms names it; a fact lane B saw broken is never read (callee-facts.mjs, design/w8e-callee-facts.md)
    ['callee-fact', scriptRow('runtime', 'callee-fact', 'tags PASS-proved under the confirmed fact "isPlainObject writes none of its arguments", named in lanes.A.assumptions; tagsWriter WITNESS; sameWriter not proved, lane A refused read-after-call (isTagged writes)', [path.join(here, 'callee-fact.mjs')], lastLine)],
    ['sealed-assumption', scriptRow('runtime', 'sealed-assumption', 'a proof under a @sealed receiver names the assumption in the certificate and its reason', [path.join(here, 'sealed-assumption.mjs')], lastLine)],
    // the certificate records the seconds of each lane that ran, a lane that did not run absent (check.mjs certificate.timing)
    ['certificate-timing', scriptRow('runtime', 'certificate-timing', 'certificate.timing holds positive seconds per lane that ran on numbers::average, readme_ledger::applyAll and component::Counter', [path.join(here, 'certificate-timing.mjs')], lastLine)],
    // the step cache keys a Dafny input with every file it includes: a changed .pre.dfy prelude reruns the theorem step (stepcache.mjs withIncludes)
    ['step-cache-includes', scriptRow('runtime', 'step-cache-includes', 'a step reading a .dfy reruns when a file it includes changes, transitively', [path.join(here, 'step-cache-includes.mjs')], lastLine)],
    // the pin: tests/run.mjs refuses and pr.mjs warns on a Z3 other than 4.12.1 or an LC_ALL other than en_US.UTF-8 or C.UTF-8 (solve/pin.mjs)
    ['pin', scriptRow('runtime', 'pin', 'tests/run.mjs refuses and pr.mjs warns off the pin: Z3 4.12.1, LC_ALL en_US.UTF-8 or C.UTF-8', [path.join(here, 'pin.mjs')], lastLine)],
    ['indexed-draw', scriptRow('runtime', 'indexed-draw', 'preserves the existing indexed entries', [path.join(here, 'indexed-draw.mjs')], lastLine)],
    ['z3-pinned', scriptRow('runtime', 'z3-pinned', 'the doubles reading and Dafny run the one Z3 the certificate names (solve/z3.mjs), by default and under LEAN_Z3', [path.join(here, 'z3-pinned.mjs')], lastLine)],
    // one entry point: bin/lean check | lint | pr | census, arguments and exit codes passed through; the README quickstart through it
    ['bin-lean', scriptRow('runtime', 'bin-lean', 'bin/lean check reproduces the README quickstart; lint, pr and census dispatched with their exit codes', [path.join(here, 'bin-lean.mjs')], lastLine)],
    // (lane m-merge-lean, the lead's word of 22 Nov) the suite starts every test file of lean or names it
    // (tests/suite-whole.mjs): each file of tests/suite-files.mjs JOINED alone, green by its exit 0; each EXPECTED_RED
    // file alone, green while it is red by its finding (tests/suite-table.json `expected`), red when it turns green
    // a red row names its check: the file's first 3 FAIL (or ✖) lines, 200 characters each, beside its last line
    ...JOINED.map((rel) => [`file ${rel}`, scriptRow('runtime', `file ${rel}`, 'a test file of lean, run alone: exit 0 (tests/suite-files.mjs)', [path.join(here, '..', rel)], (r) => r.status === 0 ? lastLine(r) : [...`${r.stdout}\n${r.stderr}`.split('\n').filter((l) => /^\s*(FAIL|✖|not ok)\b/.test(l)).slice(0, 3).map((l) => l.trim().slice(0, 200)), lastLine(r)].join(' || '))]),
    ...EXPECTED_RED.map((rel) => [`expected-red ${rel}`, async (R, add) => {
      const e = SUITE_TABLE.expected?.[rel] ?? {}, r = await R.run('node', [path.join(here, '..', rel)]);
      add('expected-red', rel, `red by its finding (since ${e.since}): ${String(e.finding ?? '').slice(0, 120)}`, r.status !== 0, r.status !== 0 ? `red as expected: ${lastLine(r).slice(0, 160)}` : 'TURNED GREEN: take it out of tests/suite-table.json expected, named in a commit');
    }]),
  ].map(([key, go]) => ({ key: `runtime/${key}`, go }));
  // Every selected pair's parent, the self-pair fixtures, and an optional challenge
  // manifest (LEAN_SELF_PAIR_SAMPLE) run against themselves. No model or proof lane. Its own workers take WIDE slots.
  const selfPair = { key: `runtime/self-pair ${process.env.LEAN_PAIRS || 'every pair'}${process.env.LEAN_SELF_PAIR_SAMPLE ? ' + sample' : ''}`, wide: true, go: async (job, add) => {
    const r = await job.slots(WIDE, (n) => spawnCollect('node', [path.join(here, 'self-pair.mjs'), '--out', path.join(tmp, 'self-pair.json'), '--jobs', String(n)], { cwd: root, env: process.env, maxBuffer: 1 << 26, dir: tmp, onSpawn: job.onSpawn }));
    if (r.stderr) process.stderr.write(r.stderr);
    const text = (r.stdout ?? '') + (r.stderr ?? '');
    add('runtime', 'self-pair', 'every parent against itself: zero WITNESS; refusals counted', r.status === 0, text.trim().split('\n').pop());
  } };
  // a project's `paths` alias without a baseUrl resolves from its tsconfig's folder, a workspace package to its source, a declared baseUrl is kept
  const pathsAlias = { key: 'runtime/paths-alias', inline: true, go: async (_, add) => {
    await new Promise((resolve) => setImmediate(resolve)); // in this process: after the pool has started the children
    const { loadProgram, RESOLUTION_CODES } = await import('../common.mjs');
    const web = path.join(here, 'fixtures/paths-alias/apps/web');
    for (const [cfg, wantBase] of [['tsconfig.json', null], ['tsconfig.base-url.json', web]]) {
      let detail, ok = false;
      try {
        const L = loadProgram(path.join(web, 'src/index.ts'), { project: path.join(web, cfg) });
        const unresolved = L.diagnostics.filter((d) => RESOLUTION_CODES.has(d.code)).map((d) => `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
        const base = L.program.getCompilerOptions().baseUrl ?? null;
        ok = unresolved.length === 0 && L.diagnostics.length === 0 && (base && path.resolve(base)) === (wantBase && path.resolve(wantBase));
        detail = `baseUrl ${base ? path.relative(here, base) : 'none'}; ${L.diagnostics.length} diagnostics${unresolved.length ? ': ' + unresolved.join('; ') : ''}`;
      } catch (e) { detail = String(e.message).slice(0, 160); }
      add('runtime', 'paths-alias', `${cfg}: @/ alias and workspace package resolve`, ok, detail);
    }
  } };
  await each(add, [...advice, ...runtime, selfPair, pathsAlias], (it, add) => it.go(it.inline ? null : it.wide ? pool.job(it.key) : runner(it.key, it.group ?? null), add));
}

// ----- lane B's hook runtime against React-tRace's scenarios (langs/ts/exec/react-trace.mjs) -----
async function reactTrace(add) {
  const R = runner('repo/react-trace');
  const r = await R.run('node', [path.join(here, '../exec/react-trace.mjs'), '--json']);
  let summary = null; try { summary = JSON.parse(r.stdout).summary; } catch { /* no JSON: the runner crashed */ }
  add('repo', 'react-trace scenarios', 'runner', !!summary && summary.disagree.length === 0, summary ? `${summary.agree} of ${summary.scenarios} agree${summary.disagree.length ? '; ' + summary.disagree.map((d) => d.scenario).join(', ') : ''}` : (r.stderr || r.stdout).trim().slice(-160));
}
// ----- the element-tree patch of a front-end WITNESS on hand-built trees (langs/ts/patch.test.mjs, node:test) -----
async function patchTest(add) {
  const R = runner('repo/patch.test');
  const r = await R.run('node', ['--test', path.join(here, '../patch.test.mjs')]);
  const text = (r.stdout ?? '') + (r.stderr ?? ''); const pass = text.match(/^\S+ pass (\d+)$/m), fail = text.match(/^\S+ fail (\d+)$/m);
  add('repo', 'patch.test.mjs', 'node:test', r.status === 0, pass ? `${pass[1]} pass, ${fail ? fail[1] : '?'} fail` : text.trim().slice(-160));
}
// ----- the same-file callees of a unit and its normalised text (langs/ts/exec/callees.test.mjs, node:test) -----
async function calleesTest(add) {
  const R = runner('repo/callees.test');
  const r = await R.run('node', ['--test', path.join(here, '../exec/callees.test.mjs')]);
  const text = (r.stdout ?? '') + (r.stderr ?? ''); const pass = text.match(/^\S+ pass (\d+)$/m), fail = text.match(/^\S+ fail (\d+)$/m);
  add('repo', 'callees.test.mjs', 'node:test', r.status === 0, pass ? `${pass[1]} pass, ${fail ? fail[1] : '?'} fail` : text.trim().slice(-160));
}

// ----- what a unit reads off its inputs and compares against, on hand-written units (langs/ts/exec/usage.test.mjs, node:test) -----
// with the repository's conformance run, the census report checks and the intake fixture: one job each, their rows in this order
async function unitReads(add) {
  const items = [
    ['usage.test', async (R, add) => {
      const r = await R.run('node', ['--test', path.join(here, '../exec/usage.test.mjs')]);
      const text = (r.stdout ?? '') + (r.stderr ?? ''); const pass = text.match(/^\S+ pass (\d+)$/m), fail = text.match(/^\S+ fail (\d+)$/m);
      add('repo', 'usage.test.mjs', 'node:test', r.status === 0, pass ? `${pass[1]} pass, ${fail ? fail[1] : '?'} fail` : text.trim().slice(-160));
    }],
    ...(fs.existsSync(path.join(root, 'conformance/run.py')) && fs.existsSync(path.join(root, 'langs/ts/conformance.json')) ? [['conformance-run.py', async (R, add) => {
      const c = await R.run('python3', ['-I', 'conformance/run.py', 'ts']);
      const last = (c.stdout ?? '').trim().split('\n').pop();
      add('repo', 'conformance/run.py ts', 'runner', c.status === 0, last);
    }]] : []),
    // Census report checks.
    ['census', async (R, add) => {
      const assert = (await import('node:assert/strict')).default;
      const script = path.join(here, '../census.mjs');
      // The census skips paths under tests or fixtures. Copy this tree outside those folders.
      const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-census-'));
      fs.cpSync(path.join(here, 'fixtures/census-report'), repo, { recursive: true });
      try {
        const scan = async (name, flags = []) => {
          const json = path.join(tmp, `census-${name}.json`), md = path.join(tmp, `census-${name}.md`);
          const r = await R.run(process.execPath, [script, repo, '--out', json, '--report', md, ...flags]);
          assert.equal(r.status, 0, (r.stdout ?? '') + (r.stderr ?? '') + (r.error ?? ''));
          return { result: JSON.parse(fs.readFileSync(json, 'utf8')), report: fs.readFileSync(md, 'utf8') };
        };
        const { result: result, report } = await scan('default');
        const sections = [...report.matchAll(/^## Rule: <code>([^<]+)<\/code>\n\nUnits stopped: (\d+)\.\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm)].map((m) => ({
          rule: m[1], units: Number(m[2]),
          directories: [...m[3].matchAll(/^\| <code>([^<]+)<\/code> \| (\d+) \| <code>(.*)<\/code> \|$/gm)].map((d) => ({ directory: d[1], units: Number(d[2]), example: d[3] })),
        }));
        // Rebuild the expected attribution from the file findings, independently of the report groups.
        const expected = new Map();
        for (const record of result.records) for (const unit of record.units ?? []) {
          const first = record.findings.find((f) => !f.env && unit.lines[0] <= f.line && f.line <= unit.lines[1]);
          if (first) expected.set(first.rule, (expected.get(first.rule) ?? 0) + 1);
        }
        const sums = sections.map((s) => ({ ...s, sum: s.directories.reduce((n, d) => n + d.units, 0) }));
        const directoryOK = sums.length === expected.size && new Set(sums.map((s) => s.rule)).size === expected.size && sums.every((s) => s.sum === s.units && s.units === expected.get(s.rule) && s.units === result.refusalRules.find((r) => r.rule === s.rule)?.units);
        add('census', 'report', 'directory sums equal rule totals', directoryOK, sums.map((s) => `${s.rule}: ${s.sum} = ${s.units}`).join('; '));
        const stopped = sections.reduce((n, s) => n + s.units, 0);
        add('census', 'report', 'rule totals equal JSON refused', stopped === result.refused && stopped === result.units - result.entered, `${sections.map((s) => s.units).join(' + ')} = ${result.refused}`);
        const header = report.match(/Units: (\d+)\. Inside the subset: (\d+) \(([^)]+) percent\)\. Refused: (\d+)\. Files unreadable: (\d+)\./);
        assert.ok(header, 'report header is present');
        add('census', 'report', 'refused plus inside equal JSON units', Number(header[1]) === result.units && Number(header[2]) === result.entered && Number(header[4]) === result.refused && Number(header[4]) + Number(header[2]) === result.units, `${header[4]} + ${header[2]} = ${result.units}`);
        assert.deepEqual([result.files, result.units, result.entered, result.failedFiles], [8, 8, 4, 0]);
        assert.deepEqual(sections.map((s) => [s.rule, s.units]), [['reference-equality', 2], ['var', 2]]);
        // the two alias.ts units enter: their alias-mutation finding is graded `opaque: block`, the unit read with the
        // reading `opaque`, and no finding is counted as a refusal (design/w1a-opaque-mutation.md)
        assert.deepEqual(result.records.filter((r) => /alias\.ts$/.test(r.file)).flatMap((r) => (r.lowering ?? []).map((l) => [l.refusal, l.readings.includes('opaque'), r.findings.length])), [[null, true, 0], [null, true, 0]]);
        assert.equal(result.rules.find((r) => r.rule === 'reference-equality').units, 3, 'the fixture also has a unit with two rules');
        assert.equal(header[3], String(result.share));
        assert.equal(Number(header[5]), result.failedFiles);
        assert.ok(report.startsWith(`# Census: <code>${path.basename(repo)}</code>\n`));
        assert.match(result.date, /^\d{4}-\d{2}-\d{2}$/);
        assert.ok(report.includes(`Date: ${result.date} (UTC)`));
        assert.ok(report.includes('Each refused unit is counted once, under the first rule the lint names for it.'));
        const top = report.split('## Top five rules by units stopped\n')[1].split('## Rule:')[0];
        assert.deepEqual([...top.matchAll(/^\| <code>([^<]+)<\/code> \| (\d+) \|$/gm)].map((m) => [m[1], Number(m[2])]), sections.slice(0, 5).map((s) => [s.rule, s.units]));
        for (const s of sections) {
          assert.deepEqual(s.directories.map((d) => d.directory), ['alpha', 'alpha/beta']);
          for (const d of s.directories) {
            const saved = result.refusalRules.find((r) => r.rule === s.rule).directories.find((r) => r.directory === d.directory);
            assert.equal(d.units, saved.units);
            assert.equal(d.example, `${saved.example.file}:${saved.example.line}  ${saved.example.code}`);
            assert.ok(saved.example.code.length <= 120);
            const record = result.records.find((r) => r.file === saved.example.file);
            assert.equal(saved.example.line, record.findings.find((f) => f.rule === s.rule).line);
            assert.ok(fs.readFileSync(path.join(repo, saved.example.file), 'utf8').split('\n')[saved.example.line - 1].includes(saved.example.code));
          }
        }
        add('census', 'report', 'header order examples and first rule', true, '8 files; 8 units; 25 percent; depth 2');
        for (const depth of [0, 1]) {
          const folded = await scan(`depth${depth}`, ['--depth', String(depth)]);
          assert.equal(folded.result.depth, depth);
          assert.ok(folded.report.includes(`Directory depth: ${depth}.`));
          for (const r of folded.result.refusalRules) {
            assert.equal(r.directories.length, 1);
            assert.equal(r.directories[0].directory, depth === 0 ? '.' : 'alpha');
            assert.equal(r.directories[0].units, r.units);
          }
        }
        const clean = await scan('clean', ['--include', 'clean.ts']);
        assert.deepEqual([clean.result.units, clean.result.entered, clean.result.refused], [1, 1, 0]);
        assert.deepEqual(clean.result.refusalRules, []);
        assert.ok(clean.report.includes('No units were refused.'));
        const invalid = await R.run(process.execPath, [script, repo, '--depth', '-1']);
        assert.notEqual(invalid.status, 0);
        assert.match(invalid.stderr, /depth must be a nonnegative integer/);
        add('census', 'report', 'depth and clean report', true, 'depth 0 and 1 fold; negative depth refuses; clean report has zero refusals');
      } catch (e) {
        add('census', 'report', 'report assertions', false, String(e.stack ?? e));
      } finally {
        fs.rmSync(repo, { recursive: true, force: true });
      }
    }],
    // The intake fixture covers every changed unit and proves that preview runs no lane.
    ['pr-intake', async (R, add) => {
      const r = await R.run('node', [path.join(here, 'fixtures/pr-intake/test.mjs')]);
      const text = (r.stdout ?? '') + (r.stderr ?? '');
      add('repo', 'pr intake', 'coverage and preview', r.status === 0, text.trim().split('\n').pop());
    }],
  ];
  await each(add, items, ([key, go], add) => go(runner(`reads/${key}`), add));
}

// ----- witness args: a WITNESS's args are the input as drawn, before either side ran (langs/ts/design/witness-args.md) -----
// every witness lane B wrote above for a listed unit is replayed (exec/replay-args.mjs): input i drawn again as the
// parent's side drew it, the parent run on it; the args must equal the draw, the replay must give the parent's
// observation, and every argument the parent's call wrote must show its value before the write. `witnessArgs` in a
// pair's expect.json lists the units (`writes`: some witness has a written argument; `pure`: none has); readme_ledger
// applyAll is listed here, its pair untouched
// It runs lane B where a pair's own step did not, so it waits for the steps that count the pairs' lane B results.
async function witnessArgs(add) {
  await countedDone;
  try {
    const listed = { readme_ledger: { applyAll: 'writes' } };
    const items = [];
    for (const name of fs.existsSync(pairsDir) ? fs.readdirSync(pairsDir).sort().filter((n) => !onlyPairs || onlyPairs.has(n)) : []) {
      const d = path.join(pairsDir, name);
      let exp = {}; try { exp = JSON.parse(fs.readFileSync(path.join(d, 'expect.json'), 'utf8')); } catch { /* no expect: nothing listed */ }
      for (const [unit, kind] of Object.entries({ ...(listed[name] ?? {}), ...(exp.witnessArgs ?? {}) })) items.push({ name, d, unit, kind });
    }
    await each(add, items, async ({ name, d, unit, kind }, add) => {
      const R = runner(`witness-args/${name} ${unit}`, 'witness-args');
      const result = path.join(tmp, `pair_${name}`, `b_${artifactName(unit)}.json`);
      if (!fs.existsSync(result)) { fs.mkdirSync(path.dirname(result), { recursive: true }); await R.run('node', [path.join(here, '../exec/run.mjs'), '--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), '--unit', unit, '--n', '30', '--no-project', '--out', result]); } // the pair's own lane B step did not run (its theorem stopped it): lane B runs here, as that step runs it
      if (!fs.existsSync(result)) { add('witness-args', name, `${unit} ${kind}`, false, 'no lane B result for the unit'); return; }
      const r = await R.run('node', [path.join(here, '../exec/replay-args.mjs'), '--parent', pairFile(d, 'parent'), '--candidate', pairFile(d, 'candidate'), '--unit', unit, '--result', result, '--kind', kind]);
      let got = null; try { got = JSON.parse((r.stdout ?? '').trim().split('\n').pop()); } catch { /* no JSON fails */ }
      const detail = got ? (got.error ?? `${got.witnesses.map((w) => `input ${w.input}: draw ${w.sameDraw ? 'kept' : 'LOST'}, replay ${w.sameObservation ? 'agrees' : 'DIFFERS'}${w.written?.length ? `, written ${w.written.map((x) => `arg${x.position} (${x.gained.join(', ') || 'changed'}) shown ${x.shownBefore ? 'before' : 'AFTER'} the write`).join('; ')}` : ''}`).join(' | ')}${got.why ? '; ' + got.why : ''}`) : (r.stderr || r.stdout || '').trim().slice(-160);
      add('witness-args', name, `${unit} ${kind}: args are the draw`, r.status === 0 && got?.ok === true, detail);
    });
  } finally { witnessArgsDone.open(); }
}

// A witness names the statement that returned or requested the differing value. The listed units read (and, where a
// pair's own step did not run lane B, write) the pairs' lane B results: they wait for witness args; the advice check does not.
async function witnessLines(add) {
  const listed = [
    ['proto_write', 'own', 'hasOwnProperty'],
    ['dict_order', 'keyList', 'Object.keys'],
    ['witness_args', 'scaled', '+ 1'],
    ['map_block', 'sizes', 's + 2'],
    ['callback_patterns', 'above', 'sink.note(id)'],
    ['branch_types', 'isFive', 'y === 5'],
    ['void_promise', 'handout', 'done: b'],
    ['operands_coercion', 'absent', '=== undefined'],
    ['numbers_bits', 'flags', '| 8'],
    ['optional_calls', 'labelOf', '": "'],
  ];
  const { topLevelFunctions } = await import('../common.mjs');
  const items = [
    ...listed.filter(([name]) => !onlyPairs || onlyPairs.has(name)).map(([name, unit, token]) => async (add) => {
      await witnessArgsDone;
      const R = runner(`witness-lines/${name} ${unit}`, 'witness-lines');
      const d = path.join(pairsDir, name), candidate = pairFile(d, 'candidate');
      const result = path.join(tmp, `pair_${name}`, `b_${artifactName(unit)}.json`);
      if (!fs.existsSync(result)) {
        fs.mkdirSync(path.dirname(result), { recursive: true });
        await R.run('node', [path.join(here, '../exec/run.mjs'), '--parent', pairFile(d, 'parent'), '--candidate', candidate, '--unit', unit, '--n', '30', '--no-project', '--out', result]);
      }
      let got = null; try { got = JSON.parse(fs.readFileSync(result, 'utf8')); } catch { /* A missing result fails. */ }
      const sf = ts.createSourceFile(candidate, fs.readFileSync(candidate, 'utf8'), ts.ScriptTarget.Latest, true);
      const u = topLevelFunctions(sf).get(unit);
      const start = sf.getLineAndCharacterOfPosition(u.node.getStart(sf)).line + 1;
      const end = sf.getLineAndCharacterOfPosition(u.node.end - 1).line + 1;
      const site = got?.witnesses?.[0]?.where?.lines?.candidate;
      const parentSite = got?.witnesses?.[0]?.where?.lines?.parent;
      const ok = got?.verdict === 'WITNESS' && site && parentSite && path.resolve(site.file) === path.resolve(candidate)
        && start <= site.start && site.start <= site.end && site.end <= end && site.text.includes(token)
        && !/^export\s/.test(site.text);
      add('witness-lines', name, `${unit} contains ${token}`, !!ok, site ? `${site.file}:${site.start} ${JSON.stringify(site.text)}` : 'no statement site');
    }),
    async (add) => {
      const R = runner('witness-lines/advice');
      const fixture = path.join(here, 'fixtures/witness-lines');
      const result = path.join(tmp, 'witness-lines-advice.json');
      const args = ['--parent', path.join(fixture, 'parent.ts'), '--candidate', path.join(fixture, 'candidate.ts'), '--unit', 'frozen', '--n', '3', '--no-project', '--out', result];
      const r = await R.run('node', [path.join(here, '../check.mjs'), ...args], undefined, { wallCapMs: checkWallCapMs(args) });
      let got = null; try { got = JSON.parse(fs.readFileSync(result, 'utf8')); } catch { /* A missing certificate fails. */ }
      const advice = got?.witness?.where?.advice;
      const expected = '[migration] A later write to a frozen object throws in strict code, and the proof lane has no fault for it. Keep the object unfrozen inside the function, or freeze a copy you never write.';
      add('witness-lines', 'advice', 'the site supplies the lint rewrite', r.status === 0 && got?.verdict === 'WITNESS' && advice?.rule === 'freeze' && advice?.label === 'migration' && advice?.advice === expected, JSON.stringify(advice) ?? 'no advice');
    },
  ];
  await each(add, items, (go, add) => go(add));
}

// ----- convert: each transform's fixture through the converter and pr.mjs (langs/ts/design/converter.md) -----
// before.ts is committed in a scratch repository and converted; the result must be after.ts, applied with every
// changed function PASS-proved or PASS-bounded; then wrong.ts (a near rewrite that changes behaviour) must be a WITNESS
async function convert(add) {
  const convDir = path.join(here, 'fixtures/convert');
  const converter = path.join(here, '../convert.mjs'), prTool = path.join(here, '../pr.mjs');
  const cache = path.join(tmp, 'convert-cache');
  const count = (rs) => Object.entries(rs.reduce((c, r) => ({ ...c, [r.verdict ?? 'none']: (c[r.verdict ?? 'none'] ?? 0) + 1 }), {})).map(([k, v]) => `${v} ${k}`).join(', ');
  await each(add, fs.existsSync(convDir) ? fs.readdirSync(convDir).sort() : [], async (name, add) => {
    const R = runner(`convert/${name}`, 'convert');
    const d = path.join(convDir, name);
    const work = fs.mkdtempSync(path.join(tmp, `convert-${name}-`));
    const unit = path.join(work, 'unit.ts');
    fs.copyFileSync(path.join(d, 'before.ts'), unit);
    const g = [['init', '-q'], ['add', '-A'], ['-c', 'user.email=lean@local', '-c', 'user.name=lean', 'commit', '-qm', 'before']].map((a) => spawnSync('git', ['-C', work, ...a], { encoding: 'utf8' }));
    if (g.some((r) => r.status !== 0)) { add('convert', name, 'scratch repository', false, g.map((r) => r.stderr).join(' ').trim().slice(0, 160)); return; }
    const json = path.join(tmp, `convert-${name}.json`);
    // expect.json may name the converter's options for the fixture ({"args": ["--narrowed"]}: a door a person opens)
    const opts_ = fs.existsSync(path.join(d, 'expect.json')) ? JSON.parse(fs.readFileSync(path.join(d, 'expect.json'), 'utf8')).args ?? [] : [];
    const c = await R.run('node', [converter, work, '--no-project', ...opts_, '--n', '30', '--dafny-seconds', '30', '--cache-dir', cache, '--json', json]);
    const got = fs.readFileSync(unit, 'utf8'), want = fs.readFileSync(path.join(d, 'after.ts'), 'utf8');
    const at = got.split('\n').findIndex((l, i) => l !== want.split('\n')[i]);
    add('convert', name, 'before converts to after.ts', got === want, got === want ? 'same text' : `differs at line ${at + 1}: ${JSON.stringify(got.split('\n')[at] ?? '')}`);
    let rep = null; try { rep = JSON.parse(fs.readFileSync(json, 'utf8'))[0]; } catch { /* no report fails below */ }
    const file = rep?.files?.[0], rs = (rep?.rows ?? []).filter((r) => !r.caller);
    // an optional expect.json per fixture holds the counts ({"applied": N, "listed": M}): 0 applied is a pass when the lint admits every site
    const want_ = fs.existsSync(path.join(d, 'expect.json')) ? JSON.parse(fs.readFileSync(path.join(d, 'expect.json'), 'utf8')) : null;
    const nApplied = file?.applied?.length ?? 0;
    const counted = want_ && 'applied' in want_ ? nApplied === want_.applied && (file?.listed?.length ?? 0) === want_.listed && (nApplied === 0 || rs.length > 0) : nApplied > 0 && rs.length > 0;
    const ok = c.status === 0 && counted && !file?.reverted && rs.every((r) => r.verdict === 'PASS-proved' || r.verdict === 'PASS-bounded' || r.verdict === 'PASS-erased'); // PASS-erased: the emitted JavaScript is the parent's (convert.mjs erasureRows)
    add('convert', name, 'applied and proved, no WITNESS', ok, rep ? `${file?.applied?.length ?? 0} applied, ${file?.listed?.length ?? 0} listed; ${count(rs)}${file?.reverted ? '; reverted: ' + file.reverted : ''}` : (c.stderr || c.stdout).trim().slice(-160));
    fs.writeFileSync(unit, fs.readFileSync(path.join(d, 'wrong.ts'), 'utf8'));
    const wj = path.join(tmp, `convert-${name}-wrong.json`);
    const w = await R.run('node', [prTool, '--repo', work, '--base', 'HEAD', '--no-project', '--n', '30', '--dafny-seconds', '30', '--cache-dir', cache, '--json', wj, '--out', path.join(tmp, `convert-${name}-wrong.md`)]);
    let wr = null; try { wr = JSON.parse(fs.readFileSync(wj, 'utf8')).rows; } catch { /* no rows fails below */ }
    const hit = (wr ?? []).filter((r) => r.verdict === 'WITNESS');
    add('convert', name, 'wrong after refuted', hit.length > 0, hit.length ? hit.map((r) => `${r.unit} WITNESS at input ${r.witness?.input ?? '?'}`).join(', ') : `no WITNESS: ${wr ? count(wr) : (w.stderr || w.stdout).trim().slice(-160)}`);
  });
}

// ----- the sections, in the table's order: each one's mark (the label of its time row) and its steps -----
const sections = [
  ['shared fixtures', sharedFixtures],
  ['constructs: one small function per const', constructs],
  ['numbers per file: a float literal makes ', numbersPerFile],
  ['differential run: the translation and th', differentialRun],
  ['negative controls: a false theorem must ', negativeControls],
  ['--changed: only the changed functions ar', changedOnly],
  ['pairs: parent against candidate through ', pairs],
  ['proof hunt: lane A beside lane B on ever', proofHunt],
  ['model conformance (design/model-conforma', modelConformance],
  ['text-only witnesses: a WITNESS rests on ', textOnlyWitnesses],
  ['escapes', escapes],
  ['advice labels: the label of the rewrite ', adviceLabels],
  ["the repository's own conformance run, wh"],
  ["lane B's hook runtime against React-tRac", reactTrace],
  ['the element-tree patch of a front-end WI', patchTest],
  ['the same-file callees of a unit and its ', calleesTest],
  ['what a unit reads off its inputs and com', unitReads],
  ["witness args: a WITNESS's args are the i", witnessArgs, witnessLines],
  ["convert: each transform's fixture throug", convert],
];
// every section starts now; a section's time row is its own wall time, start to end
const running = sections.map(([label, ...steps]) => {
  const start = Date.now(), lists = steps.map(() => []);
  return Promise.all(steps.map((step, i) => step((...a) => lists[i].push(row(...a))))).then(() => ({ label, rows: lists.flat(), seconds: Math.round((Date.now() - start) / 1000) }));
});
const at = (label) => running[sections.findIndex(([l]) => l === label)];
Promise.allSettled([at('proof hunt: lane A beside lane B on ever'), at('text-only witnesses: a WITNESS rests on ')]).then(() => countedDone.open());
for (const s of await Promise.all(running)) { rows.push(...s.rows); rows.push(row('time', s.label, 'wall', true, `${s.seconds} s`)); }
pool.save();
{ // (lane m-merge-lean, 22 Nov) every path the tree's status lists after the suite and not at its start was written by a run
  const after = treeStatus(), was = new Set(treeAtStart ?? []), left = after === null ? null : after.filter((l) => !was.has(l));
  rows.push(row('tree', 'status after the suite', 'no run writes into the tree it runs in (git status of langs/ts, against its start)', treeAtStart !== null && left !== null && left.length === 0, left === null || treeAtStart === null ? 'git status failed' : left.length ? `${left.length} path(s) written: ${left.slice(0, 6).join(', ')}` : 'nothing written'));
}

// ----- table -----
const tableStart = Date.now();
const w = (k, s) => Math.max(s.length, ...rows.map((r) => String(r[k]).length));
const cols = ['kind', 'name', 'check'];
const widths = Object.fromEntries(cols.map((c) => [c, w(c, c)]));
const line = (r) => `| ${cols.map((c) => String(r[c]).padEnd(widths[c])).join(' | ')} | ${r.ok ? 'PASS' : 'FAIL'} | ${r.lsc.padEnd(11)} | ${r.detail}`;
console.log(`| ${cols.map((c) => c.padEnd(widths[c])).join(' | ')} | res  | lsc accepts | detail`);
for (const r of rows) console.log(line(r));
rows.push(row('time', 'table', 'wall', true, `${Math.round((Date.now() - tableStart) / 1000)} s`)); // the table's own time row: counted in TOTAL, printed nowhere (each section's time row is added after its rows)
const failed = rows.filter((r) => !r.ok).length;
const sc = stepCacheStats();
console.log(`| STEP CACHE | ${sc.on ? `${sc.hits + childCache.hits} hits, ${sc.misses + childCache.misses} misses` : 'off'} | ${sc.dir} |`);
console.log(sweepLine(sweepStepCache(root))); // the run's end: the step cache's bound (design/step-cache-age.md)
console.log(`| WALL | ${Math.round((Date.now() - t0) / 1000)} s | JOBS ${JOBS} |`);
console.log(`| TOTAL | ${rows.length} checks | ${failed === 0 ? 'ALL PASS' : `${failed} FAILED`} | ${rows.filter((r) => r.kind === 'expected-red').length} expected red (tests/suite-table.json: each passes while red by its finding) |`);
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(failed === 0 ? 0 : 1);
