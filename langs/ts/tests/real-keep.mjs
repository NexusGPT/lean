#!/usr/bin/env node
// (lane m-hard-ask, design/real-or-fake.md, the edges and the keep) in a second attempt (LEAN_REAL_ATTEMPT=1) each bare
// edge takes the repository's real code realCodeOf names (here a declared workspace package's manifest, which a first attempt reads as lean's handle): a module of the repository
// that loads is real (the written test states what it computes, 42); one that throws at load stays lean's handle, and
// the record names it with the reason "the repository's own code throws at load: <first line>".
// `node tests/real-keep.mjs` passes; `--break` (real-code off: every edge is lean's handle) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'real-keep-'));
const put = (rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
put('package.json', JSON.stringify({ name: 'app', private: true, workspaces: ['packages/*'], dependencies: { '@app/base': 'workspace:*', '@app/conf': 'workspace:*' } }));
put('tsconfig.json', JSON.stringify({ compilerOptions: { strict: true, module: 'esnext', moduleResolution: 'bundler', target: 'es2022' } }));
put('packages/base/package.json', JSON.stringify({ name: '@app/base', main: 'src/index.ts' }));
put('packages/conf/package.json', JSON.stringify({ name: '@app/conf', main: 'src/index.ts' }));
put('packages/base/src/index.ts', 'export const base = 41;\n');
put('packages/conf/src/index.ts', "export const level = 1;\nthrow new Error('the config file is missing');\n");
put('src/p.ts', 'export const other = 1;\n');
put('src/plus.ts', "import { base } from '@app/base';\nexport function plus(n: number): number {\n  return base + n;\n}\n");
put('src/lvl.ts', "import { level } from '@app/conf';\nexport function lvl(n: number): number {\n  return n + 1;\n}\nexport function lvlOf(): number {\n  return level;\n}\n");
const env = { ...process.env, LEAN_REAL_ATTEMPT: '1', LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'real-code' : null].filter(Boolean).join(',') };
const runUnit = (cand, unit) => {
  const out = path.join(root, `${unit}.json`);
  const r = spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', path.join(root, 'src/p.ts'), '--candidate', path.join(root, cand), '--unit', unit, '--n', '10', '--seed', '1', '--dafny-seconds', '5', '--out', out], { env, cwd: root, encoding: 'utf8', timeout: 600000, maxBuffer: 1 << 26 });
  let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { v = null; }
  const recs = v?.certificate?.newUnit?.records ?? [];
  return { v, recs, test: String((recs.find((x) => x.kind === 'new:proposed-test') ?? {}).text ?? ''), stderr: String(r.stderr ?? '').slice(-200) };
};
const a = runUnit('src/plus.ts', 'plus');
const saidA = JSON.stringify({ verdict: a.v?.verdict ?? null, test: a.test.slice(-200), stderr: a.stderr });
console.log(`real edge: ${saidA}`);
ok(/plus\(0\)\)\.toEqual\(41\)/.test(a.test) && !/vi\.mock/.test(a.test), `an edge realCodeOf names loads the repository's real code: the test states what it computes, with no mock (${saidA})`);
const b = runUnit('src/lvl.ts', 'lvl');
const kept = b.recs.find((x) => x.kind === 'new:kept');
const saidB = JSON.stringify({ verdict: b.v?.verdict ?? null, reason: String(b.v?.reason ?? '').slice(0, 160), kept: kept?.modules ?? null, test: b.test.slice(-160) });
console.log(`kept edge: ${saidB}`);
ok((kept?.modules ?? []).some((m) => m.module === '@app/conf' && m.reason === "the repository's own code throws at load: the config file is missing") && b.v?.verdict === 'NEW', `a real module that throws at load stays lean's handle, named on the record with its reason (${saidB})`);
if (process.env.REAL_KEEP) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`real-keep: ${failed} check(s) failed`); process.exit(1); }
console.log('real-keep: 2 checks pass');
