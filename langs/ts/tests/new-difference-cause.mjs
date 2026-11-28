// (the lead, design/every-cause.md "A new difference") A NEW DIFFERENCE ON AN INPUT THAT RAN AN OPEN HUNK NAMES ITS CAUSES.
// Pair tests/fixtures/new-difference-cause/behind_first (unit `ImportOrchestrator.apply`): two hunks. One (the count of
// folders the unit returns) differs on every input. The other is the body of a loop that writes a text into a map; the
// unit returns the records a stand-in answers, each with the map's text for its id unless its status is `skipped`: the
// second hunk shows only on an input the search builds in several steps, and then INSIDE the same returned value, behind
// the first hunk's difference. every-cause read the causes of the first four differing inputs alone.
//   node tests/new-difference-cause.mjs            green
//   node tests/new-difference-cause.mjs --break    LEAN_BREAK=new-difference-cause (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'new-difference-cause'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/new-difference-cause/behind_first/', import.meta.url));
const f = await check({unit: 'ImportOrchestrator.apply', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const B = f.certificate?.lanes?.B ?? {}, hunks = B.bound?.hunks ?? [], s = B.bound?.search ?? {};
const row = (line) => hunks.find((h) => h.lines?.candidate?.[0] === line);
const named = (B.witnesses ?? f.witnesses ?? []).flatMap((w) => [w?.where?.hunk?.lines?.candidate?.[0], ...(w?.where?.causes ?? []).map((c) => c?.lines?.candidate?.[0])]).filter((x) => Number.isInteger(x));
const said = JSON.stringify({verdict: f.verdict, hunks: hunks.map((h) => [h.lines?.candidate, h.verdict]), search: {tried: s.tried, kept: s.kept, stop: s.stop}, named: [...new Set(named)]});
ok(f.verdict === 'WITNESS' && row(42)?.verdict === 'witness', `the hunk that differs on every input is witnessed (${said})`);
ok(row(25)?.verdict === 'witness', `the loop's hunk (line 25) is witnessed: the new difference names it as a cause (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`new-difference-cause: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break new-difference-cause: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
