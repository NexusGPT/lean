#!/usr/bin/env node
// (lane p-runner-fail, design/hooks-in-render.md) a unit whose body calls a React hook is observed inside a render.
// 1. hookCaller reads the unit's own body: a component's `useState`, a custom hook's `React.useMemo`, a wrapper's argument
//    (`memo(() => …)`) hold one; a plain function, and a hook called only in a function nested in the unit, do not.
// 2. observedText with inRender calls the unit through `rendered` (a probe component, react-dom/server).
// 3. the text runs under node --test against a real react + react-dom (LEAN_REACT_MODULES: a node_modules holding both;
//    the check is skipped, and says so, when none is given or found): the component and the hook return inside the render;
//    the plain call throws on every input, so the test without the render is no observation: the case is skipped with
//    the note `lean: no observation:` (the lead, 17 Nov), never passed.
//   node tests/hooks-in-render.mjs           passes
//   node tests/hooks-in-render.mjs --break   LEAN_BREAK=hooks-in-render: parts 1 and 3 fail, exit 1
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'hooks-in-render'].filter(Boolean).join(',');
const { observedText, hookCaller, rendersAt } = await import('../exec/new-test.mjs');
let checks = 0, failed = 0;
const ok = (c, m) => { checks++; if (!c) { failed++; console.error(`hooks-in-render: FAIL ${m}`); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hooks-in-render-'));
const src = path.join(dir, 'unit.tsx');
fs.writeFileSync(src, [
  "import React, { memo, useState } from 'react';",
  'export function Banner(props: { label: string }) { const [n] = useState(1); return <b>{props.label}:{n}</b>; }',
  'export function useLabel(s: string) { return React.useMemo(() => s.toUpperCase(), [s]); }',
  'export const Card = memo((p: { t: string }) => { const [x] = useState(p.t); return <i>{x}</i>; });',
  'export function plain(s: string) { return s.trim(); }',
  'export function later(s: string) { const f = () => useState(s); return typeof f; }',
  ''].join('\n'));
ok(hookCaller(src, 'Banner'), "a component calling useState is a hook's caller");
ok(hookCaller(src, 'useLabel'), "a custom hook calling React.useMemo is a hook's caller");
ok(hookCaller(src, 'Card'), "memo()'s argument calling useState is a hook's caller");
ok(!hookCaller(src, 'plain'), 'a plain function is not');
ok(!hookCaller(src, 'later'), 'a hook called only inside a nested function is not (the unit itself calls none)');
const cases = [{ i: 0, args: [{ label: 'a' }], outcome: { threw: { $error: 'TypeError' } } }, { i: 1, args: [{ label: 'b' }], outcome: { threw: { $error: 'TypeError' } } }];
const got = observedText({ unit: 'Banner', binding: 'Banner', importFrom: './unit.mjs', dialect: 'node:test', cases, inRender: hookCaller(src, 'Banner') });
ok(got && /seen\(\(\) => rendered\(\(\) => Banner\(\.\.\.make\(\)\)\)\)/.test(got.text) && got.text.includes("import('react-dom/server')"), 'the observed text calls the unit inside a render');
const plainText = observedText({ unit: 'Banner', binding: 'Banner', importFrom: './unit.mjs', dialect: 'node:test', cases });
ok(plainText && !plainText.text.includes('rendered('), 'with inRender off the text is the plain call, as before');
// 3. the text in a real runner
const nm = [process.env.LEAN_REACT_MODULES, '/root/da-installs/oracles/0da9339a6fc4bf47c8c727b4/tree/node_modules'].find((d) => d && fs.existsSync(path.join(d, 'react-dom', 'package.json')) && fs.existsSync(path.join(d, 'react', 'package.json')));
if (!nm) console.log('hooks-in-render: no react + react-dom install found (LEAN_REACT_MODULES): part 3 skipped');
else {
  fs.symlinkSync(nm, path.join(dir, 'node_modules'));
  ok(rendersAt(path.join(dir, 'x.test.mjs')), 'react-dom on the way up: the test renders there');
  fs.writeFileSync(path.join(dir, 'unit.mjs'), [
    "import React from 'react';",
    'export function Banner(props) { const [n] = React.useState(1); return React.createElement("b", null, props.label, ":", n); }',
    'export function useLabel(s) { return React.useMemo(() => s.toUpperCase(), [s]); }', ''].join('\n'));
  fs.writeFileSync(path.join(dir, 'unit.jsx'), fs.readFileSync(path.join(dir, 'unit.mjs'), 'utf8'));
  const run = (unit, inRender) => {
    const t = observedText({ unit, binding: unit, importFrom: './unit.mjs', dialect: 'node:test', cases: [{ i: 0, args: unit === 'Banner' ? [{ label: 'a' }] : ['ab'], outcome: { threw: { $error: 'TypeError' } } }], inRender: inRender && hookCaller(path.join(dir, 'unit.jsx'), unit) });
    fs.writeFileSync(path.join(dir, 'x.test.mjs'), t.text);
    const r = spawnSync(process.execPath, ['--test', 'x.test.mjs'], { cwd: dir, encoding: 'utf8', timeout: 60000 });
    return { status: r.status, out: r.stdout + r.stderr };
  };
  ok(run('Banner', true).status === 0, 'a component observed inside a render: the test passes in node --test');
  ok(run('useLabel', true).status === 0, 'a custom hook observed inside a render: the test passes in node --test');
  { const r = run('Banner', false); ok(r.status === 0 && /# (?:SKIP )?lean: no observation:/.test(r.out) && /(?:ℹ|#) pass 0/.test(r.out) && /(?:ℹ|#) skipped 1/.test(r.out), `the plain call of the component throws on every input: no observation, the case skipped with the note, none passed (exit ${r.status})`); }
}
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`hooks-in-render: ${failed} of ${checks} check(s) failed`); process.exit(1); }
console.log(`hooks-in-render: ${checks} checks pass`);
