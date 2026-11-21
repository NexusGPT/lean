# target-reach: the search aims at the unreached changed statement (m-merge-lean, 2026-11-21, step 1: note and red pairs)

From a1879e05ac (lean candidate 30). No search code in this step. Every number below is in
/root/lanes/m-merge-lean/out/tr/ (rd-r1.txt to rd-r4.txt, t2/red.log) and /root/lanes/m-merge-lean/out/ur/.

## 1. What the code already does (read first, then measured)

The asked rule is "the search takes each not-reached changed statement as its target, with two families of moves, kept
when the target completes, on rendered units too, whether or not another changed statement completed". The input search
of lane B (exec/search.mjs searchInputs, run.mjs inputSearch) is that search already:
- Its targets are the changed statements (searchPlan with `reach`, run.mjs reachOn, design/w9i-reach.md) and the branches
  whose arm holds a changed line. A kept input is one that completes a target it had not; when the first search stalls,
  each unreached target gets turns of its own (design/hs-unreached-budget.md: stop "every unreached target had its turn").
- Its moves are of both families. The input's: one leaf at a time to the unit's literals, boundaries, kinds (kind
  meets), a member a throw named as missing (w9bm-unblock: `handle`, `set {}`), ordered by the read chains of the guards
  at the frontier (guardChains: a chain rooted at `param:i` is the input's, at `this`, a call or a free name the
  world's; read-chain-order). The world's: `{ at: ['world', path], op: 'world' | 'world-kind' }` changes, answered by
  fake.mjs on both sides alike: a literal a compare meets, a seeded fault taken back (`ok`), a handle for a dead value
  (`fake`), a parser's text (PARSERS: URL, JSON, date, number, regexp), an instance of a built-in class.
- It runs on rendered units (design/hs-reach-rest.md, searchJsx) and whatever else completed (it is not the world
  search; it needs no infected start).

Measured: 22 pairs of the gate kinds of the reach note, each with a behaviour-equal change at the target, plus 19
controls; lane B on a1879e05ac, seed 1, 30 draws, LEAN_NET=deny, one at a time.

| set | target pairs | reached | not reached | controls (all not reached) |
|---|---|---|---|---|
| 1 (out/tr/pairs: nested input shape, missing member, world branch, seeded faults, rendered world branch, world branch after another completed) | 6 | 6 | 0 | 6 |
| 2 (pairs2: for-in flag, world member call with an argument, the same rendered, async stream item field, world URL, faults in a render) | 6 | 5 | 1 (world URL) | 6 (one was no honest control: see 5) |
| 3 (pairs3: hook answer member in a render, state hook destructure, world call inside a world call's argument, world JSON, loop on a nested count, a method of a field the constructor set) | 6 | 6 | 0 | 7 |
| 4 (pairs4: the URL pair in four forms) | 4 | 2 | 2 (String(x), template) | 0 |

19 of 22 targets are reached at a1879e05ac, most in 0 or 1 try of the search (the draws, or the first change). The three
not reached are one shape: a world answer turned into a string (`String(x)`, `` `${x}` ``) before a built-in parser
(`new URL`): 270 tries, stop "every unreached target had its turn". The same answer handed to the parser bare, or as
the base argument, is reached in 1 try (parser-texts meets a handle handed to a parser; a string made from the handle
is no handle).

So the reach note's M1 and M3 (23 files) are not missing mechanisms in their simple forms. Why the 53 files stay open is
not in the stored rows: a stored lean row keeps no `bound.search` (no stop, no tries, no turns) and no `bound.world`
(reach note, limit a). The small pairs cannot show a cost limit (a unit of hundreds of lines, a render that costs a
second, a share of the unit's budget used by earlier phases).

## 2. The rule for step 2 (two parts, in this order)

### 2a. The row says why: the search's own words go into the stored reach record (no new move)
Today the reach record (reach-row.mjs reachOf) carries targets, reached, completed, notReached, builtNotCalled, noRun.
Add, from lane B's bound: `search: { stop, tried, kept, turns: [{ target, tried, stop }] (capped), resumed stop }` and
`world: { stop, tried, starts, pastExit }`, and the phase that cut the unit when one did (phase-keeps' laterPhaseCut).
Read from the record alone: a target not reached with a stop "time bound", "no time left for a turn" or a phase cut is a
cost; "every unreached target had its turn" or "no change left" is a shape the moves do not reach. This splits the 53
files by cause at the next restart, with no rerun of a pull request by me. Cost: none in tries; the row grows by about
300 bytes when the search ran.

### 2b. The coerced parser meet (the one red shape)
A world answer that the unit turns into a string (String(x), a template, `'' + x`, x.toString()) and then hands to a
built-in parser that throws on it. Mechanically: fake.mjs already renders a handle's text through its own coercion
functions (worldFunction: valueOf, toString, Symbol.toPrimitive). Step 2 makes each such coercion record the path
it answered for and the text it gave (today it records neither). When a parser of PARSERS throws (parseMeetOf, run.mjs parserGlobals) on a string that holds such a text,
the meet is at that path: the change `{ at: ['world', path], op: 'world', value: lit(text) }` with the parser's own text
(the whole string when the coerced text is the whole argument; else the parser's text in its place, kept only if the
run's parse then succeeds). One change per parse meet, in the meets' tier; none on a unit no parser threw for.

When lean cannot tell whose value it is (the coerced text is not found in the parser's argument), it makes no change:
the input's moves already cover an input string (the parsed leaves of the draws, lane w9em).

A move is kept when the target statement completes, or when the run goes past the parse (the parse no longer throws:
searchInputs `further`), the same keep rule as unblock. I choose "past the parse" too because the parse is the gate the
throw names and the statements after it are the target's prefix; a target farther on is the next turn's.

### Order and share
2b adds at most one change for each parse meet a run met, in the meet tier, inside the input search's existing budget
and turns: a unit whose changed statements all complete before a parse spends nothing (no meet, no change). The world
search, the climbs and their shares are unchanged.

### How it meets idle-moves (lane/m-hard-ask-idle-moves, read in /root/lanes/m-hard-ask/ci, uncommitted at 19:2x UTC)
Idle-moves changes the order of changes inside a tier (the kinds take turns) and stops idle moves from being climbed or
retried from the same start. A coerced parser change is a world `meet` change of the meet tier; a run it takes past the
parse is not idle (further), so it is climbed. A run it does not take past the parse is idle, so it is tried once per
start and never climbed, which is the cost bound I want. Step 2 goes on top of the idle-moves commit when it lands, and it
touches neither the order key nor the idle test. Its pair (tests/pairs/search_idle_meet) must stay within its bTries.

## 3. Why the three shut-outs exist, and what the rule does with each

- **No world search on a rendered unit** (run.mjs:4033 `!sawJsx`). It has been there since the world search's first
  commit, bc9625cac2 (2026-11-02, w9l-bounded-and-moves). The reason is in the earlier input-search design
  (design/w3c-search-inputs.md:112): "A rendered unit (JSX) is not searched; its handler sequences and the finite lane
  are its search". Every run of a rendered unit renders twice (the purity check), so each run costs twice. hs-reach-rest
  (design/hs-reach-rest.md) lifted it for the input search only, and hs-host tried the world-search lift and found no gain
  (design/hs-host-rerender-world.md, gemini#29612~h3). The rule keeps the world search off there: the input search's world
  changes already run on rendered units (pairs rendered_world, tr2_rendered_member_call and the tr3_rendered_* pairs are
  reached), and 2b lives in the input search.
- **The climb only from an infected start, or from every draw when no draw ran the change** (search.mjs:2530 since
  c81c72e847, 2026-11-03; pastExit :2614 since 8ef930f4ad, 2026-11-03, design/w9bd-early-exit.md). The world search
  exists to unmask a difference that the world's answers hide after an infected value (design/w9l-bounded-and-moves.md
  §1: "the change is reached and infects ... the world masks it"). A climb from an uninfected start spends world moves
  where no difference can come from the change. The exit climb was added for the one case where nothing reached the
  change. The rule leaves the world search alone: reaching is the input search's job, and that search keeps an input
  for a new completed target whatever infected.
- **No world search for a new unit** (searchWorld's only call is in runPair, run.mjs:4061). A new unit has no parent,
  and the world search compares two sides (infection, divergence), so there is nothing for it to compare. The test
  writer's input search (new-test.mjs:3012) is the new unit's search. Whether its changes include the world changes of
  section 1 is not checked here. 2b goes into the shared change builder, so the writer gets it where it uses that builder
  (to check in step 2). A new unit's word stays in the NEW tier.

## 4. What makes a result evidence

- A reached target counts by the reach record, side by side (completed lines of the parent's run and the candidate's).
  A difference counts only by the existing witness rule: the same recipe and world, rerun on fresh environments, give
  the same two observations.
- A world answer the search moved is part of the recipe (`recipe.world` / the change's `at: ['world', path]`). The row
  names it: the witness's `world` field. For a same-result row, the reach record's `search.kept` (2a) carries the
  recipe texts.
- The control against a false difference: every world value comes from the menu fake.mjs answers on both sides alike.
  2b's value is the parser's own accepted text (the PARSERS table, platform built-ins only, never a package's), so a
  real environment can give it (a configured URL string). The controls in tests/target-reach (an identity with an object
  only the module holds) must stay not reached: no honest answer equals a module-private object.
- A new unit has no comparison. Reaching its statement makes a written test complete it on the head alone, and its word
  stays NEW.

## 5. The red pairs (tests/target-reach.mjs, tests/target-reach/<name>/)

15 rows, seed 1, 30 draws, no project. The signal is the reach record (`bound.search.statements`) and the search's own
count of tries, never a time.
- Red on a1879e05ac (t2/red.log, exit 1): url_coerced_string and url_coerced_template (0 of 2 reached, 270 tries each).
- Their control: url_coerced_control, where the parsed URL is compared by identity with the module's own URL object, so
  it stays not reached. The first form of this control in set 2 compared the scheme with a literal. A URL string with that
  scheme is a legal world answer, so it was no honest control, and set 3 replaced it.
- Guards that must stay as they are (green on a1879e05ac): the six set-1 target pairs and their six controls. They stand
  for the other gate kinds of the reach note, which the existing search already reaches in their simple forms.
- First run (t1/red.log): world_after_reached_control failed by the test itself. The test asked for every changed
  statement to be not reached, but the pair completes one by design. The table now names how many stay not reached (2).
- The test is not in tests/run.mjs yet; step 2 adds it with its --break.

## 6. The hard set

The stored hard-set records on machine 1 hold lean rows for 7 cases: /root/fast/records-h108-slice h108-b23b (lean
b30f798e89) and h108-m2 (lean 97c1a9fb3e), the same 7 in each. /root/fast/records-21nov-onelean/hard-cline holds 1 case
on lean 23c (0ddf4c395f) and 7 on candidate 27. No score there lists which cases the adopted lean misses (score.md gives
the rendered level by kind only).
- Of the 7, 3 cases hold a WITNESS on the mutated file: cline#14359~h3, gemini-cli#29612~h3 and node#66159~h2.
- The other 4 are new units with no search record ("lane B made no search record"): react#35661~h1, three.js#34402~h1,
  n8n#41883~h1 and n8n#41890~h1.
- No case shows a pair gate of the kinds this rule moves.

So the second measure cannot be taken from these records. It needs the adopted lean's hard-set rows with 2a's search
words.

## 7. Size and cost

- 2a: no file is decided by it. It turns the 53 open files of the three groups (and every other unreached row) into
  rows that say why. Cost: no tries.
- 2b: at most the reach note's K4b gates that read "Invalid URL" (Checkmate#3534 server/src/config/services.ts, 2 gates;
  immich#32498 web/src/lib/utils/license-utils.ts, 2 gates), so at most 2 files. Whether their parser argument is a
  coerced world answer is not read (no source read). Cost: one change per parse meet on a unit whose run met a parser
  throw; zero elsewhere.
- The 23 files the reach note gave M1 and M3 are not a size for a new mechanism: in their simple forms the moves exist
  and reach. What stops them on real code is unknown until 2a.
