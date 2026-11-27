// (the lead, design/search-trace.md) A MEASURING AID: with LEAN_MEASURE_SEARCH=1 the input search keeps its tries on
// its summary (`trace`), bounded, and the row's reach words carry them; without the setting there is no such key and
// the summary is the same. Pair: tests/fixtures/parser-inputs/url_callee2 (a search that ends on a witness).
// Each run is a process of its own (the setting is read when the worker loads).
//   node tests/search-trace.mjs      green
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const self = fileURLToPath(import.meta.url), here = fileURLToPath(new URL('./fixtures/parser-inputs/', import.meta.url));
if (process.argv.includes('--one')) {
  const {check} = await import('../check.mjs'); const {reachWords} = await import('../reach-row.mjs');
  const f = await check({unit: 'label', parent: path.join(here, 'url_callee2', 'parent.ts'), candidate: path.join(here, 'url_callee2', 'candidate.ts'), n: 8, seed: 1, project: false});
  const s = f.certificate?.lanes?.B?.bound?.search ?? null;
  console.log('ONE ' + JSON.stringify({verdict: f.verdict, has: !!s && Object.hasOwn(s, 'trace'), trace: s?.trace ?? null, tried: s?.tried ?? null, kept: s?.kept ?? null, stop: s?.stop ?? null, reached: s?.reached ?? null, words: reachWords({certificate: f.certificate})?.search?.trace ?? null}));
  process.exit(0);
}
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const one = (on) => { const env = {...process.env}; delete env.LEAN_MEASURE_SEARCH; if (on) env.LEAN_MEASURE_SEARCH = '1';
  const r = spawnSync(process.execPath, [self, '--one'], {env, encoding: 'utf8', maxBuffer: 1 << 26});
  const line = String(r.stdout ?? '').split('\n').find((l) => l.startsWith('ONE ')); try { return JSON.parse(line.slice(4)); } catch { return {error: String(r.stderr ?? '').slice(-300)}; } };
const on = one(true), off = one(false), t = on.trace;
ok(on.verdict === 'WITNESS' && off.verdict === 'WITNESS', `both runs find the witness (${on.verdict}, ${off.verdict}; ${on.error ?? off.error ?? ''})`);
ok(Array.isArray(t) && t.length >= 1 && t.length <= 300, `with the setting the search summary holds its tries (${JSON.stringify(t)?.slice(0, 200)})`);
ok(Array.isArray(t) && t.every((e) => Array.isArray(e) && e.length === 7 && Number.isInteger(e[0]) && ['equal', 'diff', 'skip'].includes(e[2]) && typeof e[3] === 'string' && Number.isInteger(e[4]) && Number.isInteger(e[5]) && typeof e[6] === 'string' && e[6].length <= 200), 'each try: its number, its start, its status, its marks, its fresh targets, its changes, the last change cut at 200');
ok(Array.isArray(t) && t.at(-1)?.[2] === 'diff' && /site\.base/.test(String(t.at(-1)?.[6])), `the last try is the witness, by the leaf the parser threw on (${JSON.stringify(t?.at(-1))})`);
ok(Array.isArray(t) && t.length === on.tried, `one entry a try (${t?.length} of ${on.tried})`);
ok(JSON.stringify(on.words) === JSON.stringify(t), "the row's reach words carry the tries");
ok(off.has === false && off.words === null, 'without the setting the summary and the words have no such key');
ok(JSON.stringify([on.tried, on.kept, on.stop, on.reached]) === JSON.stringify([off.tried, off.kept, off.stop, off.reached]), `the search is the same with and without it (${JSON.stringify([on.tried, on.kept, on.stop, on.reached])} / ${JSON.stringify([off.tried, off.kept, off.stop, off.reached])})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`search-trace: ${checks} checks, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
