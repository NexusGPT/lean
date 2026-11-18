# runner-table: the test runners' own knowledge in one counted table (lane m-reach, 18 Nov)

## Why

The g5 audit (work/da-v4/audit/g5-lean-since-16nov.md, 18 Nov) judged sixteen mechanisms merged since 16 Nov TOOL-BOUND:
they name a tool in deciding code outside the table langs/ts/toolcount.mjs counts. Eight of them are runner knowledge:
real-recorder, handle-protocols, jest-module-kind, no-observation, runner-globals, entry-collect, vitest-throw-message,
default-member-expr. The owner's rule (16 Nov): a mechanism counts only if it is general, with tool knowledge in one
counted adapter table.

## The table

exec/runner-table.mjs `RUNNER_TABLE`: one row per runner dialect (vitest, jest, node:test, qunit, mocha, jasmine), each
holding only what lean already knew of that runner, moved unchanged (the columns are listed at the top of the file).
`PACKAGE_RUN`: the package managers' script words (`npm run x`, `pnpm run x`, `yarn x`). The deciding code reads a row by
the runner's name (`runnerRow`) or the rows that hold a column (`runnersWith`), in the table's order; no runner is named
in it any more:

| mechanism | before | now |
|---|---|---|
| real-recorder | `RUNNERS.vitest` in record-plan.mjs plan | the row with `recordPlan` |
| handle-protocols, default-member-expr | `D === 'jest'`, `dialect === 'jest'` | `interop` |
| jest-module-kind | `c.runner === 'jest'`, `'--experimental-vm-modules'`, `jest.mock(` / `jest.unstable_mockModule(` | `esmFlag`, `mockCall`, `esmMockCall` |
| no-observation | a chain of `dialect === 'vitest' / 'node:test' / 'mocha'` | `skip`, `skipFn` |
| runner-globals | `x.text === 'QUnit'`, its block names, `DIALECTS`, `SCRIPT_WORD`, three `ds.has(...)` | `global`, `blocks`, `packages`, `scriptWord`, `globals` |
| entry-collect | `['qunit', 'mocha', 'jasmine']`, `/^(?:npm|pnpm)$/`, `'yarn'` | `pageScript`; `PACKAGE_RUN` |
| vitest-throw-message | `state.runnerKind === 'vitest'` | `throwMessage: 'chai'` |

Nothing a rule decides moves: every row holds the values the code held, and the rows are met in the order the code met
them. The tests that name these switches give the same checks before and after (lean's lane m-reach report).
