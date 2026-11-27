// (the lead, design/past-reach.md) THE SEARCH GOES ON PAST REACH, AIMED AT WHAT READS WHAT THE CHANGED STATEMENT WROTE.
// Pair tests/fixtures/past-reach/later_lookup (unit `ImportOrchestrator.apply`): the changed statement is the body of a
// loop; it writes a text into a map under a workflow's id. The unit returns the outcomes a stand-in answers, each with
// the map's text for its id: the two sides differ only when an answered outcome holds an id the loop wrote. The search
// reaches the body, reads equal, and stopped there.
//   node tests/past-reach.mjs            green
//   node tests/past-reach.mjs --break    LEAN_BREAK=past-reach (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'past-reach'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/past-reach/later_lookup/', import.meta.url));
const f = await check({unit: 'ImportOrchestrator.apply', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const B = f.certificate?.lanes?.B ?? {}, hunks = B.bound?.hunks ?? [], s = B.bound?.search ?? {}, w = f.witness ?? null;
const said = JSON.stringify({verdict: f.verdict, hunks: hunks.map((h) => [h.lines?.candidate, h.verdict]), search: {tried: s.tried, kept: s.kept, stop: s.stop, past: s.past}, changes: w?.input?.changes ?? null}).slice(0, 900);
ok(f.verdict === 'WITNESS' && hunks.some((h) => h.verdict === 'witness'), `the loop's hunk has a witness (${said})`);
ok(/incomplete-credential/.test(JSON.stringify(w?.where?.parent ?? null)) && /missing-node-type/.test(JSON.stringify(w?.where?.candidate ?? null)), `the two results differ by the changed text (${said})`);
ok(w?.input?.source === 'search' && /usedBy\[0\]\.id set /.test(JSON.stringify(w?.input?.changes ?? null)), `the recipe joins the later lookup: the element's absent id takes a value the lookup looked up (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`past-reach: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break past-reach: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
