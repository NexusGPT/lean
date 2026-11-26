import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { intakeRepo } from './build.mjs';
import { TYPES_UNIT } from '../../../common.mjs';
import { secretPath, selectUnits, coverageOf, budgetValue, runIdentity, unitKey, markdown, intakeMarkdown } from '../../../pr.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const pr = path.resolve(here, '../../../pr.mjs');
export function testIntake() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-intake-test-'));
  try {
    const refs = intakeRepo(path.join(tmp, 'repo'), { removeMissing: true });
    const json = path.join(tmp, 'report.json'), previewJson = path.join(tmp, 'preview.json'), audit = path.join(tmp, 'audit.log');
    const args = ['--repo', refs.repo, '--base', refs.base, '--head', refs.head, '--dafny-seconds', '1'];
    const run = spawnSync(process.execPath, [pr, ...args, '--json', json], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    const report = JSON.parse(fs.readFileSync(json, 'utf8'));
    const rows = report.rows;
    assert.deepEqual(report.stop, { reason: 'none', reached: 5, total: 5 }); // plain.js is a unit row now (refused untyped-js), its lane B run spent; added.ts's module unit is run too
    const want = {
      // non-unit edits come from the change ledger: artifact rows by kind or class, unassigned rows by named reason
      '.env': 'artifact:secret-path', 'image.bin': 'artifact:binary', 'inside.ts': 'checked',
      'loader.ts': 'failed:loader', 'plain.js': 'refused:untyped-js', 'refused.ts': 'refused:dynamic-eval', // code built from a string at run time: outside every static reading, so the fixture's refusal does not move as lean reads more (it was `var`, read since lane w9cn2)
      'gone.ts': 'removed', 'added.ts': 'checked',
    };
    console.log('JSON rows: ' + JSON.stringify(rows.map(({ file, unit, coverage }) => ({ file, unit, coverage }))));
    assert.equal(rows.length, 8, 'every changed fixture unit has a row, including .env, the deleted gone.ts and the added added.ts');
    assert.deepEqual(Object.fromEntries(rows.map((r) => [r.file, r.coverage])), want);
    assert.equal(new Set(rows.map((r) => r.coverage)).size, 7); // added.ts and inside.ts are checked; loader.ts failed:loader
    // (the lead's word, 21 Nov) loader.ts's module throws at evaluation (JSON.parse of an invalid text) and lane B still
    // runs its unit on both sides: its change (x + 1 to x + 2) is a witness, where the row once read failed:loader.
    // (the lead's word, 23 Nov, ed10721f23) that throw is the module's own, with no call into lean's world before it: the
    // module never loads on either side in reality, so no run calls its function: the load fails on both sides
    { const loader = rows.find((r) => r.file === 'loader.ts'); assert.deepEqual([loader.unit, loader.verdict, loader.coverage], ['loader', 'ASK', 'failed:loader']); }
    // a file the parent does not have: its top-level statements are its module unit's (common.mjs MODULE_UNIT), never an
    // unassigned row; lane B evaluates it alone, as a function the parent does not hold is run: NEW, no equality claim
    const added = rows.find((r) => r.file === 'added.ts');
    assert.deepEqual([added.unit, added.lines, added.verdict, added.laneB, added.coverage], ['(module)', [1, 2], 'NEW', 'NEW', 'checked']);
    assert.ok(added.editIds.length === 2 && !rows.some((r) => r.file === 'added.ts' && r.decision === 'unassigned'), 'both added lines are the module unit\'s');
    // a unit of a deleted file is a row of its own: the parent's name and lines, no lane, no verdict, no unit spent
    const gone = rows.find((r) => r.file === 'gone.ts');
    assert.deepEqual([gone.unit, gone.lines, gone.decision, gone.verdict, gone.reason], ['gone', [1, 1], 'removed', null, 'present at the parent, absent at the head']);
    assert.ok(gone.laneA === undefined && gone.laneB === undefined && gone.certificate === undefined, 'no lane ran on it');
    assert.ok(!report.order.some((g) => g.units.some((u) => u.unit === 'gone')), 'a removed unit is not in the spending list');
    const refused = rows.find((r) => r.file === 'refused.ts');
    assert.equal(refused.laneA, null);
    assert.equal(refused.laneB, 'WITNESS');
    assert.equal(refused.verdict, 'WITNESS');
    fs.writeFileSync(audit, '');
    const preview = spawnSync(process.execPath, ['--import', path.join(here, 'preview-audit.mjs'), pr, ...args, '--preview', '--json', previewJson], { encoding: 'utf8', env: { ...process.env, LEAN_INTAKE_AUDIT: audit } });
    assert.equal(preview.status, 0, preview.stderr);
    const intake = JSON.parse(fs.readFileSync(previewJson, 'utf8'));
    assert.deepEqual(intake.map((r) => [r.file, r.unit]), rows.map((r) => [r.file, r.unit]));
    // a ledger row is decided at intake (ASK with its reason); a unit row waits for its lanes
    assert.ok(intake.every((r) => r.coverage && r.decision && r.reason && r.verdict === (['artifact', 'unassigned'].includes(r.decision) ? 'ASK' : null)));
    // the two units a full run would check end the preview as a terminal row, `skipped:preview` (never a non-terminal `pending`)
    assert.equal(intake.filter((r) => r.coverage === 'skipped:preview').length, 3);
    // the removed unit names the deletion edits of the change ledger that route to it
    const { editIds: goneEdits, references: goneRefs, ...goneRow } = intake.find((r) => r.file === 'gone.ts');
    assert.ok(Array.isArray(goneEdits) && goneEdits.length > 0, 'the removed unit carries its edit identities');
    // (be61f999c4, design/removed-references.md) a removed unit no comparison holds carries what names it on either side:
    // here nothing does (no file of either side holds the word, no first place, no other file)
    assert.deepEqual([goneRefs?.word, goneRefs?.counts, goneRefs?.first, goneRefs?.otherFiles], ['gone', { base: 0, head: 0 }, { base: null, head: null }, { base: [], head: [] }], `the removed unit's references: ${JSON.stringify(goneRefs).slice(0, 300)}`);
    // (the lead, 26 Nov) since the static route record is on every row (09e83c7cd9), the removed unit carries the route it had at the parent
    assert.deepEqual(goneRow, { file: 'gone.ts', unit: 'gone', lines: [1, 1], coverage: 'removed', decision: 'removed', verdict: null, reason: 'present at the parent, absent at the head', advice: [],
      records: [{ kind: 'unit:route', side: 'parent', shape: 'top-level-export', access: 'public', binding: 'gone' }] });
    assert.equal(fs.readFileSync(audit, 'utf8'), '', 'no lane process, sandbox, or secret read');
    assert.ok(!preview.stdout.includes('## Verdicts') && preview.stdout.includes('| coverage | decision | reason |'));
    console.log('Preview: 8 matching rows; 3 skipped:preview; 0 lane processes; 0 sandbox executions; 0 secret reads');
    for (const file of ['.env', 'nested/.env.local', 'a.pem', 'a.key', 'id_rsa.pub', 'a.p12', 'a.pfx', 'a.jks']) assert.ok(secretPath(file), file);
    assert.ok(!secretPath('environment.ts'));
    const changes = Object.freeze([Object.freeze({ file: 'a.ts', units: Object.freeze([Object.freeze({ name: 'a', start: 1, end: 1, findings: Object.freeze([]) })]) })]);
    assert.deepEqual(selectUnits(changes), selectUnits(changes));
    assert.equal(coverageOf({ verdict: 'PASS-bounded', certificate: { lanes: { A: { verdict: 'ASK:timeout' } } } }), 'checked');
    assert.equal(coverageOf({ verdict: 'ASK', certificate: { lanes: { B: { verdict: 'ASK', reason: 'input 0: timeout' } } } }), 'failed:timeout');
    assert.equal(coverageOf({ verdict: 'ASK', certificate: { lanes: { B: { verdict: 'ASK:harness' } } } }), 'failed:harness');
    assert.equal(coverageOf({ verdict: 'ASK', certificate: { lanes: { A: { verdict: 'ASK:translation-defect' } } } }), 'failed:translation-defect');
    assert.equal(coverageOf({ verdict: 'ASK', certificate: { lanes: { A: { verdict: 'ASK:interface' } } } }), 'checked');
    for (const value of [-1, Infinity, NaN, '', undefined]) assert.throws(() => budgetValue(value, '--time-budget'));
    assert.throws(() => budgetValue(1.5, '--unit-budget', true));
    assert.equal(budgetValue(null, '--time-budget'), null);
    assert.equal(budgetValue(0, '--unit-budget', true), 0);
    assert.equal(budgetValue(0.5, '--time-budget'), 0.5);
    const budgets = [
      ['time', '--time-budget', '1', 'time-budget'],
      ['unit', '--unit-budget', '2', 'unit-budget'],
    ];
    for (const [label, flag, value, reason] of budgets) {
      const target = path.join(tmp, label + '.json');
      const result = spawnSync(process.execPath, [pr, ...args, flag, value, '--json', target], { encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr);
      const partial = JSON.parse(fs.readFileSync(target, 'utf8'));
      const skipped = partial.rows.filter((r) => r.coverage === 'skipped:budget');
      assert.equal(partial.stop.reason, reason);
      assert.ok(partial.stop.reached < partial.stop.total);
      if (label === 'unit') assert.equal(partial.stop.reached, 2);
      assert.ok(skipped.length > 0);
      assert.ok(skipped.every((r) => r.reason === `stop at unit ${partial.stop.reached + 1} of ${partial.stop.total}`));
      assert.match(result.stdout, new RegExp(`stopped: ${reason} after ${partial.stop.reached} of ${partial.stop.total} units`));
      assert.deepEqual(partial.order.map((g) => g.group), ['changed', 'callers', 'heap']);
      assert.deepEqual(partial.order[0].units.map((u) => u.unit), ['(module)', 'inside', 'loader', 'plain', 'refused']);
      assert.deepEqual(partial.order[2].units, []);
      console.log(label + ' budget JSON: ' + JSON.stringify({ stop: partial.stop, skipped: skipped.map(({ file, unit, coverage, reason }) => ({ file, unit, coverage, reason })) }));
    }
    const comment = path.resolve(here, '../../../ci/comment.mjs');
    const stoppedJSON = path.join(tmp, 'comment.json');
    for (const [block, code] of [['ask', 1], ['witness', 1], ['none', 0]]) {
      const result = spawnSync(process.execPath, [comment, ...args, '--unit-budget', '0', '--max-functions', '1', '--block', block, '--json', stoppedJSON], { encoding: 'utf8' });
      assert.equal(result.status, code, result.stderr);
      assert.match(result.stdout, /<sub>.*stopped: unit-budget after 0 of 5 units/);
      if (block !== 'none') assert.match(result.stderr, /::error::lean stopped: unit-budget/);
      console.log('comment --block ' + block + ': EXIT ' + result.status);
    }
    const commentCases = spawnSync(process.execPath, [path.resolve(here, '../../../ci/comment.test.mjs'), '--budget-only', '--budget-report', stoppedJSON], { encoding: 'utf8' });
    console.log(commentCases.stdout);
    assert.equal(commentCases.status, 0, commentCases.stderr + commentCases.stdout);
    const budgetPreview = spawnSync(process.execPath, ['--import', path.join(here, 'preview-audit.mjs'), pr, ...args, '--preview', '--time-budget', '0', '--unit-budget', '0', '--json', previewJson], { encoding: 'utf8', env: { ...process.env, LEAN_INTAKE_AUDIT: audit } });
    assert.equal(budgetPreview.status, 0, budgetPreview.stderr);
    assert.deepEqual(JSON.parse(fs.readFileSync(previewJson, 'utf8')), intake);
    assert.equal(fs.readFileSync(audit, 'utf8'), '');
    const ordered = intakeRepo(path.join(tmp, 'ordered'));
    const git = (...command) => {
      const r = spawnSync('git', ['-C', ordered.repo, ...command], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'lean', GIT_AUTHOR_EMAIL: 'lean@localhost', GIT_COMMITTER_NAME: 'lean', GIT_COMMITTER_EMAIL: 'lean@localhost', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' } });
      assert.equal(r.status, 0, r.stderr);
      return r.stdout.trim();
    };
    const insideFile = path.join(ordered.repo, 'inside.ts');
    fs.appendFileSync(insideFile, 'export function caller(x: number): number { return inside(x); }\n');
    fs.writeFileSync(path.join(ordered.repo, 'z.ts'), 'export function last(x: number): number { return x + 1; }\n');
    git('add', '.');
    git('commit', '-qm', 'Read the caller before the changed files');
    const before = git('rev-parse', 'HEAD');
    fs.writeFileSync(insideFile, fs.readFileSync(insideFile, 'utf8').replace('x + 2', 'x + 3'));
    fs.writeFileSync(path.join(ordered.repo, 'z.ts'), 'export function last(x: number): number { return x + 2; }\n');
    const orderJSON = path.join(tmp, 'order.json');
    const orderRun = spawnSync(process.execPath, [pr, '--repo', ordered.repo, '--base', before, '--unit-budget', '0', '--json', orderJSON], { encoding: 'utf8' });
    assert.equal(orderRun.status, 0, orderRun.stderr);
    const orderedReport = JSON.parse(fs.readFileSync(orderJSON, 'utf8'));
    assert.deepEqual(orderedReport.order.map((g) => [g.group, g.units.map((u) => u.unit)]), [['changed', ['inside', 'last']], ['callers', ['caller']], ['heap', []]]);
    assert.deepEqual(orderedReport.stop, { reason: 'unit-budget', reached: 0, total: 3 });
    assert.ok(orderedReport.rows.some((r) => r.unit === 'caller' && r.caller && r.coverage === 'skipped:budget'));
    console.log('Order: changed inside,last; callers caller; heap empty; all three rows skipped at zero units');
    // a function deleted from a file that stays is a removed row too; the unit beside the deleted lines is not a changed unit
    fs.writeFileSync(path.join(ordered.repo, 'z.ts'), 'export function other(x: number): number { return x; }\nexport function last(x: number): number { return x + 1; }\n');
    git('add', 'z.ts');
    git('commit', '-qm', 'Read two units in z.ts');
    const twoUnits = git('rev-parse', 'HEAD');
    fs.writeFileSync(path.join(ordered.repo, 'z.ts'), 'export function other(x: number): number { return x; }\n');
    const goneJSON = path.join(tmp, 'removed-function.json');
    const gonePreview = spawnSync(process.execPath, ['--import', path.join(here, 'preview-audit.mjs'), pr, '--repo', ordered.repo, '--base', twoUnits, '--preview', '--json', goneJSON], { encoding: 'utf8', env: { ...process.env, LEAN_INTAKE_AUDIT: audit } });
    assert.equal(gonePreview.status, 0, gonePreview.stderr);
    const goneRows = JSON.parse(fs.readFileSync(goneJSON, 'utf8')).filter((r) => r.file === 'z.ts'); // inside.ts still holds the earlier uncommitted edit
    assert.deepEqual(goneRows.map((r) => [r.file, r.unit, r.coverage, r.lines]), [['z.ts', 'last', 'removed', [2, 2]]], 'the deleted function is the only row; other is untouched');
    console.log('Removed function: ' + JSON.stringify(goneRows.map(({ file, unit, lines, coverage }) => ({ file, unit, lines, coverage }))));
    const identityParts = { base: 'base', head: 'head', unitSet: [{ file: 'a.ts', unit: 'a' }, { file: 'b.ts', unit: 'b' }],
      leanVersion: 'lean', libraryTableHash: 'library', adviceTableHash: 'advice', dafnyVersion: 'dafny' };
    assert.equal(runIdentity(identityParts), runIdentity({ ...identityParts, unitSet: [...identityParts.unitSet].reverse() }));
    for (const key of ['base', 'head', 'leanVersion', 'libraryTableHash', 'adviceTableHash', 'dafnyVersion']) {
      assert.notEqual(runIdentity(identityParts), runIdentity({ ...identityParts, [key]: 'changed' }), key);
    }
    const keyParts = { parentText: 'parent', candidateText: 'candidate', calleeSummaries: { parent: [], candidate: [] }, fileContext: {}, imports: {}, tsconfig: {},
      flags: { n: 100, seed: 1, dafnySeconds: 30, project: true, deep: false, scope: false, adapters: {} } };
    for (const key of ['parentText', 'candidateText', 'calleeSummaries', 'fileContext', 'imports', 'tsconfig']) {
      assert.notEqual(unitKey(keyParts), unitKey({ ...keyParts, [key]: 'changed' }), key);
    }
    for (const key of Object.keys(keyParts.flags)) {
      assert.notEqual(unitKey(keyParts), unitKey({ ...keyParts, flags: { ...keyParts.flags, [key]: 'changed' } }), key);
    }
    testRunIdentity();
    return '8 rows; 7 coverage values; an added file\'s module unit is NEW; preview has no lane process; refusal keeps WITNESS; budgets and comment stops pass';
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log('PASS pr intake: ' + testCommentOnly() + '; ' + testIntake()); }
  catch (e) { console.error(e.stack); process.exitCode = 1; }
}

// This fixture keeps one unrelated unit beside a chain of callers.
export function testRunIdentity() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-identity-test-'));
  const program = process.env.LEAN_IDENTITY_PR ? fs.realpathSync(process.env.LEAN_IDENTITY_PR) : pr;
  try {
    const refs = intakeRepo(path.join(tmp, 'repo'));
    const git = (...args) => {
      const result = spawnSync('git', ['-C', refs.repo, ...args], { encoding: 'utf8', env: { ...process.env,
        GIT_AUTHOR_NAME: 'lean', GIT_AUTHOR_EMAIL: 'lean@localhost', GIT_COMMITTER_NAME: 'lean',
        GIT_COMMITTER_EMAIL: 'lean@localhost', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' } });
      assert.equal(result.status, 0, result.stderr);
      return result.stdout.trim();
    };
    const source = path.join(refs.repo, 'chain.ts');
    fs.writeFileSync(path.join(refs.repo, 'types.ts'), 'export type Marker = number;\n');
    const config = path.join(refs.repo, 'tsconfig.json');
    fs.writeFileSync(config, JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { '@local/*': ['./*'] } } }));
    fs.writeFileSync(source, [
      "import type { Marker } from '@local/types';",
      'type Local = number;',
      'const offset: Local = 0;',
      'export function leaf(x: number): number { return x + 1; }',
      'export function middle(x: number): number { return leaf(x); }',
      'export function caller(x: number): number { return middle(x); }',
      'export function other(x: number): number { return x + 1; }',
      '',
    ].join('\n'));
    git('add', 'chain.ts', 'types.ts', 'tsconfig.json');
    git('commit', '-qm', 'Read the original call chain');
    const base = git('rev-parse', 'HEAD');
    fs.writeFileSync(source, fs.readFileSync(source, 'utf8').replace('x + 1', 'x + 2').replace('x + 1', 'x + 3'));
    git('add', 'chain.ts');
    git('commit', '-qm', 'Read the changed leaf and unrelated unit');
    const cache = path.join(tmp, 'cache');
    const run = (label, extra = []) => {
      const json = path.join(tmp, label + '.json');
      const start = performance.now();
      const result = spawnSync(process.execPath, [program, '--repo', refs.repo, '--base', base, '--head', 'HEAD',
        '--n', '10', '--dafny-seconds', '1', '--cache-dir', cache, '--json', json, ...extra], { encoding: 'utf8' });
      const ms = performance.now() - start;
      assert.equal(result.status, 0, result.stderr + result.stdout);
      if (result.stderr) console.log(result.stderr.trim());
      const report = JSON.parse(fs.readFileSync(json, 'utf8'));
      console.log('Identity ' + label + ' rows: ' + report.rows.map((r) => r.unit + '=' + r.coverage).join(', '));
      console.log('Identity ' + label + ' wall ms: ' + ms.toFixed(3));
      assert.match(report.identity, /^[a-f0-9]{64}$/);
      assert.ok(result.stdout.includes('Identity: ' + report.identity));
      for (const row of report.rows) if (!['artifact', 'unassigned'].includes(row.decision)) assert.ok(row.certificate?.identity); // a ledger row runs no lane, so it has no certificate
      return { report, ms };
    };
    const cacheBytes = () => Object.fromEntries(fs.readdirSync(cache).filter((name) => name.endsWith('.json')).sort().map((name) => [name, fs.readFileSync(path.join(cache, name), 'utf8')]));
    const first = run('first');
    assert.deepEqual(first.report.rows.map((r) => r.unit), ['leaf', 'other', 'middle', 'caller']);
    assert.ok(first.report.rows.every((r) => r.coverage === 'checked'));
    assert.ok(first.report.rows.every((r) => r.certificate.identity === first.report.identity));
    const bytes = cacheBytes();
    const second = run('second', ['--reuse']);
    assert.equal(first.report.identity, second.report.identity);
    assert.ok(second.report.rows.every((r) => r.coverage === 'reused'));
    assert.deepEqual(cacheBytes(), bytes, 'cache files must remain byte identical on a hit');
    for (const row of first.report.rows) {
      const reused = second.report.rows.find((r) => r.unit === row.unit);
      assert.equal(JSON.stringify(reused.certificate), JSON.stringify(row.certificate));
      console.log('Identity certificate ' + row.unit + ': ' + createHash('sha256').update(JSON.stringify(row.certificate)).digest('hex') + ' byte identical');
      assert.match(reused.note, /^reused from [a-f0-9]{12}$/);
    }
    console.log('Identity first report and certificates: ' + first.report.identity);
    console.log('Identity certificates: 4 byte identical; cache files: 4 byte identical');
    console.log('Identity second percent of first: ' + (100 * second.ms / first.ms).toFixed(3));
    fs.writeFileSync(source, fs.readFileSync(source, 'utf8').replace('x + 2', 'x + 4'));
    git('add', 'chain.ts');
    git('commit', '-qm', 'Read the next leaf change');
    const changed = run('callee');
    assert.notEqual(changed.report.identity, first.report.identity);
    const actual = Object.fromEntries(changed.report.rows.map((r) => [r.unit, r.coverage]));
    assert.deepEqual(actual, { leaf: 'checked', other: 'reused', middle: 'checked', caller: 'checked' },
      'Changed callee texts must invalidate both direct and transitive callers');
    const fresh = run('fresh', ['--fresh']);
    assert.ok(fresh.report.rows.every((r) => r.coverage === 'checked'));
    assert.ok(fresh.report.rows.every((r) => r.certificate.identity === fresh.report.identity));
    console.log('Identity fresh: 0 reused; report and new certificate identities agree');
    // A head commit is read from that commit's tree only, so each dependency change is committed; the change ledger then
    // adds its own rows for the edited import and config files (the import file's type-only edit is its types unit's,
    // design/w1f-module-units.md), and the guard reads the four unit rows of the file that imports it.
    const unitRows = (report) => report.rows.filter((r) => !['artifact', 'unassigned'].includes(r.decision) && r.unit !== TYPES_UNIT);
    fs.writeFileSync(path.join(refs.repo, 'types.ts'), 'export type Marker = string;\n');
    git('add', 'types.ts');
    git('commit', '-qm', 'Read the changed import');
    const imported = run('import');
    assert.ok(unitRows(imported.report).length === 4 && unitRows(imported.report).every((r) => r.coverage === 'checked'), 'a direct project import must invalidate the file');
    fs.appendFileSync(config, '\n');
    git('add', 'tsconfig.json');
    git('commit', '-qm', 'Read the changed config');
    const configured = run('config');
    assert.ok(unitRows(configured.report).length === 4 && unitRows(configured.report).every((r) => r.coverage === 'checked'), 'resolved config contents must invalidate the file');
    fs.writeFileSync(source, fs.readFileSync(source, 'utf8').replace('offset: Local = 0', 'offset: Local = 1'));
    git('add', 'chain.ts');
    git('commit', '-qm', 'Read the changed module constant');
    const outside = run('outside');
    // the module constant's own edit is the module unit's (common.mjs MODULE_UNIT): a fifth row, checked; the four function rows are invalidated
    const functionRows = unitRows(outside.report).filter((r) => r.unit !== '(module)');
    assert.ok(functionRows.length === 4 && functionRows.every((r) => r.coverage === 'checked'), 'text outside functions must invalidate the file');
    assert.ok(unitRows(outside.report).filter((r) => r.unit === '(module)').map((r) => r.coverage).join() === 'checked', 'the module-level edit is checked as the module unit');
    console.log('Identity dependency guards: direct import, resolved config and module constant each invalidate all 4 rows');
    return 'run identity and cache pass';
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// Only a function unit enters the verdict table and its counts. Every other row is an intake row: an artifact (here a
// config file), an unassigned edit, and an edit of comments and blank lines only, which carries no verdict at all. The
// change ledger reads "comments and blank lines only" from the parsed tree: a line inside a block comment is comment,
// a line of a template literal that starts with `//` is the literal's text (code), and a comment the compiler reads (a
// triple-slash reference) is not inert. The fixture holds each shape once beside one function whose body changes.
export function testCommentOnly() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-comment-only-test-'));
  try {
    const refs = intakeRepo(path.join(tmp, 'repo'), { sides: path.join(here, 'comment-only') });
    const args = ['--repo', refs.repo, '--base', refs.base, '--head', refs.head, '--no-project', '--runs-dir', path.join(tmp, 'runs'), '--cache-dir', path.join(tmp, 'cache')];
    const previewJson = path.join(tmp, 'preview.json');
    const preview = spawnSync(process.execPath, [pr, ...args, '--preview', '--json', previewJson], { encoding: 'utf8' });
    assert.equal(preview.status, 0, preview.stderr);
    const rows = Object.assign(JSON.parse(fs.readFileSync(previewJson, 'utf8')), { values: null }); // a bare array's `values` is Array.prototype.values
    const at = (lines) => rows.find((r) => r.file === 'notes.ts' && JSON.stringify(r.lines) === JSON.stringify(lines));
    // the two tree cases: the template line (old 4, new 5) is code, the module's evaluation runs it, so it is the module
    // unit's (common.mjs MODULE_UNIT: a row of its own, the whole file's lines); the block comment's inside line (old 8, new 9) is comment
    const moduleRow = rows.find((r) => r.file === 'notes.ts' && r.unit === '(module)');
    assert.deepEqual([[moduleRow?.coverage, !!moduleRow?.inert, moduleRow?.editIds?.length], [at([8, 9])?.coverage, !!at([8, 9])?.inert]],
      [['skipped:preview', false, 2], ['unassigned:comment', true]], 'a `//` line of a template literal is code (the module unit\'s, both sides); a line inside /* */ is comment');
    const inert = rows.filter((r) => r.inert);
    // five groups change no token: the added top comment, the block comment's inside line (both sides), the comment above
    // the class (both sides), the blank line, the comment between the two methods
    assert.deepEqual(inert.map((r) => [r.coverage, r.lines]).sort(), [['unassigned:comment', [15, 17]], ['unassigned:comment', [2, 2]], ['unassigned:comment', [24, 24]], ['unassigned:comment', [8, 9]], ['unassigned:whitespace', [16, 16]]].sort(),
      'every edit that changes no token outside comments and blank lines is inert');
    assert.ok(inert.every((r) => r.decision === 'unassigned' && r.verdict === null), 'an inert row is unassigned and carries no verdict');
    assert.deepEqual(rows.filter((r) => !r.inert).map((r) => [r.coverage, r.verdict]).sort(),
      [['artifact:data', 'ASK'], ['skipped:preview', null], ['skipped:preview', null], ['skipped:preview', null]],
      'the JSON file stays undecided (ASK) in the data, data by its own keys (lane da-file-kind: the config in its name decides nothing); the function, the module unit and the types unit (the reference directive: typed.mjs reads it) are previewed');
    const md = markdown(rows, 'base', 'head');
    const table = md.split('## Change ledger')[0];
    assert.deepEqual(table.split('\n').filter((l) => /^\| (notes\.ts|app\.config\.json) \|/.test(l)).map((l) => l.split('|')[2].trim()).sort(), ['`(module)` (1-29)', '`(types)` (1-29)', '`bump` (12-14)'], 'the verdict table holds the changed function, the module unit and the types unit');
    assert.match(md, /3 changed function\(s\): \*\*0 in scope · 0 WITNESS · 0 PASS-proved · 0 PASS-decided · 0 PASS-bounded · 0 ASK · 0 REFUSE · 0 NEW\*\*/);
    const intake = intakeMarkdown(rows).split('\n');
    assert.equal(intake.filter((l) => /\| unassigned:(comment|whitespace) \| unassigned \|/.test(l)).length, 5, 'the intake table lists the five inert groups as unassigned');
    assert.equal(intake.filter((l) => /\| (artifact:data \| artifact|unassigned:directive comment \| unassigned|unassigned:module-level statement \| unassigned) \|/.test(l)).length, 1, 'and the one undecided intake row');
    // the plain run prints the intake table before the verdicts, as the comment does; no lane runs at a zero unit budget
    const plain = spawnSync(process.execPath, [pr, ...args, '--unit-budget', '0'], { encoding: 'utf8' });
    assert.equal(plain.status, 0, plain.stderr);
    assert.ok(plain.stdout.indexOf('## Intake') >= 0 && plain.stdout.indexOf('## Intake') < plain.stdout.indexOf('## Verdicts'), 'the run prints intake, then verdicts');
    assert.match(plain.stdout, /3 changed function\(s\): \*\*.* 0 ASK · 0 REFUSE · 0 NEW\*\*/);
    assert.equal(plain.stdout.split('## Verdicts')[1].split('## Change ledger')[0].split('\n').filter((l) => /artifact:|unassigned:/.test(l)).length, 0, 'no intake row in the run\'s verdict table');
    const comment = spawnSync(process.execPath, [path.resolve(here, '../../../ci/comment.mjs'), ...args, '--unit-budget', '0', '--block', 'ask'], { encoding: 'utf8' });
    assert.match(comment.stdout, /3 changed function\(s\): \*\*.* 0 ASK · 0 REFUSE · 0 NEW\*\*/, 'the comment renders the same counts');
    // a blocking level still reads the data: an undecided intake row blocks, an inert one never does
    const blocked = [...comment.stderr.matchAll(/::error file=([^,]+),line=(\d+)::lean ASK/g)].map((m) => m[1] + ':' + m[2]).sort();
    assert.deepEqual(blocked, ['app.config.json:1'], 'the config file blocks under --block ask; no inert row does, nor a unit the budget skipped (the directive is the types unit\'s)');
    return 'only the changed function, the module unit and the types unit are verdict rows; 5 inert groups and 1 undecided intake row stay in intake; template line is code (the module unit\'s), block comment line is comment; run and comment agree; blocking reads the data';
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
