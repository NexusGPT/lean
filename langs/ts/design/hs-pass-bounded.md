# hs-pass-bounded: the members that decide a target, on the pair path

## The gap

Five hard-set mutants had the ledger cause `no-witness/pass-bounded`: lane B ran the unit, found no differing input
inside its bounds, and reported nothing. Classed by their real stop (PR head against the mutant, n 30, seed 1, lean
c2be3f5677; the records' fields in final.md):

| instance | kind | stop | class |
|---|---|---|---|
| cline#13974~h1 | deep-boundary | 28/30 inputs return at line 237 (`!discovered`): the project's `AuthService` singleton (auth-service.ts:258 `new AuthService()`) holds no token, `getAuthToken()` answers null at :367 before any world call; the search has one change (`tried 1`, `no change left`), the world search infects nothing | project module state no input reaches |
| cline#14501~h2 | deep-boundary | 38/60 throw at line 562 (`getAuthToken()` answered blank); `adopt` (line 599) needs a listed session (a fetched body) whose `title` equals a title the unit derives from the input, then `Date.parse(expiredAt) === Date.now()`; 1950 tries, `every unreached target had its turn` | a world answer related to the input, then a clock boundary |
| three.js#34734~h3 | loop-bound | line 130 reads `GPUBufferUsage`, a WebGPU global Node lacks (no fake): 16/30 throw at 109, no input reaches 143; and the mutant is equivalent: the loop runs over a fresh `Uint32Array`, whose element at `length` is undefined, so the extra iteration writes nothing | equivalent (and an absent host global) |
| n8n#41943~h2 | numeric-conversion | line 3100 `executionData.source === null \|\| pairedItemData === undefined` never false: the search's own element (`arg2 set [[{…}]]`) holds no `pairedItem`, whose object options lean reads as opaque (past the type bound), and no change sets one; 406 tries, `time bound` | **a member only a deciding test compares** (fixed here) |
| node#66154~h2 | effect-after-exit | 30/30 throw at line 1530: `new ReadableStreamDefaultReader(source)` rejects every drawn `source` (an untyped JS parameter, never a real stream) | a brand-checked constructor argument |

Two things kept n8n#41943~h2 from its witness, both on the pair path's plan (exec/search.mjs searchPlan):

1. **The pair path carried no compared members.** Lane hs-compared-members added `near.members` to unitBranches;
   searchPlan's merge of the two sides' literals listed its fields one by one and dropped `members` (the line that
   lane named). Measured alone (the merge line, nothing else): 0 of the 5 instances moved (three.js tries
   2134 -> 2178, node 74 -> 108, reach unchanged).
2. **The member that decides the target is compared by no target condition.** `pairedItemData === undefined` reads a
   local whose value a `?:` decides: `item.pairedItem && typeof item.pairedItem === 'object' ? (Array.isArray(…) ? …[0]
   : item.pairedItem) : undefined`. That test guards no changed line, so it is no target, and its compared member
   (`pairedItem`, an object) is in no plan.
3. **The values the hunk disagrees on never reach a plain input object.** Past the guard, `pairedItemData.input || 0`
   against `?? 0` differs only on a falsy value that is not nullish (`''`, `false`, `NaN`). The hunk proposals
   (design/w9dk-hunk-proposals.md) list them at the read site `['@', 'pairedItemData.input']`, and a read site's
   proposal becomes a change only where the run's read took a world answer or a drive argument (run.mjs readPlace); the
   read took `undefined` off a plain object the input holds, which has no place, so no change carries them.

## The rule

All in exec/search.mjs, on the pair path's plan only (the writer's unitBranches is unchanged):

- **members on the pair path** (`hs-pass-bounded-members`): searchPlan's `near` carries `members`: the candidate's
  entries, then the parent's not among them, each a copy.
- **deciding tests** (`hs-pass-bounded-deciding`, `decidingTests`, `decidedMembers`): for each side, the tests that
  decide a local a target condition reads: the local's declaration or assignment in the unit is a `?:` (its test) or
  an `&&`/`||` (its left operand); `??` and a bare local are followed through; the locals the arms read are followed in
  turn, READ_HOPS (3) deep; DECIDING_TESTS (16) at most. Those tests are read by comparedMembers as a target condition
  is, and their entries join the side's (a key the side holds gains the new values, MEMBER_VALUES at most; MEMBER_KEYS
  entries at most).
- **read-site members** (`hs-pass-bounded-read-members`): a hunk proposal at a read site of a local's member
  (`['@', '<expr>.k']`) whose value is a primitive joins the compared members at `k` (MEMBER_VALUES values at most;
  `length`, `constructor`, Object.prototype names skipped), so changesOf `members` sets it where the declared type says
  nothing of the member (an opaque leaf, a dictionary's value, a reads-shaped record), in the meets' tier.

Syntax only; bounded by the counts above; deterministic (source order, no draw).

## The breaks

`LEAN_BREAK=hs-pass-bounded-members` (no members on the pair path, as before; both other rules off with it),
`hs-pass-bounded-deciding` (no deciding tests), `hs-pass-bounded-read-members` (no read-site members). tests/break.mjs.

## The pairs (red at c2be3f5677, green with the rule, red under each listed break)

- `search_deciding_tests`: `failedLinks` pushes a failed entry's link only when the run has origins and the entry's data
  (`Record<string, unknown>`, its keys drawn) holds a reference object read through a local
  (`const ref = item.json.ref && typeof item.json.ref === 'object' ? item.json.ref : undefined`). Before: PASS-bounded
  (750 tries, line 13 never false). With the rule: `json.ref` set `{}` on a failed entry, WITNESS. Breaks:
  hs-pass-bounded-deciding, hs-pass-bounded-members.
- `search_read_members`: `sourcesOf` reads `link.at || 0` (candidate `?? 0`) off a link typed `unknown` the draws make
  an object with no `at`. Before: PASS-bounded (270 tries, the records agree on the one input completing line 14). With
  the rule: `at` set to a value the two sides disagree on, WITNESS. Breaks: hs-pass-bounded-read-members,
  hs-pass-bounded-members.

## What was measured

PR head against the mutant (check.mjs `--parent <head file> --candidate <mutant> --unit`, n 30, seed 1, dafny 30), the
five instances on c2be3f5677 and with the rule:

| instance | before | with the rule |
|---|---|---|
| cline#13974~h1 | PASS-bounded, hunk unreached | same (search 1 try, world 4) |
| cline#14501~h2 | PASS-bounded, hunk unreached | same (1950 tries) |
| three.js#34734~h3 | PASS-bounded, hunk unreached | same (2134 -> 2178 tries) |
| n8n#41943~h2 | PASS-bounded, hunk 3104 unreached (406 tries, time bound, 12/21 targets) | **WITNESS** at hunk 3104 (source search, field heap at 3143; 206 tries, 20/21 targets, changed statements 0/2 -> 2/2) |
| node#66154~h2 | PASS-bounded, hunk unreached | same (74 -> 106 tries) |

n8n under each break, with the rule otherwise on: hs-pass-bounded-deciding: PASS-bounded, hunk unreached (399 tries);
hs-pass-bounded-read-members: PASS-bounded, hunk reached on 264 inputs, no difference (287 tries). Each rule is needed.

The n8n witness sets `pairedItem` to `{}` and then its `input` to `''`: lean reads `IPairedItemData` past its type
bound as an opaque object, so `''` is admitted there; the proposal's other values (`false`, `NaN`) are the same
disagreement, and `NaN` is a number.
