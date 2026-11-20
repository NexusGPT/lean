#!/usr/bin/env node
// (lane m-hard-ask-component-setting) tests/run.mjs --list: the suite's setup rows printed without running a pair or a
// section. With LEAN_COMPONENT_MODULES unset: one red `setup` row naming it and every pair that links it; with it naming
// a folder: no such row. Each list run is bounded (LIST_SECONDS); a run that does not end in time is a failure here (a
// suite that ignores --list would start its sections), stopped by its process group.
//   node tests/suite-list.mjs [folder]   (exit 0 green, 1 red; with no folder, a folder of its own: the row tests that
//   the variable names a folder, not what it holds)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const LIST_SECONDS = 20;
const own = process.argv[2] ? null : fs.mkdtempSync(path.join(os.tmpdir(), 'suite-list-'));
const folder = process.argv[2] ?? own;
const linkers = fs.readdirSync(path.join(here, 'pairs')).filter((n) => { try { return Object.values(JSON.parse(fs.readFileSync(path.join(here, 'pairs', n, 'expect.json'), 'utf8')).pr?.link ?? {}).includes('LEAN_COMPONENT_MODULES'); } catch { return false; } }).sort();
const list = (env) => new Promise((resolve) => {
  const c = spawn(process.execPath, [path.join(here, 'run.mjs'), '--list'], { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; c.stdout.on('data', (b) => { out += b; }); c.stderr.on('data', (b) => { out += b; });
  const t = setTimeout(() => { try { process.kill(-c.pid, 'SIGTERM'); } catch { /* ended */ } resolve({ code: null, out, timedOut: true }); }, LIST_SECONDS * 1000);
  c.on('close', (code) => { clearTimeout(t); resolve({ code, out, timedOut: false }); });
});
let failed = 0; const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) failed++; };
const base = { ...process.env, LC_ALL: process.env.LC_ALL || 'en_US.UTF-8' }; delete base.LEAN_COMPONENT_MODULES; delete base.LEAN_UNLINKED_NAMED;
const rowsOf = (out) => out.split('\n').filter((l) => /^\| setup /.test(l));
ok(linkers.length > 0, `pairs that link LEAN_COMPONENT_MODULES: ${linkers.length}`);
const a = await list(base);
ok(!a.timedOut && a.code === 0, `unset: --list ends in ${LIST_SECONDS} s with exit 0 (${a.timedOut ? 'did not end' : 'exit ' + a.code})`);
const rows = rowsOf(a.out).filter((l) => l.includes('LEAN_COMPONENT_MODULES'));
ok(rows.length === 1 && / FAIL /.test(rows[0]), `unset: one red setup row names the variable (${rows.length} row(s))`);
ok(rows.length === 1 && linkers.every((n) => rows[0].includes(n)), `unset: the row names all ${linkers.length} pairs`);
if (folder) {
  const b = await list({ ...base, LEAN_COMPONENT_MODULES: folder });
  ok(!b.timedOut && b.code === 0, `set: --list ends with exit 0 (${b.timedOut ? 'did not end' : 'exit ' + b.code})`);
  ok(rowsOf(b.out).filter((l) => l.includes('LEAN_COMPONENT_MODULES')).length === 0, 'set: no setup row names it');
} else ok(false, 'no folder given for the set case');
if (own) fs.rmSync(own, { recursive: true, force: true });
if (failed) { console.log(`suite-list: ${failed} failed`); process.exit(1); }
console.log('suite-list: all pass');
