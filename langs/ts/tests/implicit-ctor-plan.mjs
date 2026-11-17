#!/usr/bin/env node
// (lane m-hard-survivors, design/implicit-ctor-plan.md) a class with no constructor of its own: the ledger routes an edit
// in an instance field's initializer to the class's implicit constructor (ci/ledger.mjs fieldConstructor, common.mjs
// implicitConstructorUnit). The search plan finds that unit (common.mjs unitNamed) and reads its code as the instance
// fields' initializers: (1) a statement changed inside an arrow-valued field is a target of `Repo.constructor`; (2) a
// statement changed in a method of the same class is not (the method is a unit of its own). Before, search.mjs looked
// units up by topLevelFunctions alone, found no `Repo.constructor` and counted no target (Checkmate#3963).
//   node tests/implicit-ctor-plan.mjs           passes
//   node tests/implicit-ctor-plan.mjs --break   runs with LEAN_BREAK=implicit-ctor-plan and must fail
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'implicit-ctor-plan'].filter(Boolean).join(',');
const { searchPlan } = await import('../exec/search.mjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'implicit-ctor-plan-'));
let failed = 0; const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) failed++; };
const plan = (name, unit, parent, candidate) => {
  const p = path.join(dir, `${name}.parent.ts`), c = path.join(dir, `${name}.candidate.ts`);
  fs.writeFileSync(p, parent); fs.writeFileSync(c, candidate);
  try { const s = searchPlan(p, c, unit, (f) => fs.readFileSync(f, 'utf8'), { reach: true }); return { statements: s.statements.length, targets: s.targets.length }; } catch (e) { return { error: String(e.message).slice(0, 200) }; }
};
const repo = (field, method) => `class Repo {\n  private toEntity = (doc: { id: string; n: number }) => {\n    return {\n      id: doc.id,\n${field}    };\n  };\n  get(doc: { id: string; n: number }) {\n    ${method}\n  }\n}\nexport default Repo;\n`;
const a = plan('field', 'Repo.constructor', repo('      n: doc.n,\n', 'return this.toEntity(doc);'), repo('', 'return this.toEntity(doc);'));
ok(a.statements > 0, `a statement changed in an arrow-valued field is a target of Repo.constructor (${JSON.stringify(a)})`);
const b = plan('method', 'Repo.constructor', repo('      n: doc.n,\n', 'return this.toEntity(doc);'), repo('      n: doc.n,\n', 'const e = this.toEntity(doc);\n    return e;'));
ok(b.error === undefined && b.statements === 0, `a statement changed in a method of the class is not the constructor's (${JSON.stringify(b)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`implicit-ctor-plan: ${failed} check(s) failed${BREAK ? ' (as the break must)' : ''}`); process.exit(1); }
console.log('implicit-ctor-plan: 2 checks pass');
