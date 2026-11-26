import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {specOf} from '../exec/spec.mjs';
import {member} from '../exec/declared.mjs';

const file = fileURLToPath(new URL('./fixtures/declared-object/subject.ts', import.meta.url));
const declaration = unit => specOf(file, unit, {packageValues: 'stand-in'}).declared.params[0].spec;
const type = declaration('finish');
const directory = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'declared-object-'));
try {
  const out = join(directory, 'object-row.json');
  const start = spawnSync(process.execPath, [fileURLToPath(new URL('../exec/run.mjs', import.meta.url)),
    '--candidate', file, '--unit', 'finish', '--n', '16', '--out', out], {encoding: 'utf8'});
  assert.equal(start.status, 0, start.stderr);
  const row = JSON.parse(readFileSync(out));
  const proposed = row.records.find(record => record.kind === 'new:proposed-test');
  const checks = [
    ['plain object is admitted', member(type, {}) === 'yes'],
    ['primitive and null are refused', [1, 'x', null].every(v => member(type, v) !== 'yes')],
    ['required field is still required', member(declaration('constrained'), {}) !== 'yes'],
    ['argument mutation is independently confirmed', proposed?.argumentState?.arguments.includes(0) && proposed.mutants.confirmed > 0],
  ];
  for (const [name, ok] of checks) console.log(ok ? 'ok' : 'FAIL', name);
  const failed = checks.filter(([, ok]) => !ok).length;
  console.log('declared-object: '+checks.length+' checks, '+failed+' failed');
  assert.equal(failed, 0);
} finally {
  if (!process.argv[2]) rmSync(directory, {recursive: true, force: true});
}
