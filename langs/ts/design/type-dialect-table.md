# type-dialect-table: a type dialect's class-field rule in one counted table (lane m-reach, 18 Nov)

The g5 audit judged js-class-fields-flow TOOL-BOUND: one dialect (Flow) detected in deciding code by its pragma and a
field-shape regular expression (common.mjs flowFile), and invisible to toolcount (no flow entry in TOOLS).
exec/type-dialects.mjs `TYPE_DIALECTS` holds one row per JavaScript type dialect: the mark of its leading comment, the
class member it alone writes, and whether its toolchain strips type-only fields; common.mjs flowFile reads the rows
(`stripsTypeOnlyFields`). The values are the ones the code held; toolcount's TOOLS gains a `flow` entry (tables commit
of TOOLS). The general form the audit names (read the transform the repository configures for the file) is a change of
what the rule decides and is not built here. Test: tests/js-class-fields.mjs, 4 checks pass before and after; with
LEAN_BREAK=js-class-fields-flow its Flow check fails, before and after.
