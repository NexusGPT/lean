# w9er: a dynamic import of a named module is read as a static import is

Lane w9er. The hard set on 2fce8ea180 (`hard-all-int9-2fce8ea180-dacccf409802-2`) holds three units whose every case was
refused with `the unit's reach: imports a module dynamically` (n8n#41805~h1, n8n#41805~h2 `sandbox-tracing.ts:26`,
typescript-go#4642~h3); the easy set holds none. The reach walk (`exec/new-unit.mjs unitWalk`) refused every
`import(...)` outright, whatever it named.

## The rule

The loader links and evaluates a dynamically imported module when the unit runs it (`importModuleDynamically`), exactly
as it links a static import, so the walk reads a literal specifier as a static import's:

- a module of the repository: the owners of the names the file takes of it (`dynamicReads`, lane w9cs2: `const { a } =
  await import('x')`, `(await import('x')).a`); every statement of it when the namespace is bound to a name or goes where
  the file's text does not follow (as a namespace import is walked);
- a package or a builtin: its namespace is lean's fake, every member read through its trap: nothing to note (the test
  restates it as it restates a static import's package, `vi.mock`);
- a specifier no program file and no package answers: `an import lean cannot follow`, as a static one;
- a computed specifier (`import(name)`): refused, `imports a module whose name is computed`.

A shape of the code (an import call with a literal argument), never a file, a repository or a unit. `LEAN_BREAK=w9er-dynamic-import`:
every dynamic import is refused outright, as before.

## Pair

`tests/pairs/new_unit_test_dynamic_import`: `lazyScale` imports `./helper` dynamically and calls its `scale`. Before:
`new:coverage` (imports a module dynamically (candidate.ts:7)), no test. With the rule: `new:proposed-test`, every
statement reached. Under the break: refused again.
