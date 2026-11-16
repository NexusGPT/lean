#!/usr/bin/env node
// (lane m-speed, design/verdict-first.md) every unit's verdict before any unit's mutant work: a pull request adds a costly
// unit first (`heavy`: each call takes a few hundred milliseconds of CPU and its outcome hides the loop, so its mutants
// survive and the survivor search spends the mutant loop's whole clock) and a cheap one after it (`light`), under a CPU
// budget too small for heavy's mutants and light's verdict both. With the mechanism, heavy's mutants take at most its
// share of the budget and light gets its verdict; heavy keeps its own verdict and its test, its record saying its mutants
// were not scored for the budget. `node tests/verdict-first.mjs` passes; `--break` (LEAN_BREAK=verdict-first: heavy's
// mutants take their full bound, light is skipped for the budget) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'verdict-first-'));
const dir = path.join(tmp, 'repo'); fs.mkdirSync(dir);
const git = (args) => { const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr}`); return r.stdout.trim(); };
git(['init', '-q']); git(['config', 'user.email', 'verdict-first@lean']); git(['config', 'user.name', 'verdict-first']);
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'verdict-first', private: true, type: 'module', devDependencies: { vitest: '^2.0.0' } }));
fs.writeFileSync(path.join(dir, 'base.js'), 'export const VERSION = 1;\n'); git(['add', '.']); git(['commit', '-q', '-m', 'base']);
const base = git(['rev-parse', 'HEAD']);
fs.writeFileSync(path.join(dir, 'work.js'), [
  'export function heavy(n) {',
  '  let s = 0;',
  '  for (let i = 0; i < 1000000; i++) { if (i % 7 === 3) s += 1; else if (i % 11 === 5) s -= 1; }',
  '  return s > -1e12 ? (typeof n === "number" ? n : 0) : 0;',
  '}',
  'export function light(n) { return typeof n === "number" && n > 10 ? n - 10 : 0; }',
].join('\n') + '\n');
git(['add', '.']); git(['commit', '-q', '-m', 'head']);
const head = git(['rev-parse', 'HEAD']);
const out = path.join(tmp, 'run'); fs.mkdirSync(out);
const env = { ...process.env, LEAN_BUDGET_CLOCK: 'cpu', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'verdict-first' : null].filter(Boolean).join(',') };
const p = spawnSync(process.execPath, [path.join(lean, 'pr.mjs'), '--repo', dir, '--base', base, '--head', head, '--n', '8', '--dafny-seconds', '5', '--no-project', '--fresh', '--time-budget', process.env.VF_BUDGET ?? '60', '--unit-jobs', '1',
  '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], { env, encoding: 'utf8', timeout: 900000 });
let rep = null; try { rep = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { rep = null; }
const rows = rep?.rows ?? [], row = (u) => rows.find((x) => x.unit === u) ?? null;
const heavy = row('heavy'), light = row('light');
const hm = (heavy?.records ?? []).find((x) => x.kind === 'new:proposed-test')?.mutants ?? null;
console.log(`exit ${p.status}; stop ${JSON.stringify(rep?.stop ?? null)}; heavy ${heavy?.verdict} ${heavy?.coverage} mutants ${JSON.stringify(hm ? { planted: hm.planted, killed: hm.killed, budget: hm.budget, searched: hm.searched } : null)}; light ${light?.verdict} ${light?.coverage}`);
ok(!!heavy && heavy.verdict === 'NEW' && !String(heavy.coverage ?? '').startsWith('skipped'), `heavy, the costly first unit, has its verdict (${heavy?.verdict} ${heavy?.coverage})`);
ok(!!light && light.verdict === 'NEW' && !String(light.coverage ?? '').startsWith('skipped'), `light, after it, has its verdict, not skipped for the budget (${light?.verdict} ${light?.coverage})`);
ok(/mutants not scored: budget/.test(`${hm?.budget ?? ''} ${hm?.searched?.stop ?? ''}`), `heavy's record says its mutant work was cut for the budget (${JSON.stringify({ budget: hm?.budget ?? null, searched: hm?.searched?.stop ?? null })})`);
const cut = (heavy?.records ?? []).find((x) => x.kind === 'new:proposed-test')?.budgetCut ?? null;
ok(!!cut && cut.note === 'mutants not scored: budget' && Array.isArray(cut.statements) && cut.statements.length >= 1, `heavy's record names what the cut left: ${JSON.stringify(cut)}`);
fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.log(`verdict-first: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`verdict-first: ${checks} checks pass`);
