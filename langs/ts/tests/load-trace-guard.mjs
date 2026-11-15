// (lane m-tail-proof, design/load-trace-guard.md) A module that walks a data table at load and calls an imported function
// on each row is read: its load runs past the run's count of 20,000 environment operations, bounded by the load guard.
// Two readings: the module unit (its evaluation compared on both sides) and a function of the same module (each input
// loads the module first). --break: LEAN_BREAK=load-trace-guard, both stop on the budget.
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
const source = (label) => `import { isKind } from 'kinds-absent-package';
const TABLE: string[] = [${rows}];
export const KINDS = TABLE.filter((m) => isKind(m));
export const LABEL = '${label}';
export function title(name: string): string {
  return LABEL + ':' + name;
}
`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ltg-'));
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
const f = run('title', on);
ok(f.verdict === 'WITNESS' && !budget(f), `the function's module loads on each input and its changed result is told apart (verdict ${f.verdict}: ${String(f.certificate?.lanes?.B?.reason ?? f.reason ?? '').slice(0, 160)})`);
const moff = run('(module)', 'load-trace-guard');
ok(moff.verdict !== 'WITNESS' && budget(moff), `with the guard off the module unit stops on the run's count (verdict ${moff.verdict}: ${String(moff.certificate?.lanes?.B?.reason ?? moff.reason ?? '').slice(0, 160)})`);
const foff = run('title', 'load-trace-guard');
ok(foff.verdict !== 'WITNESS' && budget(foff), `with the guard off the function's load stops on the run's count (verdict ${foff.verdict}: ${String(foff.certificate?.lanes?.B?.reason ?? foff.reason ?? '').slice(0, 160)})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`load-trace-guard: ${checks} checks pass`);
