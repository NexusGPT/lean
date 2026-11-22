# new-unit-starts: the new unit's search starts where a draw met a gate (m-hard-ask, 2026-11-21)

## What was measured (own pairs, candidate 31 b7a13653bf; the adopted lean 0ddf4c395f the same)
- k1 (a job's steps looked up by its id in a drawn table; every draw throws reading the missing entry): the writer's reach
  search had one start, draw 0, whose table is empty: no key to meet, two tries, 3 of 5 statements. Draw 21's table holds
  keys k0..k2, but a plain unit's draws recorded no meets (only a member's did: memberCases, drawMeets), so no start
  came from it.
- k4 (a typed loader's text through JSON.parse) and k3 (a loader's record read three members deep): NOT the reason the
  first reading gave (a call that asked the world dropped from the starts): none of their 30 cases asks the world
  (callAsks 0 of 30). k4: the one start's call answered a drawn string ("v8jnm"), the parser threw, and no move changes a
  typed callback's answer (the answer is no leaf of the world's menu, so searchMeets offers none; faultMoves offers only
  "made to fail" since that call was not faulted): 0 changes, 0 tries. k3: the runs that complete the missed statements
  hand lean's world handles as the record; admit refused them 3 times (the test cannot restate a handle): the admit gate.

## The change (b): a plain unit's draws record their meets, and its search starts from one
- exec/new-unit.mjs runNew's draw loop: each draw arms its own meets (drawMeets, as a member's draw does) and keeps them
  after the call; its case carries them (`meets`, not enumerable). ownSearch hands them to the search (startMeets).
- exec/new-test.mjs reachSearch: among the draws that took one path, the start is the first whose run recorded a meet,
  its meets its first changes, for every unit (before: a member's search only).
- Only the unit's keyed reads and lookups record a meet in a draw (env.siteState.meetOnly, set by the draw alone; run.mjs's
  other recorders record nothing while it is set). Every draw meet at first: behaviour_gap's route turned red (its
  compare meet set the code to the built constant and completed the line the pair keeps unreached, tries 131 to 1); a
  compare's meet stays the search's own, as before.
- LEAN_BREAK=new-unit-meet-starts: none of it, as before.

## Per site (the repair of 22 Nov)
- What one call records is bounded per SITE, never by the passes of a loop. Before: while a draw recorded its meets, every
  meet probe held a value on every pass (run.mjs ml/mx/mt/ms: a fresh held value and a site key string built each pass),
  even at the sites meetOnly then dropped. A new unit with a loop of 1,000,000 passes and two compares (tests/verdict-first.mjs
  `heavy`) held about two million values in its first call and ran past the call's CPU bound: ASK failed:timeout, 0 draws
  (since 58f925b71f; candidate 39 included).
- Now (exec/run.mjs holdOn): while meetOnly is set, a site outside it holds nothing, and a site in it holds at most
  SITE_MEET_HOLDS (16) values in one call; the site key string is made once per site (siteKey). The record's
  bound.meetHolds = { draws, max, total } counts the holds.
- What the search loses: a keyed read or lookup in a loop records the meets of its first 16 passes in a call. A key that
  meets only on a later pass of the same call is not recorded there; the search still starts from the first draw whose
  run met one, and the meets of a site repeat across passes when the table does not change (the pairs are deduplicated
  anyway). A compare's meet was never a draw's start (meetOnly): nothing lost there.
- LEAN_BREAK=meet-site-bound: a hold on every pass, as before. Tests: tests/meet-site-bound.mjs (by counts),
  tests/verdict-first.mjs.

## Not now, what each would need (three lines each)
- A typed callback's answer as a search leaf (k4): the answers of an input function the writer stubs (env.answers, op
  call) listed as world leaves of the run, so worldMeetChanges and the parser's own text (shapes.parsed) take them, and a
  kept case's stub returns the changed answer; red: k4; control: a callback whose answer reaches no parser.
- The admit gate for a world handle (k3, the stand-in kind): a handle the test cannot restate stays refused; a stub that
  restates the members the run read (a plain object of them) would have to be shown to give the same case on replay in
  the pinned runner before admit may take it; red: k3; control: a handle whose identity the unit compares.
- The two single files (the unit's own check, a global the sandbox lacks): the URI validation needs a meet on the
  checked text's shape (a parsed URI), the global needs the sandbox's model of that global; each its own pair first.
