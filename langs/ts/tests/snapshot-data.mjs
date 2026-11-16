#!/usr/bin/env node
// (lane r3-snapshot, design/snapshot-data.md) lean's copy of a version (ci/supervise.mjs materializeSources) holds every
// tracked file a module of it requires or imports by a relative path, data files included. A two-commit repository:
//   pick.js   a new file that requires a sibling ./data.json (and ./rates, which Node resolves to ./rates.json): read as
//             a new unit, not refused; lean before refused it with "Cannot find module './data.json'"
//   node langs/ts/tests/snapshot-data.mjs           green
//   node langs/ts/tests/snapshot-data.mjs --break   under LEAN_BREAK=snapshot-data the module is not found again: red
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const brk = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(here, '..', '.snapshot-data-'));
let ok = false, got = '';
try {
  const repo = path.join(dir, 'repo'); fs.mkdirSync(path.join(repo, 'lib'), { recursive: true });
  const git = (...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  git('init', '-q', '.'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't');
  const w = (f, t) => fs.writeFileSync(path.join(repo, f), t);
  w('package.json', '{ "name": "snapshot-data-fixture", "private": true }\n');
  w('lib/data.json', '{ "a": 1, "b": 2 }\n'); w('lib/rates.json', '{ "a": 10 }\n');
  const pick = (k) => `const data = require('./data.json');\nconst rates = require('./rates');\nfunction pick(key) {\n  return ((data[key] ?? 0) + (rates[key] ?? 0)) * ${k};\n}\nmodule.exports = { pick };\n`;
  git('add', '.'); git('commit', '-qm', 'a');
  w('lib/pick.js', pick(2)); w('lib/old.js', 'module.exports = { one: 1 };\n'); git('add', '.'); git('commit', '-qm', 'b'); // pick.js is new: lean reads it as a new unit
  w('lib/old.js', 'module.exports = { one: 2 };\n'); git('commit', '-qam', 'c');
  const out = path.join(dir, 'r.json');
  const env = { ...process.env, LC_ALL: 'en_US.UTF-8', LEAN_BREAK: brk ? 'snapshot-data' : '' };
  spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', 'HEAD~2', '--head', 'HEAD', '--n', '10', '--dafny-seconds', '5', '--json', out, '--out', path.join(dir, 'r.md')], { encoding: 'utf8', env, timeout: 300000 });
  let rows = []; try { rows = JSON.parse(fs.readFileSync(out, 'utf8')).rows; } catch { /* none */ }
  const r = rows.find((x) => x.file === 'lib/pick.js' && x.unit === 'pick');
  ok = !!r && r.verdict !== 'REFUSE' && !/Cannot find module/.test(JSON.stringify(r));
  got = `${r?.verdict ?? 'no row'}: ${String(r?.reason ?? '').slice(0, 160)}`;
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
const pass = brk ? !ok : ok;
console.log(`${pass ? 'PASS' : 'FAIL'} a module that requires a sibling .json reads it from lean's copy${brk ? ' (red wanted)' : ''}: ${got}`);
process.exit(pass ? 0 : 1);
