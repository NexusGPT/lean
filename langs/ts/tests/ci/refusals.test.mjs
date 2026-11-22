// the refusals file pr.mjs writes: one record per refused or failed row of the pr-intake fixture (seven rows), plus one
// per WITNESS row; none for a skipped row nor for a NEW one (an added file's module unit). One pr.mjs process at a time.
//
//   node --test langs/ts/tests/ci/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { intakeRepo } from '../fixtures/pr-intake/build.mjs';
import { refusalRecords } from '../../pr.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const pr = path.resolve(here, '../../pr.mjs');
const KINDS = ['witness', 'refuse', 'coverage'];

function shape(record) {
  assert.equal(typeof record.check, 'string');
  assert.equal(typeof record.unit, 'string');
  assert.equal(typeof record.file, 'string');
  assert.ok(Number.isInteger(record.location.start) && Number.isInteger(record.location.end) && record.location.start <= record.location.end);
  assert.ok(KINDS.includes(record.kind), record.kind);
  assert.equal(typeof record.reason, 'string');
  for (const key of Object.keys(record)) assert.ok(['check', 'unit', 'file', 'location', 'kind', 'input', 'lines', 'advice', 'reason'].includes(key), key);
}

// (22 Nov, the lead's word; 1241401158 made a run's runs folder hold the supervisor's durable ledger) every run writes one
// run folder (run-*) into the runs folder, and the refusals file is inside it; the ledger's own files are named: tasks.json,
// and for each task its attempt folder with attempt.json, row.json and completion.json. Returns the refusals files.
const ledgerOf = (dir, identity, n) => {
  const entries = fs.readdirSync(dir).sort();
  assert.equal(entries.length, n, `${dir}: ${n} run folder(s), got ${JSON.stringify(entries)}`);
  return entries.map((e) => {
    const run = path.join(dir, e);
    assert.ok(e.startsWith('run-') && fs.statSync(run).isDirectory(), `${e} is a run folder`);
    const refusals = path.join(run, `${identity}.refusals.json`);
    assert.ok(fs.existsSync(refusals), `${e} holds ${identity}.refusals.json`);
    const { tasks } = JSON.parse(fs.readFileSync(path.join(run, 'tasks.json'), 'utf8'));
    assert.ok(Array.isArray(tasks) && tasks.length > 0, `${e}/tasks.json names its tasks`);
    for (const t of tasks) for (const f of ['attempt.json', 'row.json', 'completion.json']) assert.ok(fs.existsSync(path.join(run, 'attempts', t.attemptId, f)), `${e}/attempts/${t.attemptId}/${f}`);
    return refusals;
  });
};

