#!/usr/bin/env node
// (lane m-hard-survivors, design/search-reading.md) the search plan reads a file as the loader does: a JavaScript file by
// its own script kind (JSX allowed) and through the Flow reading (exec/flow-syntax.mjs flowStripped). Before, search.mjs
// parsed every file as TypeScript from its raw text: in a .js file a multi-line JSX element (or a Flow form TypeScript
// rejects) made the parser's recovery end an enclosing callback early, so a unit such as `describe('suite')#1` spanned a
// few lines only and the changed statements after the JSX were no target of it: the row was ASK "the change holds no
// statement lane B marks" though the unit's span (as the loader reads it) held them. Read through the plan itself
// (search.mjs searchPlan, as run.mjs calls it): (1) JSX before a new `it(...)` in a describe callback, (2) a Flow cast
// before a changed statement in a callback; each unit's changed statements are targets of the plan.
//   node tests/search-reading.mjs           passes
//   node tests/search-reading.mjs --break   runs with LEAN_BREAK=search-reading and must fail
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'search-reading'].filter(Boolean).join(',');
const { searchPlan } = await import('../exec/search.mjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'search-reading-'));
let failed = 0; const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) failed++; };
const plan = (name, unit, parent, candidate) => {
  const p = path.join(dir, `${name}.parent.js`), c = path.join(dir, `${name}.candidate.js`);
  fs.writeFileSync(p, parent); fs.writeFileSync(c, candidate);
  try { const s = searchPlan(p, c, unit, (f) => fs.readFileSync(f, 'utf8'), { reach: true }); return { statements: s.statements.length, targets: s.targets.length }; } catch (e) { return { error: String(e.message).slice(0, 200) }; }
};
const suite = (extra) => `describe('suite', () => {\n  it('renders', () => {\n    function Foo() {\n      return {\n        bar: (\n          <div>\n            <b text="a" />, <b text="b" />\n          </div>\n        ),\n      };\n    }\n    return Foo;\n  });\n${extra}});\n`;
const a = plan('jsx', "describe('suite')#1", suite(''), suite("  it('counts', () => {\n    const n = 2;\n    return n + 1;\n  });\n"));
ok(a.statements > 0, `JSX before a new it() in a describe callback: the new statements are targets of describe('suite')#1 (${JSON.stringify(a)})`);
const flow = (tail) => `export const run = register((o, k) => {\n  const v = ((o.a: any): number) + 1;\n  if (k > 2) {\n    return ${tail};\n  }\n  return v;\n});\n`;
const b = plan('flow', 'register()#0', flow('v * 2'), flow('2 * v'));
ok(b.statements > 0, `a Flow cast before a changed statement in a callback: the statement is a target (${JSON.stringify(b)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`search-reading: ${failed} check(s) failed${BREAK ? ' (as the break must)' : ''}`); process.exit(1); }
console.log('search-reading: 2 checks pass');
