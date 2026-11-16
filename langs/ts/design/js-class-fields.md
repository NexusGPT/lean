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

## The Flow exception (the 345 round on 7473da9882: react#36253~h1)

**What happened.** react's LegacySyntheticEvent.js (`@flow`) declares `_nativeEvent: {[string]: mixed};` and
`_propagationStopped: boolean;`, then assigns both in the constructor. The planted change swaps the two assignments. With
the switch off, lean's WITNESS was the instance's own-key order: the parent has `_nativeEvent, _propagationStopped` and
the candidate the reverse, with the values equal.

With every JavaScript file defining its fields, both keys existed in declaration order before the constructor ran, so
the swap changed nothing and the bug was lost (PASS-bounded).

**What the real program does.** The difference is real in it. A Flow file's toolchain strips a type-only field (an
annotation with no initializer): Babel's flow-strip-types removes it by default, and only `declare` fields stay
declarations when `allowDeclareFields` is on. So the built program has no such key until the constructor assigns it,
and the assignment order is the key order.

**Rule.** A JavaScript file defines its declared fields unless it is a Flow file. A file is a Flow file when its leading
comment names `@flow` or `@noflow`, or when a class of it declares a field by a type annotation alone, which plain
JavaScript cannot hold. A Flow file reads the project's mode, as before. A plain field (`_event;`) is still defined.

**Switch.** `LEAN_BREAK=js-class-fields-flow`: every JavaScript file defines its fields.

**Checks.** tests/js-class-fields.mjs now has 4 checks, red under that switch. After the change:
- react#36253~h1 is WITNESS again (out/r36253-on2.txt);
- typescript-go's Emitter still names `_callbacks` and `_event` (out/prunits-vkcf3430b-on.json).

**Tool knowledge this adds (for the ratchet).** This is knowledge of one dialect, Flow: its file marker (`@flow`,
`@noflow` in the leading comment) and its type-only field form (`name: T;`). The reason is that the semantics of a
Flow file's class field is its toolchain's, not the engine's: the field is stripped before any engine runs it. All of it
sits in one function, `flowFile` in common.mjs, which reads only those two signs. Nothing else in lean consults it for
class fields.
