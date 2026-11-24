#!/usr/bin/env node
// (the lead, 24 Nov, design/env-draw.md "A file of the pair") `import.meta.env` is the process model's object in a file of
// the pair under check alone. A module the unit imports reads it as before the join of the environment values (an empty
// object's member), so its behaviour under the unit does not change with the join.
// Stand-in repositories under a vitest manifest, through the pull-request driver (pr.mjs), as tests/env-draw.mjs.
//   node tests/meta-env-own.mjs            green
//   node tests/meta-env-own.mjs --break    LEAN_BREAK=meta-env-own: in every file, as the join had it (red on check 1)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const BREAK = process.argv.includes('--break');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'meta-env-own' : null].filter(Boolean).join(',') };
const here = path.dirname(fileURLToPath(import.meta.url)), pr = path.join(here, '..', 'pr.mjs');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'meta-env-own-'));
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
// each form: the files of a repository for a factor k (the base's is 2, the head's is 3); the unit is `scaled` of src/app.ts
const FORMS = {
  // a module the unit imports reads the runner's key at its load, and the unit's changed line stands behind its value
  collaborator: (k) => ({ 'src/config.ts': `export const MODE = import.meta.env.MODE;\n`, 'src/app.ts': `import { MODE } from './config';\nexport function scaled(n: number): number {\n  if (MODE === 'test') {\n    return n * 7;\n  }\n  return n * ${k};\n}\n` }),
  // the unit's own module reads the runner's key at its load: the runner's value, as the join gave it
  own: (k) => ({ 'src/app.ts': `const MODE = import.meta.env.MODE;\nexport function scaled(n: number): number {\n  if (MODE !== 'test') {\n    return n * 7;\n  }\n  return n * ${k};\n}\n` }),
};
const git = (repo, ...a) => { const r = spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${a[0]}: ${r.stderr}`); };
const commit = (repo, m) => { git(repo, 'add', '-A'); git(repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', m); };
const rowOf = (form) => {
  const repo = path.join(tmp, form); fs.mkdirSync(path.join(repo, 'src'), { recursive: true }); git(repo, 'init', '-q');
  const put = (k) => { for (const [rel, text] of Object.entries(FORMS[form](k))) fs.writeFileSync(path.join(repo, rel), text); };
  fs.writeFileSync(path.join(repo, 'package.json'), JSON.stringify({ name: 'standin', private: true, scripts: { test: 'vitest run' }, devDependencies: { vitest: '^2.0.0' } })); fs.writeFileSync(path.join(repo, '.gitignore'), 'node_modules\n');
  put(2); commit(repo, 'base'); put(3); commit(repo, 'head');
  const out = path.join(tmp, `${form}.json`);
  const r = spawnSync(process.execPath, [pr, '--repo', repo, '--base', 'HEAD~1', '--head', 'HEAD', '--no-project', '--fresh', '--json', out], { encoding: 'utf8', env, cwd: here, timeout: 600000 });
  let rows = []; try { const d = JSON.parse(fs.readFileSync(out, 'utf8')); rows = Array.isArray(d) ? d : d.rows ?? []; } catch { /* no rows: the checks say so */ }
  const row = rows.find((x) => x.unit === 'scaled') ?? null;
  return { row, text: JSON.stringify({ status: r.status, verdict: row?.verdict ?? null, coverage: row?.coverage ?? null, input: row?.witness?.input ?? null, reason: String(row?.reason ?? '').slice(0, 260) }) };
};
{ const { row, text } = rowOf('collaborator');
  ok(row?.verdict === 'WITNESS', `a module the unit imports reads import.meta.env as before the join: the unit's changed line is reached and the change found (got ${text})`); }
{ const { row, text } = rowOf('own');
  ok(row?.verdict === 'WITNESS', `the unit's own module reads the runner's key: the change behind its value is found (got ${text})`); }
fs.rmSync(tmp, { recursive: true, force: true });
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`meta-env-own: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break meta-env-own: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
