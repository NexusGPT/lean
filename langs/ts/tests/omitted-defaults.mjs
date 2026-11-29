// (lane h31-default, design/omitted-defaults.md) A CHANGED DEFAULT IS SEARCHED WITH ITS ARGUMENT LEFT OUT.
// tests/fixtures/omitted-defaults/candidate.ts, unit `Vault.open(shelf, id, mustExist = true)` (a new unit): one shelf
// only, then a missing entry is an error unless the caller passes false. The draws pass the flag or leave it out, but the
// one case that leaves it out finds an entry, so the default decides nothing there: lean's changed-default mutant
// (`true` -> `false`) survives. The survivor search starts from the cases that complete the most statements and leaves
// each argument out first.
//   1. the changed-default mutant is killed, by a searched case whose move leaves the flag out (`arg2 set undefined`)
//   2. the written test holds that case
//   under LEAN_BREAK=omitted-defaults (the --break run) checks 1 and 2 fail
//   node tests/omitted-defaults.mjs            green
//   node tests/omitted-defaults.mjs --break    LEAN_BREAK=omitted-defaults (red: checks 1 and 2)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, 'omitted-defaults'].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url)), F = path.join(here, 'fixtures', 'omitted-defaults', 'candidate.ts');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const r = spawnSync(process.execPath, [path.join(here, '..', 'check.mjs'), '--candidate', F, '--unit', 'Vault.open', '--n', '30', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let f = null; try { f = JSON.parse(r.stdout); } catch { f = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const t = (f.certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test') ?? null;
const site = (t?.mutants?.sites ?? []).find((s) => s.kind === 'changed-default') ?? null;
const moves = (t?.mutants?.searched?.sites ?? []).filter((s) => s.kind === 'changed-default').map((s) => s.move);
const said = JSON.stringify({verdict: f.verdict, cases: t?.cases ?? null, site, moves});
ok(!!site && site.killer != null && site.confirmed === true && moves.some((mv) => /set undefined$/.test(String(mv))), `1. the changed default is killed by a case that leaves its argument out (${said})`);
ok(!!t && /self\.open\("main-shelf", "[^"]*", undefined\)\)\.rejects/.test(String(t.text)), `2. the written test holds a case that leaves the flag out where the default throws (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`omitted-defaults: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break omitted-defaults: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
