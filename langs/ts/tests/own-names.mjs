#!/usr/bin/env node
// tests/own-names.mjs (lane m-hard-ask-own-names, design/own-names.md): lean's own names (the files and directories each
// side was loaded from) are made one by ONE function, exec/fake.mjs leanNamesOut, at every site that makes a value the two
// sides are compared by. Counted, never timed:
//   sites   a search of exec/: withoutRoots and withoutFrames are called only inside leanNamesOut (1 call each); the
//           env's trace has one writer (Env.record, `this.trace.push(entry)`) and it reads its arguments through
//           leanNamesOut; the one world key built from a program value (the fetch fake's requestKey) reads it too
//   pairs   lane B on the three pairs (in-process runPair, n 30, seed 1):
//             own_names_stack_call    two identical sides hand a callee's error stack to fetch: PASS-bounded (lane B runs the
//                                     unit in its worker process, so the pairs read verdicts, the sites are counted above)
//             own_names_stack_return  two identical sides return the stack: PASS-bounded
//             own_names_real_path     the two sides hand fetch a path string of their own that differs: WITNESS
// `node tests/own-names.mjs` passes; `--break` (LEAN_BREAK=own-names-trace) must fail (own_names_stack_call: WITNESS).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), ts = path.resolve(here, '..');
if (process.argv.includes('--break')) process.env.LEAN_BREAK = [process.env.LEAN_BREAK, 'own-names-trace'].filter(Boolean).join(',');
let bad = 0, n = 0;
const check = (ok, what) => { n++; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); };
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.mjs') && !e.name.endsWith('.test.mjs') ? [path.join(d, e.name)] : []);
const src = files(path.join(ts, 'exec')).map((f) => [path.relative(ts, f), fs.readFileSync(f, 'utf8')]);
const callsOf = (re) => src.flatMap(([f, s]) => s.split('\n').map((l, i) => [f, i + 1, l]).filter(([, , l]) => re.test(l) && !/^\s*\/\//.test(l)));
const fake = src.find(([f]) => f === 'exec/fake.mjs')[1];
const body = fake.slice(fake.indexOf('export function leanNamesOut('), fake.indexOf('export const leanNamesCalls'));
const outside = (name) => callsOf(new RegExp(`\\b${name}\\(`)).filter(([f, , l]) => !(f === 'exec/fake.mjs' && (body.includes(l) || new RegExp(`(export const|export function) ${name}\\b`).test(l))));
check(/withoutRoots\(withoutFrames\(v\)\)/.test(body), 'sites: leanNamesOut calls withoutFrames then withoutRoots on a string');
for (const name of ['withoutRoots', 'withoutFrames']) { const o = outside(name); check(o.length === 0, `sites: ${name} is called outside leanNamesOut ${o.length} time(s)${o.length ? ': ' + o.map(([f, i]) => `${f}:${i}`).join(', ') : ''}`); }
const pushes = callsOf(/\bthis\.trace\.push\(/);
check(pushes.length === 1 && /args: named/.test(pushes[0][2]) && /leanNamesOut\(args/.test(fake), `sites: the env's trace has ${pushes.length} writer(s), Env.record, and its arguments go through leanNamesOut`);
const keyed = callsOf(/\b(keyName|hashOf)\(/).filter(([f]) => !f.endsWith('draw.mjs'));
const fetchSrc = src.find(([f]) => f === 'exec/fakes/web/fetch.mjs')[1];
check(keyed.every(([f]) => f === 'exec/fakes/web/fetch.mjs') && /requestKey = \(req\) => .*leanNamesOut\(bodies\.get\(req\)/.test(fetchSrc), `sites: ${keyed.length} world key(s) built from a program value, all the fetch fake's, keyed by requestKey through leanNamesOut`);
const { runPair } = await import('../exec/run.mjs');
const pairDir = (p) => path.join(here, 'pairs', p);
const run = (p) => runPair({ parent: path.join(pairDir(p), 'parent.ts'), candidate: path.join(pairDir(p), 'candidate.ts'), unit: 'f', n: 30, seed: 1, project: false });
const a = await run('own_names_stack_call');
check(a?.verdict === 'PASS-bounded', `own_names_stack_call: two identical sides that hand a stack to fetch: PASS-bounded (${a?.verdict}${a?.verdict === 'WITNESS' ? ' at ' + JSON.stringify(a.witnesses?.[0]?.where?.field) : ''})`);
const b = await run('own_names_stack_return');
check(b?.verdict === 'PASS-bounded', `own_names_stack_return: two identical sides that return a stack: PASS-bounded (${b?.verdict})`);
const c = await run('own_names_real_path');
check(c?.verdict === 'WITNESS', `own_names_real_path: a path string of the program's own that differs stays a difference: WITNESS (${c?.verdict})`);
console.log(bad ? `own-names: ${bad} of ${n} check(s) failed` : `own-names: ${n} checks pass`);
process.exit(bad ? 1 : 0);
