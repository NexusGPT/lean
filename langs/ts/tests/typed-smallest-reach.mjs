#!/usr/bin/env node
// (lane r3-outside, design/typed-smallest-reach.md) a tsconfig group whose pending files are one file many files import
// (hub.ts, 300 importers) and two leaf files (leaf1.ts, leaf2.ts), each changed in a type only (its own emit unchanged, so
// the reading reads its reach). The share ends once two files have been read (`over` counts the reading's own 'file'
// trace lines: deterministic). Read smallest reach first, both leaves are read (equal: their types reach no emit); in the
// order they came (hub first), the hub takes one of the two readings and a leaf is cut ("stopped at its share").
// `node tests/typed-smallest-reach.mjs` passes; `--break` runs with the switch off and must fail.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'typed-smallest-reach'].filter(Boolean).join(',');
const { typedReading, TYPED_SPENT } = await import(path.join(here, '..', 'typed.mjs'));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'typed-smallest-reach-'));
let failed = 0; const ok = (c, what) => { if (!c) { failed++; console.log(`FAIL ${what}`); } };
const w = (rel, text) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text); };
w('tsconfig.json', JSON.stringify({ compilerOptions: { target: 'ES2020', module: 'commonjs', strict: true }, include: ['src'] }));
const hub = (t) => `export interface Hub { v: ${t} }\nexport const make = (): number => 1;\n`;
const leaf = (n, t) => `export interface Leaf${n} { v: ${t} }\nexport const leaf${n} = (): number => ${n};\n`;
w('src/hub.ts', hub('number')); w('src/leaf1.ts', leaf(1, 'number')); w('src/leaf2.ts', leaf(2, 'number'));
for (let i = 0; i < 300; i++) w(`src/use${i}.ts`, `import { make, type Hub } from './hub';\nexport const u${i} = (h: Hub): number => make() + ${i};\n`);
const read = (rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
// the pull request: each of the three files keeps its code and changes a type (string for number), listed hub first
const changes = [['src/hub.ts', hub('number'), hub('string')], ['src/leaf1.ts', leaf(1, 'number'), leaf(1, 'string')], ['src/leaf2.ts', leaf(2, 'number'), leaf(2, 'string')]]
  .map(([rel, parent, head]) => { w(rel, head); return { rel, parent, head: read(rel) }; });
const trace = path.join(dir, 'trace.jsonl'); process.env.LEAN_MEM_TRACE = trace;
const fileLines = () => (fs.existsSync(trace) ? fs.readFileSync(trace, 'utf8').split('\n').filter((l) => l.includes('"typed":"file"')).length : 0);
const out = typedReading({ root: dir, changes, project: true, over: () => fileLines() >= 2 });
const row = (rel) => out.get(rel) ?? null;
const said = JSON.stringify(Object.fromEntries(['src/hub.ts', 'src/leaf1.ts', 'src/leaf2.ts'].map((r) => [r, row(r) && { equal: row(r).equal, files: row(r).files, reason: row(r).reason }])));
ok(row('src/leaf1.ts') && row('src/leaf1.ts').reason !== TYPED_SPENT, `leaf1 is read within the share (${said})`);
ok(row('src/leaf2.ts') && row('src/leaf2.ts').reason !== TYPED_SPENT, `leaf2 is read within the share (${said})`);
ok(row('src/hub.ts')?.reason === TYPED_SPENT, `the hub, read last, is the one the share cuts (${said})`);
fs.rmSync(dir, { recursive: true, force: true });
if (failed) { console.log(`typed-smallest-reach: ${failed} check(s) failed`); process.exit(1); }
console.log('typed-smallest-reach: 3 checks pass');
