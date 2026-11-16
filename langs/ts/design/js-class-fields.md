# A JavaScript file's declared class fields are own keys (lane m-tail-proof)

**Problem.** A JavaScript class can declare its fields:

    class Emitter { _options; _event; _callbacks; constructor(o) { this._options = o; } }

The engine defines each declared field on the instance, holding undefined, so `new Emitter()` has three own keys.

lean compiles every file through TypeScript's emit:
- new-unit.mjs always used target ES2020, with no useDefineForClassFields;
- lane B's loader (run.mjs) used the project's TypeScript mode (common.mjs fileClassFieldsDefine).

Both drop a declaration that has no initializer, so lean's instance held `_options` alone. The runner ran the file as
written and saw `Emitter{ _options: undefined, …(2) }`. The written test's expectation missed two fields
(typescript-go#3430 AbstractMessageReader and AbstractMessageWriter). This is a fault of lean's reading of the program,
not of the writer.

**Rule.** fileClassFieldsDefine answers true for a JavaScript file (.js, .mjs, .cjs, .jsx): the engine's semantics. A
TypeScript file keeps its project's mode (an explicit useDefineForClassFields, else a target of ES2022 or later). The
new-unit loader now compiles with the file's mode, as lane B's loader does.

**Switch.** `LEAN_BREAK=js-class-fields`: the project's mode for JavaScript, and the old new-unit options.

**Test.** tests/js-class-fields.mjs: a JavaScript class with `_event; _callbacks;`. The written expectation of an
instance names both as undefined. The test is red under --break.
