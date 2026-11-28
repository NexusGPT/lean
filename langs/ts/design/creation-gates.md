# creation-gates: the gates on the way to a callback lead the search into it (helper h28-notcause, 28 Nov)

## What was read

Trace trial hs230a (lean 28011bf93a, machine 2) on a hard-set case whose planted line drops a world call inside the
catch of an async callback the unit hands to a helper of its own file, inside one command branch of a dispatcher of
some fifty commands. The record: `no input completes line 1914 (...): the condition at line 1913 (runtimeCommitted &&
previousEnvironmentId !== id) never took its true branch`. The search gave the statement one turn (150 tries in all,
120 resumed). No try set the id the branch reads; the two tries that chose the command ended `threw ... id is
required`. Three things stood in the way, each general:

1. A statement inside a function the unit makes (a callback handed to a call, a prop) had as containers only loops
   and list callbacks (design/read-chain-order.md "A statement's containers"). The gates that decide whether the
   function is made at all (the `if` of the command, the earlier `if (!id) throw`) named no chain.
2. `const id = String(args?.id ?? '').trim()` gave the read chain `String(), trim()`: a coercion hid the read of
   `args.id` from every chain.
3. A key a frontier chain reads past a gate the entry's run never passed is no leaf of the entry: the drawn `args` was
   absent, or a record without `id`, so no change could set it.

## The rules

1. `creation-gates` (exec/search.mjs guardChains containersInto, gatesInto): walking up from a statement target, at
   each function the unit makes (an arrow or a function expression), the conditions on the way from where it is made
   up to the function that makes it are containers too: an `if` or a conditional it lies in, the left of `&&` / `||` /
   `??` it is the right of, and each earlier `if` of a block it lies in whose branch always exits (`exits`: a return,
   a throw, a block ending in one, an if/else both exiting).
2. `coerced-chains` (exec/search.mjs chainOf): `String(x)`, `Number(x)`, `Boolean(x)` read where `x` is read; a text
   form `x.trim()` (trimStart, trimEnd, toLowerCase, toUpperCase, their locale forms, toString, valueOf) reads its
   receiver; `x ?? d` and `x || d` read their left.
3. `chain-absent-keys` (exec/search.mjs searchInputs listFor): for a frontier chain `param:N.k1...kn` (plain keys) whose
   place no change of the entry sets: when the entry sets a sibling key of the same record to a text, the place takes
   that text; when the entry sets nothing under parameter N, the parameter takes a record holding the chain's keys
   with a text at the end. Such a change is climbed (`climb`) and is never an idle move (`gate`): passing the gate is
   its progress, and the next gate's change needs its run as a base.

Syntax only: no repository, package, unit or member name is read.

## What was measured (stand-in tests/fixtures/creation-gates/dispatch, unit `handle`, --n 30, seed 1)

The pair: 24 command branches, the connect command in the middle; its catch drops `detachRuntime(ctx, id)` (line 126).
Before the rules it shows the real record's own line: `no input completes line 126 (await detachRuntime(ctx, id);):
the condition at line 125 (committed && previous !== id) never took its true branch (parent)`, 150 tries, none on the
id.

| switches off | verdict | tries |
|---|---|---|
| none | WITNESS at parent line 126 (trace) | 33 |
| creation-gates | PASS-bounded, line 126 not completed | 150 |
| coerced-chains | PASS-bounded, line 126 not completed | 150 |
| chain-absent-keys | PASS-bounded, line 126 not completed | 150 |
| all three | PASS-bounded, line 126 not completed | 150 |

Each rule is needed: any one off, the statement is not reached within the bound.

## Taken back (no measured gain)

- `gate-values` (a gate's literal offered and ordered first at its chain's place): with it off the pair is still a
  WITNESS; no other stand-in has a literal gate. Removed.
- `module-place-steps` (placeSteps strips a relative module specifier whole: `module:../hooks/x.js.useX()#1.k` gave the
  steps `/hooks/x, js, useX(), k`, so no chain matched such a world place whole): a real fault of placeSteps, but on its
  stand-in (a render-callback component) the counts move by one or two tries and reach does not change. Removed; named
  here for whoever needs a world place of a relative module matched.

## Test

tests/creation-gates.mjs: the pair (WITNESS at line 126, the statement completed) and the chains on the fixture's text
(the command compare, `args.id` through the coercion). `--break` turns all three off (red); `--break=<name>` one.
