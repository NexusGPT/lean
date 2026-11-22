#!/usr/bin/env node
// tests/own-names-key.mjs (lane m-hard-ask-own-names, design/own-names.md): the fetch fake's request key, the one world key
// built from a program value (its row and its seeded fault are drawn by it), reads lean's own names made one. Counted, in
// this process, with the roots set as lane B sets them (run.mjs sideLocations, fake.mjs setRoots) for two side files:
//   1. two requests whose bodies differ only by the two side files' names (a stack naming the file it ran from): ONE key
//   2. two requests whose bodies differ by a path of the program's own: TWO keys
//   3. no roots set (a harness that loads the sides apart from lane B): the bodies of 1 give two keys, as before
// `node tests/own-names-key.mjs` passes; `--break` (LEAN_BREAK=own-names-trace) must fail (check 1: two keys).
import os from 'node:os'; import fs from 'node:fs'; import path from 'node:path';
if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'own-names-trace'].filter(Boolean).join(',');
const { setRoots } = await import('../exec/fake.mjs');
const { sideLocations, findRoot } = await import('../exec/run.mjs');
const { Request, requestKey } = await import('../exec/fakes/web/fetch.mjs');
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const dir = fs.mkdtempSync(path.join(process.env.LEAN_TEST_TMP || os.tmpdir(), 'own-names-key-'));
const P = path.join(dir, 'parent.ts'), C = path.join(dir, 'candidate.ts');
fs.writeFileSync(P, 'export const x = 1;\n'); fs.writeFileSync(C, 'export const x = 1;\n');
const body = (file) => JSON.stringify({ n: 1, stack: `Error: fault: arg0.get\n    at f (${file}:3:20)` });
const key = (b) => requestKey(new Request('http://127.0.0.1:1/report', { method: 'POST', body: b }));
const keys = (a, b) => new Set([key(a), key(b)]).size;
check(keys(body(P), body(C)) === 2, `no roots set: bodies that differ by the side files' names give ${keys(body(P), body(C))} keys (2, as before)`);
setRoots(sideLocations(P, C, { parent: findRoot(P), candidate: findRoot(C) }));
check(keys(body(P), body(C)) === 1, `roots set as lane B sets them: bodies that differ only by lean's own names give ${keys(body(P), body(C))} key(s) (1)`);
const own = (x) => JSON.stringify({ n: 1, file: `/srv/data/${x}` });
check(keys(own('parent.ts'), own('candidate.ts')) === 2, `roots set: bodies that differ by a path of the program's own give ${keys(own('parent.ts'), own('candidate.ts'))} keys (2)`);
fs.rmSync(dir, { recursive: true, force: true });
console.log(bad ? `own-names-key: ${bad} of ${n} check(s) failed` : `own-names-key: ${n} checks pass`);
process.exit(bad ? 1 : 0);
