// Lane hs-dead-change (design/hs-dead-change.md): the certified rung `rewritten` (rungs.mjs) proves a unit equal when its
// two sides differ only at sites each matched by a rewrite named by its syntax.
// 1. decides: pairs dead_change_nan_number (nan-number, through an array's map and a dynamic import of another module)
//    and dead_change_end_read (end-iteration), each with the rewrite's words and assumptions;
// 2. refuses: `isNaN` on a string or a union with one, a local `isNaN`, an extra iteration that writes, a receiver of an
//    open type, a site no rewrite takes beside one it takes;
// 3. each break row (tests/break.mjs) flips its case: rewrites, callback, module-scope, import undecide the pairs;
//    number and inert decide the refusals they guard (a false proof);
// 4. (lane hs-commute-rung, design/hs-commute-rung.md) commute: statements reordered in a block decide when every two
//    whose order differs are plain writes that commute (pair commute_independent_writes, a rotation of three, two keys
//    of one fresh object), and refuse a read of the other's write, one target twice, a call or a getter between or in
//    them, an accessor or `__proto__` in the literal, a base of unknown origin, a const, a `declare`d or a script's
//    global target, a let of the unit not yet set, a closure's run; the break rows flip their cases.
// --break: every row of this lane on every case: part 1 fails.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const MINE = ['hs-dead-change-rewrites', 'hs-dead-change-number', 'hs-dead-change-inert', 'hs-dead-change-callback', 'hs-dead-change-module-scope', 'hs-dead-change-import', 'hs-commute-rung', 'hs-commute-fresh', 'hs-commute-reads', 'hs-commute-symbol-key'];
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

