#!/usr/bin/env node
// (lane m-hard-ask, design/head-entry.md) a change of a function's declaration head that runs at the call (a parameter's
// binding, a default, `async`) is a changed statement whose point is the body's first statement. Before, the unit held
// no statement lane B marks (`targets 0`) and reach-row.mjs made the row ASK whatever the runs did; now the runs count
// it. A change of a type annotation alone runs nothing and still adds no target.
// `node tests/head-entry.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { reachOf, reachRule } from '../reach-row.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)); const BREAK = process.argv.includes('--break');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'head-entry-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const run = (name, parent, candidate, unit, ext = 'ts') => {
  const p = path.join(dir, `${name}.parent.${ext}`), c = path.join(dir, `${name}.candidate.${ext}`), out = path.join(dir, `${name}.json`);
  fs.writeFileSync(p, parent); fs.writeFileSync(c, candidate);
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'head-entry' : null].filter(Boolean).join(',') };
  spawnSync('node', [path.join(here, '..', 'check.mjs'), '--parent', p, '--candidate', c, '--unit', unit, '--n', '20', '--seed', '1', '--dafny-seconds', '5', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 240000 });
  let v = null; try { v = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
  const row = { verdict: v.verdict, reason: v.reason, certificate: v.certificate }; row.reach = reachOf(row); reachRule(row);
  return { v, row, st: v.certificate?.lanes?.B?.bound?.search?.statements ?? null };
};
const said = (x) => JSON.stringify({ verdict: x?.v?.verdict ?? null, row: x?.row?.verdict ?? null, reason: String(x?.row?.reason ?? '').slice(0, 200), statements: x?.st ?? null });
// 1. a rest parameter made a plain one (the body never reads it), in a JavaScript unit lane A does not prove: the change
// runs at the call, nothing the body does differs
const unit1 = (name) => `export function shown(n, ${name}) {\n  const m = JSON.stringify({ n });\n  return m;\n}\n`;
const a = run('rest', unit1('...more'), unit1('more'), 'shown', 'js');
ok(a && a.st && a.st.targets >= 1 && a.st.reached >= 1, `a rest parameter made plain is a changed statement the runs complete (${said(a)})`);
ok(a && a.row.verdict !== 'ASK', `the row is not ASK "the change holds no statement lane B marks" (${said(a)})`);
// 2. a parameter's type annotation alone: nothing runs differently, no target
const unit2 = (t) => `export function twice(n: ${t}): number {\n  const m = Number(n) * 2;\n  return m;\n}\n`;
const b = run('typed', unit2('number'), unit2('number | bigint'), 'twice');
ok(b && b.st && b.st.targets === 0, `a type annotation's change adds no target (${said(b)})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`head-entry: ${failed} check(s) failed`); process.exit(1); }
console.log('head-entry: 3 checks pass');
