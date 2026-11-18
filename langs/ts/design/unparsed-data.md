# unparsed-data: a code file that parses on no side is data, not a code unit (lane m-hard-survivors; note written from the code by lane m-reach, 18 Nov)

Code: ci/ledger.mjs (the `structural` filter and `file.unparsed`; each edit's `primary`). Cited by ci/ledger.mjs (the rule
and the edit loop), exec/runtime-messages.mjs and tests/file-run-equal.mjs.

## The rule (as the code holds it)

For a changed file named as code (`.js`, `.ts` and their forms; not a component) the ledger reads each side the change
has. A side is structurally broken when its parse diagnostics hold one where the parser had to invent or skip a token
(a token expected, an unexpected token or character, an unterminated literal); a recoverable check of a token read whole
(a legacy octal, a strict-mode word) is not. Since lane m-reach (design/runtime-message-table.md) the test is the
diagnostic's code (exec/runtime-messages.mjs PARSER_STRUCTURAL_CODES), not its English words.

When every side the file has is broken, the file is data: `file.unparsed` names the first such error ("does not parse as
TypeScript|JavaScript (line N: message)"), and every edit of the file, a unit it touches included, becomes an unassigned
edit with reason `parse-failure`: no unit of it is listed for a run or a test. A file that parses on one side keeps the
usual rules. Before, an edit outside the diagnostics went to a unit the recovered tree listed, and lean wrote a test that
imported a file that does not parse (multi-file test baselines named `.js`, fixtures of invalid syntax).

LEAN_BREAK=unparsed-data: the file's units are listed as before.
