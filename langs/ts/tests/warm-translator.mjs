#!/usr/bin/env node
// (lane m-speed, design/warm-translator.md) lane A's translations of one process are answered by one translator process
// that keeps the files it parsed: two checks of a pair in one process, the second's translations parse no file again,
// and the answers are the fresh child's. `node tests/warm-translator.mjs` passes; `--break` (LEAN_BREAK=warm-translator,
// a fresh `node translate.mjs` each time, as before) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break'); if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'warm-translator'].filter(Boolean).join(',');
const here = path.dirname(fileURLToPath(import.meta.url));
const { check, warmTranslate } = await import('../check.mjs');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'warm-translator-'));
fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, target: 'es2022', module: 'es2022', moduleResolution: 'node' } }));
fs.writeFileSync(path.join(dir, 'scale.ts'), 'export const FACTOR = 3;\nexport function clampTo(n: number, hi: number): number { return n > hi ? hi : n; }\n');
fs.writeFileSync(path.join(dir, 'parent.ts'), "import { FACTOR, clampTo } from './scale';\nexport function total(xs: number[]): number {\n  let s = 0;\n  for (const x of xs) s += clampTo(x * FACTOR, 100);\n  return s;\n}\n");
fs.writeFileSync(path.join(dir, 'candidate.ts'), "import { FACTOR, clampTo } from './scale';\nexport function total(xs: number[]): number {\n  let s = 0;\n  for (let i = 0; i < xs.length; i++) s += clampTo(xs[i] * FACTOR, 100);\n  return s;\n}\n");
const args = { parent: path.join(dir, 'parent.ts'), candidate: path.join(dir, 'candidate.ts'), unit: 'total', n: 8, seed: 1, project: true, dafnySeconds: 10 };
const r1 = await check(args), r2 = await check(args);
const t1 = { ...(r1.certificate?.timing ?? {}), translations: r1.certificate?.translations }, t2 = { ...(r2.certificate?.timing ?? {}), translations: r2.certificate?.translations }; // translations: the certificate object's own count (check.mjs warmTranslate), carried by no JSON
console.log(`first: ${r1.verdict} translate ${t1.translate?.toFixed?.(1)} s ${JSON.stringify(t1.translations)}; second: ${r2.verdict} translate ${t2.translate?.toFixed?.(1)} s ${JSON.stringify(t2.translations)}`);
ok(typeof t1.translate === 'number', `lane A translated the pair (timing ${JSON.stringify(t1)})`);
ok(t1.translations?.runs >= 2, `the first check's translations (both sides) were answered by the translator process (${JSON.stringify(t1.translations)})`);
ok(t2.translations?.runs >= 2 && t2.translations.parsed === 0 && t2.translations.shared > 0, `the second check's translations parsed no file again: the translator kept them (${JSON.stringify(t2.translations)})`);
ok(r1.verdict === r2.verdict && JSON.stringify(r1.certificate?.lanes?.A?.verdict) === JSON.stringify(r2.certificate?.lanes?.A?.verdict), `the two checks agree (${r1.verdict}/${r1.certificate?.lanes?.A?.verdict}, ${r2.verdict}/${r2.certificate?.lanes?.A?.verdict})`);
// the fresh child's answer (the switch off, in a process of its own): the same verdict, the same lane A
const out = path.join(dir, 'cold.json');
const cold = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', args.parent, '--candidate', args.candidate, '--unit', 'total', '--n', '8', '--seed', '1', '--dafny-seconds', '10', '--out', out], { encoding: 'utf8', env: { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, 'warm-translator'].filter(Boolean).join(',') } });
let c = null; try { c = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { c = null; }
// a lane's seconds and its folder are this run's facts, never its answer
const laneA = (r) => JSON.stringify(r?.certificate?.lanes?.A ?? {}, (k, v) => (k === 'dir' || k === 'seconds' ? undefined : v)).replace(/lean-check-[A-Za-z0-9]+/g, 'lean-check-X');
const firstDiff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
const la = laneA(c), lb = laneA(r1), at = firstDiff(la, lb);
ok(c && c.verdict === r1.verdict && la === lb, `the fresh child's check gives the same verdict and lane A (${c?.verdict} vs ${r1.verdict}; first difference at ${at}: ${la.slice(Math.max(0, at - 80), at + 120)} | ${lb.slice(Math.max(0, at - 80), at + 120)}; exit ${cold.status})`);
// a request the translator does not answer (an argument translate.mjs refuses as a usage error) goes to the fresh child: null here
const w = typeof warmTranslate === 'function' ? warmTranslate(['--no-such-flag'], 20000) : undefined;
ok(BREAK ? w === null : w === null, `a usage error is the fresh child's to answer (${JSON.stringify(w)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`warm-translator: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`warm-translator: ${checks} checks pass`);
process.exit(0);
