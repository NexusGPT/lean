// A world call handed the unit's function, past its first stop (design/hs-newunit-world3.md, lane hs-newunit-world3): a
// fault's drive set aside, a package static called below an export, the statements a set-aside drive alone completed.
// Each pair is run by tests/run.mjs --pair under its own environment; with each mechanism removed its pairs go red.
//
//   node tests/hs-newunit-world3.mjs     the pairs, then every break (each must turn its pairs red)
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// the pair and the mechanisms its green run has removed (new_unit_test_world_drive_reach isolates the drive's reach)
const PAIRS = [['new_unit_test_world_fault_drives', []], ['new_unit_test_world_drive_reach', ['hs-newunit-world3-nested']], ['new_unit_test_loader_consts', []], ['new_unit_test_computed_import', []], ['new_unit_test_instanceof', []], ['new_unit_test_ran_functions', []], ['new_unit_test_ran_functions_read', []]];
// (22 Nov) since 72f510bdb2 (handed-function-binding, a program fact) the instanceof pair is answered by two mechanisms:
// its break turns both off; each alone off keeps it green (ALONE below)
const ALONE = [['new_unit_test_instanceof', ['hs-newunit-world3-instanceof', 'handed-function-binding']], ['new_unit_test_ran_functions_read', ['hs-newunit-world3-ran-functions', 'handed-function-binding']]];
const BREAKS = { 'hs-newunit-world3-fault-drives': ['new_unit_test_world_fault_drives'], 'hs-newunit-world3-nested': ['new_unit_test_world_fault_drives'], 'hs-newunit-world3-drive-reach': ['new_unit_test_world_drive_reach'], 'hs-newunit-world3-loader-consts': ['new_unit_test_loader_consts'], 'hs-newunit-world3-computed-import': [['new_unit_test_computed_import', ['hs-newunit-world3-ran-functions']]], 'hs-newunit-world3-empty-loads': ['new_unit_test_computed_import'], 'hs-newunit-world3-instanceof': [['new_unit_test_instanceof', ['handed-function-binding']]], 'hs-newunit-world3-ran-functions': [['new_unit_test_ran_functions_read', ['handed-function-binding']]], 'handed-function-binding': ['new_unit_test_ran_functions'] };
// (22 Nov, the lead's word) the ran-functions break runs on its own case (new_unit_test_ran_functions_read) with
// handed-function-binding off too (72f510bdb2); new_unit_test_ran_functions is decided by handed-function-binding since
// 23011a048a and is checked for it
const run = (pair, off) => {
  const r = spawnSync(process.execPath, [path.join(here, 'run.mjs'), '--pair', pair], { env: { ...process.env, LEAN_BREAK: off.join('+') }, encoding: 'utf8', maxBuffer: 1 << 26 });
  const total = String(r.stdout).split('\n').filter((l) => l.startsWith('| TOTAL')).pop() ?? '';
  return { green: /ALL PASS/.test(total), total };
};
const lines = []; let failed = false;
for (const [p, off] of PAIRS) { const r = run(p, off); if (!r.green) { failed = true; console.log(`FAIL ${p}: ${r.total}`); } lines.push(`${p} ${r.green ? 'green' : 'RED'}`); }
for (const [p, ms] of ALONE) for (const one of ms) { const off = PAIRS.find(([x]) => x === p)[1]; const r = run(p, [...off, one]); if (!r.green) { failed = true; console.log(`FAIL ${one} alone off: ${p} went red: ${r.total}`); } lines.push(`${one} alone off ${p} ${r.green ? 'green' : 'RED'}`); }
// a break listed as [pair, off]: run with those mechanisms off too (rule 7 answers rule 5's entry where no function ran)
for (const [m, ps] of Object.entries(BREAKS)) for (const q of ps) { const [p, more] = Array.isArray(q) ? q : [q, []]; const off = [...PAIRS.find(([x]) => x === p)[1], ...more]; const r = run(p, [...off, m]); if (r.green) { failed = true; console.log(`FAIL --break ${m}: ${p} stayed green`); } lines.push(`--break ${m}: ${p} ${r.green ? 'green' : 'red'}`); }
console.log(`hs-newunit-world3: ${lines.join('; ')}${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
