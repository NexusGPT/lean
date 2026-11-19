# The member switch of a tagged union (lane r3-leaf-values)

**What was wrong.** A parameter declared as a union of records told apart by a tag (`{ kind: 'None' } | { kind:
'RefValue'; loc?: ... } | { kind: 'Structure'; ... }`, react's `tyEqual`) could reach a guard on another member only
through the draws. The input search never moved a value to another member:

- the walk takes the option the value fits, else the FIRST record option (`changesRead`, before this change);
- a tag is a literal leaf, and `leafValues` offers a literal leaf only its own option's values;
- `specAtPath` refuses every step through a union (a write there may leave the value matching no option).

So the only tag a change ever set was the first option's, on a value that fit no option. On react#36921 `tyEqual`
(candidate 21) 102 of 270 tries set `arg0.kind` to "None" and none moved a value to RefValue; the target (both
arguments RefValue: `a.kind !== b.kind` returns early, then `case 'RefValue'`) was never reached.

**The change** (`exec/search.mjs` `changesRead`):

1. A tag is a key every record option of the union declares as a required literal, no literal in two options.
2. A value that fits no option is walked as the option its tag names (then the first, as before).
3. A member switch: a plain value under such a union may be set to another option's record, for each option whose
   tag literal the unit uses (tier 0 for a literal of a target condition, tier 1 for another literal of the unit;
   none for a tag the unit never names). The record holds that tag, each field both options declare and the value
   holds (copied), and each other required field its first value (`elementOf`); it must fit the declared type.
4. A joint switch: when two or more parameters are such unions with the same tag key and a target condition's literal
   names an option of each, one change moves them all to it at once (`also`), in tier 0: one switch at a time leaves
   `a.kind !== b.kind` true.

**What it does not do.** It reads only the unit's own literals: a tag compared in a callee (svelte's `get_rune`)
moves only when the literal is among the unit's strings. It does not change the open-datatype key (spec.mjs, one
optional key named after a string the unit mentions), which takes most of a search's tries on such a union (232 of
270 on `tyEqual`).

**Switch.** `LEAN_BREAK=leaf-member-switch`: none of 2 to 4, as before. `tests/leaf-member-switch.mjs`: the search's
changes on `tyEqual`'s union (one argument, both at once, a value that fits no option), and lane B on a pair whose
changed line needs two members of two unions no draw holds (base: 0 of 2 changed statements; with the change: 2 of 2,
WITNESS).
