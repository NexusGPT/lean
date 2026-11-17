#!/usr/bin/env node
// (lane r3-round-trip, design/round-trip.md) A stated case is written only when its printed input, run alone on the
// unit's code as written (none of lean's marks), gives the outcome lean recorded. The mark fault of d83aa6b905 stands in
// for any mark that changes what the code does: under LEAN_BREAK=meet-chain a meet mark cuts the optional chain again, so
// lean's draws throw where JavaScript returns. Checks:
//   - under meet-chain, the stated test of `hit` holds no throw case, and its record counts the cases the round trip dropped;
//   - with the marks as they are, the round trip drops no case of `hit` nor of a plain unit (no false drop);
//   - under meet-chain plus LEAN_BREAK=round-trip the throw case comes back (red: the guard is what removes it).
//   node langs/ts/tests/round-trip.mjs           green
//   node langs/ts/tests/round-trip.mjs --break   red (LEAN_BREAK=round-trip on top of each run)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-'));
fs.writeFileSync(path.join(tmp, 'chain.ts'), 'export function hit(e: { d?: string; s: string }, q: string): boolean {\n  return e.s.includes(q) || e.d?.toLowerCase().includes(q) || false;\n}\n');
fs.writeFileSync(path.join(tmp, 'plain.ts'), 'export function clamp(n: number, lo: number, hi: number): number {\n  return n < lo ? lo : n > hi ? hi : n;\n}\n');
const run = (file, unit, breaks) => {
  const env = { ...process.env, LC_ALL: process.env.LC_ALL || 'en_US.UTF-8', LEAN_BREAK: [...breaks, ...(BREAK ? ['round-trip'] : [])].join(',') };
  const r = spawnSync(process.execPath, [path.join(root, 'check.mjs'), '--candidate', path.join(tmp, file), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--json'], { cwd: root, encoding: 'utf8', env, maxBuffer: 1 << 26 });
  let v = null; try { v = JSON.parse(r.stdout); } catch { v = null; }
  return (v?.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null;
};
let bad = 0, checks = 0;
const say = (c, m) => { checks++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };
try {
  const faulted = run('chain.ts', 'hit', ['meet-chain']);
  say(!!faulted && !/toThrow\(/.test(faulted.text ?? '') && (faulted.roundTrip?.dropped ?? 0) > 0, `under meet-chain the round trip drops the throw cases of hit (${faulted ? `throw case written: ${/toThrow\(/.test(faulted.text ?? '')}, roundTrip ${JSON.stringify(faulted.roundTrip ?? null).slice(0, 220)}` : 'no test'})`);
  for (const [file, unit] of [['chain.ts', 'hit'], ['plain.ts', 'clamp']]) {
    const t = run(file, unit, []);
    say(!!t && (t.roundTrip?.dropped ?? 0) === 0 && (BREAK || (t.roundTrip?.tried ?? 0) > 0), `${unit}, the marks as they are: the round trip runs and drops no case (${t ? JSON.stringify(t.roundTrip ?? null).slice(0, 120) : 'no test'})`);
  }
  const off = run('chain.ts', 'hit', ['meet-chain', 'round-trip']);
  say(!!off && /toThrow\(/.test(off.text ?? ''), `under meet-chain with the round trip off, the throw case is written (the guard is what removes it) (${off ? /toThrow\(/.test(off.text ?? '') : 'no test'})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`round-trip: ${checks} checks, ${bad ? bad + ' FAILED' : 'all pass'}`);
process.exit(bad ? 1 : 0);
