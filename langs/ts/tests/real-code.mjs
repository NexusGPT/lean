#!/usr/bin/env node
// (lane r3-realcode, design/real-code.md) realCodeOf names the repository's real code for a specifier, in the order the
// second attempt takes it: the runner's own map, a relative file, a workspace manifest's entry, a subpath of a package with
// no exports map, the JavaScript beside a declaration; a module of the runtime or of the environment is a fake. Fixture:
// fixtures/real-code (a workspace; no package or repository of the 447 named). In process, pure: nothing is loaded.
//   node langs/ts/tests/real-code.mjs           every case names its file and its way
//   node langs/ts/tests/real-code.mjs --break   under LEAN_BREAK=real-code every case that names a file is red
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--break') && process.env.LEAN_BREAK !== 'real-code') {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--list'], { encoding: 'utf8', env: { ...process.env, LEAN_BREAK: 'real-code' } });
  const red = (r.stdout.match(/^FAIL /gm) ?? []).length, named = (r.stdout.match(/^(PASS|FAIL) .* -> /gm) ?? []).length;
  console.log(r.stdout.trim());
  console.log(red === named && red > 0 ? `PASS under LEAN_BREAK=real-code (red wanted): ${red} of ${named} file cases red` : `FAIL under LEAN_BREAK=real-code: ${red} of ${named} file cases red`);
  process.exit(red === named && red > 0 ? 0 : 1);
}
const { realCodeOf } = await import('../exec/real-code.mjs');
const fx = path.join(here, 'fixtures', 'real-code'), app = path.join(fx, 'packages', 'app'), from = path.join(app, 'src', 'units.ts');
const rel = (f) => (f ? path.relative(fx, f).split(path.sep).join('/') : null);
const CASES = [
  // [specifier, importer, wanted file (from the fixture's root) or null for a fake, wanted way]
  ['@fx/fork', from, 'packages/fork/impl.js', 'runner-map', 'the runner\'s alias wins over the manifest\'s entry (a file the build replaces)'],
  ['#lib/thing', from, 'packages/app/lib/thing.js', 'runner-map', 'a package.json imports entry naming a JavaScript file'],
  ['@fx/plain', from, 'packages/plain/index.js', 'manifest', 'a plain JavaScript package: the .js its manifest names'],
  ['@fx/bare/server', from, 'packages/bare/server.js', 'subpath', 'a package with no exports map: the file the subpath names'],
  ['#decl/thing', from, 'packages/app/decl/thing.js', 'beside-declaration', 'an imports entry naming a declaration: the JavaScript beside it'],
  ['@fx/fork', path.join(fx, 'packages', 'bare', 'server.js'), 'packages/fork/index.js', 'manifest', 'no runner map from here: the manifest\'s entry (that it throws at load is the loader\'s keep)'],
  ['./units', path.join(app, 'src', 'other.ts'), 'packages/app/src/units.ts', 'relative', 'a relative source file'],
  ['node:fs', from, null, null, 'a module of the runtime is a fake'],
  ['left-pad', from, null, null, 'a package the repository does not hold is a fake'],
];
let bad = 0;
for (const [spec, imp, file, via, what] of CASES) {
  const r = realCodeOf(spec, imp);
  const ok = file === null ? !!r.fake : rel(r.file) === file && r.via === via;
  if (!ok) bad++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${spec}${file ? ` -> ${file} (${via})` : ' (fake)'}: ${what}; got ${r.fake ? `fake: ${r.reason}` : `${rel(r.file)} (${r.via}, declared ${r.declared})`}`);
}
console.log(bad ? `${bad} FAILED` : 'all passed');
if (!process.argv.includes('--list')) process.exit(bad ? 1 : 0);
