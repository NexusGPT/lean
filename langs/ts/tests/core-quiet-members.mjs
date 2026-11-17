#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md, the lead's (iii)) in a second attempt (LEAN_REAL_ATTEMPT=1) a package copies
// process at load (for-in): each member lean does not model is lean's handle, read quietly, and the row names it
// (new:quiet). Only a use of such a member is a request, each trapped:
//   noUse  - the copy never used: a written test passing lean's model, the row naming process.release;
//   deeper - a property read past the copy (c.release.name),
//   call   - a call on a member (c.moduleLoadList.slice()),
//   coerce - a coercion to a primitive ('' + c.title),
//   foreign- code lean does not hold reading it (JSON.stringify(c.release)):
//            each a request, and the unit gets no written test, the row naming the member used.
// Not trapped (a Proxy cannot see it): === and typeof on the handle; shown as `compare`, which writes a test stating
// lean's handle's answer. `node tests/core-quiet-members.mjs` passes; `--break` (core-quiet-members off) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'core-quiet-'));
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app', dependencies: { tinyproc: '1' } }));
put('node_modules/tinyproc/package.json', JSON.stringify({ name: 'tinyproc', main: 'index.js', types: 'index.d.ts' }));
put('node_modules/tinyproc/index.js', "var c = {};\nfor (var k in process) c[k] = process[k];\nexports.copy = function () { return c; };\n");
put('node_modules/tinyproc/index.d.ts', 'export declare function copy(): any;\n');
put('src/p.ts', 'export const other = 1;\n');
const units = {
  noUse: "  return n + 1;",
  deeper: "  return String(c.release.name).length + n;",
  call: "  return c.moduleLoadList.slice(0).length + n;",
  coerce: "  return ('' + c.title).length + n;",
  foreign: "  return JSON.stringify(c.release).length + n;",
  compare: "  return (c.title === 'node' ? 1 : 0) + n;",
};
for (const [u, body] of Object.entries(units)) put(`src/${u}.ts`, `import { copy } from 'tinyproc';\nconst c = copy();\nexport function ${u}(n: number): number {\n${body}\n}\n`);
const env = { ...process.env, LEAN_REAL_ATTEMPT: '1', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'core-quiet-members' : null].filter(Boolean).join(',') };
const run = (u) => {
  const out = path.join(root, `${u}.json`);
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/p.ts'), '--candidate', path.join(root, `src/${u}.ts`), '--unit', u, '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out], { env, cwd: root, encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26 });
  let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
  const recs = v?.certificate?.newUnit?.records ?? [];
  const pt = recs.find((x) => x.kind === 'new:proposed-test') ?? null;
  const quiet = recs.find((x) => x.kind === 'new:quiet')?.members ?? [];
  const text = JSON.stringify(recs.filter((x) => x.kind !== 'new:proposed-test'));
  const passes = !!pt && (pt.check?.passed ?? 0) > 0 && (pt.check?.failed ?? 0) === 0;
  return { pt, passes, quiet, text, said: JSON.stringify({ verdict: v?.verdict ?? null, passes, quiet: quiet.slice(0, 6), stops: recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason).slice(0, 220)), test: String(pt?.text ?? '').slice(-140) }) };
};
const r = Object.fromEntries(Object.keys(units).map((u) => [u, run(u)]));
for (const [u, x] of Object.entries(r)) console.log(`${u}: ${x.said}`);
ok(r.noUse.passes && r.noUse.quiet.includes('process.release') && !/module:process\.release/.test(r.noUse.text), `a copy never used asks nothing: a test passing the model, the row naming process.release (${r.noUse.said})`);
ok(!r.deeper.pt && /the run used [^"]*process\.release/.test(r.deeper.text) && /process\.release[^"]*\.name/.test(r.deeper.text), `a read past the copy is a request naming it (${r.deeper.said})`);
ok(!r.call.pt && /the run used [^"]*process\.moduleLoadList/.test(r.call.text), `a call on a copied member is a request naming it (${r.call.said})`);
ok(!r.coerce.pt && /the run used [^"]*process\.title/.test(r.coerce.text), `a coercion of a copied member is a request naming it (${r.coerce.said})`);
ok(!r.foreign.pt && /the run used [^"]*process\.release/.test(r.foreign.text), `code lean does not hold reading a copied member is a request naming it (${r.foreign.said})`);
console.log(`compare (not trapped by a Proxy: === and typeof): ${r.compare.said}`);
fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`core-quiet-members: ${failed} check(s) failed`); process.exit(1); }
console.log('core-quiet-members: 5 checks pass');
