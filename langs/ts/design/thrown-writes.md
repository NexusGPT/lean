# A write on a thrown package-class instance needs no answer (lane p-hard-newunit, 2026-11-15)

## What was missing
`const e = new OperationalError(m); e.reason = r; throw e` (or a constructor that sets `stack` on the instance it builds,
as lean's handle records it): lane hs-thrown-class asserts such a throw by the mocked class
(`toThrow(stub_pkg.OperationalError)`). thrownConstruction refused the case when the unit made any request of the
instance other than lean's own trailing reads: "the unit wrote the instance (set new module:…#1.reason), which the mock's
own instance does not hold". With that passed, worldOf's sets judgement refused the same write: "a request no stub
answers by itself". A write needs no answer, though. The mock's own instance is an object that takes it, as lean's
handle did. The throw is asserted by the class and by the construction's arguments, never by the written member.

## Count (refusedall.py, the writer's world refusals in every proposed test)
9 units in the odd half: n8n#42505 github-link.ts `parseGitHubLink`, github-skill-source-client.ts `identity`, `describe`,
`location`, `webUrl`, `refs`, `head`, `download`; n8n#42507 `checkCredential`. These are cases dropped from tests that exist.
github-link.ts is open in rs-b-full with `parseGitHubLink` its one open piece. The piece is open on its PR test's failure
(another cause), not on this.

## The rule
thrownConstruction: a `set` on the instance is the instance's own write, as a trailing read is. Any other request (a
call), or a read before another request, still refuses. worldOf's sets: a write on the thrown instance itself (one member
deep) is no request.

## Limits
A write on a member of the instance (`e.details.x = 1`) still refuses (the mock's instance has no `details`).

## Switch and test
`LEAN_BREAK=thrown-writes` (both parts). `tests/thrown-writes.mjs` (2 checks on thrownConstruction and worldOf; `--break`
fails the first).

## Measured by hand (check.mjs --candidate, --n 30, n8n#42505 PR head)
- `parseGitHubLink`: 2 cases, 1 of 24 mutants → 3 cases, 24 of 24 (5 of 21 statements both; lean's runner model passes 3 of 3).
- `GitHubSkillSourceClient.refs`: 2 → 3 cases (7 of 11 mutants both).
- `identity`, `webUrl`: unchanged (no case reaches their throws by hand).
