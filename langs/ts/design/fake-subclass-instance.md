# fake-subclass-instance (lane q-world-tests, 15 Nov 2026)

**What was missing.** A program class that extends a lacking package's class (`class BaseCommand extends Command` of
`@oclif/core`, `class FooError extends UserError`, a repository over a faked base) is built by `super(...)`, which calls
the fake class's construct trap with the subclass as `new.target`. exec/fake.mjs ignored `new.target` and answered the
fake's construction (`new module:<pkg>.<Class>#k`), a handle; the engine made it the subclass's `this`. So every member
of the instance was the fake's: the subclass's own methods were unreachable (`command.run()` answered the fake's
`run`), its constructor's field writes were dropped by the handle's set trap, `instanceof` the subclass was false. A PR
test that builds the instance and calls the unit never ran the unit (new:pr-tests `reached: 0`).

**Where it was met.** n8n#41886 `packages/@n8n/cli/src/commands/promotion-provider/list-branches.ts` and
`list-repositories.ts` (`... extends BaseCommand extends Command`), PR test `__tests__/promotion-provider-discovery.test.ts`
(the runner passed it): the test's `new PromotionProviderListRepositories([], config)` then `command.run()`.

**Rule.** In the construct trap, when `new.target` is a function other than the fake class itself, whose `prototype` is
not a fake's: the answer is a proxy over `Object.create(new.target.prototype)`. A member found on the instance's own
target or on a prototype of the chain before the first fake prototype is the program's (`Reflect.get` with the instance
as receiver); every other member is the fake construction's (a world read on its path, as before), `__isFake` and
`__fakePath` included, so the made-class (hs-newunit-world4) and made-message readings judge it as the construction. A
write is the instance's own field (`set`: an accessor of the program's chain runs; anything else is defined on the
target). The `new` is recorded as before. A `new` of the fake class itself is unchanged.

**Limits.** `Object.keys` of the instance lists the program's own fields only. What the package's constructor would
write is the world's (read through the construction's handle). Lane B's draws build such instances the same way.

**Switch.** `LEAN_BREAK=fake-subclass-instance`. Test: `node tests/fake-subclass-instance.mjs` (pair
`new_unit_pr_tests_subclass_instance`: `Greet.run` new:pr-tests reached 1, passed 1; red with the switch off).
