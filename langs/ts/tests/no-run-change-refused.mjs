#!/usr/bin/env node
// (lane m-hard-survivors, design/no-run-change.md) the no-run-change rule on a unit the lint refuses, through pr.mjs: a
// bounded PASS whose change holds no statement lane B marks and whose unit's runtime text is equal on both sides is
// PASS-typed "no executable change" whatever path built its row. Before, pr.mjs's path for a lint-refused unit built the
// certificate without unitRunEqual, so reach-row.mjs reachRule never saw it and the row stayed ASK "the change holds no
// statement lane B marks". Two untyped JavaScript units (the lint refuses both): (1) a function whose only change is the
// export word; (2) a method of an object literal whose only change is the comma before a new empty sibling method.
//   node tests/no-run-change-refused.mjs           passes
//   node tests/no-run-change-refused.mjs --break   runs with LEAN_BREAK=no-run-change and must fail
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const env = { ...process.env, ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'no-run-change'].filter(Boolean).join(',') } : {}) };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'no-run-change-refused-'));
const dir = path.join(tmp, 'repo'); fs.mkdirSync(dir);
const git = (args) => { const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr}`); return r.stdout.trim(); };
git(['init', '-q']); git(['config', 'user.email', 'nrc@lean']); git(['config', 'user.name', 'nrc']);
const body = 'function shown(n, ...more) {\n  const m = JSON.stringify({ n, k: more.length });\n  return m;\n}\n';
const visitors = (tail) => `export const visitors = {\n  pick(node, context) {\n    const out = [node, context];\n    return out.length;\n  }${tail}\n};\n`;
fs.writeFileSync(path.join(dir, 'a.js'), body + 'export { shown };\n');
fs.writeFileSync(path.join(dir, 'b.js'), visitors(''));
git(['add', '.']); git(['commit', '-q', '-m', 'base']);
const base = git(['rev-parse', 'HEAD']);
fs.writeFileSync(path.join(dir, 'a.js'), 'export ' + body);
fs.writeFileSync(path.join(dir, 'b.js'), visitors(',\n  skip() {\n    // nothing to read\n  }'));
git(['commit', '-q', '-am', 'head']);
const out = path.join(tmp, 'run'); fs.mkdirSync(out);
const p = spawnSync(process.execPath, [path.join(lean, 'pr.mjs'), '--repo', dir, '--base', base, '--head', git(['rev-parse', 'HEAD']), '--n', '8', '--dafny-seconds', '5', '--no-project', '--fresh',
  '--runs-dir', path.join(out, 'runs'), '--cache-dir', path.join(out, 'cache'), '--json', path.join(out, 'report.json')], { env, encoding: 'utf8', timeout: 600000 });
let rep = null; try { rep = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); } catch { /* none */ }
let failed = 0; const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) failed++; };
const row = (unit) => (rep?.rows ?? []).find((x) => x.unit === unit) ?? {};
const show = (r) => `${r.verdict} ${r.coverage} | ${String(r.reason ?? '').slice(0, 140)}`;
ok(!!rep, `pr.mjs wrote a report (exit ${p.status}${rep ? '' : `; ${String(p.stderr).slice(-300)}`})`);
const s = row('shown'), v = row('visitors.pick');
ok(/^refused:/.test(s.coverage ?? '') && s.verdict === 'PASS-typed' && /no executable change/.test(s.reason ?? ''), `the export word added to a refused unit: PASS-typed, no executable change (${show(s)})`);
ok(/^refused:/.test(v.coverage ?? '') && v.verdict === 'PASS-typed' && /no executable change/.test(v.reason ?? ''), `a comma before a new sibling method of a refused unit: PASS-typed, no executable change (${show(v)})`);
fs.rmSync(tmp, { recursive: true, force: true });
if (failed) { console.log(`no-run-change-refused: ${failed} check(s) failed${BREAK ? ' (as the break must)' : ''}`); process.exit(1); }
console.log('no-run-change-refused: 3 checks pass');
