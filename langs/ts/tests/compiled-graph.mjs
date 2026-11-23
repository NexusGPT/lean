#!/usr/bin/env node
// (lane m-speed, design/compiled-graph.md) a new unit's child takes its module graph's compiled text from the file its
// parent wrote, the same text it would compile itself, and the unit's result is the same. `node tests/compiled-graph.mjs`
// passes; `--break` (LEAN_BREAK=compiled-graph: each child compiles its graph itself, as before) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compiled-graph-'));
fs.mkdirSync(path.join(dir, 'src', 'lib'), { recursive: true });
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'compiled-graph', type: 'module' }));
fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, target: 'es2022', module: 'es2022', moduleResolution: 'bundler' } }));
fs.writeFileSync(path.join(dir, 'src', 'lib', 'c.ts'), 'export const LIMIT = 10;\nexport function clamp(n: number): number { return n > LIMIT ? LIMIT : n < -LIMIT ? -LIMIT : n; }\n');
fs.writeFileSync(path.join(dir, 'src', 'lib', 'b.ts'), "import { clamp } from './c';\nexport function scale(n: number, k: number): number { return clamp(n * k); }\n");
fs.writeFileSync(path.join(dir, 'src', 'lib', 'a.ts'), "export { LIMIT } from './c';\nimport { scale } from './b';\nexport function step(xs: number[]): number[] { return xs.map((x) => scale(x, 2)); }\n");
fs.writeFileSync(path.join(dir, 'src', 'added.ts'), "import { step, LIMIT } from './lib/a';\nexport function total(xs: number[]): number {\n  let s = 0;\n  for (const v of step(xs)) s += v;\n  return s > LIMIT * 3 ? LIMIT * 3 : s;\n}\n");
const run = (breakIt) => {
  const out = path.join(dir, `r-${breakIt ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_UNIT_TRACE: '1', LEAN_COMPILED_GRAPH_VERIFY: '1', LEAN_BREAK: [process.env.LEAN_BREAK, breakIt ? 'compiled-graph' : null].filter(Boolean).join(',') };
  const p = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, 'src', 'added.ts'), '--unit', 'total', '--n', '8', '--seed', '1', '--dafny-seconds', '10', '--out', out], { encoding: 'utf8', env, cwd: dir });
  let trace = null; for (const l of (p.stderr ?? '').split('\n')) if (l.startsWith('lean new-unit-trace ')) { try { trace = JSON.parse(l.slice('lean new-unit-trace '.length)); } catch { /* not one */ } }
  let r = null; try { r = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { r = null; }
  return { status: p.status, trace, r };
};
const on = run(BREAK), off = run(true);
console.log(`on: exit ${on.status} ${on.r?.verdict} graph ${JSON.stringify(on.trace?.graph ?? null)}; off: exit ${off.status} ${off.r?.verdict} graph ${JSON.stringify(off.trace?.graph ?? null)}`);
ok(on.r?.verdict === 'NEW', `the added unit ran as a new unit (${on.r?.verdict})`);
ok(on.trace?.graph?.taken >= 3, `the child took the graph's three modules from its parent's compile (${JSON.stringify(on.trace?.graph ?? null)})`);
ok(on.trace?.graph?.mismatches === 0, `every module taken equals the child's own compile of it (${JSON.stringify(on.trace?.graph ?? null)})`);
// (the lead's word of 22 Nov, with bef0d3a86d) the run's own settings record (`settings`) is compared apart, as timing is
// left out: the run made under the switch names it, the other run does not; the unit's result is compared without it
const strip = (r) => JSON.stringify(r ?? null, (k, v) => (k === 'timing' || k === 'seconds' || k === 'cpuMs' || k === 'settings' ? undefined : v));
const breaks = (r) => String(r?.settings?.switches?.LEAN_BREAK ?? '').split(',').filter(Boolean);
ok(!!on.r?.settings && !!off.r?.settings && breaks(off.r).includes('compiled-graph') && breaks(on.r).includes('compiled-graph') === BREAK, `the run made under the switch names it in its settings record, the other does not (${JSON.stringify(on.r?.settings?.switches ?? null)} and ${JSON.stringify(off.r?.settings?.switches ?? null)})`);
ok(on.r && off.r && strip(on.r) === strip(off.r), `the result is the result of the child that compiles its graph itself (${strip(on.r).length} and ${strip(off.r).length} characters)`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`compiled-graph: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`compiled-graph: ${checks} checks pass`);
