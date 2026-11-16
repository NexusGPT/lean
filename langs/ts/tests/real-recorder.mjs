#!/usr/bin/env node
// (design/real-recorder.md) a unit's calls recorded in the repository's own runner, run by the checker's sandbox, replayed
// by lean. Fixture: a registry whose release(key, entry) returns only when the Map its constructor built holds that very
// entry under the key; the repository's test fills it through add() and calls release with the same object, and mocks
// a helper with a factory that reads the original (`importOriginal`), which lean's model of the runner does not follow.
// Each side is its own tree; per side: exec/record-plan.mjs plan, the checker's build_sandbox.py run of the runner's
// words, record-plan.mjs collect into one calls file; then check.mjs --recorded. With the mechanism: WITNESS, its input a
// recorded call, the calls carrying seq, receiver and $id, the construction recorded; `--break`
// (LEAN_BREAK=real-recorder: no plan, nothing recorded) must fail.
// Needs vitest (LEAN_VITEST_MODULES) and the checker's sandbox (LEAN_BUILD_SANDBOX); exit 2 when either is absent.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const modules = process.env.LEAN_VITEST_MODULES ?? '/root/da-installs/tools/vitest-3.2.4/node_modules';
const sandbox = process.env.LEAN_BUILD_SANDBOX ?? '/root/da-lead/research/open-code-review/d3/harness/build_sandbox.py';
for (const [what, p] of [['vitest', path.join(modules, 'vitest', 'package.json')], ['the checker sandbox', sandbox]]) if (!fs.existsSync(p)) { console.log(`real-recorder: no ${what} at ${p}: not run`); process.exit(2); }
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } };
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'real-recorder' : null].filter(Boolean).join(',') };
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'real-recorder-'));
const unit = (r) => `import { keyOf } from './helper';\nexport interface Entry { id: string; n: number }\nexport class Registry {\n  private entries: Map<string, Entry>;\n  constructor() { this.entries = new Map(); }\n  add(entry: Entry): string { const k = keyOf(entry); this.entries.set(k, entry); return k; }\n  release(key: string, entry?: Entry): number {\n    if (entry && this.entries.get(key) === entry) {\n      return ${r};\n    }\n    return 0;\n  }\n}\n`;
const trees = {};
for (const [side, r] of [['parent', '1'], ['candidate', '2']]) {
  const t = path.join(work, side); fs.mkdirSync(path.join(t, '.git'), { recursive: true }); trees[side] = t;
  fs.writeFileSync(path.join(t, 'registry.ts'), unit(r));
  fs.writeFileSync(path.join(t, 'helper.ts'), "export const keyOf = (e: { id: string }): string => `entry:${e.id}`;\n");
  fs.writeFileSync(path.join(t, 'registry.test.ts'), "import { describe, it, expect, vi } from 'vitest';\nimport { Registry } from './registry';\nvi.mock('./helper', async (importOriginal) => { const m = await importOriginal<typeof import('./helper')>(); return { ...m, keyOf: (e: { id: string }) => m.keyOf(e).toUpperCase() }; });\ndescribe('Registry', () => {\n  it('releases the entry it holds', () => {\n    const r = new Registry();\n    const e = { id: 'a7', n: 3 };\n    const k = r.add(e);\n    expect(r.release(k, e)).toBeGreaterThan(0);\n  });\n});\n");
  fs.writeFileSync(path.join(t, 'package.json'), '{ "name": "lean-real-recorder", "private": true, "type": "module" }\n');
  fs.writeFileSync(path.join(t, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', strict: true, skipLibCheck: true } }));
  fs.cpSync(modules, path.join(t, 'node_modules'), { recursive: true, verbatimSymlinks: true }); // the sandbox reads inside the tree only
}
const calls = path.join(work, 'calls.json'); const steps = [];
for (const side of ['parent', 'candidate']) {
  const tmp = path.join(work, `tmp-${side}`); fs.mkdirSync(tmp);
  const p = spawnSync('node', [path.join(here, '..', 'exec', 'record-plan.mjs'), 'plan', '--tree', trees[side], '--tmp', tmp, '--module', 'registry.ts', '--unit', 'Registry.release', '--side', side], { env, encoding: 'utf8' });
  let plan = null; try { plan = JSON.parse(p.stdout.trim().split('\n').pop()); } catch { plan = null; }
  steps.push({ side, plan: plan ? { runner: plan.runner, files: plan.files, note: plan.note } : String(p.stderr).slice(-300) });
  if (!plan?.runner) continue;
  const sets = Object.entries(plan.env).map(([k, v]) => `${k}=${v}`);
  const r = spawnSync('python3', ['-I', sandbox, 'run', '--tree', trees[side], '--tmp', tmp, '--', 'sh', '-c', 'cd "$0" && exec env "$@"', plan.cwd, ...sets, 'node', ...plan.argv, ...plan.files], { encoding: 'utf8', timeout: 240000, maxBuffer: 64 << 20 });
  let ran = null; try { ran = JSON.parse(r.stdout); } catch { ran = null; }
  steps.push({ side, sandbox: ran ? { backend: ran.backend, exit: ran.exit, tail: String(ran.stdout + ran.stderr).trim().split('\n').slice(-3).join(' | ').slice(0, 300) } : String(r.stdout + r.stderr).slice(-300) });
  const c = spawnSync('node', [path.join(here, '..', 'exec', 'record-plan.mjs'), 'collect', '--dir', plan.outDir, '--side', side, '--tree', trees[side], '--out', calls], { env, encoding: 'utf8' });
  steps.push({ side, collect: c.stdout.trim() });
}
const out = path.join(work, 'out.json');
spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(trees.parent, 'registry.ts'), '--candidate', path.join(trees.candidate, 'registry.ts'), '--unit', 'Registry.release', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--recorded', calls, '--out', out], { cwd: work, env, encoding: 'utf8', timeout: 280000 });
let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
let doc = null; try { doc = JSON.parse(fs.readFileSync(calls, 'utf8')); } catch { doc = null; }
const rel = (doc?.calls ?? []).filter((x) => x.unit === 'Registry.release');
if (process.env.LEAN_TEST_SHOW) { console.log(JSON.stringify(steps)); console.log(v?.verdict, String(v?.reason ?? '').slice(0, 200), 'witness input', v?.witness?.input); console.log(JSON.stringify(rel[0] ?? null).slice(0, 600)); }
if (process.env.LEAN_TEST_KEEP) console.log('kept', work); else fs.rmSync(work, { recursive: true, force: true });
ok(['parent', 'candidate'].every((sd) => rel.some((x) => x.side === sd)), `the runner's run recorded release on both sides (${JSON.stringify(steps).slice(0, 400)})`);
ok(rel.some((x) => Number.isFinite(x.seq) && x.receiver !== null && x.args[1]?.$id !== undefined && JSON.stringify(x.this).includes(`"$id":${x.args[1].$id}`)), 'a release call holds seq, receiver and the entry\'s $id in both its argument and the receiver\'s Map');
ok((doc?.calls ?? []).some((x) => x.unit === 'Registry.constructor' && x.construct) && (doc?.calls ?? []).some((x) => x.unit === 'Registry.add'), 'the construction and the earlier add are recorded');
ok(v?.verdict === 'WITNESS', `the recorded call is a witness (${v?.verdict}: ${String(v?.reason ?? '').slice(0, 160)})`);
if (failed) { console.log(`real-recorder: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`real-recorder: ${checks} checks pass`);
