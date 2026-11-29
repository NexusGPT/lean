// (design/diff-steps-asks.md) A DIFFERING TRY THAT SET A REPLY BODY WHOSE OWN RUN READ A MEMBER THE BODY LACKS IS A START.
// Pair tests/fixtures/diff-steps-asks/reply_hunk (unit `syncLayout`): two hunks. The first (what the unit returns when no
// layout resolves) differs on every input that passes the directory client; the second compares the key count of a
// record member of a layout that only a reply body carrying a packed JSON text resolves. Every body that passes the
// client reads `diff` through the first hunk, so with the aimed keep rule alone none is a start, the members its run read
// next (the payload's team and packed text) are never set, and the second hunk stays unreached.
//   node tests/diff-steps-asks.mjs            green
//   node tests/diff-steps-asks.mjs --break    LEAN_BREAK=diff-steps-asks (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'diff-steps-asks'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/diff-steps-asks/reply_hunk/', import.meta.url));
const f = await check({unit: 'syncLayout', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const B = f.certificate?.lanes?.B ?? {}, hunks = B.bound?.hunks ?? [], s = B.bound?.search ?? {};
const row = (line) => hunks.find((h) => h.lines?.candidate?.[0] === line);
const said = JSON.stringify({verdict: f.verdict, hunks: hunks.map((h) => [h.lines?.candidate, h.verdict]), search: {tried: s.tried, kept: s.kept, stop: s.stop, divergences: s.divergences}});
ok(f.verdict === 'WITNESS' && row(60)?.verdict === 'witness', `the hunk that differs past the client is witnessed (${said})`);
ok(row(64)?.verdict === 'witness', `the key-count hunk (line 64) has its own witness: a differing body was a start (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`diff-steps-asks: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break diff-steps-asks: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
