#!/usr/bin/env node
// (lane r3-checks, design/removed-imports.md) A removed unit's references carry its import edges on each side. A two-commit
// repository:
//   gone     lib.js removes `gone`; at the parent use.js imports it from ./lib.js and the change edits use.js so it no longer
//            does; other.js declares its own `gone` and is not changed: parent importers [use.js, changed], head importers
//            none, head declares [other.js, not changed]
//   kept     lib.js removes `kept`; keep.js imports it at the parent and still at the head (not changed): head importers
//            [keep.js]
//   moved    lib.js removes `moved` and the change adds home.js declaring it, which lib.js now imports: head declares
//            [home.js, changed], own `importsOther`
//   bag.js   a deleted file; at the parent all.js imports * from "./bag" and is changed to drop it: parent importers
//            [all.js, changed], head importers none
//   Box.m    a member: unread (reached through its object)
//   node langs/ts/tests/removed-imports.mjs           every check green
//   node langs/ts/tests/removed-imports.mjs --break   under LEAN_BREAK=removed-imports every check red
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const brk = process.argv.includes('--break');
let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${brk ? ' (red wanted)' : ''}: ${got}`); };
const dir = fs.mkdtempSync(path.join(here, '..', '.removed-imports-'));
try {
  const repo = path.join(dir, 'repo'); fs.mkdirSync(repo);
  const git = (...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  git('init', '-q', '.'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't');
  const w = (f, t) => fs.writeFileSync(path.join(repo, f), t);
  w('lib.js', 'export function gone(x) {\n  return x + 1;\n}\nexport function kept(x) {\n  return x * 2;\n}\nexport function moved(x) {\n  return x - 3;\n}\nexport function live(x) {\n  return moved(x) - 1;\n}\nexport class Box {\n  m() {\n    return 1;\n  }\n  n() {\n    return 2;\n  }\n}\n');
  w('use.js', 'import { gone } from "./lib.js";\nexport const two = gone(1);\n');
  w('other.js', 'export function gone(x) {\n  return -x;\n}\n');
  w('keep.js', 'import { kept } from "./lib";\nexport const four = kept(2);\n');
  w('bag.js', 'export function unused() {\n  return 7;\n}\n');
  w('all.js', 'import * as bag from "./bag";\nexport const seven = bag.unused();\n');
  git('add', '.'); git('commit', '-qm', 'a');
  w('lib.js', 'import { moved } from "./home.js";\nexport function live(x) {\n  return moved(x) - 2;\n}\nexport class Box {\n  n() {\n    return 2;\n  }\n}\n');
  w('home.js', 'export function moved(x) {\n  return x - 3;\n}\n');
  w('use.js', 'export const two = 2;\n');
  w('all.js', 'export const seven = 7;\n');
  fs.rmSync(path.join(repo, 'bag.js'));
  git('add', '-A'); git('commit', '-qm', 'b');
  const out = path.join(dir, 'r.json');
  const env = { ...process.env, LC_ALL: 'en_US.UTF-8', LEAN_BREAK: brk ? 'removed-imports' : '' };
  spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--n', '5', '--dafny-seconds', '5', '--json', out, '--out', path.join(dir, 'r.md')], { encoding: 'utf8', env, timeout: 300000 });
  let rows = []; try { rows = JSON.parse(fs.readFileSync(out, 'utf8')).rows; } catch { /* none */ }
  const imp = (file, unit) => rows.find((r) => r.file === file && r.unit === unit)?.references?.imports;
  const files = (x) => JSON.stringify((x ?? []).map((e) => [e.file, e.changed]));
  const g = imp('lib.js', 'gone'), k = imp('lib.js', 'kept'), m = imp('lib.js', 'moved'), b = imp('bag.js', 'unused'), x = imp('lib.js', 'Box.m');
  const okG = !!g && files(g.parent?.importers) === '[["use.js",true]]' && files(g.head?.importers) === '[]' && files(g.head?.declares) === '[["other.js",false]]' && g.own === 'none';
  const okK = !!k && files(k.parent?.importers) === '[["keep.js",false]]' && files(k.head?.importers) === '[["keep.js",false]]';
  const okM = !!m && files(m.head?.declares) === '[["home.js",true]]' && files(m.head?.importers) === '[]' && m.own === 'importsOther';
  const okB = !!b && files(b.parent?.importers) === '[["all.js",true]]' && files(b.head?.importers) === '[]' && b.own === 'deleted';
  const okX = !!x && /member/.test(String(x.unread));
  say(brk ? !okG : okG, 'gone: its parent importer is a changed file, nothing imports it at the head, another binding declares it', JSON.stringify(g ?? null));
  say(brk ? !okK : okK, 'kept: an unchanged file still imports it at the head', JSON.stringify(k ?? null));
  say(brk ? !okM : okM, 'moved: the change adds its new home, which its own file now imports', JSON.stringify(m ?? null));
  say(brk ? !okB : okB, 'bag.js: a deleted file whose namespace importer the change edits', JSON.stringify(b ?? null) + ' rows ' + JSON.stringify(rows.filter((r) => r.file === 'bag.js').map((r) => [r.unit, r.decision])));
  say(brk ? !okX : okX, 'Box.m: a member is reached through its object, unread', JSON.stringify(x ?? null));
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
