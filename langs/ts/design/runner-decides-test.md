# The repository's runner decides a test lean's model cannot follow (the lead, 2026-11-15)

## The cause
After lean writes a test for a new unit it runs the text under its own model of the test runner. When that check does
not pass, the test is refused ("the test does not pass under lean's runner model on the candidate (selected N, passed
N, failed N, world N, not modelled N, unsettled N)"). Counted on the even half of the 447 pull requests on 2026-11-14:
134 undecided new units carry this refusal, and for 128 of them the counts read `selected 0, failed 0`: the model did
not select one case. Nothing failed. The model could not follow the text (a module mock whose factory takes the
original module, a hook that reads the environment, a load it does not model). The refusal treats "I cannot follow"
as "it does not pass".

## The mechanism
The model's check is a filter against texts that are wrong. A check with no failed case names no wrong text. Such a
test is proposed with its check kept in the record (`check`, not passed; `runnerDecides` with the counts and the
model's words), and the checker runs it in the repository's own runner, as it runs every proposed test. That run is
the verdict. Where the repository has no runner the checker can start, the record's check (not passed) gives no
verdict, as before.

A failed case stays the model's word against the text: the refusal stands (the case-drop loop above it still drops a
failing case when others pass).

## Promises
- With `LEAN_BREAK=runner-decides-test` the run equals the run before.
- No verdict comes from lean's sandbox for such a test: `check` says not passed; only the runner's run can pass it.
- A test that fails in the runner leaves the unit undecided, as the refusal did.

## Measure
`tests/runner-decides-test.mjs` (the rule; fails under the break). Then the undecided new-code files of each half with
the checks live: files gained, and every file that loses a decision.
