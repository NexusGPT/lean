// Edits outside every unit lean lists (design/hs-edits-outside.md, lane hs-edits-outside): the module, types and
// deferred units read by their own hunks, and the deferred unit's route. Each pair read as a pull request
// (tests/pr-pair.mjs): every expectation holds, and with each mechanism removed (LEAN_BREAK=<mechanism>, the suite's one
// break convention) the pair that tests it goes red. w1f-closure (typed.mjs, lane w1f) is run on these pairs too: with
// the importers' closure removed, a pseudo-unit whose own hunks change another file's emit reads as a false PASS-typed.
//
//   node tests/hs-edits-outside.mjs            the pairs, then every break (each must turn its pair red)
//   node tests/hs-edits-outside.mjs --breaks     every break alone (the suite's row: its pairs section runs them green)
//   node tests/hs-edits-outside.mjs --break <m>  one mechanism removed: its pair is red, exit 1 (as it must be)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PAIRS = ['edits_own_hunks', 'edits_deferred', 'edits_field_ctor', 'edits_typed_first', 'edits_field_inner', 'edits_erased_forms', 'edits_iife_load', 'edits_flow_declare', 'edits_private_readers', 'edits_decorated_load', 'edits_wrapped_fn'];
// (m-merge-lean, 18 Nov) two later mechanisms answer these pairs' rows before the ones under test, both rightly:
// - file-run-equal (5298305e26, exec/file-run-equal.mjs): gauge.ts's runtime text is equal on both sides (out/heo/probe.log:
//   "export const Gauge = class { level = 1; }" on each), so its (deferred) unit is decided at file level, PASS-typed checked,
//   before the deferred reading runs. edits_deferred is read with file-run-equal off, so the deferred reading stays the
//   one tested; the head's reading of the same row is checked below as its own row.
// - whole-files-first (lane q-time-file, pr.mjs wholeFilesFirst) also puts a unit the typed reading decides first, so
//   edits-typed-first alone no longer turns edits_typed_first; with both off it does (out/heo/probe2.log)
const OFF = { edits_deferred: 'file-run-equal' };
const envOf = (p, m) => { const b = [OFF[p], m].filter(Boolean).join(','); return b ? { LEAN_BREAK: b } : {}; };
const BREAKS = { 'edits-own-hunks': ['edits_own_hunks', 'edits_deferred', 'edits_field_ctor', 'js_unit'], 'edits-deferred': ['edits_deferred'], 'edits-field-ctor': ['edits_field_ctor'], 'edits-field-inner': ['edits_field_inner'], 'edits-erased-forms': ['edits_erased_forms'], 'edits-iife-load': ['edits_iife_load'], 'hs-flow-declare': ['edits_flow_declare'], 'edits-private-readers': ['edits_private_readers'], 'edits-decorated-load': ['edits_decorated_load'], 'edits-wrapped-fn': ['edits_wrapped_fn'], 'edits-typed-first,whole-files-first': ['edits_typed_first'], 'w1f-closure': ['edits_own_hunks'] };
const argAt = (k) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : null; };
const only = argAt('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-hs-edits-'));
const run = async (pair, env = {}) => prPair(path.join(here, 'pairs', pair), { tmp, env });
const lines = [];
let failed = false;
try {
  if (only) {
    if (!BREAKS[only]) throw new Error(`--break: one of ${Object.keys(BREAKS).join(', ')}`);
    let red = 0, all = 0;
    for (const p of BREAKS[only]) { const rs = await run(p, envOf(p, only)); all += rs.length; for (const r of rs.filter((x) => !x.ok)) { red++; console.log(`red: ${p}: ${r.check}: ${r.detail}`); } }
    console.log(`--break ${only}: ${red} of ${all} check(s) of ${BREAKS[only].join(', ')} red`);
    process.exit(red ? 1 : 0);
  }
  const green = process.argv.includes('--breaks') ? [] : await Promise.all(PAIRS.map((p) => run(p, envOf(p))));
  if (green.length) PAIRS.forEach((p, i) => { const bad = green[i].filter((r) => !r.ok); for (const r of bad) { failed = true; console.log(`FAIL ${p}: ${r.check}: ${r.detail}`); } lines.push(`${p} ${green[i].length - bad.length}/${green[i].length}`); });
  // the head's own reading of edits_deferred's deferred row: file-run-equal decides it at file level
  if (green.length) { const r = (await run('edits_deferred')).find((x) => / gauge\.ts \(deferred\) /.test(x.check)); const ok = !!r && /^PASS-typed \| checked \| no executable change at file level/.test(String(r.detail)); if (!ok) { failed = true; console.log(`FAIL edits_deferred with file-run-equal on: gauge.ts (deferred) is decided at file level: ${r ? String(r.detail).slice(0, 160) : 'no row'}`); } lines.push(`edits_deferred file-run-equal on ${ok ? 1 : 0}/1`); }
  // each break turns every pair it names red
  const jobs = Object.entries(BREAKS).flatMap(([m, ps]) => ps.map((p) => [m, p]));
  const broken = await Promise.all(jobs.map(([m, p]) => run(p, envOf(p, m))));
  jobs.forEach(([m, p], i) => { const red = broken[i].filter((r) => !r.ok).length; if (!red) { failed = true; console.log(`FAIL --break ${m}: ${p} stayed green`); } lines.push(`--break ${m} ${p} ${red} red`); });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`hs-edits-outside: ${lines.join('; ')}${failed ? ' — FAILED' : ''}`);
process.exit(failed ? 1 : 0);
