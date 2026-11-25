// Lane B input generation from a spec (spec.mjs), seeded. Boundary values come first, then random ones.
import { makeRng, namePromise, drawnSymbols } from './fake.mjs';
import { sampleRegex } from './regex-sample.mjs';
import { reshaper, familiesOn, familiesAt, applicableFamilies } from './repr.mjs';
import { fits } from './spec.mjs';
import { broken } from '../break.mjs'; // the one --break convention (A6; names in tests/break.mjs)
import { indexedDraw } from './index-member.mjs';
import { standInShape } from './declared.mjs';
import { isHole, recordsFor } from './fixtures.mjs';

// (lane w9ed, design/w9ed-stand-in-shape.md) lean's handle for a value of a type it reads no member of, in the shape the
// type or the unit's uses name (declared.mjs standInShape): a plain object, a function lean draws (`#fn`, as a declared
// function type's: the test passes a spy for it), or the handle as before
const standIn = (spec, env, path) => { const shape = standInShape(spec); return shape === 'function' ? env.fake(`${path}#fn`) : env.fake(path, null, shape); };

// (lane w9em, design/w9em-send-draws.md) the input's pool: the strings and symbols an input's arguments hold join it as
// they are drawn (at most POOL of each), and a later string or symbol leaf of the same input (a later argument, a key, a
// field, a value lean's world answers the unit: a receiver's map) takes one of them, one leaf in POOL_SHARE, so a
// `map.get(arg)`, a `set.has(arg)` or an `x.id === arg` meets the key it looks for. The choice is made on a stream of
// its own after the declared draw, so every other value of the input is the one drawn before. A world answer reads the
// pool its input's arguments made and adds nothing to it (it is drawn when the unit asks, in the unit's order; the pool
// is fixed before the call, so both sides and every order meet the same answers). LEAN_BREAK=w9em-input-pool: no pool
const POOL = 64, POOL_SHARE = 0.2;
// (lane hs-cov-newcode, design/hs-cov-newcode.md) a RegExp leaf (spec.mjs 'regexp'): the file's own patterns (spec.regexes)
// beside these, each with one of these flags: a match is found on some texts and missed on others, with no group, one,
// and a second one that may not take part (a unit reading `match[1]` or `match[2]`). No `g` or `y`: those hold `lastIndex`,
// state the pattern carries from one call to the next, so a renderer called twice on one input (React's double render,
// run.mjs) reads two answers from one pattern: an impurity of the input lean drew, not of the unit
const REGEXP_PATTERNS = ['(?:)', 'a', '.', '^$', 'lean', '(.)', '(.)(.)?'], REGEXP_FLAGS = ['', 'i'];
// a string leaf the unit hands to a parser (spec.mjs parsedLeaves: a member or a parameter read into `Date.parse`, `new
// Date`) takes one of the parser's strings after its declared draw: each of the parser's strings (spec.mjs DATE_STRINGS: a
// past, a future, an unparsable one) as often as the declared draw (absent, null, any word) is kept, one leaf in four
const PARSED_SHARE = 0.75;
// (lane hs-path-literals, design/hs-path-literals.md) a string leaf whose reads make it a path (spec.mjs pathLeaves: handed
// to Node's path module, compared with the root or the separator, tested for a leading or a trailing one) takes one of the
// path model's distinguished values (spec.mjs PATH_STRINGS) after its declared draw, one leaf in PATH_SHARE, on a stream
// of its own (every other leaf of the input is the one drawn before); the value joins the input's pool, so two path
// leaves of one input meet the same path (a root and a path under it) as often as the pool makes them meet.
// LEAN_BREAK=hs-path-literals: no such value
const PATH_SHARE = 0.5;
export const inputPool = () => ({ strings: [], symbols: [] });
// (lane hs-fixture-inputs, design/hs-fixture-inputs.md) the harvest of the package's tests and fixtures (fixtures.mjs): a
// record leaf whose fields a harvested record names takes that record's literal fields over its declared draw, one record
// in FIX_RECORD_SHARE; a primitive leaf of a field name the harvest holds takes one of its values, one in FIX_FIELD_SHARE;
// a test's call of the unit is an input of its own (applyCallTemplate, run.mjs). Each choice is made on a stream of its own
// after the declared draw, and a value joins only where the declared type admits it
const FIX_RECORD_SHARE = 0.3, FIX_FIELD_SHARE = 0.2;
const STR_EDGE = ['','a', 'abc', ' ', 'x y', '0', '-1', 'ÄÖü', '日本', 'a'.repeat(64), 'twelve-chars', 'Hello, World! 2024-01-31 10:30', 'abcdefghijklmnopqrstuvwxyz'.repeat(8), 'line one\nline two', 'null', 'undefined', '  padded  ', 'a,b,c', '/path/to/file.txt', 'user@example.com'];
const NUM_EDGE = [0, 1, -1, 2, 10, 100, -100, 0.5, 1e9, Number.MAX_SAFE_INTEGER];

