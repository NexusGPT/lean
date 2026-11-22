// (lane m-hard-survivors-read-parity, design/phase-keeps.md) the reach words of a world phase the phase-keeps gate did not
// start (exec/run.mjs: bound.world notStarted, its stop the gate's sentence): reach-row.mjs reachWords says it did not
// start and counts no infection; a world phase that ran and infected nothing keeps its count and its words. Rows built as
// the report's are (certificate.lanes.B.bound); no lean run, no time read.
// --break: LEAN_BREAK=reach-not-started, the not-started phase reads infected 0 and "no infected start" again (exit 0 when it does).
//   node tests/reach-not-started.mjs      exit 0 when every check holds
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { reachWords } = await import(pathToFileURL(path.join(here, '..', 'reach-row.mjs')).href);
const GATE = "not started: the unit's bound leaves 0 s of CPU before its ceiling, under two runs of the costliest draw (0.2 s each)";
const rowOf = (world) => ({ certificate: { lanes: { B: { bound: { world } } } } });
const notStarted = rowOf({ source: 'world', notStarted: true, starts: 30, tried: 0, stop: GATE });
const older = rowOf({ source: 'world', starts: 30, tried: 0, stop: GATE }); // a record written before the flag
const ranNone = rowOf({ source: 'world', starts: 30, tried: 30, stop: 'input bound', infectedByDraws: 0, infectedByChange: 0, climbed: 0 });
if (process.argv.includes('--child')) { console.log(JSON.stringify([notStarted, older, ranNone].map((r) => reachWords(r)?.world))); process.exit(0); }
const words = (brk) => {
  const env = { ...process.env, LEAN_BREAK: [process.env.LEAN_BREAK, brk].filter(Boolean).join(',') };
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--child'], { env, encoding: 'utf8' });
  try { return JSON.parse(String(r.stdout).trim().split('\n').pop()); } catch { return null; }
};
const j = (x) => JSON.stringify(x);
if (process.argv.includes('--break')) {
  const [a] = words('reach-not-started') ?? [];
  const red = a && a.infected === 0 && /no infected start/.test(String(a.shut));
  console.log(`reach-not-started --break: the not-started phase reads ${j(a)}`);
  process.exit(red ? 0 : 1);
}
const [a, b, c] = words(null) ?? [];
const checks = [];
const check = (name, ok, detail) => { checks.push(!!ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`); };
check('not started: the words say it did not start, in the gate\'s sentence', a?.ran === false && a?.why === GATE && a?.starts === 30, j(a));
check('not started: no infected count and no "no infected start"', a && !('infected' in a) && !('shut' in a), j(a));
check('a record written before the flag reads the same', j(b) === j(a), j(b));
check('a phase that ran and infected nothing keeps infected 0 and its words', c?.infected === 0 && c?.tried === 30 && /no infected start/.test(String(c?.shut)), j(c));
console.log(`reach-not-started: ${checks.filter(Boolean).length} of ${checks.length} checks hold${checks.every(Boolean) ? '' : ' — FAILED'}`);
process.exit(checks.every(Boolean) ? 0 : 1);
