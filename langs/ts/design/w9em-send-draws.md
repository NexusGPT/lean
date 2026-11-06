# w9em: the draws meet a lookup's key, a parsed date and a symbol the test makes (2026-11-06)

Owner's rules, verbatim: "make sure you are not overfitting (NEVER)… structural fixes every time, with no regression";
"never do point fixes and always generalise the issues as much as possible so it can be extended to anything".

## The observation and the census (short)

cline#13857~m2 `CloudSessionManager.send` was refused "below the bar" (3 of 72 statements). Its first guard is
`const known = this.knownSessions.get(outerSessionId); if (known && isExpiredRecord(known)) throw …`, where
`isExpiredRecord` hands `record.expiredAt` to `Date.parse`. `abort` of the same class was refused on a symbol in
`this.sendAbortTokens` ("the world answered a value no test restates").

Census (final.md has the tables): over the two runs the brief names, 22 NEW units are refused below the bar or on a
`$map`/`$symbol` value, and every one is guarded by another shape (a string or shape check, a file-system or network
read, a TypeError in a callee, `__DEV__`). The class the lane targets (a lookup keyed by an argument) holds the 6
cline#13857 members of w9eh's after-run. The date and the symbol each guard one of them, both inside `send`.

What the draws met before (one dump per draw):
- keys and arguments did meet, but only by the generator's own coincidences: both lean on the same boundary word
  (`""` at draw 0 and 20), or the unit's few literals. `send`: 2 of 30 draws looked up a key the map held. With an
  argument map and no literal of the unit's own, 0 of 600 draws did (tests in `exec/gen.test.mjs`);
- `expiredAt` was never a date: null, absent, a boundary word or `v…`;
- every symbol rendered as `{ $symbol: description }`, a world value.

## The rules

1. **The input's pool** (`exec/gen.mjs` `pooled`, `inputsFor`, `fake.mjs typed`). The strings and symbols an input's
   arguments hold join a pool as they are drawn (at most 64 of each). A later string or symbol leaf of the same input
   takes one of them, one leaf in five (`POOL_SHARE`). That covers a later argument, a key, a field, and a value lean's
   world answers the unit (a receiver's `Map`, read when the unit asks). The choice uses its own stream, after the
   declared draw, so every other value of the input is unchanged. Each draw has its own pool, so the same seed draws
   the same input whatever the environment drew before (`program.mjs` draws one input twice in one environment). The
   environment keeps the union for its world answers. A world answer reads the pool and adds nothing to it: it is drawn
   in the unit's order, and the pool is fixed before the call, so both sides and every order meet the same answers.
   The numbers already had this ("numbers already seen join the pool").
2. **Parsed leaves** (`exec/spec.mjs` `parsedLeaves`, `gen.mjs` `parsedAt`). A string the unit hands to the platform's
   date parser (`Date.parse(e)`, `new Date(e)` with one string argument, `Date` resolved to the standard library) is
   followed from the unit's body into the functions of local files it calls (3 calls deep, each callee's parameters
   bound to the call's arguments). It ends at a leaf: a member name (`record.expiredAt` → `expiredAt`, in any record
   of the input), a parameter of the unit by index, or `loose` (a computed string; then the date strings join the
   unit's string pool). After its declared draw, such a leaf, or a union at it that admits a string, takes one of
   `DATE_STRINGS` three times in four: `1970-01-02T00:00:00.000Z`, `2999-12-31T00:00:00.000Z`, `not a date`. So each
   class (past, future, unparsable) is as likely as the declared draw (absent, null, any word). Far past and far
   future stay on their side of the real clock, of lean's `CLOCK_EPOCH` (the clock a case restates, unchanged), and
   of a runner's fake timers.
3. **A symbol the test makes** (`exec/gen.mjs` + `fake.mjs` `drawnSymbols`/`render`, `new-test.mjs`
   `madeSymbol`/`symbolDefs`/`toSource`). A fresh symbol lean draws is known by the path it was drawn at. It renders
   `{ $symbol, at }`, the same on both sides and on every replay. A registered one renders `{ $symbol, for: true }`.
   The writer treats both as values. Each case declares its drawn symbols once (`const sym_<at> = Symbol("desc")`) and
   passes the const wherever the draw held it: an argument, the receiver's literal, a stub's answer. A returned symbol
   is asserted with `toBe`. A symbol lean's world made (a package's, `Symbol.iterator`) is in no entry and stays a
   world value.

No rule reads a file, package or unit name. They read the unit's own code (a parser call, the leaf it reads) and the
values drawn.

## Checks

- Pairs (each red on be8f5e19b7, green, red under its break; outputs in final.md):
  `new_unit_test_map_key` (w9em-input-pool), `new_unit_test_date_string` (w9em-parsed-leaves),
  `new_unit_test_symbol_identity` (w9em-drawn-symbols).
- `exec/gen.test.mjs`: the same seed draws the same input (a fresh environment, one that drew before, none); the pool
  meets a later argument with an earlier key (89 of 600 draws; 0 under the break); a drawn symbol renders by its origin.
- `tests/new-unit-test.mjs` 95/95, the families `new_unit_test_*`, `fake_*`, `world_*`, `callee_fact`,
  `tests/opaque-unit.mjs --break` (final.md).

## What is open

- `send` stays below the bar. With the rules, draws complete 32 of 72 statements (was 10), but the bar of a member
  counts every statement some draw completed. Every draw past line 1348 goes through `this.ensureConnection`, whose
  reach names `fetch` (cloud-sessions.ts:272), so none of them is a closed case. The 1342 branch is necessary, not
  enough. It needs a key hit and a past date in one record (about 1 in 5 per hit), and no draw of seed 1 took it.
- `abort`: rule 3 lifts its symbol refusal. It now stops on the same bar, after `ensureConnection`.
- `updateTitle`: a `Map` whose values are promises (`$promise` in a `$map` world answer). That is another class.
