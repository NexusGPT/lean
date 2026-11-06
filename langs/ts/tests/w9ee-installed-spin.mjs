#!/usr/bin/env node
// The checks of lane w9ee (design/w9ee-installed-spin.md): with the repository's install linked, lean's reading of a
// project's types reaches the installed packages' declaration files, megabytes of them; lean read them again in every
// program it built and charged them to the unit's CPU bound, so units that were hits without the install were killed
// (spin-bound at `races` and `environment programs`) or the side ran out of time. Each row names the mechanism it
// rests on, and under --break every row runs with that mechanism switched off and must turn red.
//   pair w9ee_installed_types: a vitest package whose setup file imports an installed package with a spinning,
//   world-reading load (heavy-kit), whose declarations are megabytes (gen.d.ts, written into this run's copies: 15000
//   interfaces, 2 MB, and 60000, 9 MB), and a workspace package (@w9ee/core) present as its source and as built copies
//   (its dist, the install's copy); `bare` is the same pair without its install (no node_modules)
//   w9ee-shared-parse   Store.get through lane B's worker, the install (2 MB of declarations) present and absent: the
//                       same verdict (PASS-bounded), the installed run's wall within 2x of the uninstalled one
//   w9ee-reading-bound  Store.get with 9 MB of declarations and --unit-seconds 2: PASS-bounded as without the install,
//                       the record naming the worker's reading of the types as lean's (readings.charged)
//   w9ee-syntax-read    label (a free async function): its races read the file's statements only, so they build no
//                       type program (bound.races.typePrograms 0)
//   w9ee-shared-parse   Store.get, then label, through check() in one process (as pr.mjs runs a pull request's units):
//                       the second unit's programs parse no file (certificate.timing.readings: parsed 0, shared > 0)
//   w9ee-workspace-source the workspace package resolves once, to its source: the program holds
//                       packages/core/src/index.ts and no built copy (a guard: lean read the source before this lane)
//   node tests/w9ee-installed-spin.mjs           each check green
//   node tests/w9ee-installed-spin.mjs --break   each check once with its mechanism switched off: every one must be red
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.resolve(here, '..');
const brk = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9ee-'));
// the pair, copied with the declarations a published package carries (gen.d.ts: 60000 interfaces), and a copy of it
// without its install (no node_modules), as a bench checkout without --installed is
const copy = (name, n) => {
  const d = path.join(tmp, name); fs.cpSync(path.join(here, 'pairs', 'w9ee_installed_types'), d, { recursive: true });
  if (!n) { fs.rmSync(path.join(d, 'node_modules'), { recursive: true, force: true }); return d; }
  let gen = ''; for (let i = 0; i < n; i++) gen += `export interface Shape${i} { a${i}: string; b: number; c?: Shape${(i + 1) % n}; d(x: number): Promise<string>; e: Array<{ k: string; v: Shape${i} }> }\n`;
  fs.writeFileSync(path.join(d, 'node_modules', 'heavy-kit', 'gen.d.ts'), gen);
  return d;
};
const installed = copy('installed', 15000), heavy = copy('heavy', 60000), bare = copy('bare', 0);

