#!/usr/bin/env node
// (lane p-load-world, design/held-global-loads.md) a global no scope declares that the module reads while it loads (an
// extension's `extApi.runtime.onMessage.addListener(fn)`) is lean's handle, and the proposed test states the same handle
// before the import (loadPreamble), so what the load asks below it closes no load stub and the unit that reads a module
// binding set at load gets a proposed test. A write on the global at load (`extApi.ready = true`) keeps closing them.
// `node tests/held-global-loads.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'held-global-loads-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
fs.writeFileSync(path.join(dir, 'package.json'), '{ "name": "held", "type": "module" }\n');
const write = (name, extra) => fs.writeFileSync(path.join(dir, name), `declare const extApi: any;\nconst port = extApi.runtime.connect('panel');\nextApi.runtime.onMessage.addListener((m: unknown) => m);\n${extra}let total = 0;\nexport function add(n: number): number {\n  total += n;\n  return total;\n}\n`);
write('candidate.ts', ''); write('writes.ts', 'extApi.ready = true;\n');
const run = (file) => {
  const out = path.join(dir, file + '.json');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'held-global-loads' : null].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, file), '--unit', 'add', '--n', '10', '--seed', '1', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const shown = (r) => JSON.stringify((r?.records ?? []).map((x) => x?.reason).filter(Boolean)).slice(0, 400);
const closedBy = (r, what) => (r?.records ?? []).some((x) => new RegExp(`the load stubs are closed by: [^)]*${what}`).test(String(x?.reason)));
const r = run('candidate.ts'), w = run('writes.ts');
ok(r?.verdict === 'NEW', `the unit is NEW (${r?.verdict})`);
ok(!closedBy(r, 'global:extApi'), `the held global's reads and calls close no load stub (${shown(r)})`);
ok((r?.records ?? []).some((x) => x?.kind === 'new:proposed-test' && x.usable > 0 && /\("extApi" in globalThis\)/.test(String(x.text))), `the unit gets a proposed test of lean's own cases that states the global before the import (${shown(r)})`);
ok(BREAK || closedBy(w, 'set global:extApi\\.ready'), `a write on the held global still closes the load stubs (${shown(w)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`held-global-loads: ${failed} check(s) failed`); process.exit(1); }
console.log('held-global-loads: 4 checks pass');
