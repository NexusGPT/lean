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
//   hs-pre-repository-reuse  common.mjs repositoryRaises: the repository's reading (its own compiler options) of the
//                      files of one program starts each from the first file's, so the structure is reused (TypeScript's
//                      library resolutions once, not once per file); every file's findings the same
// Each check also asks that the lowering's record be the same, byte for byte, as the record with both mechanisms off.
//
//   node tests/hs-pre-unit.mjs              the checks, then each break (it must turn its check red)
//   node tests/hs-pre-unit.mjs --break <m>  the mechanism removed: its check is red, exit 1 (as it must be)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.join(here, '..');
const BREAKS = { 'hs-pre-contexts': 'contexts', 'hs-pre-admissions': 'admissions', 'hs-pre-whole': 'whole', 'hs-pre-repository-reuse': 'repository-reuse' };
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
// five files of a strict-false project (pair repo_null_checks) in one program, as pr.mjs's head reading makes it, each linted
const REPO = `
const [lean, dir] = process.argv.slice(1);
const path = await import('node:path');
const { ts, loadProgramOptions, sharedParses, fileDiagnostics } = await import(path.join(lean, 'common.mjs'));
const { lowerFile } = await import(path.join(lean, 'lower.mjs'));
const roots = ['parent.ts', 'candidate.ts', 'p1.ts', 'p2.ts', 'p3.ts'].map((f) => path.join(dir, f)), cfg = path.join(dir, 'tsconfig.json');
const { options } = loadProgramOptions(roots[0], cfg);
const program = ts.createProgram(roots, options, sharedParses(ts.createCompilerHost(options), options));
ts.performance.enable(); ts.performance.clearMarks(); ts.performance.clearMeasures();
const recs = roots.map((abs) => { const sf = program.getSourceFile(abs); return lowerFile(abs, null, { advisory: true, loaded: { program, sf, checker: program.getTypeChecker(), diagnostics: fileDiagnostics(program, sf), abs, projectFile: cfg } }); });
console.log(JSON.stringify({ libraries: ts.performance.getCount('beforeResolveLibrary'), recs }).split(dir).join('<dir>'));`;
function repository(breaks) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-pre-repo-'));
  try {
    for (const f of ['tsconfig.json', 'parent.ts', 'candidate.ts']) fs.copyFileSync(path.join(here, 'pairs', 'repo_null_checks', f), path.join(dir, f));
    for (const f of ['p1.ts', 'p2.ts', 'p3.ts']) fs.copyFileSync(path.join(dir, 'parent.ts'), path.join(dir, f));
    const env = { ...process.env, LEAN_CACHE: '0' }; if (breaks) env.LEAN_BREAK = breaks; else delete env.LEAN_BREAK;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', REPO, lean, dir], { encoding: 'utf8', env, timeout: 300000 });
    try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { libraries: null, recs: null, error: (r.stderr ?? '').slice(-300) }; }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
function checks() {
  const now = lower(process.env.LEAN_BREAK ?? ''), before = lower(Object.keys(BREAKS).join(','));
  const same = !!now.rec && JSON.stringify(now.rec) === JSON.stringify(before.rec);
  const refused = (now.rec?.units ?? []).filter((u) => u.refusal?.by === 'translate').length;
  const steps = now.calls['analysis site-steps'], faithful = now.calls['analysis faithful'];
  const admit = 'phases 1-3 (including translation gates)', ladder = 'phase 4 per-unit translation (including gates)';
  const repo = repository(process.env.LEAN_BREAK ?? ''), repoBefore = repository('hs-pre-repository-reuse');
  const repoSame = !!repo.recs && JSON.stringify(repo.recs) === JSON.stringify(repoBefore.recs), advised = (repo.recs ?? []).flatMap((r) => r.findings).filter((f) => f.advisory && /repository's own compiler options/.test(f.msg)).length;
  return [
    { check: 'repository-reuse', ok: repoSame && advised >= 5 && repo.libraries < repoBefore.libraries,
      detail: `library resolutions ${repo.libraries} (before ${repoBefore.libraries}, want fewer); ${advised} finding(s) advised as beyond the repository's options; records the same as before: ${repoSame}${repo.error ? ` (${repo.error})` : ''}` },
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
