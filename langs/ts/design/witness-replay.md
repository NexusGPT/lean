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
