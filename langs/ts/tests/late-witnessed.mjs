#!/usr/bin/env node
// (lane m-speed, design/late-witnessed.md) with every hunk of the unit witnessed by the draws, lane B's late phase (the
// observation of the repository's tests, its replays, its search) does not run, and the verdict and witness are those of
// the run where it does. `node tests/late-witnessed.mjs` passes; `--break` (LEAN_BREAK=late-witnessed) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break'); if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'late-witnessed'].filter(Boolean).join(',');
const here = path.dirname(fileURLToPath(import.meta.url));
const { check } = await import('../check.mjs');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'late-witnessed-'));
fs.mkdirSync(path.join(dir, 'src'));
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'late-witnessed', type: 'module', devDependencies: { vitest: '^3.0.0' }, scripts: { test: 'vitest' } }));
fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, target: 'es2022', module: 'es2022', moduleResolution: 'bundler' } }));
fs.writeFileSync(path.join(dir, 'src', '.lean_base_calc.ts'), 'export function total(xs: number[]): number {\n  let s = 0;\n  for (const x of xs) s += x;\n  return s;\n}\n');
fs.writeFileSync(path.join(dir, 'src', 'calc.ts'), 'export function total(xs: number[]): number {\n  let s = 1;\n  for (const x of xs) s += x;\n  return s;\n}\n');
fs.writeFileSync(path.join(dir, 'src', 'calc.test.ts'), "import { describe, it, expect } from 'vitest';\nimport { total } from './calc';\ndescribe('total', () => {\n  it('adds', () => { expect(total([1, 2, 3])).toBe(6); });\n  it('empty', () => { expect(total([])).toBe(0); });\n});\n");
const args = { parent: path.join(dir, 'src', '.lean_base_calc.ts'), candidate: path.join(dir, 'src', 'calc.ts'), unit: 'total', n: 8, seed: 1, project: true, dafnySeconds: 10 };
const r = await check(args);
const B = r.certificate?.lanes?.B ?? {}, obs = B.bound?.observed ?? null, hunks = B.bound?.hunks ?? [];
console.log(`verdict ${r.verdict}; hunks ${JSON.stringify(hunks.map((h) => h.verdict))}; observed ${JSON.stringify(obs ? { files: obs.files?.length, calls: obs.calls, late: obs.late } : null)}`);
ok(r.verdict === 'WITNESS' && hunks.length > 0 && hunks.every((h) => h.verdict === 'witness'), `the draws witnessed every hunk (${r.verdict}, ${JSON.stringify(hunks.map((h) => h.verdict))})`);
ok(obs?.late?.stop === 'every hunk witnessed' && (obs.files ?? []).length === 0, `the late phase did not run: no test file observed (${JSON.stringify(obs ? { files: obs.files, late: obs.late } : null).slice(0, 400)})`);
// the run where the late phase runs (the switch off, a process of its own): the same verdict and the same first witness
const out = path.join(dir, 'late.json');
const late = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', args.parent, '--candidate', args.candidate, '--unit', 'total', '--n', '8', '--seed', '1', '--dafny-seconds', '10', '--out', out], { encoding: 'utf8', env: { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, 'late-witnessed'].filter(Boolean).join(',') } });
let w = null; try { w = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { w = null; }
const first = (x) => JSON.stringify({ input: x?.witness?.input ?? null, where: x?.witness?.where ?? null });
ok(w && w.verdict === r.verdict && first(w) === first(r), `the run with the late phase gives the same verdict and first witness (${w?.verdict} ${first(w).slice(0, 200)} | ${r.verdict} ${first(r).slice(0, 200)}; exit ${late.status}; its observed ${JSON.stringify(w?.certificate?.lanes?.B?.bound?.observed?.late ?? null)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`late-witnessed: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`late-witnessed: ${checks} checks pass`);
process.exit(0);
