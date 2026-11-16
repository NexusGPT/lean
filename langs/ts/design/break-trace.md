# break-trace: which mechanisms a run consulted (lane r3-attrib, 2026-11-16)

## What was missing
A decision's cause among the day's mechanisms could only be read from the words a mechanism leaves in a row; 133 of
172 newly decided files of the even and odd passes carried no single mechanism's words (m-go-kinds breadth.md).
A causal attribution turns each mechanism off in turn (LEAN_BREAK=<name>) and sees whether the decision moves; it
needs to know which mechanisms the run met at all.

## The rule
break.mjs `broken(name)`: with LEAN_BREAK_TRACE=<file> set, a name whose switch is consulted and answers "not broken"
is appended to <file>, once per process (one name a line; every process of the run appends to the same file). A
broken (listed) name is not traced. Unset, nothing is written and broken() answers exactly as before.

## Limits
- The trace is per run, not per unit: a run of one file's units (`--units <file>::*`) gives that file's set.
- A mechanism read through another switch than broken() (none known) is not traced.
- break.mjs is in the lowering's producer hash: the commit changes the identity of a run (once), not its rows.

## Test
tests/break-trace.mjs: a consulted switch traced once, a broken one not; unset nothing written; a fixture pull
request's pr.mjs rows the same with and without the trace (run folders, temporary file names and times aside); the
trace names mechanisms.
