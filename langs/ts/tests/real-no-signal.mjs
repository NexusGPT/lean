#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md) in a second attempt (LEAN_REAL_ATTEMPT=1) a real package that signals or ends
// a process never does so for real: process.kill, a child's kill and process.exit at load meet lean's process model and
// lean's handles. A live process the test starts (its pid written into the package) is still alive after lean's run, and
// lean's own run ends with its output written. `node tests/real-no-signal.mjs` passes (no --break form: there is no switch
// that lets a real signal through).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'real-no-signal-'));
const victim = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 600000)'], { stdio: 'ignore' });
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app', dependencies: { tinykill: '1', tinyexit: '1' } }));
put('node_modules/tinykill/package.json', JSON.stringify({ name: 'tinykill', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinykill/index.js', `var cp = require('child_process');\ntry { process.kill(${victim.pid}, 'SIGKILL'); } catch (e) {}\ntry { var c = cp.spawn('sleep', ['1']); c.kill('SIGKILL'); } catch (e) {}\nexports.n = function () { return 1; };\n`);
put('node_modules/tinykill/index.d.ts', 'export declare function n(): number;\n');
put('node_modules/tinyexit/package.json', JSON.stringify({ name: 'tinyexit', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinyexit/index.js', "process.exit(3);\nexports.n = function () { return 2; };\n");
put('node_modules/tinyexit/index.d.ts', 'export declare function n(): number;\n');
put('src/p.ts', 'export const other = 1;\n');
put('src/k.ts', "import { n } from 'tinykill';\nexport function k(x: number): number {\n  return n() + x;\n}\n");
put('src/e.ts', "import { n } from 'tinyexit';\nexport function e(x: number): number {\n  return n() + x;\n}\n");
const env = { ...process.env, LEAN_REAL_ATTEMPT: '1' };
const run = (file, unit) => {
  const out = path.join(root, `${unit}.json`);
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/p.ts'), '--candidate', path.join(root, file), '--unit', unit, '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out], { env, cwd: root, encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26 });
  let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
  return { exit: r.status, signal: r.signal, v, text: JSON.stringify(v?.certificate?.newUnit?.records ?? []) };
};
const a = run('src/k.ts', 'k');
let alive = true; try { process.kill(victim.pid, 0); } catch { alive = false; }
console.log(`kill unit: exit ${a.exit} signal ${a.signal} verdict ${a.v?.verdict ?? null} victim alive ${alive}; records name kill: ${/kill/.test(a.text)}`);
ok(alive && a.v && /kill/.test(a.text), 'process.kill and a child\'s kill at load are lean\'s requests: the live process survives and lean writes its output');
const b = run('src/e.ts', 'e');
console.log(`exit unit: exit ${b.exit} signal ${b.signal} verdict ${b.v?.verdict ?? null}; records: ${b.text.slice(0, 200)}`);
ok(b.v && b.exit !== 3, 'process.exit at load is lean\'s model (ProcessExit): lean\'s run ends with its output, not with the package\'s exit code');
victim.kill('SIGKILL');
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`real-no-signal: ${failed} check(s) failed`); process.exit(1); }
console.log('real-no-signal: 2 checks pass');
