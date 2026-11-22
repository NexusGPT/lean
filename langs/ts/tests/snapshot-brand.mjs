// (lane m-hard-survivors-class-identity, design/class-identity.md, build A) the recording window's snapshot never throws
// into the program. Lane B through check.mjs on two pairs whose two versions do the same in plain Node: the old version
// also reads the prototype of a Map (a Set), the new one does not. Before the brand check the snapshot of that prototype
// threw "incompatible receiver" into the program on one side: a false WITNESS. Verdicts only, no time read.
// --break: LEAN_BREAK=snapshot-brand, the Map pair is a WITNESS again (exit 0 when it is).
//   node tests/snapshot-brand.mjs      exit 0 when every check holds
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-snapshot-brand-'));
const PAIRS = {
  map: ['export function unit(k: string): unknown { const m = new Map([[k, 1]]); const p = Object.getPrototypeOf(m); return p === Map.prototype ? m.size : -1; }',
        'export function unit(k: string): unknown { const m = new Map([[k, 1]]); return m.size; }'],
  set: ['export function unit(k: string): unknown { const s = new Set([k]); const p = Object.getPrototypeOf(s); return p === Set.prototype ? s.size : -1; }',
        'export function unit(k: string): unknown { const s = new Set([k]); return s.size; }'],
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
  const m = run('map', 'snapshot-brand');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`snapshot-brand --break: the Map pair with the old snapshot: ${j(m)}`);
  process.exit(m.verdict === 'WITNESS' ? 0 : 1);
}
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const m = run('map'), s = run('set');
check('a Map whose prototype one version reads: no WITNESS', m.verdict !== 'WITNESS' && !/no verdict/.test(m.verdict), j(m));
check('a Set whose prototype one version reads: no WITNESS', s.verdict !== 'WITNESS' && !/no verdict/.test(s.verdict), j(s));
fs.rmSync(dir, { recursive: true, force: true });
console.log(`snapshot-brand: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
