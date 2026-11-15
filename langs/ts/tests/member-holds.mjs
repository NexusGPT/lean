#!/usr/bin/env node
// (design/member-holds.md) a member guarded by its receiver's own collection holding the argument it is handed
// (`this.live.has(item)`): the writer's member search makes the constructed receiver's Set hold the call's own argument
// (member-holds: memberCall gives holdsChanges the receiver's fields; input-holds: the argument is a drawn record, named by
// its place in the inputs), and the written test states it. `node tests/member-holds.mjs` passes; `--break` runs once per
// switch (member-holds, input-holds), each run must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const files = {
  'parent.ts': 'export const other = 1;\n',
  'package.json': JSON.stringify({ name: 'lean-member-holds', private: true, devDependencies: { vitest: '^3.0.0' } }),
  'tsconfig.json': JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true } }),
  'candidate.ts': "export class Pool {\n  readonly live = new Set<{ id: string }>();\n  release(item: { id: string }): string {\n    if (!this.live.has(item)) throw new Error('not live');\n    this.live.delete(item);\n    return 'released';\n  }\n}\n",
};
const run = (extra) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'member-holds-'));
  for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), t);
  const out = path.join(dir, 'out.json');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'Pool.release', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--out', out], { cwd: dir, env, encoding: 'utf8', timeout: 280000 });
  let c = null; try { c = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { c = null; }
  let p = null; const walk = (x) => { if (p) return; if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test') p = x; else Object.values(x).forEach(walk); } }; walk(c);
  fs.rmSync(dir, { recursive: true, force: true });
  return p;
};
const checks = (p, label) => {
  let failed = 0; const ok = (cond, what) => { if (!cond) { failed++; console.log(`FAIL ${label}: ${what}`); } };
  const st = p?.statements ?? {};
  ok(p && p.check?.passed === p.cases, `a proposed test passes lean's runner model (${JSON.stringify(p ? { cases: p.cases, check: p.check } : null)})`);
  ok(st.reached === st.listed && (st.unreached ?? []).length === 0, `a kept case completes the guarded statements (reached ${st.reached} of ${st.listed}, missed ${JSON.stringify(st.missed)})`);
  ok(/held_0\);\n\s+expect\(self\.release\(held_0\)\)\.toEqual\("released"\)/.test(p?.text ?? ''), 'the test makes the receiver\'s Set hold the argument it then hands the call');
  return failed;
};
let failed = 0;
if (!BREAK) failed += checks(run(null), 'on');
else for (const sw of ['member-holds', 'input-holds']) { const f = checks(run(sw), `LEAN_BREAK=${sw}`); console.log(`${sw}: ${f} check(s) failed`); if (!f) failed++; }
if (BREAK) { if (failed) { console.log(`member-holds --break: ${failed} switch(es) left the checks green`); process.exit(1); } console.log('member-holds --break: every switch fails the checks (expected)'); process.exit(1); }
if (failed) { console.log(`member-holds: ${failed} check(s) failed`); process.exit(1); }
console.log('member-holds: 3 checks pass');
