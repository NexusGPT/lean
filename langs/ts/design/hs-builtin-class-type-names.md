# hs-builtin-class-type-names: a type named in a module constant's initialiser reads no value

## The gap

new-unit.mjs taintedNames reads each module constant's initialiser for a world global it names free (`const WIN =
process.platform === 'win32'`): such a constant holds a value lean's world answered at load, and a read of it without a
trap is a reach entry. The walk over the initialiser went into its type nodes too, so a type's name was read as a value.
Most lib types (`ReadonlyArray`, `Partial`, `Record`, `Readonly`, `Pick`, `PromiseLike`) are no realm intrinsic and no
name the sandbox models: world.mjs globalKind calls them `bridge`, a global the host sets. So

    const USAGE_COLUMNS = ['id', 'threadId', …] as const satisfies ReadonlyArray<keyof AgentExecution>;

was a "bridge global binding", and `select: [...USAGE_COLUMNS]` a read of it without a trap, with no stub to restate it:
the entry closed the load stubs. n8n#42216~h3, once the EventEmitter heritage was linked as Node's own
(design/hs-builtin-class.md), stopped there: "the load stubs are closed by: a bridge global binding `USAGE_COLUMNS` is
read without a trap (agent-execution.repository.ts)".

## The rule

A type node inside an initialiser (`satisfies T`, `as T`, `<T>x`, a call's or a `new`'s type arguments) is erased by the
compiler: it reads nothing at load, so the walk does not enter it (taintedNames `typeNode`: the syntax kinds from
FirstTypeNode to LastTypeNode). The constant's value expression is read as before: a constant of the same shape whose
value reads a world global (`[Date.now()] satisfies ReadonlyArray<number>`) stays a world binding.
LEAN_BREAK=hs-builtin-class-type-names: a type's names are read as values, as before.

## The pair

`tests/pairs/new_unit_test_type_names`: `selectOf` spreads `COLUMNS` (`as const satisfies ReadonlyArray<keyof Row>`),
`limitOf` reads `Object.values(LIMITS)` (`as Readonly<Partial<Record<keyof Row, number>>>`): both get a proposed test;
`stampsWith` (counter-case, stamps.ts) holds a constant that reads the clock: refused as before.

| state | result |
|---|---|
| base bbedc795d5 | 2 of 6 FAILED: selectOf and limitOf refused ("a bridge global binding `COLUMNS` (`LIMITS`) is read without a trap"); stampsWith refused as on the branch |
| branch | 6 checks, ALL PASS |
| LEAN_BREAK=hs-builtin-class-type-names | 2 of 6 FAILED (selectOf, limitOf) |

## Measured

See final.md (lane hs-builtin-class).