// 4. commute (lane hs-commute-rung)
{
  const [cP, cC] = pair('commute_independent_writes'), [uP, uC] = pair('commute_unknown_base');
  const r = decide(cP, cC, 'enter');
  ok(r.status === 'decided-equal' && r.rung === 'rewritten' && r.evidence.rewrites.length === 1 && r.evidence.rewrites[0].rule === 'commute' && r.evidence.rewrites[0].line === 12, `commute pair decided by one commute site at line 12 (${why(r)})`);
  ok(r.evidence.assumptions.some((a) => /Object\.prototype holds no getter or setter for `fn`/.test(a)) && r.evidence.assumptions.some((a) => /initialised when the unit runs \(`context`, `current`\)/.test(a)), `commute pair names its assumptions (${JSON.stringify(r.evidence.assumptions)})`);
  ok(decide(cC, cP, 'enter').status === 'decided-equal', 'commute pair decided with the sides swapped');
  ok(decide(uP, uC, 'enter').status === 'undecided', 'a member write on a value of unknown origin (a setter may run) is not decided');
  // a unit over a module's state: `pre` statements, then the run (each a statement), reordered on the candidate
  const mod = (body, head = '') => `type H = () => void;\nexport let cur: H | null = null;\nexport let other = 0;\nexport let ctx: { a?: H; b?: H } | null = null;\n${head}export function f(x: H, y: H, holder: { a?: H }): void {\n${body}\n}\n`;
  const run = (pre, stmts, perm, head = '', post = '') => [mod(`${pre}\n${stmts.join('\n')}\n${post}`, head), mod(`${pre}\n${perm.map((k) => stmts[k]).join('\n')}\n${post}`, head)];
  const yes = (m, [p, c]) => { const x = decide(p, c, 'f'); ok(x.status === 'decided-equal' && x.evidence.rewrites.every((s) => s.rule === 'commute'), `${m} (${why(x)})`); };
  const no = (m, [p, c], brk = []) => { const x = decide(p, c, 'f', brk); ok(x.status === 'undecided', `${m} (${why(x)})`); };
  const FRESH = '  ctx = { a: x };';
  yes('a rotation of three independent writes is decided', run(FRESH, ['  ctx.a = x;', '  cur = y;', '  other = 1;'], [2, 0, 1]));
  yes('two keys of one fresh const object are decided', run('  const o = { a: x, b: y };', ['  o.a = y;', '  o.b = x;'], [1, 0], '', '  ctx = o;'));
  yes('a run inside an if on a plain condition, the object built before it, is decided', run(FRESH, ['  if (!other) {', '  ctx.b = y;', '  cur = x;', '  }'].slice(0, 0).concat([`  if (!other) { ctx.b = y; cur = x; }`]), [0]).map((t, i) => i ? t.replace('ctx.b = y; cur = x;', 'cur = x; ctx.b = y;') : t));
  const reads = run(FRESH, ['  cur = x;', '  ctx.a = cur;'], [1, 0]);
  no('a statement reading the other\'s write is not decided', reads);
  ok(decide(reads[0], reads[1], 'f', ['hs-commute-reads']).status === 'decided-equal', 'break reads: the read of the other\'s write is (falsely) decided');
  no('one target written twice is not decided', run(FRESH, ['  cur = x;', '  cur = y;'], [1, 0]));
  no('one key of one fresh object written twice is not decided', run(FRESH, ['  ctx.a = x;', '  ctx.a = y;'], [1, 0]));
  no('a call between the reordered writes is not decided', run(FRESH, ['  ctx.a = x;', '  y();', '  cur = x;'], [2, 1, 0]));
  no('a call in a reordered write is not decided', run(FRESH, ['  ctx.a = x;', '  other = Number(y);'], [1, 0]));
  no('an if on a call holding the run is not decided', run(FRESH, ['  if (y()) { ctx.a = x; cur = x; }'], [0]).map((t, i) => i ? t.replace('ctx.a = x; cur = x;', 'cur = x; ctx.a = x;') : t));
  no('an object rebuilt by a call after the literal is not decided', run(`${FRESH}\n  ctx = make();`, ['  ctx.a = x;', '  cur = x;'], [1, 0], 'declare function make(): { a?: H };\n'));
  no('a literal with an accessor is not decided', run('  ctx = { get a() { return cur ?? undefined; }, set a(v) { other++; } };', ['  ctx.a = x;', '  cur = x;'], [1, 0]));
  no('a literal with a __proto__ key is not decided', run('  ctx = { __proto__: holder } as { a?: H };', ['  ctx.a = x;', '  cur = x;'], [1, 0]));
  const unknown = run('', ['  holder.a = x;', '  cur = x;'], [1, 0]);
  no('a parameter\'s member written is not decided', unknown);
  ok(decide(unknown[0], unknown[1], 'f', ['hs-commute-fresh']).status === 'decided-equal', 'break fresh: the write on a value of unknown origin is (falsely) decided');
  no('a const target is not decided', run(FRESH, ['  ctx.a = x;', '  K = 1;'], [1, 0], 'export const K = 0;\n'));
  no('a declared global target is not decided', run(FRESH, ['  ctx.a = x;', '  ext = 1;'], [1, 0], 'declare let ext: number;\n'));
  no('a let of the unit declared after the run is not decided', run(FRESH, ['  ctx.a = x;', '  late = 1;'], [1, 0], '', '  let late = 0; other = late;'));
  no('a run in a closure of the unit is not decided', run(FRESH, ['  const g = () => { ctx!.a = x; cur = x; }; g();'], [0]).map((t, i) => i ? t.replace('ctx!.a = x; cur = x;', 'cur = x; ctx!.a = x;') : t));
  const script = (a, b) => `var cur = 0, ctx = { a: 0 };\nfunction f(x) {\n  ctx = { a: 0 };\n  ${a}\n  ${b}\n}\n`;
  ok(decide(script('ctx.a = x;', 'cur = x;'), script('cur = x;', 'ctx.a = x;'), 'f').status === 'undecided', 'a script\'s top-level var (the global object\'s property) is not decided');
  ok(decide(cP, cC, 'enter', ['hs-commute-rung']).status === 'undecided', 'break rung: the commute pair is not decided');
  ok(decide(cP, cC, 'enter', ['hs-commute-symbol-key']).status === 'undecided', 'break symbol-key: the symbol-keyed read on an open value refuses the commute pair');
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`hs-dead-change: ${checks} checks, 0 failed`);
