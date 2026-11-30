# A lookup bound to a name a method is called on answers an object (bound-receivers, 30 Nov)

## What was read

On a stand-in of the hard-set case's shape (tests/fixtures/bound-receivers/throttle.ts, my own words) the handed-out
function's run threw "l.undo is not a function" in 59 tries. Temporary notes (taken out) read that every `.undo` was a
callable handle and the held map's `get()#k` answers were 688 handles, 245 `false`, 239 `[]`, 69 `0`, 56 `undefined`: an
empty list is truthy, passes the guard `t && l`, and `[].undo(...)` throws. exec/fake.mjs `answer()`'s untyped menu gave
it. The method is called in another statement through the name the result was bound to, so neither calledHere (the
member a statement calls) nor any per-statement syntax sees it. The real unit has the same shape (`const store =
stores?.get(counter)`, then `store.decrement(...)` inside another callback, through a destructured name).

## The rule

exec/called.mjs keeps per statement `bound`: the members `m` of a `const`/`let` bound once to a call `x.m(...)` (or
`x?.m(...)`, `await` allowed) whose bound name is the receiver of a method call anywhere in the outermost function holding
the statement, matched by the name's text (so through an object it is carried in and a destructured parameter of the same
name in a nested callback). exec/fake.mjs `answer()`: a call answer `....m()#k` at such a statement, whose menu choice is a
truthy non-object (`list`, `true`), is a handle instead. Falsy choices stay: the program's own guard is for them.
The writer's path only (siteState.writerTruth, armed by the writer's meets); the pair path's twin waits for its own
measurement. A reassigned `let` is matched as well (the rule only offers a handle where the menu offered a truthy
non-object); a destructured binding of the call's result is left alone.

## Measured (--n 30)

- throttle.ts: off 10 of 18 statements, 4 of 24 killed; on 18 of 18, 24 of 24, 3 searched cases kept, the statement holding
  the numeric conversion (line 28) completed.
- the same with a block-bodied callback (zz-probe-wide/h2d-pa5): off 11 of 19, on 19 of 19.

Switch `LEAN_BREAK=bound-receivers`. Test `tests/bound-receivers.mjs`. It edits exec/fake.mjs (the writer's path only).
