#!/usr/bin/env node
// (lane r3-outside, design/typed-reach-by-name.md) a changed file's reach read by name: the files that read a changed
// name of it. Each case changes src/a.ts alone, so its row's `files` is the size of the reach and `differs` names the
// files whose emit differs. The whole importer closure (before, and `--break`) reads every importer: each case's count
// is then too large, and the checks fail.
// 1. a by-name importer stays in: b.ts imports the changed const enum E and inlines E.X (its emit differs);
// 2. an importer of another name is out: d.ts imports `other` alone, unchanged;
// 3. a decorated parameter typed through an alias of a changed class-to-interface stays in: b.ts re-exports C as D,
//    c.ts types a decorated constructor's parameter with D (design:paramtypes names D, then Object);
// 4. a namespace importer stays in: n.ts imports a.ts whole and inlines A.E.X;
// 5. a changed name with a declaration in another file (a module augmentation) keeps the whole closure;
// 6. an import the declarations do not show (`import()`) keeps the file in;
// 7 and 8. an importer of a function is out whatever the function's body or inferred type holds: it stays a function;
// 10. a decorated parameter typed by an alias in another file over a changed type is in (its file never imports the
//     changed name);
// 11. a change inside a function's body under its annotation changes no name: its importer is out (typed-reach-surface).
// 9. a file that loads the module by an `await import()` whose value is discarded is read and passes no name on.
// `node tests/typed-reach-by-name.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'typed-reach-by-name'].filter(Boolean).join(',');
const { typedReading } = await import(path.join(here, '..', 'typed.mjs'));
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
function read(name, files, parentA, headA) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `typed-reach-by-name-${name}-`));
  const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
  w('tsconfig.json', JSON.stringify({ compilerOptions: { target: 'ES2020', module: 'commonjs', strict: true, experimentalDecorators: true, emitDecoratorMetadata: true }, include: ['src'] }));
  w('src/a.ts', headA); for (const [rel, text] of Object.entries(files)) w(rel, text);
  const r = typedReading({ root: dir, changes: [{ rel: 'src/a.ts', parent: parentA, head: headA }], project: true }).get('src/a.ts');
  fs.rmSync(dir, { recursive: true, force: true });
  return { r, said: JSON.stringify(r && { equal: r.equal, files: r.files, differs: r.differs, reason: r.reason }) };
}
const enumA = (v) => `export const enum E { X = ${v} }\nexport const other = 0;\n`;
const other = "import { other } from './a';\nexport const d = other + 1;\n";
{ // 1 and 2
  const { r, said } = read('names', { 'src/b.ts': "import { E } from './a';\nexport const v: number = E.X;\n", 'src/d.ts': other }, enumA(1), enumA(2));
  ok(r && r.equal === false && (r.differs ?? []).includes('src/b.ts'), `1. the by-name importer b.ts is read and its emit differs (${said})`);
  ok(r && r.files === 2, `2. the importer of another name, d.ts, is not read: 2 files (a.ts, b.ts) (${said})`);
}
{ // 3
  const classA = (kind) => `export ${kind} C {}\nexport const other = 0;\n`;
  const c = "import { D } from './b';\nfunction dec(..._a: unknown[]) { return (..._b: unknown[]) => undefined; }\n@dec()\nexport class S { constructor(readonly x: D) {} }\n";
  const { r, said } = read('metadata', { 'src/b.ts': "export { C as D } from './a';\n", 'src/c.ts': c, 'src/d.ts': other }, classA('declare class'), classA('interface'));
  ok(r && r.equal === false && (r.differs ?? []).includes('src/c.ts'), `3. c.ts, whose decorated parameter is typed through the alias D, is read and its paramtypes differ (${said})`);
  ok(r && r.files === 3, `3. the reach is a.ts, b.ts, c.ts: d.ts is not read (${said})`);
}
{ // 4
  const { r, said } = read('namespace', { 'src/n.ts': "import * as A from './a';\nexport const v: number = A.E.X;\n", 'src/d.ts': other }, enumA(1), enumA(2));
  ok(r && r.equal === false && (r.differs ?? []).includes('src/n.ts'), `4. the namespace importer n.ts is read and its emit differs (${said})`);
  ok(r && r.files === 2, `4. d.ts is not read: 2 files (${said})`);
}
{ // 5
  const ifaceA = (t) => `export interface I { x: ${t} }\nexport const other = 0;\n`;
  const { r, said } = read('merge', { 'src/m.ts': "export {};\ndeclare module './a' { interface I { y: number } }\n", 'src/d.ts': other }, ifaceA('number'), ifaceA('string'));
  ok(r && r.files === 3 && r.equal === true, `5. I merges with a declaration in m.ts: the whole closure (a.ts, m.ts, d.ts) is read (${said})`);
}
{ // 6
  const { r, said } = read('dynamic', { 'src/e.ts': "export const load = () => import('./a');\n", 'src/d.ts': other }, enumA(1), enumA(2));
  ok(r && r.files === 2, `6. e.ts imports a.ts by import(): it is read, d.ts is not: 2 files (${said})`);
}
{ // 7 and 8
  const m = "import { E } from './a';\nexport function typed(): number { return E.X; }\nexport function inferred() { return E.X; }\n";
  const { r, said } = read('surface', { 'src/m.ts': m, 'src/t.ts': "import { typed } from './m';\nexport const t = typed();\n", 'src/i.ts': "import { inferred } from './m';\nexport const i = inferred();\n" }, enumA(1), enumA(2));
  ok(r && r.equal === false && (r.differs ?? []).includes('src/m.ts') && r.files === 2, `7 and 8. m.ts reads E (its emit differs); t.ts and i.ts import functions of m.ts, which stay functions whatever their bodies hold: neither is read. 2 files (a.ts, m.ts) (${said})`);
}
{ // 9
  const { r, said } = read('discarded', { 'src/s.ts': "export async function boot() { await import('./a'); }\n", 'src/u.ts': "import { boot } from './s';\nexport const u = boot;\n", 'src/d.ts': other }, enumA(1), enumA(2));
  ok(r && r.files === 2, `9. s.ts loads a.ts by an \`await import()\` whose value is discarded: s.ts is read and passes no name on, u.ts (its importer) and d.ts are not read: 2 files (${said})`);
}
{ // 10
  const litA = (t) => `export type RV = ${t};\nexport const other = 0;\n`;
  const c = "import { R } from './b';\nfunction dec(..._a: unknown[]) { return (..._b: unknown[]) => undefined; }\n@dec()\nexport class S { constructor(readonly x: R) {} }\n";
  const { r, said } = read('alias', { 'src/b.ts': "import { RV } from './a';\nexport type R = RV;\nexport const b = 1;\n", 'src/c.ts': c, 'src/d.ts': other }, litA("'x' | 'y'"), litA('1 | 2'));
  ok(r && r.equal === false && (r.differs ?? []).includes('src/c.ts') && r.files === 3, `10. c.ts never imports RV: its decorated parameter's type R is an alias in b.ts over RV, which turns from strings to numbers (design:paramtypes String, then Number): b.ts and c.ts are read, d.ts is not. 3 files (${said})`);
}
{ // 11
  const bodyA = (t) => `export function f(): number { const x: ${t} = 1; return x; }\nexport const other = 0;\n`;
  const { r, said } = read('body', { 'src/t.ts': "import { f } from './a';\nexport const t = f();\n" }, bodyA('number'), bodyA('1'));
  ok(r && r.equal === true && r.files === 1, `11. a.ts changes a type inside f's body under f's annotation (the emit is equal): f's type is the same, so t.ts, which imports f, is not read. 1 file (${said})`);
}
if (failed) { console.log(`typed-reach-by-name: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`typed-reach-by-name: ${checks} checks pass`);
