#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md, the lead's (iii), right by construction) in a second attempt
// (LEAN_REAL_ATTEMPT=1) a member of process that lean does not model, read at load, is quiet only when its real kind is
// an object: one stable plain handle per member, so === and typeof agree with the runner. A primitive member (title) is
// never quiet. Each use of a quiet member is a request, and the unit gets no written test:
//   noUse      - the members never used: a test passing lean's model, the row naming process.release (object);
//   deeper, foreign - a read past it, code lean does not hold reading it: a request, no written test;
//   call       - Object.prototype's toString called on it: Node's own on a plain object, as in the runner (15);
//   loads      - process.moduleLoadList, an array (its own coercion): never quiet, its read at load a request;
//   coerce     - a coercion of process.release, a plain object: Object.prototype's, as in the runner ("[object Object]");
//   title      - === on process.title, a primitive: no written test;
//   same       - === between two reads of process.release: the test states true;
//   kinds      - typeof of process.release and process.cwd: the test states "object function".
// `node tests/core-quiet-members.mjs` passes; `--break` (core-quiet-members off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'core-quiet-'));
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app', dependencies: { tinyproc: '1', tinytitle: '1', tinyloads: '1' } }));
put('node_modules/tinyproc/package.json', JSON.stringify({ name: 'tinyproc', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinyproc/index.js', "var c = { release: process.release, release2: process.release, cwd: process.cwd };\nexports.copy = function () { return c; };\n");
put('node_modules/tinyproc/index.d.ts', 'export declare function copy(): any;\n');
put('node_modules/tinytitle/package.json', JSON.stringify({ name: 'tinytitle', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinytitle/index.js', "var t = process.title;\nexports.title = function () { return t; };\n");
put('node_modules/tinytitle/index.d.ts', 'export declare function title(): any;\n');
put('node_modules/tinyloads/package.json', JSON.stringify({ name: 'tinyloads', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinyloads/index.js', "var l = process.moduleLoadList;\nexports.copy = function () { return { loads: l }; };\n");
put('node_modules/tinyloads/index.d.ts', 'export declare function copy(): any;\n');
put('src/p.ts', 'export const other = 1;\n');
const units = {
  noUse: ["tinyproc", "  return n + 1;"],
  deeper: ["tinyproc", "  return String(c.release.name).length + n;"],
  call: ["tinyproc", "  return c.release.toString().length + n;"],
  loads: ["tinyloads", "  return c.loads.length + n;"],
  coerce: ["tinyproc", "  return ('' + c.release).length + n;"],
  foreign: ["tinyproc", "  return JSON.stringify(c.release).length + n;"],
  same: ["tinyproc", "  return String(c.release === c.release2) + n;"],
  kinds: ["tinyproc", "  return typeof c.release + ' ' + typeof c.cwd + n;"],
};
for (const [u, [pkg, body]] of Object.entries(units)) put(`src/${u}.ts`, `import { copy } from '${pkg}';\nconst c = copy();\nexport function ${u}(n: number): unknown {\n${body}\n}\n`);
put('src/title.ts', "import { title } from 'tinytitle';\nconst t = title();\nexport function titleIs(n: number): number {\n  return (t === 'node' ? 1 : 0) + n;\n}\n");
const env = { ...process.env, LEAN_REAL_ATTEMPT: '1', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'core-quiet-members' : null].filter(Boolean).join(',') };
const run = (file, u) => {
  const out = path.join(root, `${u}.json`);
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/p.ts'), '--candidate', path.join(root, file), '--unit', u, '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out], { env, cwd: root, encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26 });
  let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
  const recs = v?.certificate?.newUnit?.records ?? [];
  const pt = recs.find((x) => x.kind === 'new:proposed-test') ?? null;
  const quiet = recs.find((x) => x.kind === 'new:quiet')?.members ?? [];
  const text = JSON.stringify(recs.filter((x) => x.kind !== 'new:proposed-test'));
  const passes = !!pt && (pt.check?.passed ?? 0) > 0 && (pt.check?.failed ?? 0) === 0;
  return { pt, passes, quiet, text, t: String(pt?.text ?? ''), said: JSON.stringify({ verdict: v?.verdict ?? null, passes, quiet, stops: recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason).slice(0, 200)), test: String(pt?.text ?? '').slice(-160) }) };
};
const r = Object.fromEntries(Object.keys(units).map((u) => [u, run(`src/${u}.ts`, u)]));
r.title = run('src/title.ts', 'titleIs');
for (const [u, x] of Object.entries(r)) console.log(`${u}: ${x.said}`);
ok(r.noUse.passes && r.noUse.quiet.includes('process.release (object)'), `members never used ask nothing: a test passing the model, the row naming process.release (object) (${r.noUse.said})`);
// the row names the member used: lean's own words for the use ("the run used process.release"), or, where an earlier rule
// already refuses the call (a call no stub answers), that refusal naming the member's request (module:process.release.toJSON)
for (const u of ['deeper', 'foreign']) ok(!r[u].pt && /the run used [^"]*process\.release|module:process\.release\.\w+/.test(r[u].text), `a use (${u}) is a request: no written test, the row naming the member (${r[u].said})`);
ok(r.call.passes && /toEqual\(15\)/.test(r.call.t), `Object.prototype's toString on a plain member is Node's own: the test states 15 (${r.call.said})`);
ok(!r.loads.passes && /process\.moduleLoadList/.test(r.loads.text), `an array member is never quiet: its read at load is a request, no written test passing the model (${r.loads.said})`);
ok(r.coerce.passes && /toEqual\(15\)/.test(r.coerce.t), `a coercion of a plain object member is Object.prototype's, as in the runner: the test states 15 (${r.coerce.said})`);
ok(!r.title.passes, `=== on process.title, a primitive never quiet: no written test passing the model (${r.title.said})`);
ok(r.same.passes && /toEqual\("true0"\)|"true0"/.test(r.same.t), `=== between two reads of process.release states true (${r.same.said})`);
ok(r.kinds.passes && /"object function0"/.test(r.kinds.t), `typeof states the real kinds, object and function (${r.kinds.said})`);
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`core-quiet-members: ${failed} check(s) failed`); process.exit(1); }
console.log('core-quiet-members: 9 checks pass');
