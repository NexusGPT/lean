# Every unit of a pull request gets a turn (the lead, 2026-11-15)

## The cause
A run has a budget (`--time-budget`, CPU seconds of the process group) and each unit a bound (120 s of wall, about 360
CPU seconds). The budget was checked before each unit and the unit then took the full bound. A pull request with more
units than the budget holds at the full bound (2,400 CPU seconds hold about seven) ended with the first units deep and
the rest never begun (`skipped:budget`): files with no outcome (proof/not-reached: 77 files of the even half of the 447
pull requests on 2026-11-14) and, in the bug benches, a clean pull request with no record to compare a planted copy
against (5 of the 108 hard bugs get no score for it).

## The mechanism
The bound of the unit about to start is the even share of what is left of the budget among the units not begun: never
over the run's own bound, never under 20 s. A unit that ends early (most do: a proof, a first witness) leaves its time
to the units after it, so the share grows back toward the full bound. A run whose budget holds every unit at the full
bound is unchanged.

## What it costs
A unit that needs most of the full bound, in a pull request that cannot give it, ends at its share (ASK spin-bound)
where before it took the full bound and later units paid. The bug benches measure that trade on both sets.

## Off switch and test
`LEAN_BREAK=fair-unit-time`. `tests/fair-unit-time.mjs`: the share, the floor, the full bound when the budget holds it.
