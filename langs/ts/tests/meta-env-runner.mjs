#!/usr/bin/env node
// (lane p-reach-load, design/meta-env-runner.md) under vitest a new unit reading import.meta.env runs (no input throws
// 'build-injected'); with no runner every input still throws. `node tests/meta-env-runner.mjs` passes; `--break` runs with
// LEAN_BREAK=meta-env-runner and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { pairRepo } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'meta-env-runner-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
try {
  const repo = path.join(tmp, 'repo'), out = path.join(tmp, 'report.json');
  const { base, head } = pairRepo(path.join(here, 'pairs', 'meta_env_runner'), repo);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'meta-env-runner' : null].filter(Boolean).join(',') };
  spawnSync(process.execPath, [path.join(here, '../pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(tmp, 'report.md'), '--runs-dir', path.join(tmp, 'runs'), '--cache-dir', path.join(tmp, 'cache'), '--fresh', '--n', '30', '--dafny-seconds', '30'], { cwd: tmp, env, encoding: 'utf8', timeout: 600000 });
  let rows = []; try { rows = JSON.parse(fs.readFileSync(out, 'utf8')).rows ?? []; } catch { /* below */ }
  const B = (file) => rows.find((r) => r.file === file && r.unit === 'apiBase')?.certificate?.lanes?.B ?? null;
  const web = B('web/src/url.ts'), plain = B('plain/src/url.ts');
  ok(web?.verdict === 'NEW' && web.inputs > 0 && web.faults === 0, `under vitest apiBase runs, no input throws (${JSON.stringify({ v: web?.verdict, inputs: web?.inputs, faults: web?.faults })})`);
  ok(plain?.verdict === 'NEW' && plain.inputs > 0 && plain.faults === plain.inputs, `with no runner every input throws build-injected (${JSON.stringify({ v: plain?.verdict, inputs: plain?.inputs, faults: plain?.faults })})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
if (failed) { console.log(`meta-env-runner: ${failed} check(s) failed`); process.exit(1); }
console.log('meta-env-runner: 2 checks pass');
