# w9bs: five hard bugs whose bounded runs saw no difference

## The defect

Five planted bugs of the hard set end PASS-bounded: lane B ran the mutated unit and saw no difference. The hard table
gives each a cause from the row's `coverage` column: an untyped JavaScript parameter (three.js#34309~h3), a `require`
the reach cannot resolve (n8n#41940~h1), read-after-call (n8n#41943~h2, n8n#42117~h3), a `var` outside the subset
(svelte#17728~h2).

**Those labels are lane A's refusals, not lane B's causes.** The `coverage` column says why the proof lane did not run.
It says nothing about the inputs lane B drew. The same labels sit on rows lane B turned into WITNESS in the same run:
svelte#18326 `var`, gemini#29612 read-after-call, react#36859 and node#66154 untyped-js, n8n#42677 global-read. So
the cause of each miss was read again from the unit, its lane B record (`bound.search.unreached`, the drawn domain, the
per-input operations) and a run of both versions on a separating input.

## The five, read from the units

| id | separating input (checked by running both versions) | why lane B did not draw or finish it | class |
|---|---|---|---|
| svelte#17728~h2 | `this` an element A; `event` with `composedPath()` = `[B]`, B ≠ A. The parent defines `event.currentTarget` (a getter) before the walk and deletes it in `finally`. The candidate only deletes | `handle_event_propagation` is a free JavaScript function that declares its receiver by JSDoc `@this {EventTarget}`. Lane B drew no receiver, so every input threw at `handler_element.ownerDocument`, before the gate, in both versions alike. With a receiver, two further gaps: the define on the world's event was not on the trace, and the walk up `assignedSlot \|\| parentNode \|\| host` through fakes never ended, so the full-world input stopped at the 400-character path budget and the unit was ASK | jsdoc-this; fake-define; fake-finite-depth (new, here) |
| three.js#34309~h3 | `data = {"float a.timeSamples": {"": 1}}`: `parseFloat("")` is NaN and skipped, `Number("")` is 0 and kept (also `"0x10"`: 0 against 16) | the frame key is a for-in key of a value held under a key that must match `ATTR_MATCH_REGEX` and end in `.timeSamples`. No drawn key matched the pattern, so lines 660–704 were never reached | for-in keys (w9bf `reach-for-in`, with w9aj's conversion texts on the key) |
| n8n#41940~h1 | none: equivalent | `timeout − elapsed` is truncated (parent) or floored (candidate). They agree on every t ≥ 0, on NaN and on ±Infinity. For t < 1 both are ≤ 0 and both throw the same `timeoutError(true)` | equivalent (no owner; PASS-bounded is the right verdict) |
| n8n#41943~h2 | `getConnectionTypes()` answers `['main','main']`; `nodeSuccessData[0] = [{json:{}, error:{…}, pairedItem:{item:0, input:NaN}}]`; `executionData.source = {main:[{previousNode:'P'}]}`. The parent's `NaN \|\| 0` reads `source.main[0]`, calls `$getPairedItem` and pushes the merged item. The candidate's `NaN ?? 0` reads `source.main[NaN]`, throws inside the try, logs, and pushes the bare item | first gate: `mainOutputTypes` is a world list filtered by `===` against a world module constant (`NodeConnectionTypes.Main`, a fake of `n8n-workflow`). A fresh fake element never equals another fake, so the loop never ran (0 of 20 targets reached). Behind it: a NaN `input`, the fallback family of w9aj, on a field read through a conditional alias | world answer compared with a world constant (w9bm world-decided), then the w9aj fallback value |
| n8n#42117~h3 | `folders = [{sourceFolderId:'a', parentFolderId:null, name:'n'}]`, `context = {projectId:'p', folderId:null, layoutConflictPolicy:'fail', folderConflictPolicy:'merge'}`, the world's `getFoldersByIds(['a'])` answering `[{id:'a', homeProject:{id:'p'}, parentFolderId:null, name:'n'}]`. The parent plans a `skip` item, the candidate plans none | the typed answer of a world lookup must hold the ids the unit handed it (`folder.id === sourceFolderId`) and a project id equal to an input field. A drawn string never equals another drawn string, so every folder took the first `continue` | join of a world answer with the input (w9bm world-decided) |

Verified separating inputs: svelte#17728 and three.js#34309 by lean's own runs (the WITNESS inputs below);
n8n#42117 and n8n#41943 by both versions run on the input above through a scratch loader (`--values` sets parameters
only, and these gates are world answers); n8n#41940 with `--values` drawing fractional elapsed times (no difference).

## The mechanisms built here

### jsdoc-this (exec/spec.mjs `specOf`)

A free function whose JSDoc declares its receiver (`@this {T}`) is JavaScript's form of a TypeScript function with a
`this: T` parameter. Lane B already draws that parameter as the first slot and calls the function with it as `this`
(run.mjs: `spec.thisParam ? f.call(args[0], …)`). Now the JSDoc form does the same. The receiver is drawn from T, as
slot 0, added after the readings that index the declared parameters (usage, the values file, error parameters, keyed
strings). A changed target's slot moves up by one. A method, a function with a TypeScript `this` parameter, and a
function with no `@this` keep their slots.

A free function that reads `this` and declares nothing is left as it was: `undefined` is a real receiver of a plain
call in strict code, and nothing says what else to draw.

### fake-define (exec/fake.mjs, the recording proxy's `defineProperty` trap)

The recording proxy recorded `set`, `delete` and `has` on a world object, but had no `defineProperty` trap. So
`Object.defineProperty(event, …)` reached the proxy's target silently. A dropped or changed define was no difference
on the trace, while a dropped `event.x = …` was. The trap records `define <path>` with the value, or
`accessor:get,set` for the accessors it installs, then defines as before.

### fake-finite-depth (exec/fake.mjs `answer`)

A fake answered an untyped member with another fake 55% of the time at any depth, and always on a full-world input.
A walk along the world's links (`n = n.parent || n.host`, a linked list, a visitor without a depth bound) never met
its end. It stopped at the 400-character path budget, a harness stop that ends the draws and makes the unit ASK. The
fake tree is already finite for lists (`listSize`: none past depth 8) and for callbacks (`CB_DEPTH`). Member answers
now follow the same rule: past `FAKE_DEPTH` (24) reads, or `FAKE_PATH` (300) characters, a member answer is `null`,
on every input. That is above any chain of reads a unit writes out, and below the budget. A world recipe's answer
(the world search) still wins, and answers above the depth are unchanged (checked in the harness test).

## Owners of the other classes

- **for-in keys: w9bf `reach-for-in`** (`exec/forin.mjs`, not merged; branch `lane/w9bf-reach-limits` 0541e99d3c). It
  closes three.js#34309 with no gap left. Lean alone on its tree gives WITNESS on input 62, where a drawn
  `…timeSamples` key holds the frame keys `""`, `"0x1A"`, `"-1.5"`. The merge needs care: w9bf's branch starts at
  6a6da6a63d, and its `spec.mjs` diff against 4b1d25a936 also drops w9al's `URL_STRINGS`.
- **world-decided: w9bm** (lane `w9bm-world-decided`, the hard table's five world-decided ids include 42117 and listed
  17728, which is not world-decided). The gaps, in w9ac/w9bm's terms:
  - a world read compared by `===` with another world value (a module constant of a faked package). The compared
    table (`exec/compared.mjs`) keys only literals; the answer to set is that same handle, as `ref:<path>` beside
    `lit:<json>` (n8n#41943, first gate);
  - a typed world answer that must hold values the unit handed to the call, or values of its own input. The answer is
    drawn from the unit's literal pool only, never from the strings of the input (n8n#42117).
- **the NaN behind n8n#41943's gate: w9aj** `fallback` family. Its usage reading must follow `pairedItemData =
  cond ? item.pairedItem[0] : item.pairedItem` to the typed `input` field. Not measurable until the first gate is
  passed.

## Pairs and checks

- `tests/pairs/jsdoc_this` (JavaScript sides; `tests/run.mjs` and `tests/lib-break.mjs` now read a `.js` pair after
  `.tsx` and `.ts`): `clip` (a concatenation reading the receiver swapped) WITNESS, PASS-bounded under `jsdoc-this`;
  `relay` (a define on the world's object dropped between a world call and a delete in `finally`) WITNESS,
  PASS-bounded under `fake-define`.
- `tests/pairs/world_walk` (JavaScript, so lane A refuses and the verdict is lane B's): `climb` walks the first object
  link of a world answer; the candidate caps the count at 8, a difference only a long walk shows. WITNESS; ASK under
  `fake-finite-depth` (input 4, a full-world input, at the path budget).
- `tests/w9bs-bounded-runs.mjs`: the receiver slot and its declared type, the trace of a define, the finite walk on six
  seeds and on a full-world input, shallow answers unchanged. `--break` fails all three parts; each name alone fails
  its own.

## Measured (lean alone, PR head checkouts, nice 15)

| id | 4b1d25a936 | this branch | owner's tree |
|---|---|---|---|
| svelte#17728~h2 | PASS-bounded (0 of 5 targets) | WITNESS (input 0, the define at line 232); PASS-bounded under `jsdoc-this` and under `fake-define`; WITNESS under `fake-finite-depth` | — |
| three.js#34309~h3 | PASS-bounded (18 of 30) | PASS-bounded (18 of 30) | w9bf 0541e99d3c: WITNESS (30 of 30); PASS-bounded under `reach-for-in` |
| n8n#41940~h1 | PASS-bounded | PASS-bounded (equivalent) | — |
| n8n#41943~h2 | PASS-bounded 2 of 5 runs, ASK (CPU bound) 3 of 5 | ASK (CPU bound) 5 of 5; the main draws identical | w9bm (not built) |
| n8n#42117~h3 | PASS-bounded (0 of 14) | PASS-bounded (0 of 14) | w9bm (not built) |

The full table, the validators and the regression are in `lane/w9bs-bounded-runs-result.md`.
