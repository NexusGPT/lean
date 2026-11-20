# reach-agree: a row's own records about "did the changed code run" agree (lane m-reach-reach-agree)

Three records of a lean row say whether the changed code ran: the reach record (reach-row.mjs reachOf: the changed
statements an input completed, from their probes), the behaviour records' gap words (exec/behaviour.mjs: a statement
that only built a function no run called is status `built`), and the exit record (run.mjs bound.unreached, kept on the
row as noRun: no run, drawn or searched, ran the changed code). On the stored rows of the 447 they disagreed, and the
decision followed the kindest one (the lead's count, /root/fast/reachcount.py; m-tail-proof bounded-none-called.md).

1. A changed statement that builds a function no run called is not reached: reachOf takes it out of the reached count
   and names it among the lines not reached by its first inner line (`builtNotCalled`). LEAN_BREAK=reach-built-inner.
2. A PASS-bounded row with no reach record says nothing of what its inputs ran: lean asks (reachRule; pr.mjs calls it
   also when reachOf gives none). A nested unit covered by its enclosing one keeps its row. LEAN_BREAK=reach-required.
3. noRun against the reach count: executedOf (run.mjs) answers from the value sites' own evaluation when the unit has
   value sites (`ranOwn`), else from the changed statements' probes; worldStarts carry the same per draw. Where the
   probes completed a changed statement, the exit record read a different question: noRun is dropped and the row says
   why (`noRunDropped`). With none completed the two agree and noRun stays. A WITNESS's runs differ, so a run reached
   the change: noRun is dropped on it, saying so. LEAN_BREAK=reach-norun-agree.

Test: tests/reach-agree.mjs, one case each by assertion (red on b1a7dea8b7: 4 of 8, the 4 controls pass).
