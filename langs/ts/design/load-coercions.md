# A stand-in answers a load-time coercion as lean's handle did (lane m-tail-proof)

**Problem.** A test that lean writes stands in for a held module with a handle (new-test.mjs handleSource). That handle
answers no symbol key. So in the runner, a coercion of the handle (`${x}`, `x + 1`, `String(x)`) reaches `valueOf` and
`toString`, which are child handles, and fails with "Cannot convert object to primitive value".

In lean's run, the same coercion got a primitive from the fake:
- fake.mjs `env.primitive`, seeded by the path;
- a number for the `number` and `default` hints;
- a string for the `string` hint.

When this happened while the module loaded, the test's import threw before any case ran.

**Rule.** Each coercion is kept while a module loads. fake.mjs `coerced` keeps it in `env.loadCoercions` as
`{path, via, returns}`. Two loads set this list:
- run.mjs observeModule, the module unit's evaluation;
- new-unit.mjs's loader, a unit's load.

Each load passes its list to the writer:
- the module test (writeModuleTest) takes the first evaluation's coercions;
- a unit test (stubsOf) takes the coercions from the first kept case whose load coerced (new-unit.mjs loadAsk `coerced`,
  caseRecord `load.coerced`).

handleStub gives a module whose handles were coerced a handle that knows lean's path for each value:
- a member is `.k`;
- a call is `()#n`;
- a construction is `new …#n`;
- `n` is counted per path, as the fake counts it.

On a coerced path, the handle answers `Symbol.toPrimitive`, `valueOf` and `toString` with lean's primitives in order. The
last one stays. Every other handle, and every other module, is written as before.

**Switch.** `LEAN_BREAK=load-coercions`: nothing is kept, and the plain handle is written.

**Test.** tests/load-coercions.mjs uses an added file whose load reads `${store.version}` from an installed package. The
test checks two things:
- The module test's stand-in names the path `module:wpkg.store.version` with lean's string. Run as written, the stand-in
  gives that string.
- The test of a unit of the same file restates it too.

With the switch off, the test is red.
