// (lane h32-ctor, design/ctor-moves.md) A CONSTRUCTED RECEIVER'S CONSTRUCTOR ARGUMENTS ARE PLACES OF THE MEMBER'S SEARCH.
// tests/fixtures/ctor-moves/candidate.ts, unit `DeskController.requireShelf` (a new unit): the controller is built with two
// services (classes of an absent package: lean's handles) and a typed settings record; its member asks both services in
// one guard, then throws when its defaulted flag holds and the settings enable neither of two features. Most draws fault
// at the guard; the drawn receivers that get past it hold one of the two settings true, and the member's own arguments
// cannot change what the constructor was given.
//   1. every statement is completed (the last throw too)
//   2. the written test holds a case that builds the receiver with the changed settings and throws the last error
//   under LEAN_BREAK=ctor-moves (the --break run) checks 1 and 2 fail
//   node tests/ctor-moves.mjs            green
//   node tests/ctor-moves.mjs --break    LEAN_BREAK=ctor-moves (red: checks 1 and 2)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
// (the lead) the writer's truth changes are off here (LEAN_BREAK=truth-writer-changes): with them an object receiver whose
// world answer takes the falsy value completes the last statement first, and this test is of the constructor's route
const env = {...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, 'truth-writer-changes', ...(BREAK ? ['ctor-moves'] : [])].filter(Boolean).join(',')};
const here = path.dirname(fileURLToPath(import.meta.url)), F = path.join(here, 'fixtures', 'ctor-moves', 'candidate.ts');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', F, '--unit', 'DeskController.requireShelf', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const t = (f.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null, st = t?.statements ?? {};
const said = JSON.stringify({verdict: f.verdict, cases: t?.cases ?? null, reached: st.reached ?? null, listed: st.listed ?? null, gaps: (st.gaps ?? []).map((g) => g.line), check: t?.check ?? null});
ok(!!t && st.listed > 0 && st.reached === st.listed && !(st.gaps ?? []).length, `1. every statement is completed (${said})`);
const blocks = String(t?.text ?? '').split(/\n  it\(/);
ok(blocks.some((b) => /new DeskController\([^\n]*archiveEnabled: false, draftsEnabled: false/.test(b) && /rejects\.toThrow\(\/\^archive not enabled\$\/\)/.test(b)), `2. a case builds the receiver with both settings off and throws the last error (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`ctor-moves: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break ctor-moves: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
