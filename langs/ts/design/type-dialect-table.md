# type-dialect-table: a type dialect's class-field rule in one counted table (lane m-reach, 18 Nov)

The g5 audit judged js-class-fields-flow TOOL-BOUND: one dialect (Flow) detected in deciding code by its pragma and a
field-shape regular expression (common.mjs flowFile), and invisible to toolcount (no flow entry in TOOLS).
exec/type-dialects.mjs `TYPE_DIALECTS` holds one row per JavaScript type dialect: the mark of its leading comment, the
class member it alone writes, and whether its toolchain strips type-only fields; common.mjs flowFile reads the rows
(`stripsTypeOnlyFields`). The values are the ones the code held; toolcount's TOOLS gains a `flow` entry (tables commit
of TOOLS). The general form the audit names (read the transform the repository configures for the file) is a change of
what the rule decides and is not built here. Test: tests/js-class-fields.mjs, 4 checks pass before and after; with
LEAN_BREAK=js-class-fields-flow its Flow check fails, before and after.

## Second half (rows 32 hs-flow-declare, 43 hs-flow-as-cast, 51 hs-one-reading)

Every reading of lean reads a file through common.mjs sourceText, which blanked Flow's own syntax by calling the Flow
stripper by name. The dialect's row now holds its reading (`strip`: exec/flow-syntax.mjs flowStripped) and sourceText
applies every row's reading (`typeDialectReading`). The Flow grammar itself (annotations, `declare` statements, `as` casts
to Flow-only types) stays in exec/flow-syntax.mjs: a grammar is no table of names; the row is what names it, so a second
dialect is one row with its own reader. toolcount counts the row, not the grammar's code.
