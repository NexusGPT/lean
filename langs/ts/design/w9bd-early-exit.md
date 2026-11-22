# w9bd: a world answer that ends every input must not mask the edit

Lane w9bd-early-exit, from lean 5d6fef8ef1. Three mechanisms, each behind a `LEAN_BREAK` name registered in
`tests/break.mjs`: `fake-callable-member`, `search-past-exit`, `unreached-edit`. Test: `tests/w9bd-early-exit.mjs`.
Pair: `tests/pairs/early_exit_world`.

## The cause

Lane B runs a unit on 30 drawn inputs against the fake world (`exec/fake.mjs`). The world answers an untyped read
from the varied menu: a handle about 55 % of the time, otherwise a dead value (null, undefined, [], '', 0, false,
true). Any call into the world faults on a seeded 1-in-12 draw. A unit that does a lot of world work before its
changed line can therefore end on every input at a world answer: a fault, a dead value read on, or a dead value
called. The change behind that point never runs. The draws agree, and the world search (w9l) starts only from an
*infected* input, one where the changed lines' values differ. No input ran the changed lines, so none is infected and
the world search climbs nothing. The verdict is PASS-bounded, or a witness of some other change in the unit, and
neither speaks of the edit.

These are the per-input outcomes on the three hard ids (my checkouts, the ledger's unit, parent = PR head, candidate
= head + mutant, `--n 30 --seed 1`):

| id | where every input ended | the leaf of the exit |
|---|---|---|
| immich#32498~h3 `getAssetActions` | before the return, on all 30: seeded faults on `readPreloadedQuery`, `getSharedLink` and the ~40 `$t(...)` calls; dead answers along `readPreloadedQuery(..).machineLearning.clip.enabled`; `$t is not a function` (a drawn argument) | each fault (`fault:<call>`) and each dead member answer; line 227 is inside the `onAction` arrow, so it runs only when the unit returns and lean drives the actions it handed out |
| typescript-go#3834~h3 `Client.tryRestart` | ~half on the receiver's `!this.client` reject path; the rest in `getExe` on `config.get is not a function` (a dead answer for a member the statement calls), dead call results and faults | the member answer `getConfiguration()#1.get`, the call result `getConfiguration()#1`, the faults; past them, the branch `exe.path !== this.exe?.path` |
| Checkmate#3288~h1 `useSettingsForm` | the module never loads (new file, the NEW path): `z.email is not a function` | lean vendors zod 3.25.76 and the project declares zod ^4.1.11, so zod 3's namespace has no top-level `email` |

## 1. fake-callable-member: a member the running statement calls answers a function

`exec/called.mjs` (new; `calledTable`, `callsMember`, `noteSource`) reads each loaded file's statements, by the key
`exec/patch.mjs statementMarks` gives their sites (start line and text). It lists the members a statement calls and
reads nowhere else. A call `a.m(...)`, `a?.m(...)` or `a.m<T>(...)` counts. These do not: an optional call
`a.m?.(...)` (it asks whether `m` is there), a member the statement also tests or passes (`if (o.m)`, `typeof o.m`,
`f(o.m)`), and a call inside a nested statement (which has its own site). A concise arrow body belongs to the
statement it is written in, because it runs under that statement's mark. `exec/run.mjs compileWithSites` notes each
compiled source.

`Environment.calledHere(path)` (exec/fake.mjs) is true when the path's last member is called by the statement now
running (`siteState.current.site`). `Environment.answer` and `Environment.drawn` then answer a handle instead of
drawing from the menu. The handle's call answers as every world call does: a handle or a dead value by its draw, a
fault on its seeded draw, the full-world rule. Rules kept unchanged:

- A typed member keeps its declared type: `Environment.typed` is untouched, so a member the `.d.ts` declares as a
  non-function stays as declared.
- A world recipe's answer stands: the world search may still set the member absent.
- The answer is recorded in `answered` as `fake`, a world ask the writer (w9al) can restate.

