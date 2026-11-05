# w3d-writer-reach: result

Lane commit `ef17fc365b` on the shared head `cc324c1c28` (the head did not move during the lane; the merge is a no-op).
Work dir `/root/da-bench/w3d/work/`. No model in any path that finds or writes a finding.

## The mechanism (design/w3d-writer-reach.md)

When the usable cases leave statements of a new unit uncompleted, the pair path's input search (`exec/search.mjs
searchInputs`, **unchanged**: no parameter added) runs on the new unit's own branches:
- `exec/new-unit.mjs ownSearch` (the call site): plan = `unitBranches` with the uncompleted statements' first lines as the
  changed lines (targets: those statements and their guarding conditions and operands; literals of those conditions first;
  their loops); run = one call as runNew draws it (draw `from`, its edge step and environment seed) with the recipe applied
  to a fresh copy of the input (`freshInput`: the edge plan's value was shared and a change in place leaked into later runs),
  admitted by the declared types; changes = `changesOf` by the declared parameter types. Bounds: `n` inputs, `SEARCH_SHARE`
  of the unit's seconds (CPU); the candidate-only child's bound grows by that share.
- `exec/new-test.mjs reachSearch`: starts = one call per path, rarest path first (searchInputs keeps that order on ties); a
  run reaching a new target is replayed and kept only if the replay gives the same case (world included); a kept input is a
  case only if it passes the same gates as a drawn case (`admit`, the former body of the usable filter) and completes a
  statement none did. A call the test cannot hold does not count its missed statements as reached (the search still aims
  at them). The mutant loop (`killsOf`) replays a searched case's recipe. Record: `search` on the proposed test and on the
  coverage record; family `search` in the behaviour record.
- Deviation from the brief's wording "stays closed: no world": a searched case may ask the world as the drawn cases the
  writer restates do (answered, stubbed, gated by `admit`, identical on replay); only a call left pending is refused. With
  the strict reading the search had no start on most real units (every call of cline's agent-skill.ts and n8n's
  import-gates.ts asks one stubbed request), measured: `tried 0` on those before the change.

## Census (dev corpus and the hard runs; `census.json`, `census.py`)

| records | NEW units | proposed | below the bar | statements missed, sum | missed per unit |
|---|---|---|---|---|---|
| w9ai (f5d944ba, 73 PRs) | 533 | 32 | 18 | 200 | 1:4, 2:2, 3:3, 4:3, 5:1, 6:1, 7:1, 28:1, 59:1, 66:1 |
| W3 after-run (40164b6ec1, 20 PRs) | 77 | 7 | 2 | 84 | 18:1, 66:1 |
| wide hard run hard-all-f2ddb887d4 | 216 | 19 | 10 | 80 | 1:2, 2:1, 4:1, 5:1, 6:2, 18:2, 19:1 |
| frozen `calib/records/lean` | rows carry no writer records | | | | |

In all but one of the 30 below-bar units, the missed statements are ones no drawn case reached at all (a reach gap, not
a selection gap).

## Red then green

- Pair `new_unit_test_search` (route: three literals in one condition): `LEAN_BREAK=new-test-search` -> 4 of 6 statements,
  below the bar, pair exit 1; with the mechanism -> proposed, 6 of 6, search kept `{from 18: tags[0]="priority-lane",
  qty=0}`, self-check 4/4, a mutant killed by the searched case. Pair exit 0.
- `tests/new-unit-test.mjs`: 77 checks, 0 failed (3 new rows); `--break`: 55 of 56 red. The one GREEN row (`new-reach`,
  "the record lists the lines…") is GREEN under --break on the shared head cc324c1c28 too: pre-existing, not this lane's.
- Every `new_unit*` pair (13, the w3 ones included): ALL PASS. `tests/opaque-unit.mjs --break`: exit 1.

## The two ids (writer's path: check.mjs candidate-only on the mutant, `scripts/new-one.py`; `one.py` is the pair path, where the writer does not run)

| id | unit | before | after |
|---|---|---|---|
| facebook/react#35661~h1 | checkEvalAvailabilityOnceDev (3 files) | 0/5, 0/6, 0/6 | same: no parameter to change, the unit throws on the build global `__DEV__` (world: lane w9cs3) |
| gemini-cli#28305~h1 | formatToolLogChain | 16/17, missed 83 | same, search tried 30: line 83 is dead on the mutant (`i <= logs.length` always throws before the return) |

Neither id is reachable by any input search; the writer refusing them is correct. The two ids are NOT at the bar.
The other wide-run below-bar ids (react#36253, gemini#28167 ×2, n8n#42094, cline#13652): unchanged
(`ids.jsonl`, `ids2.jsonl`): `unknown` parameters (no leaf), values from imported constants, a regex-shaped string,
`'top'` + an uppercase letter (no such neighbour in search.mjs's value menu).

## Measured impact (dev corpus, the census's below-bar units, candidate-only at the PR head; `dev.jsonl`, `dev-after2.jsonl`)

18 units (15 PRs fetched): statements reached **148 -> 159** of 309; proposed tests **1 -> 2**.
- cline#13855 isGitHubRepositoryUrl: 4/7 -> **7/7, test proposed** (self-check 3/3)
- cline#14080 submittedPromptsFromEvents: 3/8 -> 7/8
- typescript-go#4712 validateContentMapperRegistration: 5/12 -> 9/12
- the other 15: unchanged (no input leaf: `unknown`/`any` params, a snapshot script; the search's value menu lacks the
  value; or the reached case fails the world gates, cline#13652 `refused 30`). No unit lost a statement.

## Quick set

`bash /root/runs/quick-branch.sh w3d-writer-reach <tree> ef17fc365b` at load 29.9: every instance finished by 09:28, then
`hour: stopped; the processes ... were killed` at 09:52 (exit 143, not sent by this lane; load 149 then, other lanes'
quick sets and the lead's wide runs running). No hour.md, **no MOVE verdict**. From the records left (`quick-cmp.py`): the
quick set holds one NEW unit (three.js getPointShadowDepthFn, through a caller, where the search does not run); its
difference from c8eb6a1eef is the head's, not this lane's. Not re-run: the load stayed above 30.
