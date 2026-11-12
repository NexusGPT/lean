// The small causes that leave a unit without a decision (design/hs-load-rest.md, lane hs-load-rest): rule T, a types
// unit whose hunk another unit's edits share, read by declaration; rule R, a removed unit compared through the units that
// called it. Each pair read as a pull request (tests/pr-pair.mjs):
// every expectation holds, and with each mechanism removed (LEAN_BREAK=<mechanism>, the suite's one break convention)
// the pair that tests it goes red. w1f-closure (typed.mjs, lane w1f) is run on the pair too: with the importers' closure
// removed, the types unit whose declaration put back changes another file's emit reads as a false PASS-typed.
//
//   node tests/hs-load-rest.mjs            the pairs, then every break (each must turn its pair red)
//   node tests/hs-load-rest.mjs --breaks     every break alone (the suite's row: its pairs section runs them green)
//   node tests/hs-load-rest.mjs --break <m>  one mechanism removed: its pair is red, exit 1 (as it must be)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIRS = ['types_shared_hunk', 'removed_through_callers', 'duplicate_declarations', 'flow_as_cast', 'moved_unit'];
const BREAKS = { 'hs-types-by-declaration': ['types_shared_hunk'], 'hs-removed-through-callers': ['removed_through_callers'], 'hs-duplicate-declarations': ['duplicate_declarations'], 'hs-flow-as-cast': ['flow_as_cast'], 'hs-moved-units': ['moved_unit'], 'w1f-closure': ['types_shared_hunk'] };
const argAt = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const only = argAt('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-hs-load-rest-'));
const run = async (pair, env = {}) => prPair(path.join(here, 'pairs', pair), { tmp, env });
const lines = [];
let failed = false;
try {
  if (only) {
    if (!BREAKS[only]) throw new Error(`--break: one of ${Object.keys(BREAKS).join(', ')}`);
    let red = 0, all = 0;
    for (const p of BREAKS[only]) { const rs = await run(p, { LEAN_BREAK: only }); all += rs.length; for (const r of rs.filter((x) => !x.ok)) { red++; console.log(`red: ${p}: ${r.check}: ${r.detail}`); } }
    console.log(`--break ${only}: ${red} of ${all} check(s) of ${BREAKS[only].join(', ')} red`);
    process.exit(red ? 1 : 0);
  }
  const green = process.argv.includes('--breaks') ? [] : await Promise.all(PAIRS.map((p) => run(p)));
  if (green.length) PAIRS.forEach((p, i) => { const bad = green[i].filter((r) => !r.ok); for (const r of bad) { failed = true; console.log(`FAIL ${p}: ${r.check}: ${r.detail}`); } lines.push(`${p} ${green[i].length - bad.length}/${green[i].length}`); });
  // each break turns every pair it names red
  const jobs = Object.entries(BREAKS).flatMap(([m, ps]) => ps.map((p) => [m, p]));
  const broken = await Promise.all(jobs.map(([m, p]) => run(p, { LEAN_BREAK: m })));
  jobs.forEach(([m, p], i) => { const red = broken[i].filter((r) => !r.ok).length; if (!red) { failed = true; console.log(`FAIL --break ${m}: ${p} stayed green`); } lines.push(`--break ${m} ${p} ${red} red`); });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`hs-load-rest: ${lines.join('; ')}${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
