#!/usr/bin/env node
// (lane r3-call-counts) A guard: a written case counts the calls of the unit's own call. The repository's runner makes a
// mock before the import, so a call the module's import chain makes while it loads is counted in the case too ("expected
// to be called 1 times, but got 2 times" in a real vitest, by hand). Batch 14 clears the counted stubs' calls before each
// case when lean's load called them (hs-load-closers-2, d0aef97184); this test keeps that rule in the form the lane built:
// a file the module imports calls the stub in a microtask while it loads. (cline's 17-against-1 count in the cp11-a pass
// is not this form as far as lean's load shows: its cause is unproven and stays open.)
// Checks, in vitest and jest:
//   - each written case that counts a stub's calls clears them before it calls `show`;
//   - the written test passes in lean's runner model (jest: none failed; lean's model selects no jest case here);
//   - with LEAN_REAL_VITEST=<a node_modules holding vitest> (a stored install; nothing is installed here) the written
//     vitest test passes in that real vitest; without it, that part is reported unverified.
//   node langs/ts/tests/calls-own-case.mjs           green
//   node langs/ts/tests/calls-own-case.mjs --break   red (LEAN_BREAK=hs-load-closers-2-load-made: the load-made rule off)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'hs-load-closers-2-load-made'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
let bad = 0, checks = 0;
const say = (c, m) => { checks++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };
const REAL = process.env.LEAN_REAL_VITEST || null;
for (const dialect of ['vitest', 'jest']) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `calls-own-case-${dialect}-`));
  const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
  const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
  try {
    git('init', '-q');
    write('package.json', JSON.stringify({ name: `calls-own-case-${dialect}`, private: true, type: 'module', scripts: { test: dialect === 'jest' ? 'jest' : 'vitest run' }, dependencies: { 'tags-kit': '^1.0.0' }, devDependencies: dialect === 'jest' ? { jest: '^29.0.0' } : { vitest: '^3.0.0' } }));
    write('src/other.js', 'export const two = 2;\n');
    git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
    write('src/boot.js', "import { tag } from 'tags-kit';\nPromise.resolve().then(() => tag('boot'));\nexport const ready = true;\n");
    write('src/label.js', "import { tag } from 'tags-kit';\nimport { ready } from './boot.js';\nexport function show(x) {\n  return ready && typeof x === 'number' ? tag(String(x)) : 'none';\n}\n");
    git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
    const rows = await prReport({ repo: tmp, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
    const recs = rows.find((r) => r.file === 'src/label.js' && r.unit === 'show')?.records ?? [];
    const t = recs.find((r) => r.kind === 'new:proposed-test');
    const text = t?.text ?? '';
    say(!!t && t.dialect === dialect, `${dialect}: a test of show is written (${t ? t.dialect : JSON.stringify(recs.map((r) => [r.kind, r.reason ?? '']))})`);
    // every case that counts a stub's calls clears that stub's calls before the unit's own call
    const cases = text.split(/\n  it\(/).slice(1);
    const counting = cases.filter((c) => /toHaveBeenCalledTimes\(/.test(c));
    const cleared = counting.filter((c) => { const k = c.search(/\.mockClear\(\)|\b(?:vi|jest)\.clearAllMocks\(\)/), j = c.search(/expect\((?:\(\) => )?show\(/); return k >= 0 && j >= 0 && k < j; });
    say(counting.length > 0 && cleared.length === counting.length, `${dialect}: each of the ${counting.length} case(s) that count a stub's calls clears them before its own call (${cleared.length} do)`);
    say(!!t && t.check && t.check.failed === 0 && (dialect === 'jest' || t.check.passed > 0), `${dialect}: the written test passes in lean's runner model (${JSON.stringify(t?.check)})`);
    if (dialect === 'vitest') {
      if (!REAL) { console.log('UNVERIFIED vitest: the real runner (set LEAN_REAL_VITEST to a node_modules holding vitest)'); }
      else {
        const dir = path.join(tmp, 'real'); fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
        for (const f of ['label.js', 'boot.js']) fs.copyFileSync(path.join(tmp, 'src', f), path.join(dir, 'src', f));
        fs.writeFileSync(path.join(dir, 'src', path.basename(t.file)), text);
        fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'real', private: true, type: 'module' }));
        fs.symlinkSync(REAL, path.join(dir, 'node_modules'));
        const r = spawnSync(process.execPath, [path.join(REAL, 'vitest', 'vitest.mjs'), 'run', '--root', dir, '--dir', 'src'], { cwd: dir, encoding: 'utf8', timeout: 120000, env: { ...process.env, CI: '1' } });
        const out = (r.stdout + r.stderr).split('\n').filter((l) => /Tests|FAIL|AssertionError|called .* times/.test(l)).slice(0, 4).join(' | ');
        say(r.status === 0, `vitest: the written test passes in the real vitest of ${REAL} (exit ${r.status}: ${out.slice(0, 300)})`);
      }
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
console.log(`calls-own-case: ${checks} checks, ${bad ? bad + ' FAILED' : 'all pass'}`);
process.exit(bad ? 1 : 0);
