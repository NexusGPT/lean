# Lane hs-commute-rung: adjacent independent statements commute

## The gap
A mutant that swaps two statements writing independent targets changes no behaviour: `component_context.function = fn;
dev_current_component_function = fn;` (svelte#17885~h2, context.js `push`) writes a property of the object literal the
function has just bound to `component_context` and a module `let`; nothing runs between them and neither reads what the
other writes. The proof rungs (rungs.mjs `rewritten`: nan-number, end-iteration, null-body-status) read one expression
site each, and no rung read the order of statements, so the mutant stayed PASS-bounded (lane A's translation is outside
the subset there: TS2741 on the literal). A second refusal sat in front of it: the changed exported function `push` was
refused by the source guard because the module reads `component[FILENAME]` on an `any` value (memberEscape: a computed
read on an open value may read the key `push`), though `FILENAME` is `Symbol('filename')`.

## The rules
1. rungs.mjs `commuteRun`, a rewrite of `rewritten` read at a block's statement list: the two sides hold the same
   statements, the block's others equal, a run of them in another order. It is equal when every two statements whose
   order differs commute (any reordering is reached by swapping adjacent statements whose order differs, so pairwise
   commutation of those pairs is enough). Two statements commute when each is a plain write `T = E` that runs no code
   and cannot throw, and neither touches what the other writes:
   - T is a binding of this file (a let or var of the module or the unit, a parameter; never a const, an import, an
     ambient `declare`, a script's top-level var, which the global object holds and a host accessor may stand for) or
     `X.k`, X fresh; E is a literal, a binding of this file or an import, or `X.k`, X fresh;
   - X is fresh: walking back from the run through plain writes and the conditions of the `if`s holding it (each a
     plain read, `!` of one), the last write of X is an object literal with no accessor and no `__proto__` key; X is
     written by no statement of the run. Its properties are data on an extensible object, so writing or reading one
     runs no code, given that Object.prototype holds no accessor for the key;
   - locations: a binding by its symbol, `X.k` by X's symbol and the key (two fresh bindings hold two objects); the two
     writes differ and neither statement reads the other's write;
   - no TDZ: a let or const of the unit must be declared before the run; a binding declared outside the unit is
     assumed initialised when the unit runs; the run is the unit's own (not a closure's, which may run earlier).
   The evidence names both assumptions with the keys and the bindings they cover, as null-body-status names the Fetch
   standard's fact.
2. rungs.mjs `symbolKey` in memberEscape: a computed read keyed by a const (of this module, or imported and resolved
   to its declaration) bound to `Symbol(…)` or `Symbol.for(…)` of the default library reads no property named by a
   string, so it does not make a changed function reachable by its name.

LEAN_BREAK rows: `hs-commute-rung` (the rewrite is off), `hs-commute-fresh` (a member write's base is any binding:
a false proof of a write on a value of unknown origin), `hs-commute-reads` (only the writes are compared: a false
proof of `cur = x; ctx.a = cur;` swapped), `hs-commute-symbol-key` (symbol keys may read any name, as before).

## The pairs
- `commute_independent_writes`: `context = { parent, depth }; if (fn) { context.fn = fn; current = fn; }` against the
  two writes swapped, beside `component[TAG]` on an `any` value with `TAG = Symbol('tag')`. Base 93f902317f: check
  PASS-bounded (lane A ASK:unproved: the Dafny reading does not prove it, no rung takes it). With the rules:
  PASS-proved by `rewritten` (one commute site, line 12). LEAN_BREAK=hs-commute-rung or hs-commute-symbol-key: PASS-bounded.
- `commute_unknown_base`: the same swap on `holder.fn`, `holder: any` (a setter may run and read `current`): check
  PASS-bounded with and without the rules; LEAN_BREAK=hs-commute-fresh: PASS-proved (false). With `holder` typed
  `{ fn?: Handler }`, lane A's Dafny reading already proves it (values hold their declared types), so the pair's holder
  is of unknown origin.
- tests/hs-dead-change.mjs part 4: the pair either way round, a rotation of three, two keys of one fresh const, a run
  inside an `if` on a plain condition (decided); a read of the other's write, one target twice, one key twice, a call
  between or inside, an `if` on a call, an object rebuilt by a call after the literal, an accessor or `__proto__` in the
  literal, a parameter's member, a const, a `declare`d global, a let declared after the run, a closure's run, a
  script's top-level var (refused); each break row's flip. Each refusal was checked to be its own guard's: with that
  guard removed, its case is decided.

## Measured
See the lane's final.md (svelte#17885~h2 by hand; the cause stage's A pairs; the dev corpus).
