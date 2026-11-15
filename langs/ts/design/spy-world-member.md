# spy-world-member (lane q-world-tests, 15 Nov 2026)

**What was missing.** exec/new-tests.mjs `spyOn` (the runner's `vi.spyOn` / `jest.spyOn` under lean's model) refused a
member that is not a function (`cannot spy on parse: not a function`) and, in a PR test, a member it could not write
("a member the model cannot replace", lane hs-pr-test-mocks). When the object is lean's handle of a lacking package's
instance, or the member is reached through such a handle on its prototype chain, the member is the world's: lean's
answer for it is a drawn value (a handle, a primitive), never written back. Under the runner the object is the
package's, the member its method, and the spy replaces it. The test stopped at the spy, before it called the unit.

**Where it was met.** n8n#41886 `promotion-provider-discovery.test.ts`: `vi.spyOn(command, 'parse')` where `parse` is
`@oclif/core` Command's (inherited through the faked class): `cannot spy on parse: not a function` (stored rows and by
hand, with fake-subclass-instance in place).

**Rule.** In a PR test (`pr`), `worldMember(obj, key)`: walking from obj up its prototype chain, a fake handle (it owns
`__fakePath`) met before any object owning `key` makes the member the world's. Such a member is spied on whatever lean's
answer is: the spy's own implementation calls the world's member when that is a function, else returns undefined; on
a handle it is defined through the fake's defineProperty trap (read back as written, recorded `define` on the trace),
on a program object written as before. Every other spy is as before.

**Limits.** Accessor spies (`spyOn(obj, key, 'get')`) stay not modelled in PR tests. A member a program object owns is
not the world's even when its value came from the world.

**Switch.** `LEAN_BREAK=spy-world-member`. Test: `node tests/spy-world-member.mjs` (pair
`new_unit_pr_tests_spy_world_member`: `boot` new:pr-tests reached 1, passed 1; red with the switch off).
