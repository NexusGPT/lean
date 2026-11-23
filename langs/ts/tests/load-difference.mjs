#!/usr/bin/env node
// (lane m-merge-lean, the lead's rulings of 23 Nov) the stated load difference: a module unit whose two sides' first
// loads differ by a module lean's WORLD answers (a stand-in package, a builtin's model) ends at once with a row of its own
// kind (kind load-difference, no input and no args, bound.statedDifference.where: one entry per such module), never a
// WITNESS and never a same. Sides that differ only by files of the tree loaded as code: no row, the draws run as before,
// and the record names those files (bound.loadedAlone). Equal sets change nothing. Entry point: exec/run.mjs runPair on
// the module unit of tests/fixtures/load-difference.
//   node tests/load-difference.mjs            green
//   node tests/load-difference.mjs --break    LEAN_BREAK=load-difference: the world-answered rows are not stated (red)
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'load-difference'].filter(Boolean).join(',');
const { runPair } = await import('../exec/run.mjs');
const fx = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'load-difference');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const run = (name) => runPair({ parent: path.join(fx, name, 'parent.ts'), candidate: path.join(fx, name, 'candidate.ts'), unit: '(module)', n: 20, seed: 1 });
const sd = (r) => r.bound?.statedDifference ?? null;
const shown = (r) => JSON.stringify({ verdict: r.verdict, kind: r.kind ?? null, reason: r.reason ?? null, statedDifference: sd(r), loadedAlone: r.bound?.loadedAlone ?? null, witnesses: (r.witnesses ?? []).length }).slice(0, 500);
const stated = (r, want, words) => r.verdict === 'ASK' && r.kind === 'load-difference' && sd(r)?.kind === 'load-difference'
  && JSON.stringify(sd(r).where) === JSON.stringify(want) && !(r.witnesses ?? []).length && r.reason === `module unit: ${words}`;
const none = (r) => !sd(r) && r.kind !== 'load-difference';
const cand = (module, line) => [{ field: 'load', line, module, loadedBy: { parent: false, candidate: true } }];
{ const r = await run('side-effect'); ok(stated(r, cand('stand-kit', 1), 'the candidate loads stand-kit, which the parent does not'), `a side-effect import of a package the candidate adds: a row (got ${shown(r)})`); }
{ const r = await run('dropped'); ok(stated(r, [{ field: 'load', line: 1, module: 'stand-kit', loadedBy: { parent: true, candidate: false } }], 'the parent loads stand-kit, which the candidate does not'), `the same import the candidate drops: the reverse row (got ${shown(r)})`); }
{ const r = await run('package-new'); ok(stated(r, cand('stand-kit', 1), 'the candidate loads stand-kit, which the parent does not'), `a named import of a package used only in new code, the parent loading it nowhere: a row (got ${shown(r)})`); }
{ const r = await run('code-effect'); ok(none(r) && r.verdict === 'WITNESS', `a side-effect import of a file of the tree with an effect at load: no row, a WITNESS from the draws (got ${shown(r)})`); }
{ const r = await run('code-quiet'); ok(none(r) && r.verdict === 'PASS-bounded' && JSON.stringify(r.bound?.loadedAlone) === JSON.stringify({ parent: [], candidate: ['fx.ts'] }), `the same with no effect: no row, PASS-bounded, the record names the file (got ${shown(r)})`); }
{ const r = await run('rebinding'); ok(none(r) && JSON.stringify(r.bound?.loadedAlone) === JSON.stringify({ parent: [], candidate: ['clean.ts'] }), `a local declaration replaced by an import of a file of the tree: no row, the record names the file (got ${shown(r)})`); }
{ const r = await run('through-other'); ok(none(r), `a named import of a package the parent loads through another file: no row (got ${shown(r)})`); }
for (const [name, what] of [['moved', 'an import moved while the parent loads the same file through another'], ['type-only', 'an `import type`'], ['type-position', 'an import used only as a type']]) {
  const r = await run(name);
  ok(none(r) && !r.bound?.loadedAlone, `${what}: equal load sets, no row and no record key (got ${shown(r)})`);
}
// the row pr.mjs writes (the entry point the checker reads): verdict ASK (the checker in use reads it as open), the row's
// own key statedDifference, and its coverage word stated:load-difference (the lead's word of 23 Nov), never checked
{
  const fs = await import('node:fs'), os = await import('node:os'), { spawnSync } = await import('node:child_process');
  const { prReport } = await import('../pr.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'load-difference-'));
  const git = (...a) => { const r = spawnSync('git', ['-C', tmp, ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
  try {
    git('init', '-q');
    fs.copyFileSync(path.join(fx, 'side-effect', 'parent.ts'), path.join(tmp, 'mod.ts')); git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
    fs.copyFileSync(path.join(fx, 'side-effect', 'candidate.ts'), path.join(tmp, 'mod.ts')); git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
    const rows = await prReport({ repo: tmp, base, head, project: false, n: 5, dafnySeconds: 1, fresh: true, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
    const r = rows.find((x) => x.file === 'mod.ts' && x.unit === '(module)');
    ok(r && r.verdict === 'ASK' && r.coverage === 'stated:load-difference' && r.statedDifference?.kind === 'load-difference' && r.statedDifference.where?.[0]?.module === 'stand-kit' && !r.witness, `pr.mjs's row: ASK, coverage stated:load-difference, its statedDifference, no witness (got ${JSON.stringify(r ? { verdict: r.verdict, coverage: r.coverage, statedDifference: r.statedDifference ?? null, witness: !!r.witness } : null)})`);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`load-difference: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break load-difference: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
