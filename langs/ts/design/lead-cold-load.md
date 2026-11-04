# The cold load (the lead, 2026-11-04)

A side's import graph is compiled once, outside any input's bound.

- The first load of a file pays `compileWithSites` for every module it imports; `siteCompiles` memoises them. On a large graph (three.js, 431 modules) that is 4 to 6 s, and input 0's bound (`ms`, 2000) charged it to the module's own evaluation: the row read `input 0: parent timeout`, a timeout no later input met. On the quick set the three.js#35267 rows were timeout-class on every merge gate, so the gate could not see a flip there.
- `exec/run.mjs warmCompile`: before input 0's timed load of a module unit, the side's file is loaded once in a throwaway environment with no bound. Its observations are discarded; its late errors and continuations are drained before the timed load. The memo is per side file (and per probe set).
- The record names what the warm load paid: `bound.coldLoad.{parent,candidate} = { ms, files }` (`files`: the modules compiled by the warm load; 0 when the memo already held them).
- Break `cold-load` (`tests/break.mjs`): no warm load; input 0 pays the compile inside its bound, and the record names no cold load (`tests/lead-cold-load.mjs` goes red).
- Measured on the quick set at the merge gate: the three.js#35267 family out of the timeout class, the side walls on the giants.
