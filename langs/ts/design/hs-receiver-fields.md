# hs-receiver-fields: a value that holds handles named below the read that answered it

Lane hs-receiver-fields, on 67b8310b39 (`lane/w9fn`). Pair `tests/pairs/new_unit_test_receiver_fields`, break row
`hs-receiver-fields`.

## The gap

A class member drawn on a plain object of its class's prototype (new-unit.mjs memberCall, kind `object`) has each field
it reads drawn by its declared type and entered as an answer `get this.<field>`. The test writer restates the receiver
as an input handle rooted at `this` (new-test.mjs inputsOf): a field read is its value, a field called is a mock.

A field whose type is partly a service is drawn as a value that *holds* lean's handles:

- a `Map<string, Connection>`: `{"$map": [["abc", {"$fake": "this.connections<v0>"}]]}`
- a typed context: `{"logger": {"$fake": "this.ctx.logger"}, "liveSessions": {"$map": [["k", {... {"$fake": "this.ctx.liveSessions<v0>.files<v1>"}]]}, ...}`
- a call's answer whose payload is one: `{"resolves": {"ok": true, "payload": {"$fake": "…client.command()#1.payload"}}}`

worldOf took the answer as a value, and `stubPrintable` refused it ("the world answered a value no test restates").
madeHandle (lane w9cs3 rule 2) and `holds` (lane w9ed) restate an answer that *is* one handle. An answer that *holds*
handles was refused. The case is refused, and the statements only such cases reach stay with the bar (w9et), so the
unit gets no test.

On cline#13857~m2 (`CloudSessionManager.send`), after w9eq's method stubs take `ensureConnection`'s reads, the one draw
that reaches lines 1366 to 1445 (50024) is refused on `get this.ctx` (a deep typed context holding handles). Its later
`client.command()#2` answer holds two more. The record was 10 of 72, below the bar.

## The rule

worldOf `heldHandles`: when an answer of a request on a handle the test restates (an input or receiver member, `get`
or `call`), or of a call on a surface the test stubs (module, global, host member, input; as madeHandle), holds handles
named below its own request path (`<path>.`, `<path><vK>`, `<path>[`, `<path>(`, `<path>#`), each of them is that
request's own. It becomes one more made handle and is restated as the literal of the reads the case made of it
(inputsOf: none gives `{}`). The answer is printed with it by name (`$input`). A held handle named otherwise (an
argument the unit stored, another request's handle) is still a value no test restates.

inputsOf: a made handle at a plain member path inside a member read as a value (`this.ctx.logger` inside `this.ctx`'s
value) belongs to that value and is printed in it by name. The inner-handle loop no longer grafts it as a member of the
outer literal (that graft threw `Cannot set properties of undefined` on cline).

The case then meets the gates it already had. It is re-observed on the literals (w9eb, surfaces `receiver` and
`answered-handle`), which keeps it only where the test's literal gives lean's outcome, and the self-check runs the test.
The rule is named by the shape of the value (handles held below the request that answered it), never by a file. It
covers receiver fields, input members and stubbed calls alike.

## The pair

`new_unit_test_receiver_fields` (candidateOnly): `Relay.send` loops over `this.connections` (a
`Map<string, Connection>`, each connection's `client` a service), calls `conn.client.command(...)`, and logs through
`this.ctx.logger` on a failed reply.

| state | result |
|---|---|
| base 67b8310b39 | FAIL: "completes 5 of 10 statements (missed: lines 21, 24, 25, 26, 29): below the bar" |
| rule | PASS: proposed test, 6 cases, 10 of 10, check 6/6, `connections: new Map([["abc", { client: input_this_connections_v2_client, open: true }], …])`, `ctx: { logger: input_this_ctx_logger, prefix: "0" }` |
| `LEAN_BREAK=hs-receiver-fields` | FAIL: below the bar, as on the base |

## Measured (by hand, check.mjs, `--n 30 --seed 1 --unit-seconds 120`)

| id | base 67b8310b39 | rule |
|---|---|---|
| cline#13857~m2 `CloudSessionManager.send` | 10 of 72, below the bar, no test | test proposed: 7 cases, 32 of 72, missed none, check 7/7, re-observed 7 dropped 0 |
| three.js#34734~h1 `writeBufferAligned` | 6 of 10, below the bar | 6 of 10 (outside this class: see below) |
| typescript-go#3436~h3 `AutoInsert.onDidChangeTextDocument` | by hand: proposed, 5 of 36 | the same (outside this class) |

The hour.py numbers are in the lane's final.md.

## Not this class

- three.js `writeBufferAligned`: the `array` parameter (JSDoc `TypedArray`, read as opaque) is drawn only as lean's
  stand-in handle. Its numeric members (`BYTES_PER_ELEMENT`, `byteOffset`) are handles coerced in arithmetic, so the
  test's literal (`{}`) takes another path. w9eb re-observation drops the 7 cases that reach lines 62 to 69 ("a
  stand-in's outcome"). The rule would draw a declared TypedArray as a real typed array.
- typescript-go `onDidChangeTextDocument`: the edit (line 67) is behind the false branch of
  `activeEditor?.document !== document`, an identity compare between a world handle and the argument's member. No draw
  takes it. That needs an identity meet (handle ← argument object), lane ez-below-bar point 4.
