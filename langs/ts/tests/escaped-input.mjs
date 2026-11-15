// (lane m-tail-proof, design/escaped-input.md) An error that escapes lean's own observation of one input (here its JSON
// reading of an outcome too long for a string: five references to one 120,000,000-character string) ends that input,
// not the unit: lane B skips it, says so in `bound.escaped`, and the other inputs tell the pair apart.
// --break: LEAN_BREAK=escaped-input, lane B ends on the first escape (harness: pending).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`escaped-input: FAIL ${m}`); process.exit(1); } checks++; };
const unit = (k) => `export function wide(n: number): unknown {
  if (n === 0) { const big = 'x'.repeat(120000000); return [big, big, big, big, big]; }
  return n * ${k};
}
`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'esc-'));
fs.writeFileSync(path.join(dir, 'parent.ts'), unit(2));
fs.writeFileSync(path.join(dir, 'candidate.ts'), unit(3));
const run = (extra) => {
  const out = path.join(dir, `verdict-${extra ? 'off' : 'on'}.json`);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, extra].filter(Boolean).join(',') };
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', 'wide', '--n', '30', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')).certificate.lanes.B; } catch { return { verdict: null, reason: `no verdict: exit ${r.status} ${String(r.stderr).slice(-300)}` }; }
};
const on = run(BREAK ? 'escaped-input' : null);
ok(on.verdict === 'WITNESS' && on.bound?.escaped?.inputs >= 1 && /Invalid string length/.test(on.bound.escaped.first?.error ?? ''), `lane B skips the input its JSON reading failed on, names it, and the other inputs tell the pair apart (lane B ${on.verdict}: ${String(on.reason ?? '').slice(0, 160)}; escaped ${JSON.stringify(on.bound?.escaped ?? null)})`);
const off = run('escaped-input');
ok(off.verdict === 'ASK' && /^harness: pending: lane B \(input \d+\): Invalid string length/.test(off.reason ?? ''), `with the switch off lane B ends on the first escape (lane B ${off.verdict}: ${String(off.reason ?? '').slice(0, 160)})`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`escaped-input: ${checks} checks pass`);
