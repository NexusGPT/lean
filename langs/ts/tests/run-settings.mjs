#!/usr/bin/env node
// tests/run-settings.mjs (m-hard-ask, design/run-settings.md): the run says its settings, read once at the process start, and
// a row made under a test-only name (or an open host realm) carries settingsMark. Counted:
//   1. pr.mjs (tests/pr-pair.mjs, the fixture clock-cuts-injected/agree) under LEAN_TEST_CLOCK_CUT=both:5:call: report.json
//      `settings` names it under testOnly, LEAN_NET under switches, hostRealmClosed true; every row's settingsMark.testOnly
//      names it
//   2. the same with no test-only name: settings.testOnly empty, no row carries settingsMark
//   3. check.mjs (as an entry) under the same name: its output's settings.testOnly names it and settingsMark.testOnly too;
//      with none: no settingsMark
//   4. lane B run in THIS process (runPair inProcess; this test's own process is open): the result says hostRealmOpen
//   5. the row kinds (fixtures/run-settings/kinds): under the name every row is marked, with none no row is
//   6. every test-only name of exec/env-names.json is classed (changesVerdict: yes or no); each name classed "no", present
//      alone in a process, is neither in the record's testOnly nor in the row mark (settingsMark), and each classed "yes"
//      is in both (the repair of 22 Nov, tests/break-trace.mjs: a trace must not change a row)
// `node tests/run-settings.mjs` passes; `--break` (LEAN_BREAK=run-settings) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
const BREAK = process.argv.includes('--break');
const brk = [process.env.LEAN_BREAK, BREAK ? 'run-settings' : null].filter(Boolean).join(',');
if (BREAK) process.env.LEAN_BREAK = brk;
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'run-settings-'));
let bad = 0, n = 0, seq = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const NAME = 'LEAN_TEST_CLOCK_CUT';
async function report(cut) {
  const own = path.join(tmp, `pr-${++seq}`); fs.mkdirSync(own, { recursive: true });
  await prPair(path.join(here, 'fixtures', 'clock-cuts-injected', 'agree'), { tmp: own, env: { LEAN_W1F_KEEP: '1', LEAN_NET: 'deny', [NAME]: cut ?? '', ...(brk ? { LEAN_BREAK: brk } : {}) } });
  const rep = fs.readdirSync(own).map((d) => path.join(own, d, 'report.json')).find((f) => fs.existsSync(f));
  return rep ? JSON.parse(fs.readFileSync(rep, 'utf8')) : null;
}
{ const r = await report('both:5:call'), s = r?.settings, rows = r?.rows ?? [];
  check(!!s && s.testOnly?.[NAME] === 'both:5:call' && s.switches?.LEAN_NET === 'deny' && s.hostRealmClosed === true, `1. pr under ${NAME}: settings ${JSON.stringify(s ?? null).slice(0, 220)}`);
  check(rows.length > 0 && rows.every((x) => (x.settingsMark?.testOnly ?? []).includes(NAME)), `1. pr under ${NAME}: ${rows.filter((x) => (x.settingsMark?.testOnly ?? []).includes(NAME)).length} of ${rows.length} row(s) carry the mark`); }
{ const r = await report(null), s = r?.settings, rows = r?.rows ?? [];
  check(!!s && Object.keys(s.testOnly ?? { x: 1 }).length === 0 && rows.length > 0 && rows.every((x) => !x.settingsMark), `2. pr with no test-only name: testOnly ${JSON.stringify(s?.testOnly ?? null)}, ${rows.filter((x) => x.settingsMark).length} of ${rows.length} row(s) marked`); }
// 5. every row kind under a test-only name (fixtures/run-settings/kinds: a checked function, a module unit, an added file's new
//    unit and module unit, a ledger row of a comment edit): each row carries settingsMark; with no test-only name none does
async function kinds(cut) {
  const own = path.join(tmp, `kinds-${++seq}`); fs.mkdirSync(own, { recursive: true });
  await prPair(path.join(here, 'fixtures', 'run-settings', 'kinds'), { tmp: own, env: { LEAN_W1F_KEEP: '1', LEAN_NET: 'deny', [NAME]: cut ?? '', ...(brk ? { LEAN_BREAK: brk } : {}) } });
  const rep = fs.readdirSync(own).map((d) => path.join(own, d, 'report.json')).find((f) => fs.existsSync(f));
  return rep ? JSON.parse(fs.readFileSync(rep, 'utf8')).rows ?? [] : [];
}
{ const rows = await kinds('both:5:call'), kindOf = (x) => x.unit === '(module)' ? (x.verdict === 'NEW' ? 'new module unit' : 'module unit') : String(x.coverage ?? '').startsWith('unassigned:') ? 'ledger row' : x.verdict === 'NEW' || x.file === 'a.ts' ? 'new unit' : 'function';
  const ks = [...new Set(rows.map(kindOf))].sort(), unmarked = rows.filter((x) => !(x.settingsMark?.testOnly ?? []).includes(NAME));
  check(rows.length >= 5 && ks.length >= 5 && unmarked.length === 0, `5. every row kind under ${NAME}: ${rows.length - unmarked.length} of ${rows.length} rows marked, kinds ${ks.join(', ')}${unmarked.length ? '; unmarked: ' + unmarked.map((x) => `${x.file} ${x.unit}`).join(', ') : ''}`);
  const none = await kinds(null);
  check(none.length >= 5 && none.every((x) => !x.settingsMark), `5. with no test-only name: ${none.filter((x) => x.settingsMark).length} of ${none.length} rows marked`); }
