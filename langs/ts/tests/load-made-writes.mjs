#!/usr/bin/env node
// (lane p-load-world, design/load-made-writes.md) a plain value the load writes on a handle a package member's call made
// (`const Badge = wrap(render); Badge.displayName = 'Badge'`, as React.forwardRef's components are named) asks the world
// nothing: the unit, which reads the module binding set at load, gets a proposed test. Under the break the write closes the
// load stubs (`the load stubs are closed by: set module:widget-kit.wrap()#1.displayName`) and every case is refused; a
// function written so (`Badge.onClick = () => 1`) closes them with the switch on too; a name copied from the package's own
// member (`Badge.displayName = Primitive.Root.displayName`, the stub's handle) closes none.
// `node tests/load-made-writes.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'load-made-writes-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
fs.writeFileSync(path.join(dir, 'package.json'), '{ "name": "made-writes", "type": "module", "dependencies": { "widget-kit": "1.0.0" } }\n');
fs.mkdirSync(path.join(dir, 'node_modules'));
const write = (name, extra) => fs.writeFileSync(path.join(dir, name), `import { wrap } from 'widget-kit';\nconst Badge = wrap((n: number) => n);\nBadge.displayName = 'Badge';\n${extra}export function bump(n: number): number {\n  return Badge ? n + 1 : n;\n}\n`);
write('candidate.ts', ''); write('handler.ts', 'Badge.onClick = () => 1;\n');
fs.writeFileSync(path.join(dir, 'named.ts'), `import { wrap, Primitive } from 'widget-kit';\nconst Badge = wrap((n: number) => n);\nBadge.displayName = Primitive.Root.displayName;\nexport function bump(n: number): number {\n  return Badge ? n + 1 : n;\n}\n`);
const run = (file) => {
  const out = path.join(dir, file + '.json');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'load-made-writes' : null].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, file), '--unit', 'bump', '--n', '10', '--seed', '1', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const shown = (r) => JSON.stringify((r?.records ?? []).map((x) => x?.reason).filter(Boolean)).slice(0, 400);
const refusedByLoad = (r) => (r?.records ?? []).some((x) => /the load stubs are closed by: set module:widget-kit/.test(String(x?.reason)));
const r = run('candidate.ts'), h = run('handler.ts'), d = run('named.ts');
ok(r?.verdict === 'NEW', `the unit is NEW (${r?.verdict})`);
ok(!refusedByLoad(r), `the name written on the made handle closes no load stub (${shown(r)})`);
ok((r?.records ?? []).some((x) => x?.kind === 'new:proposed-test' && x.usable > 0), `the unit gets a proposed test of lean's own cases (${shown(r)})`);
ok(!refusedByLoad(d), `a name copied from the faked package's own member closes no load stub (${shown(d)})`);
ok(BREAK || refusedByLoad(h), `a function written on the made handle still closes the load stubs (${shown(h)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`load-made-writes: ${failed} check(s) failed`); process.exit(1); }
console.log('load-made-writes: 5 checks pass');
