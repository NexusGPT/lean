# Every changed text of a code file belongs to a unit lean decides (lane hs-cov-units)

The checker's undecided files whose changed text lean gives to no decided unit: on the lead's 38 (stored run
lead-loop38-6c48b2ac8a-w9g46) `proof/unlisted` 16, `proof/edits-outside-units` 17, `proof/removed-unit` 6, and one
each of `module-level`, `not-callable`, `lean-class`. `proof/unlisted` is the checker's last line (outcomes.py
lean_reason): a row whose words no LEAN_REASON pattern names, mostly `(types)` rows.

## Rule C: a callback of a module-level call present on one side only is the module unit's

### The gap

lean lists a function written as an argument of a call as a unit of its own (common.mjs callbackUnits:
`jest.mock('x')#1`, `app.use()#0`, `z.number().refine()#0`). When the call is at module level, the module's evaluation
makes the call and hands the callback on; the callback runs only through that call. A callback present on one side only
has no comparison of its own: removed, its row is `removed` ("lean compares no removed unit"); added in a file both
sides hold, it is a NEW unit lane B cannot call (`unit jest.mock('react-noop-renderer')#1 not callable`), and its row
leaves the file undecided while the file's `(module)` row, which holds the call's own edits, is decided (react#35945
`scripts/jest/setupTests.persistent.js`, `setupTests.xplat.js`: the removed `jest.mock(...)` callback, module WITNESS;
`setupHostConfigs.js`: the added one, not callable). On the 447 (lead-447-968f, hs-load-rest's census): 6 files hold a
removed callback of a module-level call (4 with no other undecided piece, the module row WITNESS), 30 files a NEW one
"not callable" (10 with no other).

### The rule

`moduleCallUnits` (pr.mjs, phase `module-calls`, after `removed`): in a file both sides hold, with a module unit row of
this run, a callback unit with no enclosing function, class member, field or static block (`scope` null), present on
one side only, is `covered-by: (module)` when the module-level calls of its callee (the call expression's text) are
more on its side than on the other: the module unit's two evaluations then differ by a call the callback is handed to.
A removed row keeps coverage `removed`; an added one runs no task and inherits the module unit's verdict when that row
is done (commitNested), as any nested unit's row does.

**Proof obligation.** None of its own: the claim is the module unit's row (WITNESS, PASS, ASK, budget stop), whose
evaluations make the call on one side only. The file's decision already waits on that row (it holds the call's own
edits), so no file decided before is undecided now.

**Where it does not hold, lean says so** (pair `module_call_units`): `swap.ts` hands a new arrow to a call both sides
make (`on('b', triple)` -> `on('b', (x) => x * 4)`): the counts are equal, the module's comparison sees a function
handed on both sides, so the added callback keeps its own row. LEAN_BREAK=hs-module-call-units: every such row is its
own, as before. Driver `node tests/hs-cov-units.mjs`.

## Rule N: a change no other file's emit can read is decided on its own file's emit

### The gap

The types unit, and a whole file whose change is only types, is decided by the typed reading (typed.mjs): both sides'
programs, then every file the change's types can reach emitted on both sides. On the big n8n pull requests the reading
stops at its share of the run's budget and the `(types)` rows say "the typed reading stopped at its share" (8 files on
the candidate's big-6 run). Profile (n8n#41864, machine 3, bench arguments, final.md): the cli project's ownFirst takes
99-122 s; with no bound the whole reading takes 451 s, of which relay.event-map.ts alone 205 s (1775 files emitted on
both sides for the file, then all 1775 again for its types unit), and the bounded run is past its share before the
full programs exist.

### The rule

TypeScript's emit of a file reads another file only for (1) whether a name it imports or re-exports is a value (import
elision), (2) a const enum's values, (3) under emitDecoratorMetadata, the kind of a type a decorated declaration names
(`design:type`: String, Number, Boolean, Array, Function, a class, else Object). `ownChannelOnly` (typed.mjs): a change
of a TypeScript file (not a declaration file) that leaves every other statement byte-equal and touches only type-only
imports and interfaces and type aliases, each with the same name, modifiers and (an interface's) heritage on both
sides, every alias an object type literal and none with a call or construct signature on either side, adds, removes and
makes a value of no name (1), holds no enum (2), and declares only object types with no signature, metadata Object on
both sides (3). No other file's emit can read it. `ownFirst` (its small program over the changed files and the
project's declaration files, imports resolved as the project resolves them) then decides such a file equal when its own
emit is byte-equal on both sides: PASS-typed, `files: 1`, `channels: true`, without the full reading.

**Proof obligation.** The emit's own: the file's emit is compared, and the three channels are closed by the change's
syntax. The pair checks the rule against the full reading on the cases it refuses: an alias changed from `string` to
`number`, and an interface given a call signature, each named by a decorated field in another file, change that file's
`design:type` (String -> Number, Object -> Function): the full reading reads it and the file stays ASK.

**Where it does not hold, lean says so** (pair `types_channels`): types.ts (a type-only import, members added to an
interface and to an object type alias, both decorated in user.ts): PASS-typed on its own emit; alias.ts and fn.ts:
not the rule's, ASK from the full reading. LEAN_BREAK=hs-types-channels: every such file waits for the full reading.
