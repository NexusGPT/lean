// Lane w9dt-edit-not-a-cause (design/w9dt-stall-bound.md): the input search's bound counts the tries since it last
// reached a new target branch, so a climb toward a change behind a chain of guards is not cut while it gains.
// 1. search.mjs searchInputs on a synthetic chain: each try that takes the next guard reaches a new target; a chain
//    longer than maxInputs tries (16 guards, maxInputs 10) is climbed to its end (stop: every target branch reached), within SEARCH_RENEWALS x
//    maxInputs tries; a search that gains nothing stops at maxInputs tries, as before; the far cap ends a search that
//    gains at every try.
// 2. the pair stall_bound through exec/run.mjs (n 30): route's second hunk (the planted change past 32 guards) has its
//    own witness beside the first hunk's; routeSize (that hunk alone) is WITNESS.
// --break: LEAN_BREAK=w9dt-stall-bound on every run: parts 1 (the long chain) and 2 fail.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), lean = path.join(here, '..');
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'w9dt-stall-bound'].filter(Boolean).join(',');
const { searchInputs, SEARCH_RENEWALS } = await import('../exec/search.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w9dt-'));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`w9dt-stall-bound: FAIL ${m}`); process.exit(1); } checks++; };

// 1. a synthetic chain of K guards: guard j is passed when at least j + 1 leaves hold 1; each leaf takes the values 1
// and 2 (2 moves nothing). A recipe's hits: the targets g0..g(k-1) of the guards it passed and the next one's other outcome.
const chain = async (K, L, maxInputs, gainEvery = true) => {
  const passed = (inp) => Math.min(K, inp.filter((x) => x === 1).length);
  const hitsOf = (inp) => { const k = passed(inp); const h = new Set(); for (let j = 0; j < k; j++) h.add(`g${j}T`); if (k < K) h.add(`g${k}F`); return h; };
  const build = (recipe) => { const inp = Array(L).fill(0); for (const c of recipe.changes) inp[c.at[1]] = c.value; return inp; };
  const targets = Array.from({ length: K }, (_, j) => `g${j}T`);
  const start = [{ input: 0, hits: hitsOf(Array(L).fill(0)) }];
  const run = async (recipe) => ({ status: 'equal', hits: gainEvery ? hitsOf(build(recipe)) : new Set(['g0F']) });
  const changes = async () => Array.from({ length: L }, (_, j) => [1, 2].map((value) => ({ at: [0, j], op: 'set', value, tier: 0 }))).flat();
  return searchInputs({ seed: 1, targets, start, run, changes, maxInputs, maxMs: 60000 });
};
{
  const r = await chain(16, 16, 10);
  ok(r.stop === 'every target branch reached' && r.reached === 16 && r.tried > 10 && r.tried <= 10 * SEARCH_RENEWALS, `a chain of 16 guards climbed past 10 tries to its end (${JSON.stringify({ stop: r.stop, reached: r.reached, tried: r.tried, kept: r.kept })})`);
  const s = await chain(16, 16, 10, false);
  ok(s.stop === 'input bound' && s.tried === 10 && s.reached === 0, `a search that gains nothing stops at maxInputs tries (${JSON.stringify({ stop: s.stop, tried: s.tried })})`);
  const far = await chain(200, 200, 10);
  ok(far.stop === 'input bound' && far.tried === 10 * SEARCH_RENEWALS, `the far cap: SEARCH_RENEWALS x maxInputs tries end a search that gains at every few tries (${JSON.stringify({ stop: far.stop, tried: far.tried, reached: far.reached })})`);
}

// 2. the pair through lane B
{
  const d = path.join(here, 'pairs', 'stall_bound');
  const runUnit = (unit) => {
    const out = path.join(tmp, `${unit}.json`);
    const r = spawnSync(process.execPath, [path.join(lean, 'exec', 'run.mjs'), '--parent', path.join(d, 'parent.ts'), '--candidate', path.join(d, 'candidate.ts'), '--unit', unit, '--n', '30', '--no-project', '--out', out], { encoding: 'utf8', env: process.env });
    ok(fs.existsSync(out), `lane B ran ${unit} (${(r.stderr || '').trim().split('\n').pop()})`);
    return JSON.parse(fs.readFileSync(out, 'utf8'));
  };
  const route = runUnit('route'), hunks = route.bound?.hunks ?? [];
  const row = (line) => hunks.find((h) => h.lines?.candidate?.[0] === line);
  ok(route.verdict === 'WITNESS' && row(9)?.verdict === 'witness', `route: the pull request's own hunk (line 9) witnessed (${JSON.stringify(hunks.map((h) => [h.lines?.candidate, h.verdict]))})`);
  ok(row(43)?.verdict === 'witness', `route: the planted hunk (line 43, past 32 guards) has its own witness (${JSON.stringify(row(43)?.verdict)}; search ${JSON.stringify({ stop: route.bound?.search?.stop, tried: route.bound?.search?.tried, kept: route.bound?.search?.kept })})`);
  const size = runUnit('routeSize');
  ok(size.verdict === 'WITNESS', `routeSize (the planted hunk alone, the cause stage's reading) WITNESS (${size.verdict}; search ${JSON.stringify({ stop: size.bound?.search?.stop, tried: size.bound?.search?.tried })})`);
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`w9dt-stall-bound: ${checks} checks pass`);
