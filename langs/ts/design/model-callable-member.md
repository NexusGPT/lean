# model-callable-member (lane q-world-tests, 15 Nov 2026)

**What was missing.** exec/fakes/lib/index.mjs answers a package with a `model` row (uuid) by lean's own module: uuid's
vendored code (9.0.1) under a seeded crypto. A `vendored` row already answers a member its version lacks by the
recording proxy (`withRecorded`, lane w9bd fake-callable-member: zod 4's `z.email` where zod 3 is vendored); a `model`
row did not, so a member of a later version read `undefined`: `import { v7 as uuidv7 } from 'uuid'` (uuid 10+) made
`uuidv7()` throw `uuidv7 is not a function` on lean's account, the unit stopped there and a PR test driving it was the
world's with nothing of the unit reached.

**Where it was met** (stored b1-a-full records: 26 `uuidv7 is not a function` + 13 `v7 is not a function` clauses, two
pull requests): n8n#42216 `agent-task-cancellation.service.ts:152/313` (every test of
`agent-task-cancellation.service.test.ts`), immich#32194 `passkey.service.ts` (`passkey.service.spec.ts`).

**Rule.** A model row's module that is an object is read through `withRecorded` too: a member the module holds is its
own (v4, validate, NIL: uuid's code), a member it lacks is the recording proxy's (a handle; its call a world ask on the
trace, `call module:uuid.v7`). A function module (express) is its own, as `withRecorded` leaves functions.

**Limits.** The lacking member is a handle, not the later version's behaviour: a test asserting the shape of a v7 id
still fails (the world's: no fact). The version-range gate (`declaredAdmits`) is not applied to model rows (unchanged).

**Switch.** `LEAN_BREAK=model-callable-member`: the model alone. Test: `node tests/model-callable-member.mjs` (2 checks),
`--break` red.
