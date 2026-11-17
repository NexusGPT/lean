#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md, the probe per load group) units of one module whose first attempts stopped on
// the same load ask one question in a second attempt: the module's load with the real graph. One unit runs as the probe;
// when its load stops again, the others keep their first row at no cost, each naming the probe, and the run names the
// stop once on the group; their rows equal the rows of the run with the probe off but for that name.
// `node tests/real-probe.mjs` passes; `--break` (real-probe off: every unit runs its own second attempt) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { strip } from './real-on-demand.mjs';
const LOAD = /loading: (?:get|call|new|keys|has) |fake answering at module evaluation|set at load, and loading asked the world|binding `[^`]+` is read without a trap/; // a stop at the module's load
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'real-probe-')), repo = path.join(root, 'repo');
const put = (rel, text) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
put('package.json', JSON.stringify({ name: 'app', dependencies: { clockpkg: '1', okpkg: '1' } }));
put('.gitignore', 'node_modules\n');
put('src/keep.ts', 'export const keep = 1;\n');
git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
const base = git('rev-parse', 'HEAD').stdout.trim();
// an installed package whose own load needs a host the run lacks (it throws at load without it): lean's second attempt
// loads it real and stops on its load again, for every unit of the module that imports it
put('node_modules/clockpkg/package.json', JSON.stringify({ name: 'clockpkg', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/clockpkg/index.js', "if (!globalThis.__clockHost) throw new Error('clockpkg needs its host');\nexports.object = (shape) => ({ shape, parse(v) { return { ok: true, keys: Object.keys(shape).length }; } });\n");
put('node_modules/clockpkg/index.d.ts', 'export declare function object(shape: Record<string, string>): { shape: Record<string, string>; parse(v: unknown): { ok: boolean; keys: number } };\n');
// a second module whose load the real graph completes: its probe decides more, so its other unit runs its own attempt
put('node_modules/okpkg/package.json', JSON.stringify({ name: 'okpkg', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/okpkg/index.js', "exports.object = (shape) => ({ shape, parse(v) { return { ok: true, keys: Object.keys(shape).length }; } });\n");
put('node_modules/okpkg/index.d.ts', 'export declare function object(shape: Record<string, string>): { shape: Record<string, string>; parse(v: unknown): { ok: boolean; keys: number } };\n');
put('src/ready.ts', "import { object } from 'okpkg';\nif (object({}).parse({}).ok !== true) throw new Error('not ready');\nexport function timesTwo(n: number): number {\n  return n * 2;\n}\nexport function timesThree(n: number): number {\n  return n * 3;\n}\n");
put('src/group.ts', "import { object } from 'clockpkg';\nif (object({}).parse({}).ok !== true) throw new Error('not ready');\nexport function plusOne(n: number): number {\n  return n + 1;\n}\nexport function plusTwo(n: number): number {\n  return n + 2;\n}\nexport function plusThree(n: number): number {\n  return n + 3;\n}\n");
git('add', 'src', 'package.json'); git('commit', '-q', '-m', 'head');
const head = git('rev-parse', 'HEAD').stdout.trim();
const run = (tag, brk) => {
  const out = path.join(root, `${tag}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(root, `${tag}.md`), '--runs-dir', path.join(root, `runs-${tag}`), '--fresh', '--n', '10'], { cwd: repo, env, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
  fs.writeFileSync(path.join(root, `${tag}.stderr`), String(r.stderr ?? ''));
  let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
  return { rows: Array.isArray(d) ? d : d?.rows ?? d?.units ?? Object.values(d ?? {}).find(Array.isArray) ?? [], d };
};
const on = run('on', BREAK ? 'real-probe' : ''), off = run('off', 'real-probe');
const units = ['plusOne', 'plusTwo', 'plusThree'];
const rowsOf = (x) => units.map((u) => x.rows.find((r) => r && String(r.file).endsWith('group.ts') && r.unit === u && !r.caller) ?? null);
const a = rowsOf(on), b = rowsOf(off);
console.log(`on: ${JSON.stringify(a.map((r) => ({ unit: r?.unit, verdict: r?.verdict, realAttempt: r?.realAttempt ?? null })))}`);
console.log(`off: ${JSON.stringify(b.map((r) => ({ unit: r?.unit, verdict: r?.verdict, attempt: r?.realAttempt ? Object.keys(r.realAttempt) : null, stop: String(r?.realAttempt?.stop ?? '').slice(0, 160) })))}`);
ok(b.every((r) => r?.realAttempt && !r.realAttempt.replaced && LOAD.test(String(r.realAttempt.stop ?? ''))), 'with the probe off, each of the three units runs a second attempt that stops on the load again');
const probes = a.filter((r) => r?.realAttempt && !r.realAttempt.probedBy), kept = a.filter((r) => r?.realAttempt?.probedBy);
ok(probes.length === 1 && kept.length === 2, `one unit runs as the probe, two keep their first row (${probes.length} probe(s), ${kept.length} kept)`);
ok(kept.every((r) => r.realAttempt.probedBy === probes[0]?.unit && LOAD.test(String(r.realAttempt.stop ?? ''))), 'each kept unit names the probe and the load stop it met');
const sa = on.d?.stop?.realAttempts ?? on.rows?.stop?.realAttempts ?? null;
const group = (sa?.groups ?? [])[0];
ok(sa?.probed === 2 && (sa?.groups ?? []).length === 1 && group?.probe === probes[0]?.unit && group?.kept === 2 && LOAD.test(String(group?.stop ?? '')), `the run names the stop once on the group (${JSON.stringify(sa)})`);
const ready = (x) => ['timesTwo', 'timesThree'].map((u) => x.rows.find((r) => r && String(r.file).endsWith('ready.ts') && r.unit === u && !r.caller) ?? null);
ok(ready(on).every((r) => r?.realAttempt?.replaced === true && !r.realAttempt.probedBy), `where the probe's load completes, the other unit runs its own attempt and both are replaced (${JSON.stringify(ready(on).map((r) => r?.realAttempt ?? null))})`);
const bare = (r) => { const x = strip(r) ?? {}; delete x.realAttempt; return x; };
ok(units.every((u, k) => JSON.stringify(bare(a[k])) === JSON.stringify(bare(b[k]))), 'every row equals the row with the probe off but for its realAttempt');
if (process.env.REAL_KEEP) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`real-probe: ${failed} check(s) failed`); process.exit(1); }
console.log('real-probe: 6 checks pass');
