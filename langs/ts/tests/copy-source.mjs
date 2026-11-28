// (design/copy-source.md) A MEMBER ABSENT ON A SPREAD COPY IS A MEMBER OF WHAT WAS SPREAD.
// Pair tests/fixtures/copy-source/spread_member (unit `Lister.find`): each answered row is copied and its `meta` is a
// new object spread from the row's (`{ ...(row.meta && typeof row.meta === 'object' ? row.meta : {}), seen: true }`);
// the unit keeps the rows whose `meta.url` equals its argument. The copy is no input and no answer, so the compare of
// its absent `url` had no place; a handle spread copies no member. The rule names the place of the spread value: the
// world's answer there takes a plain record holding the member.
//   node tests/copy-source.mjs            green
//   node tests/copy-source.mjs --break    LEAN_BREAK=copy-source (red)
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'copy-source'].filter(Boolean).join(',');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const here = fileURLToPath(new URL('./fixtures/copy-source/spread_member/', import.meta.url));
const f = await check({unit: 'Lister.find', parent: path.join(here, 'parent.ts'), candidate: path.join(here, 'candidate.ts'), n: 30, seed: 1, project: false});
const B = f.certificate?.lanes?.B ?? {}, hunks = B.bound?.hunks ?? [], s = B.bound?.search ?? {}, w = f.witness ?? null;
const said = JSON.stringify({verdict: f.verdict, hunks: hunks.map((h) => [h.lines?.candidate, h.verdict]), search: {tried: s.tried, reached: s.reached, stop: s.stop}, changes: w?.input?.changes ?? null}).slice(0, 900);
ok(f.verdict === 'WITNESS' && hunks.some((h) => h.verdict === 'witness'), `the changed line has a witness (${said})`);
ok((w?.input?.changes ?? []).some((c) => /\.meta := lit:\{"url":/.test(String(c))), `the recipe gives the spread value a record holding the compared member (${said})`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`copy-source: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break copy-source: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
