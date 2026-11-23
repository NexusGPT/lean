#!/usr/bin/env node
// (lane m-merge-lean, the lead's rulings of 23 Nov) the stated load difference. The draws run as before; a same of any
// class whose two sides' first loads differ by a module lean's WORLD answers (a stand-in package, a builtin's model, a
// relative request the world answers, keyed by its resolved path) becomes verdict ASK, kind load-difference,
// bound.statedDifference { kind, where: one entry per such module }, no input, no args, no witness. Any other result
// stands, the entries as a note (bound.loadedWorldAlone). Files of the tree one side alone loads as code: bound.loadedAlone.
// Entry point: exec/run.mjs runPair on the module unit of tests/fixtures/load-difference, and pr.mjs's row.
//   node tests/load-difference.mjs            green
//   node tests/load-difference.mjs --break    LEAN_BREAK=load-difference: no stated difference, no note (red)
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
const shown = (r) => JSON.stringify({ verdict: r.verdict, kind: r.kind ?? null, reason: r.reason ?? null, statedDifference: sd(r), loadedWorldAlone: r.bound?.loadedWorldAlone ?? null, loadedAlone: r.bound?.loadedAlone ?? null, witnesses: (r.witnesses ?? []).length }).slice(0, 600);
const entry = (module, line, cand = true) => ({ field: 'load', line, module, loadedBy: { parent: !cand, candidate: cand } });
const stated = (r, want, words) => r.verdict === 'ASK' && r.kind === 'load-difference' && sd(r)?.kind === 'load-difference'
  && JSON.stringify(sd(r).where) === JSON.stringify(want) && !(r.witnesses ?? []).length && r.reason === `module unit: ${words}` && !r.bound?.loadedWorldAlone;
