// (the lead, design/answer-holds.md) A LOOKED-UP PLAIN OBJECT THE WORLD ANSWERED IS NAMED BY ITS PLACE.
// tests/fixtures/method-kinds/candidate.ts, unit `AutoInsert.onDidChangeTextDocument` (a new unit): past its identity
// guard (design/held-refs.md) it looks the last character of the change's text up in a set its constructor was given
// (line 25) and sends only when the set holds it (line 28). On lean's handles that character is the reply of a stub,
// which lean drew as a plain list: no handle, no input, no primitive. The lookup missed and no change could name what
// the set should hold, so the search had "no change left" and line 28 was never completed.
//   node tests/answer-holds.mjs            green
//   node tests/answer-holds.mjs --break    LEAN_BREAK=answer-holds (red)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, 'answer-holds'].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'method-kinds', 'candidate.ts'), '--unit', 'AutoInsert.onDidChangeTextDocument', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const recs = f.certificate?.newUnit?.records ?? [], t = recs.find((x) => x.kind === 'new:proposed-test') ?? null, st = t?.statements ?? {}, re = t?.reobserved ?? {};
const said = JSON.stringify({verdict: f.verdict, cases: t?.cases ?? null, reached: st.reached ?? null, listed: st.listed ?? null, unreached: st.unreached ?? null, check: t?.check ?? null, mutants: {planted: t?.mutants?.planted ?? null, killed: t?.mutants?.killed ?? null}, reobserved: {tried: re.tried, dropped: re.dropped}}).slice(0, 600);
const past = (st.survivors ?? []).filter((s) => s.line === 28).flatMap((s) => s.mutants ?? []);
ok(!!t && st.listed > 0 && st.reached === st.listed, `the written test completes the statement past the set's lookup (${said})`);
ok(!!t && /\(self\.triggerCharacters, input_\w+\);/.test(String(t.text)), `a case of the test puts the stub's reply, by the name of its literal, into the set the receiver was built with (${said})`);
ok(!!t && past.length === 0, `no seeded change of the statement past the lookup survives (survivors of line 28: ${JSON.stringify(past)}; ${said})`);
ok(!!t && t.check?.passed === t.cases && t.check?.world === 0, `the written test passes under lean's runner model, every case (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`answer-holds: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break answer-holds: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
