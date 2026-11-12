# hs-planted-reach: the path conditions no input took, by kind

Lane hs-planted-reach (2026-11-12). The class: hard-set bugs whose planted statement no input completed ("no input
completes line N: the condition at line N never took its true branch") or whose planted hunk's cause-stage A run is
PASS-bounded ("witness/edit-not-a-cause"), and the same rows on real code (the 38-PR run's unreached rows). The report
with every command is /root/lanes/hs-planted-reach/final.md.

## Census: the condition on the path, its kind, and why the search does not take it

| bug | the condition on the path (or what differs) | kind of value that takes it | the line of lean that stops it |
|---|---|---|---|
| n8n#42766~h1 | `value instanceof Date` | an instance of a builtin class, at an input `unknown` | search.mjs classTests/classChanges steer only world answers (`world-kind cls:`), never an input leaf. Equivalent once reached (`isNaN`/`Number.isNaN` agree on `getTime()`'s number) |
| three.js#34734~h3 | `usage & GPUBufferUsage.INDEX` throws | a platform global (WebGPU) the node environment lacks | environment.mjs hostObjects: no `GPUBufferUsage` under a node kind. Equivalent once reached (a typed array ignores `array[length]`) |
| cline#14501~h2 | the token string, then `input.handoff`/`requestId`, then a session record of the world's list whose `title` equals `createRequestTitle(requestId)` | a world list's element meeting values the unit computes from its input | the search climbs members of the token's fake (`getAuthToken()#2.trim()#1.replace()#1`, 136 of 654 tries) though its declared type is `string`; meets pair primitives only, never a record of a list with a computed one |
| node#66154~h2 | `dest[kState].state === 'writable'` false | the internal state of a platform stream (an untyped JS parameter) | 0.7 s a try (56 tries in the bound); the draws give handles whose state is the world's |
| cline#13974~h1 | `!discovered`, then `!remoteConfig`, then `providerSettings: {}` | a callee of the file returning a value only past its own gates (`isRemoteConfigEnabled`, a zod parse of a JSON text) | no move sets a callee's result; the search spends its tries on list moves of a singleton (`_instance = ["cline-pass"]`) |
| n8n#42117~h2 | `requirement.id ∈ credentialBindResult.incomplete` in a callee | an input list's id in a world list | the bench form stops at the first divergence on the PR's own hunk 504-507 |
| svelte#17728~h1 | `path.indexOf(handler_element) !== -1`, `handled_at` | the receiver `this` an element of the world's `composedPath()` list | meetPairOf: a lookup's argument must be a primitive; an object (the receiver) is never met |
| svelte#18330~h3 | `parse_statement_at(parser, parser.template, …)` returns a declaration | a `Parser` (a class of the program) with a template text the parser accepts | every input draws `parser` as a handle (`{"$fake":"arg0"}`) |
| Checkmate#3398~h3 | the effect that runs `form.reset(defaults)` | the client install | every input threw before it (no install by hand) |
| real rows (38-PR run) | svelte#17662 `skip_nodes`: `node.nodeType === COMMENT_NODE` past `node = hydrate_node`; react#36357: `nestedUpdateCount > NESTED_UPDATE_LIMIT` | a top-level `let` of the unit's own file that its functions set | run.mjs stateCellsOf: only an imported module's exported cells, through its exports |

gemini#29612~h3 (render-impure REFUSE on one run, a hit on the other), n8n#41825~h3 (time budget, unit 15 of 31) and
n8n#41943~h2 (repeat of the PR's own comment; the search's time bound on the other run) are not this class.

## Mechanism 1 (built): the program-set state of the unit's own module

A top-level `let`/`var` of the pair's own file that a function of the file assigns is a cell (exec/cells.mjs cellsOf:
syntax only; a name the file binds again, or writes by destructuring or as a for-in/of target, is left out). Inside a
function, the run's first read of a cell, outside the load and before any write of the program's, takes the world's
answer `cell:<file>.<name>` into the binding (cellMarks; fake.mjs `cell`): the value the cell holds unless the search set
another. The answer is an untyped world leaf, so the meets already in lean move it: an equality's other side, an order
compare's boundary, a handle after a throw (`:= fake`), then that handle's members.

Claims: (1) no draw changes: by default every read is the load value, as before; (2) a condition on such a cell is
taken when a meet or an unblock reaches it; (3) cost: one hash-free cache entry per cell read per run.
What would prove it wrong: a row whose verdict or witness changes with no `cell:` change in its recipe (claim 1); a hit
lost through the search's order (new leaves rotate the per-leaf turn); a WITNESS whose recipe sets a cell to a value
the program could not hold (`depth = -1` where only `+= 1` writes it): the rule claims only that the world may hold any
value of the cell's type at the call.

Red first: pair world_module_cell (PASS-bounded on 10249078ed, WITNESS with the rule). LEAN_BREAK=hs-planted-reach-cells:
no cell. tests/hs-planted-reach.mjs.

## Mechanism 2 (built): a switch's cases as meets

A `switch` whose `case` is a name (`case RGBAFormat:`, `case Kind.Text:`) was neither a meet site (meetTable had no case
clause) nor a syntax value (comparedMembers reads literal cases only). meetTable 'switch': the discriminant is held
(`state.ms`), each case's value (SWITCH_CASES at most) recorded against it (`state.mc`) through meetPairOf, as an
equality's right side is; the meets then move the discriminant's leaf (an input's, or a world answer's) to the case.
Claim: a case of a switch the run evaluates is met in one change. Wrong if a case met this way is still not entered.
Red first: pair meet_switch_case (PASS-bounded on 10249078ed). LEAN_BREAK=hs-planted-reach-switch: none.

## Mechanism 3 (built): an instance of the tested class at an input leaf

classTests named the read keys of `x instanceof C` / `x.constructor === C` for world answers only (classChanges,
`world-kind cls:`); an input parameter (`value: unknown`) kept whatever class the draws gave it, and the draws of
`unknown` give one class of the unit's tests, not each (n8n#42766 `wrapSpecialValuesForGuest`: Sets, never a Date).
classTests now also names a test of a parameter's path (`{ at: [index, ...keys], cls }`, the parameter never assigned);
changesOf proposes `{ at, op: 'instance', cls }` on a leaf whose declared type is opaque (`unknown`, `any`, untyped), in
the meets' tier; applyChange makes it through the caller's maker (`make.instance`, run.mjs: fake.mjs classAnswer in the
side's realm: a builtin constructed with no argument, a class of the program an object of its prototype).
Claim: one change enters each class test's branch. Wrong if a recipe's instance differs between the sides or between
the run and its confirmation (a builtin whose no-argument construction reads a clock lean does not seed).
Red first: pair instance_input (PASS-bounded on 10249078ed). LEAN_BREAK=hs-planted-reach-instances: none.

## Mechanism 4 (built): a compared member of a handle input

A member a handle input's declared type does not declare (three.js's `isCompressedTexture` on a Texture, a flag a
subclass sets) read `undefined` on every run (fake.mjs, the w9ed line), and changesOf's compared-member moves skipped
handles. changesOf sets the world's answer at `<handle path>.<member>` to each deciding value (meets' tier); fake.mjs
reads an undeclared member through the search's edits. Claim: a duck-typing flag (`x.isMesh === true`) of a handle
input is taken in one change. Wrong if a recipe's member answer differs between the sides or is not replayed.
Red first: pair handle_member (PASS-bounded on 10249078ed). LEAN_BREAK=hs-planted-reach-handle-members: none.

