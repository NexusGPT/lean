#!/usr/bin/env node
// The typed reading's share of the run's time budget (the lead, design/typed-share.md): typed.mjs typedReading `over`.
//   node langs/ts/tests/typed-share.mjs            the checks pass
//   node langs/ts/tests/typed-share.mjs --break    under LEAN_BREAK=typed-share they must turn red
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--break')) {
  let bad = 0;
  for (const b of ['typed-share', 'typed-own-units-first']) {
    const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { encoding: 'utf8', env: { ...process.env, LEAN_BREAK: b } });
    const red = r.status !== 0;
    if (!red) bad++;
    console.log(`${red ? 'ok  ' : 'FAIL'} typed-share (LEAN_BREAK=${b}): ${red ? 'red' : 'still green'}`);
  }
  process.exit(bad ? 1 : 0);
}
const { typedReading, TYPED_SPENT, TYPED_SHARE } = await import(path.join(here, '..', 'typed.mjs'));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'typed-share-'));
const store = fs.mkdtempSync(path.join(os.tmpdir(), 'typed-share-store-'));
let bad = 0;
const check = (name, ok, got) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: ${JSON.stringify(got).slice(0, 400)}`}`); };
try {
  // three files, each with a change the compiler erases (a parameter's annotation) and one unit
  const names = ['a.ts', 'b.ts', 'c.ts'];
  const side = (t) => `export function f(x: ${t}) { return x; }\n`;
  for (const n of names) fs.writeFileSync(path.join(root, n), side('number'));
  const changes = names.map((rel) => ({ rel, parent: side('string'), head: side('number'), units: ['f'] }));
  const read = (over) => typedReading({ root, changes, project: false, over });
  const whole = read(null);
  check('no bound: every file is read and its change is erased', names.every((n) => whole.get(n)?.equal === true), [...whole]);
  const none = read(() => true);
  check('a share spent before the reading begins: no file is read, each says so, none is called erased',
    names.every((n) => none.get(n)?.equal === false && none.get(n)?.spent === true && none.get(n)?.reason === TYPED_SPENT), [...none]);
  // the share is spent after the first file's reading: the clock is asked once for the project, once per file by the
  // own-emit pass (3), once before the whole programs and once per file of the full reading; the seventh answer (the
  // second file's) is yes and stays yes
  let asked = 0;
  const part = read(() => asked++ >= 6);
  check('a share spent midway: the file read before it keeps its reading, the files after it are not read',
    part.get('a.ts')?.equal === true && !part.get('a.ts')?.spent && ['b.ts', 'c.ts'].every((n) => part.get(n)?.spent === true && part.get(n)?.equal === false), [...part]);
  // a cut reading is not stored: the next run, with time left, reads the whole
  process.env.LEAN_READING_STORE = store;
  asked = 0;
  const cut = read(() => asked++ >= 6), after = read(() => false);
  delete process.env.LEAN_READING_STORE;
  check('a cut reading is not kept by the reading store', cut.get('c.ts')?.spent === true && names.every((n) => after.get(n)?.equal === true), [[...cut], [...after]]);
  check('the share is a quarter of the budget', TYPED_SHARE === 0.25, TYPED_SHARE);
  // the own-text units of a file (its types unit: no lane decides it) are read before its named units (lanes decide those)
  {
    const parent = 'export interface I { a: number }\nexport function f(x: string) { return x; }\nexport function g() { return 1; }\n';
    const head = 'export interface I { a: number; b?: string }\nexport function f(x: number) { return x; }\nexport function g() { return 2; }\n';
    const typesBack = 'export interface I { a: number }\nexport function f(x: number) { return x; }\nexport function g() { return 2; }\n';
    fs.writeFileSync(path.join(root, 'u.ts'), head);
    // asked: the project 1, the own-emit pass 2 (the file, then unit f, whose change may be the erased one), before the
    // whole programs 1, the file 1, then one per unit: the seventh answer is yes
    let n = 0;
    const got = typedReading({ root, changes: [{ rel: 'u.ts', parent, head, units: ['f', 'g'], reverts: { T: typesBack } }], project: false, over: () => n++ >= 6 }).get('u.ts');
    check('a share that ends inside a file: its own-text unit was read first, its named units are left to the lanes',
      got?.units?.T?.equal === true && !('f' in (got?.units ?? {})) && !('g' in (got?.units ?? {})) && got?.unitsCut === true, got);
  }
} finally { fs.rmSync(root, { recursive: true, force: true }); fs.rmSync(store, { recursive: true, force: true }); }
console.log(bad ? `${bad} check(s) wrong` : 'every check passed');
process.exit(bad ? 1 : 0);
