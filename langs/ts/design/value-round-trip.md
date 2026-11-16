# A rendered value prints as itself or not at all (lane r3-roundtrip, 2026-11-16)

Code: `exec/fake.mjs` (render: renderBody, slotsKind, roundTrip), `exec/new-test.mjs` (toSource, kindSource, plainSource).
Test: `tests/value-round-trip.mjs` (with `--list` and `--break`). Switch: `LEAN_BREAK=value-round-trip` (and
value-kind-form, which it builds on).

## The property

A value lean renders (fake.mjs render) and the writer prints (new-test.mjs toSource) is one of two things:

- **exact**: the printed source, evaluated, is deep-strictly equal to the value (`util.isDeepStrictEqual`: prototypes,
  typed array kinds, Map and Set contents, -0, NaN), and it keeps the identities the value holds;
- **refused**: toSource throws, and no test states the value.

A third outcome, **lossy**, is a test that states another value than the code had. It is the fault this lane removes.
The test reads 56 kinds, each alone and inside an object field.

## Measured before the change (on 3eab7aca52 with the replay merged)

28 lossy readings, 14 kinds each alone and in a field:

- a built-in error class printed as an `Error` with a name field (TypeError, and an error the engine raised);
- a Buffer printed as a `Uint8Array`;
- a DataView, a boxed Number, String and Boolean, and a WeakMap, each printed as `{}` (the String box as `{ "0": "s" }`);
- a URL printed as `{ $url: ... }`;
- an object of no prototype printed as a literal;
- an own `__proto__` key that became the rendered object's prototype;
- a hole at the end of an array dropped (`[1, ]` has length 1);
- a regular expression's `lastIndex` dropped.

Typed arrays, ArrayBuffer, instances of a class the test imports, and program-built errors already round-tripped
through value-kind-form (m-tail-proof).

## One rule per family

- **Prototype.** An object of no prototype is restated as `Object.create(null)` with its fields. An own `__proto__` key
  is a field: render defines it, and the literal writes it as a computed key.
- **Internal slots.** An object whose tag is not Object's keeps its state where no key shows it. It is restated by its
  constructor where one call does: a box by its primitive, a DataView by its bytes, a URL by its href. Otherwise it has no
  source (a WeakMap, any other platform object without a rendering).
- **Subclass of a built-in kind.** A typed array whose class is not its tag's (a Buffer) is made by its own `from`. A
  built-in error is made by its own class. An error the engine raised has no message in its form, so it is its class
  alone: `expect.any(TypeError)` where the test asserts with expect, and no source otherwise.
- **Shape.** A trailing hole keeps its comma, and a regular expression keeps its `lastIndex`.

Refused, by rules already present: a cycle, an object reached twice (render's seen set names it `$cycle`), a function, a
unique symbol, and a value past the depth bound.

## Measured after

- `tests/value-round-trip.mjs`: all 112 readings are exact or refused.
- Under `--break`: 28 lossy.

## The stored written tests

`lossy-count.py` reads the `new:proposed-test` texts of a stored run's lean records.
tp-85fbc276ff-a-newcode-5repos-b17-full holds 1,623 distinct texts:

- 0 hold a definite signature of a lossy family: a built-in error as Error with a name, `$url`, or a trailing hole;
- 7 match the typed-array-as-index-object signature, all from one pull request (typescript-go#4712). They are lean's own
  draws of an object with a `buffer` field (an array with fields), not a typed array lost in printing;
- 19 state `{}` and 1 states `new Error("")`, which text alone cannot tell from a real empty object or a drawn error.

The families are rare in the stored tests. The rule removes the silent loss where they occur.

## Limits

- An object reached twice is refused, not shared. render's seen set is never emptied, and the writer renders each case
  without `share`.
- Other behavioural renderings (a Headers, a Response) are not restated here.
