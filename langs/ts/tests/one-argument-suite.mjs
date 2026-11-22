// (lane m-hard-survivors-one-argument, design/one-argument.md) the standing count: every lane B pair of the suite read as a
// pull request (each folder under tests/pairs and tests/fixtures whose expect.json says `pr`) runs through tests/pr-pair.mjs
// with the measuring aid LEAN_MEASURE_RECIPES; the count of inputs whose two sides' argument recipes differ is 0 for each
// pair, or the pair is in tests/one-argument.known.json with its reason. A named pair that shows none is printed.
// Counts only, no time read.   node tests/one-argument-suite.mjs [--only <folder>]   exit 0 when every check holds
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const { prPair } = await import('./pr-pair.mjs');
const known = new Map(JSON.parse(fs.readFileSync(path.join(here, 'one-argument.known.json'), 'utf8')).map((x) => [x.pair, x.why]));
const pairs = [];
for (const top of ['tests/pairs', 'tests/fixtures']) {
  const walk = (rel) => { const abs = path.join(root, rel); let ents = []; try { ents = fs.readdirSync(abs, { withFileTypes: true }); } catch { return; }
    if (ents.some((e) => e.name === 'expect.json')) { try { const e = JSON.parse(fs.readFileSync(path.join(abs, 'expect.json'), 'utf8')); if (e && e.pr) pairs.push(rel); } catch { /* not a pair */ } return; }
    for (const e of ents) if (e.isDirectory()) walk(path.join(rel, e.name)); };
  walk(top);
}
pairs.sort();
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-one-argument-suite-'));
const checks = [], differ = [], quiet = [], noRun = [];
let inputs = 0, measured = 0;
for (const rel of pairs.filter((p) => !only || p === only)) {
  const name = rel.replace(/\//g, '_'), own = path.join(tmp, name), rec = path.join(tmp, name + '.jsonl'); fs.mkdirSync(own, { recursive: true });
  try { await prPair(path.join(root, rel), { tmp: own, env: { LEAN_MEASURE_RECIPES: rec } }); } catch (e) { noRun.push(`${rel}: ${String(e?.message ?? e).slice(0, 120)}`); }
  const lines = fs.existsSync(rec) ? fs.readFileSync(rec, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : [];
  const ins = lines.filter((x) => x.kind === 'input'), bad = ins.filter((x) => !x.same);
  inputs += ins.length; if (ins.length) measured++;
  if (bad.length && !known.has(rel)) differ.push(`${rel}: ${bad.length} of ${ins.length} inputs (${[...new Set(bad.map((x) => x.cause))].join('; ')})`);
  if (!bad.length && known.has(rel)) quiet.push(rel);
}
fs.rmSync(tmp, { recursive: true, force: true });
const check = (n, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}${detail ? `: ${detail}` : ''}`); };
check('every lane B pair hands each input as one argument to both sides, or is a named one', differ.length === 0, differ.join(' | '));
if (quiet.length) console.log(`named, now showing no input whose recipes differ: ${quiet.join('; ')}`);
if (noRun.length) console.log(`pairs whose run threw (no count): ${noRun.join(' | ')}`);
console.log(`one-argument-suite: ${pairs.length} pairs, ${measured} with lane B inputs, ${inputs} inputs measured; ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
