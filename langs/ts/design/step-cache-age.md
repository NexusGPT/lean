# The step cache's bound (lane m-merge-lean)

**What was wrong.** `tests/stepcache.mjs` keys a step by its content and a producer hash over lean's sources. Every
change to those sources gives a new producer hash, so the steps of the old one are never read again, and nothing removed
them: the cache only grew, and on 19 Nov the lead removed old step and lowering files on the pass machines by hand.

**The bound.** When a run of the suite ends (`tests/run.mjs`, the whole suite or one pair run by hand; never a pool
child that writes `--result`), `sweepStepCache` removes each entry that

- no run has read or written for `STEP_CACHE_MAX_AGE_MS` (24 hours; a hit now touches its entry, so the age counts from
  the last use), and
- whose recorded producer is not this lean's own for the entry's kind (`exec`, `translate`, `spec`, `all`, or the Dafny
  and Z3 versions for `dafny`).

An entry of the running producer is never removed, however old. An entry stored before this change records no
producer and goes by age alone, as does a writer's temporary `.next` file left by a killed process. A file the cache
did not write (a name that is not `<key>.json` or its temporary form) is never touched. The run prints one row,
`| STEP CACHE SWEEP | <n> removed (<bytes> bytes) ... |`, before its `TOTAL` row.

**Why 24 hours.** It is one constant, chosen so that the age alone keeps every entry another run still in progress may
read again. Another lean (another producer) may be running on the same machine with the same cache. The longest suite
run saved on machine 1 took 1543 s (about 26 minutes, `/root/fast/q29-full.out`), so 24 hours leaves a margin of more
than fifty times. A lean that has not run for a day starts its steps again; it never reads an old answer, since the
key holds the producer.

**What it does not do.** It does not bound the cache's size: one producer's own steps stay, however many. There is no
lock: a run that reads an entry while another run removes it gets a miss and runs the step again.

**Switch.** `LEAN_BREAK=step-cache-sweep`: nothing is removed and a hit does not touch its entry, as before.
`tests/step-cache-sweep.mjs` plants the entries in a fresh cache and runs one pair through the real entry point.
