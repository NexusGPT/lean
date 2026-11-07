# hs-host: a rendered unit's re-render asks the world the mount's questions (2026-11-07)

## The gap

A rendered unit gets no input search (design/w3c-search-inputs.md: "its handler sequences and the finite lane are its
search"). For a component whose change shows only after a handler fires (state a submit or a change sets), the re-render
sequences (exec/run.mjs runSequences) are the only thing that reaches it. Three things kept them from reaching anything:

1. **Which draws the sequences start from.** They ran on draws 0 and 1, whatever those rendered. A component that asks
   packages' hooks for a dozen values meets a seeded fault (one call in twelve, fake.mjs faultDraw) on most mounts:
   Checkmate#3185~h3's `PasswordPanel` rendered a tree on 5 of 30 draws (5, 18, 19, 28, 29), none of them 0 or 1, so
   `bound.render.sequences` was `[]`: no handler ever fired.
2. **What a re-render asks the world.** Every world call is counted (`useNavigate()#2`), and the count ran on across
   renders, so the re-render a fired handler causes drew fresh answers and fresh fault draws for every call the render
   makes. Once the sequences started from a rendered draw, the re-render threw at a seeded fault on every fired path read
   (`fault: module:react-router-dom.useNavigate`, `fault: module:@emotion/react.useTheme()#2.spacing`), both sides alike.
   The purity check already restores the counters for its second render ("with the same counters the second render asks
   the same questions and gets the same answers"); a re-render after a handler did not.
3. **How a sequence's observation holds a world value.** `eraseHandlers` kept a handle inside a prop's object
   (`sx={{ color: theme.palette.primary.contrastTextTertiary }}`) as it was. `JSON.stringify` of the observation (the
   step's comparison, the worker's reply) then called the handle's `toJSON`, a call into the world that may draw a fault:
   once a sequence found Checkmate's difference, the worker died replying ("the lane B worker exited (code 1) before a
   verdict; pending: sequences").

## The rule (exec/run.mjs)

1. `runPair`, the sequences: they start from the draws whose mount rendered a tree (`bound.states` with a tree), in draw
   order, at most `sequenceInputs` of them; with none rendered, the first inputs as before.
   LEAN_BREAK=hs-host-rendered-draws.
2. `renderCalls` (called by `commitRender` for each render pass): in a React environment, every render after the
   environment's first counts its world calls from where that first render began (the same paths, so the same answers
   and the same fault draws as the mount); the counts outside a render (a handler's, an effect's) go on from where they
   were. LEAN_BREAK=hs-host-render-calls.
3. `heldProp` (used by `eraseHandlers`): a world handle a prop holds, at any depth of a plain object or list of either
   realm, is held by its rendered path (`{ $fake: path }`), so comparing or sending the observation calls nothing of the
   world. A function prop is `fn` as before. LEAN_BREAK=hs-host-sequence-fakes.

Each is named by the shape it reads (a mount that rendered; a render pass; a handle in a prop), never by a unit.

## The pair

`tests/pairs/hs_host_rerender_world`: a form without props whose every render asks two packages' hooks for about a dozen
values, showing its errors until a submit clears them; the candidate keeps the warning when there are none (`>= 0`).

| tree | lane B `Notice` |
| --- | --- |
| 74ffdd318e (base) | PASS-bounded |
| with the rule | WITNESS (the submit, the parent drops the warning) |
| LEAN_BREAK=hs-host-rendered-draws | PASS-bounded |
| LEAN_BREAK=hs-host-render-calls | PASS-bounded |
| LEAN_BREAK=hs-host-sequence-fakes | ASK (the step throws at a handle's `toJSON` fault) |

## Measured

The lane's census in /root/lanes/hs-host/final.md; per id, `check.mjs` as hard_check runs it on the instance's commit:

| id | 74ffdd318e | the rule | under each break |
| --- | --- | --- | --- |
| Checkmate#3185~h3 | PASS-bounded (no sequence walked) | WITNESS (sequence `C[0]:onSubmit`, the JSX return 138-298 holding line 257) | rendered-draws: PASS-bounded; render-calls: PASS-bounded; sequence-fakes: ASK |
| gemini-cli#29612~h3 | PASS-bounded | PASS-bounded | - |

The hour run's numbers are in final.md.

## Built and dropped

- A hook call (`use[A-Z]...`, a package's) never drawn as a seeded fault (the Rules of Hooks: no statement of the unit
  can catch it). It doubled Checkmate's rendering mounts (5 to 10 of 30) but moved no id under its break (Checkmate is a
  WITNESS without it, gemini stays PASS-bounded): dropped by the rule that a landed change has measured impact.
- The input search on a rendered unit (`!sawJsx` lifted): gemini-cli#29612~h3 still stops at `selectedMessageId`, a
  member of the stubbed `useRewind()` answer, which is a world answer the input search cannot move (and the world search
  skips rendered units too). Not landed.

## Open

- A rendered unit's world answers (a stubbed hook's members) are never searched: gemini-cli#29612~h3 needs
  `selectedMessageId` falsy and a conversation message of type `user` before line 290 runs.
