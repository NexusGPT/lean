# hs-dead-change: a change that cannot alter behaviour, proved by local rewrites

## The gap

The checker's cause stage runs lean on each hunk alone (its A run: `check.mjs --parent <the head with that hunk put
back> --candidate <the head>`). That is the smallest proof obligation lean gets: the two sides differ in one hunk and
nothing else. Lane A still proved none of the planted equivalent edits: typescript-go#4493~h2 (`i < props.length` to
`i <= props.length`) and n8n#42766~h1 (`isNaN(value.getTime())` to `Number.isNaN(value.getTime())`) came back
PASS-bounded, lane A `ASK` (the translator refuses `return in a loop without the return shape` on the first; the
second's module is outside the subset), and the certified rungs (rungs.mjs: parsed-equal, normalised, congruence) refused
both: the parsed trees differ, and the source guard refused each module for reasons that do not touch the change
(a computed read on an open value anywhere in the module; the unit handed to `.map`; `await import('quickjs-emscripten')`).

## The rule

A fourth certified rung, `rewritten` (rungs.mjs, after congruence): the module outside the unit corresponds (as
`normalised` requires) and the unit's two trees are equal except at sites where each side's subtree is one form of a pair
that agrees in every state. The pairs, each named by its syntax and its conditions:

- `nan-number`: `isNaN(e)` / `Number.isNaN(e)`, the same `e`, a number by construction on both sides (a numeric
  literal, `+x`, a name declared number, `X.length` of a name declared an array or a string, arithmetic of such numbers, a
  call of the default library's own function or Math/Number/Date member typed number), both names the default library's
  globals. isNaN converts its argument to a number first, the identity on a number. A method of a value is never read as
  its declared return: `isNaN(value.getTime())` on `value` narrowed from unknown by `instanceof Date` is refused, since an
  own `getTime` may return a string (n8n#42766~h1: the bench's separating input `Object.assign(new Date(0), { getTime: ()
  => 'x' })`).
- `end-iteration`: the test `i < X.length` / `i <= X.length` of `for (let i = <integer>; …; i++)`, X a name declared
  (its own declaration, null and undefined removed; never a narrowing of an open value) an array, a tuple or a string, i and X assigned nowhere in the body. The second runs one more iteration, at
  `i === X.length`; the rung reads that iteration's body with `X[i]` undefined and requires every branch it takes to be
  decided and to do nothing (declarations of read values, `if` on decided conditions with `&&`/`||` short-circuit,
  `continue`/`break`). The next test ends the loop with every cell as the shorter loop left it.

The source guard, which every rung shares, gains three readings, each sound by the language:

- a changed function handed to an array's own iteration method (`xs.map(f)`, the receiver an array literal or a name
  declared an array, the call resolved to the default library) is invoked, never observed; a receiver narrowed from an
  open value (`Array.isArray(v) ? v.map(f)`) may be a subclass or a Proxy and is refused;
- an ES module's own unexported function is a binding of the module scope, never a property of an object, so no read by
  key reaches it (memberEscape is skipped for it; every reference is still a direct call or such a callback);
- a dynamic import of another module by its literal name is a namespace as a static import is; a computed or self
  import still refuses.

What a proof here assumes is named in its evidence (`assumptions`): values hold their declared types (as lane B draws
them); an array's element past its length is undefined (no indexed property on Array.prototype or Object.prototype); an
array's iteration method is Array.prototype's. Each site carries `words`, lean's sentence for what was proved equal; the
checker's comment quotes it.

Not held, and why: n8n#42766~h1 is no equivalent mutant (above: the separating input; the rule's first version took
`getTime()`'s declared number and proved it, which the separating input refutes, so the rule reads numbers by construction
only); three.js#34734~h3 (`array` is untyped in a JavaScript file: an object can carry `length` and an
element past it, and the method guard refuses every computed read on an untyped value); gemini-cli#27570~h2 (a changed
default is equal only over the chains of the module's catalog, while the dynamic path slices a chain the config's
service returns, an input); gemini-cli#26338~h1 (two registrations swapped share the runner's list: their order is
state); cline#13799~m3 (a new file; `204` and `205` agree only through the Fetch Response's null-body statuses, a world
fact).

## Pairs and tests

- `tests/pairs/dead_change_nan_number` (`isNaN(ms)` on a parameter declared number, through `[...times].map(wrap)`, a
  computed read on `any`, a dynamic import): check `wrap` PASS-proved (lane A PASS-proved, provedBy rewritten); base
  PASS-bounded.
- `tests/pairs/dead_change_end_read` (typescript-go#4493~h2's shape): check `presentMask` PASS-proved; base
  PASS-bounded.
- `tests/hs-dead-change.mjs`: 24 checks: both pairs decided with their words and assumptions, the refusals (isNaN on a
  string and on a union holding one, n8n#42766~h1's `isNaN(value.getTime())`, a local isNaN, the map of a value narrowed
  from unknown, an extra iteration that counts, a receiver of type any, a site no rewrite takes), two decisions (isNaN of
  arithmetic over a library call; the map of a name declared an array), and each break row's flip. `--break` fails part 1.
- Break rows (tests/break.mjs): `hs-dead-change-rewrites`, `-callback`, `-module-scope`, `-import` (the pairs are not
  proved), `-number`, `-inert` (a false proof of the refusal each guards).

## Measured

By hand, the cause stage's A run of the planted hunk (lane hs-hunk-witness's a.py, the sides with the file's own line
ends), base ff342b76f8 -> this rule:

- typescript-go#4493~h2 hunk 96: PASS-bounded -> PASS-proved (rewritten, end-iteration);
- n8n#42766~h1 hunk 271: PASS-bounded -> PASS-bounded (the first version proved it; refuted by the separating input,
  so the rule was narrowed and the A run stays bounded, correctly).

The checker turns such an A run into the comment `lean:dead-change` on the hunk's line (lane/hs-dead-change-da); the
static replay over the w9fs hard run is in /root/lanes/hs-dead-change/final.md.