const envOf = (m) => { const env = { ...process.env }; if (m) env.LEAN_BREAK = m; else delete env.LEAN_BREAK; return env; };
const result = (out, r) => { try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return { verdict: `no result (exit ${r.status}): ${String(r.stderr).trim().split('\n').pop()}` }; } };
const laneB = (dir, unit, m, flags = []) => {
  const out = path.join(tmp, `${path.basename(dir)}-${unit}-${m ?? 'on'}.json`);
  const t0 = Date.now();
  const r = spawnSync(process.execPath, [path.join(lean, 'exec/run.mjs'), '--parent', path.join(dir, 'parent.ts'), '--candidate', path.join(dir, 'candidate.ts'), '--unit', unit, '--n', '30', ...flags, '--out', out], { cwd: lean, env: envOf(m), encoding: 'utf8', maxBuffer: 1 << 26 });
  return { ...result(out, r), wall: (Date.now() - t0) / 1000 };
};
// in one process, as pr.mjs runs every unit of a pull request: check() on each unit in turn, the records of each
const inOneProcess = (dir, units, m) => {
  const out = path.join(tmp, `one-process-${m ?? 'on'}.json`);
  const code = `const { check } = await import(${JSON.stringify(path.join(lean, 'check.mjs'))}); const rows = []; for (const unit of ${JSON.stringify(units)}) { const r = await check({ parent: ${JSON.stringify(path.join(dir, 'parent.ts'))}, candidate: ${JSON.stringify(path.join(dir, 'candidate.ts'))}, unit, n: 10, dafnySeconds: 30 }); rows.push({ unit, verdict: r.verdict, readings: r.certificate?.timing?.readings ?? null }); } (await import('node:fs')).writeFileSync(${JSON.stringify(out)}, JSON.stringify(rows));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: lean, env: envOf(m), encoding: 'utf8', maxBuffer: 1 << 26 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return [{ verdict: `no result (exit ${r.status}): ${String(r.stderr).trim().split('\n').slice(-3).join(' | ')}` }]; }
};

const checks = [
  ['w9ee-shared-parse', 'Store.get under lane B\'s worker: PASS-bounded with the install as without it, its programs parsing each file once, the wall within 2x', (m) => {
    const without = laneB(bare, 'Store.get', m);
    const withIt = laneB(installed, 'Store.get', m);
    const r = withIt.readings ?? {};
    const ok = without.verdict === 'PASS-bounded' && withIt.verdict === without.verdict && r.programs > 1 && r.parsed <= r.files / 2 && withIt.wall <= 2 * without.wall; // the worker's programs parse each file once (per project and setting), not once per program
    return { ok, detail: `without the install ${without.verdict} in ${without.wall.toFixed(1)} s; with it ${withIt.verdict} in ${withIt.wall.toFixed(1)} s (${(withIt.wall / without.wall).toFixed(2)}x); readings ${JSON.stringify(withIt.readings ?? null)}` };
  }],
  ['w9ee-reading-bound', 'Store.get with 9 MB of installed declarations, --unit-seconds 2: PASS-bounded as without the install, the worker\'s reading of the types named lean\'s', (m) => {
    const without = laneB(bare, 'Store.get', m, ['--unit-seconds', '2']);
    const withIt = laneB(heavy, 'Store.get', m, ['--unit-seconds', '2']);
    const ok = without.verdict === 'PASS-bounded' && withIt.verdict === without.verdict && withIt.readings?.charged === 'lean';
    return { ok, detail: `without the install ${without.verdict}; with it ${withIt.verdict}${withIt.verdict !== 'PASS-bounded' ? ` (${String(withIt.reason).slice(0, 220)})` : ''}; readings ${JSON.stringify(withIt.readings ?? null)}` };
  }],
  ['w9ee-syntax-read', 'label\'s races read the file\'s statements without a type program (bound.races.typePrograms 0)', (m) => {
    const v = laneB(installed, 'label', m);
    const races = v.bound?.races ?? null;
    const ok = v.verdict === 'PASS-bounded' && races?.typePrograms === 0;
    return { ok, detail: `${v.verdict}; races ${races ? `programs ${races.programs}, typePrograms ${races.typePrograms}` : 'none'}` };
  }],
  ['w9ee-shared-parse', 'Store.get then label through check() in one process: the second unit\'s programs parse no file again', (m) => {
    const rows = inOneProcess(installed, ['Store.get', 'label'], m);
    const second = rows[1]?.readings;
    const ok = rows.length === 2 && rows.every((r) => r.verdict && !/^no result/.test(r.verdict)) && rows[0].readings?.parsed > 0 && second?.programs > 0 && second.parsed === 0 && second.shared > 0;
    return { ok, detail: rows.map((r) => `${r.unit ?? '?'} ${r.verdict}: ${JSON.stringify(r.readings)}`).join('; ') };
  }],
  ['w9ee-workspace-source', 'the workspace package @w9ee/core resolves once, to its source, though its dist and the install\'s copy exist', (m) => {
    const code = `const { loadProgram } = await import(${JSON.stringify(path.join(lean, 'common.mjs'))}); const r = loadProgram(${JSON.stringify(path.join(installed, 'candidate.ts'))}, { project: true }); console.log(JSON.stringify(r.program.getSourceFiles().map((f) => f.fileName).filter((f) => f.includes('/core/')).map((f) => f.slice(${JSON.stringify(installed + '/')}.length))));`;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: lean, env: envOf(m), encoding: 'utf8' });
    let files = null; try { files = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { files = null; }
    const ok = Array.isArray(files) && files.length === 1 && files[0] === 'packages/core/src/index.ts';
    return { ok, detail: `the package's files in the program: ${JSON.stringify(files ?? r.stderr.trim().split('\n').pop())}` };
  }],
];
let failed = 0;
for (const [m, what, fn] of checks) {
  const r = fn(brk ? m : null);
  const pass = brk ? !r.ok : r.ok;
  if (!pass) failed++;
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${brk ? `[break ${m}] ` : ''}${what}\n      ${r.detail}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(failed ? `${failed} check(s) failed` : `all ${checks.length} checks ${brk ? 'red under their breaks' : 'green'}`);
process.exit(failed ? 1 : 0);
