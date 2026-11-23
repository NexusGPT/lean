// A new unit's load reads the world (design/hs-newunit-world.md, lane hs-newunit-world): a global no scope declares, a
// package the install lacks. Each pair read as a pull request (tests/pr-pair.mjs): every expectation holds, and with each
// mechanism removed (LEAN_BREAK=<mechanism>) the pairs that test it go red.
//
//   node tests/hs-newunit-world.mjs            the pairs, then every break (each must turn its pairs red)
//   node tests/hs-newunit-world.mjs --break <m>  one mechanism removed: its pairs are red, exit 1 (as it must be)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIRS = ['new_unit_load_global', 'new_unit_load_global_jest', 'new_unit_absent_package', 'new_unit_absent_package_jest'];
const BREAKS = { 'hs-newunit-world-load-globals': ['new_unit_load_global', 'new_unit_load_global_jest'], 'hs-newunit-world-preamble-model,runner-decides-test': ['new_unit_load_global'], 'hs-newunit-world-absent-packages': ['new_unit_absent_package', 'new_unit_absent_package_jest'] };
const argAt = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const only = argAt('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-hs-newunit-world-'));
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
  const green = [];
  for (const p of PAIRS) green.push(await run(p));
  PAIRS.forEach((p, i) => { const bad = green[i].filter((r) => !r.ok); for (const r of bad) { failed = true; console.log(`FAIL ${p}: ${r.check}: ${r.detail}`); } lines.push(`${p} ${green[i].length - bad.length}/${green[i].length}`); });
  // (22 Nov) a break of two mechanisms (since 67608d4a36 the runner decides a test lean's runner model cannot follow): each
  // alone off keeps its pairs green; both off turn them red (below)
  for (const [m, ps] of Object.entries(BREAKS)) if (m.includes(',')) for (const one of m.split(',')) for (const p of ps) { const bad = (await run(p, { LEAN_BREAK: one })).filter((r) => !r.ok); if (bad.length) { failed = true; console.log(`FAIL ${one} alone off: ${p} went red (${bad[0].check})`); } lines.push(`${one} alone off ${p} ${bad.length ? 'RED' : 'green'}`); }
  for (const [m, ps] of Object.entries(BREAKS)) for (const p of ps) { const red = (await run(p, { LEAN_BREAK: m })).filter((r) => !r.ok).length; if (!red) { failed = true; console.log(`FAIL --break ${m}: ${p} stayed green`); } lines.push(`--break ${m} ${p} ${red} red`); }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`hs-newunit-world: ${lines.join('; ')}${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
