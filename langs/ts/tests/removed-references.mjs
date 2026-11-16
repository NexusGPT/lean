#!/usr/bin/env node
// (lane r3-removed, design/removed-references.md) A removed unit no comparison holds carries what names it: its file at
// the parent and at the head, and the other files of each side (git grep -w -F). A two-commit repository:
//   dead      a function the change removes and nothing names on either side: references all zero; lib.js is the
//             package's public entry (its main), and the row names that (a consumer outside the repository is not seen)
//   kept      a removed function another file still names at the head: that file is listed (counts.head 1)
//   get       a removed function whose name is a common word another file uses (`map.get(k)`): counted, so it stays open
//   gone.js   a file the change deletes and no other file names by its stem: its unit's references are zero, the file's too
//   node langs/ts/tests/removed-references.mjs           every check green
//   node langs/ts/tests/removed-references.mjs --break   under LEAN_BREAK=removed-references every check red
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const brk = process.argv.includes('--break');
let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${brk ? ' (red wanted)' : ''}: ${got}`); };
const dir = fs.mkdtempSync(path.join(here, '..', '.removed-references-'));
try {
  const repo = path.join(dir, 'repo'); fs.mkdirSync(repo);
  const git = (...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  git('init', '-q', '.'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't');
  const w = (f, t) => fs.writeFileSync(path.join(repo, f), t);
  w('lib.js', 'export function get(x) {\n  return x;\n}\nexport function dead(x) {\n  return x + 1;\n}\nexport function kept(x) {\n  return x * 2;\n}\nexport function live(x) {\n  return x - 1;\n}\n');
  w('use.js', 'import { kept } from "./lib.js";\nexport const four = kept(2);\nexport const m = new Map();\nexport const one = m.get(1);\n');
  w('package.json', '{ "name": "fx", "type": "module", "main": "lib.js" }\n'); // lib.js is the package's public entry: its row says so
  w('gone.js', 'export function unused() {\n  return 7;\n}\n');
  git('add', '.'); git('commit', '-qm', 'a');
  w('lib.js', 'export function live(x) {\n  return x - 2;\n}\n');
  fs.rmSync(path.join(repo, 'gone.js'));
  git('add', '-A'); git('commit', '-qm', 'b');
  const out = path.join(dir, 'r.json');
  const env = { ...process.env, LC_ALL: 'en_US.UTF-8', LEAN_BREAK: brk ? 'removed-references' : '' };
  spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--n', '5', '--dafny-seconds', '5', '--json', out, '--out', path.join(dir, 'r.md')], { encoding: 'utf8', env, timeout: 300000 });
  let rows = []; try { rows = JSON.parse(fs.readFileSync(out, 'utf8')).rows; } catch { /* none */ }
  const row = (file, unit) => rows.find((r) => r.file === file && r.unit === unit);
  const zero = (x) => !!x && x.parentFile === 0 && x.headFile === 0 && x.counts?.base === 0 && x.counts?.head === 0;
  const d = row('lib.js', 'dead')?.references, k = row('lib.js', 'kept')?.references, g = row('gone.js', 'unused')?.references;
  const c = row('lib.js', 'get')?.references, okC = !!c && c.counts?.head === 1 && c.first?.head === 'use.js:4';
  const okD = zero(d) && d.publicEntry === 'package.json' && !g?.publicEntry, okK = !!k && k.counts?.head === 1 && k.otherFiles?.head?.includes('use.js') && k.first?.head === 'use.js:1', okG = zero(g) && g.file?.word === 'gone' && g.file?.counts?.base === 0 && g.file?.counts?.head === 0;
  say(brk ? !okD : okD, 'dead: a removed unit nothing names on either side has zero references', JSON.stringify(d ?? null));
  say(brk ? !okK : okK, 'kept: a removed unit another file still names lists that file', JSON.stringify(k ?? null));
  say(brk ? !okC : okC, 'get: a removed function whose name is a common word used elsewhere is counted, with its first place', JSON.stringify(c ?? null));
  say(brk ? !okG : okG, 'gone.js: a deleted file no other file names has zero references', JSON.stringify(g ?? null) + ' rows ' + JSON.stringify(rows.filter((r) => r.file === 'gone.js').map((r) => [r.unit, r.decision])));
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
