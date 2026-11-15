# escaped-input: an error that escapes lean's observation of one input ends that input, not the unit

## What was missing

Lane B observes each drawn input on both sides, then reads the two observations as JSON to compare them (exec/run.mjs
`runInput`, `JSON.stringify(oP)`). The unit's own throws are caught inside the observation and are its outcome. An error
lean's own reading throws was not caught anywhere before the first witness: it left `runPairOnce`, the worker answered
`harness: pending: lane B (input i): <message>`, and the unit was ASK although the other inputs could decide it. Past
the first witness the draws already ended on such an error and kept the witness (`extra.error`).

Read on a real case (typescript-go, `_packages/native-preview/src/api/node/node.ts`,
`RemoteSourceFile.get_externalModuleIndicator`, the even half, `proof/harness`): in process on the base tree the error
is `RangeError: Invalid string length at JSON.stringify` in `runInput` (exec/run.mjs line 3185 of 5e72b5803f): input 12's
observation is too long for one string.

## The count

Rows with an error escaping lane B's draws (`harness: pending: lane B (input N): ...`, rowgrep.py over rs-a-full and
rs-b-full, raw `rg1.log`): 3 on the even half, 1 on the odd half; one of them is a budget stop (a harness stop, kept as
before). The files they hold alone: typescript-go#4712 `node.ts` (proof/harness), n8n#41901
`builder-templates-service.test.ts` (proof/pending; not reproduced by hand: the in-process run on a sparse checkout gave
WITNESS on the base tree).

By hand (check.mjs `--n 30 --seed 1`, a sparse checkout of `_packages/`), typescript-go#4712: lane B `ASK harness:
pending: lane B (input 12): Invalid string length` before (the row the bench wrote), PASS-bounded after, input 12 named in
`bound.escaped`, both changed statements reached by the draws (2 of 2): the checker reads it `same-on-inputs`.

## The rule

Before the first witness, an error escaping one input's observation that is not a harness stop (a budget, a timeout, a
suspense, a render loop) ends that input: it is recorded in `bound.escaped` (the count and the first input, phase and
words) and the draws go on. An input that escaped proves nothing, as a timed-out input proves nothing. When every input
escaped or was skipped and no witness was found, lane B is ASK with the first escape's words, as before.

## Limits

- An escape outside the draws (the search, the sequences, the programs) still ends the unit as before.
- The escaped input's draw record may be missing from the unit's record; `bound.escaped` names it.
- A harness stop that escapes (a budget error thrown outside the observation) stands as before.

## Switch

`LEAN_BREAK=escaped-input`. Test: `tests/escaped-input.mjs` (a unit whose outcome on one input is five references to a
120,000,000-character string: lane B WITNESS with the input named in `bound.escaped`; ASK `harness: pending` under
`--break` or with the switch off).
