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
ok(Array.isArray(t) && t.every((e) => Array.isArray(e) && (e.length === 8 || (e.length === 9 && typeof e[8] === 'string' && e[4] > 0)) && typeof e[7] === 'string' && Number.isInteger(e[0]) && ['equal', 'diff', 'skip'].includes(e[2]) && typeof e[3] === 'string' && Number.isInteger(e[4]) && Number.isInteger(e[5]) && typeof e[6] === 'string' && e[6].length <= 200), 'each try: its number, its start, its status, its marks, its fresh targets, its changes, the last change cut at 200');
ok(Array.isArray(t) && t.at(-1)?.[2] === 'diff' && /site\.base/.test(String(t.at(-1)?.[6])), `the last try is the witness, by the leaf the parser threw on (${JSON.stringify(t?.at(-1))})`);
ok(Array.isArray(t) && t.length === on.tried, `one entry a try (${t?.length} of ${on.tried})`);
ok(Array.isArray(t) && /; differs: .*outcome@\d+\[[^\]]+\]/.test(String(t.at(-1)?.[7])), `a differing try names the paths inside the outcome where its sides differ (${JSON.stringify(t?.at(-1)?.[7])})`);
ok(Array.isArray(t) && /; differs: [a-z]+@\d+/.test(String(t.at(-1)?.[7])), `a differing try says where its sides differ (${JSON.stringify(t?.at(-1)?.[7])})`);
ok(Array.isArray(t) && /^(returned( @\d+)?(; differs: .*)?$|threw )/.test(String(t.at(-1)?.[7])), `a try says how its run ended (${JSON.stringify(t?.at(-1)?.[7])})`);
ok(JSON.stringify(on.words) === JSON.stringify(t), "the row's reach words carry the tries");
ok(off.has === false && off.words === null, 'without the setting the summary and the words have no such key');
ok(JSON.stringify([on.tried, on.kept, on.stop, on.reached]) === JSON.stringify([off.tried, off.kept, off.stop, off.reached]), `the search is the same with and without it (${JSON.stringify([on.tried, on.kept, on.stop, on.reached])} / ${JSON.stringify([off.tried, off.kept, off.stop, off.reached])})`);
// part 2 (design/search-trace.md): a unit no parent holds. Its written test's search (exec/new-test.mjs reachSearch) keeps
// its tries in its record under the setting. Pair: tests/pairs/new_unit_test_search (unit route: the draws complete 4 of
// 6 statements, the search the rest), run through check.mjs as tests/new-unit-test.mjs runs it
const newUnit = (set) => { const env = {...process.env}; delete env.LEAN_MEASURE_SEARCH; if (set) env.LEAN_MEASURE_SEARCH = '1';
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('../check.mjs', import.meta.url)), '--candidate', fileURLToPath(new URL('./pairs/new_unit_test_search/candidate.ts', import.meta.url)), '--unit', 'route', '--n', '30', '--no-project', '--json'], {env, encoding: 'utf8', maxBuffer: 1 << 26});
  try { return (JSON.parse(r.stdout).certificate?.newUnit?.records ?? []).find((x) => x.kind === 'new:proposed-test')?.search ?? null; } catch { return null; } };
const nOn = newUnit(true), nOff = newUnit(false);
ok(!!nOn && !!nOff && nOn.tried >= 1 && nOn.tried === nOff.tried && nOn.kept === nOff.kept && nOn.stop === nOff.stop, `a new unit's written-test search is the same with and without the setting (${JSON.stringify([nOn?.tried, nOn?.kept, nOn?.stop])} / ${JSON.stringify([nOff?.tried, nOff?.kept, nOff?.stop])})`);
ok(Array.isArray(nOn?.trace) && nOn.trace.length === Math.min(nOn.tried, 300) && nOn.trace.every((e) => Array.isArray(e) && (e.length === 8 || e.length === 9)), `with the setting its record holds the tries (${JSON.stringify(nOn?.trace)?.slice(0, 160)})`);
ok(!!nOff && !Object.hasOwn(nOff, 'trace'), 'without the setting its record has no such key');
ok(Array.isArray(nOn?.trace) && nOn.trace.length > 0 && nOn.trace.every((e) => /^(returned$|threw |skip: )/.test(String(e[7]))), `each try of a new unit's search says how its run ended (${JSON.stringify(nOn?.trace?.map((e) => e[7]).slice(0, 4))})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`search-trace: ${checks} checks, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
