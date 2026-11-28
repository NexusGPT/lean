// (the lead, design/member-holds.md "A held value the test names") THE WRITTEN TEST STATES WHAT THE RECEIVER'S COLLECTION
// WAS MADE TO HOLD WHENEVER IT HAS A NAME FOR IT.
// tests/fixtures/member-holds-stated/candidate.ts, unit `Gate.pass` (a new unit): its parameter is typed by a module that
// is absent at the checkout (lean's handle), it takes the last character of the argument's text (the answer of a stub)
// and looks it up in a set its constructor was given; past the lookup it sends and returns. The search makes the set
// hold the stub's answer (`this.marks` holds `arg0.text.charAt()#1`). The test declares that answer by name; without the
// rule it never puts it into the set it builds: on the test's inputs the unit returns before the send, and every case
// past the lookup is dropped (3 of 5 statements, 7 of 12 mutants).
//   node tests/member-holds-stated.mjs            green
//   node tests/member-holds-stated.mjs --break    LEAN_BREAK=member-holds-stated (red)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, 'member-holds-stated'].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'member-holds-stated', 'candidate.ts'), '--unit', 'Gate.pass', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const recs = f.certificate?.newUnit?.records ?? [], t = recs.find((x) => x.kind === 'new:proposed-test') ?? null, st = t?.statements ?? {}, re = t?.reobserved ?? {};
const said = JSON.stringify({verdict: f.verdict, cases: t?.cases ?? null, reached: st.reached ?? null, listed: st.listed ?? null, missed: st.missed ?? null, check: t?.check ?? null, mutants: {planted: t?.mutants?.planted ?? null, killed: t?.mutants?.killed ?? null}, reobserved: {tried: re.tried, dropped: re.dropped}}).slice(0, 600);
ok(!!t && st.listed > 0 && st.reached === st.listed, `the written test reaches the statements past the lookup (${said})`);
ok(!!t && /\(self\.marks, input_arg0_text_charAt_1\);/.test(String(t.text)), `a case of the test puts the stub's answer, by its name, into the set the receiver was built with (${said})`);
ok(!!t && t.mutants?.planted > 0 && t.mutants.killed === t.mutants.planted, `no seeded change of the unit survives the written test (${said})`);
ok(!!t && t.check?.passed === t.cases && t.check?.world === 0, `the written test passes under lean's runner model, every case (${said})`);
// the reading of a holds change itself: the field, what the change names, the count of the call's arguments, the names the test declares
{
  const { heldRefOf } = await import('../exec/new-test.mjs');
  const of = (ref, nArgs = 1, exprs = new Map([['arg0.text.charAt()#1', 'input_arg0_text_charAt_1']])) => {
    const prior = process.env.LEAN_BREAK; if (BREAK) process.env.LEAN_BREAK = [prior, 'member-holds-stated'].filter(Boolean).join(',');
    try { return JSON.stringify(heldRefOf('marks', ref, nArgs, exprs)); }
    finally { if (BREAK) { if (prior === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = prior; } }
  };
  ok(of('in:[0]') === '{"field":"marks","at":[0]}', `one of the call's arguments is stated as before (${of('in:[0]')})`);
  ok(of('in:[1]') === 'null' && of('in:[0,"a"]') === 'null', `an argument the call does not have and a deeper place of one are not written (${of('in:[1]')}, ${of('in:[0,"a"]')})`);
  ok(of('lit:"n"') === '{"field":"marks","expr":"\\"n\\""}', `a text held is stated by its value (${of('lit:"n"')})`);
  ok(of('lit:0') === '{"field":"marks","expr":"0"}' && of('lit:null') === '{"field":"marks","expr":"null"}' && of('lit:true') === '{"field":"marks","expr":"true"}', `a number, null and a boolean held are stated by their value (${of('lit:0')}, ${of('lit:null')}, ${of('lit:true')})`);
  ok(of('lit:{"a":1}') === 'null' && of('lit:[1]') === 'null', `an object or a list held as a literal is not written: a lookup compares it by identity (${of('lit:{"a":1}')}, ${of('lit:[1]')})`);
  ok(of('arg0.text.charAt()#1') === '{"field":"marks","expr":"input_arg0_text_charAt_1"}', `a handle the test restates is stated by the name of its literal (${of('arg0.text.charAt()#1')})`);
  ok(of('module:kit.table') === 'null', `a handle the test does not restate is not written (${of('module:kit.table')})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`member-holds-stated: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break member-holds-stated: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
