# w3e: a class member's receiver, built as the repository builds it

Lane w3e-class-members, on the shared head cc324c1c28. The receiver the writer builds for a class member is lane w9bj's
(design/w9bj-methods.md: `memberCases`, `memberCall`, the constructed and plain-object kinds). This note covers two
gaps in it. Each rule is general to its class, and each is behind its own break.

## The census (`/root/da-bench/w3e/work/scripts/census.py`, the W3 records, Table A)

These are the writer's member reasons on the records at hand: the W3 dev records (`/root/da-bench/w3/records`, 20 PRs),
the hard set (hard-all-f2ddb887d4), the dev mutants and the easy set. The w9ai records (73 PRs) predate w9bj and still
read `is a member ... cannot call it by name`.

| class | units | ids |
|---|---|---|
| a member of a class its module does not export | 5 (W3 dev 4, hard 3 of them the same file) | typescript-go#3436 (AutoInsert x3), cline#13652 (StdioMcpClient) |
| `no admitted call on a receiver`, the member's own arguments never admitted (`0 of 30; 0 of 30`) | 5 | n8n#41883 (RateLimitsPublicController x2), dev n8n#41798 (VectorStoreConnectionTestService x3) |
| `no admitted call on a receiver`, the constructor's arguments never admitted | 1 | react#36253 (LegacySyntheticEvent.constructor) |
| a constructor unit proposed as `self.constructor(...)` | 1 proposed test | n8n#41883 (RateLimitsPublicController.constructor) |

In both "no admitted call" classes, the cause is a declared type the program cannot resolve. React's is a Flow global
(`Event$Init`) and an indexer Flow writes that TypeScript does not read (`{[string]: mixed}`). n8n's are package
types: express `Response`, `AuthenticatedRequest`, the API DTOs. `runNew` already admits lean's handle for such a type
as a stand-in (lane w9av: a case of the test alone, no fact). The receiver path judged the constructor's and the
member's arguments by the strict admission only.

## Rule 1: the receiver path admits a stand-in (`new-test-receiver-stand-in`)

`memberCall` judges the constructor's drawn arguments, and `memberCases` the member's own, as `runNew` judges the
unit's own. An argument whose declared type admits lean's handle only as a stand-in (declared.mjs `unresolvedHandle`)
is admitted. The receiver is built on it, and the case carries `standIn: true`. The tally counts it
(`tried.<kind>.standIn`), and the reason says `N of M draws admitted (K through a stand-in, ...)`. The test passes the
argument's input stub (lane w9al), as for a free function's stand-in (pair new_unit_test_inputs).

Measured: the six member units of the census's two "no admitted call" classes each now admit calls (react 16 of 30,
n8n#41883 3 of 30, n8n#41798 7 to 18 of 30). Every one of those calls then stops at a gate this lane does not own:

- n8n: the class's reach (a dynamic `import()`, decorators read at load: `@Body`, `@Query`, a DTO class passed to
  `@ApiResponse`), and service answers that are lean's handles;
- react: the platform's `Event` refuses a function as its `options`, and lean's handle is a callable proxy. Under an
  object-kind stand-in (tried and backed out: no end effect alone), `Event` reads `options.bubbles` and
  `options.composed`, which lean answers with handles a stub cannot state.

So rule 1 gains no proposed test on the measured units. Its code is `standInAdmits` and its two call sites in
`memberCall`/`memberCases`, plus the stand-in count in `receiverNote`. Dropping it would leave rule 2 standing, and
would take the pair's QuotaController.update and Notice.describe rows with it.

## Rule 2: a constructor unit's call is the construction (`new-test-constructor-unit`)

A unit `C.constructor` went through `memberCases` as a method does. A receiver was built, then `self.constructor(...)`
was called, which throws (a class called without `new`). The writer proposed that throw as the unit's test. Its
self-check passed, because the throw is real. On the shared head, members.ts `Meter.constructor` gets
`expect(() => self.constructor({ limit: 0, unit: "" })).toThrow("")`, and the hard set's n8n#41883
`RateLimitsPublicController.constructor` got the same shape.

Now a constructor unit is drawn on the constructed kind alone, with no receiver built first. The call is
`Reflect.construct(C, args)`, and the instance it builds is the case's receiver (`receiver.made`). Its own fields
after the call (`left`) are the outcome. The test is:

- `const self = new C(args);`
- then `expect(Object.keys(self).filter((k) => [keys].includes(k))).toEqual([keys])`: the order the constructor made
  its keys in, among the instance's keys. A base the repository's environment supplies (jsdom's `Event`) may add keys
  of its own that the sandbox's does not.
- then each printable field.

A throw is `expect(() => { new C(args); }).toThrow(msg)`, with no fields asserted. The mutant loop compares the same
key order and fields (`leftShown(x, ref)`), so a reordered pair of assignments (react's `swapped-effects` class) is
killed exactly when the test would fail on it. The constructor's arguments are the unit's own draws, judged with rule 1.

## What it does not do

- **An unexported class** (typescript-go AutoInsert, cline StdioMcpClient). No test can import it. Its builder is an
  exported function (`registerOnAutoInsertFeature`) that hands `() => new AutoInsert(...)` to another module, and the
  member is called only by the editor (`vscode.workspace.onDidChangeTextDocument`). The repository has no test of the
  extension, so there is no framework construction its tests show. The reason stays.
- **A stand-in's members.** A member read of a stand-in is answered with lean's handle, which the writer refuses when
  the unit holds it as a value. Deciding what an unread type's members are (an empty stub, a nested stand-in) is
  another lane's question (w9al, w9av).
- **A constructor with nothing to reach.** A parameter-property constructor (`constructor(private readonly s: S) {}`)
  lists no statement and plants no mutant. It gets a test of the key it makes, where the head proposed the
  `self.constructor` throw. The writer's bar for a unit with no statement is not this lane's.
