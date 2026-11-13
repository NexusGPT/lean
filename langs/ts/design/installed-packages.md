# Installed packages: the unit runs with the packages its repository installed (the lead, 2026-11-14)

Designed and written by the lead. No helper wrote or reviewed any part of it.

## The general cause

Measured on all 447 pull requests (7,054 files, 1,993 undecided on 2026-11-14, `regroup.py`): 687 undecided files in 10
repositories share one missing piece of evidence. The code did not run under lean as it runs in its repository. The
reasons the checker prints differ (new code with no proposed test 393, a changed line no input reaches 158, a loader
stop 50, a callback never driven 32, an ask 23, a missing import 20); the cause is one. lean answers every third-party
package with a stand-in, a handle that records what is asked of it and answers by a seeded draw. So:

- a binding a file sets at load from a package (`const names = tinycolor.names`) holds a handle; a unit that reads it
  returns a value no test can restate, and no test is proposed (about 200 new units);
- a value a package computes (a parsed schema, a colour, a path) is a draw; a condition on it takes the branch the draw
  gives, and the changed line behind the other branch is never reached;
- a class a package exports is a handle; `instanceof`, a prototype method, a static table read through it stop the run.

## The mechanism

A package the repository installed is loaded into the side's sandbox from the repository's own `node_modules`, the way
a vendored package already is (`load.mjs`): its files are compiled in the side's context, so every global it reads is
the global the unit reads (the seeded clock, the seeded generator, the virtual timers, lean's `process`), and a core
module it requires (`fs`, `http`, `child_process`) is lean's world (`env.module`), recorded on the trace as the unit's
own requests are. The package's own code is the package's. Its contact with the world stays lean's.

This is the reading lean already had for six packages named in a table (lodash, zod, dayjs, luxon, date-fns, axios).
The table was a list of point fixes. The mechanism is the same reading for any package the unit's package resolves
under `node_modules`. A row of the table still wins (its vectors are recorded); with no row, the install answers; with
no install, the recording proxy answers as before.

## What it does not do, and why

| Case | Answer | Reason |
|---|---|---|
| The package does not resolve from the unit's package (no install) | recording proxy | lean invents no package code |
| An ES module or a native addon among the files the load reaches | recording proxy for the whole package | this loader compiles CommonJS; half a package is worse than a handle |
| The package requires `react`, `react-dom`, `react-native`, `scheduler` | recording proxy | lean's renderer is the model of the rendering protocol; two Reacts in one run disagree |
| The load reaches more than 1,500 files or 24 MB | recording proxy | a bound on the cost of one import |
| The load throws | recording proxy, and the modules the attempt cached are dropped | a package that needs a real world to load keeps the stand-in |
| A workspace package (its source is in the tree) | the loader's own reading | that is project code, read with its edits, never the installed copy |

A refused load leaves a line in `env.installedState.refused` (the specifier and why), so a count of refusals by cause
is one read of the run's state.

## What stays true

- No installed code touches the real world: every core module is lean's, the network and the file system are models.
- Both sides load the same package files, so a difference between the sides is the change's.
- A run with no install (the unit check on bare checkouts, the bug benches with `installed off`) is unchanged.
- `LEAN_BREAK=installed-packages` (or `LEAN_INSTALLED_PACKAGES=0`) is the mechanism off.

## How it is measured before it counts

1. `tests/installed-packages.mjs`: the package's data and functions are its own, a core module is lean's world, the
   three refusals; it fails under the break.
2. Like for like on real pull requests with installs: the same list twice on one machine with one checker, off then on
   (`instq.sh`, 14 odd pull requests of 6 repositories). Read: new units with a proposed test, proposed tests that pass
   in the repository's runner, decided files, and every file that loses a decision.
3. If step 2 loses no decision: the one-pass run of each half (`openq.sh`) with it on; the even half builds, the odd
   half proves, and the gain counts only when both halves show it.
4. Bug sets: the bench runs with installs off, so its figures cannot move; a bench with installs on is a separate
   like-for-like pair (`fh.sh`, base then candidate) before any merge.

## Next steps of the same mechanism, in order of the refusals counted in step 2

- ES module packages: route an installed ESM file through the unit loader's own module reading (`new-unit.mjs
  moduleFor`), which already compiles the project's ES modules in the side's context.
- The rendering protocol: installed component libraries rendered by lean's renderer, behind `react` resolved to lean's
  model inside the package.
- The same reading for the repository's test runner as the host of lean's runs (board row H3), where a unit needs the
  runner's own setup files.