// the walk: the generated inputs of a shaped spec (spec.mjs) that take its boundaries in order, every combination of
// them once. Its length is the product of the boundary sizes (the largest radix times its own size), never more than
// WALK inputs, half of the 60 the concept bench runs per mutant; after it every input is a free draw. The cap is a
// constant, so input i is the same whatever the number of inputs a run asks for (a replay that knows the seed draws it)
export const WALK = 30;
const walkLengths = new WeakMap();
export function walkLength(spec) {
  if (!spec || typeof spec !== 'object') return 0;
  if (walkLengths.has(spec)) return walkLengths.get(spec);
  let product = 1; const seen = new Set();
  const visit = (x, d = 0) => {
    if (!x || typeof x !== 'object' || d > 60 || seen.has(x)) return; seen.add(x);
    if (Array.isArray(x)) { x.forEach((y) => visit(y, d + 1)); return; }
    for (const key of ['boundary', 'lengths']) { const b = x[key]; if (b && Array.isArray(b.cmp) && b.cmp.length) product = Math.max(product, (b.radix ?? 1) * b.cmp.length); }
    for (const v of Object.values(x)) visit(v, d + 1);
  };
  visit([spec.params, spec.receiver, spec.defs]);
  const n = Math.min(product, WALK);
  walkLengths.set(spec, n);
  return n;
}
// the known phase: a spec whose parameters or record fields carry listed values (spec.mjs, the project's values file)
// draws them on its first generated inputs, before the walk. Input k of the phase gives every listed leaf its value
// k (each list cycles on its own), and the walk's digit k divided by the longest list, so every listed value meets every
// combination of the compared boundaries; the phase lasts the longest list times the walk length (at least one), never
// more than KNOWN inputs. After it, the walk and the free draws run as they would without the file. A spec without
// listed values has no phase, so its inputs are the ones it always drew
export const KNOWN = 30;
const knownWidths = new WeakMap();
export function knownWidth(spec) { // the longest list of listed values
  if (!spec || typeof spec !== 'object') return 0;
  if (knownWidths.has(spec)) return knownWidths.get(spec);
  let w = 0; const seen = new Set();
  const visit = (x, d = 0) => {
    if (!x || typeof x !== 'object' || d > 60 || seen.has(x)) return; seen.add(x);
    if (Array.isArray(x)) { x.forEach((y) => visit(y, d + 1)); return; }
    if (x.known && Array.isArray(x.known)) w = Math.max(w, x.known.length);
    for (const [k, v] of Object.entries(x)) if (k !== 'known') visit(v, d + 1);
  };
  visit([spec.params, spec.defs]);
  knownWidths.set(spec, w);
  return w;
}
export function knownLength(spec) { const w = knownWidth(spec); return w ? Math.min(w * Math.max(1, spec.shaped ? walkLength(spec) : 0), KNOWN) : 0; }
// whether generated input i of a spec is in its known phase (the inputs before `walkFrom` are enumerated heaps)
export const knownInput = (spec, i) => { const g = i - (spec.walkFrom ?? 0); return g >= 0 && g < knownLength(spec); };
// NaN and the two infinities are numbers (ECMA-262 6.1.6.1): a declared number admits them, and lane A's finite model
// leaves them out, so lane B draws them. Every SPECIAL-th generated input is a special-number input (the first one
// after the inputs that lean on 0, 1 and -1): in it the first number leaf, walked or drawn, is replaced by a special
// value, and every later one too (one time in two in every other special-number input), NaN, then Infinity, then
// -Infinity, turning from one special-number input to the next; the decisions use a stream of their own, so every
// other value of every input is the one drawn before. Negative zero is the fourth special value (6.1.6.1: a number
// of its own, told from zero by Object.is and by a division, design/signed-zero.md): the fourth special-number input
// (generated input 15) and every fourth after it start from it.
// INVARIANT (special slots). In an even special-number input (turns 0, 2, 4, ...) the value of a number leaf depends
// only on the turn and on its SLOT, the leaf's declared place with array and set indices erased (`in[3].k` and `in[0].k`
// are one slot): the n-th distinct slot met takes NUM_SPECIAL[(turn + n) % 4], never a value counted over the leaves
// drawn before it. So (1) siblings of one array hold the same special value at the same field, and a comparator over
// them reaches its later keys (NaN - NaN, Infinity - Infinity and -0 - -0 all tie); (2) every array of such an input
// holds two elements or more (a shorter draw is extended, its draw made first); (3) a slot that admits a number and an
// absent option (null or undefined in a union) alternates the two along its siblings, the absent one first on turns
// 0, 4, 8, ... and second on turns 2, 6, ..., so the absent value and the special one meet side by side in both orders:
// the two values a default (`x ?? Infinity`, `x ?? 0`) or a nulls-last comparator tells apart. Before it, a leaf's
// value was counted over every number leaf drawn before it in the input, so one more special value (merge 3d1bb1f2,
// -0) or one more leaf moved every later value, and a class of input that separated a unit could vanish
// (special_numbers order, lost at 3d1bb1f2). Odd special-number inputs keep that count, so siblings holding two
// different specials (Infinity beside -Infinity) and a special beside a finite value stay reached
export const SPECIAL = 4;
const NUM_SPECIAL = [NaN, Infinity, -Infinity, -0];
// whether a spec admits a number of any value: a number, or a union with a number option (a literal type does not)
const admitsNumber = (spec) => !!spec && (spec.kind === 'number' || (spec.kind === 'union' && spec.options.some((o) => o && o.kind === 'number')));
// the representation tier (repr.mjs): every REACH-th generated input from the second period on, outside the known phase,
// is turn j of the tier, whose families reshape the values the declared draw made (records, dictionaries, arrays, input
// promises, values of an unread type, string parameters); the two turns before it in each period are the plain draw and
// the special-number input stays the last one, so the inputs that lean on 0, 1 and -1 and the first walk keep their place
export const REACH = 4;
export function reachTurn(spec, i) {
  const g = i - (spec.walkFrom ?? 0);
  if (g < REACH + 1 || g % REACH !== 1 || knownInput(spec, i)) return null;
  return (g - REACH - 1) / REACH;
}
// the changed-path tier (spec.mjs changedTargets): for a unit whose two versions differ in a comparison or a condition,
// the generated input two after each period start (outside the known phase) is turn t of the tier: every target leaf
// takes value t of its list (a constant of a changed comparison and its neighbours, cycling), or a copy of the other
// parameter path it is compared with, plus 0, 1 or -1; a `.length` target cuts or extends its string or array to that
// length. Every other leaf keeps its declared draw
export function changedTurn(spec, i) {
  if (!spec.changed || !spec.changed.length || process.env.LEAN_CHANGED === 'off') return null; // LEAN_CHANGED=off switches the tier off
  const g = i - (spec.walkFrom ?? 0);
  if (g < 2 || g % REACH !== 2 || knownInput(spec, i)) return null;
  return (g - 2) / REACH;
}
// the full-world tier (fake.mjs enterWorld, design/world-reach.md): every WORLD-th generated input from the WORLD/2-th on,
// outside the known phase, is turn w of the tier, an input whose world answers every read with a handle (no dead value
// along a chain of reads), holds the caller's key in a field of that name, and reads a handle as a list of 1, 2 or 3
// elements by turn. The parameters are drawn as on every other input; LEAN_WORLD=off switches the tier off
export const WORLD = 8;
export function worldTurn(spec, i) {
  if (process.env.LEAN_WORLD === 'off') return null;
  const g = i - (spec.walkFrom ?? 0);
  if (g < WORLD / 2 || g % WORLD !== WORLD / 2 || knownInput(spec, i)) return null;
  return (g - WORLD / 2) / WORLD;
}
const isUndefTag = (v) => !!v && typeof v === 'object' && v.t === 'undefined';
function reachChanged(args, targets, t, defs = {}) {
  const locate = (at) => { // the holder of a target's leaf and its key, or null when a container on the way is absent
    let holder = args, key = at.param;
    for (const name of at.chain) { const o = holder[key]; if (o === null || typeof o !== 'object' || o.__isFake || Array.isArray(o) && !/^\d+$/.test(name)) return null; holder = o; key = name; }
    return { holder, key };
  };
  const read = (at) => { const l = locate(at); if (!l) return undefined; const v = l.holder[l.key]; return at.length ? (typeof v === 'string' || Array.isArray(v) ? v.length : undefined) : v; };
  const write = (at, v) => {
    const l = locate(at); if (!l) return;
    try {
      if (!at.length) { l.holder[l.key] = isUndefTag(v) ? undefined : v; return; }
      const cur = l.holder[l.key]; if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v > 4096) return;
      if (typeof cur === 'string') l.holder[l.key] = (cur + 'x'.repeat(v)).slice(0, v);
      else if (Array.isArray(cur) && v <= 256) { if (v <= cur.length) cur.length = v; else if (cur.length) while (cur.length < v) cur.push(cur[cur.length - 1]); }
    } catch { /* a leaf the draw made read-only stays as drawn */ }
  };
  for (const tg of targets) if (tg.values && tg.values.length) write(tg.at, tg.values[t % tg.values.length]);
  const admitted = (tg, v) => tg.at.length || !tg.leaf || fits(tg.leaf, v, defs); // a copied value only where the target's declared type admits it
  for (const tg of targets) if (tg.from) { const v = read(tg.from), d = tg.deltas[t % tg.deltas.length]; const x = typeof v === 'number' ? v + d : d === 0 ? v : undefined; if (x !== undefined && admitted(tg, x)) write(tg.at, x); }
}
// a spec that admits any string: a string, or a union with a string option (a literal type admits its members only)
const admitsAnyString = (s) => !!s && (s.kind === 'string' || (s.kind === 'union' && s.options.some((o) => o && o.kind === 'string')));
// the families of input i: null outside the tier, else the families its turn holds among those switched on and admitted
export function reachFamilies(spec, i) {
  const j = reachTurn(spec, i); if (j === null) return null;
  const admitted = applicableFamilies(spec), on = familiesOn().filter((f) => admitted.includes(f));
  return familiesAt(j, on);
}

