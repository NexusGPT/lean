// (design/clock-boundary.md) AN ORDER COMPARE OF A PARSED TIME WITH ANOTHER NUMBER MEETS THE TEXT AT THE BOUNDARY.
// Two pairs under tests/fixtures/clock-boundary: each compares `Date.parse(<text>)` with the clock's reading, the
// parent by `<=`, the candidate by `<`; they differ only when the parsed time equals the reading. The boundary meet
// (design/hs-meet-kinds.md) gives the number; no leaf holds a number there, the leaf holds the text. The rule writes the
// boundary numbers back as date texts, met at the leaf that holds the parsed text.
// - input_text (unit `isSpent`): the text is a member of the argument.
// - world_text (unit `LeaseDesk.state`): the text is a member of a record the world answered.
//   node tests/clock-boundary.mjs            green
//   node tests/clock-boundary.mjs --break    LEAN_BREAK=clock-boundary (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'clock-boundary'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const ISO = '"\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\d\\.\\d{3}Z"';
for (const [name, unit, leaf] of [['input_text', 'isSpent', /^arg0\.validUntil set /], ['world_text', 'LeaseDesk.state', /^world .*\.endsAt = /]]) {
  const here = fileURLToPath(new URL(`./fixtures/clock-boundary/${name}/`, import.meta.url));
  const f = await check({unit, parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
  const B = f.certificate?.lanes?.B ?? {}, hunks = B.bound?.hunks ?? [], s = B.bound?.search ?? {}, w = f.witness ?? null, changes = (w?.input?.changes ?? []).map(String);
  const said = JSON.stringify({verdict: f.verdict, hunks: hunks.map((h) => [h.lines?.candidate, h.verdict]), search: {tried: s.tried, reached: s.reached, stop: s.stop}, changes}).slice(0, 900);
  ok(f.verdict === 'WITNESS' && hunks.some((h) => h.verdict === 'witness'), `${name}: the changed compare has a witness (${said})`);
  ok(changes.some((c) => leaf.test(c) && new RegExp(ISO + '$').test(c)), `${name}: the recipe sets the parsed text to a date text on the boundary (${said})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`clock-boundary: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break clock-boundary: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
