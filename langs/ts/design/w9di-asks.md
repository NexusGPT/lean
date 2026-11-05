# w9di: the hard mutants lean answered ASK, and the parent it could not load

## The census (hard-all-f2ddb887d4-daa34681e63c-1, lean f2ddb887d4; 11 ids)

| class | ids | ASK reason |
| --- | --- | --- |
| loader: module format of the file's extension | typescript-go#4030~h1 | `parent: load failed: generate.mts: Cannot use import statement outside a module` |
| loader: wrapper names in a module loaded as ESM | n8n#41805~h2, n8n#42216~h3 | `ASK(CommonJS wrapper): __filename / __dirname is not defined` |
| loader: missing generated output | gemini-cli#26338~h1, ~h2 | `ASK(missing generated output): Cannot find module '../../generated/git-commit.js'` |
| loader: undeclared external package | typescript-go#4642~h3 | `ASK(undeclared external package): Cannot find module ...` |
| theorem scope | cline#13974~h1, typescript-go#4185~h3 | `candidate defines functions that the scope does not list`; `prelude block ... differs` |
| budgets | Checkmate#3979~h2, n8n#42024~h3 | `more than 50 timers fired`; `spin-bound ... 120 s` |
| harness receiver | n8n#42766~h1 | `Method Set.prototype.values called on incompatible receiver` |

No ASK reason is a lint refusal (lane w9cu3's constructs): 0 handed over.
The loader class is the largest (6). The re-run of the 11 ids on the shared head cc324c1c28 (lane w9cs's world loader
landed after f2ddb887d4) is in the lane's result file, `lane/w9di-asks-result.md`.

## The mechanism: a file's extension does not choose the sandbox's emit (exec/run.mjs loadInner)

The sandbox (exec/run.mjs `sandbox`) loads every module of the package as CommonJS: TypeScript's `transpileModule`
with `module: CommonJS`, the result run inside the wrapper `(exports, require, module, __filename, __dirname, ...)`.
TypeScript chooses the emitted format by the file's extension first: a `.mts` file is emitted as ESM and a `.cts`
file as CommonJS, whatever `module` says. A `.mts` file therefore reached the wrapper with its `import` statements,
and its load failed: `Cannot use import statement outside a module`, the unit ASK (`parent: load failed`).

The rule: every file of the TypeScript and script family is emitted in the loader's own format, so the emit is named
as a `.ts` file (`.js`, `.mjs`, `.cjs` already were; `.mts` and `.cts` now are). What the format meant at run time is
the loader's existing rules: `import.meta.url` is the file's URL, a declared `__filename`/`__dirname` (the ESM idiom
`const __filename = fileURLToPath(import.meta.url)`) takes the wrapper's names under other names.

Pair `esm_extension_emit` (parent.mts / candidate.mts, a loop bound `<` to `<=`): WITNESS.
`LEAN_BREAK=w9di-format-emit`: the file's own extension names the emit again, the parent's load fails, ASK.

What the rule moves on the hard ids: typescript-go#4030~h1's load gets past the format. It then fails on the module's
own top level, which parses `metaModel.json`, a generated file the checkout does not hold, with a `MetaModel` shape
the load iterates. That is a typed world value at load, not this rule. The id stays ASK and is the next class's.

## The re-run on the shared head (cc324c1c28): what is still ASK, and why

| id | on head | lane B's reason on head |
| --- | --- | --- |
| n8n#41805~h2 | WITNESS | (lane w9cs's wrapper names) |
| typescript-go#4642~h3 | WITNESS | (lane w9cs's world loader) |
| cline#13974~h1 | PASS-bounded | no input completes line 256 |
| n8n#42216~h3 | ASK (lane B WITNESS) | `interface: parameter 2 default true became false; no adapter declared` |
| typescript-go#4185~h3 | ASK | `every one of the 30 inputs threw at a guard (first: Error: Invalid node handle: .)` |
| typescript-go#4030~h1 | ASK | `parent: load failed: Cannot use import statement outside a module` |
| gemini-cli#26338~h1, ~h2 | ASK | `parent: load failed: Cannot read properties of undefined (reading 'YOLO')` |
| Checkmate#3979~h2 | ASK | `input 2: parent budget: more than 50 timers fired` |
| n8n#42024~h3 | ASK | spin-bound 120 s |
| n8n#42766~h1 | ASK | `harness: pending: Method Set.prototype.values called on incompatible receiver #<Set>` |

## A changed default is behaviour, not interface (check.mjs defaultsOnly)

Lane A's theorem lists every way a caller sees the signature change (spec/theorem.py `sig_difference`) and withholds
the lemma. check.mjs then answered ASK "whatever lane B found". The reason given: the two sides take different inputs,
so a raw same-input difference would blame behaviour for an interface change. A difference whose every part is a
parameter's default (`parameter 2 default true became false`) does not change the inputs. An omitted argument is
`undefined` on both sides, and the default is what the unit does with it. So lane B's replayed same-input difference
answers it: WITNESS. A changed type, count, optionality, rest, receiver, return type or decorator stays ASK:interface,
and a part list theorem.py cut at 300 characters is not read as defaults only.

Pair `default_change_witness` (`loud = true` to `loud = false`): WITNESS. `LEAN_BREAK=w9di-default-behaviour`: ASK.

## A guard that looks text up in a string (exec/search.mjs meetReceiver)

`if (s.indexOf(".") === -1) throw` falls the same way on every drawn string that lacks the text, so no input gets past
the guard. The meet probes (design/w9bm-world-decided.md) held a lookup's receiver only as a collection (a Map, a Set,
an array, met by its argument). A string receiver met nothing, and a lookup with a start index (`indexOf(x, from)`,
`includes(x, from)`) was no meet site at all.

Now a lookup's receiver has its own probe (`state.mt`, run.mjs siteState.mt), so a `===` operand is never read as one.
A string receiver is held as text. The pair it records is the receiver and the receiver with the looked-up text
appended: one more occurrence at its end, capped at 256 characters. The search sets the leaf that held the receiver to
that (meetValues, MEET_TIER), so a guard that wants the text, or wants it again past the first occurrence, is met one
step at a time. Only the receiver's leaf takes it, as a collection lookup is met by its argument alone. A lookup with a
start index is a site; its arguments past the first are kept as written.

Pair `text_lookup_meet` (`indexOf("@")`, then `indexOf(".", at + 1)`; `parseInt` against `Number` on the empty
slice): WITNESS. `LEAN_BREAK=w9di-text-meet`: ASK, every input threw at a guard.
