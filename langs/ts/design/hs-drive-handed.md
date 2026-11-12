# hs-drive-handed: a handed-out function is driven as the platform calls it

Three rules: a fake path's budget counts steps, not the characters of a computed key (rule 1); the handlers of one
list are driven on one event (rule 2); a handed-out function's declared parameters are read once per route (rule 3).
Lane hs-drive-budget adds rule 4 (a parameter the route types `unknown` or `any` is drawn by the handed function's own
declaration).

Lane hs-drive-handed, on 7bc9ec739a (`lane/w9g51-all`). Pairs `drive_long_key`, `drive_handler_chain`,
`drive_typed_same_sides`; break rows `hs-drive-handed-key-steps`, `hs-drive-handed-chain`, `hs-drive-handed-once`
(tests/break.mjs).

## Rule 1, the gap (census: the stop, read by hand)

n8n#41825~h3 (`PublicApiRateLimitService.createEnforceLimitsMiddleware`) was ASK "callback-undriven: on 8 input(s) a
function the unit handed out could not be driven (budget: a fake path longer than 400 characters (unbounded recursion
through the environment))". The handed function is the returned middleware `(req, res, next)`; lean drives it on
drawn arguments. The paths that passed the budget (printed from `fake()` on a debug copy) were no recursion, no handle
returning itself, no `next` chain and no promise chain: each was one step, `drive#0.call1.arg0.xxx…x` of 442 to 1020
characters, the read `req[counter.requestPropertyName]` with the drawn key one of the unit's own length-compared pool
strings (`'x'.repeat(L)`, exec/spec.mjs: L up to 2000; the unit compares against `Time.seconds.toMilliseconds`).

The budget (exec/fake.mjs `fake`: `path.length > 400`; and the leaf, `answer`: `path.length > FAKE_PATH`) is a
character count standing for the number of steps of a walk: a long computed key counted as hundreds of steps.

## Rule 1

- exec/fake.mjs `pathSize`: a path's size for its budgets is its characters with each step's name counted as at most
  32 of them (`KEY_CHARS`). A walk (a recursion through the environment, a chain of members) still grows by its steps
  and is stopped as before; a member read by a computed key of any length is one step. Paths whose names are all 32
  characters or shorter are sized as before, so no other budget decision moves.
- `LEAN_BREAK=hs-drive-handed-key-steps`: every character counts, as before.

## Rule 1's pair

`drive_long_key`: `makeReader(field, scale)` hands out `(req) => { const v = req[field]; if (field.length > 500 && v)
return Math.ceil(scale / 7); return 0; }`, the edit `ceil` to `trunc`. The edit is reached only for a key longer than
500 characters, which lean draws from the unit's own length test (499..501 characters).

| state | makeReader |
|---|---|
| rule | WITNESS |
| LEAN_BREAK=hs-drive-handed-key-steps | PASS-bounded (every drive with the long key stops at the path budget) |

## Rule 2: the handlers of one list are driven on one event (`hs-drive-handed-chain`)

A unit that hands out a list of its functions (an Express route's `RequestHandler[]`, a pipeline, the listeners of one
event) hands the platform a chain: one request goes through every handler, in list order. lean drove each function on
its own drawn arguments (`drive#<k>.arg<i>`), so state one handler leaves keyed on the request (a map from the request
to what it counted) was never met by the next one. n8n#41825~h3's class shows the shape: createRouteLimiters returns
`[count(c1), count(c2), enforce([c1, c2])]`, and enforce's branch at line 144 needs the WeakMap entry count wrote for
the same `req`.

- exec/fake.mjs `handlerList` (called by renderBody on every array): a list holding two or more of the unit's functions
  (escape handles of one side) marks each function after the first with the first one's handle (`chainHead`); a function
  keeps the first list it was seen in.
- exec/run.mjs driveOne: a marked function draws its arguments at the head's paths (`drive#<head>.arg<i>`,
  `drive#<head>.call<j>.arg<i>`), so it is handed the same objects (the fake keeps one value per path); its `this` stays
  its own, its record says `chain: '#<head>'`. Functions are driven in first-sight order, which is the list's order.
- The break: every drive on its own arguments.

Pair `drive_handler_chain`: `makeChain(limit)` returns `[count, enforce]` over a closure `WeakMap`; the edit (ceil to
trunc) is reached only where enforce meets a request count saw. Rule: WITNESS; break: PASS-bounded.

## Rule 3: a handed-out function's declared parameters are read once per route (`hs-drive-handed-once`)

Found while building rule 2's pair: on the lead, the parent's side and the candidate's side drove one handed function on
different arguments. spec.mjs handedParams read the route's type again on every call, and `spec()` inlines a named type
the first time it reads it and names it by a `ref` afterwards (unresolved there: a handle is drawn). The parent's side
is mounted first, so it drove the function on a drawn record and the candidate's side on a handle: the two outcomes
differed by lean's draws alone, a false WITNESS on any edit (an equal one too). A debug line in driveOne showed it: first
call `req: record { id, weight, set }`, every later call `req: { kind: 'ref', key: 'Req' }`.

- exec/spec.mjs `handedParams`: one answer per route and per driven function's parameter list (`handedAnswers`; the
  parameter-list key, `functionKey`, is the same on both sides).
- The break: each call reads the route again, as before.

Pair `drive_typed_same_sides`: `(req: Req) => req.weight + base`, the edit `base + req.weight` (equal). Rule:
PASS-bounded; break (the lead's behaviour): WITNESS, false.

## Rule 4 (lane hs-drive-budget): a parameter the route types unknown or any is drawn by the function's own declaration (`hs-drive-budget-own`)

The census (lane hs-drive-budget final.md): on the 183 bugs the one ASK callback-undriven is n8n#42438~h3, "drive budget
spent (64 drives in one observation)". A drive log showed where the 64 go: drive #0 is the unit's own handler (the
function holding the planted change), #1..#63 are the functions of a package's schema objects in the returned tool's
graph (58 bound natives). The budget is spent after the changed function was driven, so it hides nothing there; the
stop is the handler's own drive: its first argument was drawn `true`, `"noted"`, `0`, `null` or a bare handle, never the
record its destructuring `{ content, evidence }` reads. The route types it `unknown`: the built tool keeps its handler as
`(input: unknown, ctx: ToolContext) => Promise<unknown>` (a builder's cast at build()), while the function's own
declaration (`handler(fn: (input: OutputType<TInput>, ctx) => …)`, the chain's generic) types it as the schema's output.
A platform hands such a function what it was registered for (a tool runner its validated input), never any value.

- exec/spec.mjs handedRead `ownWhereOpen`: a parameter whose route type is `unknown`/`any` (spec `all`) takes the spec
  of the handed function's own declared parameter at that position, where the unit's source holds that function's
  expression with the same parameter list (one node; the reading hs-fn-drive's declaredHanded makes for a route typed
  Function or any). A parameter its own declaration also types any/unknown, or a rest one, stays as the route says.
- exec/spec.mjs handedFunctionExpressions: the calls of a method chain (`new Tool(n).handler(fn).build()`) hand their
  function arguments on to what the chain builds. Found as `chain`: picked only by a driven function's own parameter
  list (declaredHanded's hit, ownWhereOpen), never in declaredHanded's union for a route that names no function.
- The break: the route's type, and no chain read.

Pair `drive_unknown_input`: makeNoteTool builds a tool by a chain, the built tool types the handler's input `unknown`;
the edit drops a save reached only on a record of two non-empty texts. Rule: WITNESS; break: PASS-bounded.

## Measured

See /root/lanes/hs-drive-handed/final.md (each number beside its command).
