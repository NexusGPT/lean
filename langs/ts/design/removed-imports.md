# A removed unit's import edges (lane r3-checks, 2026-11-17)

Lean: `pr.mjs importEdges`, called by `removedReferences` (lane/r3-imports, on lane/batch16 439dad4264). Checker: the
verdict rule `gone-code-imports-gone` (harness/da/outcomes.py, lead/batch4).

## What was missing

`removedReferences` records the files that name a removed unit's word on each side (`git grep -w -F`). A word search
cannot tell an import of the removed function from another binding of the same name, a member call or a comment. On the
447 pull requests, 15 open `proof/removed-unit` files hold units that are named elsewhere: by callers the change edits, by
other packages' own functions of that name, or by a committed bundle.

## The record

Each file the search found naming the unit (its word; for a deleted file's units also the file's stem) is parsed as
code (TypeScript's parser, that side's text) and put in one class. `references.imports` = `{parent, head, own, read,
limit}`. `parent` and `head` each hold these classes:

- `importers`: an import, export-from, require, dynamic import or `import x = require()` whose specifier resolves to the
  unit's file and binds its name, or binds the whole module (a namespace, a default, a side-effect import). For a
  module or types unit, any import of the file counts.
- `declares`: no such edge; the file declares the name itself (another binding, a moved copy, a committed bundle).
- `importsOther`: it imports the name from another module.
- `other`: it names it in code with none of these (through an object or a global, which no import shows).
- `text`: a file that is not code.

Each entry is `{file, changed}`, where `changed` means the change adds, modifies or deletes that file.

`own` is the unit's own file at the head:
- `none`: it no longer names it;
- `importsOther`: it names it only through an import of another module, so the unit moved;
- `other`: it still names it with no import;
- `deleted`: the file is gone.

A specifier resolves by its relative path (code extensions, an index file). Failing that, it resolves by its last two
or more path parts, which covers an alias such as `$lib/...`. A member unit (`Class.m`) is reached through its object,
so its record is `{unread}`. A side with more than 200 such files is `{unread}`.

Lean decides nothing with it.

## The checker's rule

A removed unit is decided (`gone-code-imports-gone`) when all of the following hold:

- every parent importer is a changed file;
- the head has no importer and no `other` file;
- every head file that declares the name is a changed file (a move into it);
- its own file is `none`, `importsOther` or `deleted`.

It stays open in any of these cases:

- a name reached with no import (`other`, a member unit);
- an unchanged file at the head that declares the name (a committed bundle, or another binding the read cannot tell
  apart);
- the package's public entry (`publicEntry`);
- a type check of its folder with new failures.

## Switches and tests

- `LEAN_BREAK=removed-imports`: no `imports` field, as before. Test: tests/removed-imports.mjs. Five checks are green
  with the read and red under the switch: gone, kept, moved, a deleted file with a namespace importer, and a member.
- Checker: rule_mode `gone-code-imports-gone`.
