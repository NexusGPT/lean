# Inputs from observation: a unit's inputs come from observed calls first, from declared types second

Lane w9cz, 2026-11-04. Code: `exec/observed.mjs` (finding the tests, the wrapped run, the recorded calls, their
revival), `exec/new-tests.mjs` (the runner model's observe mode, the QUnit dialect), `exec/run.mjs` runPairOnce (the
input ordering: observed calls as inputs 0..k-1, the drawn inputs after them, seeded as before), `pr.mjs` (the PR's
tests handed to every paired run, the lint-refused ones too). Pairs: `observed_opaque`, `observed_untyped`,
`observed_stubbed`, `observed_none`; the suite `tests/w9cz-inputs-from-observation.mjs` (with `--break`).

## The issue this replaces

Lean drew a unit's inputs from its declared types alone (`exec/declared.mjs`, `exec/spec.mjs`, `exec/gen.mjs`). Where
the types gave no value (a package type with no declarations in the checkout, a JavaScript parameter with no type, a
type cut by the depth bound, an `any`), lane B shaped a draw by the unit's own reads or handed it a handle of the world,
and the row read PASS-bounded with the refusal beside it. Each such shape got a rule of its own this week (a proposed
type per untyped parameter, a stand-in for a type that admits no input, one construct at a time in the translator, the
repository's own compiler options). The owner called that overfitting: every rule narrows one refusal and the next one
stands behind it.

The repository already shows how its units are called: its tests call them with real values. Lean ran a test file for
the `new:test` records (a test the PR adds that names a unit no parent holds) and read nothing else from it. This lane
takes the calls those tests make as the unit's first inputs, on every paired run.

## The mechanism

1. **Finding the tests** (`findTests`). A test file is one whose name or a folder of its path says so (`test`, `tests`,
   `spec`, `specs`, `__tests__`, as a name segment or a folder), under the nearest package folder above the unit's
   module. The files whose imports reach the unit's module are kept: an import is followed by the repository's own
   resolution (`common.mjs resolveFrom`: relative paths, tsconfig `paths`, workspace package names), through the files
   in between (depth 6), as the runners' `related` rules follow it (vitest `related`, jest `--findRelatedTests`). The
   search reads each file's text once and resolves only the specifiers that name a frontier file's stem, so a package of
   thousands of files costs a read, not a resolution, per file. The PR's own changed tests join whatever their imports.
   The unit's module is any of the candidate, the parent and the checkout's own copy of the file (pr.mjs reads the head
   from a temporary sibling; the tests import the repository's name).
2. **The wrapped run** (`observeCalls`, `wrapText`, `makeRecorder`). The module's own text takes one statement at its end
   that replaces the unit's binding by a Proxy of the recorder's: a free function (`f = __o.fn(f)`, a `const` of that
   name read as a `let`), a class member (`__o.member(C.prototype, 'm')`, a static on `C`), a constructor (`C = __o.cls(C)`),
   a member of a module-level literal (`__o.member(obj, 'key')`). The text is the file's virtual text for the run
   (`new-unit.mjs setVirtual`), compiled into a source map of this run alone, so no other run meets it. The files run one
   at a time under the runner model's observe mode: every test of a file whose imports reach the unit runs (a call
   through a helper is a call), the file's stubs run as the runner runs them (`vi.mock`, spies, fake timers; the files
   the PR-test records set aside as not modelled), and no test is judged: a failing assertion is not a record, the
   calls made before it are. Each call records its arguments by value (`capture`: fake.mjs render's vocabulary where it
   has one; a class instance by its class name and own fields; a function, a symbol, a promise, a value of lean's world,
   a cycle, a value past the depth or size bound as a handle), its receiver's own fields, what it returned or threw
   (an async result when it settles), and the world requests made during the call (the environment's trace). The
   observation takes a share of the unit's CPU bound (`OBSERVED_SHARE`, a quarter) and at most twelve files; past the
   share the record says where it stopped.
3. **The inputs** (`reviveCall`, `fillReceiver`; run.mjs mountSides). The recorded calls, deduplicated by value, the
   top-level ones before the nested (a recursive call records its inner calls too), at most n, are inputs 0..k-1 of the
   paired run: on each side the values are revived afresh in that side's environment (an instance on the prototype of
   the class of that name the side's loader met, else a plain object of its fields; a handle as `env.fake('obs#i.argk…')`,
   the same path on both sides), a method's receiver fields are set on the side's receiver without a trace record, the
   world is entered as for a draw. The drawn inputs follow as inputs k..n+k-1, seeded exactly as before (input k is draw
   0): a unit with no observed call gets the rows it got. The search starts from the observed inputs' branch hits as it
   starts from the draws', and its leaf changes take the observed values as their start (`changesOf` reads the mounted
   inputs). Admission is not by declared type: the record says whether the declared types admit the value
   (`admittedForm`); the value is an input either way.
