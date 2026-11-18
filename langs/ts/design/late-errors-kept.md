# late-errors-kept: a run keeps a bounded number of late errors (lane m-merge-lean, 18 Nov)

**What failed.** budget-input's switch-off fixture fires 30,000 `fetch(String(i))` on an odd input, never awaited; each
rejects late ("Failed to parse URL"). Since f08c9edc9f (design/late-after-run.md) every error after a unit's run is kept
as the unit's and written to stderr: 40,000 entries in `bound.lateAfterRun`, 17 MB of stderr. budget-input's own child,
spawned with the default output buffer, never returned a verdict (exit null).

**The rule.** A run keeps the first `LATE_ERRORS_KEPT` (8, design/constants.md) late errors in their order, each in full
as before, and one line counting the rest: "and N more late errors of this run, not kept". The same holds in each bucket:
the late errors during a run's inputs (the trace's `late-error` records), those after a unit's run (`lateAfterRun`, and
their stderr lines), and those between a pull request's units (the next row's). The first few name the kind of failure;
the count says how many there were. The bound depends on nothing of the unit. LEAN_BREAK=late-errors-kept: every one, as
before.

**Test.** tests/late-errors-kept.mjs, on the fixture's own child with the default bounds:
- the child ends inside 60 s;
- the verdict is unchanged in kind (ASK, "input 1: parent budget: more than 20000 environment operations");
- at most 8 late errors are kept, plus the counting line;
- stderr stays under 64 KB.
On a3b6ff497c it fails 3 of 5: no bound, 40,000 kept, 17,560,000 bytes of stderr. Under the switch 2 fail.
tests/budget-input.mjs is green again.
