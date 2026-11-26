import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { completingFloor } from '../reach-row.mjs';
import { pairRepo, prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'common-domain-'));
try {
  const repo = path.join(tmp, 'repo');
  const { base, head } = pairRepo(path.join(here, 'fixtures/common-domain'), repo);
  const out = path.join(tmp, 'report.json');
  const run = spawnSync(process.execPath, [path.join(here, '../pr.mjs'), '--repo', repo, '--base', base, '--head', head,
    '--out', path.join(tmp, 'report.md'), '--json', out, '--runs-dir', path.join(tmp, 'runs'), '--no-project', '--fresh'], { encoding: 'utf8' });
  assert.ok(fs.existsSync(out), run.stderr);
  const rows = JSON.parse(fs.readFileSync(out)).rows;
  const save = process.argv.indexOf('--rows');
  if (save > 0) fs.writeFileSync(process.argv[save + 1], JSON.stringify(rows, null, 2));
  for (const r of rows) console.log(r.unit, r.verdict, r.reach?.reached, '/', r.reach?.targets, r.reason ?? '');
  const row = name => { const r = rows.find(x => x.unit === name); assert.ok(r, name); return r; };
  for (const [name, side] of [['candidateEdge', 'candidate'], ['parentEdge', 'parent']]) {
    const boundary = row(name);
    assert.equal(boundary.verdict, 'WITNESS', name);
    assert.equal(boundary.witness.where.admittedBy, side);
    assert.ok(boundary.declarationInputs.jointAgreed > 0);
    assert.ok(boundary.declarationInputs.setAside[side] > 0);
  }
  const positive = row('narrow');
  assert.equal(positive.verdict, 'PASS-bounded', 'both declarations admit the positional common inputs');
  assert.ok(positive.commonDomain.compared >= completingFloor());
  assert.equal(positive.sameArgument.drawnApart, 0);
  assert.ok(positive.commonDomain.positions.some(p => p.parent === 'string' && p.candidate.includes("'left'")));
  assert.equal(positive.reach.reached, positive.reach.targets);
  for (const side of ['parent', 'candidate']) assert.ok(positive.reach.completed.some(x => x.side === side));
  const widened = row('widened');
  assert.equal(widened.verdict, 'WITNESS');
  assert.deepEqual(widened.witness.args, ['right']);
  assert.equal(widened.witness.where.admittedBy, 'candidate');
  assert.deepEqual([widened.witness.where.parent.returned, widened.witness.where.candidate.returned], [5, 27]);
  assert.equal(widened.declarationInputs.jointAgreed, 100);
  assert.equal(widened.witness.where.statement,
    'On an input that only the new declaration admits, old gives 5 and new gives 27. The two agreed on 100 inputs admitted by both declarations.');
  for (const name of ['disjoint', 'unknownType']) assert.equal(row(name).verdict, 'ASK', name);
  assert.equal(row('reorder').verdict, 'WITNESS');
  assert.equal(row('reorder').commonDomain, undefined);
  const fixture = path.join(here, 'fixtures/drawn-apart/renamed-retyped');
  const checks = await prPair(fixture, { tmp, env: { LEAN_W1F_KEEP: '1' } });
  assert.ok(checks.every(c => c.ok), JSON.stringify(checks.filter(c => !c.ok)));
  const expected = JSON.parse(fs.readFileSync(path.join(fixture, 'expect.json'))).pr.rows[0];
  const actual = JSON.parse(fs.readFileSync(path.join(tmp, 'pr_renamed-retyped', 'report.json'))).rows.find(r => r.unit === expected.unit);
  assert.deepEqual(actual.commonDomain, expected.commonDomain);
  assert.deepEqual(actual.sameArgument, expected.sameArgument);
  console.log('common-domain: admitted positional comparisons, completion, labelled one-sided witnesses and refusal controls pass');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
