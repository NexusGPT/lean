#!/usr/bin/env node
// (lane p-load-world, design/load-clock.md) a module constant made from the clock at load (`const startedAt = new Date()`)
// holds lean's instant; the proposed test sets the runner's fake Date to it before it imports the unit, so the unit that
// reads the binding gets a proposed test. A load that read the clock twice (two instants) keeps closing the load stubs.
// `node tests/load-clock.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'load-clock-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
fs.writeFileSync(path.join(dir, 'package.json'), '{ "name": "clock", "type": "module" }\n');
const write = (name, init) => fs.writeFileSync(path.join(dir, name), `${init}\nexport function stamp(n: number): number {\n  return startedAt.getTime() > 0 ? n + 1 : n;\n}\n`);
write('candidate.ts', 'const startedAt = new Date();');
write('twice.ts', 'const first = Date.now();\nconst startedAt = new Date(first > 0 ? Date.now() : 0);');
const run = (file) => {
  const out = path.join(dir, file + '.json');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'load-clock' : null].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, file), '--unit', 'stamp', '--n', '10', '--seed', '1', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const shown = (r) => JSON.stringify((r?.records ?? []).map((x) => x?.reason).filter(Boolean)).slice(0, 400);
const closedBy = (r, what) => (r?.records ?? []).some((x) => new RegExp(`the load stubs are closed by: [^)]*${what}`).test(String(x?.reason)));
const r = run('candidate.ts'), w = run('twice.ts');
ok(r?.verdict === 'NEW', `the unit is NEW (${r?.verdict})`);
ok(!closedBy(r, 'new Date'), `the clock read at load closes no load stub (${shown(r)})`);
ok((r?.records ?? []).some((x) => x?.kind === 'new:proposed-test' && x.usable > 0 && /setSystemTime\(\d+\)/.test(String(x.text))), `the unit gets a proposed test that sets the clock before the import (${shown(r)})`);
ok(BREAK || closedBy(w, 'call Date\\.now'), `two clock reads at load still close the load stubs (${shown(w)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`load-clock: ${failed} check(s) failed`); process.exit(1); }
console.log('load-clock: 4 checks pass');
