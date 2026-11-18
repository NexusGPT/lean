# decorator-receiver: the written stand-in answers nothing only to a class decorator's own call (lane m-merge-lean, 18 Nov)

**What failed.** A written test replaces a module with lean's handle (vi.mock / jest.mock, handleSource). Its call trap
answered `undefined` to any call whose first argument is a class: lean read every such call as a class decorator,
which must answer nothing so that the decorated class stays the class. A program's own member call handed a class is
not a decorator. Example: a container's `get(Service)` at load, `Container.get(GlobalConfig).endpoints.rest`. It got
`undefined`, and the runner's load threw "Cannot read properties of undefined (reading 'endpoints')". On the stored
records of the whole pass, 12 vitest checks fail this way in one repository (out/prop/standin2.txt on machine 1).

**Soundness: what lean's own world answers.** fake.mjs (the generic call, about lines 677-683): a call handed a real
function while the module loads still answers a callable fake. Lean's own loader replaces the decorate helper, so a
decorator's result can never replace the class. Lean's world therefore answers a handle to `Container.get(GlobalConfig)`.
The written handle answered `undefined`: the two disagreed. Only the writer changes; fake.mjs already answers a handle.

**The rule.** A decorate helper calls a decorator as a plain function with no receiver. TypeScript's __decorate does
`d(r)` and `d(target, key, desc)`, and the bundlers' and Babel's helpers and Reflect.decorate do the same. A call the
program makes on a member of the stand-in has the stand-in as its receiver. So a call whose one argument is a class
answers `undefined` only when it has no receiver (undefined, null or the global object); with a receiver it answers a
handle. The member-decorator shape (decorator-call-shape, 8447ec8909) keeps its answer, receiver or not.
LEAN_BREAK=decorator-receiver: any receiver, as before.

**Test.** tests/decorator-receiver.mjs (9 checks, red under the break: 3 fail). A container's get handed a class
answers a handle the load reads on. A class decorated by the helper, and a factory's decorator applied by the helper,
keep the class: decorate([d], T) === T. Its members stay as written. tests/decorator-call-shape.mjs still passes, and
still fails under its own break.
