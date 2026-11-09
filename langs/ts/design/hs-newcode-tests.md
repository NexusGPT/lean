# hs-newcode-tests: the writer's stops on units no parent holds

Lane hs-newcode-tests, from `lane/w9g25` (850bdea30a). Twelve hard-set misses of the new-code class: the writer proposes
no test, or a test whose text repeats the PR's (the checker drops a repeat), or a test that does not reach the planted
line. The stops, id by id, are in the lane's report (`/root/lanes/hs-newcode-tests/final.md`). Two shapes are built
here: the undeclared pattern parameter (two ids) and the list a climbed recipe holds a handle (one id).

## The shape: an undeclared pattern parameter of a JavaScript unit

A JavaScript unit's parameter that declares no type (no annotation, no JSDoc `@param`) and binds a NAME is `any` to the
checker. spec.mjs `declaredParams` reads that as `all`: every value is one of the declared type, a handle too
(declared.mjs `member`). The same parameter binding a PATTERN (`{ port, out, grep, raw = false }`) is read by the
checker as a record: one member per name, `any` where the file declares nothing (a default's own type, `raw?: boolean`,
aside). Those `any` members were opaque without `all`, so `member` answered 'unknown' at the first of them on every draw.
No draw was an admitted input, and the writer stopped at `no closed call of the unit: every drawn input reached the world
or was not admitted by the declared types`. The two readings say the same thing of the program (the file declares
nothing there), and only the name-bound one admitted inputs.

Lane w9cl's proposed type usually hides the gap: a proposal from the parameter's uses replaces the declared reading,
and `anyLeaves` makes its undeclared leaves `all`. When the proposal is withdrawn (lane w9cl2: a contract, or a diagnostic
the written type adds), "the parameter keeps its previous reading", and that reading was the opaque record.

**Rule** (`LEAN_BREAK=hs-newcode-tests-pattern-any`). In `declaredParams`, every untyped pattern parameter of a
JavaScript file (proposed.mjs `untypedParams`, the binding not an identifier, not a rest) takes `anyLeaves` on a copy of
its declared spec: an opaque leaf that is not unresolved, cut or named admits every value, as the name-bound parameter
does. A proposal that holds still replaces it (the proposal loop runs after). Lane B's spec is unchanged (the copy).

What it reads: the declaration's own reading. It names no file, unit or repository. A typed pattern (`{ a }: Opts`), a
JSDoc-typed one, a TypeScript file and a name-bound parameter are untouched.

## Why the proposal was withdrawn on the yardstick (not changed here)

n8n#41990's `startSink` sits in `scripts/telemetry/sink.mjs`, under a project whose module setting is node16/nodenext. The
proposal `{ port: number; out: any; ... }` was withdrawn on `TS1470: The 'import.meta' meta-property is not allowed in
files which will build into CommonJS output`. The proposal did not add that error. proposed.mjs `withdrawnBy` re-parses
the edited text with `ts.createSourceFile(sf.fileName, text, sf.languageVersion, true, sf.scriptKind)`. That call carries
no `impliedNodeFormat`, so the `.mjs` file is read as CommonJS in the second program, and every `import.meta` of an ES
module reads as an added diagnostic. Every proposal in such a file is then withdrawn. The fix (pass `{ languageVersion,
impliedNodeFormat }` from `sf`) is in proposed.mjs, which this lane does not own. It is left to the lead. The rule above
holds with or without that fix: a withdrawn or absent proposal no longer leaves the pattern unadmitted.

## Pair

`tests/pairs/new_unit_test_pattern_any`: `pick({ first, second, swap = false })` in an `.mjs` module that reads
`import.meta`, under a NodeNext tsconfig (the proposal is withdrawn there, as on the yardstick).

| tree | result |
|---|---|
| base 850bdea30a | FAIL: no test, `no drawn input is one the declared types say they admit (30 of 30 ...)` |
| this lane | PASS: `new:proposed-test`, statements missed [], check failed 0, world 0 |
| this lane, `LEAN_BREAK=hs-newcode-tests-pattern-any` | FAIL, as the base |

## Measured (the writer's path by hand: check.mjs, no parent, the PR's test files as `--tests`, n 30, seed 1)

| id | base 850bdea30a | this lane |
|---|---|---|
| n8n#41990~h2 (line 130 deleted) | no test: not admitted (30 of 30) | test, 3 cases, 3/3 pass, 22/31 statements, holding 129 reached; text differs from the PR side's |
| n8n#41990~h3 (lines 129/130 swapped) | no test: not admitted (30 of 30) | test, 3 cases, 3/3 pass, 23/32, line 129 reached; text differs from the PR side's |

