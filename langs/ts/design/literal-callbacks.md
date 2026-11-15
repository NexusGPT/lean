# A function a call is handed inside a literal (lane q-outside, round 2)

## What was missing

common.mjs callbackUnits makes a unit of a function handed directly to a call (`app.get('/x', (req) => ...)`), and
lane B captures it where the argument is evaluated (exec/run.mjs callbackMarks) and runs it. A function handed inside an
object or array literal argument was no unit: `createSlice({ reducers: { set: (state, action) => {...} } })`,
`task({ name, run: async () => {...} })`, `wrapper({ assetOcrFilter: ({ config, data }) => {...} })`,
`tasks([{ run }])`. Its body runs only when the callee calls it, so the module unit does not hold it either: every
edit inside it was the deferred unit's, ASK `unassigned:object-literal member`.

## The count

Of the 50 files whose last open piece is the deferred unit (q-outside scripts/files.tsv, both halves), 4 hold no
deferred edit but such functions (two redux slices of Checkmate, immich's plugin-core index, typescript-go's
Herebyfile), besides the 21 of design/implicit-constructor.md. A literal method (`createFragment() {...}`) is not
covered (below): svelte's custom renderer stays.

## The rule

`literalPath(fn)` (common.mjs): an arrow function or function expression that is the value of a property assignment
with a plain key, or an element of an array literal, nested through object and array literals (and parentheses, `as`,
`satisfies`) inside an argument of a call or `new`, is held by that argument at the path of keys from it (`.handlers.add`,
`[0].run`). callbackUnits then lists it as it lists a function handed directly: named `<callee>(<literal args>)#<index>`
plus the path, each object named by its first string-valued key before the step (`namedBy`:
`register()#0{name:'calc'}.handlers.add`, `task()#0{name:'generate:extension'}.run`, so one of many alike literals keeps
its name when another is added before it), its scope and enclosing unit read the same way (one inside a function is
covered by that function's unit). Lane B's capture already wraps a callback unit's function where it is written, so
the function is captured when the literal is evaluated, whatever the callee does with it.

## Measured by hand

pr.mjs --units on blobless checkouts, switch off -> on, user CPU of the whole run:

| file | off | on | CPU |
|---|---|---|---|
| Checkmate#3976 uiSlice.ts (added reducer) | (deferred) ASK object-literal member | `createSlice()#0{name:'ui'}.reducers.setDashboardVisibleCards` NEW, refused:mutation (lint) | 11.9 -> 14.0 s |
| Checkmate#3985 uiSlice.ts (added reducer) | (deferred) ASK object-literal member | `...reducers.setTableSort` NEW checked | 15.2 -> 19.0 s |
| typescript-go#3834 Herebyfile.mjs (added task) | (deferred) ASK object-literal member | `task()#0{name:'generate:extension'}.run` ASK failed:loader (the file throws at load on an environment variable it reads) | 7.3 -> 16.8 s |

The three are added functions in changed files, so the rows are NEW (the checker decides a new unit by the PR's tests'
reach, not here) or a named load failure, no longer the deferred unit's "no unit lean runs holds it".

## Limits

- A method of a literal (`set(state) {...}`), a getter or setter, a spread, a computed key: no path (the capture wraps
  a function expression only).
- A function held by a literal bound to a name and handed later (`const reducers = {...}; createSlice({ reducers })`)
  is no argument's: literalMemberUnits lists a member of a top-level literal one level down only.

## Test and switch

Pair `tests/pairs/literal_callbacks` driven by `tests/literal-callbacks.mjs` (4 checks: two WITNESS, one equal rewrite
not WITNESS, no deferred row; red before, red again under `--break`). `LEAN_BREAK=literal-callbacks`: no such unit.
