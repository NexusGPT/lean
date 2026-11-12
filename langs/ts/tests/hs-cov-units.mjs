// The rules that give each changed text of a code file to a unit lean decides (design/hs-cov-units.md, lane
// hs-cov-units): rule C, a callback of a module-level call present on one side only is the module unit's; rule R', a
// removed unit compared through its callers in other files of the change. Each pair
// read as a pull request (tests/pr-pair.mjs): every expectation holds, and with each mechanism removed
// (LEAN_BREAK=<mechanism>, the suite's one break convention) the pair that tests it goes red.
//
//   node tests/hs-cov-units.mjs            the pairs, then every break (each must turn its pair red)
//   node tests/hs-cov-units.mjs --breaks     every break alone (the suite's row: its pairs section runs them green)
//   node tests/hs-cov-units.mjs --break <m>  one mechanism removed: its pair is red, exit 1 (as it must be)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIRS = ['module_call_units', 'removed_other_files'];
const BREAKS = { 'hs-module-call-units': ['module_call_units'], 'hs-removed-other-files': ['removed_other_files'] };
const argAt = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const only = argAt('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-hs-cov-units-'));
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
console.log(`hs-cov-units: ${lines.join('; ')}${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
