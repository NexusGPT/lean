# w9du: a hook renders again on its caller's next arguments

Lane w9du-pass-bounded, 2026-11-05, on the shared head cc4e509af0. The census of the 14 `no-witness/pass-bounded` hard
mutants and the measurements are in `/root/lanes/w9du-pass-bounded/final.md`. Pair: `tests/pairs/hook_rerender`. Break:
`LEAN_BREAK=w9du-hook-rerender`.

## The gap

A React hook is a function that a component calls on every render. Each call gets the arguments that render passes and
reads the slots that earlier renders left (`useState`, `useRef`, the effects and their deps). Most of what a hook does
is visible only on a later render:
- a debounced value follows its argument after a delay;
- `usePrevious` returns the argument of the render before;
- a subscription changes when its key changes.

Lane B observed a hook unit on one call, from fresh slots. The steps were: the render, the mount's effects, the
re-render those effects caused, the outcome, and then the timers the call armed, which fire once after the outcome
(`observeWindow`). The re-render machine (`runSequences`) runs only for a unit that renders an element; a hook returns a
value. So an edit that acts on the state a later render reads cannot be told apart. Two examples:
- The timer's `setDebouncedValue(value)` sets the state to the value it already holds.
- `setPrevious(ref.current)` sets `undefined` to `undefined`.

Every input completes the changed line and the records agree. This is Checkmate#3257~h1 (`useDebounce`, the timer's
setter dropped): PASS-bounded with "the records agree on the 30 input(s) that complete line 8".

## The rule

After the call, its effects and its timers, a hook renders once more on the arguments of the next draw. A hook here is
a unit that returns no element and holds hook slots or effects (`env.hookSlots`, `env.effectSlots`). The next draw's
arguments come from `inputsFor(spec, seed, j + 1, env, 'next')` (`mountSides`' `nextInputs`). They are the same on both
sides, and the `next` prefix keeps their fakes apart from the first draw's. The second render goes as React would run it:
1. It reads the slots the first render left (`commitRender`).
2. The effects whose deps changed run, each cleanup first (`commitEffects`, `settleEffects`).
3. The timers those effects arm fire (`runTimers`).
4. A state those timers set renders again.

The second render's arguments and its return are one trace record: `rerender react [<args>, <returned>]`. The trace is
already a difference field, so the witness's site is that record, and its hunk is the one the input ran. A drawn input
gets the next render; an observed call (lane w9cz) has no next draw and keeps one render. A component (a unit that
returns an element) is unchanged: its renders are the re-render machine's.

No part reads a repository, a package name, a mutation or a bench file. The rule reads two things: whether the unit
used React's hooks, and what it returned.

## Measured

| unit | head cc4e509af0 | with the rule | `LEAN_BREAK=w9du-hook-rerender` |
|---|---|---|---|
| pair `hook_rerender` useSettled | PASS-bounded (records agree on 30 inputs, line 9) | WITNESS (`rerender ["a",347]`: "a" vs "") | PASS-bounded |
| pair `hook_rerender` usePrevious | PASS-bounded (records agree on 30 inputs, line 21) | WITNESS | PASS-bounded |
| Checkmate#3257~h1 `useDebounce` (one.py) | PASS-bounded, 6.8 s | WITNESS, 6.1 s | (the pair's break) |

The other 13 ids of the census keep their verdicts on this rule (one.py, one at a time). The pairs reach_*,
readme_search, effects_deps, hook_slots, library_hooks, finite_components, callee_fact and new_unit_test_search are
green, as is tests/new-unit-test.mjs (86 checks).

## Not covered

- One more render, on one other draw. A hook whose edit needs a third render, or a particular pair of argument values
  (an equality between the two renders' arguments), stays as it was.
- A component's own props change (a parent re-rendering it with new props) is not a command of the re-render machine.
  Its sequences are handler clicks and clock ticks.
- The other classes of the census (final.md) are untouched: a guard on a typed world answer, a repository singleton's
  state, a bare free global, host stream objects, and the equivalent mutants.
