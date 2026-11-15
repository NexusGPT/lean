# late-witnessed: lane B's late phase runs only while it can still buy something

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

## The rule

With every hunk of the unit witnessed (searchLeft false) the late phase does not run (`bound.observed.late.stop`:
`every hunk witnessed`). A unit with no witness, or with a hunk no witness reached, runs it as before.

## Limits

- Below the sites' cap a late input could add a further site to a unit already witnessed on every hunk; the verdict and
  the first witness are the draws' either way (tests/late-witnessed.mjs compares them), the extra site is not looked for.
- The observation's share is still checked only between test files where the phase runs (observed.mjs, not changed).

## Switch

`LEAN_BREAK=late-witnessed`: the late phase runs whatever the witnesses, as before. Test: `tests/late-witnessed.mjs`.
