# memo-slots: useMemo and useCallback keep their value while their deps are the same

(lane m-tail-proof)

## The cause

lean's React runtime (exec/run.mjs reactRuntime) keeps a slot for each useState, useReducer, useRef and effect, keyed by
call order as React keys them. useMemo and useCallback had none: `useMemo: (fn) => fn()` and `useCallback: (fn) => fn`
made a new value or function on every render.

Under React, the value stays the same while every dep is the same by Object.is. Under lean, any effect or memo that
listed a useCallback function or a useMemo value saw a changed dep on every render, so it ran on every render. An effect
that sets state from it never settled, and the unit asked:

- "a setter during render re-rendered 25 times";
- "effects re-rendered 1000 times".

Open files of this shape on the 447 pull requests included cline AccountView.tsx, cline page.tsx and react devtools Tree.js.

## The mechanism

useMemo and useCallback hold a slot of their own order (`memoSlot`, beside the state and effect slots, so the numbers
of those slots and their records do not move): the last deps and the value.

- A render whose deps are all the same by Object.is gets the stored value (useMemo) or function (useCallback) back.
- A changed dep, a first render, or a call with no deps array makes a new one and stores it.
- The order restarts at each render (`__beginRender`), and a child component's frame has its own slots
  (`__pushFrame` / `__popFrame`), as for the other hooks.

The purity check's second render (a rendered unit renders twice from the same state; design/hs-render-pure.md) starts from the memo slots the first render started from, and a frame's memo slots are cloned with its other slots. So a memo is recomputed there as before, and the pair render_pure_world keeps its rows (MemoClock WITNESS, MemoSlug REFUSE, MemoHanded PASS-bounded). Without this, the second render reused the first render's memo and those three rows changed.

`LEAN_BREAK=memo-slots`: a new value on every render, as before.

## Test

`tests/memo-slots.mjs`: a component with a useCallback, a useMemo over it, and an effect over the memo that increments a
state. The head reorders a sum. With the switch on, the effect runs once, the render settles, and lane B is
PASS-bounded. With `--break`, the effect runs on every render and lane B asks ("effects re-rendered 1000 times"). The
test fails on 792f3f10b5.
