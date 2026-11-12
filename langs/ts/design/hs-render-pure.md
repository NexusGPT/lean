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
- Measured and dropped: reusing the first render's memos on the second render (React 19's Strict Mode rule; commits
  faf2a17c52, dcc119a48e, removed in the next commit). It made Checkmate#3398~h3 (SettingsPage) REFUSE render-impure
  where the base is WITNESS: the second render built useSettingsForm's defaults from another answer of
  `globalThresholds.cpu` (a read compared with `>= 1`), so a reused memo moved some answer of the world later in the
  render; which one was not found. Without the reuse lean recalculates a memo on the second render, as before the
  lane: the calculation asks the same questions (counters restored) and reads the held clock, so it answers the same.

What lean does not hold equal, by design, so it stays a refusal: a random draw in the render itself (Math.random, the
crypto fake's randomUUID/randomBytes/randomInt/getRandomValues: their streams go on), the component's writes to module
state or to its props, a timer armed in the render (its id comes from the run's counter). Those are the component's
own impurity (pair render_pure_world: Rolled, Counted stay REFUSE on both sides; MemoSlug too, a Math.random in a
useMemo, since lean recalculates the memo).

The pair render_purity said the opposite of the clock rule (Clocked and Stamped refused for reading the clock in the
render); its expectation now follows the rule: Clocked is compared (WITNESS on the candidate's added '!'), Stamped
PASS-bounded, and the break row shows both refused again without the hold.

## Measured

- gemini-cli#29612~h3: REFUSE render-impure on 7bc9ec739a; WITNESS with the clock hold alone at the planted line 312
  (`+0` rendered for `addedLines` 0), unit1.sh on machine 1.
- Checkmate#3398~h3: WITNESS on base and with the clock hold alone; REFUSE with the memo reuse (above).
- Checkmate#3425 CreateStatusPage (calib, by hand): WITNESS with the memo reuse; not run again with the clock hold
  alone (machine 3 held for the lead's measures from 18:35 UTC). Its difference is a Math.random in a useMemo, the
  component's own draw by this rule, so it is expected REFUSE as on the base (pair render_pure_world MemoSlug).
- The rest, with the commands and files that prove each line: /root/lanes/hs-render-pure/final.md.
