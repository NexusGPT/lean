# hs-newunit-world4: a pull request's test of a package's error class

Lane hs-newunit-world4 (2026-11-13). A unit throws an error class of a package the checkout lacks (`throw new
NotFoundError(...)`, `@n8n/errors`); lean's world fakes the package, so the thrown value is lean's instance of the fake class,
path `new module:<pkg>.<Class>#<k>`. The pull request's test imports the same class and asserts the throw by it
(`.rejects.toThrow(NotFoundError)`). Three links stood between such a test and its outcome as a fact.

1. **The class matcher** (exec/new-tests.mjs `madeBy`, `isA`, `instanceOf`). `instanceof` on the fake reads its
   `Symbol.hasInstance` and `prototype` through its traps (recorded requests) and answered false: the test failed as "the
   test reached the world". Under the runner the test's class and the unit's are one (the package's, or the stub a
   repository test writes), and an instance made by `new` of it is of it. The runner model reads the two fakes by their
   paths, which asks nothing: `toThrow`, `toThrowError`, `rejects.toThrow`, `assert.throws/rejects`, jest's predicate
   reading of a function operand, `toBeInstanceOf`, `expect.any`. A thrown value of another class (`new <Q>#k` against
   `C`) is not of `C` (no hierarchy is drawn), and its construction stays the world's (rule 3 sets aside only what a matcher
   judged true). LEAN_BREAK=hs-newunit-world4-made-class.
2. **The class operand** (exec/new-unit.mjs `graphWorld` `classOperand`, test files only: `runner` given). The static walk of
   the test file read `toThrow(NotFoundError)` as a package binding read without a trap and the `describe(...)` statement
   holding it as a top-level statement naming a package binding: every test of the file was the world's. A binding handed
   as the class operand of those matchers is read by rule 1 and no value of the world. LEAN_BREAK=hs-newunit-world4-class-operand.
3. **The judged construction** (exec/new-tests.mjs `judgedAside`). The unit's `new NotFoundError(...)` is a trace entry; a
   test's entries the world answered taint the file's later tests ("an earlier test or hook reached the world"), so a
   later failure was never a fact. When the test reads nothing of the instance but its class through a matcher of rule 1
   (no entry under the instance's path: no message, member or call read), the construction asks nothing the test's result
   rests on: set aside. LEAN_BREAK=hs-newunit-world4-judged-made.

4. **The decorators at load** (exec/new-unit.mjs: the emitted `__decorate` notes each fake it applies, `__lean_decorated`;
   loadReads `decoratorEntry`; graphWorld `decoratorList`, `initMentions`). A class decorated by a lacking package's
   decorators (`@Service()`, `@Column()`, n8n's DI and typeorm) made every pull request test of it the world's twice: the
   factory call and the application are load entries, and the emitted form (`let C = class C { ... }; C = __decorate([...], C)`)
   names a package binding at the top level and taints `C` through its method bodies. lean's __decorate applies a decorator
   and keeps what the program wrote, and no fault is drawn at load: the factory call whose answer was applied and the
   application hold nothing the program reads. A class expression taints its binding by its heritage only, as a class
   declaration does. LEAN_BREAK=hs-newunit-world4-decorators.

5. **The extended fake class** (exec/new-unit.mjs `heritagePaths`, loadReads, graphWorld `heritageUse`). A project class
   extending a lacking package's class (`class SessionError extends BaseError`; n8n's `extends UserError`, entities
   `extends WithTimestampsAndStringId`) made the engine's one `get <Class>.prototype` at load a load request and the class
   declaration a top-level statement naming a package binding. The answer only becomes the prototype's parent; every later
   read through the chain (an inherited member, `super(...)`, a static) is the fake's trap, recorded when it runs; the class
   is the program's own binding. Resolved by the file's imports (named, namespace, emitted `require`), to the fake's path.
   LEAN_BREAK=hs-newunit-world4-heritage. Pair tests/pairs/new_unit_pr_tests_heritage; real vitest 3.2 agrees (2 passed,
   the planted one failed).

Pair tests/pairs/new_unit_pr_tests_package_class (`node tests/hs-newunit-world4.mjs`): requireName/loadName's tests pass
with no record; requireId's test (a missing throw) fails as a fact (new:test). Each break turns it red. Pair tests/pairs/new_unit_pr_tests_decorators: the decorated class's failing id test is a fact
(new:test); with rule 4 off it reads "loading: call module:di-kit.Inject". Real vitest 3.2 agrees on both pairs' texts.
