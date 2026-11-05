#!/usr/bin/env node
// The checks of lane w9dl (design/w9dl-entry-guard.md): a run-as-main guard is false under the repository's test runner,
// so the module loads as the runner loads it (exec/entry-guard.mjs). Each row names the mechanism it rests on, and under
// --break every row runs with that mechanism switched off and must turn red.
//   w9dl-entry-guard   the candidate-only path: sink.ts (vitest config) ends with `if (process.argv[1] &&
//                      fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) { await main(); }`: eventLine's
//                      cases are drawn, the proposed test is written and passes, new:environment names the guard (pair
//                      entry_guard_vitest); the pair path: a CommonJS module under jest guarded by `require.main ===
//                      module`, `!module.parent`, `module === require.main`: the row names the guards and the load asks
//                      nothing (no `argv` event in the witness record) (pair entry_guard_jest)
//   shapes             the closed list itself, in process (green mode only): each shape and a near miss of it, the
//                      rewrite keeping every position and line, nothing rewritten with no runner stated
//   node tests/w9dl-entry-guard.mjs           each check green
//   node tests/w9dl-entry-guard.mjs --break   each check once with its mechanism switched off: every one must be red
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.resolve(here, '..');
const pairs = path.join(here, 'pairs');
const brk = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9dl-'));
const envOf = (m) => { const env = { ...process.env }; if (m) env.LEAN_BREAK = m; else delete env.LEAN_BREAK; return env; };
const result = (out, r) => { try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return { verdict: `no result (exit ${r.status}): ${String(r.stderr).trim().split('\n').pop()}` }; } };
const laneB = (name, unit, m) => {
  const out = path.join(tmp, `${name}-${unit}-${m ?? 'on'}.json`), d = path.join(pairs, name);
  const r = spawnSync(process.execPath, [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.js'), '--candidate', path.join(d, 'candidate.js'), '--unit', unit, '--n', '30', '--no-project', '--out', out], { cwd: lean, env: envOf(m), encoding: 'utf8', maxBuffer: 1 << 26 });
  return result(out, r);
};
const newUnit = (name, file, unit, m) => {
  const out = path.join(tmp, `new-${name}-${unit}-${m ?? 'on'}.json`), d = path.join(pairs, name);
  const r = spawnSync(process.execPath, [path.join(lean, 'check.mjs'), '--candidate', path.join(d, file), '--unit', unit, '--n', '30', '--no-project', '--out', out], { cwd: lean, env: envOf(m), encoding: 'utf8', maxBuffer: 1 << 26 });
  return result(out, r);
};
const records = (v) => v.certificate?.newUnit?.records ?? [];

const checks = [
  ['w9dl-entry-guard', 'vitest, the argv-self guard: eventLine NEW, its cases drawn (no record refuses on `loading: get module:process.argv`), the proposed test written and passing, new:environment naming sink.ts:22', (m) => {
    const v = newUnit('entry_guard_vitest', 'sink.ts', 'eventLine', m);
    const env = records(v).find((r) => r.kind === 'new:environment')?.environment;
    const test = records(v).find((r) => r.kind === 'new:proposed-test');
    const refused = records(v).filter((r) => /loading: get module:process\.argv/.test(String(r.reason ?? '')));
    const ok = v.verdict === 'NEW' && !refused.length && !!test && test.check?.failed === 0 && test.check?.passed > 0 && (env?.entryGuards ?? []).some((g) => g.file === 'sink.ts' && g.line === 22 && g.shape === 'argv-self');
    return { ok, detail: `${v.verdict}; test ${test ? JSON.stringify(test.check) : 'none'}; refused at load ${refused.length}; guards ${JSON.stringify(env?.entryGuards ?? null)?.slice(0, 160)}` };
  }],
  ['w9dl-entry-guard', 'jest, the pair path: parseList WITNESS, the row naming require-main and module-parent on both sides, no `argv` read in the witness record (the load asked nothing)', (m) => {
    const v = laneB('entry_guard_jest', 'parseList', m);
    const row = v.bound?.environment?.[0] ?? null;
    const guards = row?.entryGuards ?? [];
    const argv = (JSON.stringify(v.witnesses?.[0]?.record ?? {}).match(/argv/g) ?? []).length;
    const ok = v.verdict === 'WITNESS' && row?.runner === 'jest' && ['parent.js', 'candidate.js'].every((f) => guards.some((g) => g.file === f && g.shape === 'require-main') && guards.some((g) => g.file === f && g.shape === 'module-parent')) && argv === 0;
    return { ok, detail: `${v.verdict}; runner ${row?.runner}; guards ${guards.length}; argv events ${argv}` };
  }],
];
let failed = 0;
for (const [m, what, fn] of checks) {
  const r = fn(brk ? m : null);
  const green = brk ? !r.ok : r.ok; // under --break each check must turn red
  if (!green) failed++;
  console.log(`${green ? 'ok  ' : 'FAIL'} [${m}${brk ? ' broken' : ''}] ${what}\n      ${r.detail}`);
}

// the shapes, in process (no mechanism to break: these rows run only in the green mode)
let shapes = 0;
if (!brk) {
  const { entryGuards, rewriteGuards, asRunnerReads } = await import('../exec/entry-guard.mjs');
  const rows = [ // [source, file, the shapes found (in order), why]
    ["if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {\n  await main();\n}", 'sink.mjs', ['argv-self'], 'the presence read joined by && is rewritten whole: nothing of argv is read'],
    ['if (require.main === module) main();', 'a.js', ['require-main'], ''],
    ['if (module !== require.main) lib();', 'a.js', ['require-main'], 'an inequality is true under the runner'],
    ['if (!module.parent) main();', 'a.js', ['module-parent'], ''],
    ['if (import.meta.main) main();', 'a.ts', ['import-meta'], ''],
    ['if (process.argv[1] === import.meta.filename) main();', 'a.ts', ['argv-self'], ''],
    ['const isMain = import.meta.url === pathToFileURL(process.argv[1]).href;\nif (isMain) main();', 'a.mjs', ['argv-self'], 'a guard held by a binding'],
    ['if (import.meta.url === `file://${process.argv[1]}`) main();', 'a.mjs', ['argv-self'], 'a template side'],
    ['if (path.resolve(process.argv[1]) === path.resolve(__filename)) main();', 'a.js', ['argv-self'], ''],
    ['if (import.meta.url.endsWith(process.argv[1])) main();', 'a.mjs', ['argv-self-call'], ''],
    ["if (process.argv[1].endsWith('sink.mjs')) main();", 'scripts/sink.mjs', ['argv-self-call'], "a literal naming the file's own base name"],
    ["if (typeof require !== 'undefined' && require.main === module) main();", 'a.js', ['require-main'], 'typeof of the roots joined by &&'],
    ['if (require.main === module && !process.env.CI) main();', 'a.js', ['require-main'], 'joined to another read: the shape alone'],
    ["if (process.argv.includes('--write')) main();", 'a.mjs', ['argv-flag'], 'the whole condition of a top-level if'],
    // near misses: no shape
    ["if (process.argv[1].endsWith('other.mjs')) main();", 'scripts/sink.mjs', [], "a literal naming another file is a repository's name, not the module's identity"],
    ["if (process.argv[1] === 'serve') main();", 'a.mjs', [], 'argv compared with a literal'],
    ["function f() { if (process.argv.includes('--write')) main(); }", 'a.mjs', [], 'a flag test inside a function is the function\'s behaviour'],
    ['if (require.main === other) main();', 'a.js', [], 'require.main compared with another module'],
    ['if (process.argv[2] === __filename) main();', 'a.js', [], 'argv[2] is not the entry'],
    ['if (module.parent) lib();', 'a.js', [], 'the positive read is not the idiom'],
  ];
  for (const [src, file, want, why] of rows) {
    const g = entryGuards(src, file), got = g.map((x) => x.shape);
    const out = rewriteGuards(src, g);
    const ok = JSON.stringify(got) === JSON.stringify(want) && out.length === src.length && out.split('\n').length === src.split('\n').length && (!g.length || !/argv|require\.main|import\.meta\.main|module\.parent/.test(g.map((x) => out.slice(x.start, x.end)).join('')));
    shapes++; if (!ok) failed++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} [shapes] ${JSON.stringify(src).slice(0, 90)} -> ${got.join(',') || 'none'}${why ? ` (${why})` : ''}`);
  }
  // no runner stated: the source as given (the program may really be the entry)
  const src = 'if (require.main === module) main();';
  const none = asRunnerReads(src, '/x/a.js', { runner: null }, null) === src, under = asRunnerReads(src, '/x/b.js', { runner: 'jest' }, null) !== src;
  shapes++; if (!(none && under)) failed++;
  console.log(`${none && under ? 'ok  ' : 'FAIL'} [shapes] no runner stated: unchanged (${none}); jest stated: rewritten (${under})`);
}
console.log(`w9dl: ${checks.length}${brk ? '' : ` + ${shapes} shape`} checks${brk ? ' under their breaks' : ''}, ${failed} failed`);
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
