# walk-queue (lane m-speed)

## What it fixes
The writer's resumed reach walk (exec/new-unit.mjs unitWalk walkOn) on three.js#34402 sampleDirectional took 36.4 s.
26.4 s of it was walkOn's own loop (self time, an inspector profile in the child). The walk takes owners with
`queue.shift()`, and `enqueue` pushes the whole closure of each root, duplicates included. A shift moves every element
left, so the walk was quadratic in the queue's size.

## The mechanism
walkQueue (exported for its test) is the same first-in, first-out queue:
- A head index takes the next owner. The taken slot is cleared, and the array is compacted when more than half is taken.
- A bound putting an owner back steps the head back.
- A push of an owner the walk already walked is not kept: the walk skipped such a copy when it came to it, and walked
  is permanent.
- A push of an owner still waiting is kept. Its first copy may be deferred (deferOwner), and the original walk then
  reads the later copy at its own place. A first version that dropped such copies walked a different order; the test
  found it on 39 of 40 seeds.

Every owner is walked in the same order as before. A pure speed change: rows equal.

## Switch
LEAN_BREAK=walk-queue, or reach-steps-once: the array's own push, shift and unshift, as before.

## Proof
- tests/walk-queue.mjs: on 40 seeded walks with duplicates, owners already walked, deferred owners, a bound that puts
  an owner back and resumes, and the deferred read on, the walk order equals the array's on all 40, and fewer pushes
  are held. --break fails on the push count.
- three.js#34402: see the dossier.
