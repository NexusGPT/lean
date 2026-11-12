# hs-reach-chains: an input for every changed statement behind a chain of conditions

Lane hs-reach-chains (2026-11-12), after hs-planted-reach (a602f4cb92). The yardstick: the hard set's seven planted bugs
whose changed statement no input completes (PASS-bounded on the fast loop, /root/fast/unit.sh), and the 38-PR run's
rows "changed code lean's runs never reached". Each mechanism below is general (no id, file, repository or kind named),
red first on a pair, with a LEAN_BREAK row.

## The census of the seven (lean's stop, and what the search log shows; m2 runs/rc-*, LEAN_SEARCH_LOG=1)

| bug | stop on the base | the line of lean that stops it |
|---|---|---|
| svelte#17728~h1 | line 214 `handler_idx === -1` never false | `event[event_symbol]` (a module's `Symbol('events')`) on a handle: fake.mjs get trap answered every symbol key `undefined` (1,002 reads, no move could set one). Then `path.indexOf(handled_at)` must find the very object `this` is: no object was ever met in a lookup (meetPairOf: primitives only) |
| node#66154~h2 | line 1615 `dest[kState].state === 'writable'` never false | `new WritableStreamDefaultWriter(dest)` brand-checks dest: dest is a real platform stream, its `kState.state` the stream's own (never `erroring`/`closed` on a fresh one). A platform object built in a given state: not built |
| cline#14501~h2 | line 578 guard taken, every input left (authentication_required) | the observed tests' handles are revived untyped (observed.mjs revive: `$handle` → `env.fake(at)`, no declared type), so `getAuthToken()` answers a handle and the search climbs its members (`obs#N.this.options.getAuthToken()#k := fake`, the 10 most tried changes); the declared `() => Promise<string \| undefined>` is never read there |
| cline#13974~h1 | line 244 never took the branch | a callee of the file returns a value only past its own gates (`isRemoteConfigEnabled`, a JSON text a zod schema admits) |
| n8n#42117~h2 | 18 threw (seeded fault `this.tagImporter.apply`), 12 returned | line 468 needs `requirement.id ∈ new Set(credentialBindResult.incomplete)` in a callee of another file and `getWorkflowConsumerIds(requirement)` non-empty; 270 tries, 0 kept |
| svelte#18330~h3 | line 81 guard taken, every input left | `@param {Parser}`: a class of the program drawn as a handle; a real instance on a text the parser accepts is needed |
| Checkmate#3398~h3 | every input threw (TypeError) before line 100 | the bare checkout: with the client install linked (m2, 15:16:56) the line is reached and differs on the base lean too: the install is the only cause |

## Mechanism A: a member under a program's symbol key is a member (exec/fake.mjs symbolMember)

Claim: a member of a handle read under a symbol that is not one of the language's own (`Symbol.iterator`,
`Symbol.toPrimitive`, ...: every realm shares those) is the program's own state behind a key its module made, and is
answered as a named member is: the world's varied answer at `<path>[Symbol(<description>)]` (fake.mjs answer: a
handle, null, an empty list, ...), which the search's moves and meets then set. The path names the symbol by its
description, so both sides (each loading its own module, its own symbol) answer the same. Only lane B's runs: no
request on the trace, no entry of the writer's records (a test cannot restate a symbol member), none while modules
load. A plain handle of a type lean reads whole does not declare it: `undefined` unless the search set it.
What would prove it wrong: a pair or a hard-set bug whose verdict changes because a brand check (`x[kBrand]`) now
passes on a handle where the program would refuse a world object; the fast loop's all-108 pass and the pairs of the
families that read symbols are the check.
Break: LEAN_BREAK=hs-reach-chains-symbol-members (`undefined`, as before). Pair: world_symbol_member.

## Mechanism B: an object met in a lookup (exec/fake.mjs objectMeetOf, listLookup; exec/search.mjs meetPairOf, worldMeetChanges)

Claim: a lookup by identity (`path.indexOf(node)`, `list.includes(this)`, `seen.has(o)`) whose argument is a handle
and whose collection holds handles is a meet of objects: the world's answer at the argument's path may be one of the
collection's objects, and the world's answer at an element's path may be the argument (a world-kind change
`ref:<path>`; fake.mjs `held(path)`: the object the run holds there). A handle read as a list answers
`indexOf`/`includes`/`lastIndexOf` of an object from its own elements (as its `forEach`/`find` do already), since only
a list's lookup takes an object; with a primitive argument the world's function answers as before (a handle may stand
for a string).
What would prove it wrong: a pair whose handle stands for a string and is looked up with an object (none known), or a
false WITNESS from a `ref:` that makes two sides hold one object where the program could not.
Break: LEAN_BREAK=hs-reach-chains-object-meets. Pair: meet_object_lookup.

## Measured

See /root/lanes/hs-reach-chains/final.md (each number beside its command and run folder).

## Next kinds (with the line of lean that stops each)

- An element of a typed list the world answered taking the object (svelte#17728~h1: the move `handled_at := ref:this`
  is made, but on the draws that reach it `this` is the path's first element, where `<` and `<=` agree; an element's
  `into` move needs the list's path and the element's index, which a typed answer's real array does not carry:
  search.mjs meetPairOf's `held.keys` are values only).
- Revived handles honour their declared type (cline#14501~h2): observed.mjs revive `$handle`/`$fake` → `env.fake(at)`
  with no spec; the receiver's declared field (spec.receiver's members) would type `options.getAuthToken` so its call
  answers a string.
- A platform object built in a state (node#66154~h2): the stream's internal slot is the platform's own.
