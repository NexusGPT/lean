# w9es: a named host global with a stub kind is no refusal by itself

Lane w9es. In the hard set on 2fce8ea180 (`hard-all-int9-2fce8ea180-dacccf409802-2`), n8n#41890~h1 (`parseLimit`, reached
through `AgentMemoryEntriesService.list`) was refused on every case: the load stubs were closed by `names Date
(EntityManager.ts:711)` (17 such closers over the run), so the package the load asked (`@n8n/di`) could not be stubbed at
load and no test was written.

## The rule

The writer stubbed one named global by name: `fetch` (`STUB_GLOBALS`). Every other `names G` entry of the reach refused
the case and closed the load stubs, whatever G. But a host global whose row names a stub kind (`world.mjs HOST_ROWS`) is
restated by that stub whenever the run reads it: `Date` by the clock (`vi.useFakeTimers`, `setSystemTime`), `Math` by
the `Math.random` spy, `process`, `crypto` and `performance` by a member stub, `console` as output, `fetch` by a global
stub. The static entry alone says only that the code may read it; the run's trace says whether it did, and the stubs
follow the trace. So `stubbedByName(G)` reads the row: a stub kind, and the entry is neither a refusal nor a closer; no
stub kind (a timer, storage, the window), and it is refused as before. A shape of the sandbox's own table, never a file,
a repository or a unit. `LEAN_BREAK=w9es-host-stub-names`: fetch alone, as before.

## Pair

`tests/pairs/new_unit_test_names_clock`: `stamped` reads the clock through a helper when its argument is not positive.
Before: `new:coverage` (the unit's reach: names Date), no test. With the rule: `new:proposed-test`, the clock stubbed where a
case read it. Under the break: refused again.

## The boundary of lane w9cs's rule 3, moved

Lane w9cs let a host global named through a trap pass (`process.platform`, `process.cwd()`) and kept the stop for one held
as a value (`typeof process`, `v instanceof Date`: pair `world_host_trap`, `hasProcess`). With a stub kind on the row the
value is no stop either: whatever the unit reads of it at run is a trapped request the test restates, and a value it hands
out or keeps in its outcome is lean's handle, which the writer refuses at run as it refuses any. So `hasProcess` gets a
test (`expect(hasProcess()).toEqual(true)`, true under Node's runners as under lean); the pair's expectation moved with it.