export function generator(seed, defs = {}, literals = [], startEdge = 0, strings = [], regexes = [], walk = null, special = null, walkLen = WALK, known = null, reach = null, input = null) {
  const rng = makeRng(seed); // `reach`: the reshaper of a representation input (repr.mjs), else null
  // (lane w9em) `input`: { pool (inputPool), grows (an argument's draw: its strings and symbols join the pool), parsed
  // (spec.mjs parsedLeaves) }, else null; its choices use a stream of their own
  const ipool = input?.pool && !broken('w9em-input-pool') ? input.pool : null, parsed = input?.parsed && !broken('w9em-parsed-leaves') ? input.parsed : null;
  const prng = ipool || parsed ? makeRng((seed ^ 0x3c6ef372) >>> 0) : null;
  const pooled = (kind, v) => { // the value a leaf of a pooled kind holds: one of the pool's, or its own draw, which joins the pool
    const xs = ipool?.[kind]; if (!xs) return v;
    if (xs.length && prng() < POOL_SHARE) return xs[Math.floor(prng() * xs.length)];
    if (input.grows && xs.length < POOL && !xs.includes(v)) xs.push(v);
    return v;
  };
  const fx = input?.fixtures ?? null, frng = fx ? makeRng((seed ^ 0x1b873593) >>> 0) : null;
  const fieldOf = (path) => { const m = path.match(/\.([A-Za-z_$][\w$-]*)$/); return m ? m[1] : null; };
  // a harvested value of the leaf's field name the declared type admits, or undefined
  const fixField = (spec, path) => { if (!fx) return undefined; const k = fieldOf(path); const xs = k && Object.hasOwn(fx.fields, k) ? fx.fields[k].filter((x) => fits(spec, x, defs, 0, true)) : []; return xs.length && frng() < FIX_FIELD_SHARE ? xs[Math.floor(frng() * xs.length)] : undefined; };
  const paths = input?.paths && !broken('hs-path-literals') ? input.paths : null, arng = paths ? makeRng((seed ^ 0x6a09e667) >>> 0) : null;
  const pathAt = (path) => { if (!paths) return false; const m = path.match(/\.([A-Za-z_$][\w$]*)$/); if (m) return paths.keys.includes(m[1]); const a = path.match(/^arg(\d+)$/); return !!a && paths.params.includes(Number(a[1])); };
  const pathString = (path) => (pathAt(path) && arng() < PATH_SHARE ? paths.strings[Math.floor(arng() * paths.strings.length)] : undefined);
  const parsedAt = (path) => { if (!parsed) return false; const m = path.match(/\.([A-Za-z_$][\w$]*)$/); if (m) return parsed.keys.includes(m[1]); const a = path.match(/^arg(\d+)$/); return !!a && parsed.params.includes(Number(a[1])); };
  // a listed value of a leaf in the known phase (`known` the phase index, inputsFor): a fresh copy, so neither side's call
  // writes into the other's input; undefined outside the phase or for a leaf with no list
  const listed = (holder) => (known != null && holder && Array.isArray(holder.known) && holder.known.length ? structuredClone(holder.known[known % holder.known.length]) : undefined);
  const isListed = (holder) => known != null && !!holder && Array.isArray(holder.known) && holder.known.length > 0;
  // a special-number input (`special` its turn: 0 for the first one, 1 for the next, ...): its own stream decides
  const srng = special != null ? makeRng((seed ^ 0x2545f491) >>> 0) : null;
  let replaced = 0; // number leaves of this input made special so far (in an even one: distinct slots met so far)
  const tie = special != null && special % 2 === 0; // an even special-number input: the special-slots invariant (header)
  const slotValues = new Map(); // slot -> its special value, in an even special-number input
  const slotOf = (path) => path.replace(/\[\d+\]/g, '[]').replace(/\{\d+\}/g, '{}');
  const specialOf = (spec, x, path = 'in', untyped = false) => { // untyped: an opaque leaf (any, unknown), x undefined; undefined back means it keeps its draw
    if (!srng || (!untyped && (typeof x !== 'number' || !admitsNumber(spec)))) return x;
    if (tie) { const k = slotOf(path); if (!slotValues.has(k)) slotValues.set(k, NUM_SPECIAL[(special + replaced++) % NUM_SPECIAL.length]); return slotValues.get(k); }
    if (replaced > 0 && special % 2 === 1 && srng() < 0.5) return x; // every other special-number input keeps some later leaves finite
    return NUM_SPECIAL[(special + replaced++) % NUM_SPECIAL.length];
  };
  // the sibling index of a leaf (its innermost array index), or -1 outside an array
  const siblingOf = (path) => { const m = path.match(/\[(\d+)\][^[]*$/); return m ? Number(m[1]) : -1; };
  const isAbsent = (o) => !!o && (o.kind === 'null' || o.kind === 'undefined');
  // a shaped spec's boundaries: in the walk (`walk` set by inputsFor) each boundary takes its digit of the walk index,
  // the first boundary turning fastest; after it, a boundary value is mixed in at random. The declared draw is made
  // first in every case and the boundary decisions use their own stream, so the declared draws of every other leaf
  // are the ones an unshaped spec makes
  const brng = makeRng((seed ^ 0x5bd1e995) >>> 0);
  const walking = walk != null && walk >= 0 && walk < WALK; // inputsFor ends the walk earlier, at walkLength(spec)
  const spool = [...strings];
  for (const re of regexes) { const xs = sampleRegex(re, rng, 2); if (xs) spool.push(...xs); } // strings that match the unit's own patterns // string literals of the unit: a comparison against a constant should go both ways
  let edge = startEdge; // the i-th generated input leans on the i-th boundary value: the caller passes i, so the first
  // inputs of a run walk the boundary list instead of every run starting at its first value
  let leafIx = 0; // each leaf of one input leans on a different boundary, and the same leaf walks the list across inputs
  const pool = [...NUM_EDGE, ...literals]; // numbers already seen join the pool, so fields coincide
  function number() {
    const u = rng();
    if (u < 0.35 && pool.length) return pool[Math.floor(rng() * pool.length)];
    const v = pick(NUM_EDGE, () => Math.floor(rng() * 2000) - 1000);
    if (pool.length < 64) pool.push(v, v + 1, v - 1);
    return v;
  }
  const materialize = (x, v, env, path) => (x && typeof x === 'object' ? (x.t === 'undefined' ? undefined : x.t === 'object' ? {} : x.t === 'array' ? [] : x.t === 'fn' ? (env ? env.fake(`${path}#fn`) : () => undefined) : v) : x);
  const choose = (b) => { // an index into b.cmp, or -1
    if (!b || !b.cmp || !b.cmp.length) return -1;
    if (walking) {
      const q = Math.floor(walk / (b.radix ?? 1)), starved = (b.radix ?? 1) >= walkLen; // starved: a digit the walk's cap never turns (its radix is past the walk's length)
      if (starved && b.rank === 1 && q === 0) return -1;
      // (lane w9dm, design/w9dm-walk-starved.md) a starved compared boundary cycles its values across the walk, skewed by
      // one each period so it meets different partners, instead of holding its first value on every walk input (the
      // walk enumerates the product of the sizes, so every boundary past the cap never moved: a late parameter's
      // comparison was never met). LEAN_BREAK=w9dm-walk-starved: the first value on every walk input, as before
      if (starved && !broken('w9dm-walk-starved')) return (walk + Math.floor(walk / b.cmp.length)) % b.cmp.length;
      return q % b.cmp.length;
    } // a truthiness-only leaf whose digit never turns within the walk mixes its falsy values in at random
    return brng() < 0.3 ? Math.floor(brng() * b.cmp.length) : -1;
  };
  // the declared-draw digit of a truthiness-only leaf is the truthy side of its test (its other digits are the falsy
  // values): a falsy draw there becomes a truthy value of a primitive option, chosen on the boundary stream
  const isDraw = (x) => !!x && typeof x === 'object' && x.t === 'draw';
  function truthyOf(spec, v) {
    if (v || !spec) return v;
    for (const o of spec.kind === 'union' ? spec.options : [spec]) {
      if (!o) continue;
      if (o.kind === 'boolean') return true;
      if (o.kind === 'number') { const xs = pool.filter((x) => x); return xs[Math.floor(brng() * xs.length)]; }
      if (o.kind === 'string') { const xs = [...spool, ...STR_EDGE].filter((x) => x.trim()); return xs[Math.floor(brng() * xs.length)]; }
      if (o.kind === 'literal') { const xs = o.values.filter((x) => x); if (xs.length) return xs[Math.floor(brng() * xs.length)]; }
    }
    return v;
  }
  let membersRead = false; // inside a union whose options the unit's reads shaped (an array, a record): the opaque option stands for that reader, not for a value it only converts
  function gen(spec, depth = 0, env = null, path = 'in', leaf = false) {
    let v = genBoundary(spec, depth, env, path, leaf);
    if (fx && (v === null || v === undefined || typeof v !== 'object') && typeof v !== 'function') { const x = fixField(spec, path); if (x !== undefined) v = x; } // (lane hs-fixture-inputs) a field name's harvested value
    // (lane w9em) a parsed leaf of a union that admits a string (`expiredAt?: string | null`) holds the parser's string
    // in its share whatever option the draw took (a string option takes it in its own case, below)
    if (parsed && typeof v !== 'string' && spec?.kind === 'union' && admitsAnyString(spec) && parsedAt(path) && prng() < PARSED_SHARE) return parsed.strings[Math.floor(prng() * parsed.strings.length)];
    if (paths && typeof v !== 'string' && spec?.kind === 'union' && admitsAnyString(spec)) { const x = pathString(path); if (x !== undefined) return pooled('strings', x); } // (lane hs-path-literals) a path leaf of a union that admits a string
    return v;
  }
  function genBoundary(spec, depth = 0, env = null, path = 'in', leaf = false) {
    const v = gen0(spec, depth, env, path, leaf);
    const b = spec && spec.boundary; if (!b) return spec && spec.kind === 'number' ? specialOf(spec, v, path) : v;
    const c = choose(b); if (c >= 0) { const x = materialize(b.cmp[c], v, env, path); if (walking && b.rank === 1 && isDraw(b.cmp[c])) return truthyOf(spec, x); if (typeof x === 'number' && pool.length < 64) pool.push(x); return typeof b.cmp[c] === 'number' ? specialOf(spec, x, path) : x; } // a compared number the input holds joins the pool, as a drawn one does; it may be NaN or infinite in a special-number input
    if (b.falsy && b.falsy.length && brng() < (walking ? 0.5 : 0.25)) return materialize(b.falsy[Math.floor(brng() * b.falsy.length)], v, env, path);
    return spec.kind === 'number' ? specialOf(spec, v, path) : v;
  }
  function gen0(spec, depth = 0, env = null, path = 'in', leaf = false) {
    if (!spec || depth > 8) return env ? env.fake(path) : null;
    switch (spec.kind) {
      case 'promise': { const value = gen(spec.of, depth + 1, env, path); return namePromise(env, reach && reach.on.has('thenable') ? reach.thenable(value) : reach && reach.on.has('settlement-order') ? reach.settleLater(value, reach.turn ?? 0) : Promise.resolve(value), path, { value }); } // an input promise is named by its position; on a representation input, a thenable settling to the same value, or a promise the caller settles later in the turn's order
      case 'number': return number();
      case 'string': {
        const v = spool.length && rng() < 0.3 ? spool[Math.floor(rng() * spool.length)] : pick(STR_EDGE, () => `v${Math.floor(rng() * 1e6).toString(36)}`);
        if (parsedAt(path) && prng() < PARSED_SHARE) return parsed.strings[Math.floor(prng() * parsed.strings.length)]; // (lane w9em) a string the unit parses
        if (paths) { const x = pathString(path); if (x !== undefined) return pooled('strings', x); } // (lane hs-path-literals) a path the unit reads as one
        return pooled('strings', v); // (lane w9em) the input's pool
      }
      case 'boolean': return rng() < 0.5;
      case 'bigint': return BigInt(Math.floor(rng() * 1000));
      // a symbol (spec.mjs symbolSpec): a unique symbol is the constant the side's module exports (env.exports, set
      // before the draw; a fake without it); any other a fresh Symbol('lean') or the registered Symbol.for of a drawn string
      case 'symbol': { if (spec.unique) { const v = env?.exports?.[spec.unique]; return typeof v === 'symbol' ? v : env ? env.fake(path) : null; } const s = rng() < 0.5 ? Symbol('lean') : Symbol.for(gen({ kind: 'string' }, depth + 1, env, `${path}.description`)); if (Symbol.keyFor(s) === undefined && !broken('w9em-drawn-symbols')) drawnSymbols.set(s, path); return pooled('symbols', s); } // (lane w9em) a fresh symbol is known by where it was drawn (fake.mjs render: a test declares it); one of the input's pool may stand in its place
      case 'null': return null;
      case 'undefined': return undefined;
      case 'literal': return spec.values[Math.floor(rng() * spec.values.length)];
      case 'array': { let n = leaf ? 0 : pick([0, 1, 2, 3, 5], () => Math.floor(rng() * 6)); const c = choose(spec.lengths); if (c >= 0) n = spec.lengths.cmp[c]; if (tie && !leaf && n < 2) n = 2; const xs = Array.from({ length: n }, (_, i) => gen(spec.of, depth + 1, env, `${path}[${i}]`, leaf)); return reach ? reach.array(xs) : xs; } // an even special-number input holds two siblings or more (special slots, header), the length drawn first
      case 'async-iterable': {
        const values = gen({ kind: 'array', of: spec.of }, depth + 1, env, path, leaf);
        return { [Symbol.asyncIterator]() {
          env?.record('call', `${path}.asyncIterator`, []);
          let i = 0;
          return {
            async next() { env?.record('call', `${path}.next`, []); return i < values.length ? { done: false, value: values[i++] } : { done: true, value: undefined }; },
            async return() { env?.record('call', `${path}.return`, []); i = values.length; return { done: true, value: undefined }; },
          };
        } };
      }
      case 'tuple': return spec.items.map((s, i) => gen(s, depth + 1, env, `${path}[${i}]`));
      case 'set': return new Set(Array.from({ length: Math.floor(rng() * 4) }, (_, i) => gen(spec.of, depth + 1, env, `${path}{${i}}`)));
      case 'map': return new Map(Array.from({ length: Math.floor(rng() * 4) }, (_, i) => [gen(spec.key, depth + 1, env, `${path}<k${i}>`), gen(spec.value, depth + 1, env, `${path}<v${i}>`)]));
      case 'dict': { const indexed = indexedDraw(spec, seed); if (indexed) return reach ? reach.dict(indexed) : indexed; const o = {}; if (spec.keys?.length && !broken('w9cl-dict-keys')) { const ks = spec.keys; for (let i = 0, n = 1 + Math.floor(rng() * 3); i < n; i++) { const k = ks[Math.floor(rng() * ks.length)]; if (!Object.hasOwn(o, k)) o[k] = gen(spec.byKey && Object.hasOwn(spec.byKey, k) ? spec.byKey[k] : spec.value, depth + 1, env, `${path}.k${i}`); } return reach ? reach.dict(o) : o; } for (let i = 0, n = Math.floor(rng() * 4); i < n; i++) o[`k${i}`] = gen(spec.value, depth + 1, env, `${path}.k${i}`); return reach ? reach.dict(o) : o; } // (lane w9cl) a dictionary a proposal keys (exec/proposed.mjs for-in): one to three of the keys the unit's loop tests, each with the value its test's branch reads (byKey) or the dictionary's own, LEAN_BREAK=w9cl-dict-keys: k0, k1, ... as any other
      // a record: a field leading to a compared leaf stays present while walking, unless the unit tests its key with `in`
      case 'record': { const o = {}; for (const [k, f] of Object.entries(spec.fields)) { if (f.optional && rng() < 0.3 && !((spec.refined || f.shaped) && walking && !f.presence) && !isListed(f)) continue; o[k] = gen(f.optional && f.spec.kind === 'union' ? present(f.spec) : f.spec, depth + 1, env, `${path}.${k}`, leaf); if (isListed(f)) o[k] = listed(f); } if (fx) overlayRecord(spec, o); return reach ? reach.record(o, spec) : o; } // a listed field holds its listed value in the known phase (its declared draw made first)
      case 'union': { const j = Math.floor(rng() * spec.options.length); let o = spec.options[spec.prefer != null && walking && brng() >= 1 / 3 ? spec.prefer : j]; const k = tie ? siblingOf(path) : -1; if (k >= 0 && spec.options.some(isAbsent) && spec.options.some((x) => x && x.kind === 'number')) o = (k % 2 === 0) === (special % 4 === 0) ? spec.options.find(isAbsent) : spec.options.find((x) => x && x.kind === 'number'); const read = spec.options.some((x) => x && ['array', 'record', 'dict', 'function', 'service', 'ref'].includes(x.kind)); const was = membersRead; if (read) membersRead = true; try { return gen(o, depth + 1, env, path); } finally { membersRead = was; } } // while walking, the option leading to a compared leaf two times in three; the declared draw stays reachable // an even special-number input: a sibling's absent option beside another's special number (special slots, header), the option drawn first
      case 'ref': return defs[spec.key] ? gen(defs[spec.key], depth + 1, env, path, leaf || depth >= 3) : (env ? env.fake(path) : null); // a recursive shape unfolds to depth 3, then ends in leaves (empty lists, no deeper refs)
      case 'date': return new Date(1700000000000 + Math.floor(rng() * 1e9));
      case 'regexp': { const ps = [...regexes, ...REGEXP_PATTERNS]; return new RegExp(ps[Math.floor(rng() * ps.length)], REGEXP_FLAGS[Math.floor(rng() * REGEXP_FLAGS.length)]); } // (lane hs-cov-newcode) one of the file's own patterns or one that matches every text, none, one letter or any character
      // an Error whose `cause` is another Error, `chain` links at most: the links a unit walks through `.cause`; the last
      // link has no cause (the option bag is omitted, so `'cause' in e` is false there)
      case 'error': { const n = pick([0, 1, 2, 3, spec.chain ?? 6], () => Math.floor(rng() * ((spec.chain ?? 6) + 1))); let e; for (let i = n; i >= 0; i--) { const m = gen({ kind: 'string' }, depth + 1, env, `${path}.cause${i}.message`); e = e === undefined ? new Error(m) : new Error(m, { cause: e }); } return e; }
      case 'function': return env ? env.fake(`${path}#fn`, spec.returns ? { kind: 'method', returns: spec.returns } : null) : () => undefined;
      case 'service': return env ? (env.argPool?.length && rng() < 0.5 ? env.argPool[Math.floor(rng() * env.argPool.length)] : env.fake(path, spec, standInShape(spec))) : {}; // a handle: often one the unit was handed, so a lookup keyed by an argument can hit; (lane w9ed) an object, as a value of an interface is (declared.mjs standInShape)
      case 'class': return env ? env.fake(path, spec) : function () {};
      case 'tparam': { const pool = [0, 1, 2, 'a', 'b', '', true, false, 7]; const x = pool[Math.floor(rng() * pool.length)]; return reach && reach.on.has('coercion-hooks') ? reach.coercible() : x; }
      // a special-number input: an opaque leaf (any, unknown) whose members the unit does not read takes its slot's special
      // value, as a number leaf does: any and unknown admit NaN and -0, which equality tells apart (design/gen-walk.md)
      case 'opaque': default: { if (spec?.kind === 'opaque' && !membersRead && !leaf) { const sp = specialOf(spec, undefined, path, true); if (sp !== undefined) return sp; } const x = env ? (env.argPool?.length && rng() < 0.5 ? env.argPool[Math.floor(rng() * env.argPool.length)] : standIn(spec, env, path)) : {}; return reach && reach.on.has('coercion-hooks') && (spec?.kind === 'opaque') && !membersRead ? reach.coercible() : x; } // a value of an unread type converts itself on a representation input, its declared draw made first; one whose members or elements the unit reads (a union the reads shaped, usage.mjs) keeps its fake
    }
  }
  // (lane hs-fixture-inputs) a harvested record the spec's fields name, its literal fields laid over the drawn ones where
  // each field's declared type admits the value
  function overlayRecord(spec, o) {
    const rs = recordsFor(fx, spec); if (!rs.length || frng() >= FIX_RECORD_SHARE) return;
    const r = rs[Math.floor(frng() * rs.length)];
    for (const [k, x] of Object.entries(r.value)) if (fits(spec.fields[k].spec, x, defs, 0, true)) o[k] = structuredClone(x);
  }
  // nullable optional fields draw both absent tags as well as omission
  function present(u) { if (u.options.some((o) => o.kind === 'null')) return u; const opts = u.options.filter((o) => o.kind !== 'undefined'); const r = opts.length && opts.length < u.options.length ? (opts.length === 1 ? opts[0] : { kind: 'union', options: opts }) : u; return r !== u && u.boundary ? { ...r, boundary: u.boundary } : r; } // a shaped union keeps its boundary
  function pick(edges, random) {
    if (rng() < 0.6) return edges[(edge + leafIx++) % edges.length];
    return random();
  }
  return { gen, rng, listed, isListed, frng };
}

// the i-th input set for a unit: a list of argument values; each call gets a fresh generator seeded by (seed, i)
// `prefix` (lane w9bj): the path of each drawn argument's fakes, `arg<k>` by default; a constructor's arguments drawn beside a
// method's are `ctor<k>` (new-unit.mjs memberCall), so the requests of each are told apart
export function inputsFor(spec, seed, i, env, prefix = 'arg') {
  // a shaped spec walks its boundaries from its first generated input (`walkFrom`: the inputs before it are enumerated
  // heaps) for walkLength(spec) inputs, every combination of its boundaries once; the inputs after it are free draws
  // with listed values (knownLength) the known phase comes first and the walk after it (knownWidth: the walk's digit under
  // the listed values' digit); without them the phase is empty and nothing moves
  const generated = i - (spec.walkFrom ?? 0); // the index among the generated inputs (the enumerated heaps come first)
  const K = knownLength(spec), known = generated >= 0 && generated < K ? generated : null;
  const walk = known != null ? (spec.shaped && walkLength(spec) ? Math.floor(known / knownWidth(spec)) : null) : spec.shaped && generated >= K && generated - K < walkLength(spec) ? generated - K : null;
  const fams = reachFamilies(spec, i); // a representation input: the families of its turn reshape what the declared draw made
  const shaper = fams && fams.length ? Object.assign(reshaper(fams, seed * 1000003 + i, spec.strings ?? []), { turn: reachTurn(spec, i) }) : null;
  if (shaper && env && shaper.on.has('timer-order')) env.timerPerm = 1 + (reachTurn(spec, i) % 5); // the timers due at one instant fire in a legal order other than arm order (run.mjs observe and runTimers)
  // (lane w9em) the input's pool: the draw's own (so a draw is the same whatever the environment drew before: program.mjs
  // draws one input twice in one environment), joined after it to the environment's, whose world answers read it (fake.mjs
  // typed): a constructor's arguments and the member's. `next` (run.mjs nextInputs) is the next input's draw and joins nothing
  const pool = inputPool();
  const g = generator(seed * 1000003 + i, spec.defs ?? {}, spec.literals ?? [], i, spec.strings ?? [], spec.regexes ?? [], walk, generated >= 0 && generated % SPECIAL === SPECIAL - 1 ? Math.floor(generated / SPECIAL) : null, walkLength(spec), known, shaper, { pool, grows: true, parsed: spec.parsed ?? null, paths: spec.paths ?? null, fixtures: spec.fixtures ?? null });
  const args = spec.params.map((p, k) => { const v = p.optional && g.rng() < 0.3 ? undefined : g.gen(p.spec, 0, env, `${prefix}${k}`); return g.isListed(p) ? g.listed(p) : v; }); // a listed parameter takes its listed value in the known phase, its declared draw made first
  if (shaper && shaper.on.has('proto-name-key')) spec.params.forEach((p, k) => { if (p.inputKey && typeof args[k] === 'string' && admitsAnyString(p.spec)) args[k] = shaper.keyString(args[k]); }); // a key into an object the caller passes names an Object.prototype member, its declared draw made first; a key of a literal type keeps its member
  const t = changedTurn(spec, i); if (t !== null) reachChanged(args, spec.changed, t, spec.defs ?? {}); // a changed-path input: the changed comparisons' targets after the declared draw
  if (env && prefix !== 'next') { const to = (env.inputPool ??= inputPool()); for (const k of ['strings', 'symbols']) for (const x of pool[k]) if (to[k].length < POOL && !to[k].includes(x)) to[k].push(x); }
  // (lane hs-writer-meets, design/hs-writer-meets.md) the own keys of the input's plain objects (to depth 3, at most POOL):
  // a world answer the unit looks a key up with meets one of them on the test writer's draws (fake.mjs answer)
  if (env && prefix !== 'next' && !broken('hs-writer-meets')) { const ks = (env.inputKeys ??= []), seen = new Set(); const w = (v, d) => { if (!v || typeof v !== 'object' || d > 3 || seen.has(v) || v.__isFake) return; seen.add(v); if (Array.isArray(v)) { for (const x of v) w(x, d + 1); return; } const pr = Object.getPrototypeOf(v); if (pr !== Object.prototype && pr !== null) return; for (const k of Object.keys(v)) { if (ks.length < POOL && !ks.includes(k)) ks.push(k); w(v[k], d + 1); } }; for (const a of args) w(a, 0); }
  return omitTrailing(args, spec.params, i);
}
// (lane hs-fixture-inputs) a call template (fixtures.mjs: the arguments of a test's call of the unit) laid over a draw
// (run.mjs: a template input): each literal argument the parameter's declared type admits replaces the draw; an object
// literal with keys the test computes lays its literal keys over the drawn object (a fresh one when the draw is absent)
// and gives each computed key a value the harvest holds for that field name (`rng` chooses); the object replaces the
// draw where the declared type admits it. A computed argument (a hole) keeps its draw
export function applyCallTemplate(args, spec, t, rng) {
  const fx = spec.fixtures, defs = spec.defs ?? {};
  while (args.length < Math.min(t.length, spec.params.length)) args.push(undefined); // an omitted optional parameter the test passes
  t.forEach((form, k) => {
    const p = spec.params[k]; if (!p || p.rest || isHole(form)) return;
    if (form && typeof form === 'object' && !Array.isArray(form) && Object.hasOwn(form, '$object')) {
      const cur = args[k], o = cur && typeof cur === 'object' && !Array.isArray(cur) && !cur.__isFake && Object.getPrototypeOf(cur) === Object.prototype ? { ...cur } : {};
      for (const [key, x] of Object.entries(form.$object)) o[key] = structuredClone(x);
      for (const key of form.$holes) { if (o[key] !== undefined) continue; const xs = fx && Object.hasOwn(fx.fields, key) ? fx.fields[key] : []; if (xs.length) o[key] = xs[Math.floor(rng() * xs.length)]; }
      if (fits(p.spec, o, defs, 0, true)) args[k] = o;
      return;
    }
    if (fits(p.spec, form, defs, 0, true)) args[k] = structuredClone(form);
  });
  return args;
}
// an optional parameter drawn absent at the end of the list is left out of the call on every other input (odd i), so
// `arguments.length` is shorter there, and passed as an explicit undefined on the rest (its own boundary: a default
// applies both ways, the length differs). The choice is by the input's index, no draw: the values every other input
// draws are unchanged (design/w9af-omitted-args.md). LEAN_BREAK=w9af-omitted-args: always passed
export function omitTrailing(args, params, i) {
  if (i % 2 === 0 || broken('w9af-omitted-args')) return args;
  let k = args.length;
  while (k > 0 && params[k - 1] && params[k - 1].optional && !params[k - 1].rest && args[k - 1] === undefined) k--;
  if (k < args.length) args.length = k;
  return args;
}

// Heap layer, stage 1: the i-th input set may alias. Positions of one declared shape (an argument, a record field, an
// array element, to depth 3) are grouped; a seeded draw makes some later positions the SAME object as an earlier one,
// and a record whose shape names its own definition may point at itself. The draw depends on (seed, i) and on the
// shapes only, so both sides receive the same sharing; fakes and primitives are never aliased.
export function aliasInputs(args, spec, seed, i) {
  const rng = makeRng(seed * 31337 + i * 101 + 7);
  const force = (reachFamilies(spec, i) ?? []).includes('shared-reference'); // a representation input of the shared-reference family: every sharing the shapes allow, and links across shapes
  if (rng() < 0.4 && !force) return args; // most inputs stay unshared, so a behaviour that needs no aliasing is exercised too
  const defs = spec.defs ?? {};
  const resolve = (s, d = 0) => (s && s.kind === 'ref' && defs[s.key] && d < 4 ? resolve(defs[s.key], d + 1) : s);
  const shapeKey = (s) => { const r = resolve(s); return r ? JSON.stringify({ kind: r.kind, of: r.of ? shapeKey(r.of) : undefined, fields: r.fields ? Object.keys(r.fields).sort() : undefined, key: s && s.kind === 'ref' ? s.key : undefined }) : null; };
  const isObj = (v) => v !== null && typeof v === 'object' && !v.__isFake && !(v instanceof Date) && !(v instanceof RegExp) && !(v instanceof Map) && !(v instanceof Set) && typeof v.then !== 'function';
  // a write of a position: a field a representation input holds behind a getter keeps a getter, now of the shared object
  const put = (holder, key, x) => { const d = Object.getOwnPropertyDescriptor(holder, key); if (d && !Object.hasOwn(d, 'value')) Object.defineProperty(holder, key, { get: () => x, enumerable: d.enumerable, configurable: true }); else holder[key] = x; };
  const positions = []; // {get, set, shape, self: the record's own shape key when it is a record}
  const visit = (holder, key, s, depth) => {
    const v = holder[key]; if (!isObj(v) || depth > 3) return;
    const r = resolve(s); if (!r) return;
    positions.push({ get: () => holder[key], set: (x) => { put(holder, key, x); }, shape: shapeKey(s), refKey: s && s.kind === 'ref' ? s.key : null });
    if (r.kind === 'record' && r.fields) for (const [k, f] of Object.entries(r.fields)) if (Object.hasOwn(v, k)) visit(v, k, f.spec ?? f, depth + 1);
    else if (r.kind === 'array' && Array.isArray(v)) for (let j = 0; j < v.length; j++) visit(v, j, r.of, depth + 1);
    else if (r.kind === 'tuple' && Array.isArray(v)) for (let j = 0; j < Math.min(v.length, r.items.length); j++) visit(v, j, r.items[j], depth + 1);
  };
  spec.params.forEach((p, k) => visit(args, k, p.spec, 0));
  const groups = new Map();
  for (const pos of positions) { if (!pos.shape) continue; if (!groups.has(pos.shape)) groups.set(pos.shape, []); groups.get(pos.shape).push(pos); }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const first = group[0].get();
    for (let j = 1; j < group.length; j++) if (rng() < 0.5 || force) group[j].set(first); // two names, one object
  }
  // a self-referencing shape: a record whose field can be the record itself
  for (const pos of positions) {
    if (!pos.refKey) continue;
    const v = pos.get(); const r = resolve({ kind: 'ref', key: pos.refKey });
    if (!r || r.kind !== 'record' || !r.fields) continue;
    for (const [k, f] of Object.entries(r.fields)) { const fs = f.spec ?? f; if (fs && fs.kind === 'ref' && fs.key === pos.refKey && Object.hasOwn(v, k) && isObj(v[k]) && (rng() < 0.2 || force)) put(v, k, v); }
  }
  // the shared-reference family links across shapes too: a record field of a shape another position holds points at
  // that position's object, so a write through one argument is seen through another, and two records may hold each other
  if (force) for (const pos of positions) {
    if (!pos.refKey) continue;
    const v = pos.get(); const r = resolve({ kind: 'ref', key: pos.refKey });
    if (!r || r.kind !== 'record' || !r.fields || !isObj(v)) continue;
    for (const [k, f] of Object.entries(r.fields)) {
      const fs = f.spec ?? f; if (!fs || fs.kind !== 'ref' || fs.key === pos.refKey || !Object.hasOwn(v, k) || !isObj(v[k])) continue;
      const other = positions.find((q) => q.refKey === fs.key && q.get() !== v[k] && isObj(q.get()));
      if (other) put(v, k, other.get());
    }
  }
  return args;
}

