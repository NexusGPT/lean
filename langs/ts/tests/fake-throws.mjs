#!/usr/bin/env node
// (lane r3-fake-throws) A case that threw only because lean's world answered a test runner's own module is no stated
// case. A helper that builds mocks with the runner's own API (`jest.fn().mockReturnValue([])`, `vi.fn()…`) threw a
// TypeError in lean's draws, where that module is lean's handle; the repository's runner gives its own module, so the
// written `expect(() => mockLogger()).toThrow(TypeError)` fails there ("Received function did not throw", Checkmate's
// createMockLogger, the cp11-a pass). Checks, in vitest and jest:
//   - no written case asserts that the helper throws; the runner's module is named where the cases are counted;
//   - with LEAN_REAL_VITEST=<a node_modules holding vitest> (a stored install; nothing is installed here), whatever test
//     is written for the vitest helper passes in that real vitest; without it, that part is reported unverified.
//   node langs/ts/tests/fake-throws.mjs           green
//   node langs/ts/tests/fake-throws.mjs --break   red (LEAN_BREAK=fake-throws: the case kept, as before)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'fake-throws'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
let bad = 0, checks = 0;
const say = (c, m) => { checks++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };
const REAL = process.env.LEAN_REAL_VITEST || null;
for (const dialect of ['vitest', 'jest']) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `fake-throws-${dialect}-`));
  const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
  const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
  try {
    git('init', '-q');
    write('package.json', JSON.stringify({ name: `fake-throws-${dialect}`, private: true, type: 'module', scripts: { test: dialect === 'jest' ? 'jest' : 'vitest run' }, devDependencies: dialect === 'jest' ? { jest: '^29.0.0', '@jest/globals': '^29.0.0' } : { vitest: '^3.0.0' } }));
    write('src/other.js', 'export const two = 2;\n');
    git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
    const api = dialect === 'jest' ? "import { jest } from '@jest/globals';\nconst fn = () => jest.fn();\n" : "import { vi } from 'vitest';\nconst fn = () => vi.fn();\n";
    write('src/mock-logger.js', `${api}export const mockLogger = () => ({\n  service: 'test',\n  info: fn(),\n  logs: fn().mockReturnValue([{ at: new Date().toISOString() }]),\n});\n`);
    git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
    const rows = await prReport({ repo: tmp, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
    const recs = rows.find((r) => r.file === 'src/mock-logger.js' && r.unit === 'mockLogger')?.records ?? [];
    const t = recs.find((r) => r.kind === 'new:proposed-test'), cov = recs.filter((r) => r.kind === 'new:coverage');
    const throwsLine = (t?.text ?? '').split('\n').find((l) => /mockLogger\(\)\)?\.?.*toThrow|expect\(\(\) => mockLogger\(\)\)\.toThrow/.test(l)) ?? null;
    say(!throwsLine, `${dialect}: no written case asserts that mockLogger throws (${throwsLine ? throwsLine.trim().slice(0, 120) : t ? 'a test without such a case' : 'no test'})`);
    const named = JSON.stringify(recs).includes("runner's own module");
    say(named, `${dialect}: the record names the runner's own module as why the thrown cases are not stated (${cov.map((r) => String(r.reason ?? '').slice(0, 160)).join(' | ') || (t ? 'a test record' : 'none')})`);
    if (dialect === 'vitest') {
      if (!REAL) console.log('UNVERIFIED vitest: the real runner (set LEAN_REAL_VITEST to a node_modules holding vitest)');
      else if (!t) console.log('vitest: no test written, nothing for the real runner to run');
      else {
        const dir = path.join(tmp, 'real'); fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
        fs.copyFileSync(path.join(tmp, 'src/mock-logger.js'), path.join(dir, 'src/mock-logger.js'));
        fs.writeFileSync(path.join(dir, 'src', path.basename(t.file)), t.text);
        fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'real', private: true, type: 'module' }));
        fs.symlinkSync(REAL, path.join(dir, 'node_modules'));
        const r = spawnSync(process.execPath, [path.join(REAL, 'vitest', 'vitest.mjs'), 'run', '--root', dir, '--dir', 'src'], { cwd: dir, encoding: 'utf8', timeout: 120000, env: { ...process.env, CI: '1' } });
        const out = (r.stdout + r.stderr).split('\n').filter((l) => /Tests|FAIL|AssertionError|did not throw|to throw/.test(l)).slice(0, 4).join(' | ');
        say(r.status === 0, `vitest: the written test passes in the real vitest of ${REAL} (exit ${r.status}: ${out.slice(0, 300)})`);
      }
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`fake-throws: ${checks} checks, ${bad ? bad + ' FAILED' : 'all pass'}`);
process.exit(bad ? 1 : 0);
