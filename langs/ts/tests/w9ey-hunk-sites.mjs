// Lane w9ey (design/w9ey-hunk-sites.md): the sites' cap (WITNESS_SITES) ends lane B only when every hunk of the unit has
// a witness. hunk_sites: eight label hunks differ on every drawn input, one site each, and fill the cap on the first
// input; the ninth, a safe-integer boundary, differs on one input the draws do not make and the input search sets.
// 1. plain: WITNESS; every hunk witnessed; the boundary's witness is the input search's, at its own line, by site; the
//    sites held past the cap are each a hunk's first (the hunks left at the cap alone), and the cap is held once every
//    hunk has a witness.
// 2. under LEAN_BREAK=w9ey-hunk-sites: WITNESS; the cap held at the labels' sites on the first input, the boundary's
//    hunk not witnessed, no search past the draws.
// 3. two runs give the same witnesses and hunk verdicts (the time-bounded searches' counts aside).
// --break: LEAN_BREAK=w9ey-hunk-sites on every run: part 1 fails.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const BREAK = process.argv.includes('--break');
const MINE = ['w9ey-hunk-sites'];
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, ...MINE].filter(Boolean).join(',');
const { WITNESS_SITES } = await import('../exec/sites.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9ey-'));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`w9ey-hunk-sites: FAIL ${m}`); process.exit(1); } checks++; };
const node = (args, extra = {}) => { const r = spawnSync('node', args, { encoding: 'utf8', env: { ...process.env, ...extra }, maxBuffer: 1 << 26 }); if (r.status !== 0) throw new Error(`${args.join(' ')}: exit ${r.status}: ${(r.stderr || '').slice(-400)}`); return r; };
const runUnit = (pair, unit, brk, tag) => {
  const d = path.join(here, 'pairs', pair), out = path.join(tmp, `${pair}_${unit}_${tag}.json`);
  node([path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--seed', '1', '--no-project', '--out', out], { LEAN_BREAK: [process.env.LEAN_BREAK, ...brk].filter(Boolean).join(',') });
  return JSON.parse(fs.readFileSync(out, 'utf8'));
};
const hunkAt = (r, line) => (r.bound?.hunks ?? []).find((h) => h.lines.candidate && h.lines.candidate[0] === line) ?? null;
const witnessOf = (r, line) => (r.witnesses ?? []).find((w) => w.where?.hunk?.lines?.candidate?.[0] === line) ?? null;
const BOUNDARY = 9, LABELS = 11, HUNKS = 9; // the candidate lines of the boundary's hunk and the first label's; the hunks of the pair

// 1. plain
{
  const r = runUnit('hunk_sites', 'report', [], 'plain');
  const first = hunkAt(r, BOUNDARY), second = hunkAt(r, LABELS);
  ok(r.verdict === 'WITNESS' && r.bound.hunks?.length === HUNKS, `hunk_sites: WITNESS with ${HUNKS} hunks (${r.verdict}, ${JSON.stringify(r.bound.hunks?.map((h) => [h.lines, h.verdict]))})`);
  ok(second?.verdict === 'witness' && first?.verdict === 'witness' && r.bound.hunks.every((h) => h.verdict === 'witness'), `hunk_sites: every hunk witnessed (${JSON.stringify(r.bound.hunks?.map((h) => [h.lines, h.verdict]))})`);
  const w = witnessOf(r, BOUNDARY);
  ok(w && w.source === 'search' && w.where.hunk.by === 'site' && w.where.lines.candidate.start === BOUNDARY, `hunk_sites: the boundary's witness is the input search's, at its own line, by site (${JSON.stringify({ source: w?.source, by: w?.where?.hunk?.by, line: w?.where?.lines?.candidate?.start, input: w?.input })})`);
  const before = new Set(r.witnesses.slice(0, WITNESS_SITES).map((x) => x.where?.hunk?.id)), past = r.witnesses.slice(WITNESS_SITES).map((x) => x.where?.hunk?.id);
  ok(past.length >= 1 && new Set(past).size === past.length && past.every((id) => id !== undefined && !before.has(id)), `hunk_sites: past the cap each site held is a hunk's first (${r.witnesses.length} witnesses; before the cap ${JSON.stringify([...before])}, past it ${JSON.stringify(past)})`);
  ok(r.bound.sites?.held === r.witnesses.length && r.witnesses.length >= WITNESS_SITES, `hunk_sites: the cap is held once every hunk has a witness (${JSON.stringify(r.bound.sites)})`);
  // 3. two runs give the same witnesses and hunk verdicts (the searches' own counts are bounded by CPU time and a far
  //    wall guard, so under a loaded host two runs may try a different number of inputs: the verdict, the sites and the
  //    hunks' verdicts are what the rule promises, and those are compared)
  const shape = (x) => JSON.stringify({ verdict: x.verdict, witnesses: (x.witnesses ?? []).map((w) => [w.source ?? null, w.where?.field, w.where?.lines?.candidate?.start ?? null, w.where?.hunk?.id ?? null, w.where?.hunk?.by ?? null]), hunks: (x.bound?.hunks ?? []).map((h) => [h.lines, h.verdict]) });
  const again = runUnit('hunk_sites', 'report', [], 'again');
  ok(shape(again) === shape(r), `hunk_sites: two runs give the same witnesses and hunk verdicts (${shape(r)} against ${shape(again)})`);
}
// 2. under the break: the cap ends lane B at the second hunk
{
  const r = runUnit('hunk_sites', 'report', MINE, 'off');
  ok(r.verdict === 'WITNESS' && r.witnesses.length === WITNESS_SITES && hunkAt(r, LABELS)?.verdict === 'witness', `hunk_sites: under the break the cap is held at the labels' hunk (${r.verdict}, ${r.witnesses?.length} witnesses)`);
  ok(hunkAt(r, BOUNDARY)?.verdict !== 'witness' && !witnessOf(r, BOUNDARY) && (r.bound.search?.tried ?? 0) === 0 && r.bound.sites?.stop === `${WITNESS_SITES} sites held`, `hunk_sites: under the break the boundary's hunk has no witness and no search ran past the draws (${JSON.stringify(hunkAt(r, BOUNDARY))}, search ${JSON.stringify(r.bound.search)}, sites ${JSON.stringify(r.bound.sites)})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9ey-hunk-sites: ${checks} checks pass${BREAK ? ' (--break: expected to fail)' : ''}`);
