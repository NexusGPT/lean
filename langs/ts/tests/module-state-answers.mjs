// p-reach-guards (design/module-state-answers.md): a member of a module lean answers, read while the unit runs, is that
// module's state or its build flag; the search may set it. Two gates: a module's state compared with null and its field
// tested (`const t = Internals.T; if (t !== null && t.gesture) throw`), and a build flag tested (`if (enableWarnings)`):
// each opens and the change behind it shows.
// --break: LEAN_BREAK=module-state-answers: the members stay handles the search never sets, the change is never reached.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`module-state-answers: FAIL ${m}`); process.exit(1); } checks++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'module-state-'));
const units = {
  state: (n) => `import Internals from 'absent-internals';
export function lane(x: number): number {
  const t = Internals.T;
  if (t !== null && t.gesture) throw new Error('no gesture here');
  return x + ${n};
}
`,
  flag: (n) => `import { enableWarnings } from 'absent-flags';
export function lane(x: number): number {
  if (enableWarnings) return x - 1;
  return x + ${n};
}
`,
};
const run = (name, extra) => {
  fs.writeFileSync(path.join(dir, `${name}-parent.ts`), units[name](2));
  fs.writeFileSync(path.join(dir, `${name}-candidate.ts`), units[name](3));
  const out = path.join(dir, `${name}-verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, `${name}-parent.ts`), '--candidate', path.join(dir, `${name}-candidate.ts`), '--unit', 'lane', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
for (const name of Object.keys(units)) {
  const on = run(name, BREAK ? 'module-state-answers' : null);
  ok(on && on.verdict === 'WITNESS', `${name}: the module member takes its other value, the gate opens and the pair is told apart (verdict ${on?.verdict}: ${String(on?.reason ?? '').slice(0, 160)})`);
  const off = run(name, 'module-state-answers');
  ok(off && off.verdict !== 'WITNESS', `${name}: with the mechanism off the change is not reached (verdict ${off?.verdict})`);
}
fs.rmSync(dir, { recursive: true, force: true });
console.log(`module-state-answers: ${checks} checks pass`);
