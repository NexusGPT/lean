// The cost of a whole pull request (lane da-speed, design/da-speed.md): the mechanisms that bound where lean's time goes
// on a real pull request, each with its check, each leaving every decision as it was.
//   da-speed-let-refs  common.mjs letRefs: a bare let's references in its function are read once per checker, not once
//                      per read of the let (tests/fixtures/da-speed-lets: two lets read in 61 nested callbacks; on
//                      react#37050's store-test.js the lint of one file took more than 600 s, every read of `store`
//                      walking the whole describe callback again)
//   da-speed-unit-pool pr.mjs prWorker: the units of a run run in a pool of --unit-jobs, one unit in the process at a time
//                      and up to that many lane B workers at once (a repository of four changed functions, --unit-jobs 3:
//                      two workers or more out at once, the rows as one after another gives them)
//
//   node tests/da-speed.mjs              the checks, then each break (each must turn its check red)
//   node tests/da-speed.mjs --break <m>  one mechanism removed: its check is red, exit 1 (as it must be)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import ts from '../vendor/typescript/lib/typescript.js';
import { loadProgram, payloadRead, absenceCarried, strandedLetReads, letRefStats } from '../common.mjs';
import { lintFile } from '../lint/lint.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const BREAKS = { 'da-speed-let-refs': 'let-refs', 'da-speed-unit-pool': 'unit-pool' };
const lets = path.join(here, 'fixtures', 'da-speed-lets', 'm.ts');

// the payload reads, the absence-carried lets, the stranded reads and the lint's findings of the fixture, by line
function letDecisions() {
  const { sf, checker } = loadProgram(lets, { project: true });
  const line = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  const reads = [], carried = [], stranded = [];
  const walk = (n) => {
    if (ts.isIdentifier(n) || ts.isNonNullExpression(n)) { const id = payloadRead(checker, n); if (id) reads.push(`${line(n)}:${id.text}`); }
    if (ts.isVariableDeclaration(n)) { if (absenceCarried(checker, n)) carried.push(n.name.getText(sf)); for (const x of strandedLetReads(checker, n)) stranded.push(`${line(x)}:${x.text}`); }
    ts.forEachChild(n, walk);
  };
  Object.assign(letRefStats, { walks: 0 });
  walk(sf);
  const walks = letRefStats.walks;
  const findings = lintFile(lets, null, { project: true }).map((f) => `${f.line}:${f.rule}`).sort();
  const digest = (xs) => createHash('sha256').update(xs.join('\n')).digest('hex').slice(0, 16);
  return { walks, decided: JSON.stringify({ reads: [reads.length, digest(reads)], carried, stranded: [stranded.length, digest(stranded)], findings: [findings.length, digest(findings)] }) };
}
// the fixture's decisions as lean 032bc9b9df gave them, before the mechanism (node tests/da-speed.mjs --decisions)
const LET_DECIDED = '{"reads":[120,"7f88fda0af74bfe7"],"carried":["store","count"],"stranded":[60,"b12ad2c6636527bf"],"findings":[303,"255426f5fb5ac662"]}';

