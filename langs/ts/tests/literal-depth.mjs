#!/usr/bin/env node
// (lane r3-outside, design/literal-depth.md) a method of an object literal a call is handed (`make({ build(n) {...} })`,
// also inside an array element of it) is a callback unit, as an arrow in that place is. Before, it was code outside every
// listed unit: the deferred unit's ASK `unassigned:object-literal member`. The unit's own run on both versions states its
// edit: both change their result, WITNESS. A method that names `super` stays no unit (still the deferred unit's).
// `node tests/literal-depth.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'literal-depth' : null].filter(Boolean).join(','), GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'literal-depth-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const git = (...a) => { const r = spawnSync('git', ['-C', dir, ...a], { env, encoding: 'utf8' }); if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${r.stderr}`); return r.stdout.trim(); };
const text = (k) => `const make = (_r: { build(n: number): number }): void => {};
make({
  build(n: number) {
    return n * ${k};
  },
});

const many = (_l: { name: string; step(n: number): number }[]): void => {};
many([
  {
    name: 'first',
    step(n: number) {
      return n - ${k};
    },
  },
]);
`;
git('init', '-q');
fs.writeFileSync(path.join(dir, 'tsconfig.json'), '{ "compilerOptions": { "strict": true, "target": "ES2020", "module": "commonjs" } }\n');
fs.writeFileSync(path.join(dir, 'index.ts'), text(1)); git('add', '-A'); git('commit', '-q', '-m', 'parent');
const base = git('rev-parse', 'HEAD');
fs.writeFileSync(path.join(dir, 'index.ts'), text(2)); git('commit', '-q', '-am', 'candidate');
const out = path.join(dir, 'report.json');
const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', dir, '--base', base, '--head', 'HEAD', '--n', '20', '--json', out, '--out', path.join(dir, 'report.md')], { env, encoding: 'utf8', timeout: 400000 });
let rows = []; try { const d = JSON.parse(fs.readFileSync(out, 'utf8')); rows = (Array.isArray(d) ? d : d.rows ?? []).filter((x) => x && x.file === 'index.ts' && !x.caller); } catch (e) { console.log(`no report: ${String(r.stderr ?? '').slice(-400)}`); }
const said = JSON.stringify(rows.map((x) => [x.unit, x.verdict, x.coverage]));
ok(rows.some((x) => x.unit === "many()#0[0]{name:'first'}.step" && x.verdict === 'WITNESS'), `the method step of the literal in the array handed to many() is a unit whose run tells the versions apart (${said})`);
ok(rows.some((x) => x.unit === 'make()#0.build' && x.verdict === 'WITNESS'), `the method build of the literal handed to make() is a unit whose run tells the versions apart (${said})`);
ok(rows.length > 0 && !rows.some((x) => x.unit === '(deferred)'), `no edit is left to the deferred unit (${said})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`literal-depth: ${failed} check(s) failed`); process.exit(1); }
console.log('literal-depth: 3 checks pass');
