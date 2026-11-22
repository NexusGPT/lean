#!/usr/bin/env node
// (lane m-merge-lean) tests/opaque-statements-pairs.mjs writes the opacity ladder's pairs. A run of it never writes into
// the tree it runs in: by default it writes into a temporary folder of its own and prints that folder; only `--write`
// writes tests/pairs/opaque_* (an author's act, never a test's). Two runs, each followed by a look at the tree's status
// for tests/pairs/opaque_*:
//   1. stopped in the middle: LEAN_OPAQUE_PAIRS_STOP=2 ends the run after its second pair (an injected stop, a count);
//   2. a normal end.
// Each must leave the tree as it was and write its pairs in its own folder (the folder holds the pairs it wrote).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const gen = path.join(here, 'opaque-statements-pairs.mjs');
const status = () => { const r = spawnSync('git', ['-C', here, 'status', '--porcelain', '--', 'pairs'], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.split('\n').filter((l) => /opaque_/.test(l)).join('\n') : `git status failed: ${r.stderr}`; };
let bad = 0;
const check = (what, ok, detail) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${ok ? '' : `: ${detail}`}`); };
for (const [what, env, stopped] of [['a run stopped after its second pair', { LEAN_OPAQUE_PAIRS_STOP: '2' }, true], ['a run to its normal end', {}, false]]) {
  const before = status();
  const r = spawnSync(process.execPath, [gen], { encoding: 'utf8', env: { ...process.env, ...env } });
  const after = status();
  check(`${what}: the tree's tests/pairs/opaque_* are as they were`, after === before, `before ${JSON.stringify(before)}, after ${JSON.stringify(after)} (exit ${r.status})`);
  const root = (String(r.stdout).match(/^opaque pairs written in (.+)$/m) ?? [])[1];
  const written = root && fs.existsSync(root) ? fs.readdirSync(root).filter((d) => d.startsWith('opaque_')).length : 0;
  if (root && path.basename(root).startsWith('opaque-pairs-') && path.dirname(root) === path.resolve(os.tmpdir())) fs.rmSync(root, { recursive: true }); // the folder this run made, after its count
  check(`${what}: its pairs are in its own folder (${stopped ? '2' : 'every spec'})`, !!root && !root.startsWith(path.join(here, 'pairs')) && written === (stopped ? 2 : written) && written > 0 && (stopped ? r.status !== 0 : r.status === 0), `folder ${root ?? 'not printed'}, ${written} pair(s), exit ${r.status}: ${String(r.stderr).trim().split('\n').pop()}`);
}
console.log(`opaque-pairs-clean: ${bad ? `${bad} FAILED` : 'all pass'}`);
process.exit(bad ? 1 : 0);
