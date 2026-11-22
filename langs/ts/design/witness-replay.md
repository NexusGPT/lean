# The replay of one recorded witness input (lane m-hard-survivors, 21 Nov)

## Why

A WITNESS row rests on one input and two results. The checker's "replay" today is a second search, and no code reads
its result. A second search that finds nothing does not refute a witness, and one that finds it again does not show
that the recorded input repeats.

## The entry

    node exec/replay-witness.mjs --parent p --candidate c --unit u --witness <row or witness json> [--seed s] [--n n] [--ms ms] [--no-project | --project t]

It runs the one input on both versions through lane B (exec/run.mjs runPair with `opts.replay = { input, vary }`). Past
the plan and the observed phase, runPairOnce mounts that drawn input on fresh environments, exactly as its draws and its
witness control do (mountSides), and observes both sides once. There is no draw loop, no search and no record. It
returns `{ verdict: 'REPLAY', replay: { input, args, parent, candidate, harness, differences } }`.

Two replays:

1. As recorded. Lane B's clock and Math.random are seeded streams, so they repeat by construction.
2. With the clock's stream (fake.mjs clock, `env.replaySalt`) and Math.random's stream (`env.replayRng`) of both sides
   moved. Every other answer of the world is drawn as before.

## The result

- `repeats`: the input drawn again gives the recorded arguments and both recorded results. With the clock and the random
  source moved, the two results differ in the same fields (fieldDifferences) with the same values on each side.
- `does not repeat`, in any of these cases:
  - the two results are equal;
  - they differ from the recorded ones;
  - with the clock and the random source moved, they become equal or differ another way. Then the difference follows
    the clock or the random source.
- `cannot be replayed`, with the reason, never a guess:
  - an input that is not a drawn one (a search's or the world's changes are kept only as text; a program run);
  - a draw that does not give the recorded arguments (another plan: n, observed calls, lean head);
  - a stop of the harness.

Exit codes: 0 repeats, 1 does not repeat, 3 cannot be replayed, 2 an error.

## Limits

- A difference of the change that also carries a value of the clock or the random source reads `does not repeat`.
  This is the conservative reading.
- Inputs made by the search or the world search are not replayed.

## Normal runs

Every change acts only under `opts.replay`. The clock's seed is `s ^ 0x636c6f63` exactly as before unless `replaySalt`
is set.

## Test

tests/witness-replay.mjs.

## The row that keeps only its difference (80e4c56a0b)

A drawn witness whose row keeps no full results is judged by its `where`: the field, the path at it, and each side's
value. The replay gives its own difference at that field, with its sides as every witness gets them (firstDifference,
then observedSides). A module unit is named as not replayed.

## Many witnesses in one process (the list entry)

    node exec/replay-batch.mjs --list <items.jsonl> [--item-seconds 60] [--call-seconds 3600]

Each line of the list file is `{ parent, candidate, unit, witness | witnessFile, project?, seed?, n?, ms? }`. `witness`
is a row or a witness, as the single entry takes it.

One child process, exec/replay-batch-worker.mjs, runs under the union of the reads every item's run needs, which is what
run.mjs workerSandbox gives for one run. It judges the items in order with the single entry's judgement
(exec/replay-judge.mjs). Each replay is a run of lane B in that process (runPair inProcess with opts.replay), so the
types the process read serve every item that shares them.

Output is one JSON line per item, in the order given, with the three words, the item's own CPU seconds and the CPU lean
spent reading types during it. A final line `{ done: true, items, answered, results, readingSeconds, cpuSeconds,
wallSeconds, processes }` ends it.

Bounds:
- An item past `--item-seconds` of the child's CPU, or three times that of wall, ends the child. That item answers
  `cannot be replayed` with the bound, and a new child takes the items after it.
- Past `--call-seconds` of wall, every item not yet answered answers `cannot be replayed` with the call's bound.
- A child that exits during an item: that item answers `cannot be replayed`.

So every item gets a line. Exit code 0 means every item has its line; 2 is a usage error. A caller that finds an item
without a line counts it as `cannot be replayed`.

Isolation: each replay mounts fresh environments (mountSides), so no item sees another's module state, fakes, clock,
random stream or world answers. tests/witness-replay-batch.mjs checks this with two units of one module: the first
writes a binding the second reads. It also checks the clock and random cases inside a list.

## A replay that throws, a witness with no input (m-hard-ask, 22 Nov)
- The list entry's child answers a throw with its message and the first frames of its stack that lie inside lean
  (exec/replay-threw.mjs threwLine: at most 3 frames, 600 characters; lean's own names made one, lean's folder as
  `<lean>`). In the replay run of 22 Nov (rep4) one witness answered `the replay threw: Cannot read properties of undefined
  (reading '0')` with no place, so its cause could not be read.
- The judge answers a witness with no input `cannot be replayed: the witness holds no input`; it threw before.
- Switches replay-threw-frames and replay-no-input; tests/replay-throw.mjs.
