// The time of a pull request's units, and runs that lose everything (lane hs-speed-units, design/hs-speed-units.md): the
// mechanisms that keep what a run finished and let more of its units finish, each with its check.
//   hs-speed-unstarted      ci/supervise.mjs reconcileTasks: a worker stopped at its deadline leaves the units it never
//                           began skipped:budget ('not started'), the unit in flight failed:timeout
//   hs-speed-nested-commit  pr.mjs commitNested: a nested row is committed with its enclosing unit's row, so a stopped
//                           worker keeps the nested rows of the units it finished
//   hs-speed-report-rows    ci/supervise.mjs writeJSON: a report is written a row at a time (one report whose rows weigh
//                           more than V8's longest string is written; the bytes are JSON.stringify's)
//   hs-speed-row-bound      pr.mjs certificateLaneB: a caller's certificate holds its witnesses in check.mjs's form, never
//                           their observations and records
//   hs-speed-runner-slot    exec/run.mjs boundedChild: a unit no parent holds gives the pool's slot up while its runner
//                           child runs (three such units, --unit-jobs 3: two or more children out at once)
//   hs-speed-pool-deadline  pr.mjs prReport: under a time budget the worker's deadline leaves room for the pool's units
//   hs-speed-load-budget    pr.mjs changedFiles: a load past the run's time budget reads no further file; their units
//                           are skipped:budget ('not read: ...') and the stop says it came in the load
//   hs-speed-side-names     exec/run.mjs nameOf: a module unit whose two sides are a pull request's temporary copies
//                           (.lean_base_<pid>_m.js, .lean_head_<pid>_m.js) and whose export is a state cell it never sets
//                           is not a WITNESS made of the copies' names
//
//   node tests/hs-speed-units.mjs              the checks, then each break (each must turn its own check red)
//   node tests/hs-speed-units.mjs --break <m>  one mechanism removed: its check is red, exit 1 (as it must be)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.join(here, '..');
const BREAKS = { 'hs-speed-unstarted': 'unstarted', 'hs-speed-nested-commit': 'nested', 'hs-speed-report-rows': 'report-rows', 'hs-speed-row-bound': 'row-bound',
  'hs-speed-runner-slot': 'runner-slot', 'hs-speed-pool-deadline': 'pool-deadline', 'hs-speed-side-names': 'side-names', 'hs-speed-load-budget': 'load-budget' }; // hs-speed-load-budget turns load-chunks red as well
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-speed-units-'));
const git = (cwd, args) => { const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: exit ${r.status}: ${r.stderr}`); return r.stdout.trim(); };
function repo(name, files, edit) {
  const dir = path.join(tmp, name); fs.mkdirSync(dir);
  git(dir, ['init', '-q']); git(dir, ['config', 'user.email', 'hs-speed@lean']); git(dir, ['config', 'user.name', 'hs-speed']);
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text);
  git(dir, ['add', '.']); git(dir, ['commit', '-q', '-m', 'base']);
  const base = git(dir, ['rev-parse', 'HEAD']);
  for (const [f, text] of Object.entries(edit)) fs.writeFileSync(path.join(dir, f), text);
  git(dir, ['add', '.']); git(dir, ['commit', '-q', '-m', 'head']);
  return { dir, base, head: git(dir, ['rev-parse', 'HEAD']) };
}
// one file: a changed callee and its unchanged caller (a caller row), a changed callback holding a nested callback, and
// a changed function after them; the module unit changes with them
const M = (k, c, d) => [
  `export function inner(n: number): number { return n * ${k}; }`,
  'export function outer(n: number): number { return inner(n) + 1; }',
  'declare function register(name: string, f: (n: number) => number): void;',
  'declare function helper(name: string, f: (m: number) => number): void;',
  `register('x', (n: number) => { helper('y', (m: number) => m + n${c}); return n; });`,
  `export function last(n: number): number { return n - ${d}; }`, ''].join('\n');
// an added file of three functions: units no parent holds
const NEW = ['a', 'b', 'c'].map((u, i) => `export function ${u}(n: number): number {\n  return n * ${i + 2} + 1;\n}\n`).join('\n');
let mixed = null, added = null, runs = 0;
function prRun(r, breaks, { env = {}, args = [] } = {}) {
  const out = path.join(tmp, `run-${runs++}`); fs.mkdirSync(out);
  const e = { ...process.env, LEAN_PHASE_CLOCK: '1', ...env }; if (breaks.length) e.LEAN_BREAK = breaks.join(','); else delete e.LEAN_BREAK;
  const p = spawnSync(process.execPath, [path.join(lean, 'pr.mjs'), '--repo', r.dir, '--base', r.base, '--head', r.head, '--n', '8', '--dafny-seconds', '5', '--no-project', '--fresh', ...args,
    '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], { env: e, encoding: 'utf8', timeout: 600000 });
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { /* none written */ }
  const runDir = report?.runDir ?? null;
  let worker = null; try { worker = JSON.parse(fs.readFileSync(path.join(runDir, 'worker.json'), 'utf8')); } catch { /* none */ }
  const m = /lean pool jobs (\d+) most (\d+)/.exec(p.stderr ?? '');
  return { report, rows: report?.rows ?? [], worker, most: m ? Number(m[2]) : 1, stderr: p.stderr ?? '' };
}
const row = (rows, unit) => rows.find((r) => r.unit === unit) ?? {};

async function checks() {
  const now = (process.env.LEAN_BREAK ?? '').split(',').filter(Boolean);
  const out = [];
  mixed ??= repo('mixed', { 'm.ts': M(2, '', 1) }, { 'm.ts': M(3, ' + 1', 2) });
  added ??= repo('added', { 'keep.ts': 'export const k = 1;\n' }, { 'n.ts': NEW });

  // a whole run: the caller row's certificate holds its witnesses in check.mjs's form
  const whole = prRun(mixed, now, { args: ['--unit-jobs', '3'] });
  const caller = row(whole.rows, 'outer'), ws = caller.certificate?.lanes?.B?.witnesses ?? [];
  out.push({ check: 'decisions', ok: caller.verdict === 'WITNESS' && row(whole.rows, 'inner').verdict === 'WITNESS' && row(whole.rows, 'last').verdict === 'WITNESS', detail: `inner ${row(whole.rows, 'inner').verdict}, last ${row(whole.rows, 'last').verdict}, caller outer ${caller.verdict}` });
  out.push({ check: 'row-bound', ok: ws.length > 0 && ws.every((w) => !('record' in w) && !('parent' in w) && !('candidate' in w)) && !!caller.witness?.record, detail: `the caller's certificate witnesses carry ${JSON.stringify([...new Set(ws.flatMap((w) => Object.keys(w)))])} (want no record, parent, candidate; the row's witness keeps its record: ${!!caller.witness?.record})` });

  // the worker stopped at its deadline as the module unit starts (one unit at a time): inner, last and the callback ran,
  // the callback's nested row inherits it, the module unit was in flight, the caller never began
  const stop = prRun(mixed, now, { env: { LEAN_LEDGER_TEST_FAULT: 'hang-at:(module):20000' }, args: ['--unit-jobs', '1'] });
  const cov = (u) => row(stop.rows, u).coverage;
  const owner = "register('x')#1", nested = `${owner}/helper('y')#1`;
  out.push({ check: 'decisions', ok: cov('inner') === 'checked' && cov('last') === 'checked' && cov('(module)') === 'failed:timeout', detail: `stopped: inner ${cov('inner')}, last ${cov('last')}, (module) ${cov('(module)')}` });
  out.push({ check: 'unstarted', ok: cov('outer') === 'skipped:budget' && /^not started/.test(row(stop.rows, 'outer').reason ?? ''), detail: `the caller the stopped worker never began: ${cov('outer')} (${row(stop.rows, 'outer').reason})` });
  out.push({ check: 'nested', ok: cov(nested) === cov(owner) && row(stop.rows, nested).verdict === row(stop.rows, owner).verdict, detail: `the nested row ${cov(nested)} ${row(stop.rows, nested).verdict} against its finished owner's ${cov(owner)} ${row(stop.rows, owner).verdict}` });

  // a report whose rows weigh more than V8's longest string (2^29 - 24 characters): 600 rows of a 1 MB string
  const { atomicJSON } = await import('../ci/supervise.mjs'); // reads LEAN_BREAK at each write
  const small = { identity: 'i', rows: [{ a: 1, b: [1, { c: 'x\ny' }], d: undefined }, { e: [] }], order: [{ group: 'g', units: [] }], u: undefined };
  const smallFile = path.join(tmp, 'small.json'); atomicJSON(smallFile, small);
  const mb = 'x'.repeat(1 << 20), big = { identity: 'i', rows: Array.from({ length: 600 }, (_, i) => ({ unit: `u${i}`, certificate: mb })) };
  const bigFile = path.join(tmp, 'big.json'); let wrote = null;
  try { atomicJSON(bigFile, big); wrote = fs.statSync(bigFile).size; } catch (e) { wrote = `${e.name}: ${e.message}`; }
  fs.rmSync(bigFile, { force: true });
  out.push({ check: 'decisions', ok: fs.readFileSync(smallFile, 'utf8') === JSON.stringify(small, null, 1), detail: 'a report written a row at a time is JSON.stringify\'s text' });
  out.push({ check: 'report-rows', ok: typeof wrote === 'number' && wrote > 2 ** 29, detail: `a report of 600 rows of 1 MB: ${wrote}` });

  // three units no parent holds, --unit-jobs 3: their runner children overlap
  const fresh = prRun(added, now, { args: ['--unit-jobs', '3'] });
  out.push({ check: 'decisions', ok: ['a', 'b', 'c'].every((u) => row(fresh.rows, u).verdict === 'NEW'), detail: `added units ${['a', 'b', 'c'].map((u) => row(fresh.rows, u).verdict).join(' ')}` });
  out.push({ check: 'runner-slot', ok: fresh.most >= 2, detail: `the most runner children out at once ${fresh.most} under --unit-jobs 3 (want 2 or more)` });

  // the worker's deadline under a time budget of 10 s, units of 5 s and lane A of 5 s, three at once: 10 + 3 x 10 + 60 s
  const dl = prRun(added, now, { args: ['--unit-jobs', '3', '--time-budget', '10', '--unit-seconds', '5'] });
  out.push({ check: 'pool-deadline', ok: dl.worker?.timeoutMs === 100000, detail: `the worker's deadline ${dl.worker?.timeoutMs} ms (want 100000 = 10 + 3 x (5 + 5) + 60 s)` });

  // a time budget of 0 s: the load reads no changed file, every unit is skipped:budget for it, and the run stops in its load
  const zero = prRun(mixed, now, { args: ['--unit-jobs', '1', '--time-budget', '0'] });
  const units = zero.rows.filter((r) => ['inner', 'last', owner, '(module)'].includes(r.unit));
  out.push({ check: 'decisions', ok: units.length === 4 && units.every((r) => r.coverage === 'skipped:budget') && /^time-budget/.test(zero.report?.stop?.reason ?? ''), detail: `budget 0: ${units.map((r) => `${r.unit} ${r.coverage}`).join(', ')}; stop ${zero.report?.stop?.reason}` });
  out.push({ check: 'load-budget', ok: units.length === 4 && units.every((r) => /^not read: the run's time budget ran out in its load/.test(r.reason ?? '')) && zero.report?.stop?.inLoad === true, detail: `budget 0: reasons ${JSON.stringify([...new Set(units.map((r) => r.reason))])}, stop in the load ${zero.report?.stop?.inLoad}` });

  // a changed file of 60 functions linted under a budget spent after its first part: the first LINT_CHUNK units are read,
  // the rest are named unread and never linted
  const { changedUnits, LINT_CHUNK } = await import('../pr.mjs');
  const { loadProgram } = await import('../common.mjs');
  const sixty = path.join(tmp, 'sixty.ts');
  if (!fs.existsSync(sixty)) fs.writeFileSync(sixty, Array.from({ length: 60 }, (_, k) => `export function f${k}(n: number): number { let t = n; t += ${k}; return t; }\n`).join(''));
  const loaded = loadProgram(sixty, { project: false });
  let asked = 0;
  const parts = changedUnits(loaded, [[1, Infinity]], sixty, null, null, () => asked++ > 0);
  const read = parts.filter((u) => !u.unread).length, unreadN = parts.filter((u) => u.unread).length;
  out.push({ check: 'load-chunks', ok: read === LINT_CHUNK && unreadN === 60 - LINT_CHUNK, detail: `60 units, the budget spent after the first part: ${read} read, ${unreadN} unread (want ${LINT_CHUNK} and ${60 - LINT_CHUNK})` });

  // a module unit of a pull request's two temporary copies, its export a state cell it never sets
  const names = path.join(tmp, 'names'); fs.mkdirSync(names, { recursive: true });
  const text = (k) => `export let current = null;\nexport function setCurrent(v) { current = v + ${k}; }\n`;
  fs.writeFileSync(path.join(names, '.lean_base_77_m.js'), text(0)); fs.writeFileSync(path.join(names, '.lean_head_77_m.js'), text(1)); fs.writeFileSync(path.join(names, 'm.js'), text(1));
  fs.writeFileSync(path.join(names, 'package.json'), '{"type":"module"}\n');
  const res = path.join(names, 'out.json');
  spawnSync(process.execPath, [path.join(lean, 'check.mjs'), '--parent', path.join(names, '.lean_base_77_m.js'), '--candidate', path.join(names, '.lean_head_77_m.js'), '--unit', '(module)', '--no-project', '--n', '5', '--dafny-seconds', '1', '--out', res], { encoding: 'utf8', timeout: 300000 });
  let named = null; try { named = JSON.parse(fs.readFileSync(res, 'utf8')); } catch { /* none */ }
  out.push({ check: 'side-names', ok: named?.verdict === 'PASS-bounded', detail: `the module unit of two copies ${named?.verdict} ${JSON.stringify(named?.witness?.where ?? null).slice(0, 200)}` });
  return out;
}

const i = process.argv.indexOf('--break'), only = i >= 0 ? process.argv[i + 1] : null;
if (only) {
  if (!BREAKS[only]) { console.error(`--break: one of ${Object.keys(BREAKS).join(', ')}`); process.exit(2); }
  process.env.LEAN_BREAK = only;
  const rs = await checks(), red = rs.filter((r) => !r.ok);
  for (const r of red) console.log(`red: ${r.check}: ${r.detail}`);
  console.log(`--break ${only}: ${red.length} of ${rs.length} check(s) red`);
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(red.length ? 1 : 0);
}
const lines = [];
let failed = false;
const green = await checks();
for (const r of green) { if (!r.ok) { failed = true; console.log(`FAIL ${r.check}: ${r.detail}`); } }
lines.push(`${green.filter((r) => r.ok).length}/${green.length}`);
for (const [m, check] of Object.entries(BREAKS)) {
  process.env.LEAN_BREAK = m;
  const rs = await checks(), red = rs.filter((r) => !r.ok).map((r) => r.check);
  // the break turns its own check red and leaves the decisions as they were
  if (!red.includes(check) || red.includes('decisions')) { failed = true; console.log(`FAIL --break ${m}: red ${JSON.stringify(red)} (want ${check}, never decisions)`); }
  lines.push(`--break ${m} ${red.join(',') || 'none'} red`);
}
delete process.env.LEAN_BREAK;
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`hs-speed-units: ${lines.join('; ')}${failed ? ' — FAILED' : ''}`);
