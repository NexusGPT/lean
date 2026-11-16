// (lane m-speed, design/witness-control.md) a witness of the harness is not a witness: a unit whose two versions do the
// same but read state the loads carry (a count kept on the host's Array, read once per load) differs between its sides
// only because the candidate was loaded after the parent. The control replays the witnessing input twice on each version:
// the parent differs from itself, the unit is ASK naming it. A real change (no carried state) stays WITNESS, control clean.
// `node tests/witness-control.mjs` passes; `--break` (LEAN_BREAK=witness-control: every difference a witness) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
const env = { ...process.env }; if (BREAK) env.LEAN_BREAK = [process.env.LEAN_BREAK, 'witness-control'].filter(Boolean).join(',');
let failed = 0, checks = 0; const ok = (c, what) => { checks++; if (!c) { failed++; console.log(`FAIL ${what}`); } else console.log(`ok   ${what}`); };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'witness-control-'));
const unit = (line) => `export function tally(x: number): number {\n  const box = Array as unknown as { seen?: number };\n  box.seen = (box.seen ?? 0) + 1;\n  ${line}\n  return y + box.seen;\n}\n`;
const run = (name, p, c) => {
  fs.writeFileSync(path.join(dir, `${name}-p.ts`), p); fs.writeFileSync(path.join(dir, `${name}-c.ts`), c);
  const out = path.join(dir, `${name}.json`);
  spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, `${name}-p.ts`), '--candidate', path.join(dir, `${name}-c.ts`), '--unit', 'tally', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--lane', 'b', '--out', out], { env, cwd: dir, encoding: 'utf8', timeout: 300000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const reasonOf = (r) => String(r?.reason ?? r?.certificate?.lanes?.B?.reason ?? '');
const same = run('same', unit('const y = x * 1;'), unit('const y = x + 0;'));
ok(same?.verdict === 'ASK' && /^harness: the same version differs from itself on input \d+ \(the parent/.test(reasonOf(same)), `two versions that do the same, apart from state the loads carry: ASK, the parent differs from itself (${same?.verdict}: ${reasonOf(same).slice(0, 160)})`);
const plain = (line) => `export function tally(x: number): number {\n  ${line}\n  return y + 1;\n}\n`;
const real = run('real', plain('const y = x * 1;'), plain('const y = x * 2;'));
const control = real?.certificate?.lanes?.B?.bound?.witnessControl ?? null;
ok(real?.verdict === 'WITNESS' && control?.held >= 1 && control?.selfDiffers?.length === 0, `a real change with no carried state: WITNESS, its control clean (${real?.verdict}; held ${control?.held}, self-differs ${control?.selfDiffers?.length})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`witness-control: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`witness-control: ${checks} checks pass`);
