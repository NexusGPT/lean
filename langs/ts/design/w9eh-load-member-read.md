# w9eh: the reach walk reads no file the unit's load never linked

Lane w9eh, on the load stubs of w9cq (design/w9cq-load-time-world-values.md), the load answers of w9do
(design/w9do-load-answers.md) and the resumed walk of w9ds (design/w9ds-reach-resume.md).

## The brief's reading, and what the trace said

The lead read cline#13857~m2's refusal of `CloudSessionManager.send` (run s75-int9-95529872de, "loading: get
module:@cline/shared.FeatureFlag.CODE_CLOUD_AGENTS; the load stubs are closed by: the reach not read whole (its walk
stopped at hub.ts, a file it had not read)") as a package member read at load that no load stub restates.

It is not one. A package member read at load (`get`, `call` or `new` of `module:<a package the run linked>...`) is a
`spec` of `loadAsk` since w9cq: the package's stub at load answers it with a handle of lean's kind. In the walk's
notes every entry `send` meets at load carries `["@cline/shared"]`. The census of the two runs (lane final.md) finds
no unit whose load stubs are closed by a package member `get`, `call` or `new`.

The closer the record names is the walk's bound, and the writer already reads past it (w9ds's resume, within
REACH_RESUME_MS). That resume returned not-whole after 0.13 s of CPU. It ended on a new entry with no stub:
`names process (sqlite-db.ts:157)`. The chain that reached it:

    cloud-sessions.ts:1568 -> session-data/messages.ts:332 -> session-data/agents.ts:68
      (`new SqliteSessionStore().get(trimmed)`, SqliteSessionStore imported from "@cline/core")
    -> sdk/packages/core/src/services/storage/sqlite-session-store.ts (the method `get`, found by the checker)
    -> sdk/packages/shared/src/db/sqlite-db.ts:132 `loadSqliteDb` (`process.emitWarning` held as a value)

`@cline/core` is a declared dependency, so the run links it as lean's fake (resolveModule: a declared package is
external). Through the workspace's tsconfig paths, though, the checker resolves it to the package's own source. An
import of a faked package is not followed (an alias of a faked specifier is noted, not walked). A member of a value of
that package (`.get` on an instance) is a plain symbol, so its declaration was walked, in a file lean never evaluated.

## The rule

**The walk does not read a declaration in a source file of a package the unit's load linked as lean's fake, a file
that load did not evaluate** (new-unit.mjs `unlinkedOf`, used by unitWalk's `enqueue` and by both declaration loops).

- The evaluated files are loadCandidate's `graph`.
- The file's package is the `name` of its nearest package.json. It must be a specifier of the load's fakes, or the
  prefix of one (`@cline/core` of `@cline/core/services/...`).

Such code never runs. Under lean, any use of it goes through the package's fake, whose trap records the request;
under the test, the package's stub answers that request. So no entry of such a file is a world value read without a
trap.

- A file of no faked package stays read, whether lean linked it or not. Examples: a file only a type names
  (tests/new-unit-test.mjs reach-reason, banner.ts), a workspace package no value import links (reach-resolve,
  `@fx/meter`), a package the loader links under another path (a build output). The first cut skipped every unlinked
  file and turned those two checks red.
- When there is no graph, or the unit's own file is not in it (a load under another name), the rule is off and every
  file is read, as before.
- The memo of the walk (w9dv `reachMemo`) keys on the graph too, so two loads that linked different files never share
  a walk.
- LEAN_BREAK=w9eh-unlinked-files puts back reading every source file.

The rule names no package and no file. It reads the load's own graph against the checker's program.

## What stays refused

- A file the load links (a relative import of the same code, `new_unit_test_load_linked_source` sessionTitle): its
  code runs under lean, so a host global held there as a value stays a closer, named.
- A handle a package call made at load that the unit calls (liveTitle): its outcome is lean's world, refused as before.
- The census's other closers are untouched:
  - a key listing of a callback's argument inside zod's `transform` at load (cline#13652 global-settings: the stub
    would have to run the callback);
  - calls on the handle a package call made at load (`express()`);
  - a key listing of a package constant (`Object.keys(AGENT_BUILDER_TOOL_NAMES)`);
  - and the walk bounds the resume does not lift (lane w9ei).

## Pairs

- `new_unit_test_load_unlinked_member`: the class of a package found in its source.
- `new_unit_test_load_unlinked_call`: send's shape. A binding is set at load by a package call, and a member of the
  package's class is reached in its source.
- `new_unit_test_load_linked_source`: the counter-cases above.
- The first two are red on 2fce8ea180, green with the rule and red under the break. The third holds on all three.
