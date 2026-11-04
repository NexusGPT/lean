# Merging the reading store onto the shared head (lane w9cj)

`lane/w9ca-lean-reading-store` (design/w9ca-reading-store.md, built on 878aadabb6) merged onto c8eb6a1eef. Since
878aadabb6 the head took w9bj (class members), w9bm (world-decided gates), w9av (stand-in inputs) and the w9cb/w9cc
merges. w9bk's budgets were already in 878aadabb6, w9ca's base.

## What each side changed

| file | head since 878aadabb6 | w9ca | merged |
|---|---|---|---|
| `pr.mjs` (readings, ledger, budgets) | unchanged | `wanted` (the files holding a unit the run checks or refuses) passed to `typedReading`; the typed and directive phases under `phase()` with `LEAN_PHASE_CLOCK` | w9ca's, as written: no head shape to land on, no textual or semantic overlap |
| `typed.mjs` | unchanged | `wanted`, the store read and write per project group | w9ca's |
| `lint/directives.mjs` | unchanged | the store read and write per file | w9ca's |
| `reading-store.mjs` | absent | new | w9ca's |
| `exec/*.mjs`, `reach.mjs` | w9bj, w9bm, w9av | unchanged | the head's. None of them reads the typed reading or the directive records |
| `tests/break.mjs` MECHANISMS | w9bj's four `new-test-receiver*`/`new-test-static-and-getter`, w9bm's six `w9bm-*` | `w9ca-typed-wanted`, `w9ca-store-verify` | the one conflict: both lists appended at the same place; kept all twelve, head's first |

## Why `wanted` reads the same on the head

The typed map is read in three places in `pr.mjs`: the callers search skips a file whose emit is byte-equal
(`typed.get(rel)?.equal`, only for a file with a unit to check or refuse), a row's `certificate.typed`, and the
PASS-typed decision of a changed unit. All three read a file holding a checked or refused unit, which is `wanted`.
The head's lanes (new-unit, search, run, fake) take no input from the typed reading, so the head's changes do not
widen the set of files a row reads.

## The store key

The key holds lean's commit and diff, so the merge commit starts a new store: an entry written by w9ca's tree or by
c8eb6a1eef is never read on this one. Measured in lane/w9cj-merge-result.md.
