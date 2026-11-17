# A written test never starts, signals or ends a process for real (lane r3-no-real-kill, 2026-11-17)

**The incident.** On 17 November a program inside a test run on machine 3 sent a stop signal to every process (the
sandbox shared the process list). The likely form is a written test that calls the real `process.kill` with a drawn
process number.

**What lean wrote before.**

- A **stated** test replaces each act with a stub: process.kill, process.exit and process.abort on the process object
  (`Object.defineProperty(process, "kill", { value: vi.fn()… })`, put back in a `finally`), and child_process mocked.
- The **observed** form calls the unit with no stub. A unit that asked to kill a process got
  `INPUTS = [[0], [-0], [NaN], [-Infinity], [100], [262]]` and the real call. `process.kill(0)` signals the whole
  process group.
- A **module** test imports the module with no stub, and so does every test of a unit of that module. A module whose
  top level kills therefore did so at import.

**The rule.** No test is written for a unit whose run asked the world to start, signal or end a process. The acts are:
process.kill, process.exit, process.reallyExit, process.abort, child_process spawn, spawnSync, exec, execSync, execFile,
execFileSync and fork, and any `.kill` the unit called. The same holds when the unit's module asked for one while it
loads. The refusal names the act (`processAct` in the record). Where the act is in the case's own world, the stated form
keeps its stub as before.

- observedRecord: an act in the drawn cases' world, in their load, or in what the refusal says loading asked: no
  observed test.
- writeRoute: an act in a drawn case's load record: no test at all, stated or observed.
- writeModuleTest (run.mjs passes the acts of the module's evaluations): no module test.

**Switch.** `LEAN_BREAK=no-real-kill`: as before.

**Test.** tests/no-real-kill.mjs reads written texts only; it never runs a written test.

- Four units whose acts sit beside a read no test restates: stopA, exitA, abortA, reapA.
- Two stated ones that keep their stubs: stop and quit.
- A pull request adding a module that kills at its top level: its module test and a unit's test are both refused.