const P = path.join(here, 'fixtures', 'host-closed', 'victim');
const checkRun = (cut) => {
  const out = path.join(tmp, `check-${++seq}.json`);
  const env = { ...process.env, LEAN_NET: 'deny', ...(cut ? { [NAME]: cut } : {}) }; if (!cut) delete env[NAME];
  spawnSync(process.execPath, [path.join(ts, 'check.mjs'), '--parent', path.join(P, 'parent.ts'), '--candidate', path.join(P, 'candidate.ts'), '--unit', 'rate', '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env, cwd: ts });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
{ const a = checkRun('both:5:call'), b = checkRun(null);
  check(a?.settings?.testOnly?.[NAME] === 'both:5:call' && (a?.settingsMark?.testOnly ?? []).includes(NAME) && !!b?.settings && !b?.settingsMark, `3. check.mjs: under ${NAME} mark ${JSON.stringify(a?.settingsMark ?? null)}; with none mark ${JSON.stringify(b?.settingsMark ?? null)}, settings ${b?.settings ? 'named' : 'absent'}`); }
{ const { runPair } = await import('../exec/run.mjs');
  const r = await runPair({ inProcess: true, parent: path.join(P, 'parent.ts'), candidate: path.join(P, 'candidate.ts'), unit: 'rate', n: 5, seed: 1, project: false });
  check(r?.hostRealmOpen === true && r?.bound?.hostRealmOpen === true, `4. a unit run in this open process: hostRealmOpen ${r?.hostRealmOpen}, on its bound ${r?.bound?.hostRealmOpen}`); }
{ const names = JSON.parse(fs.readFileSync(path.join(ts, 'exec', 'env-names.json'), 'utf8')).names;
  const testOnly = Object.entries(names).filter(([, v]) => v.class === 'testOnly'), unclassed = testOnly.filter(([, v]) => typeof v.changesVerdict !== 'boolean').map(([k]) => k);
  const probe = `const m = await import(${JSON.stringify(new URL('../exec/run-settings.mjs', import.meta.url).href)}); console.log(JSON.stringify({ rec: Object.keys(m.RUN_SETTINGS.testOnly), mark: m.settingsMark()?.testOnly ?? [] }));`;
  const wrong = [];
  for (const [k, v] of testOnly) {
    const env = { ...process.env }; for (const [j] of testOnly) delete env[j]; env[k] = path.join(tmp, `value-${k}`); // a path in the test's own folder: a name whose value is a file to write (a trace) writes there if (brk) env.LEAN_BREAK = brk;
    const r = spawnSync(process.execPath, ['--disallow-code-generation-from-strings', '--input-type=module', '-e', probe], { encoding: 'utf8', env, cwd: tmp });
    let d = null; try { d = JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { d = null; }
    const inRec = !!d?.rec.includes(k), inMark = !!d?.mark.includes(k);
    if (!d || (v.changesVerdict ? !(inRec && inMark) : (inRec || inMark))) wrong.push(`${k} (${v.changesVerdict ? 'yes' : 'no'}: record ${inRec}, mark ${inMark})`);
  }
  check(testOnly.length > 0 && unclassed.length === 0 && wrong.length === 0, `6. ${testOnly.length} test-only names, ${testOnly.filter(([, v]) => v.changesVerdict === false).length} classed no, unclassed ${unclassed.length}; wrong ${wrong.length}${wrong.length ? ': ' + wrong.slice(0, 4).join('; ') : ''}`); }
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `run-settings: ${bad} of ${n} check(s) failed` : `run-settings: ${n} checks pass`);
process.exit(bad ? 1 : 0);
