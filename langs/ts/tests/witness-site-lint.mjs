#!/usr/bin/env node
// (lane m-speed, design/witness-site-lint.md) the advice of a lane B witness's candidate site is read from the lint of the
// units that meet the site's lines, not of the whole file, and it is the same advice. `node tests/witness-site-lint.mjs`
// passes; `--break` (LEAN_BREAK=witness-site-lint: the whole file, as before) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break'); if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'witness-site-lint'].filter(Boolean).join(',');
const here = path.dirname(fileURLToPath(import.meta.url));
const { check } = await import('../check.mjs');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-site-lint-'));
// the witnessed unit's changed line holds a construct the lint names with advice (a generator); other units of the
// file are the lint's work that no witness's advice reads
const others = Array.from({ length: 12 }, (_, k) => `export function other${k}(x: number): number {\n  function* g() { yield x * ${k + 2}; } return g().next().value as number;\n}\n`).join('');
const side = (n) => `export function f(x: number): number {\n  function* g() { yield x + ${n}; } return g().next().value as number;\n}\n${others}`;
fs.writeFileSync(path.join(dir, 'parent.ts'), side(1));
fs.writeFileSync(path.join(dir, 'candidate.ts'), side(2));
const args = { parent: path.join(dir, 'parent.ts'), candidate: path.join(dir, 'candidate.ts'), unit: 'f', n: 8, seed: 1, project: false, dafnySeconds: 10 };
const r = await check(args);
const site = r.witness?.where?.lines?.candidate ?? null;
console.log(`verdict ${r.verdict}; site ${JSON.stringify(site)}; advice ${JSON.stringify(r.witness?.where?.advice ?? null)}; lint read ${JSON.stringify(r.certificate?.adviceLint ?? null)}`);
ok(r.verdict === 'WITNESS' && site && path.resolve(site.file) === path.resolve(args.candidate), `lane B witnessed the unit at a candidate site (${r.verdict}, ${JSON.stringify(site)})`);
ok(Array.isArray(r.certificate?.adviceLint?.ranges) && r.certificate.adviceLint.ranges.length === 1 && r.certificate.adviceLint.ranges[0][0] === site?.start && r.certificate.adviceLint.ranges[0][1] === site?.end, `the advice's lint read the witness site's lines only (${JSON.stringify(r.certificate?.adviceLint ?? null)})`);
// the whole file's lint, in a process of its own with the switch off: the same witness, the same advice
const out = path.join(dir, 'whole.json');
const whole = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', args.parent, '--candidate', args.candidate, '--unit', 'f', '--n', '8', '--seed', '1', '--no-project', '--dafny-seconds', '10', '--out', out], { encoding: 'utf8', env: { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, 'witness-site-lint'].filter(Boolean).join(',') } });
let w = null; try { w = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { w = null; }
ok(w && w.verdict === r.verdict && JSON.stringify(w.witness?.where ?? null) === JSON.stringify(r.witness?.where ?? null), `the whole file's lint gives the same witness site and advice (${JSON.stringify(w?.witness?.where?.advice ?? null)} | ${JSON.stringify(r.witness?.where?.advice ?? null)}; exit ${whole.status})`);
ok(!!r.witness?.where?.advice, `the advice is there to compare: a finding with advice covers the site (${JSON.stringify(r.witness?.where?.advice ?? null)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`witness-site-lint: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`witness-site-lint: ${checks} checks pass`);
process.exit(0);
