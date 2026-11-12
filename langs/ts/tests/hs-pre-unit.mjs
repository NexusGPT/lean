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
//   hs-pre-dynamic-reads  exec/new-unit.mjs dynamicReads: what a file reads of a module it imports dynamically is read
//                      once per parsed file and specifier (every load of a NEW unit's run links the same files), the
//                      same reading each time
//   hs-pre-code-cache  exec/new-unit.mjs keepCodeCache: a compiled module's V8 code cache is made on its first load and
//                      handed to V8 on the later loads of the same run (two modules, three loads: two caches made), the
//                      loads' exports the same
//   hs-pre-mutant-sites  exec/mutate.mjs mutate: the writer's mutant loop (new-test.mjs killsOf) hands each mutant the
//                      sites it read once; three mutants make no program of their own, the mutants the same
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
const BREAKS = { 'hs-pre-contexts': 'contexts', 'hs-pre-admissions': 'admissions', 'hs-pre-whole': 'whole', 'hs-pre-repository-reuse': 'repository-reuse', 'hs-pre-dynamic-reads': 'dynamic-reads', 'hs-pre-code-cache': 'code-cache', 'hs-pre-mutant-sites': 'mutant-sites' };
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
const DYNAMIC = `
const path = await import('node:path');
const { ts } = await import(path.join(process.argv[1], 'common.mjs'));
const { dynamicReads } = await import(path.join(process.argv[1], 'exec', 'new-unit.mjs'));
const sf = ts.createSourceFile('/x/a.ts', "export async function f() { const { a, b } = await import('./m'); const ns = await import('./n'); return a + b + ns.c; }", ts.ScriptTarget.Latest, true);
const out = [];
for (let i = 0; i < 3; i++) for (const s of ['./m', './n']) { const r = dynamicReads(sf, s); out.push([s, r.names, [...r.spaces], r.open]); }
console.log(JSON.stringify({ walks: dynamicReads.walks, out }));`;
function dynamic(breaks) {
  const env = { ...process.env }; if (breaks) env.LEAN_BREAK = breaks; else delete env.LEAN_BREAK;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', DYNAMIC, lean], { encoding: 'utf8', env, timeout: 120000 });
  try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { walks: null, out: null, error: (r.stderr ?? '').slice(-300) }; }
}
const LOADS = `
const [lean, dir] = process.argv.slice(1);
const path = await import('node:path');
const { loadCandidate, codeCachesMade } = await import(path.join(lean, 'exec', 'new-unit.mjs'));
const { Environment } = await import(path.join(lean, 'exec', 'fake.mjs'));
const sources = new Map(), out = [];
for (let i = 0; i < 3; i++) { const l = await loadCandidate(path.join(dir, 'a.ts'), new Environment(7919), {}, 2000, sources); out.push(l.exports.f(3)); }
console.log(JSON.stringify({ made: codeCachesMade(), out }));`;
function codeCache(breaks) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-pre-loads-'));
  try {
    fs.writeFileSync(path.join(dir, 'a.ts'), 'import { g } from "./b";\nexport function f(n: number): number { return g(n) + 1; }\n');
    fs.writeFileSync(path.join(dir, 'b.ts'), 'export function g(n: number): number { return n * 2; }\n');
    const env = { ...process.env }; if (breaks) env.LEAN_BREAK = breaks; else delete env.LEAN_BREAK;
    const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '--input-type=module', '-e', LOADS, lean, dir], { encoding: 'utf8', env, timeout: 120000 });
    try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { made: null, out: null, error: (r.stderr ?? '').slice(-300) }; }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const MUTANTS = `
const [lean, dir] = process.argv.slice(1);
const path = await import('node:path');
const { ts } = await import(path.join(lean, 'common.mjs'));
const { sitesOf, mutate } = await import(path.join(lean, 'exec', 'mutate.mjs'));
const file = path.join(dir, 'u.ts'), opts = { project: false, typecheck: false, hard: true };
ts.performance.enable(); ts.performance.clearMarks();
const read = sitesOf(file, 'f', opts), out = [0, 1, 2].map((k) => mutate(file, 'f', k, { ...opts, read })?.source ?? null);
console.log(JSON.stringify({ programs: ts.performance.getCount('beforeProgram'), sites: read.sites.length, out }));`;
function mutants(breaks) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-pre-mutants-'));
  try {
    fs.writeFileSync(path.join(dir, 'u.ts'), 'export function f(a: number, b: number): number { if (a > b) { return a - b; } return Math.max(a, 1) + 2; }\n');
    const env = { ...process.env }; if (breaks) env.LEAN_BREAK = breaks; else delete env.LEAN_BREAK;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', MUTANTS, lean, dir], { encoding: 'utf8', env, timeout: 120000 });
    try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { programs: null, out: null, error: (r.stderr ?? '').slice(-300) }; }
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
  const dyn = dynamic(process.env.LEAN_BREAK ?? ''), dynBefore = dynamic('hs-pre-dynamic-reads');
  const dynSame = !!dyn.out && JSON.stringify(dyn.out) === JSON.stringify(dynBefore.out);
  const cc = codeCache(process.env.LEAN_BREAK ?? ''), ccBefore = codeCache('hs-pre-code-cache');
  const ccSame = !!cc.out && JSON.stringify(cc.out) === JSON.stringify(ccBefore.out);
  const mu = mutants(process.env.LEAN_BREAK ?? ''), muBefore = mutants('hs-pre-mutant-sites');
  const muSame = !!mu.out && JSON.stringify(mu.out) === JSON.stringify(muBefore.out);
  return [
    { check: 'mutant-sites', ok: muSame && mu.programs === 1 && mu.sites >= 3 && mu.out.every(Boolean),
      detail: `${mu.programs} program(s) for one reading of ${mu.sites} sites and three mutants (want 1; before ${muBefore.programs}); mutants the same as before: ${muSame}${mu.error ? ` (${mu.error})` : ''}` },
    { check: 'code-cache', ok: ccSame && cc.made === 2 && JSON.stringify(cc.out) === '[7,7,7]',
      detail: `${cc.made} code caches for two modules over three loads (want 2; before ${ccBefore.made}); exports ${JSON.stringify(cc.out)}, the same as before: ${ccSame}${cc.error ? ` (${cc.error})` : ''}` },
    { check: 'dynamic-reads', ok: dynSame && dyn.walks === 2 && JSON.stringify(dyn.out?.[0]) === JSON.stringify(['./m', ['a', 'b'], [], false]),
      detail: `${dyn.walks} walks for 6 readings of 2 specifiers (want 2; before ${dynBefore.walks}); readings the same as before: ${dynSame}; ${JSON.stringify(dyn.out?.slice(0, 2))}${dyn.error ? ` (${dyn.error})` : ''}` },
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