// (lane hs-paired-leaves, design/hs-paired-leaves.md) the element draw: one value of a declared element type, drawn by
// the generator as an input's own leaf is (every required field given, an optional one in the draw's share), as plain
// data a search recipe holds: no environment, so a function, a handle or an instance is left out where its field is
// optional and the draw refused where it is required. A list in it holds one element and a dictionary one key (`k0`),
// each drawn the same way, so an empty list of records or of lists takes a first element the gates past its loop read
// (search.mjs changesOf). `special`: a special-number draw (NaN, the infinities, -0 on its number leaves, as the
// generator's special inputs). DRAW_TRIES seeds at most; null when none fits. LEAN_BREAK=hs-paired-leaves-elements: null
export const DRAW_TRIES = 4;
const DROP = Symbol('drop');
export function elementDraw(spec, defs = {}, seed = 1, special = null) {
  if (broken('hs-paired-leaves-elements') || !spec) return null;
  const resolve = (s, d = 0) => (s && s.kind === 'ref' && d < 8 ? resolve(defs[s.key], d + 1) : s);
  for (let k = 0; k < DRAW_TRIES; k++) {
    const g = generator((seed * 2654435761 + k) >>> 0, defs, [], k, [], [], null, special);
    const plain = (v, s, d) => { // the drawn value as plain data, its empty lists and dictionaries given one element
      s = resolve(s);
      if (d > 6) return DROP;
      if (typeof v === 'function' || typeof v === 'symbol') return DROP;
      if (v === null || typeof v !== 'object') return v;
      if (v instanceof Date) return DROP;
      const opts = s?.kind === 'union' ? s.options.map((o) => resolve(o)).filter(Boolean) : [s].filter(Boolean);
      if (Array.isArray(v)) {
        const arr = opts.find((o) => o.kind === 'array');
        const xs = v.length || !arr ? v : [g.gen(arr.of, d + 1, null, `in[0]`)];
        const ys = xs.map((x) => plain(x, arr?.of ?? opts.find((o) => o.kind === 'tuple')?.items?.[0], d + 1));
        return ys.includes(DROP) ? DROP : ys;
      }
      const proto = Object.getPrototypeOf(v); if (proto !== Object.prototype && proto !== null) return DROP;
      const rec = opts.find((o) => o.kind === 'record' && o.fields), dict = opts.find((o) => o.kind === 'dict');
      const o = {};
      const keys = Object.keys(v);
      if (!keys.length && dict && !rec) { const x = plain(g.gen(dict.value, d + 1, null, 'in.k0'), dict.value, d + 1); if (x !== DROP) o.k0 = x; return o; }
      for (const key of keys) {
        const f = rec?.fields?.[key], x = plain(v[key], f ? f.spec : dict?.value, d + 1);
        if (x === DROP) { if (f && !f.optional) return DROP; continue; }
        o[key] = x;
      }
      return o;
    };
    const x = plain(g.gen(spec, 0, null, 'in'), spec, 0);
    if (x !== DROP && fits(spec, x, defs)) return { value: x };
  }
  return null;
}

