#!/usr/bin/env node
// (lane r3-hook-import) A React hook is decided by where its call goes, not by its name. n8n's frontend is Vue: its
// composable usePagedAssistantAgentThreads (calling a store's use…) got "calls a React hook in its own body" and no test.
// Checks, on hookCaller and on the writer's refusal text (no written test is run):
//   - a Vue composable named use…, calling vue-router's useRoute, in a package that declares vue and no react: no hook;
//   - a function named use… calling a same-file function named use… that calls nothing of react: no hook;
//   - a real React hook (useState imported from 'react'): a hook; React.useMemo through the default import: a hook;
//   - a custom hook imported by a relative path whose body calls useState: a hook (followed through the import);
//   - the writer's refusal "calls a React hook" is not given to the Vue composable.
//   node langs/ts/tests/hook-by-import.mjs           green
//   node langs/ts/tests/hook-by-import.mjs --break   red (LEAN_BREAK=hook-by-import: by the name, as before)
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'hook-by-import'].filter(Boolean).join(',');
const { hookCaller } = await import('../exec/new-test.mjs');
let checks = 0, bad = 0;
const say = (c, m) => { checks++; if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hook-by-import-'));
try {
  const vue = path.join(tmp, 'vue-app'), react = path.join(tmp, 'react-app');
  fs.mkdirSync(path.join(vue, 'src'), { recursive: true }); fs.mkdirSync(path.join(react, 'src'), { recursive: true });
  fs.writeFileSync(path.join(vue, 'package.json'), JSON.stringify({ name: 'vue-app', type: 'module', dependencies: { vue: '^3.5.0', 'vue-router': '^4.5.0' } }));
  fs.writeFileSync(path.join(vue, 'src', 'usePage.ts'), [
    "import { useRoute } from 'vue-router';",
    'export function usePage(n: number): number { const r = useRoute(); return r ? n + 1 : n; }',
    'function useLocal(n: number): number { return n * 2; }',
    'export function useWrap(n: number): number { return useLocal(n) + 1; }', ''].join('\n'));
  fs.writeFileSync(path.join(react, 'package.json'), JSON.stringify({ name: 'react-app', type: 'module', dependencies: { react: '^19.0.0' } }));
  fs.writeFileSync(path.join(react, 'src', 'counter.ts'), [
    "import React, { useState } from 'react';",
    'export function useCounter(start: number): number { const [n] = useState(start); return n; }',
    'export function useLabel(s: string): string { return React.useMemo(() => s.toUpperCase(), [s]); }', ''].join('\n'));
  fs.writeFileSync(path.join(react, 'src', 'double.ts'), [
    "import { useCounter } from './counter';",
    'export function useDouble(start: number): number { return useCounter(start) * 2; }', ''].join('\n'));
  say(!hookCaller(path.join(vue, 'src', 'usePage.ts'), 'usePage'), "a Vue composable calling vue-router's useRoute is not a React hook's caller");
  say(!hookCaller(path.join(vue, 'src', 'usePage.ts'), 'useWrap'), 'a function calling a same-file use… that calls nothing of react is not');
  say(hookCaller(path.join(react, 'src', 'counter.ts'), 'useCounter'), "a hook calling useState imported from 'react' is");
  say(hookCaller(path.join(react, 'src', 'counter.ts'), 'useLabel'), "a hook calling React.useMemo through the default import is");
  say(hookCaller(path.join(react, 'src', 'double.ts'), 'useDouble'), 'a custom hook imported by a relative path, whose body calls useState, is followed and is');
  const r = spawnSync(process.execPath, [path.join(root, 'check.mjs'), '--candidate', path.join(vue, 'src', 'usePage.ts'), '--unit', 'usePage', '--n', '10', '--seed', '1', '--json'], { cwd: root, encoding: 'utf8', env: { ...process.env, LC_ALL: process.env.LC_ALL || 'en_US.UTF-8' }, maxBuffer: 1 << 26 });
  let recs = []; try { recs = JSON.parse(r.stdout).certificate?.newUnit?.records ?? []; } catch { /* none */ }
  const cov = recs.find((x) => x.kind === 'new:coverage' && x.phase === 'test');
  say(recs.length > 0 && !/calls a React hook/.test(String(cov?.reason ?? '')), `the writer gives the Vue composable no React-hook refusal (${recs.length ? String(cov?.reason ?? 'a test is written').slice(0, 120) : 'no record'})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`hook-by-import: ${checks} checks, ${bad ? bad + ' FAILED' : 'all pass'}`);
process.exit(bad ? 1 : 0);
