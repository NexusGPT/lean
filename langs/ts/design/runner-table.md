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

## Second half (the g5 audit of 10 to 16 Nov, rows 6 to 208): read by capability

The table gains capability columns (listed at the top of exec/runner-table.mjs) and the code that named a runner reads
them: `mockApi` (rows 6 hs-new-module-test, 7 hs-newunit-world-load-globals, 83 held-spies; and the runner calls of
154 hs-pr-test-mocks), `globalsModule`, `requireAfterMocks`, `mockObject` (10 hs-new-code-decide-jest-module-import),
`hoistedCall` (9 hs-newunit-world-preamble-model, 156 hs-pr-test-mocks-hoisted through the runner calls),
`actualModule` (117 hs-builtin-class, 133 hs-newunit-world2-default), `mockFn` and `builtinMock` (131
hs-newunit-world3-nested), `virtualMocks` (199 lacking-every-name), `globalObjectNames` (197 global-object-names),
`linksByProperty` (201 absent-export, with the ES flag of the row), `metaEnv` (205 meta-env-runner: vite's five keys),
`plainRunner` (207 load-clock, 208 held-global-loads). `ASSERT_API` holds the assertion APIs' own names a class matcher
is read by (120 hs-newunit-world4-class-operand); `PACKAGE_MODELS` the packages lean models by a model of its own (158
hs-pr-test-mocks-extended: the two mock-object packages). Same values, same order, same decisions; every file keeps its
line count. A message that names a runner for the reader (`new Gap('vi.hoisted')`) is not a decision and stays.
