# stable-member-reads: a raised loop bound over a typed array the unit built, proved by a path model (lane h34-proof)

## The gap

The certified rung `rewritten` (rungs.mjs, design/hs-dead-change.md) proves `i < X.length` / `i <= X.length` equal when
the extra iteration reads `X[i]` past the end and does nothing. It took X only when X is declared an array, a tuple or a
string. In an untyped JavaScript file, a loop over a typed array the unit had just built was refused at four places:

1. memberEscape refused the computed read `X[i]` on an open value ("computed read on a value that may hold <method>");
2. classEscape refused every `.constructor` read anywhere in the module ("changed method escapes through its class");
3. endIteration's `pastEndUndefined` was false for an untyped name and for a typed array;
4. lane A's translation and local-equal refused too, but they run after the rungs (check.mjs: the certified decision
   comes first), so they are left as they are.

The case that showed it reads `X.constructor` twice and copies X into a new typed array only when the second read
differs from the wide kind: equal on every input whose member reads are stable, unequal on an input whose `constructor`
is an accessor that changes between the reads (w3-proof/handoff.md section 3). The owner allowed proving it under the
input assumption "inputs do not change between two reads" (30 Nov).

## The rule: four readings, each naming its ground

- `number-key` (sound for every input): a computed key that is a number by construction (a numeric literal; a
  conditional of two; a let or const of the file whose initialiser is one and whose every write is `++`, `--`, `+=`/`-=`
  of a numeric literal, or `=` of another such number, each write found by its context and any unlisted context counted
  as a write) converts to a number's text, never the name of a member that is no number's text. memberEscape skips such a
  read.
- `constructor-inert` (sound for every input): a `.constructor` read whose value is only compared strictly, a `new`
  target, a member-access base (not written), an `instanceof` right side, the one argument of `get`/`has` on a Map or
  WeakMap the module built (a const bound to `new Map(...)` of the default library, every reference of which is the
  receiver of its own get, has or set), or a const holding such a read used only so. These are the uses classEscape
  already allows the class binding itself, plus the lookup, which keeps no key it can hand out.
- `fresh-typed-end` (sound for every input): endIteration's X is a typed array the unit built (`new T(...)`, T a
  default-library typed array constructor not shadowed) on every path that reaches the loop, and the loop touches X
  only by reading `X.length` and by a number key. A typed array's numeric key never reaches the prototype chain and reads
  undefined past the length; a fresh one has no own `length` and its prototype is the engine's. Environment fact named in
  the certificate: "a typed array the unit built with a default-library constructor reads undefined past its length,
  and its length is the engine's (%TypedArray%.prototype.length)".
- `stable-member-reads` (sound under the input assumption, named only when used): inside the path model, two reads of
  one member of one binding with no write, call, construction, delete, await or yield between give one value. The
  certificate names it in these words, everywhere the same (rungs.mjs `STABLE_READS`): "stable member reads: a property
  read of an input gives the same value each time it is read with no write between (no accessor, Proxy or implicitly run
  code changes a member between two reads)".

## The path model (rungs.mjs explorePaths, typedFresh)

From X's declaration (or the unit's start when X is a parameter) to the loop, along the blocks and if arms that hold the
loop (any other construct on the way refuses), the unit's own statements are run over a small set of values: the
default-library typed array constructors the region names, booleans, and atoms. An atom is a value the model does not
take apart; its class (one of those constructors, or another value, truthy or falsy) is chosen once, and every choice is
explored (at most 200000 runs, else refused). Modelled: `!`, `&&`, `||`, `?:`, `===`, `!==` (two values the model cannot
tell apart branch both ways, since NaN is not equal to itself), identifiers, `B.m` reads, `true`/`false`. A const, or a
let written nowhere in the file, is one atom per run (never a var: undefined until its declaration runs; never a
parameter: a mapped arguments object writes it with no reference). Anything else is an atom; when it holds a call, construction,
write, delete, await or yield it starts a new epoch, and when it names a fresh X otherwise than reading a member, X has
escaped. `X = new T(...)` makes X fresh when T is one of the constructors; any other assignment makes X another value. A fresh
X may be read only as `X.length`, as the operand of `!`, `===` or `!==`; any other read (an alias `const y = X`, `c ? X
: d`, a member other than length) is an escape.
An if off the path decides by its test (both arms when open); return, throw, break and continue leave the region. An
if on the path must take the arm that holds the loop, else the run is dropped. A closure of the unit that names X
refuses. Proved when every run that reaches the loop has X fresh, and at least one run reaches it.

