# runtime-message-table: the engine's and the parser's stop words in one table (lane m-reach, 18 Nov)

The g5 audit judged memory-stop and unparsed-data TOOL-BOUND: V8's heap message decided in three places (new-unit.mjs,
run.mjs, ci/supervise.mjs), and the TypeScript parser's English wording decided "does not parse" (ci/ledger.mjs).
exec/runtime-messages.mjs holds both:

- `RUNTIME_MESSAGES`: `heapExhausted` (V8's words at its heap limit) and `fatalLine` (the line of its report that names
  the stop); the three places read them. Same words, same decisions.
- `PARSER_STRUCTURAL_CODES`: unparsed-data now reads the parser's diagnostic codes, not its English words. Can the codes
  replace the wording? Yes: the codes are every message of the vendored TypeScript (5.9.3, 2121 diagnostics) whose text
  holds `expected`, `Unexpected`, `Invalid character` or `Unterminated` (64 codes); on the parse diagnostics of 3246 files
  (lean's tests, exec, conformance and fixtures, each file whole, cut in half, and with its first `;`, `)` or `}` removed:
  7474 diagnostics) the code set and the wording agree on every one (/root/lanes/m-reach/out/unparsed-codes.log, script
  /root/lanes/m-reach/scripts/codes.mjs). A TypeScript release that adds such a message adds its code to the set.

Tests: memory-stop (4), ledger-last-words (2), file-run-equal (6, unparsed-data's test): the same checks before and after.
