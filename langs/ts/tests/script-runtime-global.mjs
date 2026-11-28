// (lane h28-newfile, design/script-runtime-global.md) A SCRIPT FOR ANOTHER RUNTIME GETS A TEST THAT STATES ITS GLOBAL AND
// ASSERTS ITS CONSOLE LINE. tests/fixtures/script-runtime-global/build-bin.ts, unit `pack` of a build script that exports
// nothing: it imports `$` of a package the checkout lacks, reads a global the host runtime sets (`Bun.which`, which no
// scope declares), `process.env.CI`, writes a `console.warn` line, and its top level runs `main().catch(...)`, `main` an
// arrow function whose body calls the package. planted/build-bin.ts is the same file with the console line removed.
// Four rules, each a switch:
//   held-free-at-run       (exec/new-unit.mjs heldFreeOf) a call's ReferenceError of a free name holds the name from the load on
//   function-constant-body (exec/new-unit.mjs graphWorld initMentions) a function-valued constant is not tainted by its body
//   held-global-members    (exec/new-test.mjs surfaceOf) a member called of a held free global is stubbed on a stand-in object
//   output-asserted        (exec/new-test.mjs worldOf) a console line the case wrote is asserted
//   held-free-typo-guard   (exec/new-unit.mjs runtimeGlobal) a misspelt free name (typo.ts) is not held: its ReferenceError stays
//   script-body-settle     (exec/new-test.mjs the script case) the body's continuations settle before the case asserts (settle.ts)
//   node tests/script-runtime-global.mjs                 green
//   node tests/script-runtime-global.mjs --break         every switch above (red)
//   node tests/script-runtime-global.mjs --break=<name>  that switch alone (red)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const SWITCHES = ['held-free-at-run', 'function-constant-body', 'held-global-members', 'output-asserted', 'held-free-typo-guard', 'script-body-settle'];
const arg = process.argv.find((a) => a === '--break' || a.startsWith('--break='));
const BREAK = !arg ? [] : arg === '--break' ? SWITCHES : arg.slice('--break='.length).split(',');
const env = {...process.env, ...(BREAK.length ? {LEAN_BREAK: [process.env.LEAN_BREAK, ...BREAK].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url));
const fx = path.join(here, 'fixtures', 'script-runtime-global');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const run = (file, unit = 'pack') => {
  const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', file, '--unit', unit, '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
  let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
  const recs = f.certificate?.newUnit?.records ?? [];
  return {f, recs, t: recs.find((x) => x.kind === 'new:proposed-test') ?? null, draws: recs.find((x) => x.kind === 'new:draws') ?? null, stop: recs.find((x) => x.kind === 'new:coverage' && x.phase === 'test') ?? null};
};
const pr = run(path.join(fx, 'build-bin.ts')), planted = run(path.join(fx, 'planted', 'build-bin.ts'));
const text = pr.t?.text ?? '', st = pr.t?.statements ?? {}, re = pr.t?.reobserved ?? {};
const said = JSON.stringify({verdict: pr.f.verdict, cases: pr.t?.cases ?? null, reached: st.reached ?? null, listed: st.listed ?? null, missed: st.missed ?? null, check: pr.t?.check ?? null, reobserved: {tried: re.tried, dropped: re.dropped}, draws: pr.draws ? {drawn: pr.draws.drawn, faults: pr.draws.faults} : null, stop: pr.stop?.reason?.slice(0, 300) ?? null}).slice(0, 900);
// held-free-at-run: the draws meet the global once and hold it, so the unit's statements past its read run
ok(!!pr.draws && pr.draws.faults < pr.draws.drawn && pr.draws.firstThrow?.message !== 'Bun is not defined', `the draws hold the free global from the load on: not every draw throws its ReferenceError (${said})`);
// function-constant-body: the top level that calls a function-valued constant names no package binding
ok(!pr.recs.some((x) => /a top-level statement names a package binding/.test(String(x.reason ?? ''))), `no record names the top level's call of a function-valued constant as a package binding (${said})`);
// held-global-members: a proposed test that defines the global as a stand-in holding only the member the case called
ok(!!pr.t && pr.t.check?.passed === pr.t.cases && pr.t.check?.world === 0, `a test is written for the script's unit and passes under lean's runner model (${said})`);
ok(text.includes('Object.defineProperty(globalThis, "Bun", { value: {}') && /\["Bun"\]\["which"\] = Bun_whichStub;/.test(text) && /expect\(Bun_whichStub\)\.toHaveBeenNthCalledWith\(1, "upx"\)/.test(text), `the test stands the global in by a plain object holding the one member called, a mock asserted with its argument (${text.slice(0, 300)})`);
// output-asserted: the console line is asserted, so the written test kills its removal
const warnSite = (pr.t?.mutants?.sites ?? []).find((s) => s.kind === 'dropped-effect' && /^console\.warn/.test(String(s.was)));
ok(/expect\(console_warnStub\)\.toHaveBeenNthCalledWith\(1, "upx not found on PATH; leaving \.\/bin\/helper-[^"]+ uncompressed"\)/.test(text), `the test asserts the console line the case wrote, with its text (${text.slice(-900)})`);
ok(!!warnSite && warnSite.confirmed === true && warnSite.killer !== undefined, `the removal of the console line is a mutant the written test kills, confirmed (${JSON.stringify(warnSite ?? null)})`);
ok(!!pr.t && st.reached >= st.listed - 1 && !(st.missed ?? []).includes(8), `the test completes the console line's statement (${said})`);
ok(!!pr.t && re.dropped === 0, `the re-observation keeps every case (${said})`);
// the planted version (the console line removed): lean writes another test, one that asserts no console line
const ptext = planted.t?.text ?? '';
ok(!!planted.t && !ptext.includes('console_warnStub') && ptext.replace(/\s+/g, ' ') !== text.replace(/\s+/g, ' '), `the planted version's written test differs and asserts no console line (${ptext.slice(-500)})`);
// held-free-typo-guard: a free name the compiler reports as plain "Cannot find name" (no runtime's global) is not held
const typo = run(path.join(fx, 'typo.ts'), 'probe');
ok(!!typo.draws && typo.draws.drawn > 0 && typo.draws.faults === typo.draws.drawn, `a misspelt global is not held: every draw keeps its ReferenceError (${JSON.stringify(typo.draws ? {drawn: typo.draws.drawn, faults: typo.draws.faults, first: typo.draws.firstThrow?.message} : typo.f.verdict)})`);
// script-body-settle: a body whose top level does not await its work (settle.ts: five awaited requests, the unit reached
// twice) keeps its cases: the test drains the body's continuations before it asserts
const settle = run(path.join(fx, 'settle.ts'), 'shrink'), sre = settle.t?.reobserved ?? {};
ok(!!settle.t && settle.t.check?.passed === settle.t.cases && (sre.tried ?? 0) > 0 && sre.dropped * 2 < sre.tried && (settle.t.statements?.reached ?? 0) === (settle.t.statements?.listed ?? -1), `a script whose body runs past its import keeps its cases and completes the unit (${JSON.stringify({cases: settle.t?.cases ?? null, check: settle.t?.check ?? null, reobserved: {tried: sre.tried, dropped: sre.dropped}, statements: settle.t?.statements ? {reached: settle.t.statements.reached, listed: settle.t.statements.listed} : null, stop: settle.stop?.reason?.slice(0, 200) ?? null})})`);
ok(/for \(let turn = 0; turn < \d+; turn\+\+\) await Promise\.resolve\(\);/.test(settle.t?.text ?? ''), 'the script case drains the body before it asserts');
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`script-runtime-global: ${checks} checks, ${failed.length} failed${BREAK.length ? ` (--break ${BREAK.join(',')}: expected to fail)` : ''}`);
process.exit(failed.length ? 1 : 0);