The model runs first with every member read its own atom (no input assumption). Only when that fails does it run with
stable reads (`B.m` one atom per binding, member and epoch); a proof made so lists the assumption. So a fresh array
built unconditionally is proved with no input assumption, and the guarded copy is proved under it.

What is not lifted: lane A's translation and local-equal (they run after the rung); a loop on X reached through a loop,
a try or a switch; X handed to anything; a typed array taken by its declared type (a subclass may define `length`).

## The lead's review of c3a947d583 (six claims, each tried with a stand-in of the lane's own text and a plain node
driver that runs both sides; handoff section "Review")

1. Every walk of the lane reads a reference by the binding it names (`refOf`, through `referencedSymbol`): a shorthand
   property and an export specifier no longer hide a reference. lookupMap refuses an exported map; a constructor const
   that is exported is not inert. Fixtures shorthand_sink, shorthand_key, shorthand_ctor, exported_map.
2. A bare read of a fresh X as a value escapes. Fixture alias_sink.
3. One value per run for a let or a const only. Fixture var_pick.
4. `arguments` and a direct `eval` in a script: not red, `common` already refuses both names (source reflection or
   dynamic environment). No change.
5. A fresh X: its length is the only member read. Fixture proto_length.
6. (before the lane) classEscape lets the class binding be a member base only for a member outside CTOR_REFLECT
   (toString, valueOf, call, apply, bind, ...). Switch `class-reflect`; fixture class_text.

## The real stop (the lead's run hs187a) and two repairs

- 97112b23c9: refWritten climbs from a reference inside an object or array literal (a property's value, a shorthand,
  an element, a spread) to the literal's container. The reference is a write only when the literal is an assignment
  target (the left of `=`, a for-in or for-of head, or nested in such a pattern); otherwise it is a read. The real
  file's `shaderLocation: slot` inside `push( { ... } )` made `attributes[ slot ]` refuse. Fixture counter_value.
- 1bc2fa96b4: a `j = v` inside a literal is no number write. It may be a default of a destructuring pattern
  (`[j = 2] = xs`), where j receives the pattern's value.
- Known conservative case, left as it is: when the literal is parenthesised, the climb ends on the parentheses,
  which are no literal, so a parenthesised literal handed to a call (`keep(({ at: j }))`) still counts as a write
  and its key is refused.

## Pairs and tests

- Fixtures `tests/fixtures/stable-member-reads/<pair>/{parent,candidate}.js`, each written for this lane: `fresh_typed`,
  `checked_kind`, `form_kind` (a member other than constructor), `module_shape` (the module constructs the case's file
  has around such a method: Map lookups of a `.constructor`, `new v.constructor(n)`, counter keys, a choice of two
  numbers as a key), `open_list`, `loose_count`, `write_between`, `call_between`. A plain node driver run on both sides
  of each (the lane's handoff, r03-drive.txt) shows which are equal and which part on which input.
- `tests/stable-member-reads.mjs`: the decisions, the refusals, and each break row's flip. `--break` fails part 1.
- Break rows (tests/break.mjs): `stable-member-reads` (checked_kind falls back to undecided), `number-key`,
  `constructor-inert`, `fresh-typed-end`.

## Measured

Stand-ins only, on machine 1 (no real code runs there); the lead's counted run measures the real case. Figures are in
the lane's handoff (helpers-28nov/w6-proof/handoff.md).
