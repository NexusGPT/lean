# hs-fn-drive: the handed-out function's declaration is the function expression's

Lane hs-fn-drive, on 579101bce3 (`lane/w9g12`). Pair `tests/pairs/new_unit_test_fn_expression`; break rows
`hs-fn-drive`, `hs-fn-drive-reads` (tests/break.mjs).

## The gap

A unit that hands out a function gets its test from lean's drives of that function (run.mjs driveOne; new-test.mjs
handedBody, lane w9am). The drive's arguments are drawn, and the writer admits them, by the declared parameters of the
type at the function's route (spec.mjs handedParams). Where that type names no parameters, both fail:

- lib's `Function` (a JSDoc `@return {Function}`, three.js's habit for TSL node functions and tracers) has no call
  signature, so handedParams answered null: no drive was admitted (`driveType`, "a handed-out function lean drove on
  arguments its declared parameter types do not admit") and the arguments came from the unit's pools;
- `any` (the result of calling such a value, an untyped wrapper's result) had no member and no signature either: a
  function found inside what a drive returned (TSL's `Fn(arrow)(...)` returns a node whose `shaderNode.jsFunc` is the
  arrow) was driven on pool draws, never on the values its body tests.

Yet the source declares the function: it is a function expression the unit's return reaches by syntax.

## Census (dev corpus, NEW units, never the 44; `measure/scripts/units.py`, `census.mjs`)

1009 NEW units in 114 PRs read (immich's 76 units have no blob store here). Return expressions read by syntax (through
parentheses, casts, conditionals, logical operators and file-local `const` names; array, string and promise methods,
`useMemo`, `useEffect` and the like excluded: their result is no function of the argument's):

- a function expression returned as it is: 19 units; with no parameter type the checker reads when its JSDoc says
  `@return {Function}`: three.js `createConeTracer` (dev facts: 6 drives refused `driveType`);
- a call wrapping one, whose result is callable: 2 NEW units (`vi.fn` in cline and n8n test helpers, both typed by
  vitest's `Mock<...>`), and in the files of NEW units 14 other functions, among them three.js
  `PointShadowNode.getShadowFilterFn` (`return type === BasicShadowMap ? BasicPointShadowFilter : PointShadowFilter`,
  two `const X = Fn(arrow)`, `@return {Function}`: the route of three.js#35267~m3's unit), `jest.fn().mockImplementation`
  and an n8n tool builder chain; 16 module consts bound to a wrapped function expression (three.js `Fn` 8);
- on the dev facts of the previous head, 4 units with `driveType` refusals: createConeTracer (6), Checkmate
  createStatusPageDocumentCsp (7: TypeScript-typed, other cause), n8n createCountMiddleware/createEnforceLimitsMiddleware
  (the hs-drive-args shape).

## The rule

- **The handed expressions** (spec.mjs `handedFunctionExpressions`): from each return expression of the unit's own body,
  a function expression or arrow, or a call whose argument is one (`wrapped`), through parentheses, casts, both arms of a
  conditional or logical operator, and a name the file binds with `const` (or a function declaration), four names deep.
- **A route typed `Function` or `any`** (handedParams `openFn`, at the end of the route or at any step of it): the
  declaration of one of those expressions (`declaredHanded`). The driven function is known by its parameter list
  (`functionKey`: its own text, parsed, each binding without blanks; `paramsKey` on the source's expression), passed as
  the hint (new-unit.mjs handedDraws `handedAt(fn)`); a route deeper than the returned value only names a wrapped one.
  The returned value itself, when no expression is that function (a wrapper's own function, a Proxy), is the wrapping
  call's result, which hands its arguments on: the union of the wrapped expressions' declarations, parameter by
  parameter. Anything else stays null, as before.
- **The declaration** (`declarationOf`): per parameter, its type at the expression (TypeScript's or JSDoc's; a
  destructured parameter's record), refined by the reads the body and its callees make of it (usage.mjs, which now also
  reads a function expression that is no unit; refineSpec, the open record by reads), then drawn as the reads' shape
  (`readsShape`): a union the reads shaped is its shape without lean's bare stand-in handle (the boundary kept, so null
  and undefined are still drawn), a member only tested for truth a boolean. What a caller may pass (`admits`, the
  declared types with every `any` position admitting all) is what the writer admits (new-test.mjs driveAdmitted). A
  value typed `Function` or `any` takes any arguments past its declaration (`open`): lean drives every function with
  three arguments, and a wrapper's Proxy has no formals to cut them to.
- **The writer reads the same declaration**: new-unit.mjs drivesOf records the expression's key on the drive
  (`declared`), and handedBody calls handedParams with it.

`LEAN_BREAK=hs-fn-drive`: such a route has no parameters again; `hs-fn-drive-reads`: the declaration's declared types
alone (`any`: lean's varied answer).

## The pair

`new_unit_test_fn_expression/candidate.js` (JSDoc `@return {Function}` on each): `makeTracer` (an arrow returned as it
is, `options.fast && !options.exact`), `makeGreeter` (`once(arrow)`: the returned closure is `(...args)`, the union of one
declaration), `makeShade` (`node(impl)` returns `(...inputs) => ({ impl, inputs })`; lean drives `impl` found in that
result, route `[call, 'impl']` through `any`, known by its parameter list; `builder.flags.linear && !builder.flags.gamma`),
`pickGreeter` (`loud ? LoudGreeter : QuietGreeter`, two file consts `once(arrow)`).

| state | makeTracer | makeGreeter | makeShade | pickGreeter |
|---|---|---|---|---|
| base 579101bce3 | refused (driveType) | refused (driveType) | refused (driveWorld: 25 outcomes hold lean's handles) | refused (driveType) |
| rule | test, missed none | test, missed none | test, missed none | test |
| LEAN_BREAK=hs-fn-drive | refused | refused | refused | refused |
| LEAN_BREAK=hs-fn-drive-reads | below the bar (5 of 6, line 12: `fast`) | a test, no `admin` case | refused (driveWorld) | test |

## Measured

three.js#35267~m3 (`getPointShadowDepthFn`, through `PointShadowNode.getShadowFilterFn`), by hand on the writer's path:
base 8 of 46 caller calls reach the unit, all refused `driveWorld` (`get drive#1.arg0.depthTexture`); with this rule 36
reach, refused `driveWorld` on the drive's restated arguments' own members (`get drive#1.arg0.distance.isNode`): the
hs-drive-args shape, one level down. With hs-drive-args stacked and widened to a drive argument's inner handles
(design/hs-fn-drive-args.md) a test is proposed whose reached statements hold line 73. See the lane's final.md.
