# Program-set state of a class: a static field the program fills is the world's (lane hs-hard-reach)

## The gap

A changed hunk no compared input shows (the hard set's "pass-bounded" and "edit-not-a-cause" rows) is decided, before
any input reaches it, by one of three things: the input's shape, the world's answers, or state the program set before
the call. Lane w9bm (design/w9bm-world-decided.md, mechanism 5, `w9bm-module-state`) made one form of the third the
world's: an imported module's exported `let` that starts absent and that a function of its module assigns (the current
effect, the active batch) is, at run time and while the program has set none, a world answer (`state:<file>.<name>`).

The same state lives in a second place lane B never reads that way: a class's static field. Every lazily made singleton
holds its instance there (`private static instance: X | null = null` with `static getInstance() { if (!X.instance)
X.instance = new X(); return X.instance }`), and every one-time setup its flag (`private static _initialized = false`,
raised by `static initialize()`). At a call the field holds what the program's start-up put there: the signed-in
account, the endpoint the host configured, the host bridge. Lane B loads the class's module and runs the call at the
field's load value, so the getter builds a fresh instance with no state, or throws "not initialized", on every input:
no input, no world answer and no search move can give the unit a signed-in account.

Census (final.md step 1): cline#13974~h1 stops there (search tried 2, `no change left`; world `no input infects`:
`AuthService.getInstance()` builds an AuthService with `_clineAuthInfo = null`, `getAuthToken()` answers null before any
world call). On the 447 pull requests, measure/scripts/static-census.mjs counts the changed code files that import a
module holding such a field (final.md step 1c).

## The rule

`exec/run.mjs staticCellsOf(sf)` (syntax only, beside `stateCellsOf`): for each class declared at a module's top level,
its static property declarations (an identifier name, not `readonly`, not `declare`) whose initialiser is absent,
`null`, `undefined`, `void 0` or `false`, and that a function of the module assigns (`C.f = …`, `C.f ??= …`, or `this.f =
…` inside the class's own static code). The sandbox load (where `stateCells` are installed): for an imported module
(never the pair's own two files, never a probed file), each such field of a class the module exports is read through
an accessor: at run time (not while modules load), while the program has written none and the field still holds its
load value, the read is a world answer `state:<file>.<Class>.<field>` (fake.mjs `answer`, the untyped menu: a handle on
most inputs, `null`, `undefined`, an empty value on others, the same on both sides); a write of the program's is its value
from then on. The world search and the reach search move it as they move every untyped answer (the `state:` paths of
w9bm). `LEAN_BREAK=hs-hard-reach-static-state`: no static field is read so.

`false` joins the absent values because a flag the program raises at start-up (`_initialized = false`) is the same state
as an instance it builds (`_instance = null`): the singleton's getter tests both. Any other initial value (a counter at
0, a default object) is a value the class itself gives, not one the program's start-up fills, and stays as loaded.

## What it claims, and what would prove it wrong

Claim: a unit whose run reads a singleton or a start-up flag of another project module now runs past it on the inputs
whose world answer is a handle, and the changed statements past it are reached and compared (`reach`, and the hunk
records). Wrong if: (1) a row of the measured set that was a WITNESS or a hit loses it (the field's real load value was
what the witness needed, the world's handle hides it); (2) the rows that read such a field gain no reached statement;
(3) a run reads a field the program never sets at start-up (a cache filled by the unit's own earlier call) and the world
answer makes a witness that is no behaviour of the code (two sides differ only through the answered field). The bench
measure lists every row whose verdict changes with its cause.

## Where it meets other lanes' code

- Lane w9bm's `stateCells` install in the sandbox load (exec/run.mjs): the static fields are installed right after them,
  with the same conditions; nothing of w9bm's changes.
- Lane hs-reach-honest (`reach`): unchanged; the rows that now reach more say so through it.
- Lane hs-unit-cost (search turns): unchanged; a `state:` answer is one more world leaf its turns may climb toward.
- The observed calls (lane w9cz) and the new-unit path are not touched.

## Measured (lane hs-hard-reach final.md, step 4)

- Hard set, bench/hour.py --set hard-all on 22 mutants (the 10 pass-bounded and edit-not-a-cause rows + 12 hits drawn
  by seed), base 205ddd662f against 040e0a8757, 2,193 lean rows: 5 differ. cline#13974~h1 PASS-bounded → WITNESS (its
  PR record and its mutant record, and the caller row `fetchRemoteConfig` the witness brings in); ledger
  no-witness/pass-bounded → witness/edit-not-a-cause (hunk 235, the PR's `await clearRemoteConfig()`). n8n#41943's
  parent row WITNESS → PASS-bounded is the search's time bound at its witness's edge: base, head and head under the break
  all give WITNESS at ~400 tries on a quiet machine, with no `state:` answer. Hits: equal on the groups scored.
- The 40-PR run: of 238 changed code files, 2 (cline#15024) reach a class state cell 3 imports deep; there
  `buildSessionConfig` goes PASS-bounded (0/2 changed statements reached) → WITNESS (2/2).
- Hard-set rows outside the 22 whose planted file reaches such a field (cline#13816~h1/h2, cline#15243~h1,
  gemini#26565~h1, gemini#27570~h2): all hits kept by hand.
