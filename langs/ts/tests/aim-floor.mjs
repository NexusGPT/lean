import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aim-floor-'));
const checks = await prPair(path.join(here, 'fixtures', 'aim-floor'), { tmp, env: { LEAN_W1F_KEEP: '1' } });
const report = JSON.parse(fs.readFileSync(path.join(tmp, 'pr_aim-floor', 'report.json')));
const row = name => report.rows.find(r => r.unit === name);
const equal = row('equal'), different = row('different');
checks.push({ check: 'five compared draws actually completed every changed statement', ok: equal?.reach?.completing?.min >= 5, detail: equal?.reason });
const w = different?.witness;
checks.push({ check: 'an aimed, replayed input of the declared literal union exposes the difference', ok: w?.input?.source === 'search' && w?.args?.[1] === 2 && typeof w?.input?.aim === 'string' && w.record?.search?.aim === w.input.aim, detail: JSON.stringify({input:w?.input, args:w?.args, recordAim:w?.record?.search?.aim}) });
{
  const { searchInputs } = await import('../exec/search.mjs');
  const hits = new Set(['P:s1']);
  const proposal = { at: [0], op: 'set', value: 0, tier: 0, proposal: { hunk: 1, form: 'boundary', targets: [...hits] } };
  let attempted = 0;
  const result = await searchInputs({ targets: [...hits], start: [{ input: 0, hits }], maxInputs: 6,
    maxMs: 10000, proposed: [proposal.proposal], changes: async () => [proposal],
    makeAim: () => ({ next: () => ({ from: 0, aim: 'P:s1', changes: [{ at: [0], op: 'set', value: ++attempted }] }) }),
    run: async r => ({ status: r.aim ? 'equal' : 'diff', hits }) });
  checks.push({ check: 'a pending divergence proposal still gets a turn inside the same six tries',
    ok: result.stop === 'divergence' && result.tried <= 6, detail: JSON.stringify({ stop:result.stop, tried:result.tried }) });
}
for (const c of checks) console.log(c.ok ? 'ok' : 'FAIL', c.check, c.detail ?? '');
console.log('aim-floor:', checks.filter(c => c.ok).length, 'of', checks.length, 'checks pass');
if (!process.env.LEAN_W1F_KEEP) fs.rmSync(tmp, { recursive: true, force: true });
process.exitCode = Number(checks.some(c => !c.ok));
