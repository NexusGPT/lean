#!/usr/bin/env node
// (lane m-world-restate-alias, design/alias-by-importer.md) an alias is resolved by the file that imports it. Two workspace
// packages, a and b, each map `@/*` to their own src (tsconfig `paths`); a's test configuration (vitest) maps `@` to a's src.
// A unit of a reads b's source (a workspace package lean reads as source); b's own `import ... from '@/constants'` must
// reach b's src/constants.ts, not a's. Checks, through exec/real-code.mjs realCodeOf (the real graph's resolver) with a's
// reading (exec/environment.mjs environmentOf), and through environment.mjs aliasFor (the one place both resolvers use):
//   1 b's file:  '@/constants' -> b/src/constants.ts              (red on candidate 21: a/src/constants.ts)
//   2 a's file:  '@/constants' -> a/src/constants.ts              (the control: the unit's own alias still holds)
//   3 b's file:  '@test/x'     -> a's test-config alias          (b's tsconfig names no '@test': the run's alias holds)
//   4 a file with no tsconfig above it, outside a: the reading's aliases, as before (said, not changed)
//   6 b's file:  'c' (b's tsconfig maps it onto package c's source; a's test configuration onto a stub) -> the stub
//   node tests/alias-by-importer.mjs                every check passes
//   node tests/alias-by-importer.mjs --break        LEAN_BREAK=alias-by-importer: red, exit 1
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'alias-by-importer'].filter(Boolean).join(',');
const { environmentOf } = await import(path.join(here, '..', 'exec', 'environment.mjs'));
const { realCodeOf } = await import(path.join(here, '..', 'exec', 'real-code.mjs'));
const env = await import(path.join(here, '..', 'exec', 'environment.mjs'));
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
const top = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'alias-by-importer-')));
const w = (rel, text) => { const f = path.join(top, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); return f; };
try {
  w('package.json', JSON.stringify({ name: 'root', private: true, workspaces: ['packages/*'] }));
  w('pnpm-workspace.yaml', "packages:\n  - 'packages/*'\n");
  for (const p of ['a', 'b']) {
    w(`packages/${p}/package.json`, JSON.stringify({ name: p, version: '1.0.0', main: 'dist/index.js', scripts: p === 'a' ? { test: 'vitest' } : {}, devDependencies: p === 'a' ? { vitest: '*' } : {} }));
    w(`packages/${p}/tsconfig.json`, JSON.stringify({ compilerOptions: { baseUrl: '.', paths: { '@/*': ['./src/*'], ...(p === 'b' ? { c: ['../c/src/index.ts'] } : {}) }, outDir: 'dist', rootDir: 'src' } }));
    w(`packages/${p}/src/constants.ts`, `export const OWNER = '${p}';\n`);
  }
  w('packages/a/vitest.config.mjs', "import path from 'node:path';\nexport default { resolve: { alias: { '@test': path.resolve(__dirname, 'test'), c: path.resolve(__dirname, 'test/c-stub.ts'), '@': path.resolve(__dirname, 'src') } }, test: {} };\n");
  w('packages/a/test/c-stub.ts', 'export const stub = true;\n');
  w('packages/c/package.json', JSON.stringify({ name: 'c', version: '1.0.0', main: 'dist/index.js' }));
  w('packages/c/src/index.ts', 'export const real = true;\n');
  w('packages/a/test/x.ts', 'export const x = 1;\n');
  const unit = w('packages/a/src/unit.ts', "import { OWNER } from '@/constants';\nimport { fromB } from 'b';\nexport const both = () => OWNER + fromB();\n");
  const bFile = w('packages/b/src/index.ts', "import { OWNER } from '@/constants';\nexport const fromB = () => OWNER;\n");
  const loose = w('loose/x.ts', "import { OWNER } from '@/constants';\n");
  const reading = environmentOf(unit);
  const aConst = path.join(top, 'packages/a/src/constants.ts'), bConst = path.join(top, 'packages/b/src/constants.ts');
  ok(reading && (reading.aliases ?? []).some((a) => a.key === '@'), `a's test configuration is read with its '@' alias (${JSON.stringify((reading?.aliases ?? []).map((a) => a.key))})`);
  const r1 = realCodeOf('@/constants', bFile, { reading });
  ok(r1?.file && path.resolve(r1.file) === bConst, `1 b's '@/constants' reaches b's file (got ${r1?.file ?? JSON.stringify(r1)})`);
  const r2 = realCodeOf('@/constants', unit, { reading });
  ok(r2?.file && path.resolve(r2.file) === aConst, `2 a's '@/constants' reaches a's file (got ${r2?.file ?? JSON.stringify(r2)})`);
  const r3 = realCodeOf('@test/x', bFile, { reading });
  ok(r3?.file && path.resolve(r3.file) === path.join(top, 'packages/a/test/x.ts'), `3 b's '@test/x' (no paths entry of b's) takes the run's alias (got ${r3?.file ?? JSON.stringify(r3)})`);
  if (typeof env.aliasFor === 'function') {
    const r4 = env.aliasFor(reading, '@/constants', loose);
    ok(r4?.file && path.resolve(r4.file) === aConst, `4 a file with no tsconfig above it takes the reading's aliases, as before (got ${r4?.file ?? JSON.stringify(r4)})`);
    const r5 = env.aliasFor(reading, '@/constants', bFile);
    ok(r5?.file && path.resolve(r5.file) === bConst, `5 aliasFor, the one place: b's '@/constants' reaches b's file (got ${r5?.file ?? JSON.stringify(r5)})`);
    const r6 = env.aliasFor(reading, 'c', bFile);
    ok(r6?.file && path.resolve(r6.file) === path.join(top, 'packages/a/test/c-stub.ts'), `6 b's 'c', an alias onto another package, takes the runner's stand-in (got ${r6?.file ?? JSON.stringify(r6)})`);
  } else ok(false, '4-6 exec/environment.mjs exports no aliasFor');
} finally { fs.rmSync(top, { recursive: true, force: true }); }
console.log(`${all - failed} of ${all} checks pass`);
process.exit(failed ? 1 : 0);
