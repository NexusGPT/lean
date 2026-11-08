// Lane w9cw-hunk-witnesses (design/w9cw-hunk-witnesses.md): every changed hunk of a unit gets its own witness attempt, and
// the record says per hunk what lean found.
// 1. search.mjs changedLines: the hunks of a line diff (a change, a deletion with the line it sits before, an insertion).
// 2. hunk_single (no regression): one hunk; the verdict, the witnesses and their sites are the same with the mechanisms
//    and under every break of the lane; the record names the one hunk `witness`.
// 3. hunk_inert (rule 1, rule 3): the site is the return, in no hunk; the reversion of each hunk on that input says the
//    label's hunk is the cause; the sum's rewrite is `reached, no difference within the bound`, never `witness`.
// 4. hunk_masked (rule 2, masked; the trace regions): the first hunk is a changed request every input makes, the second a
//    changed value the world masks; past the first witness the world search takes the second as its goal and the sides
//    add different entries, a later region of the trace, at a callee's statement, attributed by reversion at the site.
// 5. hunk_exit (rule 2, behind an exit): every input returns in the loop at a world answer; the exit climbs reach the
//    summary and the second hunk is witnessed; under hunk-objective it stays unreached.
// 6. two runs byte-equal; the record carries no measured seconds (readings counts the type programs, never their CPU:
//    LEAN_BREAK=readings-seconds-record puts it back and this part fails at once, the byte-equal check on some runs).
// --break: LEAN_BREAK=hunk-attribution,hunk-objective,hunk-trace-regions,hunk-record on every run: part 2's record check and parts 3, 4 and 5 fail.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const MINE = ['hunk-attribution', 'hunk-objective', 'hunk-trace-regions', 'hunk-record'];
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...MINE].filter(Boolean).join(',');
const { changedLines, hunkIndex } = await import('../exec/search.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9cw-'));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`w9cw-hunk-witnesses: FAIL ${m}`); process.exit(1); } checks++; };

// 1. the hunks of a line diff
{
  const ch = changedLines('a\nb\nc\nd\ne\nf\ng\n', 'a\nB\nc\nd\nE1\nE2\nf\n');
  ok(JSON.stringify(ch.hunks.map((h) => [h.parent, h.candidate])) === JSON.stringify([[[2, 2], [2, 2]], [[5, 5], [5, 6]], [[7, 7], null]]), `three hunks: a change, a change that adds a line, a deletion (${JSON.stringify(ch.hunks)})`);
  ok(ch.hunks[2].before.candidate === 8 && ch.hunks[0].before.parent === null, 'a deletion carries the candidate line it sits before; a change carries none');
  const del = changedLines('a\nb\nc\n', 'a\nc\n').hunks, ins = changedLines('a\nc\n', 'a\nb\nc\n').hunks;
  ok(del.length === 1 && del[0].candidate === null && del[0].before.candidate === 2 && ins.length === 1 && ins[0].parent === null && ins[0].before.parent === 2, 'a pure deletion and a pure insertion');
  ok(changedLines('x\n', 'x\n').hunks.length === 0, 'equal texts: no hunk');
  const idx = hunkIndex(ch.hunks);
  ok(idx.of('candidate', 6) === 1 && idx.of('parent', 7) === 2 && idx.of('candidate', 7) === -1 && JSON.stringify(idx.ofLines('candidate', [2, 5, 6])) === '[0,1]', 'hunkIndex: the hunk of a line on a side, the hunks of lines');
}

