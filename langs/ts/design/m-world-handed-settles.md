# m-world-handed-settles: a promise the world answers after the unit's work (lane m-world-restate, 2026-11-17)

## The stop

A unit hands a function to a call of the world that runs it and answers a declared promise: a transaction
(`this.runInTransaction(ctx, async (manager, inner) => { ... })`, inherited from a package's repository class), a lock, a
retry wrapper. lean's fake runs the function (runHanded) and, the answer being typed as a promise, chains that promise
after the function's promises (fake.mjs settleAfterHanded, design/handed-callback-settles.md), so the unit reads what its
own work did. The chained promise had no name (promiseNames), so the writer's record of the call (answerShown) was
`{ returns: { $promise } }`, "the world answered a value no test restates", and the member got no test. The words shown
were the first judgement's ("the unit hands the world a function"); the judgement with the stubs running the function
(hs-newcode-callbacks) refused for this reason, unsaid.

## The rule

1. The chained promise keeps the world's promise's name and settled value: the record reads `resolves`/`rejects` as for
   any promise the world made.
2. The test's stub runs the functions as lean's fake ran them (ranOnce) and, for a promise answer, answers once the
   promises they returned settled (`Promise.allSettled(ran).then(answer)`), as lean's fake settled it. Without (2) the
   unit could read the answer before its work ended, which lean never observed.
   LEAN_BREAK=m-world-handed-settles: both off.
3. A case refused again with the stubs running the functions keeps both refusals' words (`...; with the stubs running
   the functions it hands: <stop>`). LEAN_BREAK=m-world-runs-said: the first alone. Words only, no decision changes.

## Check

`node tests/m-world-handed.mjs`: pair new_unit_test_handed_world (SourceRepository.addSources, a typed transaction member
of a lacking package's class): a test whose stub settles after the work, passing lean's runner model. Red on b892f8721c
("call this.runInTransaction: the unit hands the world a function"); the break turns it red.
