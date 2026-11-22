#!/usr/bin/env node
// tests/preview-loads-nothing.mjs (m-hard-ask, design/host-closed.md "a preview loads nothing of the repository", the lead's
// ruling of 22 Nov): a preview starts no closed second process, so it must load NO code of the repository or its install.
// A stand-in repository whose install holds a stand-in component compiler (its own text: it writes a marker when it is
// LOADED, naming whether its process refuses code made from a string) and a changed component file. Counted:
//   1. pr.mjs --preview: no marker (nothing of the repository loaded); the component file's rows name the preview's reason
//   2. the guard: in that preview, the one place lean resolves a compiler from the repository refused (the reason's words)
//   3. pr.mjs (a normal run): the stand-in compiler IS loaded, and only in a process that refuses code made from a string
// `node tests/preview-loads-nothing.mjs` passes; `--break` (LEAN_BREAK=preview-loads-nothing) must fail at 1.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), pr = path.join(here, '..', 'pr.mjs');
const BREAK = process.argv.includes('--break');
const env = { ...process.env, LEAN_NET: 'deny', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'preview-loads-nothing' : null].filter(Boolean).join(',') };
if (!env.LEAN_BREAK) delete env.LEAN_BREAK;
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'preview-loads-nothing-'));
const repo = path.join(tmp, 'repo'), marker = path.join(tmp, 'loaded.txt');
const git = (...a) => { const r = spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${a[0]}: ${r.stderr}`); };
fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
git('init', '-q');
fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules\n');
fs.writeFileSync(path.join(repo, 'src', 'A.vue'), '<template><p>{{ n }}</p></template>\n<script setup lang="ts">\nconst n = 1;\n</script>\n');
git('add', '-A'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base');
fs.writeFileSync(path.join(repo, 'src', 'A.vue'), '<template><p>{{ n }}</p></template>\n<script setup lang="ts">\nconst n = 2;\n</script>\n');
git('add', '-A'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'head');
// the stand-in compiler in the repository's install: loading it writes the marker (one line per load)
const pkg = path.join(repo, 'node_modules', '@vue', 'compiler-sfc'); fs.mkdirSync(pkg, { recursive: true });
fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({ name: '@vue/compiler-sfc', version: '0.0.0-stand-in', main: 'index.js' }));
fs.writeFileSync(path.join(pkg, 'index.js'), `const fs = require('node:fs'); let closed = false; try { Function('return 0'); } catch { closed = true; }
try { fs.appendFileSync(${JSON.stringify(marker)}, 'loaded closed=' + closed + ' by ' + require('node:path').basename(process.argv[1] ?? '') + (process.argv.includes('--ledger-worker') ? ' ledger-worker' : '') + '\\n'); } catch { /* a process that may not write */ }
module.exports = { parse() { throw new Error('a stand-in compiler'); }, compileScript() { throw new Error('a stand-in compiler'); } };\n`);
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const runPr = (extra, out) => spawnSync(process.execPath, [pr, '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--no-project', '--fresh', ...extra, '--json', out], { encoding: 'utf8', env, cwd: here });
const rowsOf = (f) => { try { const d = JSON.parse(fs.readFileSync(f, 'utf8')); return Array.isArray(d) ? d : d.rows ?? []; } catch { return []; } };
{
  const out = path.join(tmp, 'preview.json'); const p = runPr(['--preview'], out);
  const loads = fs.existsSync(marker) ? fs.readFileSync(marker, 'utf8').trim().split('\n') : [];
  const rows = rowsOf(out).filter((r) => String(r.file).endsWith('A.vue'));
  check(p.status === 0 && loads.length === 0, `1. a preview loads nothing of the repository: exit ${p.status}, marker ${loads.length ? JSON.stringify(loads) : 'none'}`);
  check(rows.length > 0 && rows.every((r) => /a preview loads no compiler of the repository/.test(String(r.reason ?? ''))), `2. the component file's rows say why (${rows.map((r) => `${r.coverage}: ${String(r.reason ?? '').slice(0, 90)}`).join(' | ').slice(0, 260)})`);
  fs.rmSync(marker, { force: true });
}
if (!BREAK) {
  const out = path.join(tmp, 'run.json'); const p = runPr([], out);
  const loads = fs.existsSync(marker) ? fs.readFileSync(marker, 'utf8').trim().split('\n') : [];
  check(loads.length > 0 && loads.every((l) => l.startsWith('loaded closed=true ')), `3. a normal run loads the stand-in compiler only closed: exit ${p.status}, loads ${JSON.stringify(loads).slice(0, 200)}`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `preview-loads-nothing: ${bad} of ${n} check(s) failed` : `preview-loads-nothing: ${n} checks pass`);
process.exit(bad ? 1 : 0);
