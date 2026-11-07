# hs-member-search: the writer's reach search on a class member, with the pair path's meets

Lane hs-member-search, on 225fd49646 (`lane/w9fs`). Pair `tests/pairs/new_unit_test_member_search` (units `Leases.renew`,
`Seats.release`), script `tests/hs-member-search.mjs` (the turns), break rows `hs-member-search`,
`hs-member-search-meet-marks`, `hs-member-search-map-leaves`, `hs-member-search-parsed-world`,
`hs-member-search-start-meets`, `hs-member-search-turns`. Ported by hand from the trials 9b554a7bdc (lane w9fh) and
67b4c0d1e1 (lane ez-below-bar), neither landed; what changed from them is listed at the end.

## The gap

The writer's reach search (design/w3d-writer-reach.md) ran on an exported function alone: new-unit.mjs runNewInner built
`searchOwn` only for `exported && !spec.isMethod`, writeNewTest ran it only `!own`, and reachSearch took no case that has a
`receiver` as a start. A class member drawn on its receivers (memberCases, design/w9bj-methods.md) kept whatever the draws
reached. Its statements behind a lookup of a receiver collection by an argument, followed by a gate on the row it found,
stayed unreached, because the draws must make the key hit *and* the row's field pass the gate in the same draw.

Four more links were missing once the search ran:

1. The writer's loader (loadCandidate `emit`) compiled the unit with `branchMarks` only. No meet site was marked, so no
   pair (`siteState.meets`) was recorded on any writer draw (lane ez-below-bar link a).
2. run.mjs worldLeavesOf walked lists and plain objects only, so a primitive inside a `Map` the world answered (a
   receiver's `Map<string, Row>`) was no world leaf. No meet change and no move reached the row a lookup returns.
3. A parsed leaf of the world (spec.mjs parsedLeaves: a member the unit hands to `Date.parse`) took no move. A gate
   `Date.parse(row.expiredAt) <= Date.now()` compares two numbers, and no string meets that pair.
4. searchInputs runs one stack with the best start on top. Its stall bound (`tried - gainedAt >= maxInputs`) ends the whole
   search, so the first start can spend all of it on a path that never meets its gate (ez-below-bar link c: cline send's
   draw 50024, an empty `knownSessions`).

## The rule

- **memberSearch** (new-unit.mjs): the writer's reach search on a member. It uses ownSearch's plan. A run is one
  `memberCall` on the receiver kind and draw that the recipe's `from` names (`from >= RECEIVER_DRAWS`: the plain object,
  else the constructed receiver), with the recipe applied to the member's arguments (`applyRecipe` on a fresh copy) and to
  the world's answers (`applyWorldEdits`, the same edit run.mjs mountSides makes on the pair path). The case is built as
  memberCases builds one, and its `replay` is the same draw with the same changes. The reach is read once per kind, the
  constructor's joined. reachSearch takes receiver cases as starts when `searchOwn.member`. The kept cases keep their
  `replay` (the spread used to drop that non-enumerable member).
- **searchMeets** (new-unit.mjs), for ownSearch and memberSearch alike: per recipe, the pairs the run compared and did not
  meet, plus the world changes that meet them (search.mjs worldMeetChanges on run.mjs worldLeavesOf). A recipe's changes
  are the world changes first, then the input leaves' changes, where a leaf that meets a pair gets that value
  (changesOf `meets`).
- **Meet marks**: loadCandidate's transformer list follows lane B's order (run.mjs compileWithSites): the branch marks,
  then `meetMarks(newProbes.entry.meets)`. newUnitProbes reads the unit's meet sites (search.mjs meetTable on the unit's
  span). The list is one array, so another lane's statement marks go in front of it in the same order.
- **Map leaves**: worldLeavesOf walks a Map's first 8 entries with a primitive key, keyed `{ map: k }`. fake.mjs `edited`
  steps into such an entry (`Map.prototype.get`) and sets one (`Map.prototype.set`). recipeText writes the key as `.get("k")`.
