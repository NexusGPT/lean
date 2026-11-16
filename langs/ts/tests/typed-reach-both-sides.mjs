#!/usr/bin/env node
// (lane r3-outside, design/typed-reach-both-sides.md) the reach of a changed file through both versions' importers.
// a.ts changes a const enum's value (its own emit is unchanged: the enum is inlined, never emitted). b.ts re-exports it on
// both versions. The head adds c.ts, which imports it from b.ts and reads `E.X`, inlined into c.ts's emit. The queue
// order that loses c.ts under the old loop: a.ts expanded through the head's importers (b.ts found), then b.ts through
// the parent's importers alone, where c.ts does not exist. a.ts is then read erased (equal) with c.ts never compiled.
// With every file expanded through both maps, c.ts is in a.ts's reach and its emit differs: a.ts is not erased.
// `node tests/typed-reach-both-sides.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'typed-reach-both-sides'].filter(Boolean).join(',');
const { typedReading } = await import(path.join(here, '..', 'typed.mjs'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'typed-reach-both-sides-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
w('tsconfig.json', JSON.stringify({ compilerOptions: { target: 'ES2020', module: 'commonjs', strict: true }, include: ['src'] }));
const a = (v) => `export const enum E { X = ${v} }\nexport const keep = 0;\n`;
w('src/a.ts', a(2)); w('src/b.ts', "export { E } from './a';\nexport const viaB = 1;\n");
const c = "import { E } from './b';\nexport const v: number = E.X;\n";
w('src/c.ts', c);
const changes = [{ rel: 'src/a.ts', parent: a(1), head: a(2) }, { rel: 'src/c.ts', parent: null, head: c }];
const out = typedReading({ root: dir, changes, project: true });
const r = out.get('src/a.ts');
const said = JSON.stringify(r && { equal: r.equal, files: r.files, differs: r.differs, reason: r.reason });
ok(r && r.equal === false, `a.ts is not read erased: a file the head adds inlines its changed enum (${said})`);
ok(r && (r.differs ?? []).includes('src/c.ts'), `the reach holds c.ts, whose emit differs (${said})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`typed-reach-both-sides: ${failed} check(s) failed`); process.exit(1); }
console.log('typed-reach-both-sides: 2 checks pass');
