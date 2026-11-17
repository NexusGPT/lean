// (lane m-speed, design/lean-throw.md) an exception raised in lean's own code while lean answers the unit is a harness
// stop, never the unit's outcome; a stand-in's throw by design stays the unit's outcome.
//   1. leanRaised: an engine crash in lean's code is lean's; a stand-in's `throw` and a plain error are not
//   2. platform_extends' label with the first platform construction of the process crashing inside lean
//      (LEAN_TEST_INJECT=platform-crash-parent: every construction on the parent's side crashes, as in one process): ASK naming lean's own code, never a WITNESS
//   3. a unit that calls a platform class without `new` (the stand-in throws by design on both sides): no harness stop
// `node tests/lean-throw.mjs` passes; `--break` (LEAN_BREAK=lean-throw-harness) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), pair = path.join(here, 'pairs', 'platform_extends');
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'lean-throw-harness'].filter(Boolean).join(',');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const m = await import('../exec/run.mjs');
let a, b; try { m.leanCrashForTests(undefined); } catch (e) { a = e; } try { m.leanThrowForTests(); } catch (e) { b = e; }
ok(!!m.leanRaised(a) && !m.leanRaised(b) && !m.leanRaised(new Error('x')), `leanRaised: a crash in lean's code yes, a stand-in's throw no, a plain error no (${!!m.leanRaised(a)}, ${!!m.leanRaised(b)})`);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-throw-'));
const run = (name, p, c, unit, env) => { const out = path.join(dir, `${name}.json`); spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', p, '--candidate', c, '--unit', unit, '--n', '30', '--no-project', '--lane', 'b', '--out', out], { env: { ...process.env, ...env }, cwd: dir, encoding: 'utf8', timeout: 300000 }); try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; } };
const r = run('label', path.join(pair, 'parent.ts'), path.join(pair, 'candidate.ts'), 'label', { LEAN_TEST_INJECT: 'platform-crash-parent' });
const rb = r?.certificate?.lanes?.B ?? {};
ok(rb.verdict === 'ASK' && /lean's own code threw TypeError/.test(String(rb.reason ?? '')), `label with lean's own crash on the parent: ASK naming lean's code, not WITNESS (${rb.verdict}: ${String(rb.reason ?? '').slice(0, 120)})`);
const unit = (k) => `export function make(x: number): number {\n  if (x > 0) (HTMLElement as unknown as () => void)();\n  return ${k};\n}\n`;
fs.writeFileSync(path.join(dir, 'p.ts'), unit('x * 2')); fs.writeFileSync(path.join(dir, 'c.ts'), unit('x + x'));
const s = run('standin', path.join(dir, 'p.ts'), path.join(dir, 'c.ts'), 'make', {});
const sb = s?.certificate?.lanes?.B ?? {};
ok(sb.verdict && sb.verdict !== 'WITNESS' && !/lean's own code threw/.test(String(sb.reason ?? '')), `a platform class called without new (a stand-in's throw by design on both sides): no harness stop (${sb.verdict}: ${String(sb.reason ?? '').slice(0, 100)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`lean-throw: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`lean-throw: ${checks} checks pass`);
