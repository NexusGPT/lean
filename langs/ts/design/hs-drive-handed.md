# hs-drive-handed: a fake path's budget counts steps, not the characters of a computed key

Lane hs-drive-handed, on 7bc9ec739a (`lane/w9g51-all`). Pair `tests/pairs/drive_long_key`; break row
`hs-drive-handed-key-steps` (tests/break.mjs).

## The gap (census: the stop, read by hand)

n8n#41825~h3 (`PublicApiRateLimitService.createEnforceLimitsMiddleware`) was ASK "callback-undriven: on 8 input(s) a
function the unit handed out could not be driven (budget: a fake path longer than 400 characters (unbounded recursion
through the environment))". The handed function is the returned middleware `(req, res, next)`; lean drives it on
drawn arguments. The paths that passed the budget (printed from `fake()` on a debug copy) were no recursion, no handle
returning itself, no `next` chain and no promise chain: each was one step, `drive#0.call1.arg0.xxx…x` of 442 to 1020
characters, the read `req[counter.requestPropertyName]` with the drawn key one of the unit's own length-compared pool
strings (`'x'.repeat(L)`, exec/spec.mjs: L up to 2000; the unit compares against `Time.seconds.toMilliseconds`).

The budget (exec/fake.mjs `fake`: `path.length > 400`; and the leaf, `answer`: `path.length > FAKE_PATH`) is a
character count standing for the number of steps of a walk: a long computed key counted as hundreds of steps.

## The rule

- exec/fake.mjs `pathSize`: a path's size for its budgets is its characters with each step's name counted as at most
  32 of them (`KEY_CHARS`). A walk (a recursion through the environment, a chain of members) still grows by its steps
  and is stopped as before; a member read by a computed key of any length is one step. Paths whose names are all 32
  characters or shorter are sized as before, so no other budget decision moves.
- `LEAN_BREAK=hs-drive-handed-key-steps`: every character counts, as before.

## The pair

`drive_long_key`: `makeReader(field, scale)` hands out `(req) => { const v = req[field]; if (field.length > 500 && v)
return Math.ceil(scale / 7); return 0; }`, the edit `ceil` to `trunc`. The edit is reached only for a key longer than
500 characters, which lean draws from the unit's own length test (499..501 characters).

| state | makeReader |
|---|---|
| rule | WITNESS |
| LEAN_BREAK=hs-drive-handed-key-steps | PASS-bounded (every drive with the long key stops at the path budget) |

## Measured

See /root/lanes/hs-drive-handed/final.md (each number beside its command).
