# w3e-class-members: result

Branch `lane/w3e-class-members`, commit 26db752873 on the shared head cc324c1c28. The head did not move, so there was
nothing to merge. Design note: `langs/ts/design/w3e-class-members.md`. Work dir: `/root/da-bench/w3e/work`.

## Census (scripts/census.py; the W3 dev records, hard-all-f2ddb887d4, the dev mutants, the easy set)

| class of the writer's member stop | units | where |
|---|---|---|
| member of a class its module does not export | 5 | typescript-go#3436 AutoInsert x3 (W3 dev and hard), cline#13652 StdioMcpClient |
| no admitted call; the member's own arguments are of types the program cannot resolve | 5 | hard n8n#41883 x2, W3 dev n8n#41798 x3 |
| no admitted call; the constructor's arguments are of types it cannot resolve | 1 | hard react#36253 LegacySyntheticEvent.constructor |
| a constructor unit's proposed test is `self.constructor(...)` throwing | 1 | hard n8n#41883 RateLimitsPublicController.constructor |

## Mechanisms (each behind a break, registered in tests/break.mjs)

1. `new-test-receiver-stand-in`: `memberCall` and `memberCases` admit lean's handle for a type the program cannot
   resolve as a stand-in, as runNew already does (lane w9av).
2. `new-test-constructor-unit`: a `C.constructor` unit's call is `new C(args)`. The test asserts the key order the
   constructor made (among the instance's keys) and the fields, or the throw. The shared head proposed
   `expect(() => self.constructor(...)).toThrow("")`.

## Checks

- Pair `new_unit_test_receiver`: 3 of 6 rows fail on the head (red). All 6 pass on the lane (green). Under
  `LEAN_BREAK=new-test-receiver-stand-in`, 3 fail; under `new-test-constructor-unit`, 1 fails.
- `tests/new-unit-test.mjs`: 78 of 78 pass. `--break`: 57 of 58 red. The one green row, `new-reach` "the record lists
  the lines…", is green on the shared head too (checked with `--only new-reach` at cc324c1c28).
- All 13 `new_unit*` pairs pass. `tests/opaque-unit.mjs --break` exits 1.

## The three ids (writer's path: scripts/writer-one.py; differential: scripts/one.py)

| id | before (shared head) | after (lane) | one.py before → after |
|---|---|---|---|
| react#36253~h1 | no admitted call (0 of 30, constructor args not admitted) | 16 of 30 admitted on stand-ins. Self-check fails: Node's `Event` refuses lean's callable handle as `options` (a case lean saw throw returns under the runner) | WITNESS → WITNESS |
| n8n#41883~h1 | no admitted call (0 of 30; 0 of 30) | 3 of 30 admitted on stand-ins. Every call asks the world: decorators read at load (`@Body`, `@Query`, a DTO in `@ApiResponse`), service answers lean's handles | WITNESS → WITNESS |
| typescript-go#3436~h3 | member of an unexported class | same: the class is built only inside a closure handed to another module, the member called only by vscode, and the extension has no tests | PASS-bounded → PASS-bounded |

No proposed test for any of the three. Each stops at its exact reason.

## Other measured units

- Dev n8n#41798, VectorStoreConnectionTestService testConnection, embedTestQuery and probeBackend: 0 of 30 → 7 to 18
  of 30 admitted. Each call is then stopped by a dynamic `import()` in the reach. No test.
- Hard n8n#41883 RateLimitsPublicController.constructor: the proposed test changes from the `self.constructor` throw
  to `new RateLimitsPublicController(input_arg0)` asserting its `settingsService` key. That test was not rendered as a
  comment in that run's ledger.

## Quick set (lead's script, run at load 29.9)

`quick-w3e-class-members-26db752873-1`: M rendered 19 of 20, record 17 of 20, precision 63.3 %, 30 comments. The
comment-set sha256 is `359ea00c…` and equals the shared head's own quick run (`quick-integrate-1-cc324c1c28-1`), so
nothing moved: the quick set holds no unit these rules change.

## Verdict on impact

Rule 2 corrects a wrong proposed test: 1 on the hard set, plus the fixture. Rule 1 moves 6 units one gate further
(react, 2 n8n hard, 3 n8n dev) and gains no proposed test; their next gates belong to other lanes (the stand-in's
member reads, load-time decorator stubs, the class's dynamic import). By the owner's rule ("actual measured impact"),
rule 1 alone has none on the end metric. The lead may take rule 2 only: drop `standInAdmits`, its two call sites and
the pair's QuotaController.update and Notice.describe rows.
