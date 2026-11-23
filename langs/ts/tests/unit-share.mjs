// tests/unit-share.mjs (m-hard-ask, design/unit-share.md): the unit share. Pull-request pairs on the counted clock
// (LEAN_TEST_CLOCK: a turn of the first pass costs its share), the report's stop and rows read:
//   unit_share_files: today's run begins 6 of 9 (file c never begun); the share begins all 9, the stop naming the first
//     pass; with LEAN_BREAK=unit-share, 6 of 9 again.
//   unit_share_order (the injected first-pass cut LEAN_SHARE_TEST=first-cut:<units>, a count, never a time): y2's witness
//     stands; the second pass runs y1 (y.ts: one open unit) before any x unit (x.ts: ten); the x units it does not reach
//     read ASK "in the first pass; the search was not run: time", each having completed at least one input.
// --breaks: LEAN_BREAK=unit-share turns unit_share_files red (exit 0 when it does): the suite's break row.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'lean-unit-share-'));
const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok: !!ok }); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
const j = (x) => JSON.stringify(x);
async function run(pair, env) {
  await prPair(path.join(here, 'pairs', pair), { tmp, env: { LEAN_W1F_KEEP: '1', ...env } });
  const work = path.join(tmp, `pr_${pair}${env.LEAN_BREAK ? '_break_' + env.LEAN_BREAK : ''}`);
  let report = null; try { report = JSON.parse(fs.readFileSync(path.join(work, 'report.json'), 'utf8')); } catch { report = null; }
  return { stop: report?.stop ?? null, rows: (report?.rows ?? []).map((r) => ({ file: r.file, unit: r.unit, verdict: r.verdict, reason: String(r.reason ?? ''), unitShare: r.unitShare ?? null, coverage: r.coverage })) };
}
const FILES = { LEAN_TEST_CLOCK: 'before:8,turn:27' };
const ORDER = { LEAN_TEST_CLOCK: 'before:8,turn:5', LEAN_SHARE_TEST: 'first-cut:^(x\\d+|y1|y2)$' };
const FIRST_ONLY = /in the first pass(?:, under the floor of \d+)?; the search was not run: time/;
if (process.argv.includes('--breaks')) {
  const off = await run('unit_share_files', { ...FILES, LEAN_BREAK: 'unit-share' });
  fs.rmSync(tmp, { recursive: true, force: true });
  const red = off.stop?.clock === 'turns' && off.stop.reached < off.stop.total;
  console.log(`unit-share --breaks: unit-share turns unit_share_files ${red ? 'red' : 'green'}`);
  process.exit(red ? 0 : 1);
}
try {
  const on = await run('unit_share_files', FILES), off = await run('unit_share_files', { ...FILES, LEAN_BREAK: 'unit-share' });
  check('files: both runs on the counted clock', on.stop?.clock === 'turns' && off.stop?.clock === 'turns', j([on.stop?.clock, off.stop?.clock]));
  check('files, switch off: today\'s run begins 6 of 9, file c never begun', off.stop?.reached === 6 && off.stop?.total === 9 && off.rows.filter((r) => r.file === 'c.ts').every((r) => r.coverage === 'skipped:budget'), j([off.stop?.reached, off.stop?.total, off.rows.map((r) => [r.unit, r.coverage])]));
  check('files: with the share every unit is begun (9 of 9)', on.stop?.reached === 9 && on.stop?.total === 9 && !on.rows.some((r) => r.coverage === 'skipped:budget'), j([on.stop?.reached, on.stop?.total, on.rows.map((r) => [r.unit, r.verdict])]));
  check('files: the stop names the first pass, its share under the floor, and an entry a unit', on.stop?.unitShare?.firstPass?.units === 9 && on.stop.unitShare.firstPass.minShareSeconds > 0 && on.stop.unitShare.firstPass.minShareSeconds < 20 && on.stop.unitShare.units?.length === 9, j(on.stop?.unitShare?.firstPass));
  check('files, switch off: no unitShare in the stop', off.stop && !('unitShare' in off.stop), j(off.stop && Object.keys(off.stop)));
  const ord = await run('unit_share_order', ORDER);
  const row = (u) => ord.rows.find((r) => r.unit === u);
  const units = ord.stop?.unitShare?.units ?? [], second = units.filter((e) => e.pass === 2);
  check('order: every unit begun in the first pass (21 of 21)', ord.stop?.reached === 21 && ord.stop?.total === 21, j([ord.stop?.reached, ord.stop?.total]));
  // (the lead's ruling of 23 Nov) the injected cut names y2 at its first hold: on a lean that holds the first witness before
  // its control (held-witness-first) that hold comes before the control, so the cut lands inside the control BY CONSTRUCTION;
  // the share must not end the run there: y2 reads WITNESS, and its record names the control past the share
  check('order: y2, a behaviour change under the first pass, is a WITNESS (the share never ends its control)', row('y2')?.verdict === 'WITNESS', j(row('y2')));
  check('order: y2\'s record names the control the share passed in, whenever it did', row('y2')?.unitShare?.witness === true && (row('y2').unitShare.controlPastShare === undefined || typeof row('y2').unitShare.controlPastShare.seconds === 'number'), j(row('y2')?.unitShare));
  check('order: the second pass runs y1 first, for y.ts', second[0]?.unit === 'y1' && second[0]?.for === 'y.ts', j(second.map((e) => [e.unit, e.for])));
  check('order: y1 is decided by its second pass', ['PASS-bounded', 'PASS-proved'].includes(row('y1')?.verdict) && row('y1')?.unitShare?.pass === 2, j(row('y1')));
  check('order: the second pass lists y.ts (1 open) before x.ts (10 open)', j(ord.stop?.unitShare?.secondPass?.files) === j([{ file: 'y.ts', open: 1 }, { file: 'x.ts', open: 10 }]), j(ord.stop?.unitShare?.secondPass));
  const left = ord.rows.filter((r) => /^x\d+$/.test(r.unit) && r.unitShare?.pass === 1);
  check('order: an x unit the second pass did not reach reads ASK in the first pass\'s words, at least one input complete', left.length > 0 && left.every((r) => r.verdict === 'ASK' && FIRST_ONLY.test(r.reason) && r.unitShare.completed >= 1), j(left.map((r) => [r.unit, r.verdict, r.reason.slice(0, 90)])));
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
const bad = checks.filter((c) => !c.ok);
console.log(`unit-share: ${checks.length - bad.length} of ${checks.length} checks hold${bad.length ? ' — FAILED' : ''}`);
process.exit(bad.length ? 1 : 0);
