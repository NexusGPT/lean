# w9ei: a refusal names what stopped the resumed reach, not the draws' bound (2026-11-06)

Owner's rules, verbatim: "make sure you are not overfitting (NEVER)… structural fixes every time, with no regression";
"All of the landed in lean should have actual measured impact, without that I do not care about it".

## The census

These are the NEW units whose refusal named "the reach not read whole", in runs `s75-int9-95529872de-dacccf409802-1`
and `hard-all-27bf5b3451-daa096cf11ab-1`. There are 61 rows, which are 43 distinct units: cline#13857 (12), cline#14078
(21), n8n#41825 (7), n8n#41890, n8n#42094 and three.js#35267 (one each). Each unit was run again on the writer's path
(check.mjs candidate-only at the PR head) with a stderr trace of every walk (lane folder `measure/`).

| the bound that stopped the draws' walk | units | owners/files read in the draws | what the writer's resume did | resume CPU |
|---|---|---|---|---|
| at a file it had not read | 42 | 42–211 / 2–8 | read on until an entry no stub at load answers: `names process` (32), a package binding no stub answers (7), a `node:events` binding (2), `names Date` (1) | 0.2–1.6 s |
| before its first three entries, past 2048 owners | 1 (three.js) | 2048 / 95 | read whole, **no entry at all** (2642 owners, 128 files) | 2.5 s |
| past 64 owners, or the writer's own bound | 0 | – | – | – |

- No resume came near `REACH_RESUME_MS` (20 s). Across all 130 runs under `/root/da-bench/hour`, no record names
  "past 64 owners" or "the writer's own bound". A larger bound, or a bound tied to `--unit-seconds`, would read no
  more of these units whole. Those 42 are not whole because an entry closes them, not because a bound stopped them.
- In 40 of the 42, the writer's refusal still read "the load stubs are closed by: the reach not read whole (its walk
  stopped at hub.ts, a file it had not read)". `wrapWalk` read the closers when it wrapped the walk, in the draws, and
  `loadsOf` resumed the walk after that. So the refusal named a bound the resume had already read past, and hid the
  entry that closes the load stubs.
- three.js `getPointShadowDepthFn` is not exported. The writer draws it through its callers, and their resumed walks
  are whole with no entry. Its real closer is the drive's read (`get drive#1.arg0.depthTexture`). The draw record's
  "reached the world: the reach not read whole" comes from the unit's own walk, which nothing resumes. Its 16 inputs
  are stand-ins, so they reach the world through their own input reads anyway, and no fact rests on them.

## The rule

The closers are read when the writer reads them (`exec/new-unit.mjs` `wrapWalk`, `joinWorld`: `closedBy` is a getter
over the walk). This happens after `loadsOf` resumed the walk. A resumed walk names what stopped it then: an entry no
stub answers, or "at the writer's own bound of the resumed walk". It never names the draws' bound it no longer stands
at. Nothing else changes: the walk, its bounds, the order in `loadsOf`, the entries shown, and the stubs.
LEAN_BREAK=w9ei-resume-closers reads them at the wrap, as before.

## Not landed (no measured target)

- **A package-free reach read whole without its walk** (brief mechanism 1). On the census it would move only the
  three.js draw text: its inputs are stand-ins and reach the world through their own reads. A sound precondition is not
  cheap either. `isWorldGlobal` is a name test that needs the checker for free-ness, and a syntactic pass over the
  three.js graph's 149 files names hundreds of "globals" (`Fn`, `Vector3`, …). The head already proposes a test for
  such a unit: the writer resumes the walk to its end (`world.readOn {whole: true}`). The draw-phase facts of a unit
  whose own walk passes 2048 owners are lost. No unit in the census has that loss.
- **A resume budget proportional to the unit's** (mechanism 2). The longest resume took 2.5 s of the 20 s.

## Checks

- Pair `new_unit_test_reach_closers`: red on 2fce8ea180 (the closers name the draws' bound at hub.ts), green (they
  name `names process (relay.ts:3)`), red under the break.
- The census on the commit: every refusal of the 40 names the entry the resume met (lane report).
