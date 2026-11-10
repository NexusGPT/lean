import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { prReport } from '../pr.mjs';
// Reproduce the frozen former-empty cohort and terminal accounting without changing any benchmark file.
if (process.argv.includes('--measure')) {
  const arg = flag => process.argv[process.argv.indexOf(flag) + 1];
  const bm = path.resolve(arg('--measure')), results = path.resolve(arg('--results')), output = path.resolve(arg('--out'));
  const readJSON = f => JSON.parse(fs.readFileSync(f, 'utf8'));
  const caseFiles = dir => fs.readdirSync(dir).filter(f => f.endsWith('.json')).map(f => readJSON(path.join(dir, f)));
  const previous = caseFiles(path.join(bm, 'runs/lanes12-92eebd9/cases'));
  const current = caseFiles(path.join(results, 'cases'));
  const empty = new Set(previous.filter(c => c.report && !c.report.rows.length).map(c => c.id));
  const defects = readJSON(path.join(bm, 'manifests/lane1-public-defects.v1.json')).records;
  const records = defects.filter(r => empty.has(r.id));
  const { buildChangeManifest, routeChanges } = await import('./ledger.mjs');
  const cases = [], incidence = {}, primary = {};
  const priority = ['object-literal member', 'exported property assignment', 'module-level statement', 'untyped JavaScript file', 'comment', 'whitespace'];
  for (const rec of records) {
    const ledger = routeChanges(buildChangeManifest({ repo: rec.repository.local_clone, base: rec.before.commit, head: rec.after.commit }));
    const reasons = [...new Set(ledger.edits.filter(e => e.primary.kind === 'unassigned').map(e => e.primary.reason))].sort();
    const artifacts = [...new Set(ledger.edits.filter(e => e.primary.kind === 'artifact').map(e => e.primary.reason))].sort();
    for (const reason of reasons) incidence[reason] = (incidence[reason] ?? 0) + 1;
    const bucket = priority.find(r => reasons.includes(r)) ?? (reasons.length ? reasons.join(' + ') : 'artifact-only');
    primary[bucket] = (primary[bucket] ?? 0) + 1;
    const actual = current.find(r => r.id === rec.id);
    cases.push({ id: rec.id, ledger: ledger.id, edits: ledger.edits.length, reasons, artifacts, primary: bucket,
      reconciled: ledger.reconciliation.complete, reported: !!actual?.report?.rows?.length });
  }
  const summaries = rs => ({ cases: rs.length, errors: rs.filter(r => r.error).map(r => ({ id: r.id, error: r.error })),
    emptyReports: rs.filter(r => r.report && !r.report.rows?.length).map(r => r.id),
    rows: rs.reduce((n, r) => n + (r.report?.rows?.length ?? 0), 0) });
  const reports = current.flatMap(r => r.report ? [r.report] : []);
  const expected = reports.reduce((n, r) => n + (r.reconciliation?.expected?.length ?? 0), 0);
  const terminal = reports.reduce((n, r) => n + (r.reconciliation?.terminal?.length ?? 0), 0);
  const result = { before: summaries(previous), after: summaries(current), cohort: cases.length, priority, primary, incidence,
    reconciliation: { reports: reports.length, complete: reports.filter(r => r.reconciliation?.complete).length,
      expected, terminal, missing: reports.flatMap(r => r.reconciliation?.missing ?? []), unexpected: reports.flatMap(r => r.reconciliation?.unexpected ?? []) },
    cases };
  fs.writeFileSync(output, JSON.stringify(result, null, 1));
  console.log(JSON.stringify({ ...result, cases: undefined }, null, 1));
  process.exit(0);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const tmp = fs.mkdtempSync(path.join(root, '.ledger-test-'));
const git = (...args) => {
  const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } });
  assert.equal(r.status, 0, r.stderr); return r.stdout.trim();
};
const write = (name, text) => { fs.mkdirSync(path.dirname(path.join(tmp, name)), { recursive: true }); fs.writeFileSync(path.join(tmp, name), text); };
try {
  git('init', '-q');
  write('object.ts', 'module.exports = { method(x: number) { return x + 1; }, api: { inner(x: number) { return x * 2; } } };\n'); // the direct member is a listed unit (exported-units); the nested member is not
  write('package-lock.json', '{"lockfileVersion":1}\n'); write('asset.bin', Buffer.from([0, 1]));
  write('mode.txt', 'mode\n'); write('move.ts', 'export function moved(x: number) { return x; }\n');
  write('deleted.ts', 'export function gone() { return 1; }\n');
  git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
  write('object.ts', 'module.exports = { method(x: number) { return x + 2; }, api: { inner(x: number) { return x * 3; } } };\n');
  write('package-lock.json', '{"lockfileVersion":2}\n'); write('asset.bin', Buffer.from([0, 2]));
  fs.chmodSync(path.join(tmp, 'mode.txt'), 0o755); git('mv', 'move.ts', 'moved.ts');
  git('rm', 'deleted.ts'); write('empty.ts', ''); write('bad.ts', 'export function ( {\n');
  git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
  if (!process.argv.includes('--frame-only')) {
  const rows = await prReport({ repo: tmp, base, head, preview: true, project: false });
  // (lane hs-edits-outside) the nested member's code runs only when inner is called: it is the deferred unit's (read by its own hunks' emit; a preview reads none)
  assert(rows.some(r => r.file === 'object.ts' && r.unit === '(deferred)' && r.editIds?.length), 'an unlisted (nested) object member is the deferred unit\'s row');
  assert(rows.some(r => r.file === 'object.ts' && /method/.test(r.unit ?? '') && !/object-literal member/.test(r.reason ?? '')), 'a direct member of an exported literal is a listed unit, not a ledger row');
  assert(rows.some(r => r.file === 'asset.bin' && r.coverage === 'artifact:binary'), 'binary artifact row');
  assert(rows.some(r => r.file === 'package-lock.json' && r.coverage === 'artifact:lockfile'), 'lockfile artifact row');
  }
  const { buildChangeManifest, routeChanges, reconcileEdits } = await import('./ledger.mjs');
  const m = buildChangeManifest({ repo: tmp, base, head });
  assert.equal(m.files.length, 8);
  assert(m.files.some(f => f.kind === 'mode-only'));
  assert(m.files.some(f => f.kind === 'rename/move' && f.oldPath === 'move.ts' && f.newPath === 'moved.ts'));
  if (!process.argv.includes('--frame-only')) {
  routeChanges(m);
  assert(m.edits.some(e => e.primary.reason === 'parse-failure'));
  assert(m.edits.some(e => e.primary.kind === 'unit' && e.primary.unit === 'gone' && e.primary.side === 'old'));
  const r = reconcileEdits(m);
  assert.equal(r.complete, true); assert.deepEqual([...r.unit, ...r.artifact, ...r.unassigned].sort(), r.expected.slice().sort());
  assert.throws(() => reconcileEdits({ ...m, edits: [...m.edits, m.edits[0]] }), /duplicate/);
  assert.deepEqual(routeChanges(buildChangeManifest({ repo: tmp, base, head })).edits, m.edits, 'identities are reproducible');
  }
  write('mixed.ts', 'export function f() { return 1; } module.exports.x = 1;\n');
  git('add', '-A'); git('commit', '-qm', 'mixed base'); const mixedBase = git('rev-parse', 'HEAD');
  write('mixed.ts', 'export function f() { return 2; } module.exports.x = 2;\n');
  const mixed = routeChanges(buildChangeManifest({ repo: tmp, base: mixedBase, head: 'WORKTREE' }));
  assert(mixed.edits.some(e => e.primary.kind === 'unit' && e.primary.unit === 'f'));
  assert(mixed.edits.some(e => e.primary.kind === 'unit' && e.primary.unit === '(module)' && e.context?.reason === 'exported property assignment'), 'a same-line unit must not swallow a module-level edit: the exports write is the module unit\'s');
  assert.equal(reconcileEdits(mixed).complete, true);
  // A top-level statement outside every listed unit is the module unit's (common.mjs MODULE_UNIT): one unit per file, its
  // statements in init order, routed and run like any unit; a function's own edit stays its function's.
  const { ledgerRows: ledgerRowsOf } = await import('./ledger.mjs');
  write('init.ts', "import { register } from 'host';\nexport function g(x: number) { return x + 1; }\nregister('a', 1);\nregister('b', 1);\n");
  git('add', '-A'); git('commit', '-qm', 'init base'); const initBase = git('rev-parse', 'HEAD');
  write('init.ts', "import { register } from 'host';\nexport function g(x: number) { return x + 2; }\nregister('a', 2);\nregister('b', 1);\nregister('c', 1);\n");
  const init = routeChanges(buildChangeManifest({ repo: tmp, base: initBase, head: 'WORKTREE' }));
  const initEdits = init.edits.filter(e => e.file === 'init.ts');
  assert(initEdits.filter(e => e[e.side].start === 2).every(e => e.primary.kind === 'unit' && e.primary.unit === 'g'), 'a function\'s own edit stays its function\'s');
  assert(initEdits.filter(e => e[e.side].start > 2).length >= 3 && initEdits.filter(e => e[e.side].start > 2).every(e => e.primary.kind === 'unit' && e.primary.unit === '(module)' && e.links.length === 1 && e.links[0].unit === '(module)'), 'a module-level statement is the module unit\'s');
  assert.equal(new Set(initEdits.filter(e => e.primary.unit === '(module)').map(e => e.primary.id)).size, 1, 'one module unit per file, on both sides');
  assert.equal(ledgerRowsOf(init).filter(r => r.file === 'init.ts').length, 0, 'no unassigned row is left for the module statements');
  assert.equal(reconcileEdits(init).complete, true);
  write('fresh.ts', "register('only', 1);\n"); git('add', 'fresh.ts'); // tracked: an untracked file is outside the diff
  const fresh = routeChanges(buildChangeManifest({ repo: tmp, base: initBase, head: 'WORKTREE' }));
  const freshEdits = fresh.edits.filter(e => e.file === 'fresh.ts');
  // A file present on one side only: its module unit is that side's alone (NEW at the head, removed at the parent), as a
  // function present on one side is; its statements are that unit's, never unassigned.
  assert(freshEdits.length >= 1 && freshEdits.every(e => e.primary.kind === 'unit' && e.primary.unit === '(module)' && e.primary.side === 'new' && e.links.length === 1 && e.links[0].unit === '(module)'), 'an added file\'s statements are its module unit\'s');
  assert.equal(ledgerRowsOf(fresh).filter(r => r.file === 'fresh.ts').length, 0, 'no unassigned row is left for an added file\'s statements');
  assert.equal(reconcileEdits(fresh).complete, true);
  git('rm', '-qf', 'fresh.ts');
  git('rm', '-qf', 'init.ts'); // tracked removal: the parent's statements of a deleted file
  const dropped = routeChanges(buildChangeManifest({ repo: tmp, base: initBase, head: 'WORKTREE' }));
  const droppedEdits = dropped.edits.filter(e => e.file === 'init.ts');
  assert(droppedEdits.filter(e => e.old.start === 2).every(e => e.primary.kind === 'unit' && e.primary.unit === 'g' && e.primary.side === 'old'), 'a deleted file\'s function stays its function\'s');
  assert(droppedEdits.filter(e => e.old.start !== 2 && e.old.count).length >= 3 && droppedEdits.filter(e => e.old.start !== 2 && e.old.count).every(e => e.primary.kind === 'unit' && e.primary.unit === '(module)' && e.primary.side === 'old'), 'a deleted file\'s statements are its module unit\'s');
  assert.equal(ledgerRowsOf(dropped).filter(r => r.file === 'init.ts').length, 0, 'no unassigned row is left for a deleted file\'s statements');
  git('reset', '-q', 'HEAD', '--', 'init.ts'); git('checkout', '-q', '--', 'init.ts'); // the file back as the base has it
  write('configuration.ts', 'export function configure(x: number) { return x + 1; }\n');
  git('add', '-A'); git('commit', '-qm', 'classified source base'); const classifiedBase = git('rev-parse', 'HEAD');
  write('configuration.ts', 'export function configure(x: number) { return x + 2; }\n');
  const classified = routeChanges(buildChangeManifest({ repo: tmp, base: classifiedBase, head: 'WORKTREE' }));
  assert.equal(classified.files.find(f => f.file === 'configuration.ts').class, 'source', 'a module named configuration is code (lane da-file-kind: no word of a path decides a kind)');
  assert(classified.edits.some(e => e.primary.kind === 'unit' && e.primary.unit === 'configure'), 'an artifact class must not suppress an eligible listed unit');
  write('yarn.lock', Array.from({ length: 50 }, (_, i) => `entry-${i}@1`).join('\n') + '\n');
  git('add', '-A'); git('commit', '-qm', 'lock base'); const lockBase = git('rev-parse', 'HEAD');
  write('yarn.lock', Array.from({ length: 50 }, (_, i) => `entry-${i}@2`).join('\n') + '\n');
  const { ledgerRows } = await import('./ledger.mjs');
  const locked = routeChanges(buildChangeManifest({ repo: tmp, base: lockBase, head: 'WORKTREE' }));
  const lockRows = ledgerRows(locked);
  assert.equal(lockRows.length, 1, 'one hunk of one route is one ASK row, not one row per line');
  assert.equal(lockRows[0].coverage, 'artifact:lockfile');
  assert.deepEqual(lockRows.flatMap(r => r.editIds).sort(), locked.edits.filter(e => e.primary.kind !== 'unit').map(e => e.id).sort(), 'every non-unit edit identity is on exactly one row');
  // One hunk of an untyped JavaScript file, two contexts: the comment is an inert row, the statement the module unit's
  // (design/w1f-module-units.md: a JavaScript file's top-level code is its module unit, as a TypeScript file's is)
  write('plain.js', '// one\nvar a = 1;\n');
  git('add', '-A'); git('commit', '-qm', 'js base'); const jsBase = git('rev-parse', 'HEAD');
  write('plain.js', '// two\nvar a = 2;\n');
  const jsLedger = routeChanges(buildChangeManifest({ repo: tmp, base: jsBase, head: 'WORKTREE' }));
  const jsRows = ledgerRows(jsLedger);
  assert(jsRows.length >= 1 && jsRows.every(r => r.inert), 'the comment lines of the hunk are inert rows');
  assert(jsLedger.edits.some(e => e.primary.kind === 'unit' && e.primary.unit === '(module)'), 'the statement of an untyped JavaScript file is its module unit\'s');
  assert(!jsLedger.edits.some(e => e.primary.reason === 'untyped JavaScript file'), 'no edit of a JavaScript file is left unassigned for its language');
  assert.equal(new Set(jsRows.map(r => r.file + '\0' + r.unit)).size, jsRows.length, 'row identities are unique within a change');
  // the types unit (common.mjs TYPES_UNIT): an interface edit, a type-only import and a directive comment outside every unit
  write('types.ts', 'import type { A } from "./a";\nexport interface I { x: number }\nexport function f(x: number) { return x; }\n');
  git('add', '-A'); git('commit', '-qm', 'types base'); const typesBase = git('rev-parse', 'HEAD');
  write('types.ts', 'import type { A, B } from "./a";\n// @ts-ignore\nexport interface I { x: number; y?: string }\nexport function f(x: number) { return x; }\n');
  const typesLedger = routeChanges(buildChangeManifest({ repo: tmp, base: typesBase, head: 'WORKTREE' }));
  const typesEdits = typesLedger.edits.filter(e => e.file === 'types.ts');
  assert(typesEdits.length >= 3 && typesEdits.every(e => e.primary.kind === 'unit' && e.primary.unit === '(types)'), `type-only and directive edits are the types unit's: ${JSON.stringify(typesEdits.map(e => e.primary))}`);
  assert.equal(new Set(typesEdits.map(e => e.primary.id)).size, 1, 'one types unit per file');
  // A recoverable diagnostic far from the edit (a legacy octal) must not hide the changed function from the checker.
  write('octal.ts', 'const mode = 0777;\nexport function g(x: number) { return x + 1; }\n');
  git('add', '-A'); git('commit', '-qm', 'octal base'); const octalBase = git('rev-parse', 'HEAD');
  write('octal.ts', 'const mode = 0777;\nexport function g(x: number) { return x + 2; }\n');
  const octal = routeChanges(buildChangeManifest({ repo: tmp, base: octalBase, head: 'WORKTREE' }));
  assert(octal.files[0].parseDiagnostics ?? octal.files[0].parseFailures, 'the fixture carries a diagnostic');
  assert(octal.edits.every(e => e.primary.kind === 'unit' && e.primary.unit === 'g'), 'a diagnostic outside the edit leaves the unit route');
  // A changed file's kind from its extension, its whole tool-read name and its text, never a word in its path (lane
  // da-file-kind, design/da-file-kind.md); LEAN_BREAK=da-file-kind-path reads it from the path as before.
  const { artifactClass } = await import('./ledger.mjs');
  for (const [file, text, kind] of [
    ['packages/core/src/config/config.ts', 'export const a = 1;\n', 'source'],
    ['src/lib/ReactFlightClientConfig.dom.js', 'export * from "./x";\n', 'source'],
    ['tests/helpers/user.ts', 'export function makeUser() { return {}; }\n', 'source'],
    ['scripts/build.mjs', 'console.log(1);\n', 'source'],
    ['src/generated/api.ts', '// @generated\nexport const x = 1;\n', 'source'],
    ['src/schema.ts', 'export const s = {};\n', 'source'],
    ['src/user.test.ts', "import { describe, it } from 'vitest';\ndescribe('u', () => { it('a', () => {}); });\n", 'test'],
    ['e2e/home.spec.ts', "import { test } from './fixtures';\ntest.describe('home', () => {});\n", 'test'],
    ['src/table.test.ts', "describe.each([[1]])('n %i', (n) => {});\n", 'test'],
    ['src/run.ts', 'function test(a: number) { return a; }\ntest(1);\n', 'source'],
    ['src/suite.ts', "export function shared() { it('x', () => {}); }\n", 'source'],
    ['test/parallel/test-x.js', "'use strict';\nconst assert = require('node:assert');\nassert.strictEqual(1, 1);\n", 'test'],
    ['tests/helpers/expect-ok.ts', "import { expect } from 'vitest';\nexport function expectOk(x: unknown) { expect(x).toBeTruthy(); }\n", 'source'],
    ['src/log.ts', "const debug = require('debug')('x');\ndebug('loaded');\n", 'source'],
    ['src/schemas/user.json', '{ "name": "a" }\n', 'data'],
    ['config/user.schema.json', '{ "$schema": "https://json-schema.org/draft/2020-12/schema", "type": "object" }\n', 'schema'],
    ['biome.json', '{ "$schema": "https://biomejs.dev/schemas/1.9.4/schema.json" }\n', 'config'],
    ['tsconfig.build.json', '{\n  // c\n  "compilerOptions": {},\n}\n', 'config'],
    ['package.json', '{ "name": "x" }\n', 'config'],
    ['locales/en.json', '{ "hello": "Hello" }\n', 'data'],
    ['vendor/lock.json', '{ "lockfileVersion": 3 }\n', 'lockfile'],
    ['yarn.lock', '', 'lockfile'], ['docs/api.graphql', 'type Q { a: Int }\n', 'schema'], ['src/types.gen.graphql', '# @generated\n', 'generated'],
    ['README.md', '', 'doc'], ['LICENSE', '', 'doc'], ['Dockerfile.dev', '', 'build'], ['bin/run', '#!/bin/sh\n', 'build'], ['ci/release.sh', '', 'build'],
    ['.gitignore', '', 'config'], ['.github/workflows/ci.yml', '', 'config'], ['docs/notes.txt', '', 'doc'], ['db/views.sql', '', 'data'],
    ['src/App.vue', '', 'non-source'], ['cmd/main.go', '', 'non-source'],
  ]) assert.equal(artifactClass(file, text), kind, `${file}: ${kind}`);
  console.log('ledger.test: all assertions pass');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
