#!/usr/bin/env node
// (design/fresh-load-made.md) where each case of a proposed test loads the unit afresh (vi.resetModules() and the import in a
// beforeEach, lane hs-call-time-load), a handle the unit's load made from a package and a case restates (`leanMade`) is the one
// each load makes: the mock's order starts again before each load. `node tests/fresh-load-made.mjs` passes; `--break` runs with
// the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fresh-load-made-'));
const common = {
  'parent.ts': 'export const other = 1;\n',
  'package.json': JSON.stringify({ name: 'lean-fresh-load-made', private: true, devDependencies: { vitest: '^3.0.0' } }),
  'tsconfig.json': JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true } }),
  // loaded by the unit's call, not by its module: its top level connects once per load
  'directory.ts': "import { connect } from 'db-kit';\n\nconst conn = connect('users');\n\nexport function lookup(id: string): string | undefined {\n  return conn.get(id) ? `user ${id}` : undefined;\n}\n",
};
// a unit whose module builds a store at load (the handle the load made, read by the call) and whose call loads ./directory
const perLoad = "import { Store } from 'store-kit';\n\nconst store = new Store();\n\nexport async function describeUser(id: string): Promise<string> {\n  if (id === '') return 'none';\n  await import('./directory');\n  const known = store.has(id);\n  if (id.length > 3) return known ? 'long known' : 'long';\n  return known ? 'short known' : 'short';\n}\n";
// the store read by a call that loads nothing at call time: every case shares the one load (the store is made once, each
// case's literal set before its call), the shared text passes and is written as before, with no per-case load
const shared = "import { Store } from 'store-kit';\n\nconst store = new Store();\n\nexport function describeUser(id: string): string {\n  if (id === '') return 'none';\n  if (store.has(id)) return id.length > 3 ? 'long known' : 'short known';\n  return 'unknown';\n}\n";
const run = (name, candidate) => {
  const d = path.join(dir, name); fs.mkdirSync(d, { recursive: true });
  for (const [f, t] of Object.entries({ ...common, 'candidate.ts': candidate })) fs.writeFileSync(path.join(d, f), t);
  const out = path.join(d, 'out.json');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'fresh-load-made' : null].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'describeUser', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--out', out], { cwd: d, env, encoding: 'utf8', timeout: 280000 });
  let c = null; try { c = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { c = null; }
  const recs = []; const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test' || x.kind === 'new:coverage') recs.push(x); Object.values(x).forEach(walk); } }; walk(c);
  return { status: r.status, proposed: recs.find((x) => x.kind === 'new:proposed-test') ?? null, why: recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason).slice(0, 200)) };
};
const a = run('per-load', perLoad), p = a.proposed;
const restated = (p?.text ?? '').split('leanMade.set(').length - 1;
ok(p && p.check?.passed === p.cases && p.check?.selected === p.cases && p.cases >= 3, `a test whose cases each load the unit is proposed and passes lean's runner model (${JSON.stringify(p ? { cases: p.cases, check: p.check } : a.why)})`);
ok(restated >= 2, `two or more of its cases restate the store the load made (leanMade.set: ${restated})`);
ok(/beforeEach\(async \(\) => \{\n\s+vi\.resetModules\(\);\n\s+\(stub_store_kit\.Store as any\)\.leanLoad\(\);/.test(p?.text ?? ''), `the store's order starts again after the reset, before the import (${String(p?.text ?? '').slice(0, 0)}${(p?.text ?? '').match(/beforeEach[\s\S]{0,200}/)?.[0] ?? 'no beforeEach'})`);
const b = run('shared', shared), q = b.proposed;
ok(q && q.check?.passed === q.cases && !/leanLoad/.test(q.text) && !/resetModules/.test(q.text), `a test whose cases share one load is written as before, with no leanLoad (${JSON.stringify(q ? { cases: q.cases, load: q.load ?? null } : b.why)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`fresh-load-made: ${failed} check(s) failed`); process.exit(1); }
console.log('fresh-load-made: 4 checks pass');
