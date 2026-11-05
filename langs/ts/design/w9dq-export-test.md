# w9dq: a unit no export names, tested under the export the proposal adds

The lead's hand fix, 2026-11-05, on the int5 head (w9dp + w9dn).

## The gap

The test writer (`exec/new-test.mjs`) tests a top-level unit no export names through the exported units that call it
(lane w9be): the callers' admitted calls that complete a statement of the unit are the cases. When no caller's call
completes one, the unit is refused: "not exported and no exported caller completes a statement of it on a drawn
input". On the practice corpus this is the largest reason the writer stops: 40.3 % of its stops after the world stubs
(the w3 re-measure, 2026-11-04). cline#13857 `mergePromptEvidence` is one: a pure helper its only caller `send`
reaches inside a failure-recovery branch after a transport error, which no drawn input enters.

## The rule

When the through-caller path refuses such a unit and the unit's own draws closed, the writer tests the unit itself:
its closed calls are the cases, the test imports the unit by name, and the proposal carries the one-line edit that
makes the import resolve (`needs.export`: `export ` inserted before each top-level declaration statement of the name,
an overloaded function having several; each edit records the line, the column and the line's text as it reads). Lean's
self-check runs the test against a virtual sibling of the candidate holding the edit. The checker (research/open-code-
review/d3, lane w9dq-da) applies the same edit in its candidate copy before the repository's runner runs the test, and
its comment says the unit is not exported and names the line to export.

No edit when the unit is not a top-level declaration (a nested function, a member), is already exported or declared,
shares its statement with another name (`const a = 1, b = 2`), or the file is a CommonJS module: the refusal stands.
LEAN_BREAK=w9dq-export-test: the refusal stands for every such unit, as before.

## Checks

- pair `new_unit_test_export` (candidate.ts pickEvery, reached only inside a catch no drawn input enters): refused on
  the int5 head, a test with `needs.export` with the mechanism, refused under the break.
- cline#13857 m1 and m2 on the slice set with the full install cache (with the checker half landed), before and after.
