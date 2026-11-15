#!/usr/bin/env node
// (lane p-runner-fail, design/untyped-text.md) a TypeScript test lean writes states it is not type-checked.
// 1. untypedText puts `// @ts-nocheck` first, or right after the environment's docblock, where the runner type-checks;
//    a JavaScript text, and a text for a runner that checks no type, are unchanged. tsJestAt reads a jest config whose
//    `projects` glob names a config with preset ts-jest (react's compiler), and no ts-jest beside a plain jest.
// 2. under a real ts-jest (LEAN_TS_JEST_MODULES: a node_modules holding jest, ts-jest and jest-environment-jsdom; skipped,
//    and said so, when none is given or found) a text handing an object literal an extra key passes, and the docblock
//    still sets the environment; the same text without the line fails with TS2353.
//   node tests/untyped-text.mjs           passes
//   node tests/untyped-text.mjs --break   LEAN_BREAK=untyped-text: fails, exit 1
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'untyped-text'].filter(Boolean).join(',');
const { untypedText, tsJestAt } = await import('../exec/new-test.mjs');
let checks = 0, failed = 0;
const ok = (c, m) => { checks++; if (!c) { failed++; console.error(`untyped-text: FAIL ${m}`); } };
const body = "import { describe, it, expect } from '@jest/globals';\nimport { lineOf } from '../loc';\ndescribe('lineOf', () => { it('reads', () => { expect(typeof window).toBe('object'); expect(lineOf({ line: 1, extra: 2 })).toBe(1); }); });\n";
const doc = '/**\n * @jest-environment jsdom\n */\n';
ok(untypedText(body, 'a.lean.test.ts', true).startsWith('// @ts-nocheck\n'), 'a TypeScript text starts with the line');
ok(untypedText(body, 'a.lean.test.ts', false) === body, 'a runner that checks no type: unchanged');
{
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'untyped-text-cfg-'));
  fs.mkdirSync(path.join(d, 'a', 'scripts', 'jest'), { recursive: true }); fs.mkdirSync(path.join(d, 'a', 'src')); fs.mkdirSync(path.join(d, 'b', 'src'), { recursive: true });
  fs.writeFileSync(path.join(d, 'a', 'package.json'), JSON.stringify({ name: 'a', scripts: { test: 'jest' }, devDependencies: { jest: '^29' } }));
  fs.writeFileSync(path.join(d, 'a', 'jest.config.js'), "module.exports = { projects: ['<rootDir>/scripts/jest/*.config.js'] };\n");
  fs.writeFileSync(path.join(d, 'a', 'scripts', 'jest', 'main.config.js'), "module.exports = { preset: 'ts-jest', rootDir: '../..' };\n");
  fs.writeFileSync(path.join(d, 'b', 'package.json'), JSON.stringify({ name: 'b', scripts: { test: 'jest' }, devDependencies: { jest: '^29' } }));
  fs.writeFileSync(path.join(d, 'b', 'jest.config.js'), "module.exports = { testEnvironment: 'node' };\n");
  for (const x of ['a', 'b']) fs.writeFileSync(path.join(d, x, 'src', 'u.ts'), 'export const u = 1;\n');
  ok(tsJestAt(path.join(d, 'a', 'src', 'u.ts')), "a projects glob's config with preset ts-jest: the runner type-checks");
  ok(!tsJestAt(path.join(d, 'b', 'src', 'u.ts')), 'a jest config naming no ts-jest: it does not');
  fs.rmSync(d, { recursive: true, force: true });
}
ok(untypedText(doc + body, 'a.lean.test.tsx', true).startsWith(`${doc}// @ts-nocheck\n`), 'after the docblock, which stays the first comment');
ok(untypedText(body, 'a.lean.test.mjs', true) === body, 'a JavaScript text is unchanged');
ok(untypedText(untypedText(body, 'a.ts', true), 'a.ts', true) === untypedText(body, 'a.ts', true), 'the line is written once');
const nm = [process.env.LEAN_TS_JEST_MODULES, '/root/da-installs/oracles/9195a9f07bc7a746325d451f/tree/compiler/node_modules'].find((d) => d && ['jest', 'ts-jest', 'jest-environment-jsdom'].every((p) => fs.existsSync(path.join(d, p, 'package.json'))));
if (!nm) console.log('untyped-text: no jest + ts-jest install found (LEAN_TS_JEST_MODULES): part 2 skipped');
else {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'untyped-text-'));
  fs.symlinkSync(nm, path.join(dir, 'node_modules'));
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'untyped-text', jest: { preset: 'ts-jest', testEnvironment: 'node' } }));
  fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, target: 'es2020', module: 'commonjs', esModuleInterop: true, lib: ['es2020', 'dom'] } }));
  fs.mkdirSync(path.join(dir, 'src', '__tests__'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'loc.ts'), 'export type Loc = { line: number };\nexport function lineOf(l: Loc): number { return l.line; }\n');
  const run = (text) => { fs.writeFileSync(path.join(dir, 'src', '__tests__', 'a.lean.test.ts'), text); return spawnSync(process.execPath, [path.join(nm, 'jest', 'bin', 'jest.js'), '--ci'], { cwd: dir, encoding: 'utf8', timeout: 240000 }); };
  const on = run(untypedText(doc + body, 'a.lean.test.ts', true));
  ok(on.status === 0, `the written text passes under ts-jest, in the docblock's jsdom (${(on.stderr ?? '').split('\n').filter((l) => /TS\d+|FAIL|PASS|●/.test(l)).slice(0, 3).join(' | ')})`);
  const off = run(doc + body);
  ok(off.status !== 0 && /TS2353/.test(off.stderr ?? ''), 'without the line ts-jest fails the file with TS2353');
  fs.rmSync(dir, { recursive: true, force: true });
}
if (failed) { console.log(`untyped-text: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`untyped-text: ${checks} checks pass`);
