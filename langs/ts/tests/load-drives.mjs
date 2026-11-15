#!/usr/bin/env node
// (lane p-load-world, design/load-drives.md) a function the module hands a package's call while it loads (a validator,
// `rule = check((v: string) => Date.now() > 0 && Date.now() > 1 && v.length >= 0)`) is run by lean's fake at the call; what it asks (the clock, twice: no frozen clock restates it, design/load-clock.md)
// is lean's drive, not the module's load, so the unit that reads a module binding set at load gets a proposed test.
// A drive that writes on the world (`process.env.MODE = 'x'` inside the function) keeps closing the load stubs.
// `node tests/load-drives.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'load-drives-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
fs.writeFileSync(path.join(dir, 'package.json'), '{ "name": "drives", "type": "module", "dependencies": { "validkit": "1.0.0" } }\n');
fs.mkdirSync(path.join(dir, 'node_modules'));
const write = (name, body) => fs.writeFileSync(path.join(dir, name), `import { check } from 'validkit';\nconst rule = check((v: string) => { ${body} });\nlet total = 0;\nexport function add(n: number): number {\n  total += n;\n  return rule ? total : 0;\n}\n`);
write('candidate.ts', 'return Date.now() > 0 && Date.now() > 1 && v.length >= 0;');
write('writes.ts', "process.env.MODE = 'x'; return v.length > 0;");
const run = (file) => {
  const out = path.join(dir, file + '.json');
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'load-drives' : null].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--candidate', path.join(dir, file), '--unit', 'add', '--n', '10', '--seed', '1', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  try { return JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
};
const shown = (r) => JSON.stringify((r?.records ?? []).map((x) => x?.reason).filter(Boolean)).slice(0, 400);
const closedBy = (r, what) => (r?.records ?? []).some((x) => new RegExp(`the load stubs are closed by: [^)]*${what}`).test(String(x?.reason)));
const r = run('candidate.ts'), w = run('writes.ts');
ok(r?.verdict === 'NEW', `the unit is NEW (${r?.verdict})`);
ok(!closedBy(r, 'call Date\\.now'), `the validator's clock reads close no load stub (${shown(r)})`);
ok((r?.records ?? []).some((x) => x?.kind === 'new:proposed-test' && x.usable > 0), `the unit gets a proposed test of lean's own cases (${shown(r)})`);
ok(BREAK || closedBy(w, 'set module:process\\.env\\.MODE'), `a drive's write on the world still closes the load stubs (${shown(w)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`load-drives: ${failed} check(s) failed`); process.exit(1); }
console.log('load-drives: 4 checks pass');
