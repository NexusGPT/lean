# w9db-number-model: a signed zero and an integer past 2^53 read as Node reads them

Lane `w9db-number-model`, branch `lane/w9db-number-model`, from the shared head cc324c1c28.

## 1. The census (before any change)

### Known findings (`langs/ts/conformance/known-findings.json` at cc324c1c28)

| cause | entries | units | pairs |
|---|---|---|---|
| signed zero: Node -0, the model 0 | 87 | 87 | 42 |
| an integer past 2^53: the model is exact, Node rounds to binary64 | 3 | 3 | 2 (operands_arguments first, second; held_callee_args inc) |

### The last full run (`/root/runs/int3-conf/model.json`: 729 executable units, 98 disagree, 387 (input, side) rows, 4 causes)

| cause | rows | share of rows | units | share of disagreeing units |
|---|---|---|---|---|
| value | 222 | 57.4% | 10 | 10.2% |
| signed zero: Node -0, the model 0 | 160 | 41.3% | 84 | 85.7% |
| an integer past 2^53: the model is exact, Node rounds to binary64 | 4 | 1.0% | 3 | 3.1% |
| aliased arguments: one object at two places of the input | 1 | 0.3% | 1 | 1.0% |
| **the two classes together** | **164 of 387 (42.4%)** | | **87 of 98 (88.8%)** | |

Every signed-zero row is a -0 lane B drew, handed through unchanged (a parameter returned, a field kept, an element
passed on), and read back by the model as 0: the bridge entered -0 as the model's one zero
(`bridge.mjs into`: `big(BigInt(v))`, "-0 is the model's one zero"). The three past-2^53 units are exact sums
`a + b` at a = 1e9, b = 2^53 - 1 that two translator paths left exact:
- operands_arguments: `arguments[0] + b`. The faithful reading (translate/faithful.mjs) types `arguments[0]` as the
  checker's `any`, so it does not rewrite the sum; the translator reads `arguments[0]` as the parameter `a`, a number,
  and emits the exact `a + b`.
- held_callee_args inc: `v + by` in a callee read a second time at Any for a held argument. The faithful text
  `Math.__lean_add(v, by)` refuses the held `v` in its number slot (type-assertion), so the whole file falls back to
  the exact text. In the last run 3 files (31 units) fell back for this one reason: held_callee_args (both sides) and
  type_assertions parent (25 units).

### The wide hard set: deep-boundary and numeric-conversion (`hard-all-f2ddb887d4-daa34681e63c-1/ledger/ledger.md`)

The ledger holds 12 ids of each kind (24, not 20), 2 hits each. `hard-all-cc324c1c28-dac7578e2a57-1` has no ledger
yet (mutants.txt, pid, set.txt only).

| id | kind | the mutation | ledger cause |
|---|---|---|---|
| Checkmate#3185~h3 | deep-boundary | (instance failed: no record) | instance-failed/no-record |
| svelte#17728~h1 | deep-boundary | (instance failed: no record) | instance-failed/no-record |
| typescript-go#3436~h3 | deep-boundary | `rangeLength > 0` → `>= 0` | new-code/no-test |
| n8n#41883~h1 | deep-boundary | `conflicts.length > 0` → `>= 0` | new-code/no-test |
| cline#14501~h2 | deep-boundary | `Date.parse(..) <= Date.now()` → `<` | no-witness/pass-bounded |
| cline#15041~h3 | deep-boundary | `... < CONFIGURED_TTL_MS` → `<=` | no-witness/pass-bounded |
| react#37076~h3 | deep-boundary | `index >= 0` → `> 0` | no-witness/pass-bounded |
| three.js#35113~h2 | deep-boundary | `object.count > 1` → `>= 1` | no-witness/pass-bounded |
| cline#13974~h1 | deep-boundary | `keys(..).length > 0` → `>= 0` | no-witness/other-verdict (ASK) |
| gemini-cli#29612~h3 | deep-boundary | `stats.addedLines > 0` → `>= 0` | witness/edit-not-a-cause |
| cline#14879~h1 | deep-boundary | `trim().length > 0` → `>= 0` | hit |
| svelte#17674~h2 | deep-boundary | `args.length > 0` → `>= 0` | hit |
| Checkmate#3288~h1 | numeric-conversion | (instance failed: no record) | instance-failed/no-record |
| n8n#41890~h1 | numeric-conversion | (instance failed: no record) | instance-failed/no-record |
| three.js#34734~h1 | numeric-conversion | `Math.floor(start * B / 4)` → `Math.trunc` | new-code/no-test |
| n8n#41825~h3 | numeric-conversion | `Math.ceil(max(0, ms) / 1000)` → `Math.trunc` | new-code/no-test |
| three.js#34309~h3 | numeric-conversion | `parseFloat(frameKey)` → `Number(frameKey)` | no-witness/pass-bounded |
| n8n#41943~h2 | numeric-conversion | `input \|\| 0` → `input ?? 0` | no-witness/pass-bounded |
| node#66159~h2 | numeric-conversion | `(.. indexOf ..) \|\| -1` → `?? -1` | no-witness/pass-bounded |
| typescript-go#4185~h3 | numeric-conversion | `parseInt(s, 10)` → `Number(s)` | no-witness/other-verdict (ASK) |
| n8n#42766~h1 | numeric-conversion | `isNaN(t)` → `Number.isNaN(t)` | no-witness/other-verdict (ASK) |
| Checkmate#3304~h3 | numeric-conversion | `port \|\| 80` → `port ?? 80` | witness/edit-not-a-cause |
| gemini-cli#26565~h1 | numeric-conversion | `Number(pid)` → `parseFloat(pid)` | hit |
| immich#32498~h3 | numeric-conversion | `Number(key)` → `parseFloat(key)` | hit |

Which turn on a boundary value: every deep-boundary id turns on the integer boundary of a comparison (0 or 1 against
a length, an index, a count, a time difference); the numeric-conversion ids turn on a conversion (parseFloat, Number,
parseInt: "", "1e3", "0x10", " 7 "), on 0 or NaN through `||` against `??` (n8n#41943, node#66159, Checkmate#3304:
0 and NaN are falsy, `??` keeps them; node#66159's `-1` arm also turns on indexOf's 0), on NaN (n8n#42766: `isNaN`
coerces, `Number.isNaN` does not; a Date's time value is a number, so the two agree there), and on a negative
fraction (three.js#34734, n8n#41825: floor and trunc differ below 0, ceil and trunc for a positive fraction).
None turns on -0 or on 2^53 directly; the -0 reading touches `Math.trunc` of a value in (-1, 0) (three.js#34734:
`Math.trunc(-0.25) * 4` is -0 where `Math.floor` gives -4) and the 2^53 reading none.
