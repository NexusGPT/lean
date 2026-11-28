// (design/past-empty.md) PAST REACH, A LIST A LATER READ LOOPS OVER MAY BE EMPTY.
// Pair tests/fixtures/past-reach/later_lookup (unit `ImportOrchestrator.apply`) at seed 8: the changed loop body writes
// a text into a map under a workflow's id; a second loop over another answered list writes the same map, and on this
// seed the search makes that list hold the id, so the changed write is overwritten on every input past reach. The rule
// offers that list empty past reach, as a step, so the later lookup's join is tried in the same input.
//   node tests/past-empty.mjs            green
//   node tests/past-empty.mjs --break    LEAN_BREAK=past-empty (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'past-empty'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/past-reach/later_lookup/', import.meta.url));
const f = await check({unit: 'ImportOrchestrator.apply', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 8, project: false});
const B = f.certificate?.lanes?.B ?? {}, hunks = B.bound?.hunks ?? [], s = B.bound?.search ?? {}, w = f.witness ?? null;
const said = JSON.stringify({verdict: f.verdict, hunks: hunks.map((h) => [h.lines?.candidate, h.verdict]), search: {tried: s.tried, kept: s.kept, stop: s.stop}, changes: w?.input?.changes ?? null}).slice(0, 900);
ok(f.verdict === 'WITNESS' && hunks.some((h) => h.verdict === 'witness'), `the loop's hunk has a witness (${said})`);
ok(/incomplete-credential/.test(JSON.stringify(w?.where?.parent ?? null)) && /missing-node-type/.test(JSON.stringify(w?.where?.candidate ?? null)), `the two results differ by the changed text (${said})`);
ok((w?.input?.changes ?? []).some((c) => /stubbed = \[\]$/.test(String(c))), `the recipe empties the list the overwriting loop reads (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`past-empty: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break past-empty: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
