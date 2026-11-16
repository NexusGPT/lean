# typed-reach-by-name: a changed file's reach read by the names it changes

## What was slow

The typed reading reads a changed file through its reach: the file and every file that imports it, transitively, on
both versions (typed-reach-both-sides). Each file of the reach is emitted on both sides. On n8n's cli project, some
changed files have more than 1,700 files in that closure. For example, n8n#42332 skill-content.ts has 1782. Each of
them takes minutes, and the reading's share of the budget (TYPED_SHARE) ends before the files after it are read.

Measured on n8n#42332 skill-content.ts (by the lane's oracle byname.mjs):
- the changed name is `RuntimeVersion`;
- 2 of the 1782 files read it by name;
- 0 files have a decorated class, member or parameter whose annotation resolves to it (emitDecoratorMetadata is on);
- the 16 files whose emit differs are all files the pull request changes.

## The rule

Another file's emit reads a module's types only through a name it imports from that module. Three cases:
- a const enum's value inlined;
- an import kept or elided by what the name is;
- decorator metadata naming a type's runtime constructor.

A name's type is built from the names that its declaration's text holds. So:
- a name of the changed file is changed when the text of what declares it differs. That is a declaration, an import
  binding or an export-list entry. The changed file is compared between the versions, and between the head and each
  unit's text put back;
- in any file, a top-level declaration whose text holds a changed name changes the names it declares, until nothing
  more changes. This covers a type alias over a changed class, and an interface whose member is typed with it;
- the changed names pass from file to file through imports and re-exports. A file is read when it binds a changed name.

A file that takes a module whole is read, and every name it exports from that module is changed. These cases are:
- a namespace import;
- `import x = require`;
- `export *` and `export * as`;
- a side-effect import (the file is read; it binds nothing).

A file can also import the module in a way that the declarations above do not show. Examples are `import()`,
`typeof import()`, require and a reference. The file is read, and every name it exports is changed. A JavaScript or
CommonJS importer is treated the same way.

The whole importer closure is kept when the names cannot be told:
- the changed file is JavaScript or CommonJS;
- a side has `export =`;
- the `export *` list changes;
- a changed name's symbol also has a declaration in another file (a module augmentation or a merge).

A changed file that declares globals (`declare global`, an ambient module, a script) is read whole, as before
(declaresGlobals).

Each file is expanded through every side's importers (the both-sides rule of expandReach stays as it is).

A const enum is covered by name: a use must name the enum through an import or a re-export chain. Import elision (a
name that changes between a value and a type) is covered by the by-name importers: the file that imports the name
binds it, and is read.

A decorated parameter typed through an alias of a changed class stays in. The alias's name is changed in its own
file, and the decorated file imports the alias.

## Where

`langs/ts/typed.mjs` byNameReach (and moduleModel, exportedChanged, readsOf). It is used in readGroup's reach and in
reachSizeOf (the order of typed-smallest-reach). With LEAN_MEM_TRACE set, each `file` line also lists the files read
(`read`), for the proof below.

## Switch

`LEAN_BREAK=typed-reach-by-name`: the whole importer closure, as before.

Test: `tests/typed-reach-by-name.mjs`, 8 checks in 6 cases:
1. a by-name importer stays in;
2. an importer of another name is out;
3. a decorated parameter typed through an alias of a changed class-to-interface stays in (its paramtypes differ);
4. a namespace importer stays in;
5. a merge with a declaration in another file keeps the whole closure;
6. an `import()` importer stays in.

On the base (f623d7b359), 4 of 8 checks fail; under `--break`, 4 of 8 fail.
