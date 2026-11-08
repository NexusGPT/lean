// Lane hs-dead-change (design/hs-dead-change.md): the certified rung `rewritten` (rungs.mjs) proves a unit equal when its
// two sides differ only at sites each matched by a rewrite named by its syntax.
// 1. decides: pairs dead_change_nan_number (nan-number, through an array's map and a dynamic import of another module)
//    and dead_change_end_read (end-iteration), each with the rewrite's words and assumptions;
// 2. refuses: `isNaN` on a string or a union with one, a local `isNaN`, an extra iteration that writes, a receiver of an
//    open type, a site no rewrite takes beside one it takes;
// 3. each break row (tests/break.mjs) flips its case: rewrites, callback, module-scope, import undecide the pairs;
//    number and inert decide the refusals they guard (a false proof).
// --break: every row of this lane on every case: part 1 fails.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const MINE = ['hs-dead-change-rewrites', 'hs-dead-change-number', 'hs-dead-change-inert', 'hs-dead-change-callback', 'hs-dead-change-module-scope', 'hs-dead-change-import'];
const BREAK = process.argv.includes('--break');
const base = String(process.env.LEAN_BREAK ?? '');
const setBreak = (xs) => { process.env.LEAN_BREAK = [base, ...(BREAK ? MINE : []), ...xs].filter(Boolean).join(','); };
const { certifyCorrespondence } = await import('../rungs.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hs-dead-change-'));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`hs-dead-change: FAIL ${m}`); process.exit(1); } checks++; };
let n = 0;
const decide = (parent, candidate, unit, brk = []) => {
  const d = path.join(tmp, String(n++)); fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, 'parent.ts'), parent); fs.writeFileSync(path.join(d, 'candidate.ts'), candidate);
  setBreak(brk);
  try { return certifyCorrespondence({ parent: path.join(d, 'parent.ts'), candidate: path.join(d, 'candidate.ts'), unit, project: false }); } finally { setBreak([]); }
};
const pair = (name) => ['parent.ts', 'candidate.ts'].map((f) => fs.readFileSync(path.join(here, 'pairs', name, f), 'utf8'));
const [nanP, nanC] = pair('dead_change_nan_number'), [endP, endC] = pair('dead_change_end_read');
const why = (r) => JSON.stringify({ status: r.status, rung: r.rung, why: r.why, rewrites: r.evidence?.rewrites }).slice(0, 400);

// 1. decides
{
  const r = decide(nanP, nanC, 'wrap');
  ok(r.status === 'decided-equal' && r.rung === 'rewritten', `nan pair decided by rewritten (${why(r)})`);
  ok(r.evidence.rewrites.length === 1 && r.evidence.rewrites[0].rule === 'nan-number' && r.evidence.rewrites[0].line === 3 && /`ms` is a number/.test(r.evidence.rewrites[0].words), `nan pair: one nan-number site at line 3 with its words (${why(r)})`);
  ok(r.evidence.assumptions.includes('values hold their declared types') && r.evidence.assumptions.some((a) => /Array\.prototype\.map/.test(a)), `nan pair names its assumptions (${JSON.stringify(r.evidence.assumptions)})`);
  const e = decide(endP, endC, 'presentMask');
  ok(e.status === 'decided-equal' && e.rung === 'rewritten' && e.evidence.rewrites[0].rule === 'end-iteration' && e.evidence.rewrites[0].line === 4, `end pair decided by end-iteration at line 4 (${why(e)})`);
  ok(/past its length is undefined/.test(e.evidence.assumptions.join(' ')), 'end pair names the past-the-end assumption');
  const back = decide(endC, endP, 'presentMask'); // either way round
  ok(back.status === 'decided-equal', `end pair decided with the sides swapped (${why(back)})`);
}

