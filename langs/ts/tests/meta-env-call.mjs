#!/usr/bin/env node
// (the lead, 24 Nov, design/env-draw.md "A read at a call") on the pair path a name of `import.meta.env` is the process
// model's only when something set or fixed it (the load read it, the environment sets it, lean drew it for the load, the
// program wrote it); any other name read at a call is undefined on every input. Before the ruling the model drew a value
// at each call for such a name, and the input search, which cannot aim it, lost a changed line it reached before.
// Stand-in repositories under a vitest manifest, through the pull-request driver (pr.mjs), as tests/env-draw.mjs.
//   node tests/meta-env-call.mjs            green
//   node tests/meta-env-call.mjs --break    LEAN_BREAK=meta-env-call: every read is the process model's (red on checks 1 and 2)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'meta-env-call' : null].filter(Boolean).join(',') };
const here = path.dirname(fileURLToPath(import.meta.url)), pr = path.join(here, '..', 'pr.mjs');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'meta-env-call-'));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
// each form is the unit's file for a factor k (the base's is 2, the head's is 3)
const FORMS = {
  // a guard on a name nothing sets: every input passes it, the change shows on the first input
  unset: (k) => `export function scaled(n: number): number {\n  const shown = import.meta.env.VITE_SHOW;\n  if (shown !== undefined) {\n    return n * 7;\n  }\n  return n * ${k};\n}\n`,
  // the change stands behind a value nothing sets: no input reaches it, and the row says which condition
  setOnly: (k) => `export function scaled(n: number): number {\n  const shown = import.meta.env.VITE_SHOW;\n  if (shown === undefined) {\n    return n * 7;\n  }\n  return n * ${k};\n}\n`,
  // the program writes the name and reads it back: its own value
  written: (k) => `export function scaled(n: number): number {\n  import.meta.env.VITE_SHOW = 'on';\n  const shown = import.meta.env.VITE_SHOW;\n  if (shown !== 'on') {\n    return n * 7;\n  }\n  return n * ${k};\n}\n`,
  // the load read the name: a call reads what the load read
  loadRead: (k) => `const AT_LOAD = import.meta.env.VITE_SHOW;\nexport function scaled(n: number): number {\n  if (import.meta.env.VITE_SHOW !== AT_LOAD) {\n    return n * 7;\n  }\n  return n * ${k};\n}\n`,
};
const git = (repo, ...a) => { const r = spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${a[0]}: ${r.stderr}`); };
const commit = (repo, m) => { git(repo, 'add', '-A'); git(repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', m); };
const rowOf = (form) => {
  const repo = path.join(tmp, form); fs.mkdirSync(path.join(repo, 'src'), { recursive: true }); git(repo, 'init', '-q');
  fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ name: 'standin', private: true, scripts: { test: 'vitest run' }, devDependencies: { vitest: '^2.0.0' } })); fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules\n');
  fs.writeFileSync(path.join(repo, 'src/app.ts'), FORMS[form](2)); commit(repo, 'base');
  fs.writeFileSync(path.join(repo, 'src/app.ts'), FORMS[form](3)); commit(repo, 'head');
  const out = path.join(tmp, `${form}.json`);
  const r = spawnSync(process.execPath, [pr, '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--no-project', '--fresh', '--json', out], { encoding: 'utf8', env, cwd: here, timeout: 600000 });
  let rows = []; try { const d = JSON.parse(fs.readFileSync(out, 'utf8')); rows = Array.isArray(d) ? d : d.rows ?? []; } catch { /* no rows: the checks say so */ }
  const row = rows.find((x) => x.unit === 'scaled') ?? null;
  return { row, text: JSON.stringify({ status: r.status, verdict: row?.verdict ?? null, input: row?.witness?.input ?? null, reason: String(row?.reason ?? '').slice(0, 220) }) };
};
{ const { row, text } = rowOf('unset');
  ok(row?.verdict === 'WITNESS' && row?.witness?.input === 0, `a guard on a name nothing sets: every input passes it, the change is found on input 0 (got ${text})`); }
{ const { row, text } = rowOf('setOnly');
  ok(row?.verdict === 'ASK' && /changed code the runs never reached/.test(row?.reason ?? '') && /never took its false branch/.test(row?.reason ?? ''), `a change behind a value nothing sets: the row is open and names the condition, never a pass (got ${text})`); }
{ const { row, text } = rowOf('written');
  ok(row?.verdict === 'WITNESS', `a name the program wrote reads its own value at the call: the change is found (got ${text})`); }
{ const { row, text } = rowOf('loadRead');
  ok(row?.verdict === 'WITNESS', `a name the load read reads the same at a call: the change is found (got ${text})`); }
fs.rmSync(tmp, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`meta-env-call: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break meta-env-call: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
