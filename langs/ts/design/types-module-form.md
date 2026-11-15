# types-module-form: an added file's types unit taken out keeps the head's module form

## What was missing

An added file's types unit (common.mjs TYPES_UNIT) is read by the typed reading on its own text: the head with the unit's
own edits taken out (pr.mjs ownEditsOut) against the head, in this file and in every file that imports it. Equal: the
declarations emit no JavaScript (PASS-typed; the checker's `types-emit-nothing`). Not equal: ASK, "without this unit's text
the emit differs".

A file whose every statement is a type declaration (`export interface`, `export type`, `import type`) is a module on the
head: its compiler emits the module's empty form, `export {};` (CommonJS: `"use strict"` and the `__esModule` mark). With
the declarations taken out no import or export is left: the text is a script, which emits nothing. The two emits differ in
that mark alone, and the unit was ASK for the file's form, not for code its declarations add.

Counted on the 447 (rs-a-full + rs-b-full, file level, the cause being the file's last open piece): of 25 new-code files
whose open piece is a lean row with no words of a cause, 10 are this `(types)` ASK row; 6 of them are type-only files
(cline#13652 agent-plugin/types.ts, cline#14359 llms/transcription.ts, cline#14417 cloud/repositories.ts and
cloud/types.ts, react#35944 ReactFiberConfigNoop.js (Flow), n8n#42529 setup.mjs (other pieces open too)). The other 4 are
decorated controllers whose types do reach the emit (decorator metadata): not this rule.

## The rule

The text taken out ends with `export {};` exactly when the head parses as a module (the parser's
`externalModuleIndicator`, after the Flow strip lean reads every file through) and the text taken out does not
(pr.mjs keptModuleForm). The mark is what the compiler itself emits for a module with no value; the reading then compares
the declarations alone, in this file and in its importers, as before.

With design/types-names-kept.md (the next commit) an exported type-only file keeps its form through its kept names
(`export type N = any`): the 6 files above flip under either rule. This rule alone decides a file made a module by a
type-only import alone (its pair, tests/pairs/new_types_module_form, is that shape since then).

## Limits

- A types unit that changes another file's emit (a type read under emitDecoratorMetadata, tests/pairs/new_types_reach)
  stays ASK: the importers are read as before, the mark changes nothing there.
- A file that is a module by its extension or options alone (`.mjs`, `moduleDetection: force`) is one on both texts: no mark added.
- Changed files (a parent exists) are not touched: their types unit is put back from the parent's text, which keeps its form.

## Measured by hand

`pr.mjs --units '<file>::(types)'` on a checkout at the pull request's head, LEAN_BREAK=types-module-form then on:
cline#13652 agent-plugin/types.ts ASK -> PASS-typed (265 files read), cline#14359 transcription.ts ASK -> PASS-typed (7),
cline#14417 cloud/repositories.ts ASK -> PASS-typed (6), cloud/types.ts ASK -> PASS-typed (7).

## Switch

`LEAN_BREAK=types-module-form`. Test: `tests/types-module-form.mjs` (pair `tests/pairs/new_types_module_form`, CommonJS;
`new_types_reach` and `new_types_erased` kept green); `--break` must fail.
