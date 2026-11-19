# module-fresh-process: the module test of a runner that starts each test file in a process of its own (m-hard-ask, 2026-11-19)

**The fault.** A new module's test (exec/new-test.mjs writeModuleTest) needs a fresh load of the module. Its only form
used the runner's module reset (`vi.resetModules()` or `jest`'s own, then `await import()`), so it was written only for
vitest and jest. Since test placement by runner selection (bb4325d931), a module test placed where a node:test command
selects it is written for node:test. That runner has no module reset, so the test is not written and the module's
piece stays open: "no test of the module: its runner node:test is not one the module test is written for".
- On the yardstick this opens 19 decided files, all in typescript-go's `_packages/native-preview` (out/lean20-loss.md).
- The old decision on those files rested on a vitest the checker supplied, in a package that declares none. So going
  back is no fix.

**The rule.**
- A new column of the runner table, `freshProcess`. It is set where the runner's own documentation says each test FILE
  starts in a process of its own: node:test, whose default process isolation runs each matching file in its own child
  process. `isolationOff` holds the command flags that switch that off: `--test-isolation=none`, and before Node 23.6
  `--experimental-test-isolation=none`.
- mocha runs every spec file in one process by its docs (serial mode; parallel mode reuses its workers). The browser
  runners do the same. They have no such column.
- For a runner with no module reset and `freshProcess`, writeModuleTest writes the module test in its second form
  (moduleFreshText):
  - the test file imports the module once, at its top, by the specifier node's resolver loads (node-import-form);
  - it asserts every key lean saw exported. A load that throws fails the file.
- It runs under the repository's own command for the place: runnerOf's `run`, the script whose selection names it.
  The record's words: "loaded in the repository's runner (node:test, a fresh process for the file)".
- Refused, with words:
  - a command or NODE_OPTIONS that holds an `isolationOff` flag;
  - a load that reads a world the test would have to state (held globals, packages the install lacks), since this form
    has no module mock.
- The checks before "loads" are the reset form's own: no process act, no throw on any seeded evaluation, a key
  exported, a place the runner selects.
- `LEAN_BREAK=module-fresh-process`: no module test for such a runner, as before.

**Tests.** tests/module-fresh-process.mjs, a node:test package with a new TypeScript module:
- the module test is written, imports the module at its top, and states where it loaded;
- it passes under `node --test`, and fails when the module no longer exports a key;
- with `--test-isolation=none` in the package's command, none is written;
- a load that threw gets none.

On e4ebed8d46 it fails 4 of 5 checks by assertion. On the branch, 7 of 7 pass. With the switch, 4 fail.
