# Lane hs-render-pure: two renders from the same state get the same world (2026-11-12)

The purity check (exec/run.mjs observeWindow) renders a component twice from the same state, Strict Mode's rule, and
refuses it as REFUSE render-impure when the two trees or request traces differ. A REFUSE is a refusal of the author's
code, so a difference that comes from lean's world and not from the component is a false refusal of a clean change.

## What made the two renders differ (census)

| where | unit | what differed between the renders | whose |
| --- | --- | --- | --- |
| gemini-cli#29612~h3 (hard set, base pass 3b7407cc5f) | RewindViewer | `timestamp` of an item built with `new Date().toISOString()` inside a `useMemo` | lean's: the clock steps on every read and the second render read a later instant |
| Checkmate#3425 (calib, frozen records dbe9a32f; reproduced on 7bc9ec739a) | CreateStatusPage | `defaultValues.url` from `Math.floor(Math.random() * 1000000)` inside `useMemo` in the project hook `useStatusPageForm` | lean's model of React: React 19 reuses the first render's memo in Strict Mode's second render, lean calculated it again |

No other render-impure REFUSE: none in the other 182 base-pass verdicts of the hard and easy sets, none in the 38
pull requests' lean rows of lead-loop38-6c48b2ac8a-w9g46, fastcov-big6-w9g49, fastcov-rest32(-b)-w9g50, none in the
other 446 frozen calib records. The handle numbers (`$fn: #0` against `#3`) in a stored record are raw; the check
compares the renders through canonHandles (renamed by first sight in each render), so they were never the difference.

## The rule

Every answer lean's world gives the first render is the answer of the second; what may differ is only what the
component computes itself.

- The call counters (env.calls) and the demand count were already restored: a fake's answer is seeded by path and call
  index, so a hook of a faked package or a module function answers the same (pair render_pure_world, Queried).
- The world's writes to handed objects were already journaled, undone and replayed (heap-stage5.md 15c).
- New: the clock (exec/fake.mjs clockMark/clockHold/clockRelease). The first render's clock steps are journaled; the
  second starts the clock where the first found it and is answered the same steps in order; after it the clock stands
  where the first render left it. Two renders from the same state render at the same instant: the instant is part of
  the state a render runs in. A read past the first render's steps (a render that reads the clock more often) steps a
  spare stream, never the run's, and its trace differs anyway. LEAN_BREAK=hs-render-clock.
- New: memos (exec/run.mjs reactRuntime useMemo). During the second render a `useMemo` whose calculation (its text) and
  deps (Object.is, an array of the same length) match the first render's memo at the same call position returns the
  first render's value, and the requests its calculation made are entered in the second render's trace again; a memo
  with no deps array, or other deps, calculates. This is React 19's own rule ("When double rendering in Strict Mode in
  development, useMemo and useCallback will reuse the memoized results from the first render during the second
  render"). Outside the purity check's second render useMemo calculates on every render, as before.
  LEAN_BREAK=hs-render-memo.

What lean does not hold equal, by design, so it stays a refusal: a random draw in the render itself (Math.random, the
crypto fake's randomUUID/randomBytes/randomInt/getRandomValues: their streams go on), the component's writes to module
state or to its props, a timer armed in the render (its id comes from the run's counter). Those are the component's
own impurity (pair render_pure_world: Rolled, Counted stay REFUSE on both sides).

The pair render_purity said the opposite of the clock rule (Clocked and Stamped refused for reading the clock in the
render); its expectation now follows the rule: Clocked is compared (WITNESS on the candidate's added '!'), Stamped
PASS-bounded, and the break row shows both refused again without the hold.

## Measured

See /root/lanes/hs-render-pure/final.md for the commands and the files that prove each line.
