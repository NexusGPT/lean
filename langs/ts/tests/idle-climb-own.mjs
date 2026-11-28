// (lane h28-ask, design/idle-climb-own.md) A CHANGE MARKED `climb` IS CLIMBED ONCE, IDLE OR NOT.
// tests/fixtures/idle-climb-own: the unit `wrapSpecial(value: unknown)` tests `value instanceof Date`, then the parent
// tests `isNaN(value.getTime())` and the candidate `Number.isNaN(value.getTime())`. They differ only when getTime answers
// what is not a number: a date whose own getTime answers a text. The search makes an instance whose methods the world
// answers (`Date~own`, fake.mjs classAnswer) and marks the change `climb`; its own run reads equal (the world's plain
// answer is a number) and new nowhere, so the idle-move rule held it back from climbing, and the conversion change on
// its getTime answer (search.mjs conversionChanges) was never tried: PASS-bounded.
//   1. the pair is a WITNESS, the witness's changes hold the own instance and a world answer of its getTime
//   2. under LEAN_BREAK=idle-climb-own (the --break run) no witness: the check 1 fails
//   node tests/idle-climb-own.mjs            green
//   node tests/idle-climb-own.mjs --break    LEAN_BREAK=idle-climb-own (red: check 1)
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const BREAK = process.argv.includes('--break');
const env = {...process.env, ...(BREAK ? {LEAN_BREAK: [process.env.LEAN_BREAK, 'idle-climb-own'].filter(Boolean).join(',')} : {})};
const here = path.dirname(fileURLToPath(import.meta.url)), F = path.join(here, 'fixtures', 'idle-climb-own');
let checks = 0; const failed = [];
const ok = (c, m) => { checks++; if (!c) failed.push(m); };
const r = spawnSync(process.execPath, ['--disallow-code-generation-from-strings', path.join(here, '..', 'check.mjs'), '--parent', path.join(F, 'parent.ts'), '--candidate', path.join(F, 'candidate.ts'), '--unit', 'wrapSpecial', '--n', '30', '--seed', '1', '--no-project', '--json'], {encoding: 'utf8', env, maxBuffer: 1 << 27});
let d = null; try { d = JSON.parse(r.stdout); } catch { d = {verdict: `unparsed (exit ${r.status}): ${String(r.stderr).slice(-200)}`}; }
const B = d.certificate?.lanes?.B ?? {}, w = (B.witnesses ?? [])[0] ?? null, ch = (w?.input?.changes ?? []).map(String);
ok(d.verdict === 'WITNESS' && ch.some((c) => /instance Date~own/.test(c)) && ch.some((c) => /^world own:Date\.getTime\(\)/.test(c)), `1. a date whose own getTime answers what is no number tells the versions apart: ${d.verdict}, changes ${JSON.stringify(ch).slice(0, 240)}`);
for (const m of failed) console.log(`FAIL ${m}`);
console.log(`idle-climb-own: ${checks} checks, ${failed.length} failed${BREAK ? ' (--break idle-climb-own: expected to fail)' : ''}`);
process.exit(failed.length ? 1 : 0);
