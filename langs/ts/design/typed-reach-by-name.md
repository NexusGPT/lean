# typed-reach-by-name: a changed file's reach is the files whose emit can read what it changed

## What was slow

The typed reading reads a changed file through its reach. Before, the reach was the importer closure: the file and
every file that imports it, transitively, on both versions (typed-reach-both-sides). Each file of the reach is emitted
on both sides. On n8n's cli project, some changed files have more than 1,700 files in that closure. For example,
n8n#42332 skill-content.ts has 1782.

## What another file's emit reads of a module

TypeScript's emit of a file reads another module's types in three ways only:
- a const enum's member values, inlined;
- whether an imported name is a value or a type only (the import is kept or elided);
- decorator metadata (emitDecoratorMetadata). design:type, design:paramtypes and design:returntype are serialised from
  the annotations of decorated classes, members and parameters.

A class named in an annotation is serialised as its constructor, and an interface as Object, whatever their members
hold. A type alias is serialised as what its own type resolves to. A node that looks inside a type (`typeof x`,
`X['m']`, `keyof X`, a mapped, conditional, import or infer type) is serialised from the types it reads.

## The rule

The reach is the union of two sets.

1. By name (byNameWalk). A file is read when it binds a changed name of a module it imports.
   - The changed file's changed names are those whose declaring text differs. The compared text is a declaration's
     type surface (surfaceOf): a function or a member's signature, and its body only when no annotation gives its
     type; a class's heritage and members; a variable's annotation, else its initializer; an interface, alias or enum
     whole. Import bindings and export-list entries are compared too. The file is compared between the versions, and
     between the head and each unit's text put back.
   - Names pass from file to file only through what re-exports them: `export { x } from`, `export *`, `export * as`,
     an export list or `export default` of an imported binding, `import x = N.y`, and an enum whose initializers read a
     changed name (its values change). A class, a function, an interface, a type alias or a variable keeps its kind
     whatever its type holds, so it passes nothing on by name. What looks inside it is read by set 2.
   - A file that takes the module whole is read: a namespace import, `import x = require`, `export *`, `export * as`,
     and a side-effect import. An `import()` or `typeof import()` reads the file too. A discarded `import()` (an
     expression statement, under `await` or `void`) binds nothing. A used `import()` binds a value, whose type only
     set 2 reads.
   - An import none of these show (require, a reference), and a JavaScript or CommonJS importer: the file is read and
     every name it exports is changed.

2. By decorator metadata (metadataHits). The candidates are every file of the whole importer closure, on both sides.
   A candidate is read when one of its decorated annotations resolves to a changed name. A changed name is a name of
   the changed file, or a name that set 1 passed into another file.
   - The annotations are: a constructor's parameters when the class or a parameter is decorated, and a member's
     type, parameters and return type when the member or one of its parameters is decorated.
   - Each type reference's name is resolved by the checker (getSymbolAtLocation, then getAliasedSymbol through
     import and re-export aliases).
   - A type alias is followed into its own type.
   - A node that looks inside a type is followed through every name its declarations' type surfaces hold.
   - No emit and no type check: names are resolved, not types.

The whole importer closure is kept (expandReach) when the names cannot be told:
- the changed file is JavaScript or CommonJS;
- a side has `export =`;
- the `export *` list changes;
- a changed name's symbol also has a declaration in another file (a module augmentation or a merge).

A changed file that declares globals (`declare global`, an ambient module, a script) is read whole, as before
(declaresGlobals). Each file is expanded through every side's importers: the both-sides rule of expandReach stays as
it is.

A const enum is covered by name: a use must name the enum through an import or a re-export chain. Import elision (a
name that changes between a value and a type) is covered by the by-name importers: the file that imports the name
binds it, and is read.

## Where

`langs/ts/typed.mjs`: byNameReach, byNameWalk, moduleModel, surfaceOf, exportedChanged, readsOf, metadataHits. It is
used in readGroup's reach and in reachSizeOf (the order of typed-smallest-reach). With LEAN_MEM_TRACE set, each `file`
line also lists the files read (`read`), for the proof.

## Switches

- `LEAN_BREAK=typed-reach-by-name`: the whole importer closure, as before.
- `typed-reach-metadata`: set 2 off (case 10 fails).
- `typed-reach-dynamic`: a used `import()` passes every name on (case 9 fails).
- `typed-reach-carry`: every declaration passes a changed name on, as in this unit's first version (case 7 fails).
- `typed-reach-surface`: a declaration's whole text is compared and followed, not its type surface (case 11 fails).

## Test

`tests/typed-reach-by-name.mjs`, 12 checks in 11 cases:
1. a by-name importer stays in;
2. an importer of another name is out;
3. a decorated parameter typed through an alias of a changed class-to-interface stays in (its paramtypes differ);
4. a namespace importer stays in;
5. a merge with a declaration in another file keeps the whole closure;
6. an `import()` importer stays in;
7. and 8. the importers of a function are out, whatever the function's body or inferred type holds;
9. a file that loads the module by a discarded `await import()` is in, and its importer is out;
10. a decorated parameter typed by an alias in another file, over a changed type, is in, though its file never imports
    the changed name;
11. a change inside a function's body, under its annotation, changes no name: the function's importer is out.

On the base (f623d7b359), 8 of the 12 checks fail. Under `--break`, the same 8 fail.

## The versions measured on the way

Three earlier versions of this unit were measured on n8n#42332 skill-content.ts, and each read too much:
- passing a changed name on through every declaration whose text holds it: 1379 files;
- the same through type surfaces only: 1336 files;
- plus discarded `import()` read as side effect only: 1330 files.

The cause was the propagation through classes. A constructor parameter typed with a changed service passed the change
to every class injected with it.
