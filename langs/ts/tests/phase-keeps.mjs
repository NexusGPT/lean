// (m-hard-ask, design/phase-keeps.md) a later phase never costs an earlier phase its result. `node tests/phase-keeps.mjs`
// passes; `--break` (LEAN_BREAK=phase-keeps,phase-keeps-world) must fail. The pair: a unit handed a world object whose
// named modes spend a slice of the processor in the regular-expression engine (native work, the same in a draw and in a
// world try) before a changed statement whose value never reaches the result; 30 draws spend about 8 s of CPU and the
// world search about as much again, so at a 9 s unit bound the draws finish and the world phase is cut.
//   1. (a) the world phase is held to what is left of the bound: at 9 s it does not start (bound.world names why) and lane
//      B is the bounded PASS of the draws, never ASK spin-bound
//   2. (b) with (a) off (LEAN_BREAK=phase-keeps-world) the world phase starts and is cut at the bound: the row is the
//      draws' bounded PASS marked draws only, bound.laterPhaseCut naming the phase, the bound and the seconds
//   3. control: at 5 s the worker is killed during its draws: ASK spin-bound at lane B, as before
//   4. the same unit with a difference on the drawn inputs: WITNESS
// The check.mjs run is the real entry (lane b, its worker and CPU bound); PHASE_KEEPS_CHECK names another tree's check.mjs
// (the base, for the red run).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const CHECK = process.env.PHASE_KEEPS_CHECK || path.join(here, '..', 'check.mjs');
const BREAK = process.argv.includes('--break');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase-keeps-'));
const unit = (k, last) => `export function total(cfg: any, n: number): number {\n  if (cfg.mode === "deep" || cfg.mode === "wide" || cfg.kind === "tall" || cfg.kind === "long") {\n    const s = /(a|b)*c/.test("ab".repeat(8000)) ? 1 : 0;\n    const t = s * ${k}; return t - t + n;\n  }\n  return n + ${last};\n}\n`;
const run = (name, p, c, us, extra) => {
  fs.writeFileSync(path.join(dir, `${name}-p.ts`), p); fs.writeFileSync(path.join(dir, `${name}-c.ts`), c);
  const out = path.join(dir, `${name}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra, BREAK ? 'phase-keeps,phase-keeps-world' : null].filter(Boolean).join(',') };
  const r = spawnSync(process.execPath, [CHECK, '--parent', path.join(dir, `${name}-p.ts`), '--candidate', path.join(dir, `${name}-c.ts`), '--unit', 'total', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--lane', 'b', '--unit-seconds', String(us), '--out', out], { env, cwd: dir, encoding: 'utf8', timeout: 300000 });
  fs.writeFileSync(path.join(dir, `${name}.log`), `${r.stdout ?? ''}${r.stderr ?? ''}`);
  try { return JSON.parse(fs.readFileSync(out, 'utf8'))?.certificate?.lanes?.B ?? null; } catch { return null; }
};
const said = (B) => `${B?.verdict}; ${String(B?.reason ?? '').slice(0, 110)}`;
const a = run('a', unit(2, 1), unit(3, 1), 9, null);
ok(a?.verdict === 'PASS-bounded' && /^not started: the unit's bound leaves/.test(String(a?.bound?.world?.stop ?? '')) && !a?.bound?.laterPhaseCut, `(a) at a 9 s bound the world phase does not start past draws that spent most of it, and lane B keeps the draws' bounded PASS (${said(a)}; world: ${String(a?.bound?.world?.stop ?? null).slice(0, 80)})`);
const b = run('b', unit(2, 1), unit(3, 1), 9, 'phase-keeps-world');
const cut = b?.bound?.laterPhaseCut;
ok(b?.verdict === 'PASS-bounded' && b?.bound?.held?.drawsOnly === true && cut?.phase === 'world' && cut?.unitSeconds === 9 && cut?.cpuSeconds >= 9 && /^draws only: the later phase world did not finish/.test(String(b?.reason ?? '')), `(b) a world phase cut at the bound after complete draws: the draws' bounded PASS, marked draws only, with the phase key (${said(b)}; cut ${JSON.stringify(cut ?? null)?.slice(0, 90)})`);
const k = run('k', unit(2, 1), unit(3, 1), 5, null);
ok(k?.verdict === 'ASK' && /^spin-bound: .*killed at lane B/.test(String(k?.reason ?? '')) && !k?.bound?.laterPhaseCut, `control: killed during its draws, the unit stays ASK spin-bound (${said(k)})`);
const w = run('w', unit(2, 1), unit(3, 2), 9, null);
ok(w?.verdict === 'WITNESS' && (w?.witnesses ?? []).length > 0, `a difference on the drawn inputs stays a WITNESS (${said(w)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`phase-keeps: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`phase-keeps: ${checks} checks pass`);
