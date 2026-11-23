#!/usr/bin/env node
// (lane r3-prrecorded, with m-hard-survivors; design/recorded-replay.md) pr.mjs hands the recorded calls to every run of a
// unit, the declared-in-scope run too, and a calls file that does not parse is named in the run's stop, never read as "no
// calls". On a two-commit repository cut from fixtures/recorded-replay/pair (a private helper changed under its exported
// caller; the caller's recorded call is the only input that reaches the change):
//   in-scope    --scope headerValue (the changed helper, declared in scope): its recorded call (a header block and the
//               name asked) is the one input on which the two versions differ; the IN-SCOPE row carries that witness
//   unreadable  a calls file that does not parse: the report's stop names it, and the summary's first line says so
//   node langs/ts/tests/pr-recorded.mjs
import fs from 'node:fs'; import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(here, 'fixtures', 'recorded-replay', 'pair');
let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}: ${got}`); };
// (lane m-merge-lean, 22 Nov) the folder is outside the tree and is taken away at the end, also when a check ends the process (process.exit) or a signal does
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-recorded-'));
const takeAway = () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} };
process.on('exit', takeAway); for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { takeAway(); process.exit(128 + (sig === 'SIGTERM' ? 15 : 2)); });
try {
  const repo = path.join(dir, 'repo'); fs.mkdirSync(repo);
  const git = (...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  git('init', '-q', '.'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't');
  fs.copyFileSync(path.join(src, 'parent.ts'), path.join(repo, 'reader.ts')); git('add', 'reader.ts'); git('commit', '-qm', 'a');
  fs.copyFileSync(path.join(src, 'candidate.ts'), path.join(repo, 'reader.ts')); git('commit', '-qam', 'b');
  const calls = { schema: 'lean-recorded-calls/v1', file: 'reader.ts', calls: [{ unit: 'headerValue', args: ['Content-Length: 12', 'content-length'], this: null, construct: false, outcome: { returned: '12' }, test: 'reads the length', testFile: 'reader.test.ts', seq: 0, receiver: null }] };
  fs.writeFileSync(path.join(dir, 'calls.json'), JSON.stringify(calls)); fs.writeFileSync(path.join(dir, 'broken.json'), '{ "schema": "lean-recorded-calls/v1", "calls": [');
  const pr = (file, extra, tag) => {
    const out = path.join(dir, `${tag}.json`), md = path.join(dir, `${tag}.md`);
    const env = { ...process.env, LC_ALL: 'en_US.UTF-8' }; delete env.LEAN_RECORDED_CALLS; delete env.LEAN_BREAK;
    spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--n', '30', '--dafny-seconds', '5', '--recorded', file, ...extra, '--json', out, '--out', md], { encoding: 'utf8', env, timeout: 600000 });
    try { return { r: JSON.parse(fs.readFileSync(out, 'utf8')), md: fs.readFileSync(md, 'utf8') }; } catch { return { r: null, md: '' }; }
  };
  const a = pr(path.join(dir, 'calls.json'), ['--scope', 'headerValue'], 'scope');
  const row = a.r?.rows?.find((x) => x.unit === 'headerValue');
  // (22 Nov) since 9e448e265c the search may find the witness before the recorded call runs: the run reads, replays and
  // admits the recorded call (bound.observed), the witness's source aside
  const obs = row?.certificate?.lanes?.B?.bound?.observed ?? null, first = obs?.inputs?.[0] ?? null;
  say(row?.verdict === 'IN-SCOPE' && obs?.replayed === 1 && obs?.found?.recorded === 1 && Number.isInteger(first?.input) && first?.admitted === true, 'in-scope: the declared-in-scope run gets the recorded calls', `${row?.verdict ?? 'no row'}, observed ${JSON.stringify(obs && { replayed: obs.replayed, recorded: obs.found?.recorded, first })}`);
  const b = pr(path.join(dir, 'broken.json'), [], 'broken');
  const stop = b.r?.stop ?? {};
  say(typeof stop.recorded === 'string' && /do not parse/.test(stop.recorded) && /recorded calls/.test(b.md.split('\n')[0]), 'unreadable: a calls file that does not parse is named in the stop and the summary', `stop.recorded ${JSON.stringify(stop.recorded ?? null).slice(0, 120)}; first line ${JSON.stringify(b.md.split('\n')[0].slice(0, 160))}`);
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
