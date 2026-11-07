# w9ew: a package the load never linked is unlinked whole

Lane w9ew. n8n#41890~h1 (`parseLimit`, reached through `AgentMemoryEntriesService.list`), after lanes w9es, w9eu and w9ev:
still refused by the reach of `packages/@n8n/api-types/src/agents/dto.ts` (a class that runs code at load; a binding read
without a trap). The service imports that package's class with `import type`: the compiler erases the import, the loader
never links `@n8n/api-types`, and none of dto.ts ever runs under the unit. The checker's program still resolves the class
(a workspace source), so the walk followed a member of the parameter's type into dto.ts and read its load-time code as if
it ran.

## The rule

Lane w9eh marked unlinked the source files of a package the load linked as lean's fake. This lane adds the package the
load never linked at all: a source file outside the load's graph whose nearest package.json names another package than
the unit's is unlinked, whatever the import that reached it. A read of its member at run is a trapped request, as for a
faked package's source. The unit's own package's files stay read as before (a sibling file the load did not link may run
at run through a lazy import of the unit's own code). `LEAN_BREAK=w9ew-unlinked-package`: the faked packages alone, as
before.

## Pair

`tests/pairs/new_unit_test_type_only_package`: a workspace of two packages; the unit reads a field of a parameter whose
class comes from the other package through `import type`; that class holds a static initialiser naming `window`. Before:
refused (`names window`). With the rule: a test. Under the break: refused again.
