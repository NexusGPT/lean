#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md, the trigger) pr.mjs gives a unit a second attempt with the real graph only
// after every unit's first attempt, and only when its first attempt left it undecided for a reason real code can change.
// Three units: one whose module evaluation stopped on lean's handle of an installed package (ASK: a fake answering at
// module evaluation) gets the second attempt, which replaces its row with a test of the real package; one that a
// mocked test already decides on its first attempt, though its load asked the package, gets none and keeps its row; one
// with no package gets none and keeps its row. The rows of the two that never qualify are the same as with the
// mechanism off. `node tests/real-on-demand.mjs` passes; `--break` (new-unit-installed off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
export function fixture(root) {
  const repo = path.join(root, 'repo');
  const put = (rel, text) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
  const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
  put('package.json', JSON.stringify({ name: 'app', dependencies: { tinyschema: '1' } }));
  put('.gitignore', 'node_modules\n');
  put('src/keep.ts', 'export const keep = 1;\n');
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
  const base = git('rev-parse', 'HEAD').stdout.trim();
  put('node_modules/tinyschema/package.json', JSON.stringify({ name: 'tinyschema', main: 'index.js', types: 'index.d.ts' }));
  put('node_modules/tinyschema/index.js', "exports.object = (shape) => ({ shape, parse(v) { for (const k of Object.keys(shape)) { if (!v || typeof v[k] !== shape[k]) throw new TypeError('expected ' + k); } return { ok: true, keys: Object.keys(shape).length }; } });\n");
  put('node_modules/tinyschema/index.d.ts', 'export declare function object(shape: Record<string, string>): { shape: Record<string, string>; parse(v: unknown): { ok: boolean; keys: number } };\n');
  put('src/guard.ts', "import { object } from 'tinyschema';\nif (object({}).parse({}).ok !== true) throw new Error('schema check failed');\nexport function guardOk(n: number): number {\n  return n * 3;\n}\n");
  put('src/forms.ts', "import { object } from 'tinyschema';\nconst schema = object({ a: 'number', b: 'string' });\nexport function check(v: { a: number; b: string }): { ok: boolean; keys: number } {\n  return schema.parse(v);\n}\n");
  put('src/plain.ts', "export function double(n: number): number {\n  return n * 2;\n}\n");
  git('add', 'src', 'package.json'); git('commit', '-q', '-m', 'head');
  return { repo, base, head: git('rev-parse', 'HEAD').stdout.trim() };
}
export function prRows(root, fx, tag, extra = {}) {
  const out = path.join(root, `${tag}.json`);
  const env = { ...process.env, ...extra, LEAN_BREAK: [process.env.LEAN_BREAK, extra.LEAN_BREAK].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', fx.repo, '--base', fx.base, '--head', fx.head, '--json', out, '--out', path.join(root, `${tag}.md`), '--runs-dir', path.join(root, `runs-${tag}`), '--fresh', '--n', '10'], { cwd: fx.repo, env, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
  fs.writeFileSync(path.join(root, `${tag}.stderr`), String(r.stderr ?? ''));
  let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
  return Array.isArray(d) ? d : d?.rows ?? d?.units ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
}
export const rowOf = (rows, file, unit) => rows.find((r) => r && String(r.file).endsWith(file) && r.unit === unit) ?? null;
export const proposedOf = (r) => (r?.records ?? []).find((x) => x?.kind === 'new:proposed-test') ?? null;
// a row as compared: no clock, no path; a temporary copy's name loses the process id it carries, a run folder its name
export const strip = (v) => JSON.parse(JSON.stringify(v ?? null, (k, x) => (/^(?:timing|file|path|dir|identity|started|elapsed)$|(?:Seconds|Ms)$/.test(k) ? undefined : typeof x === 'string' ? x.replace(/\.lean_head_\d+_/g, '.lean_head_').replace(/runs-[\w-]+[\\/]run-\w+/g, 'runs/run') : x)));
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'real-on-demand-'));
  const fx = fixture(root);
  const on = prRows(root, fx, 'on', BREAK ? { LEAN_BREAK: 'new-unit-installed' } : {}), off = prRows(root, fx, 'off', { LEAN_BREAK: 'new-unit-installed' });
  const gOn = rowOf(on, 'guard.ts', 'guardOk'), gOff = rowOf(off, 'guard.ts', 'guardOk');
  const said = JSON.stringify({ realAttempt: gOn?.realAttempt ?? null, verdict: gOn?.verdict ?? null, test: String(proposedOf(gOn)?.text ?? '').slice(-160), check: proposedOf(gOn)?.check ?? null, offVerdict: gOff?.verdict ?? null, offReason: String(gOff?.reason ?? '').slice(0, 160) });
  console.log(`qualifying unit: ${said}`);
  ok(gOff?.verdict === 'ASK' && gOn?.realAttempt?.replaced === true && gOn?.verdict === 'NEW' && /toEqual\(300\)/.test(String(proposedOf(gOn)?.text ?? '')) && !/vi\.mock/.test(String(proposedOf(gOn)?.text ?? '')) && proposedOf(gOn)?.check?.passed > 0 && proposedOf(gOn)?.check?.failed === 0, `a unit its first attempt left undecided on the installed package gets the second attempt, which replaces its row (${said})`);
  for (const [file, unit, why] of [['forms.ts', 'check', 'a unit its first attempt decided (a passing test), though its load asked the package'], ['plain.ts', 'double', 'a unit with no package']]) {
    const a = rowOf(on, file, unit), b = rowOf(off, file, unit);
    const same = JSON.stringify(strip(a)) === JSON.stringify(strip(b));
    if (!same) { const x = strip(a) ?? {}, y = strip(b) ?? {}; console.log(`${unit} differs at: ${Object.keys({ ...x, ...y }).filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k])).join(', ')}`); }
    ok(!!a && !a.realAttempt && same, `${why} gets no second attempt and its row equals the row with the mechanism off (attempt ${JSON.stringify(a?.realAttempt ?? null)}, equal ${same})`);
  }
  if (process.env.REAL_KEEP) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
  if (failed) { console.log(`real-on-demand: ${failed} check(s) failed`); process.exit(1); }
  console.log('real-on-demand: 3 checks pass');
}
