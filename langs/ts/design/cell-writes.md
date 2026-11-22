# cell-writes: a cell of the unit's own module takes each value the module's own code writes to it (m-hard-ask, 22 Nov)

## What was missing
- The reach run (records-22nov-rep5): five units of "a condition no move turned" on module or receiver state. Read in
  the stored clones, two are a module binding a truthiness test reads, which another function of the module sets: a
  hooks flag set by an install function, a panel container set by a callback the module hands the world.
- The cells mechanism (cells.mjs, design/hs-planted-reach.md) reads such a binding at its load value and lets the meets
  set another. A truthiness test (`!installed`, `if (container)`) has no meet, so no move set it: own pairs
  cell_write_flag and cell_write_callback, PASS-bounded with the changed line unreached on 592f2b34fa. A compare on
  the same cell (`installed !== true`, `installed < 3`) was already met (WITNESS in one try).

## The rule
- cells.mjs cellWrites(sf): per cell, the values the module's own code writes to it with a plain `=` inside a function:
  a literal of its own (true, false, a number, a string, null: `lit:` and its JSON), or, for a value the code computes,
  a handle of the world (`fake`). A compound write (`+=`, `++`) gives none.
- run.mjs inputSearch: a cell the run read (its `cell:<file>.<name>` answer, env.answered) takes each value, a world
  change in the meets' tier. Both sides' files give their writes.
- Never set: a value no code of the module writes (the control pair cell_write_control: a cell written only false
  stays false, its line unreached). A typed cell keeps its type (fake.mjs cell): a handle is refused on `let n = 0`.
- LEAN_BREAK=cell-writes: none, as before.

## Not covered (the other three of the five)
- A static field of a class filled by a method that starts a process (a pty map): no value code could give without
  starting one; it stays unreached.
- A test file's fixture parameter (an end-to-end test's `server`): no module state.
- A getter over receiver fields: the unit reached alone in another run (the reach run's value is that run's own).