The test asserts the response's `setHeader` calls through lean's model of `node:http` (lane hs-http-server): on the PR
side `[["Access-Control-Allow-Origin", "*"], ["Access-Control-Allow-Headers", "*"]]`, on ~h2 only the second, on ~h3
the two in the swapped order.

## The shape: a list held a handle on the search's climbed recipes

A member of a handle the unit reads as a list (its `length`, or iterated: fake.mjs `listShape`) holds lean's drawn
elements, two of them, on every run (`listSize`). A draw answers the member from the world's untyped menu by its seed and
path, and the menu holds the empty list (`[]`) and the empty string, so a plain draw reaches a branch taken on no element
on about one in eight draws. A recipe of the writer's reach search that holds the member a handle does not. That is
what an unblock move does: the member answered `null`, the run threw on it, and the move set it to `fake`. Every recipe
climbed from it then has two elements there, and a branch taken only on no element (`xs.filter(...).length > 0` false, a
loop with no turn, a vacuous `every`) stays unreached there.

**Rule** (`LEAN_BREAK=hs-newcode-tests-empty-list`). The writer's search object (new-unit.mjs `searchMeets`) reads each
kept run's writer record (`env.answers`, now handed to `keep` by `ownSearch` and `memberCall`, which take it off the
environment first). Each path read as a list with elements (`op: 'list'`, size above 0; not a drive's argument; not a
depth-0 input, which the world does not answer) is listed, up to EMPTY_LISTS_PER_RUN (3) per run. The recipes climbed
from that run take the change `world <path> := list`: fake.mjs answers the path with `[]` (the menu's own value), in the
meets' tier, beside the unblock moves. A recipe that already sets the path to the empty list lists it no more.

What it reads: the run's own list reads. It names no unit or file.

### Pair

`tests/pairs/new_unit_test_empty_list`: `openCount(ledger: Ledger, day)` (`Ledger` from a module that is not there: a
stand-in) reads `ledger.page(day)`, calls `page.flush(day)` and branches on `page.pending.length === 0`. On seed 1 no
draw's menu answers `pending` empty, so only a search recipe can reach `return 'closed'`.

| tree | result |
|---|---|
| base 850bdea30a | FAIL: line 11 unreached |
| this lane | PASS: statements missed [], unreached [], check failed 0, world 0 |
| this lane, `LEAN_BREAK=hs-newcode-tests-empty-list` | FAIL, as the base |

The pair rests on seed 1's draws, as every pair of the search does (a pair is run at seed 1).

### Measured

| id | base 850bdea30a | this lane |
|---|---|---|
| n8n#41883~h1, PR side | test, 2 cases, 4/6, 90 and 91 unreached; text equal to the mutant's | test, 3 cases, 5/6 (91 unreached); the new case: `envManagedFields: []`, `saveSettings` called once, the call rejects |
| n8n#41883~h1, mutant side | test, 2 cases, 4/6, 84 reached | same, 2 cases (no case reaches 90 on the mutant: `>= 0` throws on every list) |

The two texts now differ (the PR's has the third case), and the PR's test fails on the mutant: its third case expects
`saveSettings` called and a `TypeError`, and the mutant throws its `ConflictError` first. The searched recipe is
`arg0./ delete` (the request's drawn `/` key, a path inputHandles does not restate) then `envManagedFields := list`.
The base kept `envManagedFields := fake`, `arg0./ delete`: the unblock move had pinned the list a handle.

## Dev corpus (new_unit_facts.py --set dev --only, 20 PRs, jobs 1, installs cached; before 850bdea30a, after bf81150ad3)

The slice is the 20 dev PRs with the most new units in JavaScript files (three.js#34402 left out, 75 minutes a side):
three.js 34585 34978 34610 34379 34992 34969, react 37322 36253 35764 35208 35945 36786 36921, svelte 18881 17674,
n8n 41990, tsgo 4823, node 65680 66088 66085. Proposed tests 89 → 89, killed mutants 346 → 346, faults 13 → 13, and
all 89 texts byte-equal. Neither rule moves a dev unit in this slice. n8n#41990's `startSink` already has a test there:
the facts path reads the file's program once, and there the proposed type is not withdrawn. The withdrawal (TS1470)
shows on `check.mjs --unit`, the candidate-only run the yardstick is measured with.
