#!/usr/bin/env node
// (m-merge-lean, design/reach-words.md) the reach record says why a changed statement stayed unreached: the searches'
// own words on the row. Two pull-request pairs of tests/reach-words/ read through tests/pr-pair.mjs and pr.mjs (the real
// path: the rows of pr.mjs's report), then the same first pair under LEAN_BREAK=reach-words. No row's check reads a time.
//   node tests/reach-words.mjs     exit 0 green, 1 red
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { prPair } from './pr-pair.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP ?? os.tmpdir(), 'reach-words-'));
let failed = 0;
const ok = (c, what, detail = '') => { if (!c) failed++; console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${detail ? ` | ${String(detail).slice(0, 300)}` : ''}`); };
async function rowsOf(name, env = {}) {
  const t = path.join(tmp, `${name}${env.LEAN_BREAK ? '_break' : ''}`);
  await prPair(path.join(here, 'reach-words', name), { tmp: t, env: { LEAN_W1F_KEEP: '1', ...env } });
  const work = fs.readdirSync(t).filter((x) => x.startsWith('pr_')).map((x) => path.join(t, x))[0];
  try { return JSON.parse(fs.readFileSync(path.join(work, 'report.json'), 'utf8')).rows ?? []; } catch { return []; }
}
const at = (rows, file, unit) => rows.find((r) => r.file === file && r.unit === unit) ?? null;

const rows = await rowsOf('rw_pr');
{ const r = at(rows, 'index.ts', 'label'), w = r?.reach?.words;
  ok(typeof w?.search?.stop === 'string' && typeof w.search.tried === 'number' && typeof w.world?.stop === 'string' && typeof w.world.shut === 'string', 'a world branch after another completed statement: the search\'s stop and tries, the world search ran and climbed nothing (no infected start)', JSON.stringify(w)); }
{ const r = at(rows, 'index.ts', 'endpoint'), w = r?.reach?.words;
  ok(w?.search?.stop === 'every unreached target had its turn' && Array.isArray(w.search.turns) && w.search.turns.length > 0 && w.search.turns.every((t) => t.reached === false && t.tried > 0), 'a target no honest move reaches (the parsed URL against the module\'s own object): every unreached target had its turn, each turn named not reached', JSON.stringify(w)); }
{ const r = at(rows, 'banner.tsx', 'Banner'), w = r?.reach?.words;
  ok(w?.world?.ran === false && w.world.why === 'a rendered unit' && typeof w.search?.stop === 'string', 'a rendered unit: the world search did not run, by its shut-out', JSON.stringify(w)); }
{ const r = at(rows, 'fresh.ts', 'double'), w = r?.reach?.words;
  ok(r?.verdict === 'NEW' && w?.world?.ran === false && /^a new unit/.test(w.world.why ?? '') && w.writer !== undefined, 'a new unit: no world search (a new unit), the writer\'s words', JSON.stringify(w)); }
const heavy = await rowsOf('rw_heavy_one');
{ const r = at(heavy, 'index.ts', 'endpoints'), s = r?.reach?.words?.search;
  // (the lead, 24 Nov) counted, never timed: whether the search ends on its time or reaches every target follows the machine and the head
  ok(typeof s?.stop === 'string' && s.stop.length > 0 && s.tried > 0 && (s.moreTurns ?? 0) > 0 && Array.isArray(s.turns) && s.turns.length > 0, 'one unit heavy by its count of changed statements: the search says its own stop and its tries, and the turns past the words\' bound are counted', JSON.stringify(s)); }
// the search's stop on its time, read from a record of the shape exec/run.mjs writes (no run: the stop of a real run follows the machine)
{ const { reachWords } = await import('../reach-row.mjs');
  const turns = Array.from({ length: 40 }, (_, k) => ({ target: `P:s${k}`, tried: 2, reached: k < 3, stop: k < 3 ? 'turn target reached' : 'turn budget' }));
  const w = reachWords({ certificate: { lanes: { B: { bound: { search: { source: 'search', stop: 'time bound', tried: 80, kept: 3, turns } } } } } })?.search;
  ok(w?.stop === 'time bound' && w.tried === 80 && Array.isArray(w.turns) && w.turns.length > 0 && w.turns.length < 40 && w.turns.length + (w.moreTurns ?? 0) === 40, 'a search that stops on its time with targets left: the stop word, the tries, the first turns and the count of the turns past the words\' bound', JSON.stringify(w)); }
// the phase-keeps cut (design/phase-keeps.md): the record shape exec/run.mjs writes past the draws, read by the words
{ const { reachWords } = await import('../reach-row.mjs');
  const w = reachWords({ certificate: { lanes: { B: { bound: { search: { source: 'search', stop: 'draws only: the phases past the draws did not finish', tried: 0 }, laterPhaseCut: { phase: 'world', input: 3, bound: 'cpu', unitSeconds: 20, cpuSeconds: 21, wallSeconds: 22, words: 'spin-bound' } } } } } });
  ok(w?.cut?.phase === 'world' && w.cut.input === 3 && w.cut.bound === 'cpu' && /draws only/.test(w.search.stop), 'a later phase cut at lane B\'s bound: the words name the phase, its input and the bound', JSON.stringify(w)); }
const off = await rowsOf('rw_pr', { LEAN_BREAK: 'reach-words' });
ok(rows.length > 0 && off.length === rows.length && off.every((r) => !r.reach?.words) && off.every((r) => at(rows, r.file, r.unit)?.verdict === r.verdict), 'LEAN_BREAK=reach-words: no row carries words, every verdict the same', JSON.stringify(off.map((r) => [r.unit, r.verdict, !!r.reach?.words])));
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
