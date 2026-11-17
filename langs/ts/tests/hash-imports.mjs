#!/usr/bin/env node
// (lane r3-hash-imports) A package.json "imports" specifier (`#lib/x`) is the package's own file. lean's new-unit loader
// held it as a handle, so nothing past it was read; in the runner the real chain loaded, down to a module that only the
// framework's runtime gives, and the written test failed at load (immich's admin/backups route pages, the cp11-a pass).
// The fixture: a page imports `#lib/label.js`, which imports `./tag.js`, which imports `$app/env/public` (a module the
// checkout cannot resolve); a read of the environment's names, which no test restates, makes the test the observed
// form, which mocks only what fails to load. Checks, on a pull request that adds the page:
//   - lean's load reads the chain: no request on `module:#lib/…` in the unit's records;
//   - the written test mocks the module at the chain's end (`$app/env/public`) and not the package's own file;
//   - with LEAN_REAL_VITEST=<a node_modules holding vitest> (a stored install; nothing is installed here), the written test
//     passes in that real vitest; without it, that part is reported unverified.
//   node langs/ts/tests/hash-imports.mjs           green
//   node langs/ts/tests/hash-imports.mjs --break   red (LEAN_BREAK=hash-imports: the handle, as before)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'hash-imports'].filter(Boolean).join(',');
const { prReport } = await import('../pr.mjs');
let bad = 0, checks = 0;
const say = (c, m) => { checks++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };
const REAL = process.env.LEAN_REAL_VITEST || null;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hash-imports-'));
const git = (...args) => { const r = spawnSync('git', ['-C', tmp, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'test', GIT_AUTHOR_EMAIL: 'test@localhost', GIT_COMMITTER_NAME: 'test', GIT_COMMITTER_EMAIL: 'test@localhost' } }); if (r.status !== 0) { console.error(r.stderr); process.exit(2); } return r.stdout.trim(); };
const write = (rel, text) => { fs.mkdirSync(path.dirname(path.join(tmp, rel)), { recursive: true }); fs.writeFileSync(path.join(tmp, rel), text); };
try {
  git('init', '-q');
  write('package.json', JSON.stringify({ name: 'hash-imports-fixture', private: true, type: 'module', imports: { '#lib/*': './src/lib/*' }, scripts: { test: 'vitest run' }, devDependencies: { vitest: '^3.0.0' } }));
  write('src/lib/tag.js', "import { env } from '$app/env/public';\nexport const tag = (x) => (env ? '' : '-') + '<' + x + '>' + (Object.keys(process.env).length >= 0 ? '' : '?');\n");
  write('src/lib/label.js', "import { tag } from './tag.js';\nexport const label = (x) => tag(String(x)).toUpperCase();\n");
  git('add', '-A'); git('commit', '-qm', 'base'); const base = git('rev-parse', 'HEAD');
  write('src/page.js', "import { label } from '#lib/label.js';\nexport function title(x) {\n  return `${label(x)}!`;\n}\n");
  git('add', '-A'); git('commit', '-qm', 'head'); const head = git('rev-parse', 'HEAD');
  const rows = await prReport({ repo: tmp, base, head, n: 10, dafnySeconds: 5, runsDir: path.join(tmp, '.runs'), cacheDir: path.join(tmp, '.cache') });
  const row = rows.find((r) => r.file === 'src/page.js' && r.unit === 'title');
  const recs = row?.records ?? [], t = recs.find((r) => r.kind === 'new:proposed-test');
  const held = JSON.stringify(recs).match(/module:#lib[^"]*/g) ?? [];
  say(!!row && held.length === 0, `lean's load reads the chain past #lib/label.js: no request on module:#lib in the records (${row ? held.slice(0, 2).join(', ') || 'none' : 'no row'})`);
  const mocks = [...(t?.text ?? '').matchAll(/vi\.mock\("([^"]+)"/g)].map((m) => m[1]);
  say(!!t && mocks.includes('$app/env/public') && !mocks.some((m) => m.startsWith('#')), `the written test mocks the module at the chain's end and not the package's own file (mocks: ${JSON.stringify(mocks)}${t ? '' : '; no test: ' + JSON.stringify(recs.map((r) => [r.kind, String(r.reason ?? '').slice(0, 100)]))})`);
  if (!REAL) console.log('UNVERIFIED the real runner (set LEAN_REAL_VITEST to a node_modules holding vitest)');
  else if (!t) say(false, 'no test to run in the real vitest');
  else {
    fs.writeFileSync(path.join(tmp, 'src', path.basename(t.file)), t.text);
    fs.symlinkSync(REAL, path.join(tmp, 'node_modules'));
    const r = spawnSync(process.execPath, [path.join(REAL, 'vitest', 'vitest.mjs'), 'run', '--root', tmp, '--dir', 'src'], { cwd: tmp, encoding: 'utf8', timeout: 120000, env: { ...process.env, CI: '1' } });
    const out = (r.stdout + r.stderr).replace(/\x1b\[[0-9;]*m/g, '');
    say(r.status === 0 && /Tests\s+1 passed/.test(out), `the written test passes (not skipped) in the real vitest of ${REAL} (exit ${r.status}: ${out.split('\n').filter((l) => /Tests|FAIL|Error/.test(l)).slice(0, 3).join(' | ').slice(0, 260)})`);
  }
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`hash-imports: ${checks} checks, ${bad ? bad + ' FAILED' : 'all pass'}`);
process.exit(bad ? 1 : 0);
