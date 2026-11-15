# late-witnessed: an opt-in skip of lane B's late phase on a unit witnessed on every hunk

## What was missing

Lane B's late phase (exec/run.mjs latePhase; lane hs-inputs-additive) observes the repository's own tests that reach the
unit (observed.mjs), replays their calls as inputs and searches from them. Its own comment says it runs "while lane B may
still buy something (no witness, or a hunk of the unit with none: searchLeft)", but its gate read only the sites' cap:
with every hunk witnessed it still ran. Its share (a quarter of the unit's seconds) is checked between test files, so
one test file can run far past it.

Measured on the planted bug n8n-io__n8n#41959~h2 (unit toAiMessageList; /root/fast/unit1.sh, LEAN_UNIT_TRACE=1, lean
5e72b5803f): the draws held the witness at 7.0 CPU s and ended by 8.8 s; the observation then ran until 112.9 s ("the
observation's CPU share of 30 s was spent after 2 file(s)", replayed 0), and the unit ended WITNESS at 124.5 s of
wall, near the 120 s bound. Any added cost on the way (a helper tree's probes, a busier machine) passes the bound, the
worker is killed, and the witness found at 7 s is lost: ASK spin-bound.

## The rule (revised)

By default the late phase runs as before: design/hs-inputs-additive.md and design/w9cz-inputs-from-observation.md make
the observation an added source past the draws whose replays may add sites to a witnessed unit
(tests/w9cz-inputs-from-observation.mjs observed_stubbed expects `bound.observed.replayed 1` on a unit its draws
witnessed). The first form of this lane (6f97fdb54c) skipped the phase whenever every hunk was witnessed and broke that
check. The skip is now opt-in: `LEAN_LATE_SKIP=witnessed` skips the phase on a unit witnessed on every hunk
(`bound.observed.late.stop`: `every hunk witnessed`), so the two forms can be measured on the benches.

## Limits

- Below the sites' cap a late input could add a further site to a unit already witnessed on every hunk; the verdict and
  the first witness are the draws' either way (tests/late-witnessed.mjs compares them), the extra site is not looked for.
- The observation's share is still checked only between test files where the phase runs (observed.mjs, not changed).

## Switch

`LEAN_BREAK=late-witnessed`: the opt-in skips nothing. Test: `tests/late-witnessed.mjs`.
