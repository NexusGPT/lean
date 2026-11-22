// (lane m-hard-survivors-class-identity, design/class-identity.md) lane B through check.mjs on three pairs whose verdict
// turns on the instance test of a class name, the program's own code deciding:
//   a   the old version rethrows a caught engine error unless it is `instanceof TypeError`, the new one falls back without
//       the test: plain Node gives "fallback" on both sides; lean must give no WITNESS (before route 1: a false WITNESS)
//   b   the mirror: old `instanceof TypeError` returns "kept", new returns "dropped": a real change; lean must give a
//       WITNESS (before route 1: hidden, "other" on both sides)
//   c2  a literal array tested with `instanceof Array` against no test: lean must give no WITNESS (before: a false WITNESS)
// --break: LEAN_BREAK=class-identity, a is a WITNESS and b is not again (exit 0 when both are red).
//   node tests/class-identity-pairs.mjs      exit 0 when every check holds
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-class-identity-pairs-'));
const PAIRS = {
  a: ['export function unit(n: number): unknown { const nul: any = null; try { return nul.x + n; } catch (e) { if (e instanceof TypeError) return "fallback"; throw e; } }',
      'export function unit(n: number): unknown { const nul: any = null; try { return nul.x + n; } catch (e) { return "fallback"; } }'],
  b: ['export function unit(n: number): unknown { const nul: any = null; try { return nul.x + n; } catch (e) { if (e instanceof TypeError) return "kept"; return "other"; } }',
      'export function unit(n: number): unknown { const nul: any = null; try { return nul.x + n; } catch (e) { if (e instanceof TypeError) return "dropped"; return "other"; } }'],
  c2: ['export function unit(n: number): unknown { const x = [n, n]; if (x instanceof Array) return x.length; return -1; }',
       'export function unit(n: number): unknown { const x = [n, n]; return x.length; }'],
};
const run = (k, brk) => {
  const d = path.join(dir, k + (brk ? '-off' : '')); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'parent.ts'), PAIRS[k][0] + '\n'); fs.writeFileSync(path.join(d, 'candidate.ts'), PAIRS[k][1] + '\n');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk].filter(Boolean).join(',') };
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', 'unit', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', path.join(d, 'verdict.json')], { env, encoding: 'utf8', timeout: 600000 });
  try { const v = JSON.parse(fs.readFileSync(path.join(d, 'verdict.json'), 'utf8')); return { verdict: v.certificate.lanes.B.verdict, parent: v.witness?.parent?.outcome ?? null, candidate: v.witness?.candidate?.outcome ?? null }; } catch { return { verdict: `no verdict: exit ${r.status} ${String(r.stderr).slice(-200)}` }; }
};
const j = (x) => JSON.stringify(x);
if (process.argv.includes('--break')) {
  const a = run('a', 'class-identity'), b = run('b', 'class-identity');
  fs.rmSync(dir, { recursive: true, force: true });
  const red = [a.verdict === 'WITNESS', b.verdict !== 'WITNESS' && !/no verdict/.test(b.verdict)];
  console.log(`class-identity-pairs --break: ${red.filter(Boolean).length} of 2 red (a ${j(a)}; b ${j(b)})`);
  process.exit(red.every(Boolean) ? 0 : 1);
}
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const a = run('a'), b = run('b'), c2 = run('c2');
check('a: a caught engine error tested with instanceof TypeError and one not tested: no WITNESS', a.verdict !== 'WITNESS' && !/no verdict/.test(a.verdict), j(a));
check('b: a real change of the TypeError branch is a WITNESS ("kept" against "dropped")', b.verdict === 'WITNESS' && /kept/.test(j(b.parent)) && /dropped/.test(j(b.candidate)), j(b));
check('c2: a literal array tested with instanceof Array and one not tested: no WITNESS', c2.verdict !== 'WITNESS' && !/no verdict/.test(c2.verdict), j(c2));
fs.rmSync(dir, { recursive: true, force: true });
console.log(`class-identity-pairs: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
