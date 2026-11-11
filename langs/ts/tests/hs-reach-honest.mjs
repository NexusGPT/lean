// What a bounded PASS may claim (design/hs-reach-honest.md, lane hs-reach-honest), and one reading of a side's text
// (flow_one_reading: no task the worker never answers). Each pair read as a pull request
// (tests/pr-pair.mjs): every expectation holds, and each pair goes red under each break it names (BREAKS below). The
// component pair sfc_svelte_unreached reads the same rule (tests/hs-components.mjs, with LEAN_COMPONENT_MODULES).
//
//   node tests/hs-reach-honest.mjs            the pairs, then each break on its pairs (each must turn them red)
//   node tests/hs-reach-honest.mjs --breaks   the breaks alone
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIRS = ['reach_honest_unreached', 'reach_honest_reached', 'reach_honest_module', 'flow_one_reading'];
// each break and the pairs it must turn red (reach_honest_reached is the control: every changed statement reached, its
// PASS-bounded stands with or without the rule)
const BREAKS = [['hs-reach-honest', ['reach_honest_unreached', 'reach_honest_module']], ['hs-one-reading', ['flow_one_reading']]];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-hs-reach-honest-'));
const run = async (pair, env = {}) => prPair(path.join(here, 'pairs', pair), { tmp, env });
const lines = [];
let failed = false;
try {
  const green = process.argv.includes('--breaks') ? [] : await Promise.all(PAIRS.map((p) => run(p)));
  if (green.length) PAIRS.forEach((p, i) => { const bad = green[i].filter((r) => !r.ok); for (const r of bad) { failed = true; console.log(`FAIL ${p}: ${r.check}: ${r.detail}`); } lines.push(`${p} ${green[i].length - bad.length}/${green[i].length}`); });
  for (const [mechanism, pairs] of BREAKS) {
    const broken = await Promise.all(pairs.map((p) => run(p, { LEAN_BREAK: mechanism })));
    pairs.forEach((p, i) => { const red = broken[i].filter((r) => !r.ok).length; if (!red) { failed = true; console.log(`FAIL --break ${mechanism}: ${p} stayed green`); } lines.push(`--break ${mechanism} ${p} ${red} red`); });
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`hs-reach-honest: ${lines.join('; ')}${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
