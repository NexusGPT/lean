// (lane m-tail-proof, design/budget-input.md) An input on which both sides stop at the environment's count of operations
// (here a loop of 30,000 fetch requests on every odd n; input 0 completes on both sides first, input 1 stops; the sides differ on negative n) ends that input, not the unit: lane B skips it, names it in
// `bound.budgetSkipped`, and the other inputs tell the pair apart. --break: LEAN_BREAK=budget-input, the first such
// input ends the unit (ASK `input 0: parent budget: ...`).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`budget-input: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (k) => `export function spin(n: number): number {
  if (n % 2 === 1) for (let i = 0; i < 30000; i++) void fetch(String(i));
  return n < 0 ? n * ${k} : n * 2;
}
`;
// (lane m-merge-lean, 22 Nov) the folder is outside the tree and is taken away at the end, also when a check ends the process (process.exit) or a signal does
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'budget-input-'));
const takeAway = () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', takeAway); for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { takeAway(); process.exit(128 + (sig === 'SIGTERM' ? 15 : 2)); });
fs.writeFileSync(path.join(dir, 'parent.ts'), unit(2));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit(3));
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'spin', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')).certificate.lanes.B; } catch { return { verdict: null, reason: `no verdict: exit ${r.status} ${String(r.stderr).slice(-300)}` }; }
};
const on = run(BREAK ? 'budget-input' : null);
ok(on.verdict === 'WITNESS' && on.bound?.budgetSkipped?.inputs >= 1, `lane B skips the input both sides stopped at the count on, names it, and the other inputs tell the pair apart (lane B ${on.verdict}: ${String(on.reason ?? '').slice(0, 160)}; budgetSkipped ${JSON.stringify(on.bound?.budgetSkipped ?? null)})`);
const off = run('budget-input');
ok(off.verdict === 'ASK' && /^input [1-9]\d*: parent budget: more than 20000 environment operations/.test(off.reason ?? ''), `with the switch off the first such input ends the unit (lane B ${off.verdict}: ${String(off.reason ?? '').slice(0, 160)})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`budget-input: ${checks} checks pass`);
