# own-names (lane m-hard-ask, 22 Nov)

## What it fixes
Two sides of a pair run from two files lean names: `.lean_base_<pid>_<name>` and `.lean_head_<pid>_<name>` in a pull
request, `parent.ts` and `candidate.ts` in a pair. A value that names the file it ran from (an error's stack) differs by
those names alone. The render already made them one (fake.mjs setRoots, withoutRoots, withoutFrames). A fake that builds
a trace entry without the render did not: the fetch fake records its request shape as built, and keys the world's row and
its seeded fault by the body as given. Two identical sides that hand a callee's error stack to fetch read WITNESS, and the
witness control read it clean (each version keeps its own name on its own replay). In the replay run of 22 Nov (records
rep4) 7 of the 19 witnesses that did not repeat were this, in one test file.

## The rule
- ONE function, exec/fake.mjs `leanNamesOut(v)`: a string through withoutFrames, then withoutRoots; an array or a plain
  record by each own data property; anything else as it is. Only plain data is walked: no getter runs, no fake is entered.
- The names it maps are the exact directories and unit files this pair was loaded from (setRoots, from
  run.mjs sideLocations), never a pattern: a path string of the program's own stays as it is.
- Its sites, by a search of exec/ (tests/own-names.mjs counts them):
  1. the render: every rendered string;
  2. an error's message (messageOf);
  3. Env.record: every trace entry's arguments (the trace has this one writer);
  4. the fetch fake's requestKey: the one world key built from a program value.
- withoutRoots and withoutFrames are called nowhere else.

## Not covered
- A stack inside a JSON text keeps its line and column numbers. Two sides whose code differs above the line read a
  difference there. Only names are made one.
- lean's own install path inside a stack is the same on both sides of one run. It is not mapped.

## Switch and tests
- LEAN_BREAK=own-names-trace: the trace's arguments and the request key as given, as before (the render keeps its form).
- Pairs: own_names_stack_call (PASS-bounded; WITNESS under the switch), own_names_stack_return (PASS-bounded, the
  render's own case), own_names_real_path (WITNESS: the control of the mapping).
- tests/own-names.mjs (suite rows own-names and own-names-break).
- tests/own-names-key.mjs (suite rows own-names-key and own-names-key-break): the request key site alone, counted in one
  process. The pair own_names_stack_call catches the fetch's failure (ca62fc7703), so no pair shows this site any more.
