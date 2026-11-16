#!/usr/bin/env node
// (lane m-hard-ask, design/new-unit-installed.md, real on demand) pr.mjs gives a unit a second attempt with the real graph
// only after every unit's first attempt, and only when its first attempt stopped on a reason real code can change: a new
// unit that reads a constant an installed package builds at load gets the second attempt, which replaces its row (a
// written test the runner model passes); a unit with no such stop gets none, and its row is the same as with the
// mechanism off. `node tests/real-on-demand.mjs` passes; `--break` (new-unit-installed off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'real-on-demand-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const repo = path.join(root, 'repo');
const put = (rel, text) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
put('package.json', JSON.stringify({ name: 'app', dependencies: { tinyschema: '1' } }));
put('.gitignore', 'node_modules\n');
put('src/keep.ts', 'export const keep = 1;\n');
fs.mkdirSync(repo, { recursive: true }); git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
const base = git('rev-parse', 'HEAD').stdout.trim();
put('node_modules/tinyschema/package.json', JSON.stringify({ name: 'tinyschema', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinyschema/index.js', "exports.object = (shape) => ({ shape, parse(v) { for (const k of Object.keys(shape)) { if (!v || typeof v[k] !== shape[k]) throw new TypeError('expected ' + k); } return { ok: true, keys: Object.keys(shape).length }; } });\n");
put('node_modules/tinyschema/index.d.ts', 'export declare function object(shape: Record<string, string>): { shape: Record<string, string>; parse(v: unknown): { ok: boolean; keys: number } };\n');
put('src/forms.ts', "import { object } from 'tinyschema';\nconst schema = object({ a: 'number', b: 'string' });\nexport function check(v: { a: number; b: string }): { ok: boolean; keys: number } {\n  return schema.parse(v);\n}\n");
put('src/plain.ts', "export function double(n: number): number {\n  return n * 2;\n}\n");
git('add', 'src', 'package.json'); git('commit', '-q', '-m', 'head');
const head = git('rev-parse', 'HEAD').stdout.trim();
const run = (tag, extraBreak) => {
  const out = path.join(root, `${tag}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extraBreak].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(root, `${tag}.md`), '--runs-dir', path.join(root, `runs-${tag}`), '--fresh', '--n', '10'], { cwd: repo, env, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
  let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
  return Array.isArray(d) ? d : d?.rows ?? d?.units ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
};
const rowOf = (rows, file, unit) => rows.find((r) => r && String(r.file).endsWith(file) && r.unit === unit) ?? null;
const proposedOf = (r) => (r?.records ?? []).find((x) => x?.kind === 'new:proposed-test') ?? null;
const on = run('on', BREAK ? 'new-unit-installed' : null), off = run('off', 'new-unit-installed');
const fOn = rowOf(on, 'forms.ts', 'check'), fOff = rowOf(off, 'forms.ts', 'check');
const said = JSON.stringify({ realAttempt: fOn?.realAttempt ?? null, onTest: String(proposedOf(fOn)?.text ?? '').slice(0, 160), onCheck: proposedOf(fOn)?.check ?? null, offStop: String(fOff?.records?.find((x) => x?.kind === 'new:coverage')?.reason ?? '').slice(0, 160) });
console.log(`qualifying unit: ${said}`);
ok(fOn?.realAttempt?.replaced === true && /keys: 2/.test(String(proposedOf(fOn)?.text ?? '')) && proposedOf(fOn)?.check?.passed > 0, `a unit whose first attempt stopped on the installed package gets the second attempt, which replaces its row (${said})`);
const strip = (v) => JSON.parse(JSON.stringify(v ?? null, (k, x) => (/^(?:timing|file|path|dir|identity|started|elapsed)$|(?:Seconds|Ms)$/.test(k) ? undefined : x)));
const pOn = rowOf(on, 'plain.ts', 'double'), pOff = rowOf(off, 'plain.ts', 'double');
const same = JSON.stringify(strip(pOn)) === JSON.stringify(strip(pOff));
if (!same) { const a = strip(pOn) ?? {}, b = strip(pOff) ?? {}; console.log(`plain differs at: ${Object.keys({ ...a, ...b }).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).join(', ')}`); }
ok(!!pOn && !pOn.realAttempt && same, `a unit with no qualifying stop gets no second attempt and its row equals the row with the mechanism off (attempt ${JSON.stringify(pOn?.realAttempt ?? null)}, equal ${same})`);
if (process.env.REAL_KEEP) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`real-on-demand: ${failed} check(s) failed`); process.exit(1); }
console.log('real-on-demand: 2 checks pass');
