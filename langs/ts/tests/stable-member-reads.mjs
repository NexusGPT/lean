// Lane h34-proof (design/stable-member-reads.md): the certified rung `rewritten` (rungs.mjs, rewrite end-iteration)
// proves a loop whose bound is raised by one equal when the loop runs over a typed array the unit itself built on every
// path that reaches it (a path model of the unit's own statements), and lists the input assumption "stable member reads"
// in the certificate only when the model needed two reads of one member to agree.
// 1. decides: fresh_typed (no input assumption); checked_kind, form_kind, module_shape (stable member reads listed);
// 2. refuses: open_list and loose_count (unequal on plain data); write_between and call_between (a write, or a call that
//    receives the object, between the two reads: unequal on plain data); a fresh array that escapes before or inside
//    the loop; a shadowed constructor; a key that is no number by construction; a `.constructor` value that flows;
// 3. each break row (tests/break.mjs) flips its case: stable-member-reads, number-key, constructor-inert, fresh-typed-end.
// --break: every row of this lane on every case: part 1 fails.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const MINE = ['stable-member-reads', 'number-key', 'constructor-inert', 'fresh-typed-end', 'class-reflect'];
const BREAK = process.argv.includes('--break');
const base = String(process.env.LEAN_BREAK ?? '');
const setBreak = (xs) => { process.env.LEAN_BREAK = [base, ...(BREAK ? MINE : []), ...xs].filter(Boolean).join(','); };
const { certifyCorrespondence, STABLE_READS, TYPED_FRESH } = await import('../rungs.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stable-member-reads-'));
let checks = 0;
const ok = (c, m) => { if (!c) { console.error(`stable-member-reads: FAIL ${m}`); process.exit(1); } checks++; };
const fixture = (name) => ['parent.js', 'candidate.js'].map((f) => path.join(here, 'fixtures', 'stable-member-reads', name, f));
const run = ([parent, candidate], unit, brk = []) => { setBreak(brk); try { return certifyCorrespondence({ parent, candidate, unit, project: false }); } finally { setBreak([]); } };
let n = 0;
const inline = (parent, candidate, unit, brk = []) => {
  const d = path.join(tmp, String(n++)); fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, 'parent.js'), parent); fs.writeFileSync(path.join(d, 'candidate.js'), candidate);
  return run([path.join(d, 'parent.js'), path.join(d, 'candidate.js')], unit, brk);
};
const why = (r) => JSON.stringify({ status: r.status, rung: r.rung, why: r.why, rewrites: r.evidence?.rewrites, assumptions: r.evidence?.assumptions }).slice(0, 700);
const assumes = (r, a) => (r.evidence?.assumptions ?? []).includes(a);
const PAIRS = { counter_value: 'Store.widen', fresh_typed: 'widenMarks', open_list: 'markSentinels', checked_kind: 'Widener.widen', loose_count: 'countGaps', form_kind: 'Packer.pack', write_between: 'Packer.pack', call_between: 'Packer.pack', module_shape: 'Store.widen' };
const pair = (name, brk = []) => run(fixture(name), PAIRS[name], brk);

