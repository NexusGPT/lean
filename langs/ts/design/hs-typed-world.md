# hs-typed-world: the typed world draws from the checker's resolved type

Lane hs-typed-world (from w9g17 93f902317f). Files: `exec/spec.mjs` (specOf: the imports' reading), `exec/fake.mjs`
(`siteReturns`), `exec/run.mjs` (`workerReads`, one walk), `tests/break.mjs`, pairs `typed_world_reached`,
`typed_world_merge`.

## What was wrong

lean's typed world answers a call of a faked module's member by the member's type (fake.mjs `request` →
`env.typed(path, tspec.returns)`), where `tspec` is `env.shapes.imports[<specifier>].members[<name>]`, read by
spec.mjs from the import declarations. Four gaps stood between that reading and what the checker knows:

1. **The worker could not read a package folder below the tree's root.** run.mjs `workerReads` gives the worker the
   `node_modules` folders found walking up from each *tree* (the checkout's root), and their real paths. A checkout
   whose packages sit beside a sub-package's manifest (`client/node_modules`, a link to an install outside the
   checkout, as the bench's oracle install is linked) was not among them: the link's target was unreadable
   (`ERR_ACCESS_DENIED`), so the worker's type program held no package (79 files against 1467 on the command line)
   and every package type was the error type, read as `opaque`. The walk now also starts at each side's file.
2. **Only the unit's own file's imports were typed.** A project file the unit loads as code (a hook file, a store
   file) calls its packages through the same module fake (`env.module(specifier)`), but nothing typed them: the call
   took the untyped menu (a handle, null, undefined, 0, ...). spec.mjs now also reads the import declarations of the
   project files the unit's file reaches by import/re-export (breadth first, at most 200 files), for package
   specifiers only (a relative specifier means a different file in each importer; a specifier the checker resolves to
   a project source file is loaded as code), after every shape of the unit's own (so none of the unit's shapes is a
   reference into one read here), in a budget of their own (8000 nodes) and from depth 3 (a member's own members are
   read; past that the cut leaves of `cutSpec`). Those files' identifiers count as named (a service's members are the
   named ones).
3. **A call answered the declared first signature.** `sg[0].getReturnType()` of an interface of overloads, or of a
   generic function, is the first overload with its type parameters unread. The answer is now the return type of the
   signature the checker resolved at the file's call (`checker.getResolvedSignature`): the overload whose parameters
   admit the arguments, with its generics instantiated by them. A type the checker computes from them (a mapped type
   over a setup function's return, a conditional type) is then a concrete type whose apparent members
   `getPropertiesOfType` lists. A binding the file never calls, or a call the checker cannot resolve, keeps the
   declared first signature.
4. **One member, several places.** A member called at several places answers each by its own (`defineStore('ui',
   setup)` in one store file and `defineStore('root', setup2)` in another make two stores). Each call is a `site`
   `{ file, args, returns }`: its file (null for the unit's own file, which each side loads under its own name), the
   arguments the checker types as literals, the resolved return. fake.mjs `siteReturns` takes the sites of the file
   whose code makes the call (the nearest stack frame outside lean's code: a file lean compiled by its path; any other
   frame reads as the unit's own file, on both sides alike), the first whose literal arguments the call's equal, else
   that file's first; a member with one site keeps no sites. At most 24 sites a member.
5. Two import declarations of one module in the unit's file: the second replaced the first's members. Both are typed.

## Rules by shape

| shape read | where | break row |
|---|---|---|
| a package folder below the tree's root, linked out of it | run.mjs workerReads | `hs-typed-world-reads` |
| a package imported by a project file the unit reaches | spec.mjs specOf (reached files) | `hs-typed-world-reached` |
| a call of an imported binding: the checker's resolved signature | spec.mjs callMember | `hs-typed-world-resolved` |
| one member called at several places | spec.mjs callMember sites, fake.mjs siteReturns | `hs-typed-world-sites` |
| two import declarations of one module | spec.mjs specOf | `hs-typed-world-merge` |

`hs-typed-world-reads` has no pair: a pair cannot hold a link out of its own tree. It was measured on
Checkmate#3398~h3's checkout (below).

Not built: reading a *generic* (uninstantiated) mapped or conditional type by `checker.getApparentType`. Every yardstick
type became concrete once read at the resolved call, and no measured unit needed it.

## Measures

See `/root/lanes/hs-typed-world/final.md` (before/after per id, the pairs' three states, dev facts).
