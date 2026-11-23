#!/usr/bin/env node
// tests/survivor-moves.mjs (m-hard-ask, design/survivor-moves.md, the lead's M2 of 23 Nov): a survivor search start with no
// move (no world call to fail, no change the guards' literals give) gets the literals of the survivor's own statement as
// moves (M2). Stand-ins through check.mjs, new units:
//   1. a switch over four strings on an `unknown` parameter (M2): the search tries, keeps a case, the test catches a planted
//      change it missed before (killed more than 0), `bySource.own` counted; the kept case passed the writer's gates
//   2. a guard on a computed value, where the search had moves before: its record reads as with both switches off
//   3. a planted change nothing tells apart (an equivalent one) stays listed, with what was tried
// `node tests/survivor-moves.mjs` passes; `--break` (LEAN_BREAK=survivor-own-moves,survivor-leaf-empties) must fail 1.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break');
const OFF = 'survivor-own-moves';
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'survivor-moves-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const run = (name, unit, src, extraBreak = null) => {
  const d = path.join(tmp, name); fs.mkdirSync(path.join(d, 'src'), { recursive: true });
  fs.writeFileSync(path.join(d, 'src', 'unit.ts'), src);
  fs.writeFileSync(path.join(d, 'package.json'), '{ "type": "module", "scripts": { "test": "vitest run" }, "devDependencies": { "vitest": "^1.6.0" } }\n');
  fs.writeFileSync(path.join(d, 'tsconfig.json'), '{ "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "Bundler", "strict": true, "noEmit": true } }\n');
  const brk = [process.env.LEAN_BREAK, BREAK ? OFF : null, extraBreak].filter(Boolean).join(',');
  const env = { ...process.env, LEAN_NET: 'deny', ...(brk ? { LEAN_BREAK: brk } : {}) };
  if (!brk) delete env.LEAN_BREAK;
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(ts, 'check.mjs'), '--candidate', path.join(d, 'src', 'unit.ts'), '--unit', unit, '--n', '24', '--project', path.join(d, 'tsconfig.json'), '--json'], { env, encoding: 'utf8', cwd: ts, maxBuffer: 1 << 26 });
  let j = null; try { j = JSON.parse(r.stdout); } catch { j = null; }
  const t = (j?.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null;
  return { t, mu: t?.mutants ?? null, s: t?.mutants?.searched ?? null, ms: Date.now() - t0 };
};
const said = (x) => `killed ${x.mu?.killed} of ${x.mu?.planted}, searched ${JSON.stringify(x.s ? { tried: x.s.tried, kept: x.s.kept, refused: x.s.refused, unsettled: x.s.unsettled, bySource: x.s.bySource } : null)}, check ${x.t?.check?.passed}/${x.t?.check?.selected}, ${x.ms} ms`;
const gated = (x) => !!x.t && x.t.check?.passed === x.t.check?.selected && !x.t.check?.world && !x.t.observed;
const SWITCH = 'export function phase(value: unknown): string | undefined {\n  switch (value) {\n    case "provisioning":\n    case "cloning":\n    case "ready":\n    case "failed":\n      return String(value);\n    default:\n      return undefined;\n  }\n}\n';
{ const x = run('switch', 'phase', SWITCH); check(gated(x) && x.mu?.killed > 0 && x.s?.kept > 0 && x.s?.bySource?.own > 0, `1. M2, a switch on an unknown parameter: ${said(x)}`); }
const GUARD = 'export function grade(score: number): string {\n  const t = score * 2;\n  if (t > 100) return "high";\n  return "low";\n}\n';
{ const a = run('guard', 'grade', GUARD), b = run('guard-off', 'grade', GUARD, OFF); check(!!a.t && !!b.t && a.t.text === b.t.text && JSON.stringify(a.mu) === JSON.stringify(b.mu), `2. moves before: as with both switches off (${said(a)} | off: ${said(b)})`); }
const EQUIV = 'export function same(value: unknown): number {\n  const k = typeof value === "string" ? 1 : 1;\n  return k;\n}\n';
{ const x = run('equivalent', 'same', EQUIV); check(!!x.s && x.s.survivors >= 1 && x.s.told < x.s.survivors && Number.isInteger(x.s.tried), `3. a change nothing tells apart stays listed with what was tried: ${said(x)} survivors ${x.s?.survivors}`); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `survivor-moves: ${bad} of ${n} check(s) failed` : `survivor-moves: ${n} checks pass`);
process.exit(bad ? 1 : 0);
