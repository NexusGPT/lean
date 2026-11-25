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

## A difference that holds at one place (the lead, 24 Nov)
Before, a replay answered `repeats` only when the fresh run gave both recorded results and the run with the clock and
the random source moved differed in the same fields with the same whole values. Two kinds of real differences answered
`does not repeat`:
- a result that carries a clock or random value beside the difference of the change (a record with a time stamp and a
  changed total): the field's whole value moves with the clock, so the two runs "differ in another way";
- a record whose results a fresh run does not give again (it was made in another state of the run that found it),
  while two fresh runs differ in one same way.
Counted on the stored rows of the full run that were replayed: 165 rows answer `does not repeat`; 57 of them (in 55
files) because the fresh run gives other results than the record, 8 because the moved run differs in another field.

Now the judge reads the PLACES of a difference (exec/replay-judge.mjs stablePlaces): a place is a path of keys into the
two results where the two sides differ (a leaf, a key one side lacks, two values of another kind). When the whole
judgement does not hold, a place where BOTH fresh runs (as recorded, then with the clock and the random source moved)
give the same pair of values is a difference of the change: `repeats`, judged `stable places`, with
- `stable`: the places (at most 8), each with both values as text; `stablePlaces`, `movedPlaces`: their counts;
- `rerecorded`: the fresh run's two results, when the record was not given again. The caller shows those, never the
  record: the record is not what the two versions give.
No such place: the old answers, word for word. A pair of values that moves with the clock or the random source is never
counted, so a difference the clock or the random source alone makes still answers `does not repeat`. Two records with
the same keys in another order differ at no place. The standard is the one of the whole judgement: two runs.
- A chance or clock call only ONE side makes (the lead's ruling of 24 Nov): the call is a place of the trace
  (`{op, path, args}`: no value, no site, so a line that moved changes nothing there) and both fresh runs hold it:
  `repeats`. The value the call made moves and is never counted. Both sides get one stream in a replay, so two sides
  that make the same calls never differ at a place of the trace; a difference in chance-made values alone still answers
  `does not repeat` (tests/witness-replay-chance.mjs value-only). Math.random is not on the trace: a difference it
  alone makes answers `does not repeat`. Before the ruling these pairs answered `does not repeat`: tests/witness-replay.mjs
  clock, tests/witness-replay-chance.mjs uuid, bytes and values, tests/witness-replay-batch.mjs the clock item, tests/witness-replay-module.mjs clock.
- Switch replay-stable-paths; tests/witness-replay-stable.mjs (and its row under the switch: red without the mechanism).

## Diagnostics for a difference that did not repeat

The final rejecting comparison carries nonrepeat version 1. For each side it pairs the original rendered observation with its replay, using witnessSides and SIDE_LIMIT, and names the first structural difference before abbreviation. A compact witness exposes only its recorded field. The ordinary replay is always present and an available varied pair is kept beside it. The route names the requested unit, invocation and input kind and any recorded through-path. No preceding unit is requested by exact replay. The wording and decision come from the existing comparison. LEAN_BREAK=replay-nonrepeat-detail removes only this diagnostic. The single and batch entries use the same judge.

### A numbered draw after an early seeded fault

When both direct sides end at the same fault recorded by the fake and the kept observations show both sides had returned, a numbered draw can be replayed with its original prefix. The seed and draw count must be known. Each trial runs the ordinary draw loop from zero up to the recorded index, under the existing bounds. The moved trial changes the clock and random stream only at the target. Both trials use the same witness judgment as a direct replay. A search recipe does not record the intervening fault and answer history. Its direct negative result carries that reason. The optional historyReplay record keeps the bounded direct and reconstructed observations and the route. LEAN_BREAK=replay-draw-history keeps the direct judgment.

### Retiring a failed witness and resuming a unit

A completed ordinary pair with equal observations retires the witness. A missing history, unstable moved comparison, field or full mismatch, and unavailable comparison do not. Exact replay tries the row's remaining kept witnesses in order. Its retirement ledger identifies each witness and its bounded evidence. It can authorize a separate search only when every kept witness retired. LEAN_BREAK=retire-ordinary-equal restores the first judgment.

The explicit exec/replay-resume.mjs entry consumes that ledger, the exact unit and the original plan under the caller's remaining CPU and wall budget. It sets the retired selectors aside. A fresh difference must pass exact replay. A bounded agreement needs positive common-input, complete reach and completing-floor evidence. Every verdict carries the count of retired inputs. The original search does not perform pre-publication retirement.
A history comparison can upgrade a direct negative to repeats. If history stops, its bounded copy of the direct comparison survives in the list supervisor. A missing history leaves the direct comparison in place too. The history stage has the item CPU allowance times the number of draws through the witness, capped at 240 CPU seconds, with its own three-times wall guard and the remaining call budget. The moved trial shares that allowance.

### Effective world choices of new witnesses

The witness records the fake's effective fault flag, untyped menu choice, typed generator seed, drawn-field bits and primitive demand index by operation, path and occurrence. A direct replay mounts the same bounded choice map on both sides. Unshared calls still run. A conflict at a shared site cannot establish a repeat. The map records draw decisions without serializing returned program values, and clock and random observations still vary on the stability trial. Ordinary and moved trials use fresh maps. A program or module evaluation can carry the same field. The recipe byte bound applies; an oversized capture gives its omission reason. LEAN_BREAK=witness-world-choices restores the original record and replay.

### Property order in a heap observation

A heap object with equal named values can still have different property order. When that is the only difference at the selected object, the search records the heap path and each ordered key list as the field “key order.” Long lists retain their length and a digest of their exact order. The ordinary and moved replays must agree on that projection at that path. Another stable field does not establish stable property order. Value changes, including a missing property against null, keep their existing projection. LEAN_BREAK=witness-key-order retains the old heap field.
