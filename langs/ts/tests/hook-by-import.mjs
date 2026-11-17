#!/usr/bin/env node
// (lane r3-hook-import) A React hook is decided by where its call goes, not by its name. n8n's frontend is Vue: its
// composable usePagedAssistantAgentThreads (calling a store's use…) got "calls a React hook in its own body" and no test.
// Checks, on hookCaller and on the writer's refusal text (no written test is run):
//   - a Vue composable named use…, calling vue-router's useRoute, in a package that declares vue and no react: no hook;
//   - a function named use… calling a same-file function named use… that calls nothing of react: no hook;
//   - a real React hook (useState imported from 'react'): a hook; React.useMemo through the default import: a hook;
//   - a custom hook imported by a relative path whose body calls useState: a hook (followed through the import);
//   - the writer's refusal "calls a React hook" is not given to the Vue composable;
//   - a real hook in a package declaring react and react-dom, with no install in the checkout, is observed through a
//     render (the runner's install holds react-dom); without react-dom declared, the refusal stays.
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
  // (the hard set's Checkmate#3288~h1) a real hook in a package that declares react and react-dom but whose checkout holds
  // no install: the runner's install will hold react-dom, so the hook is observed through a render; a package that
  // declares no react-dom keeps the refusal
  const declared = path.join(tmp, 'declared'), noDom = path.join(tmp, 'nodom');
  for (const [d, deps] of [[declared, { react: '^18.3.1', 'react-dom': '^18.2.0' }], [noDom, { react: '^18.3.1' }]]) {
    fs.mkdirSync(path.join(d, 'src'), { recursive: true });
    fs.writeFileSync(path.join(d, 'package.json'), JSON.stringify({ name: path.basename(d), type: 'module', dependencies: deps }));
    fs.writeFileSync(path.join(d, 'src', 'useDefaults.ts'), "import { useMemo } from 'react';\nexport const useDefaults = (n: number = 0) => useMemo(() => ({ ttl: n || 30 }), [n]);\n");
  }
  const recsOf = (d) => { const r = spawnSync(process.execPath, [path.join(root, 'check.mjs'), '--candidate', path.join(d, 'src', 'useDefaults.ts'), '--unit', 'useDefaults', '--n', '10', '--seed', '1', '--json'], { cwd: root, encoding: 'utf8', env: { ...process.env, LC_ALL: process.env.LC_ALL || 'en_US.UTF-8' }, maxBuffer: 1 << 26 }); try { return JSON.parse(r.stdout).certificate?.newUnit?.records ?? []; } catch { return []; } };
  const ra = recsOf(declared), ta = ra.find((x) => x.kind === 'new:proposed-test');
  say(!!ta?.observed && /renderToStaticMarkup/.test(ta.text ?? ''), `react and react-dom declared, no install in the checkout: the hook is observed through a render (${ta ? (ta.observed ? 'observed' : 'stated') + (/renderToStaticMarkup/.test(ta.text ?? '') ? ', in a render' : ', no render') : String(ra.find((x) => x.kind === 'new:coverage' && x.phase === 'test')?.reason ?? 'no record').slice(0, 120)})`);
  const rb = recsOf(noDom), tb = rb.find((x) => x.kind === 'new:proposed-test'), cb = rb.find((x) => x.kind === 'new:coverage' && x.phase === 'test');
  say(!tb && /no react-dom on the way up/.test(String(cb?.reason ?? '')), `react declared without react-dom: no test, the refusal names the missing react-dom (${tb ? 'a test is written' : String(cb?.reason ?? 'no record').slice(-90)})`);
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`hook-by-import: ${checks} checks, ${bad ? bad + ' FAILED' : 'all pass'}`);
process.exit(bad ? 1 : 0);
