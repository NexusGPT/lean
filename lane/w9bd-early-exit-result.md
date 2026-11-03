# Lane w9bd-early-exit: result

Branch `lane/w9bd-early-exit`, from lean 5d6fef8ef1. Commits:

- 8ef930f4ad: the three mechanisms, the pair and the test.
- f7bff5e7c6: `world_guard_path`'s break row lists the third mechanism that reaches its witness.
- 352048e414: `executed` counts a value site only when it evaluates a changed line itself (`own`), the gap the immich
  after-run showed.
- One more commit: this file and the design-note fixes.

Design note: `langs/ts/design/w9bd-early-exit.md`. Raw outputs: `lane/w9bd-early-exit/`.

## The cause (from per-input outcomes, all 30 inputs, both sides)

A unit that does a lot of world work before its changed line ends on every input at a world answer: a seeded fault
(1 in 12 per call), a dead varied answer read on, or a dead answer called (`x is not a function`). The world search
(w9l) starts only from an infected input, and an input that never ran the change is never infected. So nothing
searches past the exit, and the verdict (PASS-bounded, or some other change's witness) says nothing about the edit.
The table of where each hard id's inputs ended is in the design note.

## What was built

1. **fake-callable-member.** A member the running statement calls, and reads nowhere else, answers a handle, not a
   dead value (`exec/called.mjs`; `exec/fake.mjs` `Environment.calledHere`, `answer`, `drawn`). A typed member keeps its
   declared type. A member a vendored package lacks (zod 4's `z.email` against the vendored zod 3.25.76) is the
   recording proxy's member (`exec/fakes/lib/index.mjs` `withRecorded`).
2. **search-past-exit.** When no draw ran the changed code (`executed`: value probes, else reach probes), the world
   search climbs the draws themselves (`exec/search.mjs searchWorld`):
   - draws go furthest first;
   - moves go latest answer first, after a throw or a return;
   - a move is kept when the run goes further or first runs the change;
   - an infected run continues as a w9l climb.

   This stays within the existing budget.
3. **unreached-edit.** When no run ran the change, lane B's bound and the pr.mjs row carry `unreached: {statement,
   exit: {kind, in?, file, line, by?, world, inputs, of}}` (`exec/run.mjs` `exitOf`). The shape went to the lead in
   one channel message, which also says the checker's `harness/instruments_lean.py` ROW_KEYS must list `unreached`.

## Validators

### Pair `tests/pairs/early_exit_world`

On the base: lean at /root/lead-v4, whose code equals 5d6fef8ef1. `git diff 5d6fef8ef1 41338d1796` touches only a
README and a lane result file.

```
onKey exit=0 PASS-bounded -> /tmp/w9bd-base-onKey.json
labels exit=0 PASS-bounded -> /tmp/w9bd-base-labels.json
```

After (sweep line, then the test):

```
early_exit_world exit 0 secs 23.943725951 | TOTAL | 2 checks | ALL PASS |
w9bd-early-exit.mjs exit 0 secs 31 FAIL-lines 0 | w9bd-early-exit: 18 checks pass
```

(`onKey`: WITNESS; `labels`: WITNESS, `source: world`, from draw 21 with `fault:module:host-i18n.i18n.translate()#29 = ok`.)

### Each mechanism red under its break

```
LEAN_BREAK=fake-callable-member exit 1 | w9bd-early-exit: FAIL a member the vendored zod lacks (z.email) is a handle (undefined)
LEAN_BREAK=search-past-exit exit 1 | w9bd-early-exit: FAIL labels: WITNESS from an exit climb that takes a fault back (PASS-bounded, null)
LEAN_BREAK=unreached-edit exit 1 | w9bd-early-exit: FAIL the row says the edit never ran, and where every draw left (null)
w9bd-early-exit.mjs --break exit 1 secs 0 FAIL-lines 1 | w9bd-early-exit: FAIL a member the vendored zod lacks (z.email) is a handle (undefined)
```

Under `fake-callable-member` alone, `onKey` is PASS-bounded too: the test checks that run after the zod check.

### The named tests

```
opaque-unit.mjs --break exit 1 secs 1 FAIL-lines 2 | FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
w9k-new-code.mjs exit 0 secs 45 FAIL-lines 0 | the pair is green
w9ab-world-calls.mjs exit 0 secs 8 FAIL-lines 0 | w9ab-world-calls: 3 checks, 0 failed
w9ac-compare-literals.mjs exit 0 secs 7 FAIL-lines 0 | w9ac-compare-literals: 22 checks pass
new-unit-test.mjs exit 0 secs 66 FAIL-lines 0 | new-unit-test: 14 checks, 0 failed
w9l-bounded-and-moves.mjs exit 0 secs 58 FAIL-lines 0 | w9l-bounded-and-moves: 26 checks pass
search-inputs.mjs exit 0 secs 64 FAIL-lines 0 | search-inputs: 16 checks pass
w1h-new-units.mjs exit 0 secs 23 FAIL-lines 0 | every pair green
ls: cannot access 'tests/w9aj-numeric-conversion.mjs': No such file or directory
```

(`w9aj-numeric-conversion.mjs` is not on this base.)

### lib-break

Tree on 8ef930f4ad, then the base:

```
lib-break.mjs exit 1 secs 619 FAIL-lines 3 | lib-break: 21 rows, 3 failed
    | lib_zod | echoes | LEAN_BREAK=library-fakes | WITNESS -> WITNESS | FAIL (want WITNESS -> PASS-bounded) |
    | module_await | allowAll | LEAN_BREAK=module-await | WITNESS -> WITNESS | FAIL (want WITNESS -> ASK) |
    | world_guard_path | Fallback.uniformOf | LEAN_BREAK=w9ac-compare-literals,w9ac-falsy-last | WITNESS -> WITNESS | FAIL (want WITNESS -> PASS-bounded) |
base: lib-break: 21 rows, 2 failed   (lib_zod and module_await, the same two rows)
```

`world_guard_path` was new. Under the w9ac breaks, fake-callable-member lets the ordered climb pass the dead member
and reach the pair's real, replayed witness (`fault:this.globalCache.setData()#1 = ok`, `this.globalCache =
undefined`, 15 tries). Under all three breaks it is PASS-bounded again. Its break row now lists
`w9ac-compare-literals,w9ac-falsy-last,fake-callable-member`, the `tests/break.mjs` convention for a row more than one
mechanism decides, and its "why" says so (f7bff5e7c6).

### Re-checks on 352048e414 (`lane/w9bd-early-exit/tests-own.txt`)

```
w9bd-early-exit.mjs exit 0 | w9bd-early-exit: 18 checks pass
w9l-bounded-and-moves.mjs exit 0 | w9l-bounded-and-moves: 26 checks pass
w9ac-compare-literals.mjs exit 0 | w9ac-compare-literals: 22 checks pass
search-inputs.mjs exit 0 | search-inputs: 16 checks pass
w9k-new-code.mjs exit 0 | the pair is green
early_exit_world, world_await, world_guard_literal, world_guard_path, world_masked, world_masked_infect,
world_read_after_call, reach_absent, three_sites, field_sites: exit 0, ALL PASS
```

The full 153-pair sweep and lib-break below are on 8ef930f4ad / f7bff5e7c6.

### Regression sweep

153 pairs (`lane/w9bd-early-exit/pairs.txt`):

- w9ac's 141;
- every `world_*`, `fake_*`, `bridge_*` and `cause_*` pair;
- the new pair.

150 exit 0. The three failures are lane A rows, identical to w9ac's record of them on the base:

```
opaque_copied_argument exit 1 secs 9.372105955 | TOTAL | 1 checks | 1 FAILED |
opaque_for_in exit 1 secs 10.915741508 | TOTAL | 15 checks | 1 FAILED |
opaque_read_after_call exit 1 secs 44.874503542 | TOTAL | 28 checks | 1 FAILED |
```

The brief's "12 opaque pairs" are not named anywhere I found; every `opaque_*` pair (77) is in the sweep.

## The three hard ids, lean alone

Setup (`/root/lanes/w9bd-early-exit/hard3.sh`):

- `node langs/ts/check.mjs`, the ledger's unit, `--n 30 --seed 1 --dafny-seconds 30`.
- Parent: the PR head's file. Candidate: head + `mutant.patch`.
- Checkouts are my own copies under `/root/da-bench/w9bd/src`: immich and Checkmate copied from w9aj's sources at the
  PR commit, typescript-go fetched sparsely at dab5f2d710ae.

```
before  PASS-bounded -> /root/da-bench/w9bd/before/microsoft__typescript-go#3834~h3.json
after   microsoft__typescript-go#3834~h3 unit=Client.tryRestart exit=0 s=288 WITNESS -> /root/da-bench/w9bd/after/microsoft__typescript-go#3834~h3.json
before  PASS-bounded -> /root/da-bench/w9bd/before/immich-app__immich#32498~h3.json
after   immich-app__immich#32498~h3 unit=getAssetActions exit=0 s=17 PASS-bounded -> /root/da-bench/w9bd/after/immich-app__immich#32498~h3.json   (on 8ef930f4ad)
before  ASK client/src/Hooks/.lean_cand_useSettingsForm.ts: ASK(fake answering at module evaluation): z.email is not a function
after   NEW (records: new:coverage "no closed call of the unit ..."; new:coverage "every admitted input reached the world (25 of 25) ...")
```

- **typescript-go#3834~h3.** The edit's statement is completed after: the witness's parent line is 298
  `this.outputChannel.appendLine(vscode.l10n.t("Restarting language server..."));`, the mutant's dropped line.
  - It is found by an exit climb from draw 7: `arg0.extension = fake`, `arg0.extension.packageJSON = fake`,
    `arg0.asAbsolutePath()#1 = undefined`. The last makes `exe.path` absent like `this.exe?.path`.
  - No draw ran it, before or after (`statements: reachedByDraws 0`).
- **immich#32498~h3.** Not reached. The edit's statement is not completed on any input after.
  - The after-run on 8ef930f4ad is PASS-bounded with no exit climb (`world.tried 0`, no `pastExit`) and no
    `unreached`. Two draws build `const Rate = { …, onAction: ({ event }) => handleRate(…) }` before they throw. The
    object's initializer is a w9l value site whose lines include line 227, so those draws counted as having run the
    change, though the arrow never ran.
  - 352048e414 fixes this: a value site counts only when it evaluates a changed line itself. With the fix, the four
    value sites of line 227 read: the `Rate` initializer not own; `asset`, the conditional and `event.key` (inside
    the arrow) own.
  - That run on immich is not measured. From 15:10 the one-minute load stayed above 40 (38 to 194), and the rule
    holds a big-checkout run below 40. I stopped the gated run rather than leave it unattended.
  - What the fixed code should do there: the exit climbs start; past them, a drive of `onAction` meets `event
    instanceof KeyboardEvent` on a drawn event, false for every handle. So a witness would still need the true branch
    (`Number('')` vs `parseFloat('')`). If no climb reaches the change, the row carries `unreached`. This is open, not
    measured.
- **Checkmate#3288~h1.** The bench's path for this unit is the NEW path (the file is new in the PR; parent empty).
  Before: ASK, the module never loads. After: the module loads and the unit runs (NEW with its records). The mutant
  `||` -> `??` is in a unit no parent holds, so whether those records name it is the NEW path's question (w9k/w9al),
  not this lane's. On the pair path (parent = head) the verdict is WITNESS before and after, because `@/Validation/settings`
  is faked there.

## The dev count of the class

The dev records (`/root/da-bench/hour/s75-9873874f64-dab363-1/records/`) keep each lean row's verdict and reason,
not per-input outcomes, so "every input ends in a fake-raised throw" can be read only where a row's reason says it:

- 3 rows: n8n#42038~m1..m3 `promotion-changes.integration.test.ts` `describe(...)#1`, `parent: load failed: The
  "path" argument must be of type string. Received function s10xl`. A fake handed to node's path at load, so every
  input.
- The 53 NEW rows "every admitted input reached the world" are coverage notes, not throws. The 3 NEW rows "fake
  answering" skip 13 of 30 inputs, not all.

Before -> after: **3 -> 3 by the records**. None of the three is changed by this lane: a fake passed where a string
is required is not a member called. An exact count (PASS-bounded units whose every draw threw) needs lean re-run on
the dev units, which is a run on the 75's checkouts, and the rules forbid that; I did not do it. On this lane's own
runs the class shrank on the hard ids as above.

## CPU per unit, 20 pairs

The same 20 lane B pairs on the base (/root/lead-v4) and this tree, interleaved, `LEAN_STEP_CACHE=0`, user + sys of
the run and its children (`lane/w9bd-early-exit/cpu-time.txt`):

```
TOTAL cpu base 188.2 tree 199.8 ratio 1.061
```

Within 1.1x. Measured on f7bff5e7c6, before 352048e414. That commit makes more units exit-climb (those whose only
value of the changed lines was a function-holding initializer); its CPU on these pairs is not re-measured. The 10 pairs
and 5 tests re-run on it are in `lane/w9bd-early-exit/tests-own.txt`, all green. The largest single pair is `world_read_after_call` at 1.12x (97.8 s -> 109.5 s); its wall clock
(118 s -> 900 s) was under a machine load of about 100.

## Machine-rule notes

- My first "before" run of the three ids started at a one-minute load of 53, above the rule's 40 for a big
  checkout (immich). It had completed by the time I noticed. I kept its results as the "before" lines and stopped
  the gated re-run.
- The after-run of immich on 8ef930f4ad ran at a load of 38. Every other immich run waited for a load under 40.
- All runs used `nice -n 15`, one stream at a time. No bench run.
- I killed only my own processes, twice by a pattern that matched my own new command, which I then restarted.