// 1. decides
{
  const f = pair('fresh_typed');
  ok(f.status === 'decided-equal' && f.rung === 'rewritten' && f.evidence.rewrites.length === 1 && f.evidence.rewrites[0].rule === 'end-iteration' && f.evidence.rewrites[0].line === 4, `fresh_typed decided by end-iteration at line 4 (${why(f)})`);
  ok(assumes(f, TYPED_FRESH) && !assumes(f, STABLE_READS), `fresh_typed names the typed array fact and not stable member reads (${why(f)})`);
  ok(!/past its length is undefined \(no indexed property on Array/.test(f.evidence.assumptions.join(' ')), 'fresh_typed does not name the plain array assumption');
  ok(!('inputAssumptions' in f.evidence), 'fresh_typed marks no input assumption');
  // the older proofs of the rung mark none either
  for (const [name, unit] of [['dead_change_end_read', 'presentMask'], ['dead_change_nan_number', 'wrap'], ['commute_independent_writes', 'enter']]) {
    const o = run(['parent.ts', 'candidate.ts'].map((x) => path.join(here, 'pairs', name, x)), unit);
    ok(o.status === 'decided-equal' && !('inputAssumptions' in o.evidence), `${name} is decided and marks no input assumption (${why(o)})`);
  }
  for (const name of ['checked_kind', 'form_kind', 'module_shape', 'counter_value']) {
    const r = pair(name);
    ok(r.status === 'decided-equal' && r.rung === 'rewritten' && r.evidence.rewrites.length === 1 && r.evidence.rewrites[0].rule === 'end-iteration', `${name} decided by end-iteration (${why(r)})`);
    ok(assumes(r, STABLE_READS) && assumes(r, TYPED_FRESH), `${name} names stable member reads and the typed array fact (${why(r)})`);
    ok(JSON.stringify(r.evidence.inputAssumptions) === JSON.stringify([STABLE_READS]), `${name} marks stable member reads as its one input assumption (${JSON.stringify(r.evidence.inputAssumptions)})`);
  }
  ok(STABLE_READS.startsWith('stable member reads: '), 'the assumption is named in its own words');
  const back = run(fixture('checked_kind').reverse(), PAIRS.checked_kind);
  ok(back.status === 'decided-equal' && assumes(back, STABLE_READS), `checked_kind decided with the sides swapped (${why(back)})`);
}

// 2. refuses
for (const name of ['open_list', 'loose_count', 'write_between', 'call_between']) {
  const r = pair(name);
  ok(r.status === 'undecided', `${name} is not decided (${why(r)})`);
}
// a fresh typed array, then something done to it before the loop or inside it
const typed = (between, body, op) => `function keep(x) { return x; }\nexport function f(source) {\n  const out = new Uint32Array(source);\n${between}\n  for (let k = 0; k ${op} out.length; k++) {\n${body}\n  }\n  return out;\n}\n`;
const BODY = '    if (out[k] === 7) out[k] = 9;';
const both = (between, body = BODY) => [typed(between, body, '<'), typed(between, body, '<=')];
{
  const [p, c] = both('');
  ok(inline(p, c, 'f').status === 'decided-equal', 'control: a fresh typed array with nothing between is decided');
  const [ep, ec] = both('  keep(out);');
  ok(inline(ep, ec, 'f').status === 'undecided', 'a fresh array handed to a call before the loop is not decided (an own length could be defined)');
  const [bp, bc] = both('', '    if (out[k] === 7) keep(out);');
  ok(inline(bp, bc, 'f').status === 'undecided', 'a fresh array handed to a call inside the loop is not decided');
  const [lp, lc] = both('', '    if (out[k] === 7) out[k] = out.length;');
  ok(inline(lp, lc, 'f').status === 'decided-equal', 'control: its length read and a number key written inside the loop are decided');
  // a class of the module named like the constructor, whose construction hands back its argument (an input)
  const shadow = (t) => `class Uint32Array {\n  constructor(x) { return x; }\n}\n${t}`;
  ok(inline(shadow(p), shadow(c), 'f').status === 'undecided', 'a module class shadowing the typed array constructor is not decided');
  const [wp, wc] = both('  let j = 0;\n  j = \'f\';\n  const first = source[j];');
  ok(inline(wp, wc, 'f').status === 'undecided', 'a key written with a text (no number by construction) refuses the computed read on an open value');
  const [np, nc] = both('  let j = 0;\n  j += 1;\n  const first = source[j];');
  ok(inline(np, nc, 'f').status === 'decided-equal', 'control: a key stepped by a number keeps the computed read an index read');
}
// a `.constructor` value that flows (returned) is the class whose method changed, if the value is an instance of it
{
  const src = fs.readFileSync(fixture('module_shape')[0], 'utf8'), cand = fs.readFileSync(fixture('module_shape')[1], 'utf8');
  const flow = (t) => t.replace('return `${name}:${Kind.BYTES_PER_ELEMENT}`;', 'return Kind;');
  ok(flow(src) !== src, 'the flow variant changes the fixture');
  ok(inline(flow(src), flow(cand), 'Store.widen').status === 'undecided', 'a `.constructor` value returned is not decided');
  const print = (t) => t.replace('return `${name}:${Kind.BYTES_PER_ELEMENT}`;', 'return `${name}:${Kind.toString()}`;');
  ok(print(src) !== src && inline(print(src), print(cand), 'Store.widen').status === 'undecided', 'a `.constructor` value whose source is printed (toString) is not decided');
  const leak = (t) => t.replace('const options = NAMES.get(Kind);', 'const options = NAMES.get(Kind);\n    NAMES.forEach(console.log);');
  ok(inline(leak(src), leak(cand), 'Store.widen').status === 'undecided', 'a map whose entries are read out is no lookup map: not decided');
}

// 2b. (the lead's review of c3a947d583) pairs of the lane's own text, each unequal on an input (plain node driver,
// the lane's handoff), proved by c3a947d583 and refused now
const REVIEW = [
  ['shorthand_sink', 'widenMarks', 'a fresh array handed out through a shorthand property'],
  ['shorthand_key', 'Packer.pack', 'a key written through a shorthand destructuring'],
  ['shorthand_ctor', 'Store.pack', 'a `.constructor` const handed out through a shorthand property'],
  ['exported_map', 'Store.pack', 'a lookup map the module exports'],
  ['alias_sink', 'widenMarks', 'a fresh array aliased by a const and the alias handed out'],
  ['var_pick', 'widenMarks', 'a var read before its declaration runs'],
  ['proto_length', 'widenMarks', 'a member of a fresh array other than its length read'],
  ['class_text', 'Packer.pack', 'module code that reads the class text'],
];
for (const [name, unit, what] of REVIEW) { const r = run(fixture(name), unit); ok(r.status === 'undecided', `${name}: ${what} is not decided (${why(r)})`); }

// 2c. (the lead, 30 Nov: the real file's `shaderLocation: slot`) a counter in an object or array literal is written only
// when the literal is an assignment target; in a literal used as a value it is read
{
  const keyed = (stmt, op) => `function keep(x) { return x; }\nexport function f(source, o, xs) {\n  const out = new Uint32Array(source);\n  let j = 0;\n${stmt}\n  const first = source[j];\n  keep(first);\n  for (let k = 0; k ${op} out.length; k++) {\n    if (out[k] === 7) out[k] = 9;\n  }\n  return out;\n}\n`;
  const at = (stmt) => inline(keyed(stmt, '<'), keyed(stmt, '<='), 'f');
  for (const stmt of ['  keep({ at: j });', '  keep([j]);', '  keep({ j });', '  const box = { at: j, list: [j] };\n  keep(box);', '  o.at = { at: j };']) {
    const r = at(stmt);
    ok(r.status === 'decided-equal', `a counter as a value in a literal is read: ${stmt.trim()} (${why(r)})`);
  }
  for (const stmt of ['  ({ j } = o);', '  [j] = xs;', '  ({ a: j } = o);', '  for (j of xs) keep(j);', '  ({ a: [j] } = o);', '  ({ j = 1 } = o);', '  [j = 2] = xs;', '  ({ a: [j] = [] } = o);', '  ({ a: j = 2 } = o);']) {
    const r = at(stmt);
    ok(r.status === 'undecided', `a counter in an assignment pattern is written: ${stmt.trim()} (${why(r)})`);
  }
}

// 3. break rows
ok(pair('checked_kind', ['stable-member-reads']).status === 'undecided', 'break stable-member-reads: checked_kind falls back (not decided)');
ok(pair('fresh_typed', ['stable-member-reads']).status === 'decided-equal', 'break stable-member-reads: fresh_typed, which never needed it, stays decided');
ok(pair('checked_kind', ['number-key']).status === 'undecided', 'break number-key: the counter read on an open value refuses checked_kind');
ok(pair('checked_kind', ['constructor-inert']).status === 'undecided', 'break constructor-inert: the compared `.constructor` reads refuse checked_kind');
ok(pair('form_kind', ['constructor-inert']).status === 'decided-equal', 'break constructor-inert: form_kind, which reads no `.constructor`, stays decided');
ok(pair('fresh_typed', ['fresh-typed-end']).status === 'undecided', 'break fresh-typed-end: fresh_typed is not decided');
ok(run(fixture('class_text'), 'Packer.pack', ['class-reflect']).status === 'decided-equal', 'break class-reflect: the class text read by module code is (falsely) decided');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`stable-member-reads: ${checks} checks, 0 failed`);
