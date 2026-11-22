// The both-unresolved rule (lane m-hard-survivors-both-unresolved, design/both-unresolved.md): three pairs read as pull
// requests (tests/pr-pair.mjs), the row of the unit the change adds read:
//   both_unresolved_alias     both versions import an alias id onto a path neither tree holds: with the rule the module is
//                             the environment's and the new units run (NEW), the row's records naming the module; the
//                             written test of `twice` (which reads nothing of it) mocks it as lean held it, and that of
//                             `boosted` (which calls it) asserts no answer of the stand-in (no toEqual of a returned value);
//                             with LEAN_BREAK=both-unresolved `twice` is REFUSE (Cannot find module), as before.
//   both_unresolved_new_only  only the new version imports it: REFUSE, with the rule and without it (the control).
//   both_unresolved_removed   the old tree holds the file and the change deletes it: REFUSE, with and without (the control).
// No clock is read: every check is a verdict or a record.
// --breaks: with LEAN_BREAK=both-unresolved, the pair the rule decides is red (exit 0 when it is): the suite's break row.
//   node tests/both-unresolved.mjs      exit 0 when every check holds
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-both-unresolved-'));
const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: !!ok }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
let seq = 0;
async function run(pair, env = {}) {
  const own = path.join(tmp, `run-${++seq}`); fs.mkdirSync(own, { recursive: true });
  const pairChecks = await prPair(path.join(here, 'pairs', pair), { tmp: own, env: { ...env, LEAN_W1F_KEEP: '1' } });
  const work = path.join(own, `pr_${pair}${env.LEAN_BREAK ? '_break_' + env.LEAN_BREAK : ''}`);
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(work, 'report.json'), 'utf8')); } catch { report = null; }
  const row = (report?.rows ?? []).find((r) => r.file === 'lib/tool.ts' && r.unit === 'twice') ?? null;
  const boosted = (report?.rows ?? []).find((r) => r.file === 'lib/tool.ts' && r.unit === 'boosted') ?? null;
  return { pairChecks, row, boosted };
}
const brief = (r) => r ? `${r.verdict}: ${String(r.reason ?? '').slice(0, 160)}` : 'no row';
const named = (r) => (r?.records ?? []).some((x) => x?.kind === 'new:both-unresolved' && (x.modules ?? []).some((m) => m.specifier === 'core/extra'));
const MISSING = /Cannot find module|does not resolve|unresolved/;
if (process.argv.includes('--breaks')) {
  const a = await run('both_unresolved_alias', { LEAN_BREAK: 'both-unresolved' });
  fs.rmSync(tmp, { recursive: true, force: true });
  const red = a.row?.verdict === 'REFUSE' && MISSING.test(String(a.row.reason));
  console.log(`both-unresolved --breaks: both-unresolved turns ${red ? 1 : 0} of 1 pairs red (${brief(a.row)})`);
  process.exit(red ? 0 : 1);
}
try {
  const a = await run('both_unresolved_alias'), aOld = await run('both_unresolved_alias', { LEAN_BREAK: 'both-unresolved' });
  check('alias, rule removed: the new unit is refused at the unresolved import', aOld.row?.verdict === 'REFUSE' && MISSING.test(String(aOld.row.reason)), brief(aOld.row));
  check('alias: with the rule the new unit runs (NEW)', a.row?.verdict === 'NEW', brief(a.row));
  check('alias: the row names the module neither version resolves', named(a.row), JSON.stringify((a.row?.records ?? []).filter((x) => x?.kind === 'new:both-unresolved')));
  check('alias: the pair reads', a.pairChecks.every((c) => c.ok), a.pairChecks.filter((c) => !c.ok).map((c) => c.detail).join('; '));
  const written = (r) => (r?.records ?? []).filter((x) => x?.kind === 'new:proposed-test').map((x) => String(x.text ?? ''));
  check('alias: the written test of twice mocks the module as lean held it', written(a.row).length > 0 && written(a.row).every((t) => t.includes('vi.mock("core/extra"')), written(a.row).map((t) => t.slice(0, 120)).join(' | '));
  check('alias: boosted (it calls the module) runs, and no written test of it asserts a returned value', a.boosted?.verdict === 'NEW' && written(a.boosted).every((t) => !/expect\(boosted\([^)]*\)\)\.toEqual/.test(t)), `${brief(a.boosted)}; ${written(a.boosted).length} written`);
  for (const pair of ['both_unresolved_new_only', 'both_unresolved_removed']) {
    const now = await run(pair), old = await run(pair, { LEAN_BREAK: 'both-unresolved' });
    check(`${pair}: REFUSE with the rule, at the unresolved import`, now.row?.verdict === 'REFUSE' && MISSING.test(String(now.row.reason)), brief(now.row));
    check(`${pair}: the same row as with the rule removed`, JSON.stringify([now.row?.verdict, now.row?.reason]) === JSON.stringify([old.row?.verdict, old.row?.reason]), `${brief(now.row)} | ${brief(old.row)}`);
    check(`${pair}: no record names a both-unresolved module`, !(now.row?.records ?? []).some((x) => x?.kind === 'new:both-unresolved'));
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
const bad = checks.filter((c) => !c.ok);
console.log(`both-unresolved: ${checks.length - bad.length} of ${checks.length} checks hold${bad.length ? ' — FAILED' : ''}`);
process.exit(bad.length ? 1 : 0);
