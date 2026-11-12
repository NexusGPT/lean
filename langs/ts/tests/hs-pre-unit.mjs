// What a run spends before its first unit (lane hs-pre-unit, design/hs-pre-unit.md): the lint's lowering (lower.mjs
// lowerFile) translates each admitted unit (phase 4), and the translator's file analyses and gate admissions are shared
// across the units of the file.
//   hs-pre-contexts    translate/translate.mjs analysisContext: a file whose units switch between the faithful and the
//                      exact reading (a unit the translator refuses is read again exactly) builds its site-steps
//                      admission and its faithful rewrite once, not once per switch
//   hs-pre-admissions  translate/translate.mjs gateAdmission: the subset gate's admission of the same ranges is read once
//                      per file (the opacity ladder's rounds and the exact retry ask it again)
//   hs-pre-whole       translate/translate.mjs gateAdmission: the gate of each translation is read off the one admission
//                      of every unit of the file (the faithful reading's site-steps admission), not its own ranges'
// Each check also asks that the lowering's record be the same, byte for byte, as the record with both mechanisms off.
//
//   node tests/hs-pre-unit.mjs              the checks, then each break (it must turn its check red)
//   node tests/hs-pre-unit.mjs --break <m>  the mechanism removed: its check is red, exit 1 (as it must be)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.join(here, '..');
const BREAKS = { 'hs-pre-contexts': 'contexts', 'hs-pre-admissions': 'admissions', 'hs-pre-whole': 'whole' };
// a fixture with translator refusals among admitted units: two methods refused by read-after-call (each read again exactly)
const FILE = path.join(here, 'pairs', 'cause_world_reach', 'candidate.ts');
const PROBE = `
const { lowerFile, startLoweringProfile, loweringProfile } = await import(${JSON.stringify(path.join(lean, 'lower.mjs'))});
startLoweringProfile();
const rec = lowerFile(${JSON.stringify(FILE)}, null, { project: false });
const calls = Object.fromEntries(loweringProfile().map((r) => [r.phase, r.calls]));
console.log(JSON.stringify({ rec, calls }));`;
function lower(breaks) {
  const env = { ...process.env, LEAN_CACHE: '0' };
  if (breaks) env.LEAN_BREAK = breaks; else delete env.LEAN_BREAK;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', PROBE], { encoding: 'utf8', env, timeout: 300000 });
  try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { rec: null, calls: {}, error: (r.stderr ?? '').slice(-400) }; }
}
function checks() {
  const now = lower(process.env.LEAN_BREAK ?? ''), before = lower(Object.keys(BREAKS).join(','));
  const same = !!now.rec && JSON.stringify(now.rec) === JSON.stringify(before.rec);
  const refused = (now.rec?.units ?? []).filter((u) => u.refusal?.by === 'translate').length;
  const steps = now.calls['analysis site-steps'], faithful = now.calls['analysis faithful'];
  const admit = 'phases 1-3 (including translation gates)', ladder = 'phase 4 per-unit translation (including gates)';
  return [
    { check: 'contexts', ok: same && refused >= 1 && steps === 1 && faithful === 1,
      detail: `${refused} unit(s) refused by the translator; site-steps built ${steps}, faithful ${faithful} (want 1, 1; before ${before.calls['analysis site-steps']}, ${before.calls['analysis faithful']}); record the same as before: ${same}${now.error ? ` (${now.error})` : ''}` },
    { check: 'admissions', ok: same && now.calls[admit] < lower('hs-pre-admissions,hs-pre-whole').calls[admit],
      detail: `admissions ${now.calls[admit]} for ${now.calls[ladder]} unit translations (want fewer than with the admissions read at each use); record the same as before: ${same}` },
    // the lint's own admission of its spans (lower.mjs admission) and the one of every unit: two for the file, none per unit
    { check: 'whole', ok: same && now.calls[admit] === 2,
      detail: `admissions ${now.calls[admit]} for ${now.calls[ladder]} unit translations (want 2: the lint's spans and every unit once); record the same as before: ${same}` },
  ];
}

const i = process.argv.indexOf('--break'), only = i >= 0 ? process.argv[i + 1] : null;
const show = (rs) => { for (const x of rs) console.log(`${x.ok ? 'ok  ' : 'FAIL'} ${x.check}: ${x.detail}`); };
let failed = false;
if (only) {
  if (!BREAKS[only]) throw new Error(`unknown break ${only}`);
  process.env.LEAN_BREAK = only; const rs = checks(); show(rs); delete process.env.LEAN_BREAK;
  const red = rs.some((x) => x.check === BREAKS[only] && !x.ok);
  console.log(red ? `break ${only}: red, as it must be` : `break ${only}: still green`); process.exitCode = 1; failed = !red;
} else {
  const rs = checks(); show(rs); failed = rs.some((x) => !x.ok);
  for (const b of Object.keys(BREAKS)) { process.env.LEAN_BREAK = b; const br = checks(); delete process.env.LEAN_BREAK; const red = br.some((x) => x.check === BREAKS[b] && !x.ok); console.log(`break ${b}: ${red ? 'red, as it must be' : 'STILL GREEN'}`); if (!red) failed = true; }
}
if (failed) process.exitCode = 1;