// ----- (lane hs-signature-pair, design/hs-signature-pair.md) per-side inputs across a changed signature -----
// Lane B draws one input from the candidate's declaration and runs it on both sides. When the two declarations' parameter
// lists differ (count, order, names, a destructured object's keys), the parent's arguments are derived from the
// candidate's by NAME: a parameter both sides declare takes the candidate's value; a destructured object takes the
// candidate's destructured object with the most keys in common, the keys only the parent reads laid on it from the
// parent's own draw (not enumerable, so the argument graph both sides are observed on is the candidate's); a parameter
// neither side names, paired in order with one the candidate alone names of the same written type, is a rename and takes its value; any
// other parameter the parent alone declares is drawn by its own declared type (`parentDraws`). The map is total unless a
// rest parameter sits elsewhere on the two sides (the spread positions differ) or a parameter the parent alone needs has no
// type lean can draw (an unresolved name; run.mjs sideSignature). A list an unchanged caller still calls by position (the
// written types agree at every shared position, the required counts agree) has no map: by position is that caller's view. `forms`: per parameter { name (an identifier's) | null,
// keys (an object pattern's) | null, optional, rest, type (the written type's text) | null, text }.
// LEAN_BREAK=hs-signature-pair: no map, the parent takes the candidate's arguments by position as before
const formKey = (p) => JSON.stringify([p.name, p.keys, !!p.rest]);
export function signatureMap(P, C) {
  if (P.length === C.length && P.every((p, k) => formKey(p) === formKey(C[k]))) return null; // the same list: positions are names
  // a caller passes arguments by position (design/rename-interface.md): where every shared position keeps its written
  // type and both sides require as many arguments, an unchanged caller's call is a call of either side, and the
  // positional comparison is that caller's (a swap of two same-typed names over one body is a behaviour change): no map.
  // Only a list a caller cannot keep (another type at a shared position, another required count) is read by name
  const required = (xs) => xs.filter((x) => !x.optional && !x.rest).length;
  if (P.slice(0, C.length).every((p, k) => p.type === C[k].type && !!p.rest === !!C[k].rest) && required(P) === required(C)) return null;
  const taken = new Set(), cNames = new Set(C.map((c) => c.name).filter(Boolean)), pNames = new Set(P.map((p) => p.name).filter(Boolean));
  const map = P.map((p) => ({ param: p.text, optional: !!p.optional }));
  P.forEach((p, k) => { if (!p.name) return; const j = C.findIndex((c, jj) => !taken.has(jj) && c.name === p.name); if (j >= 0) { taken.add(j); map[k].from = j; map[k].by = 'name'; } });
  P.forEach((p, k) => { // an object pattern: the candidate's pattern sharing most keys (the same position breaks a tie)
    if (!p.keys || map[k].from !== undefined) return;
    let best = -1, score = 0;
    C.forEach((c, j) => { if (taken.has(j) || !c.keys) return; const s = c.keys.filter((x) => p.keys.includes(x)).length; if (s > 0 && (s > score || (s === score && j === k))) { best = j; score = s; } });
    if (best < 0) return;
    taken.add(best); map[k].from = best; map[k].by = 'keys'; const own = p.keys.filter((x) => !C[best].keys.includes(x)); if (own.length) map[k].keys = own;
  });
  let after = -1; // a rename: the parameters neither side names on the other, paired in their order where the written types agree
  P.forEach((p, k) => {
    if (map[k].from !== undefined || !p.name || cNames.has(p.name)) return;
    const j = C.findIndex((c, jj) => jj > after && !taken.has(jj) && c.name && !pNames.has(c.name) && c.type === p.type && !!c.rest === !!p.rest);
    if (j < 0) return; taken.add(j); after = j; map[k].from = j; map[k].by = 'position (renamed)';
  });
  for (const m of map) if (m.from === undefined) { m.from = null; m.drawn = true; }
  const pr = P.findIndex((p) => p.rest), cr = C.findIndex((c) => c.rest);
  const why = (pr >= 0 || cr >= 0) && !(pr === cr && map[pr].from === cr) ? 'a rest parameter at another position on the two sides' : null;
  const typesAgree = map.every((m, k) => m.from === null || P[k].type === C[m.from].type); // every value the parent takes from the candidate is of the type the parent wrote for it
  return { map, total: !why, ...(why ? { why } : {}), typesAgree, dropped: C.map((c, j) => (taken.has(j) ? null : c.text)).filter(Boolean) };
}
// the parent's own draws of input i: per parent position the map draws (a parameter only it declares, the keys only it
// reads), by the parent's declared types (`sig.spec`, the parent's spec), on a generator seeded apart from the input's, so
// the candidate's draw is the one it was; a handle is named `parg<k>`. An optional one is absent as the candidate's are
export function parentDraws(sig, seed, i, env) {
  const ps = sig.spec, out = []; if (!ps) return out;
  const g = generator(((seed * 1000003 + i) ^ 0x5bd1e995) >>> 0, ps.defs ?? {}, ps.literals ?? [], i, ps.strings ?? [], ps.regexes ?? []);
  sig.map.forEach((m, k) => { const p = ps.params[k]; if (!p || !(m.drawn || m.keys)) return; out[k] = m.drawn && p.optional && g.rng() < 0.3 ? undefined : g.gen(p.spec, 0, env, `parg${k}`); });
  return out;
}
// the parent's arguments for the candidate's `args` (as the candidate's call takes them, after a search's changes): a
// position past the arguments the candidate's call passed (an omitted trailing optional) is omitted on the parent too
export function mappedArgs(sig, args, extra) {
  const plain = (v) => v !== null && typeof v === 'object' && !v.__isFake && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v));
  const out = sig.map.map((m, k) => {
    if (m.from === null) return extra[k];
    const v = args[m.from];
    if (m.keys && plain(v) && plain(extra[k])) for (const key of m.keys) if (!(key in v) && Object.hasOwn(extra[k], key)) Object.defineProperty(v, key, { value: extra[k][key], writable: true, configurable: true, enumerable: false });
    return v;
  });
  let n = out.length; while (n > 0 && sig.map[n - 1].optional && out[n - 1] === undefined && (sig.map[n - 1].from === null || sig.map[n - 1].from >= args.length)) n--;
  out.length = n;
  return out;
}
