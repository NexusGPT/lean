# hs-builder-callbacks: a returned function the unit's own calls drive, and the route that runs it

Lane hs-builder-callbacks (2026-11-09), on 850bdea30a. Yardstick: mrdoob__three.js#35267~m3 (swapped-args at line 73 of
`getPointShadowDepthFn`, new code: the writer's path).

## The chain (from the record and a by-hand run, not from the earlier sentence)

- The unit is not exported. The writer has two routes to it (design/hs-writer-route-fallback.md). The **callers' route**
  (`PointShadowNode.getShadowFilterFn`) returns the TSL `Fn` that calls the unit. The drive calls that `Fn`, then its stored
  `shaderNode.jsFunc` (lines 114-151). The jsFunc runs line 71 and `return (direction) => …` at 73, then hands the
  returned arrow `getDepth` to a `Loop` callback. `Loop` builds a `LoopNode` and adds it to the current stack. With no
  stack (no NodeBuilder is building), nothing holds the node: no value of the run reaches the callback or the arrow, so
  nothing drives them. The arrow's body (the swapped call) never runs. "Reached 73" only means the return completed. The
  mutant and head texts are byte-identical (base 850bdea30a, seed 1: 5 cases, 10/12, mutants 3/5).
- The **own route** (`getPointShadowDepthFn` under the export the proposal adds) calls the unit and drives the returned
  arrow itself: 2 of its 16 drawn cases complete lines 65 and 67 (`maxComponent`, run only from the arrows). It gave no
  test, for three reasons, each general:
  1. **Drive arguments at a stand-in type** (`exec/new-test.mjs` usableCase → handedBody → driveAdmitted, `driveType`).
     The arrow's parameter is `Node<vec3>` (from `@return {function(Node<vec3>):Node<float>}`), a type lean reads only
     through a stand-in. A unit's own parameter of such a type is drawn as lean's handle (gen.mjs standIn) and admitted
     through it (w9av). A drive's argument was drawn by `fake.mjs typed` → `answer` (null, 0, `[]`, undefined), no value
     of the type, so the case was refused.
  2. **toStrictEqual against a class instance** (re-observation, `standInOutcome`). The arrow returns an `OperatorNode`
     holding an `undefined` member. The writer states a value holding undefined by toStrictEqual, and the runners'
     toStrictEqual compares each object's class, so the plain literal never passes. The case was dropped and the own
     route fell below the bar (missed line 73).
  3. **Route by line count** (writeRoute, hs-writer-marks-route). Counted by lines, the callers reach 10 statements and
     the own route 6, because a `return (x) => …` line counts the same whether or not what it returns ever runs. The own
     route was only written when the callers' route gave no test.

## The rules

1. `hs-builder-standins` (exec/new-unit.mjs handedDraws `standIns`, driveStandIns; exec/new-test.mjs driveAdmitted
   `standIn`). On the writer's path (every handedDraws call in new-unit.mjs and the mutant replay in new-test.mjs; not the
   pair path in run.mjs), a drive's own argument (`drive#k[.callj].argi`) at a declared type that declared.mjs admits
   lean's handle for only through the stand-in reading is drawn as lean's handle in the type's stand-in shape
   (standInShape). The writer admits such a drive through the stand-in and marks the case `standIn`, so it is the test's
   case alone and is checked again on its literal (reobserve). Its reads are restated as an input (hs-drive-args), as
   for any drawn handle.
2. `hs-builder-instances` (exec/new-unit.mjs handedDraws `driveResults`, drivesOf `instances`; exec/new-test.mjs
   instanceAt). Each drive call's value is read for a class instance as far as render walks (prototype neither Object's
   nor null, nor one of render's own forms; another realm's plain object counts as plain). Such a value is stated by
   toEqual. Values with no instance keep toStrictEqual when they hold undefined, as before.
3. `hs-builder-route-kills` (exec/new-test.mjs writeNewTest killsMore). When the route taken gives a test that leaves some
   of its planted mutants unkilled and the unit has another route, that route is written too. Its test becomes the
   unit's only when (a) it kills every planted mutant the first test kills, plus more (by site: kind, lines, text),
   (b) it plants the same number, (c) it completes no fewer statements, and (d) its self-check passed every case with
   no world. Otherwise the first test stands, and the behaviour record is put back as the first route left it. So per
   unit neither the kill count nor the reach can fall. The record names the switch (`route.taken`,
   `route.first.reason`).

These read shapes: a declared type's reading, a value's prototype, two tests' killed sites. No file, repository or unit
name is involved.

## Pair

`tests/pairs/new_unit_test_builder_route` (builder.js: `makeJoin` returns arrows that build a `Joined` instance with an
undefined member from its inputs; the only exported caller `register` stores the arrow and never calls it; the arrows'
parameter is `GraphNode`, unresolved).

| state | result |
|---|---|
| base 850bdea30a | 1 FAILED: the callers' test, 0 of 3 planted mutants killed (`unseparated` 18, 19, 21) |
| this lane | 2/2 PASS: own route, 3 cases, 3/3 statements, 3/3 mutants, `toEqual({ head: input_arg0, label: undefined, … })` |
| LEAN_BREAK=hs-builder-route-kills | 1 FAILED (the callers' test stands) |
| LEAN_BREAK=hs-builder-standins | 1 FAILED (own drives refused, the callers' test stands) |
| LEAN_BREAK=hs-builder-instances | 1 FAILED (own case dropped, the callers' test stands) |

## Limits

- Rule 2 reads drive values only. A unit's own returned class instance holding undefined still gets toStrictEqual
  (the case record outside the drive is not this lane's file scope). The same rule would apply there.
- Rule 3 costs a second writer route for each unit that has two routes and leaves planted survivors.
- The callers' route still never runs a callback the repository stored where no value reaches it (TSL `Loop` without a
  stack). That shape stays open: no value of the run reaches the function, so a test could reach it only by mocking
  the storing module. Rule C of the lead's plan (a stored callback reachable from the result) has no target here.
