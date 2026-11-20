# world-holds: a world answer the search sets is a value its source can hold

Lane m-hard-ask-world-holds, from candidate 22 (b1a7dea8b7). Switch: `LEAN_BREAK=world-holds`. Pairs: `bench_drops`,
`fake_process`, `world_holds`.

## The fault

Lane module-state-answers (073a8d2bc0, design/module-state-answers.md) made every member of a module lean answers,
read while the unit runs, a world answer that the search may set (fake.mjs moduleState). The search may then set any
value there, including two states the source never has:

- **A binding of a module lean could not load.** This is the environment's module (run.mjs loadOrEnvironment,
  `env.unloadable`). In `bench_drops` `report`, the search set `module:@/settings.notify = undefined`. The candidate
  then threw a TypeError, which the real settings.ts never gives, and the row read WITNESS. The pair's reading 3 says a
  difference that exists only through such a module is ASK.
- **A host environment value set to null.** In `fake_process` `host` under `LEAN_FAKES=recording`, the search set
  `process.env.HOST = null`. An environment value is text or absent, so `??` against a destructuring default (which
  part only on null) read WITNESS.

The search names 073a8d2bc0 as the first bad commit for both rows (out/stale/search-bench_drops-report,
out/breakrows/search-fake_process-host).

## The rule

The search sets a world answer only to a value the answer's source can hold.

- A member of a module lean could not load keeps its handle. No set and no edit moves it. A difference through it
  stays one lean cannot show (unloadableOnly), so the result is ASK.
- A host member's value must be one that its row of the counted world table holds (world.mjs HOST_ROWS `holds`,
  checked by `hostHolds`). Today one row states it: `process` `env`, whose values are text or absent. A set or edit
  outside that is dropped, and the handle stands.

No module, package or variable name is in the rule. What a host member can hold is a row of the table.

## Unchanged

- A module that loads keeps its real exports, which the world never answers.
- A package's state (module-state-answers' own case, tests/module-state-answers.mjs) is still settable.
- An environment value set to a text, or left absent, still finds a true difference (`world_holds` `mode` and `level`).
- The answers of a call into a package (`module:x.f()#1...`) are untouched. They are not module bindings.

## Break

`LEAN_BREAK=world-holds`: every set stands, as before. With the switch set, `bench_drops` `report` reads WITNESS,
`fake_process` `host` (with the recording proxy) reads WITNESS, and `world_holds` `region` (with the recording proxy)
reads WITNESS.
