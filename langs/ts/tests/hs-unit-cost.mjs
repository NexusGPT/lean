// What a unit's check costs, and when its search may stop (lane hs-unit-cost, design/hs-unit-cost.md): the stops stated
// in evidence, each with its check on lane B's record (the verdicts do not move; the tries do).
//   hs-unit-cost-turns      exec/search.mjs searchInputs resume: a turn's target is a changed statement no input completed
//                           or a split no input reached (pair cost_turns_completed: both done, plain outcomes left; no turn)
//   hs-unit-cost-witnessed  exec/run.mjs searchLeft: past a witness the input search and the turns run only while a hunk of
//                           the unit has no witness (pair cost_witnessed_hunks: one hunk, witnessed by a draw; no search)
// and the obligation no stop may break: a unit whose changed statement no input completed keeps its turns, and they find
// its witness (pair search_unreached_budget, lane hs-unreached-budget: WITNESS from a turn, under both mechanisms); a
// split no input reached keeps its turns, and they find its witness (pair observed_stubbed under LEAN_BREAK=w9cz-observed,
// lane w9cz's own break: no observed call, every changed statement completed by the draws, the `>=` / `>` split's turn
// gives the WITNESS; the first form of this lane's rule lost it, caught by the lead's checks body).
//
//   node tests/hs-unit-cost.mjs              the checks, then each break (each must turn its own check red)
//   node tests/hs-unit-cost.mjs --break <m>  one mechanism removed: its check is red, exit 1 (as it must be)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.join(here, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-unit-cost-'));
let runs = 0;
function laneB(pair, unit, breaks, extra = []) {
  breaks = [...breaks, ...extra];
  const d = path.join(here, 'pairs', pair), out = path.join(tmp, `${pair}-${runs++}.json`);
  const env = { ...process.env }; if (breaks.length) env.LEAN_BREAK = breaks.join(','); else delete env.LEAN_BREAK;
  const p = spawnSync(process.execPath, [path.join(lean, 'exec/run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--no-project', '--out', out], { env, encoding: 'utf8', timeout: 600000 });
  let r = null; try { r = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { /* none written */ }
  return r ?? { verdict: `no result (exit ${p.status}): ${(p.stderr || '').trim().split('\n').pop()}` };
}
const searchOf = (r) => r?.bound?.search ?? {};
const CHECKS = [
  { mech: 'hs-unit-cost-turns', name: 'cost_turns_completed: every changed statement completed and the split reached, PASS-bounded with no turn', run: (b) => laneB('cost_turns_completed', 'sign', b),
    ok: (r) => { const s = searchOf(r); return r.verdict === 'PASS-bounded' && s.statements?.reached === s.statements?.targets && s.statements?.targets > 0 && !s.resumed && s.tried <= 30; },
    say: (r) => { const s = searchOf(r); return `${r.verdict}; stop ${s.stop}, ${s.tried} tries, statements ${s.statements?.reached}/${s.statements?.targets}, turns ${s.resumed ? s.resumed.tried : 'none'}`; } },
  { mech: 'hs-unit-cost-witnessed', name: 'cost_witnessed_hunks: the one hunk witnessed by a draw, WITNESS with no search past it', run: (b) => laneB('cost_witnessed_hunks', 'fee', b),
    ok: (r) => { const s = searchOf(r); return r.verdict === 'WITNESS' && (r.bound?.hunks ?? []).every((h) => h.verdict === 'witness') && s.tried === 0 && s.stop === 'every hunk witnessed'; },
    say: (r) => { const s = searchOf(r); return `${r.verdict}; stop ${s.stop}, ${s.tried} tries, hunks ${(r.bound?.hunks ?? []).map((h) => h.verdict).join(', ')}, sites ${r.bound?.sites?.held}`; } },
  { mech: null, name: 'observed_stubbed under LEAN_BREAK=w9cz-observed: a split no input reached keeps its turns, WITNESS from a turn', run: (b) => laneB('observed_stubbed', 'total', b, ['w9cz-observed']),
    ok: (r) => r.verdict === 'WITNESS' && (searchOf(r).resumed?.tried ?? 0) > 0,
    say: (r) => `${r.verdict}; turns ${searchOf(r).resumed?.tried ?? 'none'}, stop ${searchOf(r).stop}` },
  { mech: null, name: 'search_unreached_budget: a changed statement no draw completes keeps its turns, WITNESS from a turn', run: (b) => laneB('search_unreached_budget', 'grade', b),
    ok: (r) => r.verdict === 'WITNESS' && (searchOf(r).resumed?.tried ?? 0) > 0,
    say: (r) => `${r.verdict}; turns ${searchOf(r).resumed?.tried ?? 'none'}, stop ${searchOf(r).stop}` },
];
const one = process.argv.indexOf('--break') >= 0 ? process.argv[process.argv.indexOf('--break') + 1] : null;
const rows = []; let bad = 0;
const check = (c, breaks, wantOk) => { const r = c.run(breaks); const ok = c.ok(r); if (ok !== wantOk) bad++; rows.push(`| ${c.name} | ${breaks.join(',') || '-'} | ${c.say(r)} | ${ok === wantOk ? 'PASS' : 'FAIL'} |`); return ok; };
if (one) {
  const c = CHECKS.find((x) => x.mech === one); if (!c) { console.error(`no mechanism ${one}`); process.exit(2); }
  const ok = check(c, [one], false);
  console.log(`| check | break | got | res |\n| --- | --- | --- | --- |\n${rows.join('\n')}`);
  process.exit(ok ? 0 : 1); // red under its break: exit 1, as it must be
}
for (const c of CHECKS) check(c, [], true);
for (const c of CHECKS) if (c.mech) check(c, [c.mech], false); // each break turns its own check red
for (const o of CHECKS.filter((c) => !c.mech)) check(o, CHECKS.filter((c) => c.mech).map((c) => c.mech), true); // and the obligations hold with both mechanisms off
console.log(`| check | break | got | res |\n| --- | --- | --- | --- |\n${rows.join('\n')}`);
console.log(bad ? `${bad} check(s) wrong` : `ALL PASS (${rows.length} checks)`);
process.exit(bad ? 1 : 0);
