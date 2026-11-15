// (lane m-tail-proof, design/load-trace-guard.md) A module that walks a data table at load and calls an imported function
// on each row is read: its module unit's load runs past the run's count of 20,000 environment operations, bounded by the
// load guard, its warm load compiles the whole import graph, and a continuation the load arms makes one more request
// after it without a budget stop. A function of the
// same module keeps the run's count at each input's load (the limit, asserted). --break: LEAN_BREAK=load-trace-guard,
// the module unit stops on the budget.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`load-trace-guard: FAIL ${m}`); process.exit(1); } checks++; };
const ROWS = 12000; // two operations per row (the read of the imported name, its call): 24,000 at load
const rows = Array.from({ length: ROWS }, (_, i) => `'m${i}'`).join(', ');
// the table is walked in a module the unit's file imports first; a second module is imported after it, so the module
// unit's warm load (exec/run.mjs warmCompile) compiles all three files only when it too loads past 20,000 operations
const table = `import { isKind } from 'kinds-absent-package';
const TABLE: string[] = [${rows}];
export const KINDS = TABLE.filter((m) => isKind(m));
export const LATE = Promise.resolve().then(() => isKind('late')); // a continuation the load arms: it runs after the load, its request is the run's
`;
const source = (label) => `import { KINDS } from './table';
import { suffix } from './after';
export const LABEL = '${label}';
export const COUNT = KINDS.length;
export function title(name: string): string {
  return LABEL + ':' + name + suffix;
}
`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ltg-'));
fs.writeFileSync(path.join(dir, 'table.ts'), table);
fs.writeFileSync(path.join(dir, 'after.ts'), `export const suffix = '!';\n`);
fs.writeFileSync(path.join(dir, 'parent.ts'), source('old'));
fs.writeFileSync(path.join(dir, 'candidate.ts'), source('new'));
const run = (unit, extra) => {
  const out = path.join(dir, `verdict-${unit.replace(/\W/g, '')}-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', unit, '--n', '5', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return { verdict: null, reason: `no verdict: exit ${r.status} ${String(r.stderr).slice(-300)}` }; }
};
const budget = (v) => /more than 20000 environment operations/.test(JSON.stringify(v?.certificate?.lanes?.B?.reason ?? v?.reason ?? ''));
const on = BREAK ? 'load-trace-guard' : null;
const m = run('(module)', on);
ok(m.verdict === 'WITNESS' && !budget(m), `the module unit loads past 20,000 operations and its changed export is told apart (verdict ${m.verdict}: ${String(m.certificate?.lanes?.B?.reason ?? m.reason ?? '').slice(0, 160)})`);
const cold = m.certificate?.lanes?.B?.bound?.coldLoad;
ok(cold?.parent?.files === 3, `the module unit's warm load compiles the whole graph, the module after the table too, outside the first input's bound (coldLoad ${JSON.stringify(cold ?? null)})`);
const f = run('title', on);
ok(f.verdict !== 'WITNESS' && budget(f), `a function unit's load keeps the run's count: each input's load would pay the whole table, and a continuation the load arms would outlive the run (verdict ${f.verdict}: ${String(f.certificate?.lanes?.B?.reason ?? f.reason ?? '').slice(0, 160)})`);
const moff = run('(module)', 'load-trace-guard');
ok(moff.verdict !== 'WITNESS' && budget(moff), `with the guard off the module unit stops on the run's count (verdict ${moff.verdict}: ${String(moff.certificate?.lanes?.B?.reason ?? moff.reason ?? '').slice(0, 160)})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`load-trace-guard: ${checks} checks pass`);