test('pr.mjs writes <identity>.refusals.json for the pr-intake fixture, in --runs-dir and by default in .lean/runs', { timeout: 300000 }, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-refusals-'));
  try {
    const refs = intakeRepo(path.join(tmp, 'repo'));
    const runs = path.join(tmp, 'gate-runs');
    const json = path.join(tmp, 'report.json');
    const args = ['--repo', refs.repo, '--base', refs.base, '--head', refs.head, '--dafny-seconds', '1'];
    // (22 Nov, the lead's word) every check runs and every failure is told at the end, so a red row does not hide the rest
    const fails = [];
    const check = (what, fn) => { try { fn(); console.log(`ok   ${what}`); } catch (e) { fails.push(`${what}: ${String(e.message).split('\n')[0]}`); console.log(`FAIL ${what}: ${String(e.message).split('\n')[0]}`); } };
    const run = spawnSync(process.execPath, [pr, ...args, '--runs-dir', runs, '--json', json], { encoding: 'utf8' });
    check('the run exits 0', () => assert.equal(run.status, 0, run.stderr));
    let report = { rows: [] }; check('the report is read', () => { report = JSON.parse(fs.readFileSync(json, 'utf8')); });
    check('7 rows', () => assert.equal(report.rows.length, 7));
    check('added.ts is NEW', () => assert.equal(report.rows.find((r) => r.file === 'added.ts')?.verdict, 'NEW')); // no equality claim, so no refusal record
    let records = [];
    check('--runs-dir: one run folder, its ledger and its refusals file', () => {
      const [file] = ledgerOf(runs, report.identity, 1);
      const written = JSON.parse(fs.readFileSync(file, 'utf8'));
      assert.equal(written.identity, report.identity);
      records = written.records;
    });
    console.log('refusals: ' + JSON.stringify(records.map(({ check: c, unit, file, location, kind, reason }) => ({ check: c, unit, file, location, kind, reason: String(reason).slice(0, 60) }))));
    check('every record has its shape', () => records.forEach(shape));
    const refusedOrFailed = report.rows.filter((r) => /^(refused|failed):/.test(r.coverage));
    const witnesses = report.rows.filter((r) => r.verdict === 'WITNESS');
    const proposed = records.filter((r) => r.check === 'new:proposed-type');
    // (22 Nov, the lead's word) plain.js: lean reads JavaScript units since 04d0418cde: refused untyped-js, a proposed type,
    // a WITNESS; refused.ts: the fixture rests on eval since f2ecded73e: refused dynamic-eval; loader.ts: the module
    // throws while it loads on both sides: the unit asks (failed:loader), red since 6 Nov by a finding (tests/suite-table.json)
    check('the refused or failed rows', () => assert.deepEqual(refusedOrFailed.map((r) => r.file), ['loader.ts', 'plain.js', 'refused.ts']));
    check('the WITNESS rows', () => assert.deepEqual(witnesses.map((r) => r.file), ['inside.ts', 'plain.js', 'refused.ts']));
    check('one record per refused, failed or witnessed row, and per proposed type', () => assert.equal(records.length, refusedOrFailed.length + witnesses.length + proposed.length));
    check('the records', () => assert.deepEqual(records.map((r) => [r.file, r.kind, r.check]), [
      ['inside.ts', 'witness', 'lane-B'],
      ['loader.ts', 'coverage', 'failed:loader'],
      ['plain.js', 'coverage', 'refused:untyped-js'],
      ['plain.js', 'coverage', 'new:proposed-type'],
      ['plain.js', 'witness', 'lane-B'],
      ['refused.ts', 'coverage', 'refused:dynamic-eval'],
      ['refused.ts', 'witness', 'lane-B'],
    ]));
    check('a skipped row is not a refusal', () => assert.ok(!records.some((r) => ['.env', 'image.bin'].includes(r.file))));
    const at = (file, c) => records.find((r) => r.file === file && r.check === c) ?? {};
    const inside = at('inside.ts', 'lane-B');
    check('inside.ts: its witness', () => {
      assert.deepEqual(inside.location, { start: 1, end: 1 });
      assert.deepEqual(inside.input, report.rows.find((r) => r.file === 'inside.ts').witness.args);
      assert.equal(inside.lines.candidate.file, 'inside.ts');
      assert.equal(inside.lines.candidate.text, 'return x + 2;');
      assert.equal(inside.lines.parent.text, 'return x + 1;');
      assert.match(inside.reason, /^the two versions differ on outcome/);
    });
    check('loader.ts: the load failed (both sides throw while they load)', () => { const loader = at('loader.ts', 'failed:loader'); assert.deepEqual(loader.location, { start: 2, end: 2 }); assert.match(loader.reason, /load failed/); });
    check('plain.js: refused untyped-js, a proposed type, a witness', () => {
      const refused = at('plain.js', 'refused:untyped-js'); assert.deepEqual(refused.location, { start: 1, end: 1 }); assert.equal(refused.advice[0].rule, 'untyped-js');
      assert.match(at('plain.js', 'new:proposed-type').reason, /proposed number/);
      assert.match(at('plain.js', 'lane-B').reason, /^the two versions differ on outcome/);
    });
    check('refused.ts: refused dynamic-eval, its advice, its witness', () => {
      const dyn = at('refused.ts', 'refused:dynamic-eval'); assert.deepEqual(dyn.location, { start: 1, end: 1 });
      assert.equal(dyn.advice[0].rule, 'dynamic-eval'); assert.match(dyn.advice[0].do, /^\[migration\]/);
      const w = at('refused.ts', 'lane-B'); assert.ok(w.input !== undefined && w.lines.candidate.file === 'refused.ts'); assert.match(w.reason, /^the two versions differ on outcome/);
    });
    // the default folder, on a run that reuses the cache: the same identity and the same records
    check('the default folder: one run folder, its ledger, the same records', () => {
      const again = spawnSync(process.execPath, [pr, ...args, '--json', json], { encoding: 'utf8' });
      assert.equal(again.status, 0, again.stderr);
      const second = JSON.parse(fs.readFileSync(json, 'utf8'));
      assert.equal(second.identity, report.identity);
      const [defaultFile] = ledgerOf(path.join(refs.repo, '.lean', 'runs'), report.identity, 1);
      assert.deepEqual(JSON.parse(fs.readFileSync(defaultFile, 'utf8')).records, records);
    });
    // a second run into the same runs folder: two run folders, each with its own refusals file, the same records
    check('a second run into --runs-dir: two run folders, each with the same records', () => {
      const third = spawnSync(process.execPath, [pr, ...args, '--runs-dir', runs, '--json', json], { encoding: 'utf8' });
      assert.equal(third.status, 0, third.stderr);
      for (const f of ledgerOf(runs, report.identity, 2)) assert.deepEqual(JSON.parse(fs.readFileSync(f, 'utf8')).records, records);
    });
    // (the lead's word, 23 Nov) since 1241401158 a preview writes its ledger as every run does: ONE run folder whose rows
    // are all made without running code (every attempt's lanes not-run, or none for an artifact; the walks folder empty;
    // the worker report with 0 units in every group; no draws record), and its refusals file inside
    check('a preview writes one run folder, its rows made without running code, its refusals file inside', () => {
      const previewRuns = path.join(tmp, 'preview-runs');
      const preview = spawnSync(process.execPath, [pr, ...args, '--preview', '--runs-dir', previewRuns, '--json', path.join(tmp, 'preview.json')], { encoding: 'utf8' });
      assert.equal(preview.status, 0, preview.stderr);
      const folders = fs.readdirSync(previewRuns);
      assert.equal(folders.length, 1, `run folders: ${folders.join(', ')}`);
      const run = path.join(previewRuns, folders[0]), names = fs.readdirSync(run);
      const attempts = fs.readdirSync(path.join(run, 'attempts'));
      assert.ok(attempts.length > 0, 'no attempt');
      for (const a of attempts) {
        const lanes = JSON.parse(fs.readFileSync(path.join(run, 'attempts', a, 'terminal.json'), 'utf8')).lanes ?? {};
        assert.ok(Object.values(lanes).every((l) => l === 'not-run'), `attempt ${a}: lanes ${JSON.stringify(lanes)}`);
      }
      assert.deepEqual(fs.existsSync(path.join(run, 'walks')) ? fs.readdirSync(path.join(run, 'walks')) : [], [], 'the walks folder holds a walk');
      const order = JSON.parse(fs.readFileSync(path.join(run, 'worker-report.json'), 'utf8')).order ?? [];
      assert.ok(order.length > 0 && order.every((g) => Array.isArray(g.units) && g.units.length === 0), `worker report order: ${JSON.stringify(order)}`);
      assert.deepEqual(names.filter((n) => /draw/i.test(n)), [], 'a draws record');
      assert.equal(names.filter((n) => n.endsWith('.refusals.json')).length, 1, `files: ${names.join(', ')}`);
    });
    if (fails.length) assert.fail(`${fails.length} check(s) failed:\n${fails.join('\n')}`);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('refusalRecords: a REFUSE row is one record, a caller WITNESS counts, a skipped or passing row gives none', () => {
  const rows = [
    { file: 'a.ts', unit: '(file)', lines: [1, 1], coverage: 'skipped:binary', verdict: null, reason: 'binary', advice: [] },
    { file: 'a.ts', unit: 'ok', lines: [2, 4], coverage: 'checked', verdict: 'PASS-proved', reason: null, advice: [] },
    { file: 'a.ts', unit: 'bad', lines: [5, 9], coverage: 'failed:loader', verdict: 'REFUSE', reason: 'load failed: x', certificate: { lanes: { B: { kind: 'load' } } }, advice: [] },
    { file: 'a.ts', unit: 'asked', lines: [10, 12], coverage: 'checked', verdict: 'ASK', reason: 'unproved', advice: [{ line: 11, rule: 'r', msg: 'm', do: 'd' }] },
    { file: 'a.ts', unit: 'caller', lines: [13, 15], coverage: 'checked', verdict: 'WITNESS', caller: true, reason: null, advice: [],
      witness: { input: 2, args: [7], where: { field: 'outcome', cause: 'callee' }, through: [{ callee: 'leaf' }] } },
    { file: 'a.ts', unit: 'gone', lines: [16, 16], coverage: 'skipped:budget', verdict: null, reason: 'stop at unit 3 of 3', advice: [] },
  ];
  const records = refusalRecords(rows);
  records.forEach(shape);
  assert.deepEqual(records.map((r) => [r.unit, r.kind, r.check]), [['bad', 'refuse', 'lane-B:load'], ['caller', 'witness', 'lane-B']]);
  assert.match(records[0].reason, /\(failed:loader\)$/);
  assert.deepEqual(records[1].location, { start: 13, end: 15 }, 'a witness with no site keeps the unit range');
  assert.deepEqual(records[1].input, [7]);
  assert.match(records[1].reason, /through leaf$/);
});

test('a file absent at base is read as absent whatever language git speaks', { timeout: 120000 }, () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-locale-'));
  try {
    const repo = path.join(tmp, 'repo');
    const env = { ...process.env, GIT_AUTHOR_NAME: 'lean', GIT_AUTHOR_EMAIL: 'lean@localhost', GIT_COMMITTER_NAME: 'lean', GIT_COMMITTER_EMAIL: 'lean@localhost', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
    const git = (...args) => { const r = spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8', env }); assert.equal(r.status, 0, r.stderr); };
    fs.mkdirSync(repo);
    git('init', '-q', '-b', 'main');
    git('commit', '-q', '--allow-empty', '-m', 'Read the empty base');
    fs.writeFileSync(path.join(repo, 'fresh.ts'), 'export function fresh(x: number): number { return x + 1; }\n');
    git('add', 'fresh.ts');
    git('commit', '-q', '-m', 'Read the new file');
    const json = path.join(tmp, 'report.json');
    const french = { ...process.env, LANG: 'fr_BE.UTF-8', LANGUAGE: 'fr', LC_MESSAGES: 'fr_BE.UTF-8' };
    delete french.LC_ALL;
    const run = spawnSync(process.execPath, [pr, '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--dafny-seconds', '1', '--runs-dir', path.join(tmp, 'runs'), '--json', json], { encoding: 'utf8', env: french });
    assert.equal(run.status, 0, run.stderr);
    const [row] = JSON.parse(fs.readFileSync(json, 'utf8')).rows;
    assert.deepEqual([row.unit, row.coverage, row.verdict], ['fresh', 'checked', 'NEW']); // read against its declaration, no parent (design/w1h-new-units.md)
    assert.match(row.reason, /^new file/);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
