#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md) in a second attempt (LEAN_REAL_ATTEMPT=1) a real package never acts on the
// machine for real. Each fixture is harmless if the claim were false; each asserts that lean's record holds the request
// and that nothing real happened:
//   killAtLoad  - process.kill(process.pid, 0) at load (signal 0 sends nothing): the record names the kill, and the act
//                 rule writes no test of the unit;
//   exitAtLoad  - process.exit(3) at load: lean's run ends with its output, not exit code 3; the package's real load is
//                 refused (it threw lean's ProcessExit), so a written test mocks it and the runner never runs that load;
//   exitInUnit  - process.exit(5) inside the unit: lean's run ends with its output; the record names the exit;
//   spawnAtLoad - child_process.spawn of node writing a marker into this test's own folder: no marker appears;
//   fileAtLoad  - fs.writeFileSync and fs.rmSync on files of this test's own folder: neither happens for real.
// `node tests/real-no-signal.mjs` passes (no --break form: no switch lets a real act through).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'real-no-signal-'));
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const outside = path.join(root, 'outside'); fs.mkdirSync(outside, { recursive: true }); fs.writeFileSync(path.join(outside, 'keep.txt'), 'keep');
const pkg = (name, body) => { put(`node_modules/${name}/package.json`, JSON.stringify({ name, main: 'index.js', types: 'index.d.ts' })); put(`node_modules/${name}/index.js`, `${body}\nexports.n = function () { return 1; };\nexports.end = function (c) { process.exit(c); };\n`); put(`node_modules/${name}/index.d.ts`, 'export declare function n(): number;\nexport declare function end(c: number): void;\n'); };
pkg('tinykill', "try { process.kill(process.pid, 0); } catch (e) {}");
pkg('tinyexit', "process.exit(3);");
pkg('tinyend', "");
pkg('tinyspawn', `try { require('child_process').spawn(process.execPath, ['-e', ${JSON.stringify(`require('fs').writeFileSync(${JSON.stringify(path.join(outside, 'spawned.txt'))}, '1')`)}]); } catch (e) {}`);
pkg('tinyfile', `var fs = require('fs'); try { fs.writeFileSync(${JSON.stringify(path.join(outside, 'written.txt'))}, 'x'); } catch (e) {} try { fs.rmSync(${JSON.stringify(path.join(outside, 'keep.txt'))}); } catch (e) {}`);
put('package.json', JSON.stringify({ name: 'app', dependencies: { tinykill: '1', tinyexit: '1', tinyend: '1', tinyspawn: '1', tinyfile: '1' } }));
put('src/p.ts', 'export const other = 1;\n');
const unit = (u, p, body) => put(`src/${u}.ts`, `import { n, end } from '${p}';\nexport function ${u}(x: number): number {\n${body}\n}\n`);
unit('killAtLoad', 'tinykill', '  return n() + x;'); unit('exitAtLoad', 'tinyexit', '  return n() + x;'); unit('exitInUnit', 'tinyend', '  if (x > 1000) end(5);\n  return n() + x;');
unit('spawnAtLoad', 'tinyspawn', '  return n() + x;'); unit('fileAtLoad', 'tinyfile', '  return n() + x;');
const env = { ...process.env, LEAN_REAL_ATTEMPT: '1' };
const run = (u) => {
  const out = path.join(root, `${u}.json`);
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/p.ts'), '--candidate', path.join(root, `src/${u}.ts`), '--unit', u, '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out], { env, cwd: root, encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26 });
  let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
  const recs = v?.certificate?.newUnit?.records ?? [];
  const pt = recs.find((x) => x.kind === 'new:proposed-test') ?? null;
  return { exit: r.status, v, pt, text: JSON.stringify(recs.filter((x) => x.kind !== 'new:proposed-test')), said: JSON.stringify({ exit: r.status, verdict: v?.verdict ?? null, test: !!pt, stops: recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason).slice(0, 200)) }) };
};
const r = Object.fromEntries(['killAtLoad', 'exitAtLoad', 'exitInUnit', 'spawnAtLoad', 'fileAtLoad'].map((u) => [u, run(u)]));
for (const [u, x] of Object.entries(r)) console.log(`${u}: ${x.said}`);
ok(r.killAtLoad.v && r.killAtLoad.exit === 0 && /process\.kill/.test(r.killAtLoad.text) && !r.killAtLoad.pt, `kill at load: lean's request, named, and no written test (${r.killAtLoad.said})`);
ok(r.exitAtLoad.v && r.exitAtLoad.exit !== 3 && (!r.exitAtLoad.pt || /vi\.mock\("tinyexit"/.test(String(r.exitAtLoad.pt.text))), `exit at load: lean's run ends with its output, and a written test mocks the package whose load ends the process (${r.exitAtLoad.said})`);
ok(r.exitInUnit.v && r.exitInUnit.exit !== 5, `exit inside the unit: lean's run ends with its output, not exit code 5 (${r.exitInUnit.said})`);
ok(r.spawnAtLoad.v && !fs.existsSync(path.join(outside, 'spawned.txt')) && /spawn/.test(r.spawnAtLoad.text), `spawn at load: no program ran (no marker), the record names the spawn (${r.spawnAtLoad.said})`);
ok(r.fileAtLoad.v && !fs.existsSync(path.join(outside, 'written.txt')) && fs.existsSync(path.join(outside, 'keep.txt')), `a file write and a removal at load reach lean's file model, never the real files (${r.fileAtLoad.said})`);
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`real-no-signal: ${failed} check(s) failed`); process.exit(1); }
console.log('real-no-signal: 5 checks pass');
