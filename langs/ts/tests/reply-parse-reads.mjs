// (design/reply-parse-reads.md) A MEMBER READ ON THE PARSE OF A REPLY BODY IS A MEMBER OF THE BODY'S TEXT.
// Pairs tests/fixtures/reply-parse-reads (unit `rankLevel`): the unit calls a client in another file that fetches a
// reply, parses its text (text_parse: `JSON.parse(await res.text())`; library_parse: a request library parses it into
// `data`), refuses a parse without a truthy `ok` and one without a `result`, and only then reaches the changed compare.
// The unit's own text reads no member of the reply, so the body moves gave "{}" only and every run ended on a refusal.
// The rule notes the members the program reads absent on the parse and gives the body a text that holds them.
//   node tests/reply-parse-reads.mjs            green
//   node tests/reply-parse-reads.mjs --break    LEAN_BREAK=reply-parse-reads (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'reply-parse-reads'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
for (const pair of ['text_parse', 'library_parse']) {
  const here = fileURLToPath(new URL(`./fixtures/reply-parse-reads/${pair}/`, import.meta.url));
  const f = await check({unit: 'rankLevel', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
  const B = f.certificate?.lanes?.B ?? {}, hunks = B.bound?.hunks ?? [], s = B.bound?.search ?? {}, w = f.witness ?? null;
  const said = JSON.stringify({verdict: f.verdict, hunks: hunks.map((h) => [h.lines?.candidate, h.verdict]), search: {tried: s.tried, reached: s.reached, stop: s.stop}, changes: w?.input?.changes ?? null}).slice(0, 900);
  ok(f.verdict === 'WITNESS' && hunks.some((h) => h.verdict === 'witness'), `${pair}: the changed line has a witness (${said})`);
  ok((w?.input?.changes ?? []).some((c) => /#text = .*\\"ok\\":true.*\\"result\\"/.test(String(c))), `${pair}: the recipe gives the reply body a text whose parse holds both members read (${said})`);
}
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`reply-parse-reads: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break reply-parse-reads: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
