# A world number met with the clock's reading is a survivor search move (survivor-clock-meets, 30 Nov)

## What was read

A real unit hands out a function that sets a header to `Math.ceil(Math.max(0, resetMs(x) - Date.now()) / K)`, with the
time answered by the world (`x.resetTime?.getTime()`). The planted version changes `Math.ceil` to `Math.trunc`. lean's
written tests stated `getTime` answers that were small numbers (-44, 72, 143). lean's fake clock reads about 1.7e12 ms,
so the difference was always negative, `Math.max` clamped it to 0, and both versions asserted the header "0". No move
gave the time a value near the clock: meetTable (exec/search.mjs) records meets only at compares and at absorb or flag
operands. A difference and a `Math.max` are neither.

Stand-in (tests/fixtures/survivor-clock-meets, my own text): `Gate.wait` hands out `(t, out) => out.header('Wait',
Math.ceil(Math.max(0, t.until.getTime() - Date.now()) / 1000).toString())`. Before this rule, both versions write the
same body: getTime is stated as 0, the header is "0", and the conversion mutant is killed 0 of 1.

## The rule

Where the writer's run reads the clock and a number the world answered meets that reading in a difference, the run
records a meet. The meet gives that answer the reading at offsets taken from what the run itself read:
- one ms below and one ms above the reading (the fallback when the run read nothing else);
- for each number the difference meets next in its statement (the other side of a `/`, `*`, `%` or order compare holding
  it, with no function between), half of that number and one and a half of it past the reading.

No offset is tuned to one divisor. The survivor search's moves for a start include the clock meets of the start's own
run.

Parts:
- exec/search.mjs meetTable: the kinds `clockdiff` (a `-`; its operands are held by `state.ma` and `state.mb`) and
  `clocknext` (the number the difference meets next, read by `state.mk`).
- worldMeetRead: a clock meet's moves are made whether or not the answer was drawn untyped.
- exec/run.mjs: the writer's run keeps its `Date.now` readings (`clockReads`). `mb` finds the world's operand, a number
  or a handle the difference coerces, by identity among the run's answers (env.cache and env.callAnswers, the last
  match). `mk` adds the half and one-and-a-half offsets.
- exec/new-unit.mjs: `changes(..., { own: true })` runs a survivor's start once with its meets kept. A draw's meets alone
  hold no clock meet.
- exec/fake.mjs `drawn`: a recipe's change at a drive's call answer (`drive#k.arg0.until.getTime()#1`) is applied on
  every writer run (`writerDraws`: the case's run, its rerun and a mutant's replay alike). Rule 1's member pattern
  (design/drive-draws-answered.md) leaves out call answers, so before this the move ran without effect.
- exec/new-test.mjs survivorSearch: the clock meets are tried first. On a constructed receiver they pass the fence only
  at an argument the test hands (the method's own, or a handed-out function's). `clockMoves` counts the runs they made.

The writer's gates judge every run as before: admit, same load, the original repeats, and the mutant's replay differs.

## Scope and what stays

- Writer only. The hooks act only on armed writer runs (siteState.writerTruth). The drawn change acts only on writer
  environments (writerDraws).
- The pair path's meet table also gains the two kinds, so its probe text wraps a difference's operands. Its hooks return
  each value unchanged and record nothing there.
- The kill count, `confirmed` and what a record reports are unchanged.

## Measured

On the stand-in (`--n 30`), with the rule:
- the ceil version keeps one searched case, `world drive#0.arg0.until.getTime()#1 = <reading + 1>`, which tells apart
  the arithmetic and numeric-conversion survivors;
- the written header is "1" for ceil and "0" for trunc, for the same stated time;
- check 3 of 3 on each version.

With LEAN_BREAK=survivor-clock-meets: no clock move, header "0" on both.

tests/survivor-clock-meets.mjs: (1) a conversion survivor is told by a move at a drive's call answer; (2) the two texts
differ at the header; (3) each text passes its own check. --break fails (1) and (2).