4. **The record.** `bound.observed`: the calls the tests made, the number replayed, the files run (relative path, depth
   of the import chain, whether the PR's, tests and calls per file, a note where the file did not load or run), what was
   found (direct, transitive, PR tests, recorded), and per replayed input its file, its test, whether the declared
   types admit it and whether it holds a handle; `bound.states[i].observed` and a witness's `observed` name the test
   that made the call; `bound.inputs` says the observed calls come first; the unit record's draws carry the family
   `observed call` (the behaviour record of lane w9ct, when it lands, reads the family per input from there). No
   timing field: two runs of one pair are byte-equal.
5. **What a refusal becomes.** The lint's refusal (`refused:untyped-js`, `refused:ts-strict`, `read-after-call`) is lane
   A's; lane B runs as before, now on the observed calls first, so a row the types could not feed carries the verdict
   the repository's own values give, with the refusal beside it as the reason no drawn input of that type joined. A
   unit no test reaches says so (`bound.observed.calls` 0, `files` empty) beside what the draws did. pr.mjs hands the
   PR's tests to the lint-refused units' runs too, which it did not before.

## What is not a rule

Nothing names a repository, a package, a global, a construct or a runner's product. A new test dialect is added to
`makeRunner` (this lane: QUnit, whose test callback takes the assert object and whose `assert.async()` hands out a done
function the runner waits for), never to a rule. A test file whose dialect the model does not hold runs to the first
feature it lacks (a `Gap`), and the calls made before it stand.

## Breaks

- `w9cz-observed`: no test is found or run (every row as before: the pairs' WITNESS turns PASS-bounded).
- `w9cz-observed-replay`: the calls are recorded (`bound.observed.calls`, `notReplayed`) but none is an input.
- `w9cz-observed-stubs`: a file that stubs a module, a global or the clock is not modelled under the observation either
  (`observed_stubbed` turns PASS-bounded).

## Costs and bounds

The observation runs in the lane B worker, under the unit's CPU bound, within a quarter of it; the worker now runs with
vm modules (the module loader the PR-test records already used in the new unit's child), its experimental warning off.
A unit with no test reaching its module costs the walk of its package folder and a text search (one read per source
file, resolution only on the specifiers naming a frontier stem).

## Known limits

- A unit whose binding the module's top level cannot reach (an anonymous default export, an accessor, a member of
  `exports` or `default`) is not wrapped; the record says so (`bound.observed.skipped`).
- An unexported helper is observed only through a caller its tests reach when the helper's own binding is wrapped
  (it is: the wrap is on the binding, not the export), so a test of the caller records the helper's calls.
- `replay-args.mjs` replays a witness by draw index; a witness on an observed input (`input < k`) is replayed by the
  pair's own run, not by that script.
- The candidate-only path (`new-unit.mjs runNew`) keeps the PR's tests as `new:test` records and does not yet take the
  observed calls as cases of the test writer.
