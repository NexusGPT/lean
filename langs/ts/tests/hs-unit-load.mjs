// What one unit costs in lane B (lane hs-unit-load, design/hs-unit-load.md): each mechanism keeps the run's output the
// same, byte for byte, and does less of the same work.
//   hs-unit-short-trace  exec/transitions.mjs callerFile: the caller's file of a built-in call the recorder sees is read
//                        off the trace's call sites, each line formatted only when the search reaches it
//   hs-unit-loader-text  exec/run.mjs loaderText, compiled.early: the loader's text of a compiled file (the decorator
//                        helper, the __filename test, the early unit surface) read once per compile, not per load
//   hs-unit-loader-paths exec/run.mjs realPathOf, resolveRelative: the loader's questions of the disk (a real path, the
//                        file a relative import names) once per path in a unit's run, not at every require
//   hs-unit-quiet-wait   exec/quiet.mjs quietStop (new-tests.mjs bounded): a bound on a promise nothing in the process can
//                        settle fires once the process has been quiet QUIET_MS, not at its full wall time
// Each check runs lane B on five pair units in process with the mechanism on and off and asks that the verdict and the unit's
// record be the same (timings aside), and that the mechanism did its saving.
//
//   node tests/hs-unit-load.mjs              the checks, then each break (it must turn its check red)
//   node tests/hs-unit-load.mjs --break <m>  the mechanism removed: its check is red, exit 1 (as it must be)
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lean = path.join(here, '..');
const BREAKS = { 'hs-unit-short-trace': 'short-trace', 'hs-unit-loader-text': 'loader-text', 'hs-unit-loader-paths': 'loader-paths', 'hs-unit-quiet-wait': 'quiet-wait' };
// units of two pairs: array callbacks (the recorder's built-in calls), an imported class (relative requires at each load)
const RUNS = [['array_callbacks_rest', 'flagEvery', false], ['array_callbacks_rest', 'total', false], ['array_callbacks_rest', 'weigh', false], ['key_order_imported_class', 'handOwn', true], ['key_order_imported_class', 'reordered', true]];
// lane B in process on the units, both sides; the record without the facts of this run on this machine (timings, CPU)
const PROBE = `
const [lean, pairs, runs] = process.argv.slice(1);
const path = await import('node:path');
const { runPair } = await import(path.join(lean, 'exec', 'run.mjs'));
const { traceCounts } = await import(path.join(lean, 'exec', 'transitions.mjs'));
const { loaderCounts, pathCounts } = await import(path.join(lean, 'exec', 'run.mjs'));
const out = [];
const strip = (k, v) => (/^(cpu|wall|ms|seconds|elapsed|timing|started|contention|readings|loadFactor|cpuSeconds|wallSeconds)$/i.test(k) ? undefined : v);
for (const [pair, unit, project] of JSON.parse(runs)) {
  const r = await runPair({ parent: path.join(pairs, pair, 'parent.ts'), candidate: path.join(pairs, pair, 'candidate.ts'), unit, n: 12, seed: 1, project, inProcess: true, recordHead: 'test' });
  out.push(JSON.parse(JSON.stringify({ pair, unit, verdict: r.verdict, witnesses: r.witnesses ?? null, record: r.record ?? null }, strip)));
}
console.log(JSON.stringify({ out, traces: traceCounts, loader: loaderCounts, paths: pathCounts }));
process.exit(0);`;
function lanes(breaks) {
  const env = { ...process.env }; if (breaks) env.LEAN_BREAK = breaks; else delete env.LEAN_BREAK;
  const r = spawnSync(process.execPath, ['--experimental-vm-modules', '--no-warnings', '--input-type=module', '-e', PROBE, lean, path.join(here, 'pairs'), JSON.stringify(RUNS)], { encoding: 'utf8', env, timeout: 600000, maxBuffer: 1 << 28 });
  try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { out: null, traces: {}, error: (r.stderr ?? '').slice(-600) }; }
}
// a bound of 6 s on three promises raced the way new-tests.mjs bounds a test's: one never settles (quiet: the bound fires
// early, the same rejection), one settles on a real host timer after 1.5 s (a live resource: never cut, its value), one
// settles at once; the seconds each took
const QUIET = `
const [lean] = process.argv.slice(1);
const path = await import('node:path');
const { quietStop, quietCounts } = await import(path.join(lean, 'exec', 'quiet.mjs'));
const bounded = async (p, ms) => { let timer, quiet = null; try { return await Promise.race([p, new Promise((_, no) => { const expire = () => no(Object.assign(new Error('unsettled'), { unsettled: true })); timer = setTimeout(expire, ms); quiet = quietStop(() => { clearTimeout(timer); expire(); }); })]); } finally { clearTimeout(timer); quiet?.(); } };
const timed = async (p) => { const t0 = Date.now(); let out; try { out = { value: await bounded(p, 6000) }; } catch (e) { out = { threw: e.message, unsettled: !!e.unsettled }; } return { ...out, s: (Date.now() - t0) / 1000 }; };
const never = await timed(new Promise(() => {}));
const host = await timed(new Promise((r) => setTimeout(() => r('host timer'), 1500)));
const now = await timed(Promise.resolve('at once'));
console.log(JSON.stringify({ never, host, now, counts: quietCounts }));`;
function quiet(breaks) {
  const env = { ...process.env }; if (breaks) env.LEAN_BREAK = breaks; else delete env.LEAN_BREAK;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', QUIET, lean], { encoding: 'utf8', env, timeout: 60000 });
  try { return JSON.parse(r.stdout.trim().split('\n').pop()); } catch { return { error: (r.stderr ?? '').slice(-400) }; }
}
const offAll = Object.keys(BREAKS).join(',');
let base = null;
const baseline = () => (base ??= lanes(offAll));
const CHECKS = {
  'short-trace': (breaks) => {
    const r = lanes(breaks), b = baseline();
    const same = r.out !== null && JSON.stringify(r.out) === JSON.stringify(b.out);
    const saved = (r.traces.sites ?? 0) > 0 && (r.traces.text ?? 0) * 4 < (b.traces.text ?? 0);
    return { ok: same && saved, why: `${same ? 'output equal' : `output differs${r.error ? `: ${r.error}` : ''}`}; traces formatted whole ${r.traces.text ?? '?'} (read as call sites ${r.traces.sites ?? '?'}) against ${b.traces.text ?? '?'} with the mechanism off` };
  },
  'loader-text': (breaks) => {
    const r = lanes(breaks), b = baseline();
    const same = r.out !== null && JSON.stringify(r.out) === JSON.stringify(b.out);
    const n = (x) => (x?.texts ?? 0) + (x?.early ?? 0);
    const saved = n(r.loader) > 0 && n(r.loader) * 4 < n(b.loader);
    return { ok: same && saved, why: `${same ? 'output equal' : `output differs${r.error ? `: ${r.error}` : ''}`}; loader texts read ${JSON.stringify(r.loader ?? null)} against ${JSON.stringify(b.loader ?? null)} with the mechanisms off` };
  },
  'loader-paths': (breaks) => {
    const r = lanes(breaks), b = baseline();
    const same = r.out !== null && JSON.stringify(r.out) === JSON.stringify(b.out);
    const saved = (r.paths?.asked ?? 0) > 0 && r.paths.asked * 4 < (b.paths?.asked ?? 0);
    return { ok: same && saved, why: `${same ? 'output equal' : `output differs${r.error ? `: ${r.error}` : ''}`}; disk questions ${r.paths?.asked ?? '?'} against ${b.paths?.asked ?? '?'} with the mechanisms off` };
  },
  'quiet-wait': (breaks) => {
    const r = quiet(breaks);
    if (r.error) return { ok: false, why: r.error };
    const same = r.never.unsettled && r.never.threw === 'unsettled' && r.host.value === 'host timer' && r.now.value === 'at once';
    const saved = r.never.s < 2 && r.host.s >= 1.4 && r.counts.early === 1;
    return { ok: same && saved, why: `never-settling ${r.never.threw} after ${r.never.s} s (bound 6 s), host timer ${r.host.value ?? r.host.threw} after ${r.host.s} s, at once ${r.now.value}; fired on quiet ${r.counts.early} of ${r.counts.bounds}` };
  },
};
const args = process.argv.slice(2);
if (args[0] === '--break') {
  const m = args[1]; if (!BREAKS[m]) { console.error(`unknown mechanism ${m}`); process.exit(2); }
  const r = CHECKS[BREAKS[m]](m); console.log(`${r.ok ? 'GREEN' : 'RED'} ${BREAKS[m]} (LEAN_BREAK=${m}): ${r.why}`); process.exit(r.ok ? 0 : 1);
}
let bad = 0;
for (const [m, c] of Object.entries(BREAKS)) { const r = CHECKS[c](''); console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${c}: ${r.why}`); if (!r.ok) bad++; }
for (const [m, c] of Object.entries(BREAKS)) { const r = CHECKS[c](m); console.log(`${r.ok ? 'FAIL (green under break)' : 'ok  (red under break)'} ${m}: ${r.why}`); if (r.ok) bad++; }
process.exit(bad ? 1 : 0);
