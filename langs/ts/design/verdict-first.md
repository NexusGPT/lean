# verdict-first (lane m-speed)

## What it fixes
On three.js#34402 at the bench's sized budget (3780 CPU s), b9e3c05ccc stopped both sides at the budget: 68 and 69 of
76 units, the rest skipped. The new-unit children spent 646 s of their 2670 thread-CPU seconds on mutant scoring
(mutants and the survivor search); six VXGIVolume kernel units took 44-65 s each. The mutant loop's bound is a fixed
KILL_MS (60 s CPU) per unit, whatever is left of the run's budget. So a costly early unit's mutants could take the time a
later unit needs for its verdict.

## What admission needs
A new unit's verdict and its written test do not need a mutant score. A test with 0 kills is written (VXGINode._setupMaterial,
0 of 24), and a row is NEW checked with no test at all. The score is a strength figure, but not only that:
- selectCases keeps each killed mutant's first killer, so the kills choose some of the test's cases;
- a statement is `witnessed` rather than `completed` only through a killed mutant on it.

So no minimum score stays in the verdict's part: every mutant run is strength.

## The mechanism
pr.mjs gives each unit, as it starts, its CPU share of the run's budget: what is left over the units not begun
(`shareSeconds`, beside fair-unit-time's wall bound, through check.mjs and runPair to the new-unit child). In the child
the mutant loop's bound is min(KILL_MS, the share less the CPU the unit has spent so far, from runNew's start). The
survivor search spends what the loop leaves (its clock), as before.
- A unit with nothing left keeps its verdict and its test; its record's mutants say "mutants not scored: budget".
- A unit whose loop or survivor search the share stopped says so in `budget` or `searched.stop`.
- No share (a unit run alone by check.mjs, a run with no CPU budget): KILL_MS, as before.

One pass, not two: a unit's cases live in its child only, so a second pass would draw and walk each unit again. The
share is recomputed at each unit's start, so a unit that ends early leaves its time to the ones after it. It is not
smallest-cost-first: an early unit still has the larger share.

## What a unit cut by its share loses, exactly
Its verdict and its written test are kept; what the cut costs is only what kills give:
- the cases that only a killed mutant would have kept (selectCases keeps each kill's first killer);
- 'witnessed' on statements that only a kill shows.

The row's record says so: `budgetCut` holds the note "mutants not scored: budget", what cut it (the mutant loop's share,
or the survivor search's stop at the share), and each statement left 'completed' (no mutant ran on it) or
'unseparated' (its mutants ran, none killed) for that reason.

## What the share bounds
Only the discretionary phases: the mutant loop and the survivor search, which spends what the loop leaves. Verdict work
is never cut by it: the draws, the reach walk and its resume, the test's writing and its runner check. The input search,
whose inputs become the test's cases, keeps its own bound (SEARCH_SHARE of the unit's seconds) as before.

## Switch
LEAN_BREAK=verdict-first: no share, KILL_MS for every unit, as before.

## Proof
- tests/verdict-first.mjs: a pull request adds a costly unit first (`heavy`: its mutants survive, the survivor search
  takes the loop's whole clock) and a cheap one (`light`) under a 60 s CPU budget.
  - With the switch on, both get their verdict; heavy's record says its mutant work was cut for the budget and names
    the statements the cut left (budgetCut).
  - Under --break, light is skipped:budget.
- three.js#34402 at 3780: see the dossier.
