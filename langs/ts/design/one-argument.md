# One input is one argument on both sides (lane m-hard-survivors-one-argument)

**The fault.** Lane B runs the two versions of a unit on one input and reads a difference as a witness. When lean hands
the two sides different arguments for that input, a difference shows nothing of the change: it is a false difference by
construction. Build B (tests/builtin-draw.mjs) closed one way: each side made instances from its own tests alone. One way
stayed open: a class only one side tests, which the other side neither tests nor exports, is made on one side only
(pair h: 15 of 30 inputs differ, a false WITNESS).

**The rule.** Each side's ARGUMENT RECIPE is read before the program runs (exec/recipe-measure.mjs sideRecipe):
- the shape of the handed arguments (each object's class and own keys, a handle by its path);
- the instance tests given (the union of both sides' tests, exec/instances.mjs bothSidesTests; a test both sides make fills
  the union of both sides' reads) and whether this side made each class;
- the world-kind changes of a search recipe and whether this side resolves their class;
- the parent's own draw where a parameter is drawn apart;
- the world menu's digest.
For a module unit the input is the world: each side's answers by path (moduleRecipe), compared on the paths both read.
Where the two recipes differ (recipeCause, moduleCause), the input is DROPPED ON BOTH SIDES: it is never run as two
arguments and decides nothing. The drawn-apart parameter keeps today's ASK (design/drawn-apart.md): its inputs run and
are counted apart.

**The row key** `certificate.lanes.B.bound.sameArgument`, copied by pr.mjs onto the row as its own key `sameArgument` (as
the clock cuts' `clockCuts`; test tests/same-argument-row.mjs):
`{ drawn, compared, dropped, byCause: { <cause>: <inputs> }, drawnApart }`. `drawn`: every distinct input mounted on both
sides (the draws and the searches' changes; an input mounted again is counted once); `compared`: those run on both;
`dropped`: those dropped, by cause; `drawnApart`: compared inputs with a parameter drawn apart. The causes, in the order
they are tried: `instance draw of a class one side cannot make`, `fill made from one side's own reads`, `draw shaped by
comparisons (a meet class one side cannot resolve)`, `world menu differs by side`, `other: the handed values differ`;
for a module unit `world menu differs by side`, `world answer differs on a path both sides read`. The verdict's words
count only the inputs run ("the records agree on the N input(s)" counts compared inputs).

**A drop never decides.** A unit whose every input was dropped reads ASK: `one argument: every input was dropped (D of
N): the two sides could not be handed one argument (<cause>: <inputs>; ...)`. No floor below that (the lead's ruling: a floor is chosen
later from the row key's counts on real records, with the clock cuts' completed-both count). A same-verdict of a unit
with dropped inputs says the number compared: `one argument: compared on C of N inputs; D dropped on both sides
(<cause>: <inputs>)`. The decision is exec/one-argument.mjs (oneArgumentAsk, oneArgumentWords); no pair of lean today has
every input dropped (the instance draw touches the odd inputs only, a meet change the search inputs only), so
tests/one-argument-decision.mjs calls it with stand-in counts.

**The measuring aid** `LEAN_MEASURE_RECIPES=<file>` (an operator's measuring aid): it changes no verdict (with it on, the
220 rows of the 112 pr pairs that can be matched to a run without it, at 71a108bf93, kept their verdict and lane B
verdict: 0 differ). It appends one JSON line per lane B input (both recipes, and the cause where they differ) and one per
witness formed, to the named file; a lane B worker under the permission model cannot write there, so it says each line
on stderr as `lean recipe <json>` and the parent that reads the worker's stderr appends it and keeps it out of its own
stderr.

**The standing check** (tests/pr-pair.mjs, at no cost): every pr pair the suite runs (tests/pairs through tests/run.mjs,
the fixtures' pairs through their own tests) checks the rows it already made: each row with the key `sameArgument`
dropped no input and drew none apart, or its pair is in tests/one-argument.known.json with its reason (the two
drawn-apart fixtures). tests/one-argument-suite.mjs is a TOOL with no suite row (13 min 28 s for the 129 pr pairs with
the measuring aid on): the per-input recipes and causes of every pair.

**Switch.** `LEAN_BREAK=one-argument`: every input runs as before, no row key. Tests: tests/one-argument.mjs (pairs h,
real, nothing), tests/same-argument-row.mjs (the row's key), the check above.

**The same step on both sides (lane m-hard-survivors-one-argument-fix, the lead's ruling of 22 Nov).** When the two
recipes of an input differ, the argument is built once from the union of both sides' recipes and each step is resolved
on each side by the same name; it is then compared like every other input. Per recipe kind:
- an instance test (`x instanceof C`): the union of both sides' tests (bothSidesTests); C is resolved on each side by its
  name: the module's value of that name read back by the class shim (its own instanceof operands and, since this lane,
  every class the module declares at its top level), its export, or the sandbox global. Cannot be resolved: a class the
  other side neither declares, imports nor has as a global (the name does not stand in that module).
- a fill from the reads of an instance test: the union of both sides' reads (bothSidesTests): always resolvable.
- a meet's class (`proto:<C>`, `cls:<C>`): resolved by name on each side as above (fake.mjs protoAt, classAnswer).
- the world menu: one menu for both sides by construction.
Found by the lead's suite on candidate 41: tests/pairs/type_tests subclassTest (`x instanceof Derived` against `false`,
Derived declared in both modules, not exported) read PASS-bounded on 15 of 30 inputs (the 15 instance inputs dropped);
with Derived read back on both sides the instance inputs are compared: WITNESS. LEAN_BREAK=one-argument-same-step: as before.

**The guard (the lead's ruling of 22 Nov, replacing "every input was dropped").** An input that still cannot be handed
alike is dropped on both sides, and a unit with ONE such drop and no difference shown asks: `one argument: D of N inputs
could not be handed to both sides (<cause>: <inputs>)`. The dropped inputs are not a random part of the draws: they are
the inputs on which the two sides read their argument differently, where a behaviour difference lives; a same-verdict
that stands on the rest is a false same. A same-verdict needs zero drops, so the drops leave the floor of inputs really
compared (COMPARED_FLOOR); the clock cuts stay with it. Counted before the build on this head (rule 1 in): no suite pair
whose files test a class has a drop (30 pairs, 5,452 inputs measured); tests/one-argument.mjs pair h (a class only the
parent declares) and tests/one-argument-decision.mjs move to the rule by the lead's word. LEAN_BREAK=one-argument-guard:
ASK only when every input was dropped, as before.

**After the realm detector (the lead's rule of 22 Nov: not this lane's to change).** A member replaced, removed or frozen
on a builtin by a side reads ASK host-realm-changed (design/realm-guard.md), whatever difference the inputs show and
whatever the guard says. The guard's ASK came first on tests/realm-guard.mjs ii-map: the candidate replaces
Array.prototype.map at load, lean's own comparison then reads through the replaced map (one input's recipes differ, 29
compared, no difference seen), the guard asked "1 of 30 inputs could not be handed to both sides", realmResult keeps a unit
already ASK in its own words, and the run's top verdict became another lane's WITNESS. Now the guard says nothing when a
guard of the detector already saw a change in this unit (realm-guard.mjs realmChangedNow, read only): the detector's ASK is
the unit's answer. LEAN_BREAK=one-argument-after-realm: the guard first, as before.

**The shape decides (rule 1 on the recipe's own comparison).** An instance test's bookkeeping ("made" on one side, not on
the other) is no different argument when the handed values' shape (each object's class and own keys) is the same on both
sides. Found by the lead: tests/pairs/lane_b_reach nullPrototype (`a instanceof Object`, both sides handed `{ x: 1 }`) had
15 of 73 inputs dropped for that bookkeeping alone (PASS-bounded "compared on 58 of 73" on d8fe83ee2b and 8ed4fdbe07; ASK
under the guard of 83a4a02b18). A meet's class and the world menu are still compared first (a handle's prototype is no part
of its shape); then the shape decides; the instance and fill sources only name the cause of a shape that differs.
LEAN_BREAK=one-argument-shape-decides: the sources first, as before.

For a positional comparison, shared inputs and inputs admitted by just one declaration have separate accounts.
The shared comparison runs first. Within the remaining unit budget, lane B can test declared boundary values
or retry a set-aside recipe on both implementations. A boundary probe must supply identical data and matching
world recipes, and membership must be yes on one side and no on the other. Unknown membership is insufficient.
Each retained difference names the admitting declaration, the two observed values and the count of joint
agreements. The recipe records the declaration edge for exact replay, including signed zero. These calls
give no credit to the shared completion floor. LEAN_BREAK=declaration-witness omits the extra observations.
