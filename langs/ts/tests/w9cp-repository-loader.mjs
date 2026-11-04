#!/usr/bin/env node
// The checks of lane w9cp (design/w9cp-repository-loader.md): lane B's loader follows the repository's own map and loads
// a bootstrap global from the one pure file of the repository that defines it (exec/repo-map.mjs). Each row names the
// mechanism it rests on:
//   w9cp-map        repositoryModule: node core's shape (tests/fixtures/w9cp-repository, copied to a fresh folder with a
//                   `.git` and no manifest above it, as a checkout of node is): `internal/util` is mapped by the root
//                   tsconfig's `paths`, outside the importer's own folder (its package root, no manifest anywhere), and
//                   is loaded: level, which inlines clamp, PASS-bounded; WITNESS under the break; levelOff WITNESS
//   w9cp-map        a `paths` entry into a folder another manifest holds (lib/vendor) is another package's: null;
//                   a package.json `imports` entry to a declaration file is types alone: null
//   w9cp-bootstrap  bootstrapGlobal: the bound names `primordials` loaded from lib/internal/per_context/primordials.js;
//                   the w9cp_bootstrap_world pair's bound names why `kernel` stays a fake (its defining file reads process)
//   node langs/ts/tests/w9cp-repository-loader.mjs [--break]   (--break: every row with both mechanisms off, which must fail)
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.resolve(here, '..');
const BREAK = process.argv.includes('--break') ? 'w9cp-map,w9cp-bootstrap' : '';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-w9cp-'));
const repo = path.join(tmp, 'runtime');
fs.cpSync(path.join(here, 'fixtures/w9cp-repository'), repo, { recursive: true });
fs.mkdirSync(path.join(repo, '.git')); // a checkout: lane B's worker reads the tree from its git root (exec/run.mjs treeOf)

const rows = [];
const add = (mech, check, ok, detail) => rows.push({ mech, check, ok, detail });
const laneB = (parent, candidate, unit, extraBreak = '') => {
  const out = path.join(tmp, `${unit}-${rows.length}.json`);
  const env = { ...process.env, LEAN_BREAK: [BREAK, extraBreak].filter(Boolean).join(',') };
  const r = spawnSync(process.execPath, [path.join(lean, 'exec/run.mjs'), '--parent', parent, '--candidate', candidate, '--unit', unit, '--n', '30', '--no-project', '--out', out], { cwd: lean, env, encoding: 'utf8' });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return { verdict: `no result (exit ${r.status}): ${String(r.stderr).trim().split('\n').pop()}` }; }
};
const streams = path.join(repo, 'lib/streams');
const level = laneB(path.join(streams, 'parent.js'), path.join(streams, 'candidate.js'), 'level');
add('w9cp-map', 'node shape: level (clamp reached through the root tsconfig `internal/*`) PASS-bounded', level.verdict === 'PASS-bounded', level.verdict);
const rowsOf = (r) => r.bound?.repository ?? [];
add('w9cp-bootstrap', 'node shape: the bound names `primordials` loaded from lib/internal/per_context/primordials.js', rowsOf(level).some((x) => x.global === 'primordials' && x.loaded && x.file === 'lib/internal/per_context/primordials.js'), JSON.stringify(rowsOf(level)));
const levelMapOff = laneB(path.join(streams, 'parent.js'), path.join(streams, 'candidate.js'), 'level', 'w9cp-map');
add('w9cp-map', 'node shape: level under LEAN_BREAK=w9cp-map WITNESS (clamp the fake again)', levelMapOff.verdict === 'WITNESS', levelMapOff.verdict);
const off = laneB(path.join(streams, 'parent.js'), path.join(streams, 'candidate.js'), 'levelOff');
add('w9cp-map', 'node shape: levelOff (9 for 10) WITNESS', off.verdict === 'WITNESS', off.verdict);

process.env.LEAN_BREAK = BREAK;
const { repositoryModule } = await import('../exec/repo-map.mjs');
const vend = repositoryModule(path.join(streams, 'parent.js'), 'vendored/twice', (f) => f.startsWith(streams + path.sep));
add('w9cp-map', 'a `paths` entry into a folder another manifest holds (lib/vendor) stays the environment\'s', vend === null && !BREAK, JSON.stringify(vend));
const pair = path.join(here, 'pairs/w9cp_imports_map');
const types = repositoryModule(path.join(pair, 'parent.ts'), '#types'), mapped = repositoryModule(path.join(pair, 'parent.ts'), '#internal/clamp');
add('w9cp-map', 'an `imports` entry to a declaration file is types alone (null); `#internal/clamp` reads back to internal/clamp.ts', types === null && mapped?.file === path.join(pair, 'internal/clamp.ts'), JSON.stringify({ types, mapped }));

const world = path.join(here, 'pairs/w9cp_bootstrap_world');
const w = laneB(path.join(world, 'parent.ts'), path.join(world, 'candidate.ts'), 'level');
add('w9cp-bootstrap', 'a defining file that reads the world is not run: the bound names why `kernel` is faked', rowsOf(w).some((x) => x.global === 'kernel' && /reads `process`, which the world gives/.test(x.faked ?? '')), JSON.stringify(rowsOf(w)));

fs.rmSync(tmp, { recursive: true, force: true });
for (const r of rows) console.log(`| ${r.mech} | ${r.check} | ${r.ok ? 'PASS' : 'FAIL'} | ${String(r.detail).slice(0, 200)}`);
const failed = rows.filter((r) => !r.ok).length;
console.log(`w9cp-repository-loader: ${rows.length} checks, ${failed} failed${BREAK ? ` (LEAN_BREAK=${BREAK})` : ''}`);
process.exit(failed ? 1 : 0);
