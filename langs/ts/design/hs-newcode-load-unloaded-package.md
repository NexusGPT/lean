# hs-newcode-load: a package a file outside the load imports is stubbed as the loader would link it

Lane hs-newcode-load, on 74ffdd318e (lane/w9fg). The hard set's n8n#41883~h1 (`RateLimitsPublicController.updateRateLimitSettings`)
and n8n#41825~h3 (`PublicApiRateLimitService.createEnforceLimitsMiddleware`) shared one closer of the load stubs: `a package
binding \`FormData\` is read without a trap (utils.ts:39)`, n8n-workflow's `isObjectEmpty` reading `obj instanceof FormData`.

## The gap

The reach walk (exec/new-unit.mjs unitWalk) reads a member body of a class reached through a type (lane w9au: it may run on an
instance handed in). There, a read of a package binding without a trap is noted with the package a stub at load restates,
but only when the unit's load linked that package (`faked.has(spec)`). n8n-workflow's utils.ts was never linked by the
unit's load (reached through types), so form-data was never linked, the entry named no package, and it closed the load
stubs: no case of the unit was stubbed at load. The same held for a file a dynamic import of the reach links when the unit
runs it (n8n#41805~h2: langsmith-tracing.ts, `ROOT_CONTEXT` of @opentelemetry/api).

## The rule

The loader links every package as lean's recording fake (resolveModule: an external specifier is a fake), whenever the file
importing it loads. So a package that a source file the load's graph does not hold imports is linked when that file loads,
as the same fake; a read of its binding without a trap is the fake's, and the test's stub of that package (a hoisted module
mock, which answers a later import too) answers it as it answers a package the load linked (lane w9cq). `atFileLoad(spec, f)`:
the file is outside the load's graph (graph known), the spec is a package (the import's surface, kind package or undeclared,
not quiet). It applies to the direct read, the read of a declaration-file binding and a tainted module constant
(`ownSpecs` with `stubbedIn(f)`). A shape of the load graph and the file's imports, never a file, a repository or a unit.
LEAN_BREAK=hs-newcode-load-unloaded-package: no package, as before.

## Pair

`tests/pairs/new_unit_test_unloaded_package`: `labelOf` calls a method of a class reached through `import type`, whose body
reads `this instanceof FormData` (pkg-form); `kindOf` imports a helper dynamically that does the same. Base 74ffdd318e: both
refused (`the unit's reach: a package binding ... is read without a trap`). Branch: both get a test. Under the break: refused.

## Measured

See /root/lanes/hs-newcode-load/final.md: n8n#41883 and n8n#41825 moved past utils.ts:39 to the next closer (names Date, then
names global); n8n#41805 past langsmith-tracing.ts:363.