The vendored libraries get the same rule (`exec/fakes/lib/index.mjs withRecorded`, called from `libraryFake`). A
member the vendored package does not hold is the recording proxy's member, `module:<spec>.<name>`, as the date-fns row
already answers a function it did not vendor. This covers the module object and the plain namespace objects it holds
(`z` of zod). A function module (dayjs, lodash) and every value the package's code makes stay the package's own. A
frozen data field is answered as it is (a Proxy invariant). It is the honest answer when the project imports another
version than the one vendored (zod 4's `z.email` against the vendored zod 3): lean has no model of that member, and
the recording proxy is what lean answers for every package it has no model of.

Not covered: a dead answer that is a *call result* whose member a later statement calls (`const config =
getConfiguration(); config.get()`). That is dataflow across statements, and is left to the world search below. A
drawn argument the unit calls (`$t: MessageFormatter`, an unresolved type) belongs to the draws (lanes w9at/w9au).

## 2. search-past-exit: an exit on every input is a search target

`exec/search.mjs searchWorld`: each start now carries `executed`, set by `exec/run.mjs executedOf`. It is true when
an *own* value probe on the changed lines fired on either side. A w9l value site is own (`valueSites`, `own`) when it
evaluates a changed line itself: a token of a changed line lies in it outside every function the value only creates.
A property's name and the punctuation do not count, because they evaluate nothing. Where the changed lines hold no
value site, `executed` is true when a changed statement completed (the w9i reach probes). It is null when no probe can
tell. The `own` rule exists because building a value is not running the edit inside it. immich's `const Rate = {
title: …, onAction: ({ event }) => handleRate(…) }` is built on two draws. Its initializer is a value site whose
lines include the changed line 227, but the arrow never runs: the initializer is not own, and the three sites inside
the arrow are.

When every start has `executed === false`, the search climbs the draws first ("exit climbs"):

- **Order.** Draws go by statements run, most first, ties by draw order. The draw that ran furthest stopped nearest
  the change.
- **Moves.** The same menu as an infected climb (`worldMoves`, `ALTERNATIVES`): a fault taken back, a dead value made
  a handle, a handle made absent. The latest answer comes first whether the run threw or returned, because the exit's
  leaf is what the run read last before it left: the answer its throw was raised on, or the answer the branch that
  returned tested.
- **Keep rule.** A move is kept when the run goes further (more statements ran, or as many and more of the world
  answered), or when it runs the change for the first time.
- **Hand-off.** A run that runs the change and infects continues as an infected climb with the w9l rule. A
  difference is a witness after the replay, `source: world`.
- **Budget.** The exit climbs share the world search's existing budget (n inputs, a quarter of the unit's seconds,
  12 tries per climb). The infecting leaf changes (w9l) get what is left.

The summary carries `pastExit: { climbs, reachedChange }`. Under LEAN_BREAK=search-past-exit only infected draws are
climbed, as before.

What the exits' leaves are, and what this reaches:

- `labels` in the pair: an `await i18n.translate(k)` per key over 50 keys rejects every input at a seeded fault.
  The leaf is the fault; one move takes it back and the sides differ.
- typescript-go: the leaves are the dead answers and faults in `getExe`, then the branch `exe.path !==
  this.exe?.path` at line 294.
  - One move (`arg0.extension = fake`) takes a draw from a throw in `getExe` to the `return false` at line 294.
  - Climbing from that return, the latest answers come first. `arg0.extension.packageJSON = fake` and
    `arg0.asAbsolutePath()#1 = undefined` leave `exe.path` undefined, equal to the unset `this.exe?.path`.
  - The run passes the branch and the parent's line 298 (`appendLine`, dropped by the mutant) runs. The sides differ
    in the trace there: WITNESS, `source: world`, from draw 7.
  - The two reads are equal through absence. When a value computed from the world must equal a receiver's non-absent
    field, no answer in the menu makes them equal; a guide would have to set the field to the computed value. That
    case stays out of reach.
- immich: the faults and dead answers before the return. Whether the climbs get the unit to return and its drive to
  run line 227 is measured in the result file. A drive that does run it then meets `event instanceof KeyboardEvent`
  on a drawn event, false for every handle.

## 3. unreached-edit: the record says so

When the world search ran, no run (drawn, input-searched or world-searched) ran the changed code, and every start has
`executed === false`, lane B's bound carries `unreached`. pr.mjs copies it onto the row:

```
unreached: {
  statement: { side, line, endLine?, statement? },     // the first changed statement (search.mjs statementOf), else the first changed line
  exit: {
    kind: 'throw' | 'return',
    in?: 'drive',                                      // the unit returned; a function it handed out threw when driven
    file, line,                                        // the statement it left at (file relative to the project root)
    by?: 'fault' | 'engine' | 'program',               // a seeded fault of the world, the engine on a value, the program's own throw
    world: 'fault:<path>' | '<path> = <kind>' | null,  // the fault, else the world answer the run read last
    inputs, of                                          // the draws that left there, of the draws that ran
  }
}
```

`exit` is the exit most draws share, ties by first sight (`exec/run.mjs exitOf`). The checker's ledger reads the row's
`unreached` to name "edit never executed" instead of a repeat or a pass. The checker's `harness/instruments_lean.py`
ROW_KEYS must list `unreached` for the instance file to keep it (told to the lead).

## Functions touched

- `exec/fake.mjs`: `Environment.answer`, `Environment.drawn`, `Environment.calledHere` (new).
- `exec/called.mjs`: new module (`calledTable`, `callsMember`, `noteSource`).
- `exec/fakes/lib/index.mjs`: `libraryFake`, `withRecorded` (new).
- `exec/search.mjs`: `searchWorld` (exit climbs, the keep rule, the move order of an exit climb, the summary); `valueSites` (`own`).
- `exec/run.mjs`:
  - `compileWithSites` (notes the source); `siteState.v`, the value probe (`ranOwn`); `mountSides` (resets it);
  - in `runPairOnce`: `executedOf`, `exitOf` and `engineRaisedError` (new); the world starts and runs carry
    `executed`; the input search's runs count toward it; `bound.unreached`.
- `pr.mjs`: the row's `unreached`.
- `tests/break.mjs`: the three names.

(22 Nov) With fault-once on (59a176a254) a seeded fault is drawn once per call site, so the take-back (the exit climb, the fault starts of hs-reach-state.md) acts only on a run that ended at a seeded fault at a site no earlier run passed; tests/w9bd-early-exit.mjs checks it with fault-once held off. Count on candidate 40's pull-request pair rows (359 rows, out/rw/c40 of m-merge-lean): 1 row with bound.world.faultStarts >= 1, 0 rows whose witness takes a fault back; the other pairs' rows were not counted (no stored records).
