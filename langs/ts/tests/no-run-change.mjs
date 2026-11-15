#!/usr/bin/env node
// (lane m-hard-ask, design/no-run-change.md) a bounded PASS whose change holds no statement lane B marks and whose unit's
// runtime text (its own text, comments, whitespace and its export word dropped) is equal on both sides is PASS-typed "no
// executable change", not ASK "changed code the runs never reached". A JavaScript unit lane A does not prove (a rest
// parameter), changed (1) in a comment inside it (lane A proves it, before and after), (2) by the export word (red before). `node tests/no-run-change.mjs` passes;
// `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { reachOf, reachRule } from '../reach-row.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'no-run-change'].filter(Boolean).join(',');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'no-run-change-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const run = (name, parent, candidate) => {
  const p = path.join(dir, `${name}.parent.js`), c = path.join(dir, `${name}.candidate.js`), out = path.join(dir, `${name}.json`);
  fs.writeFileSync(p, parent); fs.writeFileSync(c, candidate);
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', p, '--candidate', c, '--unit', 'shown', '--n', '20', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env: process.env, encoding: 'utf8', timeout: 240000 });
  let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
  const row = { verdict: v.verdict, reason: v.reason, certificate: v.certificate }; row.reach = reachOf(row); reachRule(row);
  return { v: v.verdict, row: row.verdict, reason: String(row.reason ?? '').slice(0, 160), equal: v.certificate?.unitRunEqual ?? null };
};
const unit = (head, note) => `${head}function shown(n, ...more) {\n  // ${note}\n  const m = JSON.stringify({ n });\n  return m;\n}\n`;
const a = run('comment', unit('', 'the count'), unit('', 'the count, printed'));
ok(a && a.row !== 'ASK', `a comment changed inside the unit is not ASK (lane A proves the equal text; holds on the base too) (${JSON.stringify(a)})`);
const b = run('export', unit('', 'the count'), unit('export ', 'the count'));
ok(b && b.v === 'PASS-bounded' && b.row === 'PASS-typed' && /no executable change/.test(b.reason), `the export word added: PASS-typed, no executable change (${JSON.stringify(b)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`no-run-change: ${failed} check(s) failed`); process.exit(1); }
console.log('no-run-change: 2 checks pass');
