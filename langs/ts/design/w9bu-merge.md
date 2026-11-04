# w9bu: the early-exit work (w9bd) and the reach-limits work (w9bf) on the shared head

Lane w9bu-merge-w9bd-w9bf, from lean 4b1d25a936 (w9bh's merge). Two merges, in order:

1. `lane/w9bd-early-exit` (c41bb9501e, on 5d6fef8ef1): fake-callable-member, search-past-exit, unreached-edit
   (design/w9bd-early-exit.md).
2. `lane/w9bf-reach-limits` (0541e99d3c, on 6a6da6a63d): reach-instanceof, reach-drive-callbacks, reach-loop-depth,
   reach-for-in. Its design note `design/w9bf-reach-limits.md` is not on the branch at 0541e99d3c (it was written
   after the commit, in w9bf's tree), so it is not merged here; the summary below is from that note and the commit.

Every place a choice was made follows, with the merged behaviour. Where the two sides answer the same question with
two shapes, the merged code has one shape, and it is named.

## Merge 1: w9bd onto the head

### `exec/fake.mjs Environment.answer`: one line, two additions

The head's line (w9aj) answers a world recipe's `num:<text>` (a number JSON cannot hold); w9bd's line adds
`this.calledHere(path)` to the handle branch. Both kept: a recipe's answer first (`fake`, `lit:`, `num:`, a menu
value), else a handle at depth 0, on the 55 % draw, or for a member the running statement calls.

### `exec/fakes/lib/index.mjs libraryFake`: zod 4 against the vendored zod 3. One shape.

Both sides fixed Checkmate#3288 (`z.email is not a function` at the module's load), each in its own way:

- **w9bb (on the head), `declaredAdmits`**: a vendored row loads only when the range the project declares is
  compatible with the vendored version. An off-major range (`^4.1.11` against 3.25.76) keeps the recording proxy for
  the whole module.
- **w9bd, `withRecorded`**: the vendored module is wrapped. A member its namespace objects lack is the recording
  proxy's member, and a value the package's code makes stays the package's own.

**The merged shape.** `declaredAdmits` decides whether the vendored row loads. `withRecorded` wraps what loads. So:

- a declared range off the vendored major gives the recording proxy for the whole module;
- a range the vendored version admits, or no range read (no package.json, `workspace:*`), gives the vendored module.
  A namespace member it lacks is recorded.

Both rules are needed, because they answer different reads:

- `withRecorded` answers a member that the namespace lacks (`z.email`).
- It cannot answer a zod-4 member of a value that zod 3's own code makes. `z.object({...}).loose()` is zod 3's
  ZodObject without `.loose`, and so is `z.string().meta(...)` (both measured on the vendored 3.25.76).
- Only the range rule keeps zod 3 from answering a project on zod 4 at all.

**The red check had to change.** w9bb's fixture `tests/fixtures/w9bb-hard-ask/zod4/src/settings.ts` called only
`z.email()`. With w9bd merged, `withRecorded` alone made it load, so `LEAN_BREAK=w9bb-vendored-range` was no longer
red (`w9bb-hard-ask --break`: `w9bb-vendored-range ... NEW ... FAIL`). The fixture's schema now ends in `.loose()`,
zod 4's name for zod 3's passthrough. Under the break the module fails at `z.object(...).loose is not a function`
(red). With the mechanism it loads (NEW). w9bd's own check (2a) reads the vendored zod with no package root, so no
range is read and `withRecorded` is what answers. Each row is red under its own name alone.

### `exec/search.mjs searchWorld`

The head's signature carries w9aj's `conversions`, and its starts may carry their own `world` (`worldInfect`: an
answer set to a conversion's value). w9bd adds `reachedChange`, the exit climbs and a start's `exit`/`executed`. All
kept: a climb starts from `s.world ?? []` and records `worldText(world)`, with `exit: true` on an exit climb. A
`worldInfect` start is infected, so it is never an exit climb. An exit climb starts from a draw, which has no world of
its own.

### `tests/break.mjs`

Both tables are kept, every row: the head's w9au, w9be, w9aj, w9aq, w9bb, w9bg and w9bh rows, and w9bd's three.

## Merge 2: w9bf onto that

### `exec/run.mjs` imports

The head now imports `noteSource` (w9bd, called.mjs); w9bf adds `changedLines` to the search.mjs import. Both kept.
Nothing else conflicted textually.

### When a nested function runs now: one shape (`exec/drives.mjs calledNow`)

Both sides ask whether a function written inside the unit runs while the code around it evaluates:

- **w9bf** (`drives.mjs changeInHanded`): a function handed to an array or string method that calls it during the
  unit's own call (`map`, `filter`, `forEach`, `reduce`, `sort`, `replace`, `Array.from`, ...), or an immediately
  invoked function, runs now. Every other nested function is handed out, and is driven only after the unit returns.
- **w9bd** (`search.mjs valueSites own`): no nested function runs now. A value site whose changed tokens all lie in
  a nested function is not own, so it does not count as running the change (`executed`).

The w9bd rule was written for an object literal whose method holds the change (immich's `{ onAction: ... }`), and
there it is right. Applied to `return qtys.map((q) => <changed>)`, it is wrong. The concise arrow body holds no value
site of its own, so no own site is on the changed line, `executed` is false on every draw, and:

- the world search climbs every draw as an exit before anything else;
- when no difference is found, the row carries `unreached`, saying the edit never ran, though it ran on every input
  with a non-empty array.

**The merged shape.** One predicate, `drives.mjs calledNow`, is used by both:

- `changeInHanded` uses it to tell a handed-out function from one that runs now (as w9bf had it);
- `ownOn` (valueSites) uses it too: a function `calledNow` admits is walked into, and a value whose changed token lies
  in it is own;
- any other function stays opaque, as w9bd had it.

`own` may now be true for `xs.map(f)` on an empty `xs`, where f never ran. That errs on the side of "executed", which
is how the head behaved before w9bd: the exit climbs and the `unreached` record stay off there. They are never
claimed falsely.

The mechanism is `LEAN_BREAK=w9bu-own-called-now`. Its check is `tests/w9bu-merge.mjs` part 1, with the fixture
`tests/fixtures/w9bu-merge/own`: `totals` maps its array through a callback whose line changed, and the versions agree.

| run | verdict | `unreached` | exit climbs |
|---|---|---|---|
| merged, with the mechanism | PASS-bounded | none | none (`pastExit` absent) |
| `LEAN_BREAK=w9bu-own-called-now` | PASS-bounded | `exit: { kind: 'return', file: 'parent.ts', line: 6, world: 'module:host-fx.fx.rate()#1 = fake', inputs: 27, of: 30 }` | 17, and 30 world tries spent |

Under the break the record names the exit as the return at line 6, which is the statement that holds the change. The
change ran there.

### The instance fills and the running statement: one shape (`instances.mjs giveInstances`)

Both sides decide what a field of a drawn object is when the program reads it:

- **w9bd** (`fake.mjs drawn`, `calledHere`): a lazily read field is a handle when the statement running now calls it,
  else a draw of the drive pool.
- **w9bf** (`instances.mjs giveInstances`): an instance's absent read fields are filled eagerly through `fake.mjs
  drawn`, before the function runs.

Merged as they were, the eager fill consulted `calledHere`. But no statement of the function is running then.
`siteState.current` still holds whatever ran last: the unit's return before a drive's second call, the module's load
before the unit's own input. So the fill's value depended on that stale statement:

- a field the stale statement happened to call became a handle;
- a field the function itself calls (`event.preventDefault()`) was a pool draw, often a dead value, so the call threw
  `is not a function` on lean's account. That is the very exit w9bd removed.

**The merged shape.** A fill answers by the function's own text (`instanceTests` now lists `calls`: a field the
function only calls, `x.f()` and not `x.f?.()`, read nowhere else, as `called.mjs` reads a statement):

- a field it only calls is a handle (`env.fake`), w9bd's rule moved from the running statement to the function's text;
  under `fake-callable-member` it is drawn;
- a field it reads is `env.drawn(path, false)`: the drive pool, with no running statement consulted.

The mechanism is `LEAN_BREAK=w9bu-instance-fills` (the fill drawn as a lazy read, as merged). Its check is
`tests/w9bu-merge.mjs` part 2: a stale site that calls `.key()`, and a function that calls `event.preventDefault()`
and reads `event.key`. With the mechanism, `preventDefault` is a handle and `key` is the pool's value. Under the break,
`preventDefault` is the pool's dead value.

Left as w9bd had it: the drive's top-level argument draws (`run.mjs driveOne`, path `drive#k.callj.argi`) also go
through `drawn` with `calledHere`. Their last path step is `argi`, which no statement calls by that name, so the stale
site cannot change them.

### `reach-drive-callbacks` and the exit climbs: two mechanisms reach the same witness

w9bf's quiet inputs and w9bd's exit climbs both answer immich#32498's early exit:

- **w9bf** (`exec/drives.mjs quietInput`): the odd inputs of a unit whose change sits in a handed-out function run
  with no seeded fault.
- **w9bd** (`searchWorld`): when every draw has `executed === false`, the world search climbs the draws themselves.

They need no rule between them:

- **The quiet inputs are draws.** If one runs the change, `executed` is true on that start, and the exit climbs do
  not start (w9bd's condition is every start).
- **Without them, the exit climbs.** If no input runs the change, the exit climbs climb every draw. A quiet input has
  no seeded fault to take back, so its climb moves only the dead answers and handles.
- **Explicit faults still apply.** A world recipe's `fault:<path>` applies on a quiet input too (w9bf kept it), so an
  exit climb's moves keep their meaning there.

On the merged head, each one reaches `reach_drive_callbacks` alone (`check.mjs --n 30`, both units):

| `LEAN_BREAK` | rateActions | mount |
|---|---|---|
| none | WITNESS | WITNESS |
| `reach-drive-callbacks` | WITNESS (`source: world`, pastExit 1 climb) | WITNESS (`source: world`, pastExit 1 climb, reachedChange 1) |
| `reach-drive-callbacks,fake-callable-member` | WITNESS (`source: world`) | WITNESS (`source: world`) |
| `reach-drive-callbacks,search-past-exit` | PASS-bounded | PASS-bounded |
| `reach-drive-callbacks,search-past-exit,fake-callable-member` | PASS-bounded | PASS-bounded |

So the pair's break row now names `reach-drive-callbacks,search-past-exit`, as `world_guard_path`'s names its three
mechanisms (the tests/break.mjs convention: every guard off, and the row stays a break of each name). Each name alone
stays red in its own check: `tests/w9bf-reach-limits.mjs` part 2 for the quiet inputs, `tests/w9bd-early-exit.mjs`
part 3 for the exit climbs. The pair's `why` says so.

### `reach-drive-callbacks`' break row

The row described a different mechanism ("a driven function's arguments are drawn without the fields and values its
own body reads"). What the name switches off is `drives.mjs quietInput`, the quiet odd inputs. The row now says that.

### `type_tests` `subclassTest`: a real difference the instance draws now reach

`subclassTest(x: Base)` is `x instanceof Derived` in the parent and `false` in the candidate. They differ on every
`Derived`. The pair expected PASS-bounded because "class inputs in lane B remain structural records". Since w9bf, lane
B makes the tested value an instance of the class on the odd inputs (`instances.mjs`). So the merged head finds the
difference:

- `tests/run.mjs`'s own row gives WITNESS (the full suite's one failure that the base does not have);
- `lib-break` gives `WITNESS -> PASS-bounded` under `reach-instanceof`.

The expectation is now WITNESS, with that break row. w9bf's branch would have shown this too: its regression run had
not reached `type_tests` when its result was written.

## Results

The raw lines are in `lane/w9bu-merge-result.md`.

- The checks: 0 failed. Every `--break` is red, and each mechanism name alone is red in its own check, for w9bd, w9bf
  and w9bu.
- The named pairs: every row passes.
- `lib-break`: every row passes on w9bf's four pairs, `world_guard_path` and `type_tests`.
- The full suite at `JOBS=2`: the merged head fails 8 of 6385 and the base 7 of 6373. The 7 shared failures are the
  same rows. The 8th is `type_tests` `subclassTest`, fixed above.
- The writer: two runs on every unit of the five pairs of both sides are byte-equal, apart from
  `certificate.timing`.