const none = (r) => !sd(r) && r.kind !== 'load-difference';
const noted = (r, want) => none(r) && JSON.stringify(r.bound?.loadedWorldAlone) === JSON.stringify(want);
// the false same: the row
{ const r = await run('side-effect'); ok(stated(r, [entry('stand-kit', 1)], 'the candidate loads stand-kit, which the parent does not'), `(e) a side-effect import of a package the candidate adds: the row (got ${shown(r)})`); }
{ const r = await run('dropped'); ok(stated(r, [entry('stand-kit', 1, false)], 'the parent loads stand-kit, which the candidate does not'), `(e) the same import dropped: the reverse row (got ${shown(r)})`); }
{ const r = await run('two-modules'); ok(stated(r, [entry('stand-kit', 1), entry('stand-other', 2)], 'the candidate loads stand-kit, which the parent does not; the candidate loads stand-other, which the parent does not'), `two packages added: one entry each (got ${shown(r)})`); }
{ const r = await run('null-line'); ok(stated(r, [entry('stand-kit', null)], 'the candidate loads stand-kit, which the parent does not'), `a require written so no import line is found: the entry's line is null (got ${shown(r)})`); }
{ const r = await run('asset-new'); ok(stated(r, [entry('x.css', 1)], 'the candidate loads x.css, which the parent does not'), `an asset import added: the row, its module the resolved path (got ${shown(r)})`); }
// any other result stands, the note beside it
{ const r = await run('package-new'); ok(r.verdict === 'WITNESS' && noted(r, [entry('stand-kit', 1)]), `(a) a named import of a package used only in new code: WITNESS, the note (got ${shown(r)})`); }
{ const r = await run('costly'); ok(r.verdict === 'WITNESS' && noted(r, [entry('stand-kit', 1)]), `(b) the same with a costly top level: WITNESS from the draws (got ${shown(r)})`); }
{ const r = await run('value-too'); ok(r.verdict === 'WITNESS' && noted(r, [entry('stand-kit', 1)]) && (r.witnesses ?? []).length > 0, `(c) a side-effect import and a changed exported value: WITNESS on the value (got ${shown(r)})`); }
// case (d) (the lead's word, 23 Nov): a file of the tree one side could not load is not a stated difference: an open
// loader result (kind load, coverage failed:loader) when the result was a same; any other result stands, noted
const run2 = (name) => runPair({ parent: path.join(fx, name, 'parent', 'mod.ts'), candidate: path.join(fx, name, 'candidate', 'mod.ts'), unit: '(module)', n: 20, seed: 1 });
const loaderOpen = (r, words) => r.verdict === 'ASK' && r.kind === 'load' && !sd(r) && r.reason === `module unit: ${words}: the two sides were not compared` && Array.isArray(r.bound?.unloadedOneSide);
{ const r = await run('bad-first'); ok(loaderOpen(r, "bad.ts does not load in lean's world on the candidate (answered by a stand-in), and the parent does not request it") && ![...(r.bound?.loadedWorldAlone ?? [])].some((w) => w.module === 'stand-kit'), `(d) the candidate's added file throws at its load: the open loader result, never a stated difference (got ${shown(r)})`); }
{ const r = await run2('split-dep'); ok(loaderOpen(r, "dep.ts loads on the parent and does not load in lean's world on the candidate (answered by a stand-in)"), `(d) a file the parent loads as code and the candidate cannot load: the open loader result (got ${shown(r)})`); }
{ const r = await run2('split-dep-value'); ok(r.verdict === 'WITNESS' && !sd(r) && JSON.stringify(r.bound?.unloadedOneSide) === JSON.stringify([{ file: 'dep.ts', unloadedOn: 'candidate', parent: 'loads' }]), `(d) the same with a changed exported value: the WITNESS stands, noted (got ${shown(r)} ${JSON.stringify(r.bound?.unloadedOneSide ?? null)})`); }
{ const r = await run('unloaded-both'); ok(r.verdict === 'WITNESS' && none(r) && !r.bound?.unloadedOneSide && !r.bound?.loadedWorldAlone, `a file unloaded on both sides: no difference, the result as before (got ${shown(r)})`); }
// files of the tree loaded as code: no row
{ const r = await run('code-effect'); ok(none(r) && r.verdict === 'WITNESS', `a side-effect import of a file of the tree with an effect at load: no row, a WITNESS (got ${shown(r)})`); }
{ const r = await run('code-quiet'); ok(none(r) && r.verdict === 'PASS-bounded' && JSON.stringify(r.bound?.loadedAlone) === JSON.stringify({ parent: [], candidate: ['fx.ts'] }), `the same with no effect: PASS-bounded, loadedAlone names the file (got ${shown(r)})`); }
{ const r = await run('rebinding'); ok(none(r) && JSON.stringify(r.bound?.loadedAlone) === JSON.stringify({ parent: [], candidate: ['clean.ts'] }), `a local declaration replaced by an import of a file of the tree: no row, loadedAlone (got ${shown(r)})`); }
// equal world-answered sets: no row, no note
{ const r = await run('asset-moved'); ok(none(r) && !r.bound?.loadedWorldAlone, `an asset import moved between two files of different folders: no row, no note (got ${shown(r)})`); }
{ const r = await run('through-other'); ok(none(r) && !r.bound?.loadedWorldAlone, `a package the parent loads through another file: no row (got ${shown(r)})`); }
for (const [name, what] of [['moved', 'an import moved'], ['type-only', 'an `import type`'], ['type-position', 'an import used only as a type']]) {
  const r = await run(name);
  ok(none(r) && !r.bound?.loadedAlone && !r.bound?.loadedWorldAlone, `${what}: equal load sets, no row and no key (got ${shown(r)})`);
}
// the row pr.mjs writes: ASK, coverage stated:load-difference, statedDifference only on a row whose verdict it is
{
  const fs = await import('node:fs'), os = await import('node:os'), { spawnSync } = await import('node:child_process');
  const { prReport } = await import('../pr.mjs');
  const repoOf = async (name) => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'load-difference-'));
    const git = (...a) => { const r = spawnSync('git', ['-C', tmp, ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) throw new Error(r.stderr); return r.stdout.trim(); };
    git('init', '-q');
    for (const f of fs.readdirSync(path.join(fx, name))) if (!/^(parent|candidate)\.ts$/.test(f) && fs.statSync(path.join(fx, name, f)).isFile()) fs.copyFileSync(path.join(fx, name, f), path.join(tmp, f)); // the fixture's other files, on both sides
    fs.copyFileSync(path.join(fx, name, 'parent.ts'), path.join(tmp, 'mod.ts')); git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
    fs.copyFileSync(path.join(fx, name, 'candidate.ts'), path.join(tmp, 'mod.ts')); git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
    try { const rows = await prReport({ repo: tmp, base, head, project: false, n: 5, dafnySeconds: 1, fresh: true, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') }); return rows.find((x) => x.file === 'mod.ts' && x.unit === '(module)'); }
    finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  };
  const a = await repoOf('side-effect');
  ok(a && a.verdict === 'ASK' && a.coverage === 'stated:load-difference' && a.statedDifference?.kind === 'load-difference' && a.statedDifference.where?.[0]?.module === 'stand-kit' && !a.witness, `pr.mjs's row of the false same: ASK, stated:load-difference, its statedDifference (got ${JSON.stringify(a ? { verdict: a.verdict, coverage: a.coverage, statedDifference: a.statedDifference ?? null } : null)})`);
  const c = await repoOf('bad-first');
  ok(c && c.verdict === 'ASK' && c.coverage === 'failed:loader' && !c.statedDifference, `pr.mjs's row of case (d): ASK, failed:loader, no statedDifference (got ${JSON.stringify(c ? { verdict: c.verdict, coverage: c.coverage, statedDifference: c.statedDifference ?? null, reason: String(c.reason).slice(0, 160) } : null)})`);
  const b = await repoOf('value-too');
  ok(b && b.verdict === 'WITNESS' && !b.statedDifference, `pr.mjs's row of a WITNESS: no statedDifference on it (got ${JSON.stringify(b ? { verdict: b.verdict, statedDifference: b.statedDifference ?? null } : null)})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`load-difference: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break load-difference: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
