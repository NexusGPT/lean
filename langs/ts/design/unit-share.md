# unit-share: every unit gets a first pass before any unit gets its deep phases (m-hard-ask, the lead's ruling of 23 Nov)

Switch: `LEAN_BREAK=unit-share` (off: the run of today). `LEAN_BREAK=unit-budget` turns it off too: the share is a layer of
the unit budget, and a run of the base budget alone is the run before both. Test: `tests/unit-share.mjs`, pairs `unit_share_files`,
`unit_share_order`; the suite's rows `unit-share`, `unit-share-break`. Branch lane/m-hard-ask-unit-share from 67bc791564.

## The probe first: the run of today (67bc791564, counted clock)

| stand-in | the budget | begun | what was lost |
| out/ub/kinds-ceil: 9 changed units and 9 callers, ceiling 200 under a need of 360 | 200 | 10 of 18 | c2..c9 "skipped:budget, stop at unit 11 of 18" |
| unit_share_files: three files of three units, ceiling 170 under a need of 180 | 170 | 6 of 9 | file c.ts never begun (its three units skipped) |

Today a run whose ceiling holds fewer units than it lists begins them in order at the floor (FAIR_FLOOR, 20 s of lane
B) until its budget ends. Every unit after that point gets no reading. This is the usual pass: a ceiling of 5,400 CPU s
against needs of 10,000 to 48,000 s. The unit count (67bc791564) changes nothing there.

## The rule

1. THE FIRST PASS (pr.mjs, the fair share's branch).
   - While what is left of the budget, shared evenly among the units not begun, is under the floor, each unit is handed
     that share as its first-pass share (exec/run.mjs setFirstPassSeconds).
   - Its own bound stays the fair bound of today.
   - Lane B's run (runPair) ends at the share ONLY at an input boundary: once a hold says at least one input completed
     on both sides. The hold is one of: the partial hold of draws-cut, the draws' own hold of phase-keeps, or a held
     witness.
   - A unit that cannot complete one input inside its own bound reads as it does today. A unit is never cut inside its
     first input (the lead's change (a)).
   - A held witness stands: a witness with its control, as today (held-witness).
   - A same the share ended reads ASK: "compared on K of N inputs in the first pass[, under the floor of F]; the search
     was not run: time (the first pass's share of S s of lane B per unit; the draws were cut at an input boundary | the
     draws were complete)".
   - On the row: `unitShare: { pass: 1, seconds, completed, drawn, floor, draws, phase, input, cpuSeconds }`. Its reason
     leads with those words. A row whose reason was lane A's detail keeps that detail after them.
   - On the counted test clock a first-pass turn costs its share (ci/group-clock.mjs noteTurn(seconds)).
2. THE SECOND PASS (pr.mjs sharePass, after the first pass and before the real attempts and the draws pass).
   - It runs the first-pass-only units on what the budget left, each at the fair share of what is left (the floor of
     today), BY FILES (the lead's change (b)).
   - First the changed files still open: the file with the FEWEST open units first (ties by the first pass's order),
     every first-pass-only unit of a file before the next file.
   - Then callers whose file is open, then the rest.
   - The row names the file it ran for: `unitShare: { pass: 2, for, firstReason }`.
   - A unit the second pass does not reach keeps its first-pass row (ASK).
3. THE STOP RECORD names the share only when a first pass ran: `stop.unitShare = { firstPass: { units, minShareSeconds,
   firstOnly }, secondPass: { firstOnly, ran, decided, notRun, files: [{file, open}] (at most 200), skipped? }, units: [{
   file, unit, caller?, pass, phases, cpuSeconds, wallSeconds, for? }] (at most 2,000) }`.
   - cpuSeconds is the process group's CPU while the unit ran: the share of the jobs running at once is not split.
   - A run whose budget holds its units writes the stop of today.

## The control of a held witness (the lead's ruling of 23 Nov)
THE SHARE NEVER ENDS A RUN DURING THE CONTROL OF A HELD WITNESS. A lean that holds the first witness before its control
(held-witness-first: an ASK hold of kind 'held-witness') hands a hold that is no input boundary. When the share passes
during the control, or the injected cut names the unit then, the run goes on. It ends at the share once the controlled
witness is held, and then reads WITNESS. Otherwise its OWN bound of today ends it, with the words of today.
THE COST: the first pass may run over its share by one control. The record says so on the row:
unitShare.controlPastShare = { shareSeconds, cpuAtShare, cpuAtControlEnd, seconds }.
Found on the lead's joined head 28ce5ce630: the injected cut landed on y2's first hold, which came before its control.
y2 read ASK "held witness ... its control did not finish" (9 of 11, 3 runs of 3). With LEAN_BREAK=held-witness-first it
held 11 of 11. On this branch's own base the witness is handed after its control, so the cut cannot land inside it
there.

## How the two "inputs really compared" rules meet (the lead's change (c))

A first-pass-only same is ASK whatever K is. When K is also under COMPARED_FLOOR, the words add "under the floor of F",
as the budget skips' ASK does. A unit the second pass runs is decided by every rule of today, the floor included. Its K
counts the inputs compared after any budget skips.

## What the share does to the stability of two runs of one input

The shares follow the clock, so two runs of one pull request can differ in:
- which units get a first pass (the share is under the floor only while the budget is short);
- at which input boundary a first-pass cut lands (K);
- which first-pass-only units the second pass reaches.
The rows that can differ are the first-pass-only rows (ASK, and K in their words) and the rows the second pass decides
(ASK in one run, PASS-bounded or WITNESS in another). A WITNESS found on an input before the cut is a fact of the input
and stays. The record names the cause on both sides: the row's `unitShare` (pass, seconds, completed, drawn) and
stop.unitShare (the shares, the second pass's counts and files). Two runs that differ there differ for time, and say so.
A same that would hold across runs reads ASK in a run that cut it, never PASS-bounded: the share moves rows between ASK
and decided only.

## The forecast for the pull request of 808 units at 5,400 CPU s (a forecast, not a measure)

- The first share is 5,400 / (808 x CPU_PER_WALL 3) = 2.2 s of lane B a unit, about 6.7 CPU s.
- Every unit is begun in the first pass only if a unit's run up to its first completed input costs about that much on
  average, typed reading and loads included.
- The record holds no time to the first input. At the 4,800 s ceiling, today's run began 128 of 808 (about 37 CPU s a
  begun unit, at the floor).
- So the forecast is a range: from about 145 (if a first input costs what a whole floor unit costs today) to all 808 (if
  it costs 6.7 CPU s or less). It is measured by your run.

## What it does not do

- The first pass governs lane B's pair runs (runPair's worker). A new-code unit, a module evaluation and the typed
  reading run at today's bound in the first pass.
- A first-pass cut is a CPU reading of the worker (watchCpu's samples), never a count. The test's cut is injected
  (`LEAN_SHARE_TEST=first-cut:<regex of unit names>`: the named units end at their first hold), as draws-pass injects its
  cut.

## The measure (the lead's): PASS LINE, written before the measure

The four pull requests whose runs stopped on the budget at the usual ceiling, the switch off against on, on a measuring
machine:
- decided files are not fewer in any of the four;
- they are more in at least two;
- every lost file is read.
