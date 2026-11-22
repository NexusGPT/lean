# run-settings (lane m-hard-ask, 22 Nov)

## What it fixes
A run's verdicts rest on its settings: 23 switch names, 21 test-only names and 14 operator settings can change a
verdict or a row's words (the environment table of 22 Nov, out/env/env-table.tsv). No record named them. A row made under
an injected clock cut read as a real cut.

## The rule
exec/run-settings.mjs reads them ONCE, when it loads. Each lean process imports it before any code under check runs:
- hostRealmClosed: the host realm makes no code from text (design/host-closed.md);
- switches, testOnly, operator: each name of its class that is present, with its value.
The record keys:
- pr.mjs report.json: `settings` = { readAt, hostRealmClosed, switches, testOnly, operator };
- each row: `settingsMark` = { testOnly: [names]?, hostRealmOpen: true? }, only when a test-only name is present or the host
  realm is open in the process that saved the row (or in the lane B process that ran it: its bound's hostRealmOpen);
- check.mjs output: `settings` and `settingsMark` the same;
- lane B's result from a unit run in a process whose host realm is open: `hostRealmOpen: true`, on the result and on
  its bound (a caller that runs a unit in an open process, such as a test, still works, and its result says so).
The checker's side (a row with settingsMark refused; the names handed to lean from a declared list) is another lane's.
LEAN_BREAK=run-settings: no record and no mark.

## Tests
tests/run-settings.mjs (rows run-settings, run-settings-break).

## The names file (m-hard-ask, 22 Nov)
exec/env-names.json: { version, what, names: { NAME: { class: switch | testOnly | operator, changesVerdict: bool } } }, read by
exec/run-settings.mjs and by the checker (no need to read lean's code). tests/env-names.mjs keeps it whole against a search of the
code: every name read is in it, every name in it is read.
