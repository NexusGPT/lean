# A written test never changes the machine outside its own folder (lane r3-no-real-act, 2026-11-17)

**Why.** The sandbox on machines 2 and 3 (unshare) confines the network and the process list, but no file. The runs
are root. The observed form (design/observed-in-runner.md) calls the unit with no stub, so whatever the unit did to
lean's world it does for real in the repository's runner. The module test, and every test of a unit, imports the
module before any stub exists.

**What each form did before this lane** (2e0c64b961, read from written texts only, out/act/before3.json):

| act | stated form | observed form |
|---|---|---|
| write, append, promises.writeFile | `vi.mock("node:fs")`, the call stubbed | the real call |
| rm, unlink, rmdir, rename, mkdir | mocked | the real call |
| chmod, truncate, createWriteStream, open in write mode (no model) | mocked | the real call |
| fetch | `vi.stubGlobal("fetch", ...)` | the real call |
| http.request, net.connect, a server's listen | `vi.mock("node:http")` / `vi.mock("node:net")` | the real call |
| spawn | `vi.mock("node:child_process")` | refused (lane r3-no-real-kill) |

**The rule, by what the world noted.** No act is found by its name. Lean's world notes an act while it draws the case
(`Environment.noteAct`, in exec/fake.mjs):

- **A model that holds the state says so.**
  - The fs tree changed through an operation, at a path outside every folder the run made with mkdtemp. A draw of what
    the world holds is not a change.
  - process.exit.
  - A server's listen.
  - fetch.
- **A call into a builtin module that no model answers.** Lean's stand-in answered it, so nothing says it is a read:
  child_process, process.kill or abort, net.connect, http.request, fs.chmod.
- **A read may stay.** A modelled read changes nothing, and a builtin member that touches no world is linked as Node's
  own (design/hs-builtin-class.md), so neither is noted.
- **A wrapper is no act.** A member of the builtin table that touches no world, answered by a stand-in only because it
  was handed a world value (`promisify(exec)` at load), is not an act. What it wraps is noted when it is called.

Each case carries the acts its environment noted (`acts`, with `at`: load or run). The module's evaluations carry
them too.

- observedRecord: no observed test when a drawn case noted an act. The refusal names it (`processAct`).
- writeRoute (the stated form) is unchanged. It mocks each module the load asked with vi.mock, which is hoisted above
  the import, and a script's test imports the script under its stubs. Refusing stated tests on load acts took 7 checks
  of new-unit-test from pass to fail: a script's fetch at load is stubbed there. Its process check (lane r3-no-real-kill)
  stays.
- writeModuleTest: no module test when the module's evaluation noted one.

The stated form keeps its mocks as before. Whether a host global a stated test stubs in its body (fetch, process.kill) is
real at a module's load, before the stub, is not read here.

**Open.**

- A package's call (an HTTP client, a database driver) is a stand-in whose acts lean does not see. The observed form
  runs the real package.
- A load-time call into a builtin member that no model answers and that the builtin table does not mark as touching no
  world counts as an act.

**Switch.** `LEAN_BREAK=no-real-act`, or `LEAN_BREAK=no-real-kill`, notes nothing: the old behaviour.

**Test.** tests/no-real-act.mjs reads written texts only:

- ten units, one per class, beside a read no test restates;
- two that keep their observed test: a read, and a write inside a folder the unit made with mkdtemp;
- one stated test that keeps its mock;
- a pure unit of a module that wraps exec with promisify at load, which keeps its test;
- a pull request adding a module whose top level writes a file.
