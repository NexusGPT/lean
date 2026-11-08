# hs-package-class: a class of a package the unit constructs, stubbed as a mock constructor

Lane hs-package-class, on da8399dff8 (`lane/w9fu`). Pairs `tests/pairs/new_unit_test_package_class` (vitest) and
`tests/pairs/new_unit_test_package_class_node` (node:test with module mocks), break row `hs-package-class`.

## The gap

A unit that constructs a class of a package (`new SandboxClient({...})` of `@n8n/sandbox-client`, `new
vscode.EventEmitter()`) asks lean's world with `new`. In fake.mjs, the module handle's `construct` trap records `new
<path>` and answers with a fresh handle named after it: `new <path>#k` (`made`). The unit then reads and calls that
handle's members (`new module:@n8n/sandbox-client.SandboxClient#1.getSandbox`).

The test writer restates a *call* of a module binding as a mock of the package. It does this in surfaceOf: kind
`module`, and stubsOf writes `vi.mock` / `jest.mock` / `mock.module`. A handle the call answered is restated as the
literal of the reads the case made of it (madeHandle, inputsOf; lane w9cs3 rule 2). surfaceOf refused `new` of a module
binding (`a class of the package constructed`), and refused `new` of a global (`a global read as a value`). So every
case that constructed one was dropped. madeHandle named only `<path>(` and `<path>#`, never the `new <path>#k` that
fake.mjs gives an instance.

Census over the w9ez hard run and the int13 easy run (records whose new:coverage / new:world names `a class of the
package constructed`, `new module:` or `new global:`; `measure/scripts/census.py`):

| id | unit | what the record names |
|---|---|---|
| n8n#41805~h1 | `N8nSandboxServiceSandbox.isRemoteGone` (and `recover` once timers are handled) | `new module:@n8n/sandbox-client.SandboxClient: a class of the package constructed` |
| typescript-go#3436~h3 | `requireActiveDocumentSetting` | `new module:vscode.EventEmitter: a class of the package constructed` |
| n8n#41825~h3 | two members | `loading: new module:@n8n/config.PublicApiRateLimitConfig`: a construction **at load**; the closer is `names Date`. Not this class |
| n8n#41890~h1 | three members | `keys new module:@n8n/db.BaseRepository#1`: a receiver whose class **extends** a package class. Not this class |

This class: 2 units of 2 ids, all vitest (the dialect lean takes when no runner is named). The easy run has none.

## The rule

A `new` of a module binding (or of a member of one: `new pkg.X()`, a default export) or of a global is the same request
as a call of it, made with `new`. Four changes:

1. **new-test.mjs surfaceOf.** The `new` gets the call's surface (`{ kind: 'module', spec, member, ctor: true }`, or
   kind `global`).
2. **madeHandle.** The instance `new <path>#k` is the request's own made handle. inputsOf restates it from the reads the
   case made of it: a member read is its value, a member called is a mock with lean's answers in call order.
3. **stubsOf.** The binding is a mock function of the package's mock. Each construction is answered, in call order, by a
   constructible implementation that returns the instance's literal:
   - vitest / jest: `vi.mocked(stub.X).mockImplementationOnce(function () { return input_new_module_…_X_1; })`;
   - node:test: `inTurn(stub.X, function (...args) { return (…)(...args); })`;
   - a global: `vi.stubGlobal` of a `vi.fn()` answered the same way, or a hand-written `function` in node:test and mocha.
   
   The constructions are asserted as calls are (`toHaveBeenNthCalledWith(k, <args>)`, `mock.calls[k].arguments`). The
   implementation is a `function`, never an arrow: `new` on a function that returns an object gives that object in every
   runner, while an arrow is no constructor. Measured: real node 24's `mock.fn` constructs its implementation (`() => x
   is not a constructor`, 2 of 3 tests failed); vitest 3.2.4 took `mockReturnValueOnce` too, but the function form needs
   no version.
4. **new-tests.mjs nodeMock (the runner model).** A node:test mock called with `new` now constructs its implementation
   (Reflect.construct), as node's does. A test that answers a construction with an arrow therefore fails in the model,
   as it fails under node.

Two guards:

- A member both called and constructed in one case stays refused: one mock would answer both in one order.
- An instance the unit tests with `instanceof`, or hands on as a value, meets the literal, not the class. The test's run
  under the runner model is the proof, and the re-observation on the literals (w9eb `answered-handle`) keeps only the
  cases whose outcome the literals give.

  Checked on a scratch unit (`other instanceof StoreClient`): the package is stubbed at load, the branch is reported as
  a gap ("never took its true branch"), and nothing is asserted on it.

LEAN_BREAK=hs-package-class: the `new` is refused as before, and nodeMock applies its implementation as before.

## The pairs

- `new_unit_test_package_class` (vitest; `store-client` declared, not installed) has two units:
  - `labelOf` constructs the client in the call, calls `exists` and then `size`, and returns from their answers;
  - `Catalog.count` is the 41805 shape: its receiver's constructor builds the client and the member calls it.
- `new_unit_test_package_class_node` (`node --test --experimental-test-module-mocks`) is `labelOf` in an ES module.

| tree | new_unit_test_package_class | new_unit_test_package_class_node |
|---|---|---|
| base da8399dff8 | 2 of 4 FAILED (every case `a class of the package constructed`, no test) | 1 of 2 FAILED |
| rule | ALL PASS (4); `labelOf` 3 cases, every statement | ALL PASS (2) |
| `LEAN_BREAK=hs-package-class` | 2 of 4 FAILED | 1 of 2 FAILED |

The proposed texts pass outside lean's model as well:
- `labelOf`'s vitest text passes under real vitest 3.2.4 (3 of 3);
- the node:test text passes under real `node --test --experimental-test-module-mocks` (3 of 3).

## Measured (by hand, check.mjs on the writer path, n 30; `measure/scripts/one.py`)

**n8n#41805~h1, `recover`** (checkout at 4432e3f598; planted edit 191–198):

| side | before (da8399dff8) | rule alone (9ee0f61fa4) | rule + hs-writer-timers dc5b05097f (scratch stack) |
|---|---|---|---|
| PR head | 18 class constructed, 9 `fire setTimeout`, 3 `armed setTimeout`; no test | the 18 admitted; test 3 of 5, below the bar (12 timer refusals) | **test proposed: 5 of 5, lines 191, 192, 193, 195, 197; 6 of 6 mutants killed** |
| mutant | 18 late-error, 12 `fire setTimeout`; no test | the same | **test proposed: 5 of 5, lines 191, 192, 193, 194, 196; 6 of 6 killed** (21 late-error cases still refused) |

The hit needs both rules. This tree does not hold the timers rule (lane hs-writer-timers, dc5b05097f).

**typescript-go#3436~h3, `AutoInsert.onDidChangeTextDocument`:** 5 of 36 before and after. The draws stop at the identity
compare at line 61 (`activeEditor?.document !== document`, lanes hs-receiver-fields and hs-meet-kinds §5). The
`new vscode.Range`, `CancellationTokenSource` and `Position` constructions come after it, and no case reaches them.
On `requireActiveDocumentSetting` (the census unit), the 8 cases refused on `new module:vscode.EventEmitter` now stop
on `call module:vscode.languages.match: a member of a value the package answered`. That is a namespace's member
(`vscode.languages.match`), which a module mock does not restate: the next class, not this one.