// 2. refuses
const nanOn = (type, arg) => [`export function f(s: ${type}): boolean { return isNaN(${arg}); }\n`, `export function f(s: ${type}): boolean { return Number.isNaN(${arg}); }\n`];
const [strP, strC] = nanOn('string', 's'), [uniP, uniC] = nanOn('string | number', 's'), [numP, numC] = nanOn('number', 's');
ok(decide(numP, numC, 'f').status === 'decided-equal', 'isNaN on a number is decided');
ok(decide(strP, strC, 'f').status === 'undecided', 'isNaN on a string is not decided (isNaN converts it)');
ok(decide(uniP, uniC, 'f').status === 'undecided', 'isNaN on a union holding a string is not decided');
// n8n#42766~h1's shape: `value` narrowed from unknown by instanceof; an own getTime may return a string, on which
// isNaN and Number.isNaN part (the bench's separating input: Object.assign(new Date(0), { getTime: () => 'x' }))
const dateOf = (f) => `export function f(value: unknown): unknown {\n  if (value instanceof Date) return ${f}(value.getTime()) ? '' : value.toISOString();\n  return value;\n}\n`;
ok(decide(dateOf('isNaN'), dateOf('Number.isNaN'), 'f').status === 'undecided', 'isNaN of a method of a value narrowed from unknown is not decided');
const lib = (f) => `export function f(x: number): boolean { return ${f}(Math.floor(x / 2) + 1); }\n`;
ok(decide(lib('isNaN'), lib('Number.isNaN'), 'f').status === 'decided-equal', 'isNaN of arithmetic over a library call is decided');
const narrowed = (f, call) => `function h(v: unknown): unknown { return ${f}(1) ? v : 0; }\nexport function g(v: unknown, xs: readonly unknown[]): unknown { return Array.isArray(v) ? ${call} : h(v); }\n`;
ok(decide(narrowed('isNaN', 'v.map(h)'), narrowed('Number.isNaN', 'v.map(h)'), 'h').status === 'undecided', 'a function handed to the map of a value narrowed from unknown is a value (a subclass or a Proxy of an array may observe it)');
ok(decide(narrowed('isNaN', 'xs.map(h)'), narrowed('Number.isNaN', 'xs.map(h)'), 'h').status === 'decided-equal', 'a function handed to the map of a name declared an array is invoked');
const local = (t) => `function isNaN(x: number): boolean { return x > 1; }\n${t}`;
ok(decide(local(numP), local(numC), 'f').status === 'undecided', 'a local isNaN is not the global');
const loop = (op, body, type = 'readonly number[]') => `export function g(xs: ${type}): number {\n  let m = 0;\n  for (let i = 0; i ${op} xs.length; i++) {\n${body}\n  }\n  return m;\n}\n`;
const COUNT = '    m++;', GUARDED = '    const x = xs[i];\n    if (x === undefined) continue;\n    m += x;';
ok(decide(loop('<', GUARDED), loop('<=', GUARDED), 'g').status === 'decided-equal', 'a guarded extra iteration (continue) is decided');
ok(decide(loop('<', COUNT), loop('<=', COUNT), 'g').status === 'undecided', 'an extra iteration that counts is not decided');
ok(decide(loop('<', GUARDED, 'any'), loop('<=', GUARDED, 'any'), 'g').status === 'undecided', 'a receiver of type any is not decided');
const two = (op, k) => loop(op, GUARDED).replace('return m;', `return m + ${k};`);
ok(decide(two('<', 1), two('<=', 2), 'g').status === 'undecided', 'a site no rewrite takes beside one it takes is not decided');

// 3. break rows
ok(decide(nanP, nanC, 'wrap', ['hs-dead-change-rewrites']).status === 'undecided' && decide(endP, endC, 'presentMask', ['hs-dead-change-rewrites']).status === 'undecided', 'break rewrites: the pairs are not decided');
ok(decide(nanP, nanC, 'wrap', ['hs-dead-change-callback']).status === 'undecided', 'break callback: the function handed to map refuses the nan pair');
ok(decide(nanP, nanC, 'wrap', ['hs-dead-change-module-scope']).status === 'undecided', 'break module-scope: the computed read on an open value refuses the nan pair');
ok(decide(nanP, nanC, 'wrap', ['hs-dead-change-import']).status === 'undecided', 'break import: the dynamic import refuses the nan pair');
ok(decide(strP, strC, 'f', ['hs-dead-change-number']).status === 'decided-equal', 'break number: isNaN on a string is (falsely) decided');
ok(decide(loop('<', COUNT), loop('<=', COUNT), 'g', ['hs-dead-change-inert']).status === 'decided-equal', 'break inert: the counting extra iteration is (falsely) decided');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`hs-dead-change: ${checks} checks, 0 failed`);
