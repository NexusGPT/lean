// A changed file's kind from its extension and its text, never from a word in its path (design/da-file-kind.md, lane
// da-file-kind). Each of the four pairs read as a pull request (tests/pr-pair.mjs): every expectation holds, and with the
// path rule back (LEAN_BREAK=da-file-kind-path, the suite's one break convention) every pair goes red.
//
//   node tests/da-file-kind.mjs            the four pairs, then the break on each (each must turn its pair red)
//   node tests/da-file-kind.mjs --breaks   the break on each pair alone
//   node tests/da-file-kind.mjs --break    the break alone, exit 1 when a pair is red (as it must be)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIRS = ['file_kind_config_folder', 'file_kind_test_helper', 'file_kind_generated_code', 'file_kind_json_data'];
const BREAK = 'da-file-kind-path';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-da-file-kind-'));
const run = async (pair, env = {}) => prPair(path.join(here, 'pairs', pair), { tmp, env });
const lines = [];
let failed = false;
try {
  if (process.argv.includes('--break')) {
    const rs = await Promise.all(PAIRS.map((p) => run(p, { LEAN_BREAK: BREAK })));
    let red = 0;
    PAIRS.forEach((p, i) => { for (const r of rs[i].filter((x) => !x.ok)) { red++; console.log(`red: ${p}: ${r.check}: ${r.detail}`); } });
    console.log(`--break ${BREAK}: ${red} check(s) red over ${PAIRS.length} pairs`);
    process.exit(red ? 1 : 0);
  }
  const green = process.argv.includes('--breaks') ? [] : await Promise.all(PAIRS.map((p) => run(p)));
  if (green.length) PAIRS.forEach((p, i) => { const bad = green[i].filter((r) => !r.ok); for (const r of bad) { failed = true; console.log(`FAIL ${p}: ${r.check}: ${r.detail}`); } lines.push(`${p} ${green[i].length - bad.length}/${green[i].length}`); });
  const broken = await Promise.all(PAIRS.map((p) => run(p, { LEAN_BREAK: BREAK })));
  PAIRS.forEach((p, i) => { const red = broken[i].filter((r) => !r.ok).length; if (!red) { failed = true; console.log(`FAIL --break ${BREAK}: ${p} stayed green`); } lines.push(`--break ${p} ${red} red`); });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`da-file-kind: ${lines.join('; ')}${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
