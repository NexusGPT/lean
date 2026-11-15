// A pull request's tests of a unit throwing a package's error class the checkout lacks (design/hs-newunit-world4.md, lane
// hs-newunit-world4): the class matcher reads lean's instance by its path, the class operand is no world read, a construction
// only a class matcher judged asks the world nothing. Each pair is run by tests/run.mjs --pair under its own environment;
// with each mechanism removed its pairs go red.
//
//   node tests/hs-newunit-world4.mjs     the pairs, then every break (each must turn its pairs red)
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// the pair and the mechanisms its green run has removed
const PAIRS = [['new_unit_pr_tests_package_class', []], ['new_unit_pr_tests_decorators', []], ['new_unit_pr_tests_heritage', []]];
const BREAKS = { 'hs-newunit-world4-made-class': ['new_unit_pr_tests_package_class'], 'hs-newunit-world4-class-operand': ['new_unit_pr_tests_package_class'], 'hs-newunit-world4-judged-made': ['new_unit_pr_tests_package_class'], 'hs-newunit-world4-decorators': ['new_unit_pr_tests_decorators'], 'hs-newunit-world4-heritage': ['new_unit_pr_tests_heritage'] };
const run = (pair, off) => {
  const r = spawnSync(process.execPath, [path.join(here, 'run.mjs'), '--pair', pair], { env: { ...process.env, LEAN_BREAK: off.join('+') }, encoding: 'utf8', maxBuffer: 1 << 26 });
  const total = String(r.stdout).split('\n').filter((l) => l.startsWith('| TOTAL')).pop() ?? '';
  return { green: /ALL PASS/.test(total), total };
};
const lines = []; let failed = false;
for (const [p, off] of PAIRS) { const r = run(p, off); if (!r.green) { failed = true; console.log(`FAIL ${p}: ${r.total}`); } lines.push(`${p} ${r.green ? 'green' : 'RED'}`); }
// a break listed as [pair, off]: run with those mechanisms off too
for (const [m, ps] of Object.entries(BREAKS)) for (const q of ps) { const [p, more] = Array.isArray(q) ? q : [q, []]; const off = [...PAIRS.find(([x]) => x === p)[1], ...more]; const r = run(p, [...off, m]); if (r.green) { failed = true; console.log(`FAIL --break ${m}: ${p} stayed green`); } lines.push(`--break ${m}: ${p} ${r.green ? 'green' : 'red'}`); }
console.log(`hs-newunit-world4: ${lines.join('; ')}${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
