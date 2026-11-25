#!/usr/bin/env node
// tests/realm-guard.mjs (m-hard-ask, design/realm-guard.md): a unit whose run changes a builtin of lean's own realm (a class or
// object the context is handed) reads ASK (kind host-realm-changed); members added alike by both sides keep the verdict,
// with the key. Each pair through check.mjs (fixtures/realm-guard), the option passed as the checker passes it. Counted:
//   1. i-plain, i-swap: one version polyfills Array.prototype.last: WITNESS, each side run from the true state (the lead's
//      ruling 2 of 22 Nov moved it from ASK), its key naming the addition (on ccbbe4f541: PASS-bounded)
//   1b. add-same: one version adds a member nothing reads, the same answer on both sides: ASK naming it
//   2. iii-same: two identical sides freeze the prototypes: ASK (on ccbbe4f541: a false WITNESS)
//   3. b1: Array.prototype.includes replaced: ASK (on ccbbe4f541: PASS-bounded, every switch off)
//   4. ii-map, ii-split: a method lean's own code uses replaced: ASK naming it (on ccbbe4f541: a harness ASK)
//   5. ii-then: Promise.prototype.then replaced: an ASK whose words name the realm change or the run's end
//   6. controls: i-ctl and b1c (the context's own prototypes), ii-ctl, read-only, no-change: the verdict as ever, no key;
//      same-add (both sides add the same member): the verdict kept (WITNESS), the key present
//   7. the detector's own source below its marker calls no method of any value
//   8. add-same again: every addition is named for its side and its phase, none "unattributed" (the phase guards of 22 Nov:
//      a mount's load-time additions and the environment programs' steps are guarded)
//   9. program-adds: the parent's init adds a member, its read in a later command finds it; the candidate's init adds
//      nothing and its read never sees the parent's member: WITNESS (before the phase guards: no difference)
// `node tests/realm-guard.mjs` passes; `--break` (LEAN_BREAK=host-realm-guard) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..'), F = path.join(here, 'fixtures', 'realm-guard');
const BREAK = process.argv.includes('--break');
const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, BREAK ? 'host-realm-guard' : null].filter(Boolean).join(',') };
if (!env.LEAN_BREAK) delete env.LEAN_BREAK;
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'realm-guard-'));
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const run = (pair, unit) => {
  const out = path.join(tmp, `${pair}.json`);
  const r = spawnSync(process.execPath, ['--disallow-code-generation-from-strings', path.join(ts, 'check.mjs'), '--parent', path.join(F, pair, 'parent.ts'), '--candidate', path.join(F, pair, 'candidate.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--out', out], { encoding: 'utf8', env, cwd: ts });
  let d = null; try { d = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { d = null; }
  return { exit: r.status, verdict: d?.verdict ?? null, kind: d?.kind ?? null, reason: String(d?.reason ?? ''), key: d?.hostRealm ?? d?.certificate?.lanes?.B?.bound?.hostRealm ?? null, witnesses: d?.certificate?.lanes?.B?.witnesses ?? [] };
};
const asked = (x, path) => x.verdict === 'ASK' && x.kind === 'host-realm-changed' && x.reason.includes(path);
for (const p of ['i-plain', 'i-swap']) { const x = run(p, 'f'); check(x.verdict === 'WITNESS' && !!x.key && JSON.stringify(x.key).includes('Array.prototype.last'), `1. ${p}: ${x.verdict}, key ${x.key ? JSON.stringify(x.key).slice(0, 140) : 'none'}`); }
{ const x = run('add-same', 'g'); check(asked(x, 'Array.prototype.unread'), `1b. add-same: ${x.verdict} ${x.kind ?? ''} ${x.reason.slice(0, 140)}`); }
{ const x = run('iii-same', 'g'); check(asked(x, 'prototype'), `2. iii-same: ${x.verdict} ${x.kind ?? ''} ${x.reason.slice(0, 140)}`); }
{ const x = run('b1', 'rate'); check(asked(x, 'Array.prototype.includes'), `3. b1: ${x.verdict} ${x.kind ?? ''} ${x.reason.slice(0, 140)}`); }
{ const x = run('ii-map', 'g'); check(asked(x, 'Array.prototype.map'), `4. ii-map: ${x.verdict} ${x.kind ?? ''} ${x.reason.slice(0, 140)}`); }
{ const x = run('ii-split', 'g'); check(asked(x, 'String.prototype.split'), `4. ii-split: ${x.verdict} ${x.kind ?? ''} ${x.reason.slice(0, 140)}`); }
{ const x = run('ii-then', 'g'); check(x.verdict === 'ASK' && (asked(x, 'Promise.prototype.then') || /ended|harness/.test(x.reason)), `5. ii-then: ${x.verdict} ${x.kind ?? ''} ${x.reason.slice(0, 160)}`); }
for (const [p, u, want] of [['i-ctl', 'f', 'WITNESS'], ['b1c', 'rate', 'WITNESS'], ['ii-ctl', 'g', 'WITNESS'], ['read-only', 'g', 'WITNESS'], ['no-change', 'g', null]]) {
  const x = run(p, u); check((want ? x.verdict === want : x.verdict !== 'ASK' && x.verdict !== 'WITNESS') && !x.key, `6. ${p}: ${x.verdict}, key ${x.key ? 'present' : 'none'}`);
}
{ const x = run('same-add', 'g'); check(x.verdict === 'WITNESS' && !!x.key && x.key.verdict?.startsWith('kept'), `6. same-add: ${x.verdict}, key ${x.key ? JSON.stringify(x.key).slice(0, 160) : 'none'}`); }
{ const x = run('add-same', 'g'); check(asked(x, 'Array.prototype.unread') && !/unattributed/.test(x.reason), `8. add-same named: ${x.reason.slice(0, 160)}`); }
{ const x = run('program-adds', 'Box.read'); const w = x.witnesses[0] ?? null; check(x.verdict === 'WITNESS' && /^program /.test(String(w?.input ?? '')) && w?.where?.parent?.returned === 'number' && w?.where?.candidate?.returned === 'undefined' && x.witnesses.every((v) => /^program /.test(String(v.input))), `9. program-adds: ${x.verdict}, the witness at ${w?.input ?? 'none'} (parent ${JSON.stringify(w?.where?.parent ?? null)}, candidate ${JSON.stringify(w?.where?.candidate ?? null)}): the parent's own later read finds its member, the candidate never sees it, no draw sees a member no step of its own added`); }
{ let src = ''; try { src = fs.readFileSync(path.join(ts, 'exec', 'realm-guard.mjs'), 'utf8'); } catch { src = ''; } const at = src.indexOf('// ---- body'), body = at < 0 ? '' : src.slice(at).split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  const calls = [...body.matchAll(/[\w\])'"`]\s*\.\s*[A-Za-z_$][\w$]*\s*\(/g)].map((m) => m[0]);
  check(at >= 0 && calls.length === 0, `7. the detector's body: ${calls.length} member call(s)${calls.length ? ': ' + calls.slice(0, 5).join(' | ') : ''}`); }
// The loader attributes ordinary extensions imported by the unit; a sighting at unit end has no side.
for (const [pair, verdict] of [['imported-equal', 'PASS-bounded'], ['imported-different', 'WITNESS']]) {
  const dir = path.join(F, pair), out = path.join(tmp, pair + '.json');
  const proc = spawnSync(process.execPath, [path.join(ts, 'exec/run.mjs'), '--parent', path.join(dir, 'parent/main.ts'),
    '--candidate', path.join(dir, 'candidate/main.ts'), '--unit', 'read', '--n', '4', '--no-project', '--out', out], { env, cwd: ts });
  const row = proc.status !== null && fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {};
  check(row.verdict === verdict && row.hostRealm?.changes?.some(x => x.at.startsWith('load')), pair + ': ' + row.verdict);
}
{
  const { realmStart, realmEnd } = await import('../exec/realm-guard.mjs');
  realmStart();
  try {
    Object.defineProperty(String.prototype, 'lengthNote', { value: 1, configurable: true });
    const found = realmEnd();
    check(found?.ask && /unattributed phase/.test(found.words), 'a member first seen at unit end stays open');
  } finally { Reflect.deleteProperty(String.prototype, 'lengthNote'); }
}
// The replaced-member case above uses the existing split fixture.
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `realm-guard: ${bad} of ${n} check(s) failed` : `realm-guard: ${n} checks pass`);
process.exit(bad ? 1 : 0);
