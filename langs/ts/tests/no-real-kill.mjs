#!/usr/bin/env node
// (lane r3-no-real-kill) A written test never starts, signals or ends a process for real. The observed form (the lead's
// 42f43a21bd) calls the unit with no stub, so a unit that asked the world to kill a process got a test that would call
// the real process.kill on lean's drawn numbers (0: the whole process group) in the repository's runner. Checks, on the
// written TEXT only (no written test is ever run here):
//   - units whose drawn calls ask process.kill, process.exit, process.abort, child_process.spawn and a child's kill, beside a
//     read no test restates (so the observed form would be chosen): no observed test; the refusal names the act;
//   - the same acts in units whose cases a test can restate: the stated test replaces the act with a stub on the process
//     object (or mocks child_process), as before;
//   - a module whose top level calls process.kill: no module test and no unit test imports it.
//   node langs/ts/tests/no-real-kill.mjs           green
//   node langs/ts/tests/no-real-kill.mjs --break   red (LEAN_BREAK=no-real-kill: the observed test, as before)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'no-real-kill-'));
fs.writeFileSync(path.join(tmp, 'acts.ts'), [
  "import { spawn } from 'node:child_process';",
  'export function stopA(pid: number): boolean { const n = Object.keys(process.env).length; process.kill(pid); return n >= 0; }',
  'export function exitA(code: number): boolean { const n = Object.keys(process.env).length; if (n < 0) return false; process.exit(code); }',
  'export function abortA(x: number): boolean { const n = Object.keys(process.env).length; if (x > n) process.abort(); return true; }',
  'export function reapA(cmd: string): boolean { const n = Object.keys(process.env).length; const c = spawn(cmd); return c.kill() && n >= 0; }',
  'export function stop(pid: number): boolean { process.kill(pid, "SIGTERM"); return true; }',
  'export function quit(code: number): void { process.exit(code); }',
  ''].join('\n'));
const records = (unit) => {
  const env = { ...process.env, LC_ALL: process.env.LC_ALL || 'en_US.UTF-8', LEAN_BREAK: BREAK ? 'no-real-kill' : '' };
  const r = spawnSync(process.execPath, [path.join(root, 'check.mjs'), '--candidate', path.join(tmp, 'acts.ts'), '--unit', unit, '--n', '10', '--seed', '1', '--no-project', '--json'], { cwd: root, encoding: 'utf8', env, maxBuffer: 1 << 26 });
  try { return JSON.parse(r.stdout).certificate?.newUnit?.records ?? []; } catch { return []; }
};
let bad = 0, checks = 0;
const say = (c, m) => { checks++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };
try {
  for (const unit of ['stopA', 'exitA', 'abortA', 'reapA']) {
    const recs = records(unit), t = recs.find((x) => x.kind === 'new:proposed-test'), cov = recs.find((x) => x.kind === 'new:coverage' && x.phase === 'test');
    const realCall = !!t?.observed;
    say(!realCall && /start, signal or end a process/.test(String(cov?.reason ?? '')), `${unit}: no observed test calls the act for real; the refusal names it (${realCall ? 'an observed test is written' : String(cov?.reason ?? (t ? 'a stated test' : 'no record')).slice(-140)})`);
  }
  for (const [unit, act] of [['stop', 'kill'], ['quit', 'exit']]) {
    const t = records(unit).find((x) => x.kind === 'new:proposed-test');
    say(!!t && !t.observed && new RegExp(`Object\\.defineProperty\\(process, "${act}", \\{ value: process_${act}Stub`).test(t.text ?? ''), `${unit}: the stated test replaces process.${act} with a stub (${t ? (t.observed ? 'observed' : 'stated') : 'no test'})`);
  }
  // a module whose top level kills: neither its module test nor a unit's test imports it (a pull request adds the module)
  {
    const { prReport } = await import('../pr.mjs');
    if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'no-real-kill'].filter(Boolean).join(',');
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'no-real-kill-pr-'));
    const git = (...a) => { const r = spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@l', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@l' } }); if (r.status) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
    const w = (rel, t) => { fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true }); fs.writeFileSync(path.join(repo, rel), t); };
    try {
      git('init', '-q'); w('package.json', JSON.stringify({ name: 'nrk', private: true, type: 'module', scripts: { test: 'vitest run' }, devDependencies: { vitest: '^3.0.0' } })); w('src/o.js', 'export const o = 1;\n');
      git('add', '-A'); git('commit', '-qm', 'b'); const base = git('rev-parse', 'HEAD');
      w('src/boot.js', "export const pid = Number(process.env.TARGET_PID ?? 0);\nprocess.kill(pid, 'SIGTERM');\nexport function ready() { return true; }\n");
      git('add', '-A'); git('commit', '-qm', 'h'); const head = git('rev-parse', 'HEAD');
      const rows = await prReport({ repo, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(repo, '.runs'), cacheDir: path.join(repo, '.cache') });
      for (const unit of ['(module)', 'ready']) {
        const recs = rows.find((r) => r.file === 'src/boot.js' && r.unit === unit)?.records ?? [];
        const t = recs.find((x) => x.kind === 'new:proposed-test'), cov = recs.find((x) => x.kind === 'new:coverage' && x.phase === 'test');
        say(!t && /start, signal or end a process/.test(String(cov?.reason ?? '')), `boot.js ${unit}: no test imports a module that kills while it loads; the refusal names it (${t ? (t.observed ? 'an observed test' : 'a test') + ' is written' : String(cov?.reason ?? 'no record').slice(0, 140)})`);
      }
    } finally { fs.rmSync(repo, { recursive: true, force: true }); }
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`no-real-kill: ${checks} checks, ${bad ? bad + ' FAILED' : 'all pass'}`);
process.exit(bad ? 1 : 0);
