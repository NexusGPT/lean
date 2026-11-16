# walk-store (lane m-speed)

## What it fixes
On three.js#34402 at 3780 the writer took 1061 of the new-unit children's 2670 thread-CPU seconds, about 30 s on nearly
every member of VXGINode and VXGIVolume. A member's reach is its own walk joined with its constructor's (new-unit.mjs
unitWorld for a constructed receiver). Each unit runs in its own child, so each of the 16 VXGINode members walked the
same constructor reach again. The in-process memo (reachMemo, lane w9dv) holds one child's walks only.

## The mechanism
A walk read to its end (complete, nothing deferred, not stopped early, no resume left) is plain data: its entries, its
notes and their places, its bindings (load-binding-readers), its ranOnly and unloadedAt, its loadSpecs, readOn and
closers.
- The child hands each such walk to its parent (runNew's result `reachWalks`, taken off before the result goes on).
- The parent keeps it in the run's store (pr.mjs: `<run>/walks`; check.mjs `--walk-store <dir>`), one file per key,
  written whole by a rename.
- A later unit's child, on a miss of its own memo, takes a stored walk when the key matches and every file the walk read
  still holds the same text (sha256 per file).
- The key: the memo's own key (the unit, own, the faked packages, the load's reads and asks, the kinds, the linked
  graph), the candidate's path, the compiler options, the switches (breakList) and the walk's code (new-unit.mjs,
  new-test.mjs, reach.mjs texts).

A walk taken is the walk the child would have read: the same data, wrapped for its load by the same wrapWalk. A walk
cut short is never kept (its resume holds live state), so a cut walk is always walked again.

The store needs read access for the child (exec/run.mjs workerReads: the store directory, as for compiled-graph).

## Switch
LEAN_BREAK=walk-store, or reach-steps-once: every child walks, nothing kept, as before.

## Proof
- tests/walk-store.mjs: Box.get keeps its finished walks (2); Box.twice's child takes its constructor's from the store
  (taken 1), and its result equals the one it has with no store (14805 characters each). --break fails.
- three.js by hand, with the time fields stripped:
  - VXGINode.set_bounces with the store (taking get_bounces's constructor walk) equals its run without: writer
    14.6 s against 26.2 s.
  - get_bounces again with the store (both walks taken) equals its run without: writer 4.6 s against 27.6 s.
  - get_bounces filling the store equals its run without.
- The PR at 3780: see the dossier.
