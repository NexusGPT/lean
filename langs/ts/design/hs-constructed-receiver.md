# hs-constructed-receiver: a method that reads state only its constructor builds, and members the reads call

Lane hs-constructed-receiver, on 52f19d6f9e (lane hs-truth-keys). Pair `search_constructed_receiver`, break rows
`hs-constructed-receiver` and `hs-called-members`.

## The gap

Lane B calls a class method on a receiver that is an object of the class's prototype behind a proxy (run.mjs
`pickUnit`): every field is answered by the world (typed by the receiver's spec), and the constructor never runs. So
state that only the constructor builds is never there, on any input and on both sides alike:

- a module `let` that only the constructor, or a method it calls, assigns: three.js `WebGLTextureUtils` fills
  `wrappingToGL`, `filterToGL` and `compareToGL` in `_init()`, called from the constructor under
  `if ( initialized === false )`. `setTextureParameters` (a callee of `updateTexture`) indexes `wrappingToGL[...]`, so
  every run throws there (`Cannot read properties of undefined`), 50 of the 184 throws of three.js#35082~h3's run;
- a field the constructor alone assigns a value it builds itself (`this.cache = new Map()`, a TypeScript field
  initializer `private pending = new Map()`), which the world answers with a drawn value instead.

A second gap sits right behind the first. A value whose declared type gives no shape (an unresolved JSDoc type, `any`)
is shaped from what the unit reads (spec.mjs `shapeOpaque`, from usage.mjs): a record of the members read. A member
the reads call (usage.mjs `called`) was an opaque leaf there. An opaque leaf draws a handed input, a stand-in or a
special number, and it is optional (left out three times in ten). So `gl.texParameteri(...)` threw
`_o.texParameteri is not a function` on the world's account: 52 throws of three.js#35082~h3's run once the tables were
set.

## The rule

1. **The constructed state** (instances.mjs `constructedState`; spec.mjs `constructed`). This is read from the class's
   own text, by syntax only, and is the same for both versions:
   - The constructor's code is the constructor, the initializers of the instance fields, and the methods it calls as
     `this.m(...)`, transitively. A function nested in them runs later, so it is not part of it.
   - A binding: a module-level `let` or `var` that the constructor's code assigns and that no other function or
     top-level statement of the file assigns.
   - A field: `this.f = ...` (or a field initializer) in the constructor's code, which no other method assigns. Its
     value must read none of the assigning function's parameters or locals and no other field: `this.gl =
     backend.gl` and `const { getFallback } = parameters; this._getFallback = getFallback` are handed, not built.
   - The reads: the unit and the functions it calls (`this.m(...)` of the class and a top-level function of the file
     by name, transitively). Each read is a `this.f` read or a name read that is not one of the function's own
     declarations, and it must be one the function trips over when the value is absent: a member or element read
     of it, a call of it, or a for-of over it (derefs). A value only handed on as an argument flows on absent.

   The spec carries `constructed` only when the reads meet one of these. It holds the fields kept, the bindings, the
   reads, and the constructor's declared parameter specs.
2. **The constructed receiver** (run.mjs `constructedReceiver`).
   - Before the call, the class's own constructor runs on the side, on arguments drawn by its declared parameter
     types (`new:<class>.arg<k>`).
   - It runs as a module loads (`env.loading`: every world answer is a handle, drawn on the load seed). So it is the
     same construction on every input and on both sides, and what it asked of the world is cleared with the load.
   - Of the instance, only the fields the constructor alone builds are kept. Every other own field is deleted, so the
     world answers it as before. This covers a handed field, and a field another method assigns (three.js
     `WebGLBackend` sets `this.state = null` in the constructor and the real state in `init()`: constructing must not
     make `this.state` null on every input).
   - A constructor that throws, or passes its 2 s bound, leaves the plain receiver (`env.constructedRefusal`).
   - A branded class (a private name) is constructed already (spec.mjs `branded`) and is not touched.
3. **Called members** (spec.mjs `shapeOpaque`, `calledOnly`). An opaque value that the reads only call (it is not
   tested for truth, compared, `typeof`d, read for members or read as a string, number or list) is drawn as a
   function whose call the world answers. In a record the reads shape, such a member is present in every draw. A
   value the reads also test (`if (o.m) o.m()`) keeps its other draws beside the function option.

Each part is named by the shape it reads: a constructor-only assignment and its read, or a called-only member of a
shaped value. Neither uses a file, a repository or a unit name.

`LEAN_BREAK=hs-constructed-receiver` gives the plain receiver always. `LEAN_BREAK=hs-called-members` makes the called
member an optional opaque leaf, as before.

## The pair (`tests/pairs/search_constructed_receiver`)

`Encoder.emit(code, opts)` looks its code up in a module table `names` that only the constructor's `init()` fills
(`if (ready === false)`). It then calls ten members of a sink typed `Record<string, any>` that is handed to the
constructor. The candidate changes the return.

| state | lane B | `node tests/run.mjs --pair search_constructed_receiver` |
| --- | --- | --- |
| base 52f19d6f9e | PASS-bounded (every input throws at the lookup, both sides) | 1 of 3 failed |
| the rule | WITNESS | 3 checks, ALL PASS |
| `LEAN_BREAK=hs-constructed-receiver` | PASS-bounded | (the break check of the same run) |
| `LEAN_BREAK=hs-called-members` | PASS-bounded (a sink member absent or not callable on every input) | (the break check of the same run) |

Two first versions of the pair were not red under `hs-called-members`:
- With the sink typed `any`, the shaped union keeps a whole-handle option. A handle's members are answered callable at
  the call site (fake.mjs `calledHere`), and the world meet set `this.sink.kind`.
- A `Record<string, any>` sink has only the shaped record and a dictionary, so the called members come from the
  shaped draw alone.

## Measured

Edit alone (`measure/one.py`, n 30) on three.js#35082~h3:

| tree | lane B | search targets reached | the throws |
| --- | --- | --- | --- |
| 52f19d6f9e | PASS-bounded | 6 of 15 | 50 at `wrappingToGL[...]` |
| constructed receiver only | PASS-bounded | 6 of 15 | 52 at `_o.texParameteri is not a function` |
| both parts | **WITNESS** | 15 of 15 | none at either |

The WITNESS is the search's, from draw 20 with `colorSpace ""` and the fault on `texParameteri` taken back. The input
has `mipmaps: 'xxx'`, and the candidate's `<=` reads `mipmaps[3]` and throws at line 573. It is attributed to the hunk
at 549.

On three.js#34502~h2 it makes no change (2 of 13 targets, PASS-bounded): its stop is the input combination lane
hs-truth-keys names, and its `this.state` stays the world's. The bench numbers and the census are in the lane's
report.

## The bench records of 04d1e3b419, and the second commit

The lead stopped the run `only-hs-constructed-receiver-04d1e3b419-da08ee907c3f-1` before its ledger. Its finished
records, read at the lane-B level against w9ez:
- n8n#41943~h1 went from PASS-bounded to WITNESS.
- Two w9ez hits lost their lane-B witness: three.js#34610~h3 (`Renderer.init`, now PASS-bounded) and n8n#41951~h1
  (`AgentRuntime.maybeGenerateTitle`, now ASK callback-undriven).

The second commit corrects the reader in two places:
- A value read through a constructor local is handed. `config` and `getFallback` were kept as built.
- Only a dereferencing read counts. `Renderer.init` only passes `this.info` on as an argument.

With it, by hand (one.py on each instance's `commit`):
- n8n#41951~h1 is WITNESS again.
- three.js#35082~h3 stays WITNESS.
- three.js#34610~h3 is no longer constructed, but it stays ASK. The cause is the called-members part: `backend.init`,
  drawn as a function, resolves, and the real `init()` then builds the renderer's managers and never settles in the
  sandbox (input 0, "unsettled"). The base's witness (input 24) took the `catch` that `_getFallback` sits in, only
  because `init` was drawn as no function. Under `LEAN_BREAK=hs-called-members` it is WITNESS. That stays open (lane
  report §6).