// a repository whose head changes four functions of one file; pr.mjs on it in a session of its own (as the checker
// starts it), --unit-jobs 3, the phase clock on: the rows, and the most lane B workers its pool had out at once
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'da-speed-'));
const git = (cwd, args) => { const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: exit ${r.status}: ${r.stderr}`); return r.stdout.trim(); };
const fn = (name, body) => `export function ${name}(n: number): number {\n  ${body}\n}\n`;
function fourRepo() {
  const dir = path.join(tmp, 'four'); fs.mkdirSync(dir);
  git(dir, ['init', '-q']); git(dir, ['config', 'user.email', 'da-speed@lean']); git(dir, ['config', 'user.name', 'da-speed']);
  fs.writeFileSync(path.join(dir, 'm.ts'), ['a', 'b', 'c', 'd'].map((u, i) => fn(u, `return n * ${i + 2};`)).join('\n'));
  git(dir, ['add', '.']); git(dir, ['commit', '-q', '-m', 'base']);
  const base = git(dir, ['rev-parse', 'HEAD']);
  // a and c keep what they return (rewritten), b and d return one more
  fs.writeFileSync(path.join(dir, 'm.ts'), ['a', 'b', 'c', 'd'].map((u, i) => fn(u, i % 2 ? `return n * ${i + 2} + 1;` : `return n + n * ${i + 1};`)).join('\n'));
  git(dir, ['commit', '-q', '-am', 'head']);
  return { dir, base, head: git(dir, ['rev-parse', 'HEAD']) };
}
let four = null, runs = 0;
const ROW_KEYS = ['file', 'unit', 'lines', 'verdict', 'coverage', 'decision', 'reason', 'caller', 'covered-by', 'laneA', 'laneB', 'witness', 'witnesses', 'records'];
function prRun(breaks) {
  four ??= fourRepo();
  const out = path.join(tmp, `run-${runs++}`); fs.mkdirSync(out);
  const env = { ...process.env, LEAN_PHASE_CLOCK: '1' }; if (breaks.length) env.LEAN_BREAK = breaks.join(','); else delete env.LEAN_BREAK;
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [path.join(here, '..', 'pr.mjs'), '--repo', four.dir, '--base', four.base, '--head', four.head, '--n', '8', '--dafny-seconds', '5', '--no-project', '--fresh', '--unit-jobs', '3',
      '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d; }); child.stdout.resume();
    child.on('close', () => {
      let report = null; try { report = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { /* none written */ }
      const m = /lean pool jobs (\d+) most (\d+)/.exec(stderr);
      // the run's own folder and the pid in a temporary copy's name are the run's, not the change's (the checker strips them too)
      resolve({ rows: JSON.stringify((report?.rows ?? []).map((r) => Object.fromEntries(ROW_KEYS.filter((k) => k in r).map((k) => [k, r[k]])))).replace(/\/[^"]*\/sources\//g, '').replace(/\.lean_(head|base)_\d+_/g, ''), most: m ? Number(m[2]) : 1, units: (report?.rows ?? []).filter((r) => r.coverage === 'checked').length });
    });
  });
}

async function checks() {
  const out = [];
  const l = letDecisions();
  out.push({ check: 'decisions', ok: l.decided === LET_DECIDED, detail: l.decided });
  // two lets in the fixture: each one's references read once, whatever the number of its reads
  out.push({ check: 'let-refs', ok: l.walks === 2, detail: `let reference walks ${l.walks} for 2 lets (want 2)` });
  // the pool against one unit after another (its break), each under the breaks of this pass
  const now = (process.env.LEAN_BREAK ?? '').split(',').filter(Boolean);
  const [pool, serial] = [await prRun(now), await prRun([...now, 'da-speed-unit-pool'])];
  out.push({ check: 'decisions', ok: pool.rows === serial.rows && pool.units === 4, detail: `pool ${pool.units} units checked, rows ${pool.rows === serial.rows ? 'as' : 'unlike'} one after another: ${pool.rows.slice(0, 300)}` });
  out.push({ check: 'unit-pool', ok: pool.most >= 2, detail: `the most lane B workers out at once ${pool.most} under --unit-jobs 3 (want 2 or more)` });
  return out;
}

if (process.argv.includes('--decisions')) { // the decisions as is and under each break, one line each
  console.log('as is:', letDecisions().decided);
  for (const m of Object.keys(BREAKS)) { process.env.LEAN_BREAK = m; console.log(`${m}:`, letDecisions().decided); }
  process.exit(0);
}
const i = process.argv.indexOf('--break'), only = i >= 0 ? process.argv[i + 1] : null;
if (only) {
  if (!BREAKS[only]) { console.error(`--break: one of ${Object.keys(BREAKS).join(', ')}`); process.exit(2); }
  process.env.LEAN_BREAK = only;
  const rs = await checks(), red = rs.filter((r) => !r.ok);
  for (const r of red) console.log(`red: ${r.check}: ${r.detail}`);
  console.log(`--break ${only}: ${red.length} of ${rs.length} check(s) red`);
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
console.log(`da-speed: ${lines.join('; ')}${failed ? ' — FAILED' : ''}`);
