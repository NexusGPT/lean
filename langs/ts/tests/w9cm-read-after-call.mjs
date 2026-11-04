#!/usr/bin/env node
// The w9cm checks a pair row cannot hold (design/w9cm-read-after-call.md): case 3, a read after a call that may change
// the object it reads, where the callee is not one lean reads through and the object goes to it, stays refused, and the
// refusal names the call. A refused unit stops its file, so each case is its own file. The pair read_after_call_reached
// holds the cases lean now reads (and its break rows).
// One case is the other way: a literal handed to an outside call reaches no object, so the read after it is translated
// (the pair proves it); under its break it is refused, which would stop the pair's file.
//   node langs/ts/tests/w9cm-read-after-call.mjs          every refused case is refused read-after-call, the call named;
//                                                         the admitted case is translated
//   node langs/ts/tests/w9cm-read-after-call.mjs --break  the cases a w9cm mechanism decides, that mechanism switched off
//                                                         (LEAN_BREAK): each refused one is translated, the admitted one
//                                                         refused, so every check goes red
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const brk = process.argv.includes('--break');
const HEAD = "import { keep, log } from 'lib';\nexport type Holder = { tags: number[] };\n";
const CASES = [
  { name: 'an outside callee handed the object', mechanism: null, unit: 'keepAll', call: '`keep(xs)`',
    text: `${HEAD}export function keepAll(p: Holder, xs: any[]): number {\n  keep(xs);\n  p.tags.push(1);\n  return p.tags.length;\n}\n` },
  { name: 'a same-file callee that stores what it is handed in module state', mechanism: 'reached-callee', unit: 'stashAll', call: '`stash(xs)`',
    text: `${HEAD}const kept: any[][] = [];\nfunction stash(xs: any[]): void {\n  log('stash');\n  kept.push(xs);\n}\nexport function stashAll(p: Holder, xs: any[]): number {\n  stash(xs);\n  p.tags.push(1);\n  return p.tags.length;\n}\n` },
  { name: 'a same-file callee that writes into an object it is handed', mechanism: 'reached-callee', unit: 'fillAll', call: '`fill(xs)`',
    text: `${HEAD}function fill(xs: Holder[]): void {\n  log('fill');\n  if (xs.length) xs[0].tags = [];\n}\nexport function fillAll(p: Holder, xs: Holder[]): number {\n  fill(xs);\n  p.tags.push(1);\n  return p.tags.length;\n}\n` },
  { name: 'a method of this a subclass may replace', mechanism: null, unit: 'Store.saveAll', call: '`this.save(xs)`',
    text: `${HEAD}export class Store {\n  save(xs: any[]): void {\n    log('save');\n  }\n  saveAll(p: Holder, xs: any[]): number {\n    this.save(xs);\n    p.tags.push(1);\n    return p.tags.length;\n  }\n}\n` },
  { name: 'an array the unit made, let out before its push', mechanism: 'fresh-unheld', unit: 'leak', call: '`keep(bad)`',
    text: `${HEAD}export function leak(n: number): number {\n  const bad: number[] = [];\n  keep(bad);\n  bad.push(n);\n  return bad.length;\n}\n` },
  { name: 'a literal handed to an outside call, then a push on an array of any values', mechanism: 'literal-argument', unit: 'labelled', admitted: true, call: "`note('saving')`",
    text: "import { note } from 'lib';\nexport function labelled(xs: any[]): number {\n  note('saving');\n  xs.push(1);\n  return xs.length;\n}\n" },
];
let bad = 0;
for (const c of CASES) {
  if (brk && !c.mechanism) continue; // no w9cm mechanism keeps it refused: the rule before this lane does
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'w9cm-case-'));
  const f = path.join(dir, 'case.ts');
  fs.writeFileSync(f, c.text);
  const env = { ...process.env };
  if (brk) env.LEAN_BREAK = c.mechanism; else delete env.LEAN_BREAK;
  const r = spawnSync('node', [path.join(here, '..', 'translate', 'translate.mjs'), f, '--core', '--only', c.unit, '--heap', '--no-project', '--out', path.join(dir, 'c.dfy'), '--prelude', path.join(dir, 'c.pre.dfy')], { encoding: 'utf8', env });
  const out = (r.stdout ?? '') + (r.stderr ?? '');
  const refused = r.status !== 0 && /read-after-call/.test(out), named = out.includes(c.call);
  fs.rmSync(dir, { recursive: true, force: true });
  const ok = c.admitted ? r.status === 0 : refused && named;
  if (!ok) bad++;
  if (c.admitted) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${c.name}${brk ? ` (LEAN_BREAK=${c.mechanism})` : ''}: ${r.status === 0 ? 'translated' : `refused (exit ${r.status}) ${out.trim().slice(0, 200)}`}`); continue; }
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${c.name}${brk ? ` (LEAN_BREAK=${c.mechanism})` : ''}: ${refused ? `refused read-after-call${named ? `, naming ${c.call}` : `, not naming ${c.call}: ${out.trim().slice(0, 200)}`}` : `translated (exit ${r.status}) ${out.trim().slice(0, 200)}`}`);
}
process.exit(bad ? 1 : 0);
