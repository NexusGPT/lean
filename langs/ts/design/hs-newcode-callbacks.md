# A function the unit hands a world call, run by its stub (lane hs-newcode-callbacks)

## The gap

A new unit that hands a function to a call lean's world answers (a visitor handed `typescript.forEachChild`, a request
handler handed `http.createServer`, a listener handed `req.on('data', fn)`) got no test. lean's generic fake of such a
call (`fake.mjs` handler `request`) runs every function it is handed once, at the call, on two handles of its own
(`<call>#cb.arg0`, `<call>#cb.arg1`, nested up to `CB_DEPTH`), and catches a throw (`callback-throw`). The writer's
`worldOf` refused every such answer with `the unit hands the world a function, which a stub would have to run`, and a
caught throw on the trace with `callback-throw <path>: a request no stub answers by itself`. lean also drives such a
function again after the call (`run.mjs driveWindow`, on drawn arguments). Those drives' requests were the case's world
too, and the test reaches the function by no path from what the unit returned.

Measured on int11 (hard set): gemini-cli#27631~h3 (`collectEvalCalls` through `analyzeEvalSource`, `ts.forEachChild(node,
visit)`): 4 of 4 cases refused. n8n#41990~h2/h3 (`startSink`, `http.createServer((req, res) => …)` and `req.on`):
24 of 24 refused.

## The rule

A world call whose functions lean's generic fake ran is restated as every answered call is. Its stub runs each of those
functions the same way before it answers.

1. `fake.mjs request` names each run on the writer's record of the call (`answerOf` hands it the entry). The record is
   `ran: [{ at, key?, handles, threw? }]`: which argument (or which member of an object argument), the two handles it
   was handed, and whether it threw. A generic call that ran none (it faulted, or it nested past `CB_DEPTH`) records
   `ran: []`. A behavioural model's call (`model.call`) records nothing, so it stays refused.
2. `new-test.mjs worldOf` (`ranByStub`) admits such an answer. The handles are two more of the case's made handles, so
   the reads the function made of them are their literals (`inputsOf`, as an input handle's are). A `callback-throw`
   the fake caught for a recorded run is the stub's own catch (`stubCaught`). node:test and mocha refuse it, since the
   stub needs the runner's mocks.
3. The stub (`onceOf` / `ranThunk` → `ranOnce`) is `mockImplementationOnce((...args) => { try { args[k](h0, h1) … }
   catch {} return answer; })`, in call order. A nested call runs its own next implementation, as lean's nesting did.
4. `stubRunView` sets aside lean's later drives of those functions (one the outcome holds stays). It takes each drive's
   requests with it (`new-unit.mjs caseRecord driveSpans`: each drive's request count and armed work, in `requestsOf`
   order) and its answers (`fake.mjs driveTag`: an answer made after a drive drew `drive#<k>.arg0` is that drive's).
   The mutant replay (`killsOf`) judges its run through the same view.

The rule is a second judgement. worldOf first judges the case as before (and lane w9eq's method stubs run as before).
Only a case still refused is judged again with `runs` and the drive view, and it is marked `stubRuns`, which the mutant
replay reads. So every case an earlier rule admitted keeps its test (the w9eq pairs spy `connect`, whose run hands the
hub a function), and a case only this rule admits gets one.

Syntax- and run-only: the rule reads what lean's fake did, never a callee's name. Lane B's runs keep no answers, so
they are unchanged. LEAN_BREAK=hs-world-callbacks puts back the refusal.

## The pair

`tests/pairs/new_unit_test_world_callback` (candidate-only). `countLeaves` hands `walk` of `tree-kit` (declared, not
installed) a visitor. With the rule there is one case, a test whose stub runs the visitor on a literal of the node's
reads, passing under lean's runner model, with 15 of 15 planted mutants killed. On the base tree and under the break:
no test (every case refused).

## Measured

The bench (hour.py --only, checker 08ee907c3f, lean 8cc16c6afb): gemini-cli#27631~h3 moves from new-code/no-test
(`forEachChild: the unit hands the world a function`) to new-code/test-proposed, a lean:new-unit-test comment on the
mutant that the PR instance has no record of (the writer on the PR head's file proposes none). It is not a hit: the
statement holding the edit's line (229, the helper-call branch) is never completed, because lean's fake answers
`node.expression.text` from its fixed menu, never the helper name the guard compares against. n8n#41990~h2/h3 move
from the callback stop to below the bar (17 of 31 statements: lean's fake answers `createServer(cb)` with no server).
The other ids of the lane (n8n#41805~h1, cline#14078~h1, n8n#42438~h3) are unchanged, as they are other shapes. No hit
was lost on them. No-regression suite: at its known state.
