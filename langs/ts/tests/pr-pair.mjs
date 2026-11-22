// A pair read as a pull request (design/w1f-module-units.md): expect.json's `pr` names the rows pr.mjs must give and
// the directive records it must list when the pair's parent and candidate are two commits of one repository.
//
// The pair's files: `parent.<ext>` and `candidate.<ext>` are `index.<ext>` on their side; `<name>.parent.<ext>` and
// `<name>.candidate.<ext>` are `<name>.<ext>` on theirs (a file present on one side only is added or deleted); every
// other file but expect.json is on both. `pr.project` names the pair's tsconfig (copied with the rest; pr.mjs finds it),
// else the run is --no-project.
//
//   pr: { project?, rows: [{ file, unit, verdict?, notVerdict?, coverage?, reason?, coveredBy? (the row's covered-by, null for none), sites?, siteLines?, siteHunks?, pairHunks?, causeHunks?, leadLine?, siteReach?, sides?, records?, reach? }], absent: [{ file, unit }],
//         directives: [{ file, directive, change, line?, suppresses?: [code], exposes?: [code] }] (exactly these),
//         unassigned: false (no row of the ledger is unassigned:*, an inert comment row excepted),
//         artifacts: [{ file, coverage }] (the run's artifact:<kind> rows are exactly these, by file and coverage),
//         units: [{ units: 'index.ts::f,g', rows, absent }] (each a second run of pr.mjs with --units, its rows and absences),
//         args: ['--unit-budget', '1'] (pr.mjs options of the pair's first run) }
//
// `sites: n` (design/w7a-lean-witnesses.md): the row's `witnesses` holds n entries at n different candidate lines, and
// its `witness` is the first of them (the record aside). `siteLines: [l]` (design/w8n-all-sites.md): each listed
// candidate line is the line of one of the row's `witnesses` (two fields may differ at one line, so lines may repeat).
// `leadLine: l` (design/w9i-reach.md): the row's `witness`, the one lane B leads with, is at candidate line l;
// `siteReach: ['candidate l']`: one of the row's `witnesses` has `where.reach` (the changed statements it completed
// first) holding each. `sides: { field, command?, parent, candidate }` (design/hs-witness-sides.md): one of the row's
// witnesses at that field names both sides in its `where`, each side's JSON holding the text given and within exec/run.mjs
// SIDE_LIMIT, and no side lane B read off the observations (`where.at`) is longer.
//
// prPair(dir, { tmp, env }) -> [{ check, ok, detail }]; tests/run.mjs adds them to the pair's rows, and
// tests/w1f-module-units.mjs runs them under each --break.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { spawnCollect } from './pool.mjs';
import { SIDE_LIMIT } from '../exec/run.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const prTool = path.join(here, '../pr.mjs');
const GIT_ENV = { ...process.env, LC_ALL: 'C', GIT_AUTHOR_NAME: 'lean', GIT_AUTHOR_EMAIL: 'lean@localhost', GIT_COMMITTER_NAME: 'lean', GIT_COMMITTER_EMAIL: 'lean@localhost', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
const git = (repo, args) => { const r = spawnSync('git', ['-C', repo, ...args], { encoding: 'utf8', env: GIT_ENV }); if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr.trim()}`); return r.stdout.trim(); };

// the pair's files on one side: target name -> source path. A folder of the pair is a folder of both sides, its files
// named as the pair's own are (lane da-file-kind: `src/config/config.parent.ts` is `src/config/config.ts` on the parent);
// `<name>.parent.<ext>` names a side's file of any extension (a JSON file's two sides too).
export function sideFiles(dir, side, rel = '') {
  const out = new Map();
  for (const f of fs.readdirSync(dir).sort()) {
    if (!rel && f === 'expect.json') continue;
    if (fs.statSync(path.join(dir, f)).isDirectory()) { for (const [to, from] of sideFiles(path.join(dir, f), side, path.join(rel, f))) out.set(to, from); continue; }
    if (!fs.statSync(path.join(dir, f)).isFile()) continue;
    const main = f.match(/^(parent|candidate)(\.[cm]?[jt]sx?)$/), named = f.match(/^(.+)\.(parent|candidate)(\.[^.]+)$/);
    if (main) { if (main[1] === side) out.set(path.join(rel, 'index' + main[2]), path.join(dir, f)); }
    else if (named) { if (named[2] === side) out.set(path.join(rel, named[1] + named[3]), path.join(dir, f)); }
    else out.set(path.join(rel, f), path.join(dir, f));
  }
  return out;
}

export function pairRepo(dir, repo) {
  fs.rmSync(repo, { recursive: true, force: true });
  fs.mkdirSync(repo, { recursive: true });
  git(repo, ['init', '-q', '-b', 'main']);
  const commit = (side) => {
    for (const f of fs.readdirSync(repo)) if (f !== '.git') fs.rmSync(path.join(repo, f), { recursive: true, force: true });
    for (const [to, from] of sideFiles(dir, side)) { fs.mkdirSync(path.dirname(path.join(repo, to)), { recursive: true }); fs.copyFileSync(from, path.join(repo, to)); }
    git(repo, ['add', '-A']); git(repo, ['commit', '-q', '--allow-empty', '-m', side]);
    return git(repo, ['rev-parse', 'HEAD']);
  };
  return { base: commit('parent'), head: commit('candidate') };
}

// (m-hard-ask, design/host-closed.md) pr.mjs is started with the option, as a real run starts it, unless `secondStart` (a test of
// the entry's own second start) or LEAN_BREAK=host-code-open (the host realm open on purpose)
export async function prPair(dir, { tmp, env = {}, worktree = true, secondStart = false } = {}) {
  const exp = JSON.parse(fs.readFileSync(path.join(dir, 'expect.json'), 'utf8')).pr;
  if (!exp) return [];
  const work = path.join(tmp, `pr_${path.basename(dir)}${worktree ? '' : '_commits'}${env.LEAN_BREAK ? '_break_' + env.LEAN_BREAK : ''}`);
  fs.rmSync(work, { recursive: true, force: true });
  const repo = path.join(work, 'repo');
  const { base, head } = pairRepo(dir, repo);
  // (lane hs-components) `link: { <path>: <VAR> }`: the folder the environment variable names, linked at <path> of the
  // pair's checkout (untracked), as the bench links a side's install (a component's compiler is found there); an unset
  // variable is a red check naming it, never a silent skip
  for (const [to, name] of Object.entries(exp.link ?? {})) {
    if (!process.env[name] || !fs.existsSync(process.env[name])) return [{ check: `pr link ${to}`, ok: false, detail: `${name} is unset or names no folder: the pair needs it linked at ${to}` }];
    fs.mkdirSync(path.dirname(path.join(repo, to)), { recursive: true });
    fs.symlinkSync(process.env[name], path.join(repo, to));
    fs.appendFileSync(path.join(repo, '.git/info/exclude'), `/${to}\n`);
  }
  // (the lead, design/hs-side-read.md) `worktree: false`: the repository as the bench gives it, its two commits and the
  // linked installs, no file of either side in the folder: pr.mjs reads each side from its commit
  if (!worktree) {
    const linked = new Set(Object.keys(exp.link ?? {}).map((to) => to.split('/')[0]));
    for (const f of fs.readdirSync(repo)) { if (f === '.git') continue; if (!linked.has(f)) { fs.rmSync(path.join(repo, f), { recursive: true, force: true }); continue; } }
    const keep = new Set(Object.keys(exp.link ?? {}));
    const prune = (rel) => { for (const f of fs.readdirSync(path.join(repo, rel))) { const p = path.join(rel, f); if (keep.has(p)) continue; if ([...keep].some((k) => k.startsWith(p + '/'))) prune(p); else fs.rmSync(path.join(repo, p), { recursive: true, force: true }); } };
    for (const top of linked) if (!keep.has(top)) prune(top);
  }
  const runPr = async (tag, extra = []) => {
    const out = path.join(work, `report${tag}.json`);
    const open = secondStart || [process.env.LEAN_BREAK, env.LEAN_BREAK].some((b) => String(b ?? '').split(/[,+]/).includes('host-code-open'));
    const r = await spawnCollect(process.execPath, [...(open ? [] : ['--disallow-code-generation-from-strings']), prTool, '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(work, `report${tag}.md`),
      '--runs-dir', path.join(work, 'runs'), '--cache-dir', path.join(work, 'cache'), '--fresh', '--n', '30', '--dafny-seconds', '30', ...(exp.project ? [] : ['--no-project']), ...extra],
    { cwd: work, env: { ...process.env, ...env }, maxBuffer: 1 << 26, dir: work });
    let report = null; try { report = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* the rows below fail */ }
    return { r, report };
  };
  const { r, report } = await runPr('', exp.args ?? []); // `args`: pr.mjs options the pair's run states (a --unit-budget)
  const name = (x) => `${x.file} ${x.unit}`;
  const results = [];
  if (!report) return [{ check: 'pr report', ok: false, detail: `pr.mjs exit ${r.status}: ${(r.stderr ?? '').trim().split('\n').slice(-3).join(' | ').slice(0, 300)}` }];
  const lineOf = (w) => w?.where?.lines?.candidate?.start ?? w?.where?.lines?.candidate?.line ?? null;
  const unrecorded = (w) => { if (!w) return w; const { record, ...rest } = w; return rest; };
  const rowChecks = (rows, spec, label = '') => {
    for (const want of spec.rows ?? []) {
      const got = rows.find((x) => x.file === want.file && x.unit === want.unit);
      const ok = !!got && (!want.verdict || got.verdict === want.verdict) && (!want.notVerdict || got.verdict !== want.notVerdict) && (!want.coverage || got.coverage === want.coverage) && (!want.reason || String(got.reason ?? '').includes(want.reason)) && (!('coveredBy' in want) || (got['covered-by'] ?? null) === want.coveredBy);
      results.push({ check: `pr${label} ${name(want)} ${want.verdict ?? 'not ' + want.notVerdict}${want.coverage ? ' ' + want.coverage : ''}${'coveredBy' in want ? ` covered-by ${want.coveredBy}` : ''}`, ok, detail: got ? `${got.verdict} | ${got.coverage} | ${String(got.reason ?? '').slice(0, 160)}` : `no row (rows: ${rows.map((x) => `${x.file}:${x.unit}`).join(', ').slice(0, 300)})` });
      if (want.reach !== undefined) { // (lane hs-reach-honest, design/hs-reach-honest.md) the row's reach record: each listed key by value
        const r = got?.reach ?? null, off = r ? Object.keys(want.reach).filter((k) => JSON.stringify(r[k] ?? null) !== JSON.stringify(want.reach[k])) : ['reach'];
        results.push({ check: `pr${label} ${name(want)} reach ${JSON.stringify(want.reach)}`, ok: !off.length, detail: JSON.stringify(r).slice(0, 300) });
      }
      if (want.sites !== undefined) {
        const ws = got?.witnesses ?? [], lines = new Set(ws.map(lineOf));
        const first = !!ws.length && JSON.stringify(ws[0]) === JSON.stringify(unrecorded(got.witness));
        results.push({ check: `pr${label} ${name(want)} witnesses at ${want.sites} site(s), witness the first`, ok: ws.length === want.sites && lines.size === want.sites && !lines.has(null) && first, detail: `${ws.length} witness(es) at candidate line(s) ${[...lines].join(', ') || 'none'}; witness ${first ? 'is' : 'is not'} witnesses[0]` });
      }
      if (want.leadLine !== undefined) { // design/w9i-reach.md: the witness the row leads with (the one that completed the most changed statements)
        const line = lineOf(got?.witness);
        results.push({ check: `pr${label} ${name(want)} witness (the lead) at candidate line ${want.leadLine}`, ok: line === want.leadLine, detail: `witness at candidate line ${line ?? 'none'} of ${(got?.witnesses ?? []).map(lineOf).join(', ') || 'no witnesses'}` });
      }
      if (want.siteReach !== undefined) { // design/w9i-reach.md: a witness kept for the changed statements it first completed
        const ws = got?.witnesses ?? [], held = ws.flatMap((w) => w.where?.reach ?? []), missing = want.siteReach.filter((x) => !held.includes(x));
        results.push({ check: `pr${label} ${name(want)} a witness kept for first completing ${want.siteReach.join(', ')}`, ok: !missing.length, detail: `where.reach ${held.length ? held.join(', ') : 'absent'} over ${ws.length} witness(es)` });
      }
      if (want.sides !== undefined) { // design/hs-witness-sides.md: a witness of the row at `field` whose where names both sides, each holding its text, none past the bound
        const ws = [got?.witness, ...(got?.witnesses ?? [])].filter(Boolean), J = (v) => JSON.stringify(v ?? null);
        const hit = ws.find((w) => w.where?.field === want.sides.field && (want.sides.command === undefined || w.where.command === want.sides.command) && J(w.where.parent).includes(want.sides.parent) && J(w.where.candidate).includes(want.sides.candidate) && ['parent', 'candidate'].every((k) => J(w.where[k]).length <= SIDE_LIMIT));
        const over = ws.filter((w) => w.where?.at !== undefined && ['parent', 'candidate'].some((k) => J(w.where[k]).length > SIDE_LIMIT));
        results.push({ check: `pr${label} ${name(want)} a ${want.sides.field} witness names its sides (${want.sides.parent} / ${want.sides.candidate}), each within ${SIDE_LIMIT}`, ok: !!hit && !over.length, detail: ws.map((w) => `${w.where?.field}${w.where?.at ? ' at ' + w.where.at : ''}: ${J(w.where?.parent).slice(0, 120)} / ${J(w.where?.candidate).slice(0, 120)} (${J(w.where?.parent).length}/${J(w.where?.candidate).length})`).join(' | ').slice(0, 600) || 'no witness' });
      }
      if (want.siteHunks !== undefined) { // design/hs-edit-cause.md: for each [l, h], a witness of the row at candidate line l attributed (where.hunk) to the hunk whose candidate lines start at h
        const ws = got?.witnesses ?? [], held = ws.map((w) => [lineOf(w), w.where?.hunk?.lines?.candidate?.[0] ?? w.where?.hunk?.before?.candidate ?? null]), missing = want.siteHunks.filter(([l, h]) => !held.some(([a, b]) => a === l && b === h));
        results.push({ check: `pr${label} ${name(want)} witnesses at candidate line(s) attributed to hunk(s) ${want.siteHunks.map(([l, h]) => `${l} to ${h}`).join(', ')}`, ok: !missing.length, detail: held.map(([a, b]) => `${a} to ${b}`).join(', ') || 'no witnesses' });
      }
      if (want.pairHunks !== undefined) { // design/hs-hunk-witness.md: the row's hunk-pair witnesses (where.hunk.pair 'hunk') stand at exactly these hunks (each by its first candidate line), each naming both sides
        const ws = (got?.witnesses ?? []).filter((w) => w.where?.hunk?.pair === 'hunk'), held = ws.map((w) => w.where.hunk.lines?.candidate?.[0] ?? w.where.hunk.before?.candidate ?? null), J = (v) => JSON.stringify([...v].sort((a, b) => a - b));
        const sided = ws.every((w) => w.where?.parent !== undefined && w.where?.candidate !== undefined && w.input !== undefined);
        results.push({ check: `pr${label} ${name(want)} hunk-pair witnesses at hunk(s) ${want.pairHunks.join(', ') || 'none'}`, ok: J(held) === J(want.pairHunks) && sided, detail: `${held.join(', ') || 'none'}; pairs ${JSON.stringify(got?.hunkPairs ?? null).slice(0, 300)}` });
      }
      if (want.causeHunks !== undefined) { // design/every-cause.md: each of these hunks (by its first candidate line) is named among the causes of a witness of the row (where.causes), not as a witness's own hunk
        const named = new Set([got?.witness, ...(got?.witnesses ?? [])].filter(Boolean).flatMap((w) => w.where?.causes ?? []).filter(Boolean).map((h) => h.lines?.candidate?.[0] ?? null));
        const missing = want.causeHunks.filter((l) => !named.has(l));
        results.push({ check: `pr${label} ${name(want)} a witness names hunk(s) ${want.causeHunks.join(', ')} as a cause`, ok: !missing.length, detail: `named ${[...named].join(', ') || 'none'}${missing.length ? `; missing ${missing.join(', ')}` : ''}` });
      }
      if (want.records !== undefined) { // design/hs-new-code.md: for each record wanted, a record of the row holding each of its fields with that value
        // (lane hs-newunit-world) `textHas` / `textLacks`: strings the record's text holds / does not hold, the rest by value
        const J = (v) => JSON.stringify(v), held = got?.records ?? [], fits = (x, k, v) => (k === 'textHas' ? v.every((t) => String(x.text ?? '').includes(t)) : k === 'textLacks' ? !v.some((t) => String(x.text ?? '').includes(t)) : J(x[k]) === J(v)), missing = want.records.filter((w) => !held.some((x) => Object.entries(w).every(([k, v]) => fits(x, k, v))));
        results.push({ check: `pr${label} ${name(want)} records ${want.records.map(J).join(', ')}`, ok: !missing.length, detail: held.map((x) => J(Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'claim' && k !== 'text')))).join(' ').slice(0, 400) || 'no records' });
      }
      if (want.siteLines !== undefined) {
        const ws = got?.witnesses ?? [], lines = new Set(ws.map(lineOf)), missing = want.siteLines.filter((l) => !lines.has(l));
        results.push({ check: `pr${label} ${name(want)} witnesses name candidate line(s) ${want.siteLines.join(', ')}`, ok: !missing.length, detail: `${ws.length} witness(es) at candidate line(s) ${[...lines].join(', ') || 'none'}${missing.length ? `; missing ${missing.join(', ')}` : ''}` });
      }
    }
    for (const want of spec.absent ?? []) {
      const got = rows.find((x) => x.file === want.file && x.unit === want.unit);
      results.push({ check: `pr${label} ${name(want)} absent`, ok: !got, detail: got ? `${got.verdict} | ${got.coverage}` : 'absent' });
    }
  };
  const rows = report.rows ?? [];
  rowChecks(rows, exp);
  // (lane m-hard-survivors-one-argument, design/one-argument.md) the standing check, on the rows this run already made:
  // every row with the key sameArgument dropped no input and drew none apart, or the pair is named with its reason
  { const keyed = rows.filter((x) => x.sameArgument && typeof x.sameArgument === 'object');
    if (keyed.length) {
      const rel = path.relative(path.join(here, '..'), dir).split(path.sep).join('/');
      let named = false; try { named = JSON.parse(fs.readFileSync(path.join(here, 'one-argument.known.json'), 'utf8')).some((x) => x.pair === rel); } catch { named = false; }
      const apart = keyed.filter((x) => x.sameArgument.dropped > 0 || x.sameArgument.drawnApart > 0);
      results.push({ check: `pr one argument: ${keyed.length} row(s) with sameArgument, none dropped an input or drew one apart${named ? ' (the pair is named in tests/one-argument.known.json)' : ''}`, ok: !apart.length || named, detail: apart.map((x) => `${x.file} ${x.unit}: dropped ${x.sameArgument.dropped}, drawn apart ${x.sameArgument.drawnApart} of ${x.sameArgument.drawn}`).join('; ').slice(0, 300) || 'none' });
    } }
  for (const [i, run] of (exp.units ?? []).entries()) {
    const label = ` --units ${run.units}`;
    const got = await runPr(`_units${i}`, ['--units', run.units]);
    if (!got.report) { results.push({ check: `pr${label} report`, ok: false, detail: `pr.mjs exit ${got.r.status}: ${(got.r.stderr ?? '').trim().split('\n').slice(-3).join(' | ').slice(0, 300)}` }); continue; }
    rowChecks(got.report.rows ?? [], run, label);
  }
  // (lane hs-components) `coverages: [{ file, coverage, verdict? }]`: a row of the file with that coverage (and verdict;
  // `null` for an inert row) exists; `noPass: [file]`: no row of the file says PASS of any kind
  // (lane p-components) `reason`: a pattern the row's reason holds (`why`: one its `why` holds)
  for (const want of exp.coverages ?? []) {
    const got = rows.filter((x) => x.file === want.file && x.coverage === want.coverage && (want.reason === undefined || new RegExp(want.reason).test(x.reason ?? '')) && (want.why === undefined || new RegExp(want.why).test(x.why ?? '')));
    results.push({ check: `pr ${want.file} a row ${want.coverage}${want.verdict !== undefined ? ' ' + want.verdict : ''}${want.reason !== undefined ? ' /' + want.reason + '/' : ''}${want.why !== undefined ? ' why /' + want.why + '/' : ''}`, ok: got.some((x) => want.verdict === undefined || (x.verdict ?? null) === want.verdict), detail: rows.filter((x) => x.file === want.file).map((x) => `${x.unit}: ${x.verdict} ${x.coverage}`).join(' | ').slice(0, 400) || 'no row' });
  }
  for (const file of exp.noPass ?? []) {
    const bad = rows.filter((x) => x.file === file && /^PASS/.test(x.verdict ?? ''));
    results.push({ check: `pr ${file} no PASS row`, ok: !bad.length, detail: bad.map((x) => `${x.unit}: ${x.verdict}`).join(', ') || 'none' });
  }
  if (exp.unassigned === false) {
    const bad = rows.filter((x) => /^unassigned:/.test(x.coverage ?? '') && !x.inert);
    results.push({ check: 'pr no undecided unassigned row', ok: !bad.length, detail: bad.length ? bad.map((x) => `${x.file}:${x.coverage}`).join(', ') : 'none' });
  }
  if (exp.artifacts) { // lane da-file-kind: the files the run hands to another instrument, each with its kind, exactly these
    const key = (x) => `${x.file} ${x.coverage}`, got = [...new Set(rows.filter((x) => /^artifact:/.test(x.coverage ?? '')).map(key))].sort(), want = exp.artifacts.map(key).sort();
    results.push({ check: `pr artifact rows exactly ${want.join(', ') || 'none'}`, ok: JSON.stringify(got) === JSON.stringify(want), detail: got.join(', ') || 'none' });
  }
  if (exp.directives) {
    const got = report.directives ?? [];
    const match = (w, d) => d.file === w.file && d.directive === w.directive && d.change === w.change && (w.line === undefined || d.line === w.line)
      && (!w.suppresses || JSON.stringify((d.suppresses ?? []).map((e) => e.code).sort()) === JSON.stringify([...w.suppresses].sort()))
      && (!w.exposes || JSON.stringify((d.exposes ?? []).map((e) => e.code).sort()) === JSON.stringify([...w.exposes].sort()));
    for (const w of exp.directives) {
      const d = got.find((x) => match(w, x));
      results.push({ check: `pr directive ${w.file}:${w.line ?? '?'} ${w.change} ${w.directive}${w.suppresses ? ' hides ' + (w.suppresses.join(',') || 'nothing') : ''}`, ok: !!d, detail: d ? d.msg : `not listed (${got.map((x) => `${x.change} ${x.directive}@${x.line}`).join(', ') || 'none'})` });
    }
    const extra = got.filter((d) => !exp.directives.some((w) => match(w, d)));
    results.push({ check: 'pr directive records: no other', ok: !extra.length, detail: extra.length ? extra.map((d) => d.msg).join(' | ').slice(0, 300) : `${got.length} record(s)` });
    // a directive is a rule record in the refusals file, never a unit verdict
    let refusals = null; try { refusals = JSON.parse(fs.readFileSync(path.join(report.runDir ?? '', `${report.identity}.refusals.json`), 'utf8')); } catch { /* none */ }
    const ruleRecords = (refusals?.records ?? []).filter((x) => x.kind === 'rule');
    results.push({ check: 'pr directive records in the refusals file (kind rule)', ok: ruleRecords.length === got.length, detail: `${ruleRecords.length} rule record(s) for ${got.length} directive(s)` });
  }
  if (!env.LEAN_W1F_KEEP) fs.rmSync(work, { recursive: true, force: true });
  return results;
}
