#!/usr/bin/env node
// (lane r3-no-real-act) A written test never changes the machine outside its own folder for real. The observed form calls
// the unit with no stub, so a unit whose drawn calls wrote, removed, renamed or chmod-ed a file, opened a connection or
// started a program got a test that does it in the repository's runner, whose sandbox confines no file. The rule reads
// what lean's world noted while it drew the case (fake.mjs noteAct): a model that holds the state says the act (the fs
// tree changed outside a folder the run made with mkdtemp, a server's listen, fetch, process.exit), and a call into a
// builtin module no model answers is one, as nothing says it is a read. Checks, on the written TEXT only (no written test
// is ever run here):
//   - one unit per class beside a read no test restates (so the observed form would be chosen): no observed test, and the
//     refusal names the act: a file written, removed, renamed, a mode changed (a stand-in), a write stream opened, fetch,
//     net.connect, http.request, a server's listen, a program started;
//   - what may stay: a unit that only reads a file, and one that writes inside a folder it made with mkdtemp, keep their
//     observed test;
//   - the stated form keeps its stub: a unit that writes a file gets a stated test that mocks node:fs;
//   - a module that wraps a world value at load (`promisify(exec)`) is no act: a pure unit of it keeps its test;
//   - a module whose top level writes a file: no module test and no test of its unit.
//   node langs/ts/tests/no-real-act.mjs           green
//   node langs/ts/tests/no-real-act.mjs --break   red (LEAN_BREAK=no-real-act: the observed test, as before)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'no-real-act-'));
const R = 'const n = Object.keys(process.env).length;';
const ACTS = [
  ['writeO', "fs.writeFileSync(p, 'x')", /fs\.writeFileSync: changes /], ['rmO', 'fs.rmSync(p, { recursive: true, force: true })', /fs\.rmSync: changes /],
  ['renameO', "fs.renameSync(p, p + '.old')", /fs\.renameSync: changes /], ['chmodO', 'fs.chmodSync(p, 0o777)', /fs\.chmodSync: a call into a builtin module/],
  ['streamO', "fs.createWriteStream(p).end('x')", /fs\.createWriteStream: a call into a builtin module/],
  ['getO', 'await fetch(p)', /global:fetch: opens a network request/], ['dialO', 'net.connect(80, p).end()', /net\.connect: a call into a builtin module/],
  ['askO', 'http.request(p).end()', /http\.request: a call into a builtin module/], ['serveO', 'http.createServer().listen(0)', /listen: listens on a port/],
  ['startO', 'spawn(p)', /child_process\.spawn: a call into a builtin module/],
];
const KEEP = [['readO', "const t = fs.readFileSync(p, 'utf8'); if (t.length > n) return false;"], ['tempO', "const d = fs.mkdtempSync('/tmp/own-'); fs.writeFileSync(d + '/f', p); fs.rmSync(d, { recursive: true, force: true });"]];
fs.writeFileSync(path.join(tmp, 'acts.ts'), ["import fs from 'node:fs'; import http from 'node:http'; import net from 'node:net'; import { spawn, exec } from 'node:child_process'; import { promisify } from 'node:util';",
  'const run = promisify(exec); export function go(c: string) { return run(c); }', // a wrapper of a world value made at load: no act until it is called
  'export function inc(x: number): number { return x + 1; }',
  ...ACTS.map(([u, act]) => `export async function ${u}(p: string): Promise<boolean> { ${R} ${act}; return n >= 0; }`),
  ...KEEP.map(([u, body]) => `export function ${u}(p: string): boolean { ${R} ${body} return n >= 0; }`),
  "export function write(p: string): boolean { fs.writeFileSync(p, 'x'); return true; }", ''].join('\n'));
