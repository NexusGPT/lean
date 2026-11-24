#!/usr/bin/env node
// tests/deleted-place.mjs (lane m-catch-deleted-change, design/deleted-place.md): a side that LOST lines has the change at the
// place of the loss.
//   1. changedLines: a pure deletion gives the candidate a gap [line before, line after] and the parent none; a pure
//      insertion the converse; a replacement gives no gap on either side; the gap is no member of the set (the changed
//      statements, the hunks and the witnesses read the lines as before)
//   2. pair deleted_place through pr.mjs: the cleanup removed from (or added to) a catch before a rethrow is a WITNESS
//      (the catch starts aim at the try); a cleanup of a local that dies with the throw stays PASS-bounded; a catch no
//      input enters stays ASK
// `node tests/deleted-place.mjs` passes; `--break` (LEAN_BREAK=deleted-place) must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const BREAK = process.argv.includes('--break');
if (BREAK) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'deleted-place'].filter(Boolean).join(',');
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const { changedLines } = await import('../exec/search.mjs');
const gaps = (s) => JSON.stringify(s.gaps ?? null);
{ const a = 'a\nb\nc\nd\n', del = changedLines(a, 'a\nb\nd\n'), ins = changedLines('a\nb\nd\n', a), rep = changedLines(a, 'a\nB\nc\nd\n');
  check(gaps(del.candidate) === '[[2,3]]' && gaps(del.parent) === 'null' && [...del.parent].join() === '3' && del.candidate.size === 0, `1. deletion: candidate gaps ${gaps(del.candidate)}, parent ${gaps(del.parent)}, parent lines ${[...del.parent]}, candidate lines ${[...del.candidate]}`);
  check(gaps(ins.parent) === '[[2,3]]' && gaps(ins.candidate) === 'null' && ins.parent.size === 0, `1. insertion: parent gaps ${gaps(ins.parent)}, candidate ${gaps(ins.candidate)}`);
  check(gaps(rep.parent) === 'null' && gaps(rep.candidate) === 'null', `1. replacement: parent ${gaps(rep.parent)}, candidate ${gaps(rep.candidate)}`);
  check(!Object.keys(del.candidate).includes('gaps') && !JSON.stringify([...del.candidate]).includes('2,3'), `1. the gap is no member of the set`); }
const { prPair } = await import('./pr-pair.mjs');
const tmp = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'deleted-place-'));
for (const r of await prPair(path.join(here, 'pairs', 'deleted_place'), { tmp, env: process.env.LEAN_BREAK ? { LEAN_BREAK: process.env.LEAN_BREAK } : {} })) check(r.ok, `2. ${r.check}: ${String(r.detail).slice(0, 160)}`);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `deleted-place: ${bad} of ${n} check(s) failed` : `deleted-place: ${n} checks pass`);
process.exit(bad ? 1 : 0);
