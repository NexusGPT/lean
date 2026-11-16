#!/usr/bin/env node
// (lane r3-outside, design/new-types-comments.md) an added file's types unit: what its own text does to the emit, by form.
// pr.mjs on a two-commit repository that adds one JavaScript file in each shape below; the (types) row:
// - a shebang the unit's text holds: ASK, named as the shell reading it (before: "the emit differs", no words);
// - a pragma a test runner reads (`@vitest-environment`) and a bundler's annotation (`@__NO_SIDE_EFFECTS__`): ASK, named
//   (before: PASS-typed, "emit no JavaScript", since the emit drops comments);
// - a license and description JSDoc: PASS-typed, as before.
// And ownTextDiffers itself: emits equal but for a pinned comment are `comments` (the runtime does not read them).
// `node tests/new-types-comments.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'new-types-comments' : null].filter(Boolean).join(','), GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
if (BREAK) process.env.LEAN_BREAK = env.LEAN_BREAK;
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const shapes = {
  shebang: '#!/usr/bin/env node\n/**\n * @license\n * Copyright 2026\n */\nconst x = 1;\nconsole.log(x + 1);\n',
  pragma: '/**\n * @vitest-environment jsdom\n */\nconst x = 1;\nconsole.log(x + 1);\n',
  annotation: '/** @__NO_SIDE_EFFECTS__ */\nfunction make(n) {\n  return { n };\n}\nconsole.log(make(1).n);\n',
  license: '/**\n * @license\n * Copyright 2026\n */\n/**\n * A description of this script.\n */\nconst x = 1;\nconsole.log(x + 1);\n',
};
const typesRow = (name, text) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'new-types-comments-'));
  const git = (...a) => spawnSync('git', ['-C', dir, ...a], { env, encoding: 'utf8' });
  git('init', '-q'); fs.writeFileSync(path.join(dir, 'base.js'), 'console.log(0);\n'); git('add', '-A'); git('commit', '-qm', 'parent');
  const base = git('rev-parse', 'HEAD').stdout.trim();
  fs.writeFileSync(path.join(dir, 'script.js'), text); git('add', '-A'); git('commit', '-qm', 'candidate');
  spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', dir, '--base', base, '--head', 'HEAD', '--units', 'script.js::(types)', '--n', '10', '--no-project', '--json', path.join(dir, 'r.json'), '--out', path.join(dir, 'r.md')], { env, encoding: 'utf8', timeout: 240000 });
  let row = null; try { row = (JSON.parse(fs.readFileSync(path.join(dir, 'r.json'), 'utf8')).rows ?? []).find((x) => x.file === 'script.js' && x.unit === '(types)') ?? null; } catch { row = null; }
  fs.rmSync(dir, { recursive: true, force: true });
  return row ? { verdict: row.verdict, reason: String(row.reason ?? '') } : null;
};
const r = Object.fromEntries(Object.entries(shapes).map(([k, t]) => [k, typesRow(k, t)]));
ok(r.shebang?.verdict === 'ASK' && /shebang \(#!\/usr\/bin\/env node\), which the shell reads/.test(r.shebang.reason), `a shebang in the unit's text is named (${JSON.stringify(r.shebang)})`);
ok(r.pragma?.verdict === 'ASK' && /@vitest-environment/.test(r.pragma.reason), `a test runner's pragma keeps the unit open, named (${JSON.stringify(r.pragma)})`);
ok(r.annotation?.verdict === 'ASK' && /@__NO_SIDE_EFFECTS__/.test(r.annotation.reason), `a bundler's annotation keeps the unit open, named (${JSON.stringify(r.annotation)})`);
ok(r.license?.verdict === 'PASS-typed', `a license and description JSDoc stays decided (${JSON.stringify(r.license)})`);
const typed = await import(path.join(here, '..', 'typed.mjs'));
const inert = typeof typed.ownTextDiffers === 'function' ? typed.ownTextDiffers('//# a.js\n/*! (c) 2026 */\nconsole.log(1);\n', '//# a.js\nconsole.log(1);\n', ['/*! (c) 2026 */'], null, {}) : null;
ok(inert?.comments === true, `emits equal but for a pinned comment the unit's own text holds are comments the runtime does not read (${JSON.stringify(inert)})`);
if (failed) { console.log(`new-types-comments: ${failed} check(s) failed`); process.exit(1); }
console.log('new-types-comments: 5 checks pass');
