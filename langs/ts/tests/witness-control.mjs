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
// a stop an earlier input left (an allocation past the bound) is not the replay's: the control of a later witness is clean
// (2653462a1f read the run's stop as the replay's and called the control inconclusive)
const stopped = (k) => `export function scale(x: number, k = ${k}): number {\n  if (x > 1000) return Array.from({ length: x }).length;\n  return x * k;\n}\n`;
const sr = (() => { fs.writeFileSync(path.join(dir, 'st-p.ts'), stopped(1)); fs.writeFileSync(path.join(dir, 'st-c.ts'), stopped(2)); const out = path.join(dir, 'st.json'); spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'st-p.ts'), '--candidate', path.join(dir, 'st-c.ts'), '--unit', 'scale', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--lane', 'b', '--out', out], { env, cwd: dir, encoding: 'utf8', timeout: 300000 }); try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; } })();
const sc = sr?.certificate?.lanes?.B?.bound?.witnessControl ?? null;
ok(sr?.verdict === 'WITNESS' && sc?.held >= 1 && sc?.unchecked === 0 && Array.isArray(sc?.inconclusive) && sc.inconclusive.length === 0, `after an earlier input's allocation stop, the witness's control is clean, not inconclusive (${sr?.verdict}; ${JSON.stringify(sc)})`);
// the programs path: a class whose method's two versions do the same, apart from a count kept on the host's Array
const cls = (line) => `export class Box {\n  tally(x: number): number {\n    const box = Array as unknown as { seen?: number };\n    box.seen = (box.seen ?? 0) + 1;\n    ${line}\n    return y + box.seen;\n  }\n  peek(): number { return 1; }\n}\n`;
const pr = (() => { fs.writeFileSync(path.join(dir, 'cl-p.ts'), cls('const y = x * 1;')); fs.writeFileSync(path.join(dir, 'cl-c.ts'), cls('const y = x + 0;')); const out = path.join(dir, 'cl.json'); spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'cl-p.ts'), '--candidate', path.join(dir, 'cl-c.ts'), '--unit', 'Box.tally', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--lane', 'b', '--out', out], { env, cwd: dir, encoding: 'utf8', timeout: 300000 }); try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; } })();
const pb = pr?.certificate?.lanes?.B ?? {};
ok(pr && pr.verdict !== 'WITNESS' && /differs from itself on program/.test(String(pb.bound?.programs?.ask ?? '')), `a class method that differs only by state the loads carry: the programs stage reads "differs from itself", no WITNESS (${pr?.verdict}; programs: ${String(pb.bound?.programs?.ask ?? pb.reason ?? '').slice(0, 120)})`);
// the module unit: a module whose two versions evaluate the same, apart from a count kept on the host's Array
const mod = (expr) => `const box = Array as unknown as { seen?: number };\nbox.seen = (box.seen ?? 0) + 1;\nexport const v = ${expr};\n`;
const mr = (() => { fs.writeFileSync(path.join(dir, 'm-p.ts'), mod('box.seen * 1')); fs.writeFileSync(path.join(dir, 'm-c.ts'), mod('box.seen + 0')); const out = path.join(dir, 'm.json'); spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'm-p.ts'), '--candidate', path.join(dir, 'm-c.ts'), '--unit', '(module)', '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--lane', 'b', '--out', out], { env, cwd: dir, encoding: 'utf8', timeout: 300000 }); try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; } })();
ok(mr?.verdict === 'ASK' && /differs from itself on input \d+/.test(reasonOf(mr)), `a module whose versions differ only by state the loads carry: ASK, differs from itself (${mr?.verdict}: ${reasonOf(mr).slice(0, 120)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`witness-control: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`witness-control: ${checks} checks pass`);
