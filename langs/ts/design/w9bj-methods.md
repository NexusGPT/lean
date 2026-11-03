# w9bj: a class member gets a test on a receiver a test builds

Lane w9bj, on the merged writer (design/w9bh-merge.md: drives, callbacks, world stubs, scripts, helpers through callers).

## The cause

lean's draws already call a class method: `pickUnit` (exec/run.mjs) calls it on a proxy receiver whose every field is a
fake typed by the class, and each field read is a request (`get this.<field>`). No test can make that object, so the
writer (exec/new-test.mjs `writeNewTest`) refused every member: `the unit C.m is a member (a class method or a
property): the runner cannot call it by name`. A helper whose only callers are members stopped at the member limit
(lane w9be `callersOf`): `called by C.m, a member the runner cannot call by name`. On the practice census that was 12
of the 23 unexported units w9be sent to their callers. On cline#13857, `mergePromptEvidence`'s one caller is
`CloudSessionManager.send`.

## The mechanisms (each behind a break; checks in tests/new-unit-test.mjs, fixtures/new-unit-test/members.ts, members-timer.ts, members-base.ts, helpers.ts)

1. **The receiver a test builds** (`new-test-receiver`; new-unit.mjs `memberCases`, `memberCall`, `constructorOf`,
   `classExport`, `hiddenMember`, `callerCases`, `runNew`; new-test.mjs `callersOf`, `throughCallers`, `receiverNote`,
   `writeNewTest`, `testText`, `handedBody`, `inputHandles`, `inputsOf`, `killsOf`, `calleeOf`, `callExpr`,
   `receiverLine`, `wroteLines`, `leftShown`, `receiverRecord`; gen.mjs `inputsFor` takes a path prefix; reach.mjs
   `ownOwners`; new-unit.mjs `unitWorld` takes `{ own }`).
   A member unit (and a member that calls a helper) is drawn on two receiver kinds, each over the unit's own draws:
   - **constructed**: the class's constructor (its own, or the nearest one its `extends` chain declares in the same
     file; `new C()` when none) is called on arguments drawn from its declared parameter types (`inputsFor(ctor, seed +
     7, i, env, 'ctor')`: seeded apart from the method's draw, its fakes rooted at `ctor<k>`), and only when its types
     admit them (declared.mjs `admitted`). The arguments are drawn and judged before the module is loaded, so a draw
     the constructor's types refuse costs no load (cline's CloudSessionManager and three.js's PointShadowNode refuse
     nearly every draw). Its requests of the world are entered as answers before the method's, so a
     constructor that reads a file is answered as a call is and the test stubs it (Template.fill: `vi.mock("node:fs")`,
     then `new Template(...)`). A draw whose constructor throws has no receiver and is counted. The case's static reach
     is the member's plus the constructor's own run (reach.mjs `ownOwners`: the constructor's `this` is carried out to
     every member of the class, and an `any`-typed value to every class of the file; what the holder of the instance
     later runs is the member's own reach, read on its own).
   - **object**: an object of the class's prototype (`Object.create(C.prototype)` behind a proxy) whose fields are drawn
     by their declared types as the call reads them (`env.member('this', field, spec.receiver)`, as pickUnit draws them),
     each read entered as an answer `get this.<field>`. The writer roots an input stub at `this` (lane w9al's input
     stubs): a field read is its value, a service field's calls are mocks. The test writes
     `const self = Object.assign(Object.create(C.prototype), input_this);`. A class holding a `#private` name refuses
     this kind (only an instance its constructor makes carries the brand).
   - **static**: called on the class (pickUnit's static path); no receiver.

   **When the object kind is drawn** (`new-test-receiver-need`). Only where the constructed kind leaves a need: it is
   refused, it admits no draw, a probed statement no constructed call completed, or the constructor's own reach asks
   the world where the member's does not (its cases would be refused). Otherwise `tried.object.skipped` says so. The
   first census at 7565c624d9 drew both kinds always. Two files then passed the census's 1800 s per-file wall
   (three.js PMREMGenerator.js 840 -> 1800 s, n8n app-auth.service.ts 909 -> 1800 s), and their rows were lost.
   **The wall.** All of a unit's receiver draws share one wall, `RECEIVER_MS` (30 s): every member caller and every kind
   together (new-unit.mjs `runNew` `receiverBudget`), as `KILL_MS` bounds the mutants. The constructed kind takes at
   most half of what is left when an object kind may follow. The stop is named in `tried.<kind>.budget` and in the
   reason. A wall per kind per caller (45 s, at 7708b07c2d) still let a helper with three or four member callers pass
   the census's 300 s bound for one unit (three.js `_getMaterial`, `_getIntegrationMaterial`). It also let a file of
   twelve member units pass the 1800 s file wall (n8n `app-auth.service.ts`). Under load a single draw can exceed the
   wall: the three.js object draw of `PointShadowNode.getShadowFilterFn` drives a returned TSL function. That unit is
   then stopped after one draw, where at 7565c624d9 (no wall) 47 of its calls reached the helper, all refused by the
   reach (`names document`).

   The constructed cases come first (index = draw), the object cases after (`RECEIVER_DRAWS` + draw). Case selection is
   unchanged (`selectCases`: each statement by its first case, then each killed mutant by its first killer), so an
   object case is kept only where no constructed case completes the statement or kills the mutant. Each case carries
   `receiver: { kind, class, args (constructed), fields (object) }`. When the member changes its receiver on some draw,
   every case also carries `left`, the receiver's own fields after the call; the test asserts the ones that print
   (`expect(self["used"]).toEqual(...)`) and the mutant loop compares the same ones (`leftShown`). A mutant replays the
   same draw on the same kind of receiver, built again on the mutant (`replay`, not enumerable). Each record gains
   `receiver: { kind, class, fields, kinds, asserted, tried }`. `tried` is what each kind drew.

   A member caller of a helper: `callersOf` now takes members into the reach. A member names the unit, a free holder in
   the reach, or another member of its class through `this.<prop>` (`C.<prop>` for a static). Its export is its class's
   (`classExport`). A member of an exported class is a caller; `drawCaller` sends it to `memberCases`. The test imports
   the class and calls `self.m(...)` on the receiver it builds. A TypeScript `private`/`protected` member is read by its
   key (`self["m"]`), which type-checks.
2. **The bar of a member** (`new-test-receiver-reach`; new-test.mjs `writeNewTest`, `readsAt`). The bar is every
   statement some receiver lets complete, as through callers. A statement no receiver completes is reported in
   `receiver.unreached` with the receiver fields it reads: in the statement and in each condition guarding it, up to
   the member's body. No value is guessed for them. Session.describe: `{ line: 52, reads: ["this.#token"] }`, a field
   only `open` sets. Under the break every statement is the bar again, and that test is below it.
3. **Static, getter, setter** (`new-test-static-and-getter`; new-test.mjs `calleeOf`, `callExpr`, `receiverLine`,
   `testText`; new-unit.mjs `memberCall`). A static member: `C.m(args)`, no receiver. A getter: `self.x`, read. A setter:
   `self.x = v;` (thrown: `expect(() => { self.x = v; }).toThrow(...)`), its outcome being the receiver fields it
   leaves. A getter or setter whose access hands out or is handed a function is refused (`WHY.accessor`). Under the
   break each is called as a method, and the self-check fails.
4. **The reason names what stopped it.** No case on any receiver: `the member C.m: no admitted call on a receiver a test
   builds; receivers: constructed: <why>; plain object: <why>`. Cases, but none a test restates: the usual reason, then
   `; receivers: ...` (members-timer.ts: `constructed: 24 of 24 draws admitted; plain object: Timer holds a private
   name (#) ...`, after the world reason `names performance`). Per kind: refused with why (an inherited constructor of
   another module, an abstract class, a non-public or bodiless constructor, a `#private` name), or draws admitted with
   the counts of constructor arguments not admitted and constructors that threw (with the first message). Through
   callers, a member that is no caller is named with what stops it: `called by Index.add (its class Index is not
   exported)`, `(a constructor)`, `(a member lean does not read as a unit ...)`. A member caller tried lists its
   receivers.

## What it does not do

- **A constructor from another module.** An inherited constructor is drawn only when the base is in the same file.
  Otherwise that kind is refused, named, and the object kind stands (Shelf extends a Store of members-base.ts).
- **A receiver lean's draws never make.** The object kind draws each field by its declared type, independently. A
  combination the constructor never produces may be drawn. That is why constructed cases come first.
- **The reach.** A member's static reach is unitWorld's (lane w9k). On a file read without types (`--no-project`) an
  `any`-typed value carries every class of the file, so a member's reach can name another class's world (the reason
  members-timer.ts is its own fixture). A reach refusal stays the world's reason: cline's `send` (`names process`).
  That is lane w9at's.
- **Excess properties.** A drawn object literal may hold keys its declared type does not (`{ extra: "extra", ... }`): the
  admission is structural, as for a free function's argument. A TypeScript test file type-checks such a literal as an
  excess property; the runner does not type-check.
