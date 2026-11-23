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
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const run = (name) => runPair({ parent: path.join(pairs, name, 'parent.ts'), candidate: path.join(pairs, name, 'candidate.ts'), unit: 'scaled', n: 5, seed: 1 });
const shown = (r) => JSON.stringify({ verdict: r.verdict, reason: r.reason ?? null, envDrawn: r.record?.envDrawn ?? null }).slice(0, 500);
// the forms the tool did not handle: the load stopped, the unit ran on nothing; now one value is drawn and the change shows
for (const [name, env, value] of [['env_draw_present', 'SECRET_KEY', 'drawn'], ['env_draw_number', 'PORT', '1'], ['env_draw_literal', 'MODE', 'alpha']]) {
  const r = await run(name);
  ok(r.verdict === 'WITNESS', `${name}: the change is found under the drawn value: WITNESS (got ${shown(r)})`);
  ok(r.record?.envDrawn?.draws?.[env] === value, `${name}: the record names ${env} drawn as ${JSON.stringify(value)} (got ${shown(r)})`);
  ok(new RegExp(`environment value drawn by lean: ${env}=${JSON.stringify(value)}`).test(r.reason ?? ''), `${name}: the reason says lean drew ${env} (got ${shown(r)})`);
  ok(!r.record?.loadEnded, `${name}: the load did not end: both sides loaded again (got ${shown(r)})`);
}
// the wrong-decision stand-in: the change shows only when MODE is `alpha`, the guard lists `omega` first, lean draws `omega`; the
// input search sets `alpha`, and the row says which value the witnessed input loaded under
{
  const r = await run('env_draw_literal_search');
  ok(r.verdict === 'WITNESS' && r.record?.envDrawn?.draws?.MODE === 'omega' && /witnessed input loaded under MODE="alpha", a value the input search set/.test(r.reason ?? ''), `env_draw_literal_search: WITNESS, MODE drawn omega, the witnessed input loaded under alpha (got ${shown(r)})`);
}
// a guard no candidate satisfies: nothing is drawn, the row is what it was (the load ended under lean's world, rule 6 of w9ep)
{
  const r = await run('env_draw_unsatisfied');
  ok(!r.record?.envDrawn && /the module's load ended under lean's world on both sides/.test(r.reason ?? ''), `env_draw_unsatisfied: no value satisfies the guard: the row is as before (got ${shown(r)})`);
}
// the control: no environment value read; its answer changes; nothing is drawn, the verdict stands
{
  const r = await run('env_draw_control');
  ok(r.verdict === 'WITNESS' && !r.record?.envDrawn && !/drawn by lean/.test(r.reason ?? ''), `env_draw_control: WITNESS with nothing drawn (got ${shown(r)})`);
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
    return { row, test, status: r.status, text: JSON.stringify({ verdict: row?.verdict ?? null, coverage: row?.coverage ?? null, reason: String(row?.reason ?? '').slice(0, 160) }) };
  };
  for (const form of Object.keys(FORMS)) {
    const name = FORMS[form].name;
    const n = rowOf(form, 'new', false);
    if (name) {
      ok(n.row?.verdict === 'NEW' && n.row?.coverage === 'checked' && new RegExp(`environment value drawn by lean: ${name}=`).test(n.row?.reason ?? ''), `pr new ${form}: NEW, checked, the row says lean drew ${name} (got ${n.text})`);
      ok(new RegExp(`process\\.env\\.${name} = `).test(n.test), `pr new ${form}: the written test sets ${name} before it loads the module (got ${JSON.stringify(n.test.slice(0, 200))})`);
    } else ok(n.row?.verdict === 'NEW' && n.row?.reason === 'new file: no parent to compare with', `pr new ${form}: the control reads as before (got ${n.text})`);
    const c = rowOf(form, 'changed', true);
    if (name && !['helper-other-module', 'parse-address'].includes(form)) ok(c.row?.verdict === 'WITNESS' && new RegExp(`environment value drawn by lean: ${name}=`).test(c.row?.reason ?? ''), `pr changed ${form}: WITNESS and the row says lean drew ${name} (got ${c.text})`);
    else ok(c.row?.verdict === 'WITNESS' && !/drawn by lean/.test(c.row?.reason ?? ''), `pr changed ${form}: WITNESS, nothing drawn by lean (the world's own draws, or no variable) (got ${c.text})`);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`env-draw: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break env-draw: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
