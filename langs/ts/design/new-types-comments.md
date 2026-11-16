# new-types-comments: what an added file's types unit text does to the emit, by form

## What was missing

The types unit of an added file is read by emitting the head with that unit's own text taken out (typed.mjs; lane
hs-new-code). When that emit equals the head's, the unit is PASS-typed: "its type declarations emit no JavaScript". When
it differs, the row was ASK "new file: no parent emit to compare with; without this unit's text the emit differs in
<file>", with no words a reader can act on. In the even half of batch 3 (b3-a-full), 11 pieces in 8 files ended so; 7 pieces
in 5 files still do on batch 4. The two shapes read by hand:
- a JavaScript script's types text is its JSDoc blocks plus the shebang line (the ledger routes both to the types unit). The
  emit drops comments (removeComments) but keeps a shebang, so the shebang made the difference (gemini-cli#26338
  scripts/check-inbox.js);
- decorated TypeScript under emitDecoratorMetadata: type annotations reach the emit as `__metadata("design:...")`.

The equal case had the opposite gap: the emit drops every comment, so a comment a tool reads (a test runner's environment
pragma, a bundler's annotation) was decided "emit no JavaScript" although a tool of the build or test chain acts on it.

## The rule

For an added file's types unit (typed.mjs readUnits, ownTextDiffers, ownComments, toolRead):
- The unit's own comments are those of the head that the head without its text lacks.
- Own file's emit differs: both emits are normalised (shebang lines, pinned `/*! */` comments, blank lines removed).
  - Equal after that and the head's emit starts with a shebang the other lacks: ASK, "its text holds the file's shebang
    (#!...), which the shell reads to run the file".
  - Equal and one of the unit's own comments has a TOOL_READ_COMMENTS form, or the file's code reads a function's own
    source text (Function.prototype.toString, `.toString()` on a function the file binds): ASK with that named.
  - Equal otherwise: the unit is equal if no other file of its reach differs, with the reason "its text is comments the
    runtime does not read".
  - Still different, and only in `__metadata("design:...")` lines under emitDecoratorMetadata: ASK, "its type annotations
    reach the emit as design:type metadata".
  - Any other difference: as before.
- Emit equal as before ("emit no JavaScript"), but one of the unit's own comments has a TOOL_READ_COMMENTS form or the file
  reads a function's source: ASK, "the head emitted without this unit's text equals the head's, but its text holds <form>
  (<match>), which a tool of the build or test chain reads".

TOOL_READ_COMMENTS (typed.mjs, one constant, with what reads each):
- file pragmas: @jsx, @jsxImportSource, @jsxFrag, @jsxRuntime, @vitest-environment, @jest-environment, @flow;
- bundler magic comments: webpackChunkName and the other webpack* hints, @vite-ignore, #__PURE__, @__PURE__,
  @__NO_SIDE_EFFECTS__;
- coverage and source-map directives: istanbul, c8 and v8 ignore, sourceMappingURL=, sourceURL=.

License and description JSDoc are the inert case.

The reading store's key carries the rule (`newTypesComments: 1`), so a reading stored before it is not taken for it.

## Limits

- Only an added file's types unit. A changed file's units and the other pseudo-units are read as before.
- Forms are matched in the unit's own comments only; a tool comment elsewhere in the file belongs to the unit that holds
  it.
- `.toString()` counts only on a function or class the file binds by name, or a function expression; a read of a
  function's source through another value is not seen.

## Switch

`LEAN_BREAK=new-types-comments`: as before. Test: `tests/new-types-comments.mjs` (5 checks). On da594ea5a6 and under
`--break`, 4 fail: shebang, pragma, annotation, and the function's inert case (no such function there; under `--break` it
answers null). The license check passes before and after.
