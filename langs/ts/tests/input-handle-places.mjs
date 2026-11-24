#!/usr/bin/env node
// (design/input-handle-places.md) a handle an input holds as a list's element is the input's own handle: the case holding it
// (an outcome the unit's own run produced) is kept, the element declared by a name made from its path. `node
// tests/input-handle-places.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'input-handle-places-'));
const files = {
  'parent.ts': 'export const other = 1;\n',
  'package.json': JSON.stringify({ name: 'lean-input-handle-places', private: true, devDependencies: { vitest: '^3.0.0' } }),
  'tsconfig.json': JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true } }),
  // every item of the list is a handle of lean's world (a package type the checkout does not hold), held at an element place
  'candidate.ts': "import type { Item } from 'item-kit';\n\nexport function count(box: { items: Item[]; limit: number }): number {\n  if (box.items.length > box.limit) throw new Error('too many');\n  return box.items.length;\n}\n",
};
for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), t);
const out = path.join(dir, 'out.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'input-handle-places' : null].filter(Boolean).join(',') };
spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'count', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--out', out], { cwd: dir, env, encoding: 'utf8', timeout: 280000 });
let c = null; try { c = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { c = null; }
let p = null; const walk = (x) => { if (p) return; if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.kind === 'new:proposed-test') p = x; else Object.values(x).forEach(walk); } }; walk(c);
const t = p?.text ?? '';
ok(p && p.check?.passed === p.cases, `a proposed test passes lean's runner model (${JSON.stringify(p ? { cases: p.cases, check: p.check } : null)})`);
ok(/const input_arg0_items_0\w* = \{\};/.test(t), 'a list element the input holds as a handle is declared by its place');
ok(/count\(\{ items: \[input_arg0_items_0\w*[^\n]*\)\)\.toThrow\(new \w+\("too many"\)\)/.test(t), 'the case holding those elements is kept: the call with them throws');
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`input-handle-places: ${failed} check(s) failed`); process.exit(1); }
console.log('input-handle-places: 3 checks pass');
