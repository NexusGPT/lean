# reach-words: the reach record says why a changed statement stayed unreached (m-merge-lean, 2026-11-21)

Part (a) of design/target-reach.md (lane/m-merge-lean-target-reach). The input search already aims at the unreached
changed statement, with input and world moves. Yet a stored row could not say why a target stayed unreached: the row
keeps the reach record (reach-row.mjs reachOf) and not lane B's bound. This adds the searches' own words to the reach
record. Nothing else changes: no verdict, coverage, reason or try reads the words.

## The field: `reach.words`
- `search`: the input search's words from lane B's bound.search: `stop`, `tried`, `kept`, the resumed search's stop and
  tries when it ran, and `turns`. A turn entry gives per target its tries, whether it was reached and its last stop, the
  unreached first, at most 6, with `moreTurns` for the rest. `{ ran: false }` when lane B made no search record.
- `world`: the world search's words from bound.world: `stop`, `tried`, `starts`, `infected` (draws and changes that
  infected), `climbed`, `pastExit` (the exit climbs) with `reachedChange`, and `shut` when it climbed nothing because no
  start infected and a draw ran the change. When it did not run, `{ ran: false, why }`. `why` comes from bound.worldNot,
  which exec/run.mjs now writes at the world search's gate, in its own order: "off: no world plan", "a harness stop", "a
  rendered unit", "no world start", "a witness: ...". For a new unit it is "a new unit: the world search compares two
  sides".
- `writer` (a new unit only): the test writer's reach search, from the new:proposed-test record's `search` (the same
  words, plus the statements it aimed at and how many it completed). `{ ran: false }` when no such record holds one.

- `cut` (the candidate 30 line, design/phase-keeps.md): when lane B's bound killed the worker past the draws, the
  phase it cut, the input it was on and the bound (bound.laterPhaseCut).

Strings are cut at 120 characters. A row grows by about 100 to 400 bytes.

## Reading it
A target not reached with a stop of "time bound", "wall guard" or "no time left for a turn" is a cost. A target with
"every unreached target had its turn" or "no change left" is a shape the moves do not reach. A world search that did not
run names the shut-out that held it.

## Checks
- tests/reach-words.mjs reads two pull-request pairs through tests/pr-pair.mjs and pr.mjs, then reads the report rows.
  Each row carries its words: a reached world branch after another completed statement (no infected start: `shut`), the
  coerced parser (every unreached target had its turn, its turns not reached), a rendered unit (world: a rendered unit),
  a new unit (world: a new unit, the writer's words). Under LEAN_BREAK=reach-words no row carries words, and the
  verdicts are the same. The heavy pair holds many units of one shape in one file, and some of its units stop on time.
  No check reads a time.
- The suite's pull-request pairs on 759b52d67c and on this commit: every row is equal once `reach.words` is left out
  (out/rw in the lane's folder).

LEAN_BREAK=reach-words: no words, and no bound.worldNot, as before.

## Evidence per changed target

When a comparison leaves any changed statement incomplete, reach.statements retains up to 256 targets across both sides, in probe order within each side. reach.omittedStatements counts any excess and gives its reason. The existing shorter lists still supply the public reason. Each target has side, source line, syntax kind and compared input count. Module inputs are compared loads. An unmeasured count is null.

An incomplete target names its enclosing probed condition when available, the branch it needs, and which branches the compared inputs took or never took. For module loads a block without an unambiguous entry mark is explicitly unmeasured. Lexical bindings identify unit arguments, module or instance state and catch bindings. An identified world call also needs the matching call in the observations. Other reads are unknown. Conditions are limited to 80 characters, call names and stops to 120. The first throw is a class, never its message. A throw before completion can originate inside the statement.

Search tries count actual directed input attempts, including resumed turns and completing-floor aims. The stop is the turn or phase stop. An ordinary undirected search can run without directing a try at that statement. Old certificates without this instrumentation can leave the target-specific answer unknown. LEAN_BREAK=reach-target-record removes this diagnostic. Public reason, coverage and verdict use the original inputs and preview.
