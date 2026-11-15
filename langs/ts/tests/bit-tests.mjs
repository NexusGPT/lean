#!/usr/bin/env node
// (lane m-hard-ask, design/bit-tests.md) a flag test `mode & FLAG` that a target condition reads (itself, or through a
// local it reads): the input leaf on its side takes every bit (-1, and 2^31 - 1 where it must stay positive), so the
// test holds whatever bit the flag is. Before, no draw and no search move gave the leaf both flag bits and the changed
// line stayed unreached (PASS-bounded); now the witness is found.
// `node tests/bit-tests.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bit-tests-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
// the shape of three.js's WebGPUAttributeUtils.createAttribute (read in design/bit-tests.md), written anew: a JavaScript
// unit whose flag parameter has a JSDoc type no file declares (no value move of its own), behind a world class test
const unit = (ret) => `export const FLAGS = { INDEX: 1 << 20, STORAGE: 1 << 21, SIGN: 1 << 31 };\n/**\n * @param {Source} src\n * @param {HostUsage} usage\n */\nexport function route(src, usage) {\n  const rec = src.read();\n  if (rec.constructor === Uint16Array) {\n    const isIndex = (usage & FLAGS.INDEX) === FLAGS.INDEX;\n    const isStorage = (usage & FLAGS.STORAGE) === FLAGS.STORAGE;\n    if (isIndex && isStorage && (usage & FLAGS.SIGN) === 0) {\n      return ${ret};\n    }\n  }\n  return 0;\n}\n`;
fs.writeFileSync(path.join(dir, 'parent.js'), unit('1'));
fs.writeFileSync(path.join(dir, 'candidate.js'), unit('2'));
const out = path.join(dir, 'v.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'bit-tests' : null].filter(Boolean).join(',') };
const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.js'), '--candidate', path.join(dir, 'candidate.js'), '--unit', 'route', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
const said = JSON.stringify({ verdict: v?.verdict ?? null, reason: String(v?.reason ?? '').slice(0, 300), stderr: String(r.stderr ?? '').slice(-300) });
ok(v && v.verdict === 'WITNESS', `the line behind two flag tests of one parameter, behind a class test of a world answer, has a witness (${said})`);
ok(v && !/never reached|no input completes/.test(String(v.reason ?? '')), `the reason no longer says the changed line was not reached (${said})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`bit-tests: ${failed} check(s) failed`); process.exit(1); }
console.log('bit-tests: 2 checks pass');
