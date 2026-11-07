# hs-newcode-load: a world global held under a const alias whose every use is a trap use is read through the trap

Lane hs-newcode-load. n8n#41883~h1, after the unloaded-package and walk-stub-names rules: the walk closed the load stubs on
`names global (globals.ts:28)`, @n8n/typeorm's `getMetadataArgsStorage` (reached through the type of an injected repository):
`const globalScope = global as any; if (!globalScope.x) globalScope.x = new MetadataArgsStorage(); return globalScope.x`.

## The gap

Lane w9cs (rule 3) reads a naming of a world global through a trap (a member's object, a callee, `new`'s target, a tag) as a
request the run records, which the writer restates or refuses at run (`platformTrap`); a use that holds the value is a stop,
since no trap sees what is done with it (`typeof process`, a value handed on). The alias above holds the global, but every
use of the alias is a member read or write: the same object read through the same traps as `global.x` would be.

## The rule

`aliasTrap(n)`: the naming is the initialiser of a const binding (through `as`, `!`, parentheses, `satisfies`), and every
reference to that binding in its scope (the checker's symbol) is a trap use, one at least. Then the naming is a trap use,
judged by `platformTrap` as a direct one. Any other use of the alias (handed on, compared, `typeof`) keeps the stop, and so
does an alias in a file the unit's load linked (its code ran under lean's run; w9eh's new_unit_test_load_linked_source holds
`const clock = Date` there and keeps its refusal: the first cut broke it, narrowed in the commit after). A
shape of the syntax and the checker's symbols, never a file, a repository or a unit. LEAN_BREAK=hs-newcode-load-alias-trap:
a held global is a stop, as before.

## Pair

`tests/pairs/new_unit_test_alias_trap`: `statusOf` calls a method of a repository class reached through `import type` whose
body reaches a store kept on `global` under an alias (a test on the branch, refused on the base and under the break);
`whereOf` reaches an alias handed on as a value (refused on the base, the branch and under the break).