// the pairs
const node = (args, extra = {}) => { const r = spawnSync('node', args, { encoding: 'utf8', env: { ...process.env, ...extra }, maxBuffer: 1 << 26 }); if (r.status !== 0) throw new Error(`${args.join(' ')}: exit ${r.status}: ${(r.stderr || '').slice(-400)}`); return r; };
const runUnit = (pair, unit, brk, tag) => {
  const d = path.join(here, 'pairs', pair), out = path.join(tmp, `${pair}_${unit}_${tag}.json`);
  node([path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--out', out], { LEAN_BREAK: [process.env.LEAN_BREAK, ...brk].filter(Boolean).join(',') });
  return JSON.parse(fs.readFileSync(out, 'utf8'));
};
const sitesOf = (r) => (r.witnesses ?? []).map((w) => [JSON.stringify(w.input), w.where?.field, w.where?.lines?.candidate?.start ?? null, w.where?.lines?.parent?.start ?? null]);
const hunkAt = (r, line) => (r.bound?.hunks ?? []).find((h) => h.lines.candidate && h.lines.candidate[0] === line) ?? null;
const witnessOf = (r, line) => (r.witnesses ?? []).find((w) => w.where?.hunk?.lines?.candidate?.[0] === line) ?? null; // the first witness attributed to the hunk at that candidate line

// 2. hunk_single: no regression
{
  const plain = runUnit('hunk_single', 'price', [], 'plain'), off = runUnit('hunk_single', 'price', MINE, 'off');
  ok(plain.verdict === 'WITNESS' && off.verdict === plain.verdict, `hunk_single: the verdict is the same with the mechanisms and without (${plain.verdict}, ${off.verdict})`);
  ok(JSON.stringify(sitesOf(plain)) === JSON.stringify(sitesOf(off)), `hunk_single: the witnesses and their sites are the same (${JSON.stringify(sitesOf(plain))} against ${JSON.stringify(sitesOf(off))})`);
  ok(plain.bound.hunks?.length === 1 && plain.bound.hunks[0].verdict === 'witness' && plain.hunks?.length === 1 && plain.witnesses[0].where.hunk?.by === 'site', `hunk_single: the record names the one hunk witness, at its site (${JSON.stringify(plain.bound.hunks)})`);
  ok(!off.bound.hunks && !off.witnesses[0].where.hunk, 'hunk_single: under the breaks no record and no attribution');
}

// 3. hunk_inert: the inert hunk is reached, not witnessed; the cause is found by reversion
{
  const r = runUnit('hunk_inert', 'sizes', [], 'plain');
  const sum = hunkAt(r, 4), label = hunkAt(r, 6);
  ok(r.verdict === 'WITNESS' && r.bound.hunks?.length === 2, `hunk_inert: WITNESS with two hunks (${r.verdict}, ${JSON.stringify(r.bound.hunks)})`);
  ok(label?.verdict === 'witness' && label.site?.candidate === 7 && label.inputs.witnesses?.length >= 1, `hunk_inert: the label's hunk is witness at the return (${JSON.stringify(label)})`);
  ok(sum?.verdict === 'reached, no difference within the bound' && sum.inputs.ran > 0 && sum.inputs.ran === sum.inputs.of && sum.site?.statement?.line === 4, `hunk_inert: the sum's rewrite is reached, no difference within the bound, on every run (${JSON.stringify(sum)})`);
  ok(r.witnesses.every((w) => w.where.hunk?.lines.candidate?.[0] === 6) && /reversion/.test(r.witnesses[0].where.hunk?.by ?? ''), `hunk_inert: every witness is attributed to the label's hunk, by reversion (${JSON.stringify(r.witnesses.map((w) => w.where.hunk))})`);
  const noRecord = runUnit('hunk_inert', 'sizes', ['hunk-record'], 'norecord');
  ok(!noRecord.bound.hunks && !noRecord.hunks && noRecord.witnesses[0].where.hunk, 'hunk_inert: under hunk-record the attribution stands and the record is gone');
  const noAttr = runUnit('hunk_inert', 'sizes', ['hunk-attribution'], 'noattr');
  ok(!noAttr.witnesses[0].where.hunk && noAttr.bound.hunks?.every((h) => h.verdict !== 'witness'), `hunk_inert: under hunk-attribution no witness names a hunk and the record marks none witness (${JSON.stringify(noAttr.bound.hunks?.map((h) => h.verdict))})`);
}

// 4. hunk_masked: the world search past the first witness, for the hunk with no witness; the trace regions
{
  const r = runUnit('hunk_masked', 'register', [], 'plain');
  const logH = hunkAt(r, 16), gate = hunkAt(r, 18);
  ok(r.verdict === 'WITNESS' && logH?.verdict === 'witness' && gate?.verdict === 'witness', `hunk_masked: both hunks witnessed (${JSON.stringify(r.bound.hunks?.map((h) => [h.lines, h.verdict]))})`);
  const w = witnessOf(r, 18);
  ok(w && w.source === 'world' && w.replayed === true && (w.input.world ?? []).length >= 1 && w.where.field === 'trace' && w.where.region === true && w.where.lines.candidate.start === 9 && w.where.hunk.by === 'reversion at the site', `hunk_masked: the gate's witness is the world search's, a later trace region at the callee's add, attributed by reversion at the site (${JSON.stringify({ source: w?.source, input: w?.input, where: w?.where })})`);
  ok(r.bound.world?.goals === 0 && r.bound.world.stop === 'divergence', `hunk_masked: the world search ran for the goal and ended at its divergence (${JSON.stringify(r.bound.world?.stop)}, goals ${r.bound.world?.goals})`);
  const noObj = runUnit('hunk_masked', 'register', ['hunk-objective'], 'noobj');
  ok(hunkAt(noObj, 18)?.verdict === 'reached, no difference within the bound' && !noObj.bound.world, `hunk_masked: under hunk-objective no world search past the witness, the gate's hunk reached and equal (${JSON.stringify(hunkAt(noObj, 18))})`);
  const noRegions = runUnit('hunk_masked', 'register', ['hunk-trace-regions'], 'noregions');
  ok(hunkAt(noRegions, 18)?.verdict !== 'witness', `hunk_masked: under hunk-trace-regions the later region is no site, the gate's hunk is not witnessed (${hunkAt(noRegions, 18)?.verdict})`);
}

// 5. hunk_exit: the exit climbs past the first witness, for the hunk behind the exit
{
  const r = runUnit('hunk_exit', 'summary', [], 'plain');
  const first = hunkAt(r, 13), ret = hunkAt(r, 20);
  ok(r.verdict === 'WITNESS' && first?.verdict === 'witness' && ret?.verdict === 'witness', `hunk_exit: both hunks witnessed (${JSON.stringify(r.bound.hunks?.map((h) => [h.lines, h.verdict]))})`);
  const w = witnessOf(r, 20);
  ok(w && w.source === 'world' && w.where.field === 'outcome' && w.where.lines.candidate.start === 20 && w.where.hunk.by === 'site' && r.bound.world?.pastExit?.climbs >= 1, `hunk_exit: the summary's witness is an exit climb's, at the summary's own line (${JSON.stringify({ source: w?.source, input: w?.input, pastExit: r.bound.world?.pastExit })})`);
  ok(first.lines.parent === null && first.before?.parent === 13, `hunk_exit: the inserted hunk carries the parent line it sits before (${JSON.stringify(first)})`);
  const noObj = runUnit('hunk_exit', 'summary', ['hunk-objective'], 'noobj');
  ok(hunkAt(noObj, 20)?.verdict === 'unreached' && hunkAt(noObj, 20).inputs.ran === 0, `hunk_exit: under hunk-objective the summary's hunk stays unreached (${JSON.stringify(hunkAt(noObj, 20))})`);
  // 6. two runs equal
  ok(r.readings?.programs > 0 && !('cpuSeconds' in r.readings), `hunk_exit: the record names lean's reading of the types by its counts, not by its measured seconds (${JSON.stringify(r.readings)})`);
  const again = runUnit('hunk_exit', 'summary', [], 'again');
  ok(JSON.stringify(again) === JSON.stringify(r), 'hunk_exit: two runs byte-equal');
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9cw-hunk-witnesses: ${checks} checks pass${BREAK ? ' (--break: expected to fail)' : ''}`);