const records = (unit) => {
  const env = { ...process.env, LC_ALL: process.env.LC_ALL || 'en_US.UTF-8', LEAN_BREAK: BREAK ? 'no-real-act' : '' };
  const r = spawnSync(process.execPath, [path.join(root, 'check.mjs'), '--candidate', path.join(tmp, 'acts.ts'), '--unit', unit, '--n', '10', '--seed', '1', '--no-project', '--json'], { cwd: root, encoding: 'utf8', env, maxBuffer: 1 << 26 });
  try { return JSON.parse(r.stdout).certificate?.newUnit?.records ?? []; } catch { return []; }
};
let bad = 0, checks = 0;
const say = (c, m) => { checks++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };
const testOf = (recs) => recs.find((x) => x.kind === 'new:proposed-test'), coverOf = (recs) => recs.find((x) => x.kind === 'new:coverage' && x.phase === 'test');
try {
  for (const [unit, , names] of ACTS) {
    const recs = records(unit), t = testOf(recs), cov = coverOf(recs);
    say(!t?.observed && /change the machine outside the test's own folder/.test(String(cov?.reason ?? '')) && names.test(String(cov?.processAct ?? '')), `${unit}: no observed test does the act for real; the refusal names it (${t?.observed ? 'an observed test is written' : String(cov?.processAct ?? cov?.reason ?? 'no record').slice(0, 120)})`);
  }
  for (const [unit] of KEEP) { const t = testOf(records(unit)); say(!!t?.observed, `${unit}: the observed test stays (${t ? (t.observed ? 'observed' : 'stated') : 'no test'})`); }
  { const t = testOf(records('inc')); say(!!t, `inc: its module wraps exec with promisify at load, which is no act: the test stays (${t ? (t.observed ? 'observed' : 'stated') : 'no test'})`); }
  { const t = testOf(records('write')); say(!!t && !t.observed && /vi\.mock\("node:fs"/.test(t.text ?? ''), `write: the stated test mocks node:fs (${t ? (t.observed ? 'observed' : 'stated') : 'no test'})`); }
  // a module whose top level writes a file: neither its module test nor its unit's test imports it (a pull request adds it)
  {
    const { prReport } = await import('../pr.mjs');
    if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'no-real-act'].filter(Boolean).join(',');
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'no-real-act-pr-'));
    const git = (...a) => { const r = spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@l', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@l' } }); if (r.status) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
    const w = (rel, t) => { fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true }); fs.writeFileSync(path.join(repo, rel), t); };
    try {
      git('init', '-q'); w('package.json', JSON.stringify({ name: 'nra', private: true, type: 'module', scripts: { test: 'vitest run' }, devDependencies: { vitest: '^3.0.0' } })); w('src/o.js', 'export const o = 1;\n');
      git('add', '-A'); git('commit', '-qm', 'b'); const base = git('rev-parse', 'HEAD');
      w('src/mark.js', "import fs from 'node:fs';\ntry { fs.writeFileSync(process.env.MARK_FILE ?? '/etc/lean-mark', 'x'); } catch { /* a write that fails leaves the mark unset */ }\nexport function ready() { return true; }\n"); // the write in a try: the evaluation never throws, so the module test is written but for the rule
      git('add', '-A'); git('commit', '-qm', 'h'); const head = git('rev-parse', 'HEAD');
      const rows = await prReport({ repo, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(repo, '.runs'), cacheDir: path.join(repo, '.cache') });
      for (const unit of ['(module)', 'ready']) {
        const recs = rows.find((r) => r.file === 'src/mark.js' && r.unit === unit)?.records ?? [];
        const t = testOf(recs), cov = coverOf(recs);
        say(!t && /change the machine outside the test's own folder|start, signal or end a process/.test(String(cov?.reason ?? '')), `mark.js ${unit}: no test imports a module that writes a file while it loads (${t ? (t.observed ? 'an observed test' : 'a test') + ' is written' : String(cov?.reason ?? 'no record').slice(0, 140)})`);
      }
    } finally { fs.rmSync(repo, { recursive: true, force: true }); }
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`no-real-act: ${checks} checks, ${bad ? bad + ' FAILED' : 'all pass'}`);
process.exit(bad ? 1 : 0);
