#!/usr/bin/env node
// The w9ct pairs and their breaks (design/w9ct-behaviour-records.md): one behaviour record per unit per version, read by
// the test writer and by the differential.
//   behaviour_gap        a unit no parent holds: the coverage record names the statement no drawn input completes with
//                        its reason (the condition that never took its branch); a kept case that completes a line while no
//                        mutant planted there is told apart is `unseparated`; a unit with neither has no gap
//   behaviour_agree      a changed statement every drawn input completes, the sides equal: PASS-bounded, the reason the
//                        record's own words (the records agree on the inputs that complete the line), where it was null
//   behaviour_unreached  a changed statement behind a condition no draw and no search takes: PASS-bounded, the reason the
//                        same gap text the new-code path writes
//   node langs/ts/tests/w9ct-behaviour-records.mjs            every pair green
//   node langs/ts/tests/w9ct-behaviour-records.mjs --break    each pair once per mechanism, that mechanism switched off
//                                                             (LEAN_BREAK=behaviour-gaps, LEAN_BREAK=behaviour-record):
//                                                             every one must turn red
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIRS = { behaviour_gap: ['behaviour-gaps', 'behaviour-record'], behaviour_agree: ['behaviour-gaps', 'behaviour-record'], behaviour_unreached: ['behaviour-gaps', 'behaviour-record'] };
const brk = process.argv.includes('--break');
let bad = 0;
for (const [pair, mechanisms] of Object.entries(PAIRS)) {
  for (const mechanism of brk ? mechanisms : [null]) {
    const env = { ...process.env, ...(mechanism ? { LEAN_BREAK: mechanism } : {}) };
    delete env.LEAN_PAIRS;
    const r = spawnSync('node', [path.join(here, 'run.mjs'), '--pair', pair], { encoding: 'utf8', env, maxBuffer: 1 << 26 });
    const out = (r.stdout ?? '') + (r.stderr ?? '');
    const total = /\| TOTAL \| (\d+) checks \| (?:(\d+) FAILED|ALL PASS)/.exec(out);
    const failed = total ? Number(total[2] ?? 0) : null;
    const ok = failed !== null && (mechanism ? failed > 0 : failed === 0);
    if (!ok) bad++;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${pair}${mechanism ? ` under LEAN_BREAK=${mechanism} (red wanted)` : ''}: ${total ? total[0] : out.trim().split('\n').pop()}`);
  }
}
console.log(bad ? `${bad} check(s) failed` : 'every check passed');
process.exit(bad ? 1 : 0);