- **Parsed world leaves**: worldMeetChanges takes `parsed` (the spec's `parsed`: keys and the parser's strings, lane
  w9em). A string or null leaf whose last key is a parsed key gets each parser string, with no pair needed. The pair
  path's keepMeets passes it too.
- **Start meets**: each drawn case of memberCases records its own meets (the case's `meets`, not enumerable). In
  reachSearch, the first draw of a path that recorded a meet starts that path, and its meets become the start's first
  changes (`startMeets`).
- **Turns** (search.mjs searchInputs `turns`; reachSearch passes it, the pair path's searches do not): a start (a drawn
  input and the inputs kept from it) may spend its share before it yields, at most `ceil(maxInputs / starts)` inputs
  (`TURN_MIN` = 3 at least) or `maxMs / starts` of CPU since its turn began or since its last new target. When it yields,
  its entries go below every other start's. A start that completes new targets keeps its turn. The stall bound and the
  CPU bound are unchanged, and the summary counts the yields (`turns`).

The rule is named by the shapes it reads: a member's receiver, a Map the world answered, a parsed key, a start's run.
No unit, file or repository is named.

## The pair

`Leases.renew(name)`: `const lease = this.leases.get(name); if (lease && Date.parse(lease.expiresAt) < Date.now()) throw`.
On 30 draws, a drawn row whose key the argument holds (the input pool, w9em) never also holds a past expiry the parser
reads, so on 225fd49646 line 14 is unreached (a test of 5 of 6). With the rule, the search from object draw 50018
(its lookup hit) makes the move `world this.leases.get("a lease has a name").expiresAt = "1970-01-02T00:00:00.000Z"`,
and the throw is a kept case.

`Seats.release(name)`: the row is compared with three literals in nested gates. The draws hold each literal leaf by leaf
(unreached [32, 33] on the base). With the rule, the meets set the Map row's `tier` and then its `zone`. The three states:

| state | renew | release |
|---|---|---|
| base 225fd49646 | FAIL (unreached [14]) | FAIL (unreached [32, 33]) |
| rule | PASS | PASS |
| hs-member-search | FAIL | FAIL |
| hs-member-search-meet-marks | PASS | FAIL |
| hs-member-search-map-leaves | FAIL | FAIL |
| hs-member-search-parsed-world | FAIL | PASS |
| hs-member-search-start-meets | FAIL | FAIL |
| hs-member-search-turns | PASS | PASS (tests/hs-member-search.mjs fails: two synthetic starts, the first never gains) |

## Measured (by hand, check.mjs --n 30 --seed 1 --project --unit-seconds 120)

| id | base 225fd49646 | rule | under each row |
|---|---|---|---|
| cline#13857~m2 send | 32 of 72, 1343 unreached | 33 of 72, **1343 reached** (search from 50000: `world this.knownSessions.get("").expiredAt = "1970-01-02T00:00:00.000Z"`, 50 tried) | 1343 unreached under hs-member-search, -map-leaves, -parsed-world, -start-meets, -turns; reached under -meet-marks |
| cline#14078~h1 attach | 7 of 16 | 10 of 16 (1263, 1272, 1273 reached; planted 1282 not) | -meet-marks: 9 of 16 (1263, the `status === "provisioning"` gate on the Map row, needs the meet) |

## From the trials, what changed

- 9b554a7bdc's searchMeets did not clear `siteState.meets` after keeping it. The case that a search keeps now carries
  its `replay` (reachSearch's spread dropped it, so the mutant loop would have called the member as a function).
- The break rows of both trials are renamed to this lane's, and 67b4c0d1e1's two rows, never added, are added.
- The meet marks go in one transformer list in compileWithSites' order.
- The trial's `new_unit_test_member_search` pair was not red on its base. This pair is red, because its gate needs the
  lookup and a parsed or literal field of the row in the same draw.
- The start order is not changed for one id. Instead, every start takes its turn.
