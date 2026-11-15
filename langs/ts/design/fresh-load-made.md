# A handle the load made, on each case's own load (fresh-load-made)

## What was missing

Lane hs-call-time-load writes a vitest test whose cases each load the unit afresh (`vi.resetModules()` and the import in a
`beforeEach`, testText `fresh`) where the text whose cases share one import fails lean's runner model. Lane
hs-load-closers-2 restates a handle the unit's load made from a package (`const scope = new AsyncLocalStorage()` at the
top level, read by the call) through the package's module mock: each call of the member at load answers a forward to the
literal the running case sets (`leanMade.set('new module:<pkg>.<Member>#k', …)`), the k-th call answering key k.

The two did not meet. The mock's key list was one list for the file, taken by `keys.shift()`, and vitest keeps module
mocks across `resetModules`: the first case's load took key 1, every later load found the list empty and got a plain
handle, so a later case's restated handle was never the one its load made. Its spy saw no call (`expected spy to have been
called 2 time(s) (calls [])`), the per-case text failed too, and the writer fell back: the survivor search's case dropped
(`searched.dropped`), the drawn cases cut to the few that pass on one load. Lane hs-call-time-load built this refill
(`leanLoad`, 94155b8435) and took it out (b88ce37e03) because its id then had no later case restating such a handle; on
lean 5e72b5803f that id (n8n#41805~h2) does.

## Count

- 447 PRs, both halves (rs-a-full, rs-b-full, lean rows): rows whose proposed-test records hold a spy that saw no call
  (`called N time(s) (calls [])`): odd 5 rows (5 files), even 4 rows (4 files); of them, those restating a load-made handle:
  1 (n8n#41805 sandbox-setup.ts readInitializationMarker, a file already `checked`). File flips: 0.
- Hard set (h108-final, mutant-side records): 4 rows with that spy failure, 2 with a load-made handle: n8n#41805~h1 (a hit
  already, on another unit) and n8n#41805~h2 (miss, cause new-code/test-repeats-the-pr).

## The rule

Where the text is written with per-case loads (testText `fresh`, vitest), each module mock member that answers load-made
handles a case restates carries `leanLoad()`, and the `beforeEach` calls it after `vi.resetModules()` and before the import:
the member's key order starts again, the literals an earlier case set are forgotten (each case sets its own after its load,
before its call), and the mock gets its answer again (an afterEach's `vi.resetAllMocks()` takes a `vi.fn(impl)`'s answer
away in vitest 2 and gives it back in vitest 3 and later). Each case is then the load and the call lean drew.

A text whose cases share one load is written as before, byte for byte: `again` is set only by textOf's `fresh`, which runs
only after the shared text failed. node:test and jest never take the per-case form (ownLoads is vitest only).

## Limits

- The order restarts per member of a package mock; a handle made at load by a module of the repository itself (no mock)
  is untouched (it is re-made by the real re-evaluation).
- A case that restates no load-made handle finds the forward of a key with no literal (`undefined` for every member; on a
  shared load it found the literal an earlier case set). lean restates every request a case made below such a handle
  (new-test.mjs worldOf `takeLoadMade`), so a case restating none made no request of it in lean's draw.

## Switch and test

`LEAN_BREAK=fresh-load-made`: one order for the file, as before. `node tests/fresh-load-made.mjs` (4 checks) passes;
`--break` fails 3 of them; on 5e72b5803f the same 3 fail (the per-case text fails the self-check: selected 5, passed 2).

## Measured by hand (pr.mjs on the checkout, the bench's arguments)

n8n#41805~h2, `--units sandbox-setup.ts::readInitializationMarker`: see the lane dossier (before 1 case, survivor dropped;
after 6 cases, 9 of 9 mutants killed, the PR's and the mutant's texts differing at the planted step name in 4 cases).
