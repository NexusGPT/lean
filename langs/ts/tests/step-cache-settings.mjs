// (lane m-merge-lean-cache-key) The step cache's key holds every setting that changes what a step answers. A pair run
// inherits the suite's environment; a setting the key leaves out lets a run under one setting be served the rows of a
// run under another (LEAN_FAKES=recording then unset on one cache folder: the second run hit every entry of the first
// and its default rows were the recording proxy's; m-merge-lean out/rw/five/cache-evidence.txt).
//   1. behaviour: for each setting of a stated sample, two runs of one pair on one fresh cache folder, the second with
//      the setting changed: the second run must hit no entry of the first (tests/run.mjs --pair, its `cache` field)
//   2. the list: every setting name lean's producer sources hold (the sources the producer hash covers: langs/ts
//      outside tests, design, audit and vendor, and spec/) is in the key's list (stepcache.mjs ROW_SETTINGS, or the
//      answer settings ANSWER_ENV) or in the stated list of names that change no rows (NOT_ROW_SETTINGS), never both
// LEAN_STEP_CACHE_SETTINGS=off (--break): the key as before (three inherited switches), so 1 fails
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..'), root = path.resolve(ts, '../..');
const BREAK = process.argv.includes('--break');
let fail = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`); if (!ok) fail++; };
const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || os.tmpdir(), 'lean-step-cache-settings-'));
const base = { ...process.env };
for (const k of ['LEAN_FAKES', 'LEAN_NET', 'LEAN_REACH', 'TZ', 'LEAN_STEP_CACHE', 'LEAN_STEP_CACHE_SETTINGS', 'LEAN_PAIRS']) delete base[k];
if (BREAK) base.LEAN_STEP_CACHE_SETTINGS = 'off';
const pairRun = (dir, extra, out) => {
  const r = spawnSync(process.execPath, [path.join(here, 'run.mjs'), '--pair', 'fake_url', '--result', out], { cwd: ts, encoding: 'utf8', maxBuffer: 1 << 26, env: { ...base, LEAN_STEP_CACHE_DIR: dir, ...extra } });
  let j = null; try { j = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { j = null; }
  return { status: r.status, cache: j?.cache ?? null, rows: j?.rows ?? null };
};
// 1. a sample of row settings: the fakes mode, the network mode, the reach families, the time zone
const SAMPLE = [['LEAN_FAKES', 'recording'], ['LEAN_NET', 'deny'], ['LEAN_REACH', 'none'], ['LEAN_CALLBACK_RESULT', 'off'], ['TZ', 'Asia/Tokyo']];
SAMPLE.forEach(([k, v], i) => {
  const dir = path.join(tmp, `cache-${i}`);
  const a = pairRun(dir, { [k]: v }, path.join(tmp, `a-${i}.json`));
  const b = pairRun(dir, {}, path.join(tmp, `b-${i}.json`));
  check(`${k}=${v} then unset, one cache folder`, !!a.cache && !!b.cache && a.cache.stored > 0 && b.cache.hits === 0, `first stored ${a.cache?.stored ?? 'no result'}, second hits ${b.cache?.hits ?? 'no result'} (exit ${a.status}, ${b.status})`);
});
// 1b. the node a step runs: a node on PATH that reports another version (it runs the same node otherwise)
{
  const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'node'), `#!/bin/sh\nif [ "$1" = "--version" ]; then echo v0.0.0-other; exit 0; fi\nexec ${process.execPath} "$@"\n`, { mode: 0o755 });
  const dir = path.join(tmp, 'cache-node');
  const a = pairRun(dir, { PATH: `${bin}:${process.env.PATH}` }, path.join(tmp, 'a-node.json'));
  const b = pairRun(dir, {}, path.join(tmp, 'b-node.json'));
  check('another node on PATH then the usual one, one cache folder', !!a.cache && !!b.cache && a.cache.stored > 0 && b.cache.hits === 0, `first stored ${a.cache?.stored ?? 'no result'}, second hits ${b.cache?.hits ?? 'no result'} (exit ${a.status}, ${b.status})`);
}
// 2. the list
let lists = null; try { lists = await import(path.join(here, 'stepcache.mjs')); } catch (e) { lists = null; }
const row = new Set(lists?.ROW_SETTINGS ?? []), answer = new Set(lists?.ANSWER_SETTINGS ?? []), notRow = lists?.NOT_ROW_SETTINGS ?? {};
check('stepcache.mjs states its lists', row.size > 0 && Object.keys(notRow).length > 0, `ROW_SETTINGS ${row.size}, ANSWER_SETTINGS ${answer.size}, NOT_ROW_SETTINGS ${Object.keys(notRow).length}`);
const skip = new Set(['tests', 'design', 'audit', 'vendor', 'node_modules', '.lean']);
const names = new Map(); // name -> a file that holds it
const walk = (dir) => { if (!fs.existsSync(dir)) return; for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) { if (!skip.has(e.name)) walk(p); continue; } if (!/\.(mjs|js|py)$/.test(e.name)) continue; const text = fs.readFileSync(p, 'utf8'); for (const m of text.matchAll(/\bLEAN_[A-Z0-9_]+\b/g)) if (!names.has(m[0])) names.set(m[0], path.relative(root, p)); for (const m of text.matchAll(/process\.env(?:\.([A-Z_][A-Z0-9_]*)|\[\s*['"]([A-Z_][A-Z0-9_]*)['"]\s*\])/g)) { const n = m[1] ?? m[2]; if (!names.has(n)) names.set(n, path.relative(root, p)); } } };
walk(ts); walk(path.join(root, 'spec'));
const unlisted = [...names].filter(([n]) => !row.has(n) && !answer.has(n) && !Object.hasOwn(notRow, n));
check('every setting name the producers hold is listed', unlisted.length === 0, `${names.size} names; unlisted: ${unlisted.map(([n, f]) => `${n} (${f})`).join(', ') || 'none'}`);
const both = [...row].filter((n) => Object.hasOwn(notRow, n) || answer.has(n));
check('no name is in two lists', both.length === 0, both.join(', ') || 'none');
fs.rmSync(tmp, { recursive: true, force: true });
console.log(fail ? `step-cache-settings: ${fail} check(s) failed` : 'step-cache-settings: every check passes');
process.exit(fail ? 1 : 0);
