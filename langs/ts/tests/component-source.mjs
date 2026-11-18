#!/usr/bin/env node
// (m-hard-ask, design/component-source.md) a component's test names the file the repository holds and stubs no module
// that only the compiler's output names. A fixture repository with an installed svelte (a stored install's, linked) and
// an added component: lean's written test (pr.mjs, the entry point) imports `./Badge.svelte`, never lean's emitted
// `./Badge.svelte.js`, names no `svelte/internal` module, and passes lean's runner model, the compiler's runtime linked
// from the install. `node tests/component-source.mjs` passes; `--break` (LEAN_BREAK=component-source) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
let failed = 0, all = 0; const ok = (c, m) => { all++; if (!c) { failed++; console.log(`FAIL ${m}`); } };
// an install that holds svelte the way a workspace's does: a root node_modules and a package's node_modules whose svelte
// resolves into the root's store (LEAN_SVELTE_TREE: the install tree; else a stored install's)
const findSvelte = () => {
  for (const t of [process.env.LEAN_SVELTE_TREE, '/root/da-installs/oracles/972f5c2406e3e6de9f3cd232/tree'].filter(Boolean)) if (fs.existsSync(path.join(t, 'web', 'node_modules', 'svelte', 'package.json')) && fs.existsSync(path.join(t, 'node_modules'))) return t;
  return null;
};
const svelte = findSvelte();
if (!svelte) { console.log('component-source: no install tree holding svelte found (LEAN_SVELTE_TREE): skipped, not a pass'); process.exit(2); }
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'component-source-')), repo = path.join(root, 'repo');
const put = (rel, t) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
const git = (...a) => spawnSync('git', ['-c', 'user.name=lean', '-c', 'user.email=lean@invalid', ...a], { cwd: repo, encoding: 'utf8' });
put('package.json', JSON.stringify({ name: 'component-root', private: true, workspaces: ['web'] }));
put('web/package.json', JSON.stringify({ name: 'component-app', type: 'module', scripts: { test: 'vitest run' }, dependencies: { svelte: '5' }, devDependencies: { vitest: '3' } }));
put('.gitignore', 'node_modules\n');
put('web/src/keep.js', 'export const keep = 1;\n');
// the package's own tests run in a DOM environment (as the repositories' component tests do)
put('web/vitest.config.js', "export default { test: { environment: 'happy-dom' } };\n");
git('init', '-q'); git('add', '-A'); git('commit', '-q', '-m', 'base');
const base = git('rev-parse', 'HEAD').stdout.trim();
fs.symlinkSync(path.join(svelte, 'node_modules'), path.join(repo, 'node_modules')); fs.symlinkSync(path.join(svelte, 'web', 'node_modules'), path.join(repo, 'web', 'node_modules')); // each install folder linked whole, as a checkout's are
put('web/src/Badge.svelte', "<script>\n  let { label = 'items', count = 0 } = $props();\n  const shown = count > 9 ? '9+' : String(count);\n</script>\n\n<span class=\"badge\">{label}: {shown}</span>\n");
git('add', 'web/src'); git('commit', '-q', '-m', 'head');
const head = git('rev-parse', 'HEAD').stdout.trim();
const out = path.join(root, 'rows.json');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'component-source' : null].filter(Boolean).join(',') };
const r = spawnSync('node', [path.join(here, '..', 'pr.mjs'), '--repo', repo, '--base', base, '--head', head, '--json', out, '--out', path.join(root, 'rows.md'), '--runs-dir', path.join(root, 'runs'), '--fresh', '--n', '10'], { cwd: repo, env, encoding: 'utf8', timeout: 900000, maxBuffer: 1 << 26 });
fs.writeFileSync(path.join(root, 'pr.stderr'), String(r.stderr ?? ''));
let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
const rows = Array.isArray(d) ? d : d?.rows ?? Object.values(d ?? {}).find(Array.isArray) ?? [];
const mine = rows.filter((x) => x && String(x.file).endsWith('Badge.svelte') && !x.caller);
console.log(`rows ${JSON.stringify(mine.map((x) => ({ unit: x.unit, verdict: x.verdict, reason: String(x.reason ?? '').slice(0, 120) })))}`);
const tests = mine.flatMap((x) => (x.records ?? []).filter((y) => y?.kind === 'new:proposed-test' && y.unit !== '(module)').map((y) => ({ unit: x.unit, t: y })));
for (const { unit, t } of tests) console.log(`${unit}: ${JSON.stringify(t.check ?? null)}\n${String(t.text).split('\n').filter((l) => /^import|^vi\.mock|^const .*import/.test(l)).map((l) => l.slice(0, 140)).join('\n')}`);
ok(tests.length > 0, 'lean writes a test for the component');
ok(tests.every(({ t }) => /from ['"]\.\/Badge\.svelte['"]|import\(['"]\.\/Badge\.svelte['"]\)/.test(String(t.text)) && !/Badge\.svelte\.js/.test(String(t.text))), 'the test imports the component by the file the repository holds');
ok(tests.every(({ t }) => !/svelte\/internal/.test(String(t.text))), 'the test names no module only the compiler output names');
ok(tests.some(({ t }) => (t.check?.passed ?? 0) > 0 && (t.check?.failed ?? 0) === 0), "lean's runner model passes it");
// (design/component-render.md) the component is driven through the compiler's public server entry, in a file pinned to node,
// and a case states the rendered text; no test calls the compiled function itself
const rendered = tests.filter(({ t }) => /from ['"]svelte\/server['"]/.test(String(t.text)));
ok(rendered.length > 0 && rendered.every(({ t }) => /^\s*\*?\s*@vitest-environment node\b/m.test(String(t.text).split('import ')[0])), 'the rendering is tested through svelte/server in a file pinned to node');
ok(rendered.some(({ t }) => /<span class=\\?"badge\\?">/.test(String(t.text)) && (t.check?.passed ?? 0) > 0), 'a case states the rendered text and passes lean\'s runner model');
ok(!tests.some(({ t }) => /\bBadge\(\[/.test(String(t.text)) || /\bBadge\([^)]*,\s*\{/.test(String(t.text))), 'no test calls the compiled function with a renderer');
if (process.env.REAL_KEEP) console.log(`kept ${root}`); else fs.rmSync(root, { recursive: true, force: true });
if (failed) { console.log(`component-source: ${failed} of ${all} check(s) failed`); process.exit(1); }
console.log(`component-source: ${all} checks pass`);
