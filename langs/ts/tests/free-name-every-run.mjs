#!/usr/bin/env node
// (lane m-hard-ask, design/free-name-every-run.md) a name the host sets, met first by a search run: the run sets it and
// runs the input again, as a draw does. The changed line sits behind a guard only the search meets
// (a world answer of one class, set by the search's class change) and then a read of a free host name: before, the search's run threw `HOST_FLAGS is not defined` and the line stayed
// unreached (PASS-bounded); now the witness is found.
// `node tests/free-name-every-run.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'free-name-every-run-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const unit = (ret) => `export function route(src: any): number {\n  const rec = src.read();\n  if (rec.constructor === Uint16Array) {\n    const flags = HOST_FLAGS.INDEX;\n    if (flags) {\n      return ${ret};\n    }\n  }\n  return 0;\n}\n`;
fs.writeFileSync(path.join(dir, 'parent.ts'), `declare const HOST_FLAGS: any;\n${unit('1')}`);
fs.writeFileSync(path.join(dir, 'candidate.ts'), `declare const HOST_FLAGS: any;\n${unit('2')}`);
const out = path.join(dir, 'v.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'free-name-every-run' : null].filter(Boolean).join(',') };
const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'route', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
const said = JSON.stringify({ verdict: v?.verdict ?? null, reason: String(v?.reason ?? '').slice(0, 300), stderr: String(r.stderr ?? '').slice(-300) });
ok(v && v.verdict === 'WITNESS', `the line behind the search-only guard and the free host name has a witness (${said})`);
ok(v && !/never reached|no input completes/.test(String(v.reason ?? '')), `the reason no longer says the changed line was not reached (${said})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`free-name-every-run: ${failed} check(s) failed`); process.exit(1); }
console.log('free-name-every-run: 2 checks pass');
