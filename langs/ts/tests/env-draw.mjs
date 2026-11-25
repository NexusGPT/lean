#!/usr/bin/env node
// (lane m-envload, design/env-draw.md) a module whose load stops on an environment value is loaded again, on both sides, with
// a value lean draws of the form the module's own code asks for, and its units run. Entry point: exec/run.mjs runPair on the
// pairs env_draw_*. Counted per pair: the verdict, the words of the row, the record's `envDrawn`.
//   node tests/env-draw.mjs            green
//   node tests/env-draw.mjs --break    LEAN_BREAK=env-draw: nothing is drawn, as before (red on the pairs that draw)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'env-draw'].filter(Boolean).join(',');
const { runPair } = await import('../exec/run.mjs');
const pairs = path.join(path.dirname(fileURLToPath(import.meta.url)), 'pairs');
let checks = 0; const failed = [];
const ok = (c, message, row) => { checks++; if (!c) failed.push(message + '\n' + JSON.stringify(row ?? null)); };
const run = (name) => runPair({ parent: path.join(pairs, name, 'parent.ts'), candidate: path.join(pairs, name, 'candidate.ts'), unit: 'scaled', n: 5, seed: 1 });
// the forms the tool did not handle: the load stopped, the unit ran on nothing; now one value is drawn and the change shows
for (const [name, env, value] of [['env_draw_present', 'SECRET_KEY', 'drawn'], ['env_draw_number', 'PORT', '1'], ['env_draw_literal', 'MODE', 'alpha']]) {
  const r = await run(name);
  ok(r.verdict === 'WITNESS', `${name}: the change is found under the drawn value: WITNESS`, r);
  ok(r.record?.envDrawn?.draws?.[env] === value, `${name}: the record names ${env} drawn as ${JSON.stringify(value)}`, r);
  ok(new RegExp(`environment value drawn by lean: ${env}=${JSON.stringify(value)}`).test(r.reason ?? ''), `${name}: the reason says lean drew ${env}`, r);
  ok(!r.record?.loadEnded, `${name}: the load did not end: both sides loaded again`, r);
}
// the wrong-decision stand-in: the change shows only when MODE is `alpha`, the guard lists `omega` first, lean draws `omega`; the
// input search sets `alpha`, and the row says which value the witnessed input loaded under
{
  const r = await run('env_draw_literal_search');
  ok(r.verdict === 'WITNESS' && r.record?.envDrawn?.draws?.MODE === 'omega' && /witnessed input loaded under MODE="alpha", a value the input search set/.test(r.reason ?? ''), `env_draw_literal_search: WITNESS, MODE drawn omega, the witnessed input loaded under alpha`, r);
}
// a guard no candidate satisfies: nothing is drawn, the row is what it was (the load ended under lean's world, rule 6 of w9ep)
{
  const r = await run('env_draw_unsatisfied');
  ok(!r.record?.envDrawn && /the module's load ended under lean's world on both sides/.test(r.reason ?? ''), `env_draw_unsatisfied: no value satisfies the guard: the row is as before`, r);
}
// the control: no environment value read; its answer changes; nothing is drawn, the verdict stands
{
  const r = await run('env_draw_control');
  ok(r.verdict === 'WITNESS' && !r.record?.envDrawn && !/drawn by lean/.test(r.reason ?? ''), `env_draw_control: WITNESS with nothing drawn`, r);
}
// the three paths of a configuration (design/env-draw.md): its load ends on one side alone; on neither side; the unit's time ends before it
{
  const cfg = (name) => path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'env-draw', 'configs', name);
  const runCfg = (name, extra = {}) => runPair({ parent: path.join(cfg(name), 'parent.ts'), candidate: path.join(cfg(name), 'candidate.ts'), unit: 'scaled', n: 5, seed: 1, ...extra });
  { const r = await runCfg('one_side');
    ok(r.verdict === 'ASK' && /load failed/.test(r.reason ?? '') && /a difference of the two loads under the configuration MODE="b"/.test(r.reason ?? '') && r.envDrawn?.firstAssignment?.MODE === 'a', `config on one side alone: a difference of the two loads, naming the configuration`, r); }
  { const r = await runCfg('neither_side'), d = r.envDrawn;
    ok(/^PASS/.test(r.verdict ?? '') && d?.complete === true && d.notCompared?.length === 1 && d.notCompared[0].value === 'z' && /both sides/.test(d.notCompared[0].why) && /not compared: MODE="z"/.test(r.reason ?? '') && !/the row is open/.test(r.reason ?? ''), `config on neither side: named as not compared, the row is not opened by it`, r); }
  { const r = await runCfg('time_ends', { unitSeconds: 10, configStepMs: 4000 }), d = r.envDrawn;
    ok(/^PASS/.test(r.verdict ?? '') && d?.complete === false && d.configurations?.length === 2 && d.notCompared?.length === 2 && d.notCompared.every((x) => /the unit's time ended/.test(x.why)) && /the row is open: 2 of the 4 values/.test(r.reason ?? ''), `the unit's time ends before a configuration: the row is open and names the ones not compared`, r); }
}
// The seven distinct values form a partition. Only the seventh is beyond the cap.
function openSeven(row, ledger) {
  const skipped = ledger?.notCompared ?? [], compared = ledger?.configurations ?? [];
  const capped = skipped.filter(x => x.why === 'past the bound of 6 configurations');
  const timed = skipped.filter(x => x.why?.startsWith("the unit's time ended ("));
  const values = [...compared.map(x => x.draws.APP_MODE), ...skipped.map(x => x.value)].sort();
  return /^PASS/.test(row?.verdict ?? '') && row.coverage === 'failed:env-drawn-pass' &&
    ledger?.complete === false && values.join(',') === 'a,b,c,d,e,f,g' &&
    capped.length === 1 && capped[0].value === 'g' && timed.length + 1 === skipped.length &&
    skipped.every(x => x.name === 'APP_MODE' && row.reason?.includes(`${x.name}=${JSON.stringify(x.value)} (${x.why})`)) &&
    row.reason?.includes(`the row is open: ${skipped.length} of the 7 values the code compares`);
}

// the same forms through the pull-request driver (pr.mjs) on stand-in repositories: a NEW unit (its file added) and a CHANGED
// unit (its text changed, its answer reading what the load made). Each form's module stops at load when its variable is absent.
{
  const { FORMS } = await import('./fixtures/env-draw/standins.mjs');
  const here = path.dirname(fileURLToPath(import.meta.url)), pr = path.join(here, '..', 'pr.mjs');
  const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'env-draw-'));
  const git = (repo, ...a) => { const r = spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${a[0]}: ${r.stderr}`); };
  const commit = (repo, m) => { git(repo, 'add', '-A'); git(repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', m); };
  const rowOf = (form, kind, dep) => {
    const repo = path.join(tmp, `${form}.${kind}`); fs.mkdirSync(repo, { recursive: true }); git(repo, 'init', '-q');
    const put = (rel, text) => { const p = path.join(repo, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text); };
    put('package.json', JSON.stringify({ name: 'standin', private: true, scripts: { test: 'vitest run' }, devDependencies: { vitest: '^2.0.0' } })); put('.gitignore', 'node_modules\n'); put('src/other.ts', 'export const other = 1;\n');
    for (const [rel, mk] of Object.entries(FORMS[form].files)) if (kind === 'changed' || rel !== 'src/app.ts') put(rel, mk(2, dep));
    commit(repo, 'base');
    for (const [rel, mk] of Object.entries(FORMS[form].files)) put(rel, mk(kind === 'changed' ? 3 : 2, dep));
    commit(repo, 'head');
    const out = path.join(tmp, `${form}.${kind}.json`);
    const r = spawnSync(process.execPath, [pr, '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--no-project', '--fresh', '--json', out], { encoding: 'utf8', env: process.env, cwd: here, timeout: 600000 });
    let rows = []; try { const d = JSON.parse(fs.readFileSync(out, 'utf8')); rows = Array.isArray(d) ? d : d.rows ?? []; } catch { /* no rows: the checks say so */ }
    const row = rows.find((x) => x.unit === 'scaled');
    const test = ((row?.records ?? row?.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? {}).text ?? '';
    return { row, test };
  };
  const recordOf = (row, kind) => (row?.records ?? row?.certificate?.newUnit?.records ?? []).find((x) => x.kind === kind) ?? null;
  const SOURCE = { 'guard-present': 'simply present', 'parse-number': 'a number the module makes of it', 'parse-address': 'an address the module makes of it', 'literal-compare': 'a literal the module compares it with', 'config-other-module': 'simply present', 'helper-other-module': 'simply present', 'meta-guard': 'simply present', 'meta-number': 'a number the module makes of it', 'meta-literal': 'a literal the module compares it with', 'unrelated-comparisons': 'a literal the module compares it with', 'big-file-beside': 'simply present', 'pattern-alternation': 'an alternative of a pattern the module tests it with' };
  // Use the same module as the PR case. The time seam charges a fixed cost per
  // configuration and makes the exact cap and early time stop independently testable.
  const { coverageOf, askReason } = await import('../pr.mjs');
  const makeFile = (name, k) => {
    const file = path.join(tmp, name + '.ts');
    fs.writeFileSync(file, FORMS['seven-tied-literals'].files['src/app.ts'](k));
    return file;
  };
  const parent = makeFile('parent', 2), candidate = makeFile('candidate', 3);
  const originalBreak = process.env.LEAN_BREAK;
  try {
    for (const [unitSeconds, aimOff, expected] of [[30, false, 6], [10, false, 2], [10, true, 2]]) {
      process.env.LEAN_BREAK = [originalBreak, aimOff ? 'aim-floor' : ''].filter(Boolean).join(',');
      const b = await runPair({ parent, candidate, unit: 'scaled', n: 30, seed: 1,
        project: false, inProcess: true, configStepMs: 4000, unitSeconds });
      const result = { verdict: b.verdict, certificate: { lanes: { B: b } } };
      const row = { ...result, reason: askReason(result.certificate.lanes), coverage: coverageOf(result) };
      const ledger = b.record?.envDrawn;
      ok(openSeven(row, ledger) && ledger.configurations.length === expected &&
        ledger.notCompared.length === 7 - expected,
        `fixed budget: ${expected} compared, ${7 - expected} of 7 skipped, aim ${aimOff ? 'off' : 'on'}`, row);
    }
  } finally {
    if (originalBreak === undefined) delete process.env.LEAN_BREAK;
    else process.env.LEAN_BREAK = originalBreak;
  }
  for (const form of Object.keys(FORMS)) {
    const names = FORMS[form].names ?? (FORMS[form].name ? [FORMS[form].name] : []), name = names[0];
    if (FORMS[form].skipTest) continue; // the module unit's own path: read in out/modunit-*.log, no row of `scaled`
    if (FORMS[form].open) { // a guard by a pattern that is no plain alternation of literals: nothing is drawn, the row stays open
      const n = rowOf(form, 'new', false), c = rowOf(form, 'changed', true);
      ok(n.row?.verdict === 'ASK' && n.row?.coverage === 'failed:loader' && !recordOf(n.row, 'new:env-drawn'), `pr new ${form}: a pattern that is no alternation of literals stays open`, n.row);
      ok(!/drawn by lean/.test(c.row?.reason ?? '') && !(c.row?.certificate?.lanes?.B?.record?.envDrawn), `pr changed ${form}: nothing drawn`, c.row);
      continue;
    }
    if (FORMS[form].only !== 'changed') {
      const n = rowOf(form, 'new', false);
      if (name) {
        ok(n.row?.verdict === 'NEW' && n.row?.coverage === 'checked' && names.every((x) => new RegExp(`environment values? drawn by lean: .*${x}=`).test(n.row?.reason ?? '')), `pr new ${form}: NEW, checked, the row says lean drew ${names.join(' and ')}`, n.row);
        ok(names.every((x) => new RegExp(`process\\.env\\.${x} = `).test(n.test)), `pr new ${form}: the written test sets ${names.join(' and ')} before it loads the module`, n.row);
        const rec = recordOf(n.row, 'new:env-drawn');
        ok(names.every((x) => Array.isArray(rec?.loadedUnder?.[x]) && rec.loadedUnder[x].length === 1 && rec.loadedUnder[x][0] === rec.draws[x]) && (!SOURCE[form] || rec?.sources?.[name] === SOURCE[form]), `pr new ${form}: the record names the source (${SOURCE[form] ?? 'any'}) and the values the inputs loaded under`, n.row);
        if (form === 'big-file-beside') ok(rec?.forms?.filesSkipped === 1, `pr new ${form}: the file over the byte bound is not read for the forms and is counted`, n.row);
      } else ok(n.row?.verdict === 'NEW' && n.row?.reason === 'new file: no parent to compare with' && !recordOf(n.row, 'new:env-drawn'), `pr new ${form}: the control reads as before`, n.row);
    }
    if (FORMS[form].only === 'new') continue;
    const c = rowOf(form, 'changed', true);
    const crec = c.row?.certificate?.lanes?.B?.record?.envDrawn ?? null;
    if (crec) { const kept = recordOf(c.row, 'env-drawn'); ok(!!kept && JSON.stringify(kept.draws) === JSON.stringify(crec.draws) && /drawn by lean/.test(kept.claim ?? '') && !!kept.sources, `pr changed ${form}: the row's key records (the one key the checker in use keeps) holds the env-drawn entry with the draws, the sources and the claim`, c.row); }
    if (form === 'number-above-bound') ok(c.row?.verdict === 'WITNESS' && /found under the configuration APP_LIMIT="101"/.test(c.row?.reason ?? '') && crec?.firstAssignment?.APP_LIMIT === '1', `pr changed ${form}: the change that shows only above the bound the code tests is found under the configuration past it, after the first assignment passed`, c.row);
    else if (FORMS[form].pass === 'complete') ok(/^PASS/.test(c.row?.verdict ?? '') && c.row?.coverage === 'checked' && crec?.complete === true && (crec?.configurations ?? []).length === 2 && /environment configurations compared \(2\)/.test(c.row?.reason ?? ''), `pr changed ${form}: a pass under no configuration names the 2 it compared and is complete`, c.row);
    else if (FORMS[form].pass === 'open') ok(openSeven(c.row, crec), `pr changed ${form}: one cap skip, each extra time skip accounted for in the public reason`, c.row);
    else if (name && !['helper-other-module', 'parse-address'].includes(form)) {
      ok(c.row?.verdict === 'WITNESS' && names.every((x) => new RegExp(`environment values? drawn by lean: .*${x}=`).test(c.row?.reason ?? '')), `pr changed ${form}: WITNESS and the row says lean drew ${names.join(' and ')}`, c.row);
      ok(names.every((x) => Array.isArray(crec?.loadedUnder?.[x]) && crec.loadedUnder[x].length >= 1) && !!crec?.sources?.[name], `pr changed ${form}: the record names the source and the values the compared inputs loaded under`, c.row);
    } else ok(c.row?.verdict === 'WITNESS' && !/drawn by lean/.test(c.row?.reason ?? ''), `pr changed ${form}: WITNESS, nothing drawn by lean (the world's own draws, or no variable)`, c.row);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`env-draw: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break env-draw: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
