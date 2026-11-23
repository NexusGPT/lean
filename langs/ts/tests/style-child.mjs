#!/usr/bin/env node
// tests/style-child.mjs (m-hard-ask, design/style-child.md): the stylesheet child. This process runs CLOSED (it starts
// itself again with --disallow-code-generation-from-strings, as every lean entry does) and compiles stand-in Vue
// components' scss blocks through components.mjs componentStyles, the compiler from LEAN_COMPONENT_MODULES. Counted:
//   1. a nested scss block with a `@use` of the side's own file compiles (the child), and THIS process still refuses code
//      made from a string after it (the flag stays on the process that runs code under check)
//   2. a `@use` of a stylesheet outside the side's tree: not followed, the reason says so
//   3. a `@use` of a package's stylesheet in an install folder of the side (node_modules inside the tree, and a package
//      linked to a store folder outside it, as a linked install holds it): FOLLOWED, read by the parent as text, as the
//      side importer did before the closed host (the lead's correction of 22 Nov moved it from not followed)
//   4. `meta.load-css` of a stylesheet outside the tree: not followed
//   5. a call of a function no stylesheet defines (`probe(1)`): plain CSS text out, no code run (the child is handed no
//      custom function and no importer of the repository)
//   6. LEAN_STYLE_TEST_FAULT=spin: the child is stopped at its processor bound and the reason says so
// `node tests/style-child.mjs` passes; `--break` (LEAN_BREAK=style-child: the compile in this process) must fail at 1.
// Needs LEAN_COMPONENT_MODULES (the component compilers' folder, read only).
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
const closed = (() => { try { Function('return 0'); return false; } catch { return true; } })();
if (!closed) {
  const env = { ...process.env, ...(BREAK ? { LEAN_BREAK: [process.env.LEAN_BREAK, 'style-child'].filter(Boolean).join(',') } : {}) };
  const r = spawnSync(process.execPath, ['--disallow-code-generation-from-strings', fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: 'inherit', env });
  process.exit(r.status ?? 1);
}
const modules = process.env.LEAN_COMPONENT_MODULES;
if (!modules) { console.log('style-child: LEAN_COMPONENT_MODULES is unset: no compiler to test with'); process.exit(1); }
const { componentStyles } = await import('../components.mjs');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'style-child-'));
const root = path.join(tmp, 'side'), outside = path.join(tmp, 'outside');
fs.mkdirSync(path.join(root, 'src'), { recursive: true }); fs.mkdirSync(outside, { recursive: true });
fs.mkdirSync(path.join(root, 'node_modules', 'kit'), { recursive: true });
fs.symlinkSync(path.join(modules, 'vue'), path.join(root, 'node_modules', 'vue'));
fs.symlinkSync(path.join(modules, 'sass'), path.join(root, 'node_modules', 'sass')); // as a pair links its install: the compiler resolves from the component's folder too
fs.writeFileSync(path.join(root, 'node_modules', 'kit', '_x.scss'), '.kit { color: red; }\n');
fs.mkdirSync(path.join(tmp, 'store', 'lib'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'store', 'lib', '_y.scss'), '.lib { color: teal; }\n');
fs.symlinkSync(path.join(tmp, 'store', 'lib'), path.join(root, 'node_modules', 'lib')); // a linked install: its real folder is outside the tree
fs.writeFileSync(path.join(outside, '_far.scss'), '.far { color: blue; }\n');
const side = { 'src/_tokens.scss': '$gap: 4px;\n' };
const read = (rel) => (Object.hasOwn(side, rel) ? side[rel] : null);
const vue = (scss) => `<template><div class="panel" /></template>\n<style lang="scss">\n${scss}\n</style>\n`;
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const run = (scss) => componentStyles(root, 'src/Panel.vue', vue(scss), read);
{
  const x = run(`@use './tokens' as t;\n.panel { padding: t.$gap * 2; &:hover { margin: t.$gap; } }`);
  let still = false; try { Function('return 0'); } catch { still = true; }
  const want = !!x.css && /padding: 8px/.test(x.css) && /\.panel:hover/.test(x.css);
  check(want && still, `1. ${BREAK ? 'under the break, in this process' : 'the child'}: ${x.css ? x.css.replace(/\s+/g, ' ').slice(0, 90) : x.reason?.slice(0, 160)}; this process refuses code from a string: ${still}`);
}
if (!BREAK) {
  { const x = run(`@use '../../outside/far';\n.panel { color: red; }`); check(!x.css && /not followed/.test(x.reason ?? ''), `2. outside the tree: ${x.reason?.slice(0, 160)}`); }
  { const x = run(`@use 'kit/x';\n.panel { color: red; }`); check(!!x.css && /\.kit/.test(x.css), `3. an install folder: ${x.css ? x.css.replace(/\s+/g, ' ').slice(0, 90) : x.reason?.slice(0, 160)}`); }
  { const x = run(`@use 'lib/y';\n.panel { color: red; }`); check(!!x.css && /\.lib/.test(x.css), `3. a linked install (real folder outside the tree): ${x.css ? x.css.replace(/\s+/g, ' ').slice(0, 90) : x.reason?.slice(0, 160)}`); }
  { const x = run(`@use 'sass:meta';\n.panel { @include meta.load-css('../../outside/far'); }`); check(!x.css && /not followed/.test(x.reason ?? ''), `4. load-css outside the tree: ${x.reason?.slice(0, 160)}`); }
  { const x = run(`.panel { width: probe(1); }`); check(!!x.css && /probe\(1\)/.test(x.css), `5. an undefined function stays text: ${x.css ? x.css.replace(/\s+/g, ' ').slice(0, 90) : x.reason}`); }
  { process.env.LEAN_STYLE_TEST_FAULT = 'spin'; const x = run(`.panel { color: green; }`); delete process.env.LEAN_STYLE_TEST_FAULT; check(!x.css && /processor bound/.test(x.reason ?? ''), `6. a spinning child: ${x.reason?.slice(0, 160)}`); }
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `style-child: ${bad} of ${n} check(s) failed` : `style-child: ${n} checks pass`);
process.exit(bad ? 1 : 0);
