#!/usr/bin/env node
// (lane m-merge-lean, design/test-placement.md "Every script") a package whose manifest holds several test scripts of one
// runner, each handing it its own folders (`vitest run web/ui`, `vitest run server`), selects a test when ANY of them does.
// Lean read only the first script's folders as the package's selection, so a unit in a folder only a later script runs had
// its written test moved to the first script's folder: a test of the server run by the UI script. Each fixture is lean's own
// run (pr.mjs, the entry point):
//  1. the unit's folder is run by the second script: the test stays beside the unit (no move);
//  2. a folder no script runs: the test still moves to the nearest folder a script runs (the union is not "everything").
// `node tests/selection-every-script.mjs` passes; `--break` (LEAN_BREAK=selection-every-script) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'selection-every-script-'));
const CLAMP = "export function clamp(n: number, lo: number, hi: number): number {\n  if (n < lo) return lo;\n  if (n > hi) return hi;\n  return n;\n}\n";
const PKG = JSON.stringify({ name: 'two-scripts', private: true, type: 'module', scripts: { 'test:a-ui': 'vitest run web/ui --config vitest.config.ts', 'test:b-server': 'vitest run server --config vitest.config.ts' }, devDependencies: { vitest: '3' } });
const BASE = {
  'package.json': PKG,
  'vitest.config.ts': "import { defineConfig } from 'vitest/config';\nexport default defineConfig({ test: { environment: 'node' } });\n",
  'tsconfig.json': JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true } }),
  'web/ui/view.test.ts': "import { expect, it } from 'vitest';\nit('view', () => { expect(1).toBe(1); });\n",
  'server/route.test.ts': "import { expect, it } from 'vitest';\nit('route', () => { expect(2).toBe(2); });\n",
};
function scenario(name, unitRel) {
  const repo = path.join(top, name);
  const put = (rel, t) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
  const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
  for (const [rel, t] of Object.entries({ '.gitignore': 'node_modules\n', ...BASE })) put(rel, t);
  git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
  const base = git('rev-parse', 'HEAD').stdout.trim();
  put(unitRel, CLAMP); git('add', '-A'); git('commit', '-q', '-m', 'head');
  const head = git('rev-parse', 'HEAD').stdout.trim();
  const out = path.join(top, `${name}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'selection-every-script' : null].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(top, `${name}.md`), '--runs-dir', path.join(top, `runs-${name}`), '--fresh', '--n', '10'], { cwd: repo, env, encoding: 'utf8', timeout: 300000 });
  fs.writeFileSync(path.join(top, `${name}.stderr`), String(r.stderr ?? ''));
  let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
  const rows = Array.isArray(d) ? d : d?.rows ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
  const row = rows.find((x) => x && String(x.file).endsWith(path.basename(unitRel)) && x.unit === 'clamp' && !x.caller);
  const t = (row?.records ?? []).find((x) => x?.kind === 'new:proposed-test');
  console.log(`${name}: ${JSON.stringify({ exit: r.status, file: t?.file ?? null, placement: t?.placement ?? null })}`);
  return t;
}
// 1. the server's unit: the second script runs server/, so the test stays beside it
{
  const t = scenario('second-script', 'server/clamp.ts');
  ok(!!t, 'second-script: lean writes a test for the new unit');
  ok(t && /^server\/clamp\.clamp\.lean\.test\.ts$/.test(String(t.file)) && !t.placement?.moved, `second-script: the test stays beside the unit, which test:b-server runs (file ${t?.file}, placement ${JSON.stringify(t?.placement ?? null)})`);
}
// 2. a folder no script runs: the test moves to the nearest folder a script runs (either script's)
{
  const t = scenario('no-script', 'lib/clamp.ts');
  ok(!!t, 'no-script: lean writes a test for the new unit');
  ok(t && !!t.placement?.moved && /^(server|web\/ui)\//.test(String(t.file)), `no-script: the test moves to a folder a script runs (file ${t?.file}, placement ${JSON.stringify(t?.placement ?? null)})`);
}
fs.rmSync(top, { recursive: true, force: true });
if (failed) { console.log(`selection-every-script: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`selection-every-script: ${all} checks pass`);
