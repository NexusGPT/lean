#!/usr/bin/env node
// The w9ca checks: the per-PR readings a mutant side shares with its parent (design/w9ca-reading-store.md).
//   w9ca-typed-wanted   typed.mjs typedReading `wanted`: the typed reading decides only the files a row of the run reads
//                       (pr.mjs: a file holding a selected unit); every change's text still serves both sides' programs,
//                       so a decided file's reading is the one the whole reading gives it. Under the break every
//                       compared file is decided, as before.
//   w9ca-store-verify   reading-store.mjs: a stored reading (LEAN_READING_STORE=<dir>) is read back only when every
//                       question its build asked of the disk (a file read, a file or folder probed, a folder listed)
//                       gets the same answer now. Under the break a stored reading is read on its key alone, so a change
//                       to a file the PR does not touch (a const enum another file inlines, a module a resolution now
//                       finds first) is read stale.
// And, under no break: the same pair run twice with the store reads every stored reading (the typed reading, the
// directive errors) the second time, and both runs give rows, directive records and typed readings byte-equal to a run
// without the store.
//
//   node tests/w9ca-reading-store.mjs           each check green
//   node tests/w9ca-reading-store.mjs --break   each check once with its mechanism switched off: every one must be red
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const prTool = path.join(here, '..', 'pr.mjs');
const brk = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9ca-store-'));
const GIT_ENV = { ...process.env, LC_ALL: 'C', GIT_AUTHOR_NAME: 'lean', GIT_AUTHOR_EMAIL: 'lean@localhost', GIT_COMMITTER_NAME: 'lean', GIT_COMMITTER_EMAIL: 'lean@localhost', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
const git = (repo, args) => { const r = spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8', env: GIT_ENV }); if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr.trim()}`); return r.stdout.trim(); };
// the checker's row fields (instruments_lean.py ROW_KEYS): a certificate holds timings and the run's own paths
const ROW_KEYS = ['file', 'unit', 'lines', 'verdict', 'coverage', 'decision', 'reason', 'advice', 'caller', 'covered-by', 'omitFromReport', 'laneA', 'laneB', 'witness', 'witnesses', 'records', 'unreached'];

// The pair: a.ts gains a return annotation (its emit inlines c.ts's const enum and lib's), b.ts gains a type directive
// over a line whose annotation is erased; both are PASS-typed before any lane runs, so a run costs its readings alone.
// `reach`: c.ts, which the PR does not touch, holds another value on both sides. `probe`: src/lib.ts appears on both
// sides, which the import './lib' now resolves to before src/lib/index.ts.
function makeRepo(name, { reach = false, probe = false } = {}) {
  const repo = path.join(tmp, name);
  fs.mkdirSync(path.join(repo, 'src', 'lib'), { recursive: true });
  const put = (rel, text) => fs.writeFileSync(path.join(repo, rel), text);
  git(repo, ['init', '-q']);
  // the project's files are the two the PR changes: c.ts and lib are read through imports alone, so a change to them is
  // never in the reading's key (its project files), only in its trace
  put('tsconfig.json', JSON.stringify({ compilerOptions: { strict: true, target: 'ES2020', module: 'commonjs' }, files: ['src/a.ts', 'src/b.ts'] }));
  put('src/c.ts', `export const enum E { A = ${reach ? 2 : 1} }\n`);
  put('src/lib/index.ts', 'export const enum L { V = 10 }\n');
  if (probe) put('src/lib.ts', 'export const enum L { V = 30 }\n');
  const a = (annotated) => `import { E } from './c';\nimport { L } from './lib';\nexport function f(x: number)${annotated ? ': number' : ''} {\n  return x + E.A + L.V;\n}\n`;
  // (22 Nov) since 5298305e26 a file whose runtime text is equal is decided before any unit runs, so no typed reading is
  // made for it: b.ts's head also changes h at runtime, so b.ts is not equal at runtime and g's types unit needs the reading
  const b = (directive) => `export function g(s: string) {\n${directive ? '  // @ts-expect-error a length is no string\n  const n: string = s.length;\n' : '  const n = s.length;\n'}  return n;\n}\nexport function h(k: number): number {\n  return k ${directive ? '* 3' : '* 2'};\n}\n`;
  put('src/a.ts', a(false)); put('src/b.ts', b(false));
  git(repo, ['add', '-A']); git(repo, ['commit', '-qm', 'base']);
  put('src/a.ts', a(true)); put('src/b.ts', b(true));
  git(repo, ['commit', '-qam', 'head']);
  return repo;
}

// one pr.mjs run of HEAD~1 -> HEAD; `store`: the reading store's folder, or none
function prRun(repo, { store = null, units = null, m = null, tag }) {
  const out = path.join(tmp, `${path.basename(repo)}-${tag}`);
  fs.mkdirSync(out, { recursive: true });
  const env = { ...process.env, LC_ALL: 'C', LEAN_PHASE_CLOCK: '1' };
  delete env.LEAN_READING_STORE; delete env.LEAN_BREAK;
  if (store) env.LEAN_READING_STORE = store;
  if (m) env.LEAN_BREAK = m;
  const r = spawnSync(process.execPath, [prTool, '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--n', '5', '--dafny-seconds', '5', '--fresh',
    ...(units ? ['--units', units] : []), '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json'), '--out', path.join(out, 'report.md')],
  { encoding: 'utf8', env, maxBuffer: 1 << 26 });
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { /* none: the run failed */ }
  const md = fs.existsSync(path.join(out, 'report.md')) ? fs.readFileSync(path.join(out, 'report.md'), 'utf8') : null;
  const lines = (verb) => [...r.stderr.matchAll(new RegExp(`^lean store (\\S+) ${verb} `, 'gm'))].map((x) => x[1]);
  return { exit: r.status, stderr: r.stderr, report, md, hits: lines("hit"), misses: lines("miss"), writes: lines("write") };
}

// what a run says, as the checker reads it and with the typed reading each row carries: the rows' fields, the directive
// records, each row's certificate.typed (its seconds aside), and the report's text but for the run's own ledger path
const clean = (t) => t.replace(/\/[^\s"]*\/run-[A-Za-z0-9]+\/(?:sources\/|terminal\.json)/g, '<run>/').replace(/\.lean_(head|base)_\d+_/g, '.lean_$1_');
function said(run) {
  if (!run.report) return null;
  const rows = run.report.rows.map((x) => ({ ...Object.fromEntries(ROW_KEYS.filter((k) => k in x).map((k) => [k, x[k]])), typed: x.certificate?.typed ? { ...x.certificate.typed, ms: 0 } : null }));
  return clean(JSON.stringify({ rows, directives: run.report.directives ?? [], md: run.md.replace(/^Durable ledger: .*$/m, '') }));
}
const verdicts = (run) => run.report?.rows.filter((x) => x.unit !== '(change)' && !String(x.unit).startsWith('(edits')).map((x) => `${x.unit} ${x.verdict}`).join(', ') ?? `no report (exit ${run.exit}: ${run.stderr.trim().split('\n').slice(-2).join(' ')})`;

const base = makeRepo('pair'), reach = makeRepo('reach', { reach: true }), probe = makeRepo('probe', { probe: true });
const fresh = new Map(); // repo -> what a run without the store says
const freshOf = (repo) => { if (!fresh.has(repo)) fresh.set(repo, said(prRun(repo, { tag: 'fresh' }))); return fresh.get(repo); };

const checks = [
  [null, 'a pair run twice with the store: the second run reads the typed reading and the directive errors from it, and both say what a run without the store says', () => {
    const store = path.join(tmp, 'store-replay');
    const one = prRun(base, { store, tag: 'one' }), two = prRun(base, { store, tag: 'two' }), want = freshOf(base);
    const kinds = ['typed', 'directive-errors'];
    const wrote = kinds.every((k) => one.writes.includes(k)), read = kinds.every((k) => two.hits.includes(k)) && !two.misses.length && !two.writes.length;
    const same = !!want && said(one) === want && said(two) === want;
    return { ok: wrote && read && same && /f PASS-typed/.test(verdicts(two)) && /g PASS-typed/.test(verdicts(two)) && /h WITNESS/.test(verdicts(two)),
      detail: `first run wrote [${one.writes}], second hit [${two.hits}] missed [${two.misses}] wrote [${two.writes}]; ${same ? 'both byte-equal to the run without the store' : 'DIFFER from the run without the store'}; ${verdicts(two)}` };
  }],
  ['w9ca-store-verify', 'a file the PR does not touch changes (c.ts: the const enum a.ts inlines): the stored typed reading is not read, and the run says what a fresh run says', (m) => {
    const store = path.join(tmp, `store-reach-${m ?? 'on'}`);
    prRun(base, { store, m, tag: `seed-reach-${m ?? 'on'}` });
    const run = prRun(reach, { store, m, tag: `reach-${m ?? 'on'}` }), want = freshOf(reach);
    const same = !!want && said(run) === want;
    return { ok: same && !run.hits.includes('typed') && run.misses.includes('typed'), detail: `typed ${run.hits.includes('typed') ? 'HIT (stale)' : 'missed'}; ${same ? 'byte-equal to a fresh run' : 'DIFFERS from a fresh run'}` };
  }],
  ['w9ca-store-verify', 'a module the resolution now finds first (src/lib.ts beside src/lib/index.ts): the stored typed reading is not read, and the run says what a fresh run says', (m) => {
    const store = path.join(tmp, `store-probe-${m ?? 'on'}`);
    prRun(base, { store, m, tag: `seed-probe-${m ?? 'on'}` });
    const run = prRun(probe, { store, m, tag: `probe-${m ?? 'on'}` }), want = freshOf(probe);
    const same = !!want && said(run) === want;
    return { ok: same && !run.hits.includes('typed') && run.misses.includes('typed'), detail: `typed ${run.hits.includes('typed') ? 'HIT (stale)' : 'missed'}; ${same ? 'byte-equal to a fresh run' : 'DIFFERS from a fresh run'}` };
  }],
  ['w9ca-typed-wanted', 'a run of --units src/b.ts::g decides the typed reading of b.ts alone, and b.ts\'s reading is the whole run\'s', async (m) => {
    const { typedReading } = await import('../typed.mjs');
    const was = process.env.LEAN_BREAK;
    if (m) process.env.LEAN_BREAK = m; else delete process.env.LEAN_BREAK;
    try {
      const show = (ref, rel) => git(base, ['show', `${ref}:${rel}`]) + '\n';
      const changes = ['src/a.ts', 'src/b.ts'].map((rel) => ({ rel, parent: show('HEAD~1', rel), head: show('HEAD', rel), units: [rel === 'src/a.ts' ? 'f' : 'g'] }));
      const whole = typedReading({ root: base, project: true, changes });
      const one = typedReading({ root: base, project: true, changes, wanted: new Set(['src/b.ts']) });
      const strip = (v) => v && JSON.stringify({ ...v, ms: 0 });
      const ok = [...one.keys()].join() === 'src/b.ts' && strip(one.get('src/b.ts')) === strip(whole.get('src/b.ts')) && whole.size === 2;
      const run = prRun(base, { units: 'src/b.ts::g', m, tag: `units-${m ?? 'on'}` });
      const g = run.report?.rows.find((x) => x.unit === 'g');
      return { ok: ok && g?.verdict === 'PASS-typed', detail: `decided [${[...one.keys()]}] of [${[...whole.keys()]}]; b.ts ${strip(one.get('src/b.ts')) === strip(whole.get('src/b.ts')) ? 'equal to' : 'DIFFERS from'} the whole reading's; pr.mjs --units: g ${g?.verdict}` };
    } finally { if (was === undefined) delete process.env.LEAN_BREAK; else process.env.LEAN_BREAK = was; }
  }],
];

let red = 0, ran = 0;
for (const [mechanism, what, run] of checks) {
  if (brk && !mechanism) continue;
  ran++;
  let r;
  try { r = await run(brk ? mechanism : null); } catch (e) { r = { ok: false, threw: true, detail: `threw ${String(e.stack ?? e).split('\n').slice(0, 3).join(' ')}` }; }
  const pass = !r.threw && (brk ? !r.ok : r.ok); // a check that throws is red under a break for no mechanism's sake: it fails
  if (!pass) red++;
  console.log(`| ${mechanism ?? '(no break)'} | ${what} | ${brk ? `LEAN_BREAK=${mechanism}: ` : ''}${r.detail} | ${pass ? (brk ? 'RED as it must be' : 'PASS') : 'FAIL'} |`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9ca-reading-store${brk ? ' --break' : ''}: ${ran} checks, ${red} failed`);
process.exit(red ? 1 : 0);
