#!/usr/bin/env node
// (lane r3-no-observation) An observed-in-runner test (the lead's 42f43a21bd) whose every call throws in the repository's
// runner is no observation: it is skipped and says why, with the first thrown value; it never fails. Before, it failed on
// "returns on one at least" (expected false to be true: nine checks of the cp11-a pass), and a failed proposed test
// leaves its file open as if the code were wrong. The fixture's unit looks for an environment variable among all names
// (a read no test restates, so the observed form): the runner's environment has none, so every real call throws a TypeError.
// Checks, in vitest and jest:
//   - an observed test is written and holds the no-observation line (`lean: no observation:`): vitest skips with it
//     (ctx.skip), jest, which has no skip at run time, fails with it as the message and never returns as passed;
//   - with LEAN_REAL_VITEST=<a node_modules holding vitest> (a stored install; nothing is installed here), the vitest
//     test run by that real vitest exits 0 with the case skipped and the note printed (red before: it fails);
//     without it, that part is reported unverified; with LEAN_REAL_JEST=<a node_modules holding jest> the jest test run by
//     that real jest exits non-zero, one case failed, with the note in the failure (unverified without it).
//   node langs/ts/tests/no-observation.mjs           green
//   node langs/ts/tests/no-observation.mjs --break   red (LEAN_BREAK=no-observation: the case fails, as before)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'no-observation'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
let bad = 0, checks = 0;
const say = (c, m) => { checks++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };
const REAL = process.env.LEAN_REAL_VITEST || null, REAL_JEST = process.env.LEAN_REAL_JEST || null;
for (const dialect of ['vitest', 'jest']) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `no-observation-${dialect}-`));
  const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
  const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
  try {
    git('init', '-q');
    write('package.json', JSON.stringify({ name: `no-observation-${dialect}`, private: true, type: 'module', scripts: { test: dialect === 'jest' ? 'jest' : 'vitest run' }, devDependencies: dialect === 'jest' ? { jest: '^29.0.0' } : { vitest: '^3.0.0' } }));
    write('src/other.js', 'export const two = 2;\n');
    git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
    write('src/env-len.js', "export function envLen(x) {\n  return Object.keys(process.env).find((k) => k.startsWith('LEAN_FIXTURE_')).length + x;\n}\n");
    git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
    const rows = await prReport({ repo: tmp, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
    const recs = rows.find((r) => r.file === 'src/env-len.js' && r.unit === 'envLen')?.records ?? [];
    const t = recs.find((r) => r.kind === 'new:proposed-test');
    say(!!t?.observed, `${dialect}: an observed test of envLen is written (${t ? (t.observed ? 'observed' : 'stated') : JSON.stringify(recs.map((r) => [r.kind, String(r.reason ?? '').slice(0, 80)]))})`);
    const line = (t?.text ?? '').split('\n').find((l) => l.includes('lean: no observation:')) ?? '';
    const form = dialect === 'vitest' ? /ctx\.skip\(/.test(line) && /return; \}$/.test(line.trim()) : /throw new Error\(`lean: no observation:/.test(line) && !/return;/.test(line);
    say(!!line && form, `${dialect}: it holds the no-observation line, ${dialect === 'vitest' ? 'a skip with the note' : 'a failure with the note as its message, never a return'} (${line.trim().slice(0, 160) || 'none'})`);
    if (dialect === 'vitest') {
      if (!REAL) console.log('UNVERIFIED vitest: the real runner (set LEAN_REAL_VITEST to a node_modules holding vitest)');
      else if (!t) say(false, 'vitest: no test to run in the real runner');
      else {
        const dir = path.join(tmp, 'real'); fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
        fs.copyFileSync(path.join(tmp, 'src/env-len.js'), path.join(dir, 'src/env-len.js'));
        fs.writeFileSync(path.join(dir, 'src', path.basename(t.file)), t.text);
        fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'real', private: true, type: 'module' }));
        fs.symlinkSync(REAL, path.join(dir, 'node_modules'));
        const env = { ...process.env, CI: '1' }; for (const k of Object.keys(env)) if (k.startsWith('LEAN_FIXTURE_')) delete env[k];
        const r = spawnSync(process.execPath, [path.join(REAL, 'vitest', 'vitest.mjs'), 'run', '--root', dir, '--dir', 'src'], { cwd: dir, encoding: 'utf8', timeout: 120000, env });
        const out = r.stdout + r.stderr;
        const sum = out.split('\n').filter((l) => /Tests|skipped|FAIL|AssertionError/.test(l)).slice(0, 3).join(' | ');
        say(r.status === 0 && /skipped/.test(out) && /lean: no observation: every one of the \d+ input\(s\) threw in this runner; the first threw \["Error","TypeError"/.test(out), `vitest: in the real vitest of ${REAL} the case is skipped, not failed, and the note names the first throw (exit ${r.status}: ${sum.replace(/\x1b\[[0-9;]*m/g, '').slice(0, 260)})`);
      }
    }
    if (dialect === 'jest') {
      if (!REAL_JEST) console.log('UNVERIFIED jest: the real runner (set LEAN_REAL_JEST to a node_modules holding jest)');
      else if (!t) say(false, 'jest: no test to run in the real runner');
      else {
        const dir = path.join(tmp, 'real'); fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
        fs.copyFileSync(path.join(tmp, 'src/env-len.js'), path.join(dir, 'src/env-len.js'));
        fs.writeFileSync(path.join(dir, 'src', path.basename(t.file)), t.text);
        fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'real', private: true, type: 'module', jest: { transform: {}, testEnvironment: 'node' } }));
        fs.symlinkSync(REAL_JEST, path.join(dir, 'node_modules'));
        const env = { ...process.env, CI: '1' }; for (const k of Object.keys(env)) if (k.startsWith('LEAN_FIXTURE_')) delete env[k];
        const r = spawnSync(process.execPath, ['--experimental-vm-modules', path.join(REAL_JEST, 'jest', 'bin', 'jest.js'), '--rootDir', dir, '--ci'], { cwd: dir, encoding: 'utf8', timeout: 180000, env });
        const out = (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, '');
        const sum = out.split('\n').filter((l) => /Tests:|lean: no observation|✕|failed/.test(l)).slice(0, 3).join(' | ');
        say(r.status !== 0 && /Tests:.*1 failed/.test(out) && /lean: no observation: every one of the \d+ input\(s\) threw in this runner; the first threw \["Error","TypeError"/.test(out), `jest: in the real jest of ${REAL_JEST} the case fails, with the note as its message (exit ${r.status}: ${sum.slice(0, 300)})`);
      }
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`no-observation: ${checks} checks, ${bad ? bad + ' FAILED' : 'all pass'}`);
process.exit(bad ? 1 : 0);