## Measured (report: /root/lanes/hs-planted-reach/final.md, steps 4 and 6)

- The 38-PR run's unreached rows, pr form by hand (base 10249078ed): 2 of 19 rows PASS-bounded → WITNESS by the
  cells (react#36357 throwIfInfiniteUpdateLoopDetected 0/10 → 6/10; svelte#17662 skip_nodes 0/4 → 4/4), none lost.
  Unit CPU on the 6 rows re-run on bc3551be3d: 130.8 → 164.9 s (react#36357 +53 s: its search now has moves that reach
  targets until its time bound; skip_nodes 12.0 → 6.6 s).
- The switch rule with mechanism 4 on three.js#35082 getFormat: PASS-bounded 0/4 → WITNESS 4/4 (`world arg0.format =
  1023` from the case meet, `world arg0.isCompressedTexture = true`), tries 44 → 32, CPU 26.8 → 23.7 s. The switch
  rule alone met the case and stayed behind the flag, +24.6 s.
- The instance move on n8n#42766~h1's A run: the planted line reached on both sides, the records agree (equivalent).
- Lean's pairs (226 of the families the rules can touch): base 220, head the same 220 plus the 3 new; two false
  differences found and fixed on the way (a typed cell set to `undefined`; a break row two mechanisms answer).
- Hard set: no hit gained by hand (the 4 asks: 2 equivalent, 2 multi-step chains; the 5 edit-not-a-cause: chains);
  the 12 controls by hand: no verdict, reach or witness line changed. The bench of 24 on machine 3 was still running
  at the end of the lane's session.

## Next kinds (census above, not built here), each with the line of lean that stops it today

- An object looked up in a world list (svelte#17728: `path.indexOf(handler_element)` with `handler_element` the
  receiver, `path` the world's `composedPath()`): search.mjs:851 meetPairOf returns no pair when the lookup's argument
  is not a primitive. The move: the list answered holding that object, named by its place (the receiver, an input
  path: run.mjs inputPathsOf), so a replay on fresh environments makes the same list. 17728 needs a second identity
  too (`event[event_symbol] === this`: a symbol-keyed member of a handle).
- A record of a world list meeting values the unit computed (cline#14501: a session whose `title` equals
  `createRequestTitle(requestId)`, `repoContext.repoUrl === input.repoUrl`): search.mjs:940 worldListRead fills a list
  with primitives only (:945 `meetPrimitive(b)`); a list of records needs an element drawn from the list's type with the
  compared fields set to the pairs the filter callback recorded.
- Moves aimed at the unreached statement's path: the turns (search.mjs:1662 aims) choose which start entry the search
  climbs from, never which leaves it changes; on n8n#42117's A form the 270 tries change every plan field
  (`workflowPlan.items[0].parentFolderId`, `dataTablePlan.failures`, ...) while line 468 needs
  `credentialRequest.requirements` grown and `credentialBindResult.incomplete` holding one of its ids. A move order
  that ranks the changes whose leaf a guard of the target reads (run.mjs readPlace already names the place a read
  took) would give such a chain its tries.
- A platform global the environment kind lacks (three.js `GPUBufferUsage` under node): environment.mjs hostObjects.
