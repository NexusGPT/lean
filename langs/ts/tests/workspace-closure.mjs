#!/usr/bin/env node
// (design/workspace-closure.md) a workspace of four members in tests/fixtures/workspace-closure: `probe-units` (a leaf: no
// runtime dependency; its manifest's entry in a build folder the checkout does not hold, its tsconfig mapping outDir to
// rootDir), `probe-heavy` (a member with a third-party dependency), `probe-absent` (declared, no source in the checkout) and
// `probe-app`, whose `Clock` reads all three. Checks: (1) `Clock.stamp`, a handed-out function dividing by the leaf's constant
// and setting a header: the leaf loads as the repository's code (no package row of it), the case is kept, the self-check
// passes, the numeric-conversion mutant is killed; (2) `Clock.heavy`: probe-heavy stays lean's handle; (3) `Clock.absent`:
// probe-absent stays lean's handle. `node tests/workspace-closure.mjs` passes; `--break` (LEAN_BREAK=workspace-closure)
// must fail (1) and leave (2) and (3) as they are.
import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const fx = path.join(here, 'fixtures', 'workspace-closure');
const run = (unit, extra) => {
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(fx, 'packages', 'app', 'src', 'clock.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--json'], { cwd: path.join(here, '..'), env, encoding: 'utf8', timeout: 280000, maxBuffer: 1 << 28 });
  let c = null; try { c = JSON.parse(r.stdout); } catch { c = null; }
  const worlds = [], tests = []; const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.kind === 'new:world') worlds.push(x); if (x.kind === 'new:proposed-test') tests.push(x); Object.values(x).forEach(walk); } }; walk(c);
  const handles = new Set(worlds.flatMap((w) => (w.rows ?? []).filter((r) => r?.kind === 'package' && r.answer === 'handle').map((r) => r.name)));
  return { ok: !!c, handles, test: tests[0] ?? null };
};
const checks = (label, extra) => {
  let failed = 0; const ok = (cond, what) => { if (!cond) { failed++; console.log(`FAIL ${label}: ${what}`); } };
  const a = run('Clock.stamp', extra), t = a.test, nc = t?.mutants?.kinds?.['numeric-conversion'];
  ok(a.ok && !a.handles.has('probe-units') && !!t && t.check?.passed === t.cases && (t.reobserved?.dropped ?? 0) === 0 && nc?.killed === 1, `(1) the leaf member is the repository's code and the case holds (handles ${JSON.stringify([...a.handles])}, check ${JSON.stringify(t?.check ?? null)}, reobserved ${JSON.stringify(t?.reobserved ?? null)}, numeric-conversion ${JSON.stringify(nc ?? null)})`);
  const b = run('Clock.heavy', extra);
  ok(b.ok && b.handles.has('probe-heavy'), `(2) a member with a third-party dependency stays lean's handle (${JSON.stringify([...b.handles])})`);
  const d = run('Clock.absent', extra);
  ok(d.ok && d.handles.has('probe-absent'), `(3) a member the checkout holds no source of stays lean's handle (${JSON.stringify([...d.handles])})`);
  return failed;
};
let failed = 0;
if (!BREAK) failed += checks('on', null);
else { const f = checks('LEAN_BREAK=workspace-closure', 'workspace-closure'); console.log(`workspace-closure: ${f} check(s) failed`); if (!f) failed++; }
if (BREAK) { if (failed) { console.log('workspace-closure --break: the switch left the checks green'); process.exit(1); } console.log('workspace-closure --break: the switch fails the checks (expected)'); process.exit(1); }
if (failed) { console.log(`workspace-closure: ${failed} check(s) failed`); process.exit(1); }
console.log('workspace-closure: 3 checks pass');
