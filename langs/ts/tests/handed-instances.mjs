// (the lead, design/handed-instances.md) A CALLBACK HANDED AN OBJECT OF THE UNIT'S OWN MAKING IS STILL A SPY.
// tests/fixtures/handed-instances/candidate.ts, unit `Api.runWith` (no parent: a new unit): the method asks a stand-in
// client, builds a `Snap` (an object of the file's own class that keeps the function it was constructed with), hands it
// to the callback parameter and disposes it; the constructed-with function removes the object from the class's set.
// Without the rule every case that runs the method whole is refused (the callback's call holds a function): the written
// test reaches 2 of 9 statements and a planted drop of `this.active.delete(snap)` survives.
//   node tests/handed-instances.mjs            green
//   node tests/handed-instances.mjs --break    LEAN_BREAK=handed-instances (red)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, 'handed-instances'].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'handed-instances', 'candidate.ts'), '--unit', 'Api.runWith', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const recs = f.certificate?.newUnit?.records ?? [], t = recs.find((x) => x.kind === 'new:proposed-test') ?? null, st = t?.statements ?? {};
const said = JSON.stringify({verdict: f.verdict, cases: t?.cases ?? null, reached: st.reached ?? null, listed: st.listed ?? null, missed: st.missed ?? null, check: t?.check ?? null, survivors: (st.survivors ?? []).map((x) => x.line), coverage: recs.filter((x) => x.kind === 'new:coverage').map((x) => String(x.reason).slice(0, 120))}).slice(0, 700);
ok(!!t && !(st.missed ?? []).includes(26) && !(st.missed ?? []).includes(34), `the written test completes the callback's call (line 34) and the constructed-with function (line 26) (${said})`);
ok(!!t && /toHaveBeenNthCalledWith\(1, expect\.anything\(\)\)/.test(String(t.text)), `the spy's call is stated with expect.anything() for the object the unit built (${said})`);
ok(!!t && t.check?.passed === t.cases && t.check?.world === 0, `the written test passes under lean's runner model, every case (${said})`);
ok(!!t && !(st.survivors ?? []).some((x) => x.line === 26), `a planted drop of the removal at line 26 does not survive (${said})`);
// (part 5, the recorder dialects) fixtures/handed-instances/node-runner: a package that runs node's own runner (a spy is a
// recorder written by hand, no `expect.anything()`), unit `Api.runWith`: the receiver's set must hold the input, the unit
// builds a `Snap` around a function, adds it to the set, hands it to the callback and disposes it. Without the rule every
// case that runs the method whole is refused (no source for the function): the written test reaches 2 of 8 statements.
const r2 = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'handed-instances', 'node-runner', 'candidate.ts'), '--unit', 'Api.runWith', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let f2 = null; try { f2 = JSON.parse(r2.stdout); } catch { f2 = {verdict: `unparsed (exit ${r2.status}): ${String(r2.stderr).slice(-200)}`}; }
const t2 = (f2.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null, st2 = t2?.statements ?? {};
const said2 = JSON.stringify({verdict: f2.verdict, dialect: t2?.dialect ?? null, cases: t2?.cases ?? null, reached: st2.reached ?? null, listed: st2.listed ?? null, missed: st2.missed ?? null, check: t2?.check ?? null}).slice(0, 500);
ok(!!t2 && t2.dialect === 'node:test' && st2.listed > 0 && st2.reached === st2.listed && t2.check?.passed === t2.cases && t2.check?.world === 0, `node's runner: the written test reaches every statement and passes under lean's runner model (${said2})`);
ok(!!t2 && /assert\.strictEqual\(\w+Calls\.length, 1\);\s+assert\.strictEqual\(\w+Calls\[0\]\.length, 1\);/.test(String(t2.text)), `node's runner: the recorder's call is asserted by its count and its number of arguments (${said2})`);
// (part 6, handed-instances-deep) fixtures/handed-instances/nested (a package that runs node's own runner): the object the unit
// builds and hands to its callback holds a second object with a function of its own (a registry's resolver), and a function
// another method of the class stored in the receiver. lean drives each of them; none is a function the test drives.
// With the functions read one level deep the nested one refuses every case that runs the method whole (3 of 9 statements).
{
  const statementsOf = (extra) => {
    const e = {...env, ...(extra ? {LEAN_BREAK: [env.LEAN_BREAK, extra].filter(Boolean).join(',')} : {})};
    const rr = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', path.join(here, 'fixtures', 'handed-instances', 'nested', 'candidate.ts'), '--unit', 'Api.runWith', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env: e, maxBuffer: 1 << 27});
    let g = null; try { g = JSON.parse(rr.stdout); } catch { g = {}; }
    return ((g.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null)?.statements ?? {};
  };
  const on = statementsOf(null), off = statementsOf('handed-instances-deep');
  ok(on.listed > 0 && on.reached === on.listed, `a function nested in the object the callback is handed: the written test reaches every statement (reached ${on.reached} of ${on.listed})`);
  ok(BREAK || (off.listed > 0 && off.reached < off.listed), `the same with the functions read one level deep: the nested function's drive refuses the case (reached ${off.reached} of ${off.listed})`);
}
// (part 7) the view itself, on a hand-made world: the spied callback's call holds the functions #0 and #2; lean drove #0, #2
// and, later, #3, whose one request is below the argument lean drew for drive #2 (a member of that argument shown as a
// function); #4 asks the world's own surface and stays.
{
  const { stubRunView } = await import('../exec/new-test.mjs');
  const world = { trace: [{ op: 'call', path: 'arg0#fn' }, { op: 'call', path: 'this.cache.release' }, { op: 'call', path: 'drive#2.arg0.indexOf' }, { op: 'call', path: 'this.cache.count' }],
    answers: [{ op: 'call', path: 'arg0#fn', args: [{ id: 1, onDispose: { $fn: '#0' }, toPath: { $fn: '#2' } }], ran: [], callback: true }, { op: 'call', path: 'this.cache.release', drive: 'drive#0' }, { op: 'list', path: 'drive#2.arg0', size: 2, drive: 'drive#4' }, { op: 'call', path: 'drive#2.arg0.indexOf', drive: 'drive#3' }, { op: 'call', path: 'this.cache.count', drive: 'drive#4' }],
    pending: [], driveSpans: [{ fn: '#0', n: 1 }, { fn: '#2', n: 0 }, { fn: '#3', n: 1 }, { fn: '#4', n: 1 }] };
  const drives = [{ $fn: '#0' }, { $fn: '#2' }, { $fn: '#3' }, { $fn: '#4' }];
  const prior = process.env.LEAN_BREAK; if (BREAK) process.env.LEAN_BREAK = [prior, 'handed-instances-deep'].filter(Boolean).join(',');
  const v = stubRunView({ world, drives, outcome: { returned: { $undefined: true } }, spies: new Set(['arg0#fn']) });
  if (BREAK) { if (prior === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = prior; }
  const aside = v ? [...v.aside].sort().join(',') : 'no view', kept = v ? v.drives.map((d) => d.$fn).join(',') : '', left = v ? v.world.answers.map((a) => a.path).join(' ') : '';
  ok(aside === '#0,#2,#3' && kept === '#4', `the view sets aside the drive whose every request lies on an argument of a set-aside drive (aside ${aside}, kept ${kept})`);
  ok(!!v && !/drive#2\./.test(left) && /this\.cache\.count/.test(left), `no request below a set-aside drive's argument stays; the kept drive's request stays (${left})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`handed-instances: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break handed-instances: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
