# Merging the world-decided gates onto the bounded runs (lane w9cc)

`lane/w9bm-world-decided` (design/w9bm-world-decided.md, built on 9168ebf6b2) merged onto d3848894c4. The head already
held w9bs's `jsdoc-this`, `fake-define` and `fake-finite-depth` (design/w9bs-bounded-runs.md), w9bj's receivers
(design/w9bj-methods.md), w9bh's merged shapes (design/w9bh-merge.md) and w9bk's budgets. Three files conflicted:
`exec/fake.mjs`, `exec/spec.mjs`, `tests/break.mjs`. Two of the conflicts are real disagreements on behaviour.

## The disagreements and the shape chosen

| ground | w9bs (head) | w9bm (lane) | merged |
|---|---|---|---|
| `defineProperty` on a handle: is it recorded | yes: `define <path> [<value>]` or `[accessor:get,set]`, the accessors it installs | yes: `define <path> [<value>]` or `[accessor]` | recorded, in w9bs's form: `accessor:` names the accessors (`get`, `set`, `get,set`), so a dropped setter is a difference too. w9bm's unit check (`tests/w9bm-world-decided.mjs` part 4) and its pair note now read `accessor:get` |
| is the defined property read back | no: defined on the proxy's hidden target, whose `get` trap never looks there | yes: the property is the handle's own (get, has) until deleted; defined `configurable` so the delete can take it back | read back (w9bm). Nothing in w9bs depends on the read missing it: `relay` (jsdoc_this) defines, calls the world, and deletes, reading nothing between |
| the breaks | `fake-define`: unrecorded | `w9bm-define-on-handle`: no trap, as before | ONE trap; either name turns the whole trap off (unrecorded, unread), which is each lane's "as before". Both tables keep their name; each lane's pair and unit part stay red under its own name |
| a free function that reads `this` | `@this {T}` (JSDoc) draws the receiver from T as slot 0, `thisParam` (`jsdoc-this`); one that declares nothing is left with `this` undefined | one that reads an undeclared `this` (no TypeScript `this` parameter) is called on a world handle, `freeThis` (`w9bm-free-this`) | a declared receiver wins: a TypeScript `this` parameter or a `@this` tag draws it from its type (`thisParam`). `freeThis` only where nothing declares it: no `this` parameter and no `@this` tag. A `@this` tag stays jsdoc-this's ground even under `LEAN_BREAK=jsdoc-this` (the receiver stays undefined, not a handle), so `clip` stays PASS-bounded under its break |
| a full-world input's member answer | past `FAKE_DEPTH` / `FAKE_PATH` a leaf (`null`), `fake-finite-depth` | an answer edited by the meet changes and recorded as untyped (`edited`, `env.untyped`) | both: the leaf rule decides the answer, then the meet changes apply to it and the path is recorded untyped |

The last row is no disagreement (two edits on one line); it is listed because the order matters: a meet change at a
path past the depth bound still sets it (the change is the search's, the same on both sides).

## What moves

- svelte#17728~h2: `handle_event_propagation` carries `@this {EventTarget}`. On w9bm's tree its receiver was a world
  handle (free-this); merged, it is drawn from `EventTarget` (jsdoc-this), as on the head. So on the merged tree the id
  answers to `jsdoc-this` and the define trap, not to `w9bm-free-this` (measured: lane/w9cc-merge-w9bm-result.md).
- w9bs's `fake-define` now also takes the read-back away; its description in tests/break.mjs says so.
