#!/usr/bin/env node
// A lane B run whose side throws `Cannot read properties of null (reading 'b')` reaches exec/run.mjs keepBlock, which
// reads the runtime-message table (exec/runtime-messages.mjs RUNTIME_MESSAGES: derefMember, shapeErrorOf). The unit reads
// a member of a field its type lets be null; the change is on the line after the read. The run must give its verdict
// (WITNESS: the sides differ where the read succeeds) and no ReferenceError of lean's own: an import of the table lost
// (put inside a comment) failed every such run.
// Run: node langs/ts/tests/runtime-messages-read.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const lean = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-runtime-messages-'));
let fail = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); if (!ok) fail++; };
const unit = (k) => `type Box = { a: { b: number } | null };\nexport function f(o: Box): number {\n  const v = o.a.b;\n  return v + ${k};\n}\n`;
fs.writeFileSync(path.join(tmp, 'parent.ts'), unit(1)); fs.writeFileSync(path.join(tmp, 'candidate.ts'), unit(2));
const out = path.join(tmp, 'run.json');
const r = spawnSync(process.execPath, [path.join(lean, 'exec/run.mjs'), '--parent', path.join(tmp, 'parent.ts'), '--candidate', path.join(tmp, 'candidate.ts'), '--unit', 'f', '--n', '30', '--no-project', '--out', out], { cwd: lean, env: process.env, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 300000 });
fs.writeFileSync(path.join(tmp, 'run.log'), `${r.stdout}\n${r.stderr}`);
let res = {}; try { res = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) { res = { error: String(e.message) }; }
const text = `${r.stdout}\n${r.stderr}\n${JSON.stringify(res)}`;
check('the run gives its verdict', r.status === 0 && res.verdict === 'WITNESS', `exit ${r.status}, verdict ${res.verdict ?? res.error}: ${String(res.reason ?? '').slice(0, 200)}`);
check("no ReferenceError of lean's own", !/ReferenceError|RUNTIME_MESSAGES is not defined/.test(text), (text.match(/[^\n]*(?:ReferenceError|RUNTIME_MESSAGES is not defined)[^\n]*/) ?? ['none'])[0].slice(0, 200));
if (fail) console.log(`kept for reading: ${tmp}`); else fs.rmSync(tmp, { recursive: true, force: true });
console.log(fail ? `runtime-messages-read: ${fail} check(s) failed` : 'runtime-messages-read: every check passes');
process.exit(fail ? 1 : 0);
