# built-output-table: the content signals of built output in one table (lane m-built-output, 18 Nov)

exec/built-output-table.mjs holds BUILT_OUTPUT. Each row is a signal of a file's text that a build's output shows and a
hand-written file does not, with its measures. ci/built-output.mjs reads the table, and the ledger reads
ci/built-output.mjs (design/built-output.md).

No row names a folder, a file name or a tool. tests/toolcount.mjs counts no entry for it.

One row, `minified`:
- **The rule.** At least 80 % of the text's characters stand in lines of more than 500 characters, the text is 4 KB or
  more, and it holds at least two function forms.
- **Measured before the values were set** (lane m-host-module out/built/sigcount.txt, noloss.txt):
  - set R's committed bundles and minified assets: 45 of 46 (the 46th is 36 bytes);
  - the 447's 9,309 TS/JS files at their heads: 0;
  - both sides of the 447's 9,915 changed TS/JS files: 1, a generated file with no stored row.
- **The function floor.** It keeps a one-line expression or data file source. These are the parser stress inputs of
  ci/ledger-failures.test.mjs, which went red without it.

Switch: LEAN_BREAK=built-output. Test: tests/built-output.mjs.
