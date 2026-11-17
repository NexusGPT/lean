#!/usr/bin/env node
// The checks of lane hs-installed (design/hs-installed.md): with the side's install linked, the type program reads the
// installed packages' declarations, while the loader still answers every package with lean's handle and never runs its
// code. A unit with no parent that takes a value the package makes (a node of its tree, an event it emits) then drew a
// structural object of the declared interface, which the package never makes and which reaches the world at every
// call (gemini-cli#27631~h3: `ts.SourceFile`); without the install the same type is the error type and lean's handle
// stands for it. Each row names the mechanism it rests on, and under --break every such row runs with that mechanism
// switched off and must turn red.
//   fixture tests/fixtures/hs-installed: a project whose installed package tree-kit declares `TreeNode` (a method:
//   behaviour), `TreeWalker` (a class) and `Options` (plain data); unit.ts takes each; `bare` is the same project without node_modules
//   package-values   collectLeaves(root: TreeNode, …): with the install, the draw record is the one the bare project
//                    gives (16 inputs admitted only through a stand-in), not "every admitted input reached the world"
//   package-classes  walkSome(Walker: typeof TreeWalker, …): the package's class handed as a value reads as without the
//                    install too (a stand-in), not a class lean draws
//   data-drawn       labelOf(options: Options) (a guard, no mechanism): the plain-data type is still drawn from its
//                    declaration: a proposed test whose cases complete every statement, no stand-in
//   node tests/hs-installed.mjs           each check green
//   node tests/hs-installed.mjs --break   each mechanism row once with its mechanism switched off: every one must be red
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.resolve(here, '..');
const brk = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-installed-'));
const copy = (name, installed) => {
  const d = path.join(tmp, name); fs.cpSync(path.join(here, 'fixtures', 'hs-installed'), d, { recursive: true });
  if (!installed) fs.rmSync(path.join(d, 'node_modules'), { recursive: true, force: true });
  return d;
};
const installed = copy('installed', true), bare = copy('bare', false);

// (lane m-hard-ask, design/new-unit-installed.md) these rows read the premise that the loader answers every package with
// lean's handle: they run with new-unit-installed off (tree-kit is an installed ES module the switch now reads for real);
// the row `installed-read` states the new expectation with the switch on
const envOf = (m, real = false) => { const env = { ...process.env, ...(real ? { LEAN_REAL_ATTEMPT: '1' } : {}) }; const off = [m, real ? null : 'new-unit-installed'].filter(Boolean); if (off.length) env.LEAN_BREAK = off.join(','); else delete env.LEAN_BREAK; return env; };
// the unit through check.mjs with no parent (pr.mjs's path for a new unit): its new-unit records
const newUnit = (dir, unit, m, real = false) => {
  const out = path.join(tmp, `${path.basename(dir)}-${unit}-${m ?? 'on'}${real ? '-real' : ''}.json`);
  const r = spawnSync(process.execPath, [path.join(lean, 'check.mjs'), '--parent', path.join(dir, 'unit.ts.no-parent'), '--candidate', path.join(dir, 'unit.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--dafny-seconds', '30', '--out', out], { cwd: dir, env: envOf(m, real), encoding: 'utf8', maxBuffer: 1 << 26 });
  let v; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return { error: `no result (exit ${r.status}): ${String(r.stderr).trim().split('\n').slice(-2).join(' | ')}`, records: [] }; }
  return { verdict: v.verdict, records: v.certificate?.newUnit?.records ?? [] };
};
const drawReason = (res) => res.records.find((r) => r.kind === 'new:coverage' && r.phase === 'draw')?.reason ?? null;
const proposed = (res) => res.records.find((r) => r.kind === 'new:proposed-test') ?? null;

const checks = [
  {
    name: 'package-values', mechanism: 'hs-installed-package-values',
    run: (m) => {
      const a = newUnit(installed, 'collectLeaves', m), b = newUnit(bare, 'collectLeaves', m);
      const ra = drawReason(a), rb = drawReason(b);
      const ok = !!ra && ra === rb && /admitted only through a stand-in/.test(ra);
      return { ok, detail: `installed: ${a.error ?? ra}; bare: ${b.error ?? rb}` };
    },
  },
  {
    name: 'package-classes', mechanism: 'hs-installed-package-values',
    run: (m) => {
      const a = newUnit(installed, 'walkSome', m), b = newUnit(bare, 'walkSome', m);
      const ra = drawReason(a), rb = drawReason(b);
      const ok = !!ra && ra === rb && /admitted only through a stand-in/.test(ra);
      return { ok, detail: `installed: ${a.error ?? ra}; bare: ${b.error ?? rb}` };
    },
  },
  {
    name: 'installed-read', mechanism: null,
    run: () => {
      const a = newUnit(installed, 'collectLeaves', null, true);
      const w = JSON.stringify(a.records.find((r) => r.kind === 'new:world')?.rows ?? []);
      const ok = a.verdict === 'NEW' && /"name":"tree-kit","at":"load","answer":"installed"/.test(w);
      return { ok, detail: a.error ?? `verdict ${a.verdict}; world ${w.slice(0, 200)}` };
    },
  },
  {
    name: 'data-drawn', mechanism: null,
    run: (m) => {
      const a = newUnit(installed, 'labelOf', m), t = proposed(a), r = drawReason(a);
      const ok = !!t && t.statements?.reached === t.statements?.listed && !(r && /stand-in/.test(r));
      return { ok, detail: a.error ?? `test ${t ? `${t.cases} cases, ${t.statements?.reached} of ${t.statements?.listed}` : 'none'}; draw: ${r ?? 'admitted'}` };
    },
  },
];

let failed = 0;
for (const c of checks) {
  if (brk && !c.mechanism) continue;
  const r = c.run(brk ? c.mechanism : null);
  const pass = brk ? !r.ok : r.ok;
  if (!pass) failed++;
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${c.name}${brk ? ` under LEAN_BREAK=${c.mechanism} (${r.ok ? 'still green' : 'red'})` : ''}: ${r.detail}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
