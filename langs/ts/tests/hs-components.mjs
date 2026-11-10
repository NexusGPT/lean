// Files a compiler of the repository turns into a JavaScript module (design/components.md, lane hs-components). Each
// component pair read as a pull request (tests/pr-pair.mjs), the compilers linked at the pair's node_modules from
// LEAN_COMPONENT_MODULES (a folder holding the vue and svelte packages; unset, every pair is red naming it): every
// expectation holds, and each pair goes red under each break it names (BREAKS below).
//
//   node tests/hs-components.mjs            the pairs, then each break on its pairs (each must turn them red)
//   node tests/hs-components.mjs --breaks   the breaks alone
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIRS = ['component_vue_template', 'component_vue_script', 'component_vue_style', 'component_vue_type_comment', 'component_svelte_template', 'component_svelte_handler', 'component_no_compiler'];
// each break and the pairs it must turn red
const BREAKS = [['hs-components', PAIRS], ['hs-components-browser', ['component_svelte_handler']], ['hs-components-erased', ['component_vue_type_comment']]];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-hs-components-'));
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
console.log(`hs-components: ${lines.join('; ')}${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
