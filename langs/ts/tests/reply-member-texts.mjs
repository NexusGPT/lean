// (design/reply-member-texts.md) A MEMBER OF A REPLY'S PARSE HANDED TO A PARSER IS A TEXT OF THE BODY.
// Pair tests/fixtures/reply-parse-reads/member_text (unit `paneMode`): a client parses a reply (`res.json()`), refuses
// one without a truthy `ok` and an `entry`, then parses the entry's JSON-encoded member again; the unit compares the
// count of a member of that inner record. With the reply rule alone the member is given `true` or `{}` (no text), the
// parser throws, and no try gives the inner record its member. The rule makes the member a text and walks its parse.
//   node tests/reply-member-texts.mjs            green
//   node tests/reply-member-texts.mjs --break    LEAN_BREAK=reply-member-texts (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'reply-member-texts'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/reply-parse-reads/member_text/', import.meta.url));
const f = await check({unit: 'paneMode', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const B = f.certificate?.lanes?.B ?? {}, hunks = B.bound?.hunks ?? [], s = B.bound?.search ?? {}, w = f.witness ?? null;
const said = JSON.stringify({verdict: f.verdict, hunks: hunks.map((h) => [h.lines?.candidate, h.verdict]), search: {tried: s.tried, reached: s.reached, stop: s.stop}, changes: w?.input?.changes ?? null}).slice(0, 900);
ok(f.verdict === 'WITNESS' && hunks.some((h) => h.verdict === 'witness'), `the changed line has a witness (${said})`);
ok((w?.input?.changes ?? []).some((c) => /#text = .*\\"encoded\\":\\"\{.*panes/.test(String(c))), `the recipe gives the reply a member text whose parse holds the compared member (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`reply-member-texts: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break reply-member-texts: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
