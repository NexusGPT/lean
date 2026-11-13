# A unit that loads, is driven and ends inside its bound (lane hs-load-rest2)

The census, the commands and every number are in `/root/lanes/hs-load-rest2/final.md`.

## Rule E: the unit's session keeps no environment of the run (exec/record.mjs)

`beginUnitRecord` opens a session for the unit; `captureEnvironment` (every environment lane B mounts: each draw's two
sides, each search candidate's two sides and its replay) pushed the Environment itself into the session, and
`finishUnitRecord` read, at the unit's end, its seed and its capture's events, imports and claimed flag
(`auxiliaryEnvironments`). The Environment holds its vm context, the platform globals the environment's kind installs,
its fakes and their caches: held by the session, none of them could be collected before the unit ended.

Measured on three.js#35082 `WebGLTextureUtils.updateTexture` (pr.mjs as the bench calls it): lane B's draws keep the
worker's heap at 160 to 350 MB; the search then grows it by about 0.8 MB per observation (326 MB to 3.9 GB over about
4600 steps), and under the bench's `LEAN_WORKER_HEAP_MB=6144` (bench/hour.py's default) the worker aborts in V8
(`Ineffective mark-compacts near heap limit`): ASK `harness: the lane B worker exited (SIGABRT) before a verdict;
pending: search (input 12)`, where a run that does not abort finds the WITNESS at search input 20. A heap snapshot at
500 MB held 281 live Environments, every one reached through `currentUnit.environments`.

The session now keeps, per captured environment, a record of exactly what finishUnitRecord reads (`seed`, the capture's
`events` and `imports`, `claimed`, which witnessRecord sets on both); the environment goes when the run drops it. The
record's output is the same (`auxiliaryEnvironments` built from the same values in the same order). With the rule the
same unit's heap stays a sawtooth under 1.5 GB and the search runs about three times as many steps in the same time
(less collection work). LEAN_BREAK=hs-unit-envs-held: the environment held, as before.

**Proof obligation.** None of a verdict's: the rule changes what stays reachable, not what any run computes or records.
`exec/record.test.mjs` "the unit session keeps no environment": three captured environments a run drops are collected
before the unit ends (under the break: 3 alive), and the unit record's `auxiliaryEnvironments` is the same JSON with and
without the break.
