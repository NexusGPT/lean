# The answer a TypeError dereferenced becomes a handle (p-reach-guards, 2026-11-15)

## What was missing
A run that throws past a world answer it read null is unblocked by the search's unblock moves (search.mjs
unblockChanges, lane w9bm): the run's last UNBLOCK_PER_RUN (3) answers that were no handle become handles. The answer a
`Cannot read properties of null (reading 'k')` dereferenced need not be among the last three: on react#35999
(ReactFiberWorkLoop.flushSpawnedWork) the state cells are read into locals in a row (`const root = pendingEffectsRoot;
const finishedWork = pendingFinishedWork; const lanes = ...; const recoverableErrors = ...; const
didIncludeRenderPhaseUpdate = ...`) and `finishedWork.actualDuration` is read after them; the last three answers took
every unblock slot (pendingRecoverableErrors, pendingEffectsLanes, pendingDidIncludeRenderPhaseUpdate := fake, 60 tries
each), pendingFinishedWork never became a handle, and 1030 runs threw there: PASS-bounded, the changed lines unreached.

## The rule
run.mjs derefOf reads the kind (`null`, `undefined`) the side's thrown TypeError names (`Cannot read|set properties of
null|undefined`, the engine's message on the thrown value itself) into the run's block record. derefUnblocks
(search.mjs) adds, beside the last answers' moves, the answers of that kind, latest first, DEREF_PER_RUN (3) at most,
each a handle (`world-kind fake`, the unblock moves' tier).

## Measured by hand
react#35999 flushSpawnedWork (bench pair, merge base vs PR head, scripts/byblob.sh): PASS-bounded -> WITNESS (try 49:
pendingEffectsStatus = 4, pendingFinishedWork := fake, pendingEffectsRoot := fake, ...); LEAN_BREAK=deref-unblock:
PASS-bounded, as before.

## Limits
- A null the receiver's own constructor set (`this._nodes = null`, filled by init()): no answer, not this rule.
- `x is not a function` and destructuring messages: not read.

## Switch and test
`LEAN_BREAK=deref-unblock`. `tests/deref-unblock.mjs`: module cells read in a row, the first dereferenced last:
WITNESS; under the break PASS-bounded.
