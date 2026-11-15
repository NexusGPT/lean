# load-drives: what lean's fake runs at load is lean's drive, not the module's load (lane p-load-world)

## What was missing
While a module loads, lean's generic fake runs once every function the module hands a package's call (fake.mjs `request`:
"a wrapper or a decorator run while the module loads"), on two handles of the world. Lean needs that run (a decorator's
factory, a wrapper that returns what it was given), but the run also reaches into the world: a zod `.superRefine(fn)` /
`.refine(fn)` validator runs and reads the clock or throws on lean's handles, a `chrome.runtime.onMessage.addListener(fn)`
listener runs and reads its message, a `React.forwardRef(render)` render runs and calls hooks. Each of those requests was
on the module's load trace, so it named the load and closed the load stubs:
`the load stubs are closed by: new Date, callback-throw module:zod.object()#33.superRefine` (immich#32194 access.repository.ts),
`hook react:state:0, ...` (cline#15130 page.tsx), `get global:chrome.runtime.onMessage.addListener#cb.arg0.payload` (react#35208).
Neither the real package nor the test's stub runs such a function while the module loads: a validator runs when a value is
parsed, a listener when a message comes, a render when React renders, and handleStub's handle runs no function it is handed.

## The count (447 public pull requests, rs-a-full / rs-b-full)
Of the 45 new-code files held by the two load causes alone, a drive's request is among the closers of 4 (immich#32194
server, cline#15130, react#35208, gemini-cli#26338 by its `#cb` paths); for none of them is it the only closer.

## The rule
fake.mjs tags every trace entry recorded while that load-time run is on (`drive: true`, counter `env.loadDrive`, the
callback's own throw included). new-unit.mjs `loadDrive` skips a tagged entry in loadReads (it names no load) and in loadAsk
(it is neither a closer nor an answer), unless it is a write on the world (`set`, `define`, `delete`), which the world keeps.

## Limits
- A drive's async rest (after an `await`) is no longer inside the counter and is tagged as the load's, as before.
- A function a drive runs may still have written a module binding under lean; the test's stub never runs it. Such a write
  is not on the trace (program state, not the world), so a case whose outcome rests on it is not told apart.
- `exec/fake.mjs` is outside this lane's files: the change there is the tag alone (two lines), for the lead to read.

## Switch
`LEAN_BREAK=load-drives`: every request of a load-time drive is the load's, as before. Test: `node tests/load-drives.mjs`
(4 checks), `--break` fails 2.

## Measured by hand (`check.mjs --n 30`, lane tree)
immich#32194 (head 7aaf279561) server access.repository.ts PasskeyAccess.checkOwnerAccess: off, closed by `new Date,
callback-throw module:zod.object()#33.superRefine`; on, closed by `new Date` alone (the module constant `DummyValue.DATE`,
which load-clock answers: design/load-clock.md).

## Addendum (second commit): the handle numbering
A handle a package member's call made at load is named by the fake's count of that path's calls (`forwardRef()#3`). With
the drive's entries out of loadAsk's trace, loadAsk counted only the rest, so a handle made after a drive's call of the same
path got the wrong number. loadAsk now numbers over the whole trace (`nth`), the drive's calls counted; under the switch
the count is the old one.
