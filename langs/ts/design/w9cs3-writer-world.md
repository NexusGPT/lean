# w9cs3: the test writer under the repository's runner and the world model's answers (2026-11-05)

Owner's rules, verbatim: "make sure you are not overfitting (NEVER) your solutions please. Find actual structural fixes
every time, with no regression of course." "never do point fixes and always generalise the issues as much as possible
so it can be extended to anything. The benchmarks are only a yard stick to know how far you are."

## The recurrence

A proposed test (`exec/new-test.mjs writeNewTest`) runs inside the repository's own runner. Two lanes that landed before
this one changed what the writer meets without changing how it reads it:

- lane w9cy (`exec/environment.mjs`) loads the setup files the test configuration names before the unit's module, as the
  runner does. A script's cases (lane w9bg) are module evaluations, so their trace starts with the setup's requests: on
  cline#13799 `src/test/vitest-setup.ts` imports `beforeEach` from `vitest` and registers a hook, and lean's fake runs
  the hook at load (`call module:@cline/llms.resetRegistry`). The writer read `call module:vitest.beforeEach` as a world
  request a test must stub and refused every case: "30 a call that asks the world where no stub answers (... call
  module:vitest.beforeEach: a request no answer restates)". Three units of the 75-bug slice lost their test.
- lane w9cs (`exec/world.mjs`) answers a package the checkout lacks with a handle wherever lean meets it. A factory of
  such a package (`createClient()`) answers a handle, the unit calls the client, and the writer refused the case: "the
  world answered a value no test restates".

Both are one question: which of the requests a case made are the test's to answer, and how.

## Rule 1: the runner's own surface is the runner's (`LEAN_BREAK=new-test-runner-surface`)

The runner's surface is read, never listed per repository:

- the runner's modules: the ones lean's runner model answers with the runner's API (`exec/new-tests.mjs RUNNER_MODULES`:
  `vitest`, `@jest/globals`, `bun:test`, `node:test`, `qunit`; the assertion modules are Node's and stay the world's);
- the globals the test configuration declares for the runner (`environment.mjs` reading, `globals.runner`: vitest
  `globals: true`, jest unless `injectGlobals: false`, mocha);
- the setup files the configuration names: their requests are read by loading the setup alone, as `loadCandidate`
  loads it (`run.mjs sandbox(...).environment`), and a case whose trace starts with exactly those requests (op and path,
  in order) is read past them (`runnerSurfaceOf`, `pastRunner`). A trace that does not start with them is read whole.

What follows from it, each in one place:

1. a request to the runner's surface is no world ask and no stub (`worldBeyond`, `worldOf`); the test calls it as the
   file does, and the setup's requests are met by the setup as the runner loads it;
2. a function the unit hands to the runner's surface (a hook, a test body) and not out through its outcome is the
   runner's to call, no function the test drives (`runnerRuns`, `runnerDrives`);
3. a runner's module is never stubbed at load (`loadsOf`: the setup's load-time read of `vitest` used to make the writer
   write `vi.mock("vitest", handle)`, which replaces the runner itself);
4. a fault lean's world drew on a runner call is a case the runner never runs (no runner call faults): refused, with
   that reason;
5. the mutant loop compares the requests the test asserts: both traces are read past the runner (`killsOf`), so a mutant
   that drops a hook registration is not counted killed by a test that asserts no runner call.

Whether the unit's outcome rests on lean's answer to a runner call (a unit that uses what `vi.fn()` returned) is the
self-check's to decide: `runTests` answers the runner's modules with its own model, so such a case fails its check and
no test is proposed.

## Rule 2: every other answered call becomes the test's stub (`LEAN_BREAK=new-test-world-stubs`)

The surfaces the writer already restated (lane w9al and after): a package's member called (`vi.mock`/`jest.mock`), a
host global by name (`vi.stubGlobal`), a member of a host global (w9cs `memberStub`), an environment variable read
(set in the test, put back after; w9bg), an input handle (an object of lean's answers; w9al), a package stubbed at load
with handles (w9cq). The one answer of the world model it refused was a fresh handle a call of such a surface answered.
Now (`madeHandle`): when a call or `new` of a surface the test stubs (a package, a global, a host member, an input
handle) is answered with the handle that request made (its path starts with the request's own), the handle is restated
as an input handle is: an object of lean's answers to the requests the unit made of it (a member read is its value, a
member called is a mock with its answers in call order, asserted like every stub), handed back by the stub of the call
that made it. A handle such a member answers is restated the same way, inner first. A handle the unit holds as a value
past the call (its outcome, an argument it hands on) stays a value no test restates. The record names the surface
`answered-handle`.

## What stays a refusal, by its surface

A reach entry (new-unit.mjs `unitWorld`) whose load-time ask no stub answers: a module binding set at load from a
behavioural model (`loading: get module:node:crypto.randomUUID`: cline#13857, 12 units on 4 sides, no test on either
head) or a package binding read without a trap whose packages are not named. Both are read in new-unit.mjs (the notes'
packages, `loadAskedSpecs`), outside this lane; the reason names the surface.

The setup's load-time requests also reach new-unit.mjs's reach (`loadReads` over the load trace, which holds the
setup's): a function unit of a package whose setup asks the world at load is read as "loading asked the world" even when
its own module graph asked nothing. The writer's part is done here (rule 1, item 3); the reach's part is new-unit.mjs's.

## Checks

`tests/new-unit-test.mjs` (green; `--break` red on each): pairs `new_unit_test_runner_surface` (report.ts `post`: a
script under a vitest setup that registers a hook; hooks.ts `resetAfter`: a unit that registers a hook itself, the
dropped registration not a kill) and `new_unit_test_world_stubs` (metrics.ts `track`: an environment value and a
lacking package's factory answering a client the unit calls).
