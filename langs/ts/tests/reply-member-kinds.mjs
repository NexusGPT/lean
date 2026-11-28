// (design/reply-member-kinds.md) AN ABSENT MEMBER OF AN UNTYPED REPLY TAKES EACH KIND A JSON TEXT HOLDS.
// Pair tests/fixtures/reply-parse-reads/shape_check (unit `gridMode`): a client checks the parse of a reply against a
// declared shape (a required text member, an optional record member) before the unit compares the record's key count.
// With the flag and the record only, the required text member is refused either way and no run passes the check.
//   node tests/reply-member-kinds.mjs            green
//   node tests/reply-member-kinds.mjs --break    LEAN_BREAK=reply-member-kinds (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'reply-member-kinds'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/reply-parse-reads/shape_check/', import.meta.url));
const f = await check({unit: 'gridMode', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const B = f.certificate?.lanes?.B ?? {}, hunks = B.bound?.hunks ?? [], s = B.bound?.search ?? {}, w = f.witness ?? null;
const said = JSON.stringify({verdict: f.verdict, hunks: hunks.map((h) => [h.lines?.candidate, h.verdict]), search: {tried: s.tried, reached: s.reached, stop: s.stop}, changes: w?.input?.changes ?? null}).slice(0, 900);
ok(f.verdict === 'WITNESS' && hunks.some((h) => h.verdict === 'witness'), `the changed line has a witness (${said})`);
ok((w?.input?.changes ?? []).some((c) => /#text = .*\\"revision\\":\\"/.test(String(c))), `the recipe gives the required member a text (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`reply-member-kinds: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break reply-member-kinds: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
