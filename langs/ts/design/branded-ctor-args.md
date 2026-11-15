# branded-ctor-args: a class with a private name gets its receiver from its own constructor, arguments drawn

## What was missing

A class whose chain declares a private name (`#x`) is nominal: `this.#x` throws on any object its constructor did not
make, so lane B's usual receiver (a proxy over the prototype) cannot stand for it (exec/spec.mjs `branded`). Lane B made
the receiver with the constructor only when the constructor took no argument; otherwise every method of the class asked
`private-brand: <Class> holds a private name, so its receiver is an instance its constructor makes, and the constructor
takes N argument(s) lane B does not draw`. The class programs (exec/programs.mjs) already construct such classes with
drawn arguments, so a difference could still show there; a method whose two sides agree had no draws at all and stayed
ASK.

Counted on cp1-a-full and cp1-b-full (lean c2bdde07bc, before batch 3): 13 files whose open pieces include this
sentence (node `lib/internal/vfs` and `test_runner`, svelte `internal/server/renderer.js` and
`internal/client/dom/blocks`, gemini-cli `acpSession.ts`, immich `maintenance-worker.service.ts`).

## The rule

For a branded class whose constructor takes arguments, exec/spec.mjs records each constructor parameter's declared type
(`branded.params`, as `constructed.params` for a constructed receiver), and exec/run.mjs `pickUnit` makes the receiver
with `Reflect.construct(Cls, args)`, each argument `env.typed('new:<Class>.arg<k>', ...)` while the world answers with
handles, under the constructor's own bound (`CONSTRUCT_MS`): the same arguments on both sides. A constructor that throws on
those arguments asks with its words, as before.

## Limits

- One receiver per input, made before the observation; a method whose behaviour depends on constructor arguments the
  world's handles cannot stand for (a number range, a string format) runs on handles.
- An untyped JavaScript parameter is a handle.

## Switch

`LEAN_BREAK=branded-ctor-args`: the unit asks, as before. Test: `tests/branded-ctor-args.mjs` (a class with two private
fields set from a config argument; the head reorders a sum: PASS-bounded with the switch on; ASK private-brand on
813a562474 and with `--break`).
