#!/usr/bin/env node
// The step cache's bound (lane m-merge-lean, design/step-cache-age.md): when a run of the suite ends (tests/run.mjs, the
// whole suite or one pair run by hand), an entry of ANOTHER producer that no run read or wrote for 24 hours is removed;
// an entry of the running producer is never removed, however old; an entry read again is young again (a hit touches it).
// The entries are planted in a fresh cache folder, then the real entry point runs one pair over that folder.
// Run: node langs/ts/tests/step-cache-sweep.mjs   (LEAN_BREAK=step-cache-sweep: nothing removed, no hit touched: red)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lean-step-sweep-')), cache = path.join(tmp, 'cache');
process.env.LEAN_STEP_CACHE_DIR = cache; delete process.env.LEAN_STEP_CACHE;
const { cachedRun, producerHash } = await import('./stepcache.mjs');
const sha = (s) => createHash('sha256').update(s).digest('hex');
const DAY = 24 * 3600 * 1000, old = new Date(Date.now() - 3 * DAY), young = new Date(Date.now() - 3600 * 1000);
let fail = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); if (!ok) fail++; };
// an entry as stepcache.mjs stores it; `head` (producer, kind) first when given, none for an entry stored before the bound
const put = (name, head, when, suffix = '') => {
  const key = sha(name), f = path.join(cache, key.slice(0, 2), key + '.json' + suffix);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ ...(head ?? {}), key, cmd: 'node', args: [name], status: 0, stdout: '', stderr: '', outs: {}, digest: sha(JSON.stringify({})), date: when.toISOString() }));
  fs.utimesSync(f, when, when); return f;
};
const other = 'f'.repeat(64);
const planted = {
  'this producer (all), 3 days unused': [put('mine-all', { producer: producerHash(root, 'all'), kind: 'all' }, old), true],
  'this producer (exec), 3 days unused': [put('mine-exec', { producer: producerHash(root, 'exec'), kind: 'exec' }, old), true],
  'another producer, 3 days unused': [put('other-old', { producer: other, kind: 'all' }, old), false],
  'another producer, used an hour ago': [put('other-young', { producer: other, kind: 'all' }, young), true],
  'no producer recorded, 3 days unused': [put('legacy-old', null, old), false],
  'no producer recorded, used an hour ago': [put('legacy-young', null, young), true],
  'a writer\'s temporary file, 3 days old': [put('next-old', null, old, '.4242.0.next'), false],
};
// a hit makes its entry young: the step stored, made 3 days old, then read again
const input = path.join(tmp, 'unit.ts'); fs.writeFileSync(input, 'export const x = 1;\n');
let runs = 0;
const step = () => cachedRun(() => { runs++; return { status: 0, stdout: 'ok', stderr: '', signal: null }; }, 'node', [path.join(root, 'langs/ts/check.mjs'), input], { root, files: [input], normalise: [[tmp, '<tmp>']] });
step();
const stored = fs.readdirSync(cache, { recursive: true }).map((r) => path.join(cache, r)).filter((f) => f.endsWith('.json') && fs.statSync(f).isFile() && !Object.values(planted).some(([p]) => p === f));
check('one step stored', stored.length === 1 && runs === 1, `${stored.length} stored, ${runs} run`);
const hitFile = stored[0]; fs.utimesSync(hitFile, old, old);
const r = step();
const age = (Date.now() - fs.statSync(hitFile).mtimeMs) / 1000;
check('a hit makes its entry young again', r.cached === true && runs === 1 && age < 600, `cached ${r.cached}, ${runs} run, entry ${Math.round(age)} s old after the hit`);
// the run: one pair by hand over this cache (the real entry point and its end)
const t0 = Date.now();
const p = spawnSync(process.execPath, [path.join(root, 'langs/ts/tests/run.mjs'), '--pair', 'reach_instanceof'], { cwd: path.join(root, 'langs/ts'), env: process.env, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 900000 });
fs.writeFileSync(path.join(tmp, 'pair.log'), `${p.stdout}\n${p.stderr}`);
const total = (p.stdout.match(/^\| TOTAL \|.*$/m) ?? ['no TOTAL line'])[0];
check('the pair ran', p.status === 0, `exit ${p.status}, ${total}, ${Math.round((Date.now() - t0) / 1000)} s`);
for (const [name, [f, keep]] of Object.entries(planted)) check(`${name}: ${keep ? 'kept' : 'removed'}`, fs.existsSync(f) === keep, fs.existsSync(f) ? 'present' : 'gone');
check('the entry the hit made young: kept', fs.existsSync(hitFile), fs.existsSync(hitFile) ? 'present' : 'gone');
const sweepLine = (p.stdout.match(/^\| STEP CACHE SWEEP \|.*$/m) ?? [null])[0];
check('the run says what it removed', !!sweepLine && /\b3 removed\b/.test(sweepLine), sweepLine ?? 'no sweep line');
if (fail) console.log(`pair output kept: ${path.join(tmp, 'pair.log')}`); else fs.rmSync(tmp, { recursive: true, force: true });
console.log(fail ? `step-cache-sweep: ${fail} check(s) failed` : 'step-cache-sweep: every check passes');
process.exit(fail ? 1 : 0);
