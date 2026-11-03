# Lane w9av: a new unit whose declared types admit none of lean's drawn inputs (result)

Start: lean 5d6fef8ef1. Branch `lane/w9av-admitted-inputs`.

## 1. The census, before any fix

The command (the same 8 dev PRs w9al ran; `--load-max 40` is the machine rule's load bar; the lean tree is a frozen
worktree of 7b9124b9fd, the start plus one added record field only):

    cd /root/runs/merge-da2/research/open-code-review/d3
    nice -n 15 python3 -I bench/new_unit_facts.py --lean <tree> --set dev --only n8n-io__n8n#42112,sveltejs__svelte#18881,mrdoob__three.js#34585,google-gemini__gemini-cli#26655,cline__cline#13827,n8n-io__n8n#42174,immich-app__immich#32498,facebook__react#36786 --jobs 2 --load-max 40 --out /root/da-bench/w9av/census-before --work /root/ramwork/w9av.work

The added field: the draw-phase coverage record of a unit with no closed call carries `params`, per declared
parameter: its type as written, how many refused inputs it answered yes / no / unknown, and the three commonest places
it did not answer yes (`exec/declared.mjs refusalAt`: the deepest path, the answer, the spec's kind there, its name,
`unresolved` for the checker's error type, what the value was there). The table reads it
(`/root/lanes/w9av-admitted-inputs/work/census_table.py`).

Log (verbatim):

```
[08:10:39] 8 PRs, lean 7b9124b9fd, jobs 2
[08:15:58] sveltejs__svelte#18881 ok: 12 units, 0 fact records, 79 s
[08:22:25] n8n-io__n8n#42112 ok: 61 units, 0 fact records, 466 s
[09:10:59] mrdoob__three.js#34585 ok: 18 units, 2 fact records, 720 s
[09:16:17] google-gemini__gemini-cli#26655 ok: 10 units, 0 fact records, 231 s
[09:33:37] cline__cline#13827 ok: 8 units, 0 fact records, 7 s
[09:33:51] immich-app__immich#32498 ok: 7 units, 0 fact records, 14 s
[09:33:58] facebook__react#36786 ok: 7 units, 0 fact records, 7 s
[09:34:13] n8n-io__n8n#42174 ok: 25 units, 0 fact records, 55 s
[09:34:13] done: {"ok": 8}
census census-before exit 0
```

The 28 units w9al counted are the same 28 here (the same names, `no drawn input is one the declared types say they
admit (30 of 30 ...)`).

| state of the NEW units (121) | units |
|---|---|
| admitted, every one reached the world | 65 |
| a closed call | 28 |
| no admitted input | 28 |

| cause (per parameter; a unit counts once per cause) | units | three examples (the parameters' declared types) |
|---|---|---|
| a type the program cannot resolve (a package type with no declarations in the checkout) | 28 | three.js#34585 `roughnessToMip` (maxLod: opaque; roughness: opaque; size: opaque)<br>n8n#42112 `AppAuthController.startSignIn` (req: Request; res: Response)<br>n8n#42112 `AppAuthController.completeSignIn` (req: Request; res: Response) |
| opaque past lean depth or budget | 4 | n8n#42112 `AppAuthService.authenticate` (req: AppRequest)<br>n8n#42112 `AppServingController.parseCookies` (req: AppRequest)<br>n8n#42112 `AppServingController.authenticate` (req: AppRequest) |
| an object type with no members lean reads (`object`, `{}`, an empty interface) | 1 | n8n#42112 `AppPublicationController.publish` (dto: PublishAppDto) |

Per unit (a unit counts once): 23 units have only the unresolved type; 4 (`AppRequest` of n8n#42112) also a field
lean cut at its depth limit (spec.mjs `depth > 5`), the deep leaf drawn as a fake; 1 (`AppPublicationController.publish`)
also `PublishAppDto`, a class whose members come from an unresolved base, so lean reads none. **No input is refused
because a drawn value is outside its declared type: every refusal is an `unknown`, a type lean cannot read.** The
unresolved types: express `Request`/`Response`/`NextFunction`, `@opentelemetry/*` `Span`, `Context`,
`ReadableSpan`, `Resource`, the `@microsoft/agents-*` types, three.js JSDoc `Node<float>` (`float` names no type)
and `Renderer` (no import in a JS file). The bench's checkout installs no package, so every package type is the
checker's error type; spec.mjs reads it `{ kind: 'opaque' }` (not `all`: `any`/`unknown` written by the author are
`all`, the error type is not), and `member` answers `unknown` for every value, lean's handle too.

## 2. The rules (largest cause first)

| rule | mechanism (`LEAN_BREAK`) | where | units it opens on the census |
|---|---|---|---|
| a declared type the program cannot resolve (the checker's error type) admits lean's handle as a stand-in | `w9av-unresolved` | `exec/spec.mjs` spec (the `unresolved` mark), `exec/declared.mjs` member / unresolvedHandle | 28 (all) |
| a stand-in is no fact: its closed call is a case of the test alone; it counts apart (`declaration.inputs.standIn`) and the draw record names it | `w9av-stand-in` | `exec/new-unit.mjs` runNew, standInText, declarationRecord; `exec/declared.mjs` member (`opts.standIn`) | the safety of the three rows above and below (section 4) |
| an object type lean reads no member of (cut at the depth/budget bound, or named with no members) admits lean's handle as a stand-in | `w9av-unread-type` | `exec/spec.mjs` cutSpec (the `cut` mark), `exec/declared.mjs` unresolvedHandle | 5 (also unresolved) |
| the depth bound cuts structure, never a leaf: a primitive or literal past it is read as itself | `w9av-cut-leaves` | `exec/spec.mjs` cutSpec | the `role` leaf of the 4 `AppRequest` units; a test on the fixture |
| the writer names an argument it cannot build: `an input the test cannot build` | (rides with the rules above: without them no such case is closed) | `exec/new-test.mjs` usableCase, WHY.input | 3 |

Design: `langs/ts/design/w9av-admitted-inputs.md`.

## 3. The census after the first form of the rules (same 8 PRs, same command, lean 948d4e9fec)

The first form admitted the handle as any other input (no stand-in). Section 4 says why it changed; section 5 is the
census of the final form.

Log (verbatim):

```
[09:38:15] 8 PRs, lean 948d4e9fec, jobs 2
[09:38:58] sveltejs__svelte#18881 ok: 12 units, 0 fact records, 43 s
[09:41:07] n8n-io__n8n#42112 ok: 61 units, 0 fact records, 172 s
[09:41:56] google-gemini__gemini-cli#26655 ok: 10 units, 0 fact records, 49 s
[09:42:04] cline__cline#13827 ok: 8 units, 0 fact records, 8 s
[09:43:04] n8n-io__n8n#42174 ok: 25 units, 0 fact records, 60 s
[09:43:18] immich-app__immich#32498 ok: 7 units, 0 fact records, 14 s
[09:43:25] facebook__react#36786 ok: 7 units, 0 fact records, 8 s
[09:49:23] mrdoob__three.js#34585 ok: 18 units, 2 fact records, 625 s
[09:49:23] done: {"ok": 8}
census census-after exit 0
```

| state of the NEW units (121) | units |
|---|---|
| admitted, every one reached the world | 90 |
| a closed call | 31 |

| cause (per parameter; a unit counts once per cause) | units | three examples (the parameters' declared types) |
|---|---|---|

(The cause table is empty: no NEW unit is left with no admitted input.)

Before → after, every row of the 8 PRs (`work/diff_census.py`): 148 rows; **120 unchanged** (same verdict, draw
state, test record, fact-record kinds); the 28 units change, and only those:

| the 28, after | units | the test record |
|---|---|---|
| admitted; every admitted input reached the world (the unit reads its argument: `req.headers`, `span.attributes`, ...) | 25 | unchanged (no closed call / the PR's test file reached the world / the file mocks a module) |
| admitted and closed: the unit never reads the handle (`withResource`, `SampledSpanProcessor.constructor`, `SampledParentSampler.constructor`) | 3 | `16 closed call(s), none a test can restate by value: 16 an input the test cannot build (an argument holds a handle lean drew for a type it cannot build)` |

No fact record (fault, shape, nan, ignored, unread) is added or lost on the 8 PRs: the 2 fact records are three.js's, before and after.

## 4. The regression sweep of the first form (lean 948d4e9fec), and the stand-in

`work/regress.sh` (each line verbatim; `nice -n 15`, pairs `--jobs 1`; the pairs: w9ac's list of 138 (every
`opaque_*` pair, the declared/draw family) plus `callee_fact`, `new_unit_test`, `omitted_args_returned`,
`new_unit_test_inputs`; `pattern_defaults` does not exist on this base, which has 444 pairs and none by that name):

```
new-unit-test exit 0 : new-unit-test: 17 checks, 0 failed
new-unit-test--break exit 0 : new-unit-test --break: 12 checks, 0 failed
w9k-new-code exit 0 : 0 FAIL lines
w9k-new-code --break exit 0 (1 wanted)
w9ab-world-calls exit 0 : 0 FAIL lines
w9ab-world-calls --break exit 0 (1 wanted)
w9ac-compare-literals exit 0 : 0 FAIL lines
w9ac-compare-literals --break exit 1 (1 wanted)
opaque-unit exit 0 : 0 FAIL lines
opaque-unit --break exit 1 (1 wanted)
pairs: 138 ALL PASS of 144
new_unit_fault secs 40.227556923 | TOTAL | 26 checks | 1 FAILED |
opaque_copied_argument secs 3.289549023 | TOTAL | 1 checks | 1 FAILED |
opaque_for_in secs 11.405794523 | TOTAL | 15 checks | 1 FAILED |
opaque_read_after_call secs 23.768362981 | TOTAL | 28 checks | 1 FAILED |
type_assertions secs 280.027243243 | TOTAL | 45 checks | 1 FAILED |
REGRESS-DONE
```

`w9k-new-code --break` and `w9ab-world-calls --break` exit 0 by their own convention: they print `every break
turns red` and `w9ab-world-calls --break: 3 checks, 0 failed` (their logs), exit 0 when every break is caught.
`opaque_copied_argument`, `opaque_for_in` and `opaque_read_after_call` are w9ac's three known lane-A failures,
the same rows. `type_assertions` (45 checks, 280 s under a load of about 40) passes when run again alone on the same
tree.

**`new_unit_fault` was a real regression.** Its case (g) `opaque(x: Missing): number { throw new Error("always") }`
expects no fault on a parameter whose type does not resolve. The first form admitted lean's handle as an input, and the
call threw without reading it, so a `new:fault` was claimed. The claim is unsafe in general: a test of the handle's
truth, type or identity runs no trap, so a closed call on the handle may branch otherwise than on any real value of
the type. The fix is the stand-in (4aa16bb636): the handle admits the call for the test writer only. The case is the
test's alone (as w9am's callback cases are), no fact rests on it, it counts apart, and the draw record keeps `no drawn
input is one the declared types say they admit (...)`, adding what the stand-ins did. On 4aa16bb636:

```
new_unit_fault: | TOTAL | 26 checks | ALL PASS |
new_unit_test_inputs: | TOTAL | 6 checks | ALL PASS |
```

## Functions touched (every change is inside these)

| file | function | change |
|---|---|---|
| `langs/ts/exec/declared.mjs` | `member` | a fake at the input side is 'yes' for `unresolvedHandle(spec)` when `opts.standIn` |
| | `unresolvedHandle` (new) | an opaque marked `unresolved` (break `w9av-unresolved`), or `cut` or named with no members (break `w9av-unread-type`) |
| | `refusalAt` (new) | the census: the deepest path where an input is not admitted |
| `langs/ts/exec/spec.mjs` | `spec` (inside `specOf`) | the error type is marked `unresolved` (not enumerable); the depth/budget bound calls `cutSpec` |
| | `cutSpec` (new) | a leaf past the bound is read as itself (break `w9av-cut-leaves`); a non-list object type is marked `cut` |
| `langs/ts/exec/new-unit.mjs` | `runNew` | the admission check: stand-in inputs (break `w9av-stand-in`), their counters, `case.standIn`, no fact; the draw record's `params` |
| | `refusedParams`, `refusedSummary`, `standInText` (new) | the draw record's census fields and stand-in text |
| | `declarationRecord` | `inputs.standIn` |
| `langs/ts/exec/new-test.mjs` | `usableCase`, `WHY` | an argument holding lean's handle: `an input the test cannot build` |
| `langs/ts/tests/break.mjs` | `MECHANISMS` | `w9av-unresolved`, `w9av-stand-in`, `w9av-unread-type`, `w9av-cut-leaves` |
| `langs/ts/tests/new-unit-test.mjs` | `checks` | one check per mechanism |
| new files | | `tests/fixtures/new-unit-test/admitted.ts`, `tests/pairs/new_unit_test_inputs/`, `design/w9av-admitted-inputs.md` |

`exec/gen.mjs`, `inputsFor` and `edgeInput` are unchanged. Lane B's draw changes only through the spec: a leaf
past the depth bound is drawn as its primitive (`cutSpec`). The `unresolved` and `cut` marks are not
enumerable, so the serialised spec and every other draw are as before.

## 5. The final form (lean 4aa16bb636): census after, regressions

### Census after (same 8 PRs, same command; the tree is a frozen worktree at 4aa16bb636)

```
[14:30:27] 8 PRs, lean 4aa16bb636, jobs 2
[14:31:17] sveltejs__svelte#18881 ok: 12 units, 0 fact records, 50 s
[14:33:40] n8n-io__n8n#42112 ok: 61 units, 0 fact records, 192 s
[14:35:07] google-gemini__gemini-cli#26655 ok: 10 units, 0 fact records, 87 s
[14:48:20] mrdoob__three.js#34585 ok: 18 units, 2 fact records, 963 s
[14:57:47] cline__cline#13827 ok: 8 units, 0 fact records, 11 s
[14:58:05] immich-app__immich#32498 ok: 7 units, 0 fact records, 18 s
[14:58:13] facebook__react#36786 ok: 7 units, 0 fact records, 8 s
[14:58:34] n8n-io__n8n#42174 ok: 25 units, 0 fact records, 74 s
[14:58:34] done: {"ok": 8}
census census-after exit 0
```

| state of the NEW units (119) | units |
|---|---|
| admitted, every one reached the world | 63 |
| a closed call | 28 |
| no admitted input; stand-in inputs (lean's handle for a type it cannot read), every one reached the world | 25 |
| no admitted input; stand-in inputs (lean's handle for a type it cannot read), some closed: a case of the test alone | 3 |

| cause (per parameter; a unit counts once per cause) | units | three examples (the parameters' declared types) |
|---|---|---|

(The cause table is empty: every unit with no admitted input now has stand-in inputs, and the table lists only units
with neither.)

Before → after, every row of the 8 PRs (`work/diff_census.py`: verdict, the draw state's first clause, the test
record, the fact-record kinds): 148 rows, **143 unchanged, 5 changed**:

- `withResource`, `SampledSpanProcessor.constructor` and `SampledParentSampler.constructor` (n8n#42174): the
  test record is now `16 closed call(s), none a test can restate by value: 16 an input the test cannot build (an
  argument holds a handle lean drew for a type it cannot build) (needs a stub)`. Before, it was `no closed call of
  the unit`.
- three.js#34585 `_getBlurMaterial` and `_getIntegrationMaterial`: `ASK`, `harness: the file's child passed its
  bound of 300 s` (one PMREMGenerator file each). Before, the same files took 234.5 s and under 200 s. This run's load
  was 90–104 (14:35–14:48), the before run's about 37–75, and the first form (948d4e9fec, the same spec change) finished
  both as NEW at load about 37. See the three.js rerun below.

The other 25 of the 28 keep their test record. Their draw record now names what the stand-ins asked. Two verbatim:

```
withResource: no drawn input is one the declared types say they admit (14 of 30: a parameter type lean reads as opaque, a type parameter, or a draw wider than the declaration); 16 admitted only through a stand-in, lean's handle for a type it cannot read (no fact rests on one): 16 closed, a case of the test alone, 0 reached the world
AppAuthService.isNavigation: no drawn input is one the declared types say they admit (14 of 30: ...); 16 admitted only through a stand-in, lean's handle for a type it cannot read (no fact rests on one): 0 closed, a case of the test alone, 16 reached the world: an import lean cannot follow: `isIP` (app-host.service.ts:36); an import lean cannot follow: `uuidv7` (app.repository.ts:91); get arg0.get
```

No fact record is added or lost: the 2 fact records are three.js's, before and after.

### Regressions (`work/regress.sh` on the frozen 4aa16bb636, verbatim)

```
new-unit-test exit 0 : new-unit-test: 18 checks, 0 failed
new-unit-test--break exit 0 : new-unit-test --break: 13 checks, 0 failed
w9k-new-code exit 0 : 0 FAIL lines
w9k-new-code --break exit 0 (1 wanted)
w9ab-world-calls exit 0 : 0 FAIL lines
w9ab-world-calls --break exit 0 (1 wanted)
w9ac-compare-literals exit 0 : 0 FAIL lines
w9ac-compare-literals --break exit 1 (1 wanted)
opaque-unit exit 0 : 0 FAIL lines
opaque-unit --break exit 1 (1 wanted)
pairs: 141 ALL PASS of 144
opaque_copied_argument secs 8.510806372 | TOTAL | 1 checks | 1 FAILED |
opaque_for_in secs 81.277966104 | TOTAL | 15 checks | 1 FAILED |
opaque_read_after_call secs 27.717428477 | TOTAL | 28 checks | 1 FAILED |
REGRESS-DONE
```

The named lines from `pairs.txt`:

```
new_unit_fault secs 1.119471126 | TOTAL | 26 checks | ALL PASS |
type_assertions secs 102.185281372 | TOTAL | 45 checks | ALL PASS |
callee_fact secs 54.840027043 | TOTAL | 7 checks | ALL PASS |
new_unit_test secs 7.794993479 | TOTAL | 2 checks | ALL PASS |
omitted_args_returned secs 2.818298630 | TOTAL | 2 checks | ALL PASS |
new_unit_test_inputs secs .588203368 | TOTAL | 6 checks | ALL PASS |
```

`w9k-new-code --break` and `w9ab-world-calls --break` exit 0 by their convention: their logs end with `every break
turns red` and `w9ab-world-calls --break: 3 checks, 0 failed`. The three failing pairs are w9ac's known lane-A rows
(`lane/w9ac-compare-literals-result.md`, failing identically on its base). The brief's "12 opaque pairs at their 2 known
failures" names no list I could find (w9ac found none either), so every `opaque_*` pair (77) is in this sweep. The
w9av checks under `--break`, verbatim (cut at 200 characters):

```
| w9av-unresolved | a parameter whose declared type the program cannot resolve admits lean's handle; the writer names the input it cannot build | RED (caught) | stand-in null of 12; no closed call of 
| w9av-stand-in | a stand-in is no fact: a call that throws without reading its unresolved argument claims no fault | RED (caught) | stand-in null, admitted 7, 1 new:fault; no draw record |
| w9av-cut-leaves | a primitive leaf past lean's depth bound is drawn and admitted as its primitive: the unit gets a test | RED (caught) | admitted 0 of 12, closed 0; no closed call of the unit: every
| w9av-unread-type | an object type lean reads no member of (an empty interface, a record past the depth bound) admits lean's handle | RED (caught) | stand-in null of 12; no closed call of the unit: e
```

## 6. The six new-code ids (`work/battery.sh`: the lead's `/root/runs/nut-battery.sh` command, this tree as `--lean`)

Measured at **6a78aac8be**, the first form of the rules (rule 1 admitted the handle as any other input, no stand-in),
`--jobs 2 --no-lock`, records `/root/da-bench/w9av/w9av-nut6-6a78aac8be-1`, output
`/root/da-bench/w9av/battery-6a78aac8be.out`:

```
nut6 exit 0: 6a78aac8be M rendered 0 of 6 (0.0 %), record 0 of 6, completed 5 of 6, wall 73.0 min in 4382 s
mrdoob__three.js#35267~m3 getPointShadowDepthFn DRAW: every admitted input reached the world (16 of 16): names document (utils.js:133); get arg4.logarithmicDepthBuffer; get arg2.sub; get arg4.reversedDepthBuffer
mrdoob__three.js#35267~m3 getPointShadowDepthFn TEST: no closed call of the unit: every drawn input reached the world or was not admitted by the declared types
cline__cline#13857~m1 mergePromptEvidence TEST: the unit mergePromptEvidence is not exported: the repository's runner cannot import it (needs a stub)
```

(`completed 5 of 6`: `cline__cline#13857~m2` stopped at its time budget under a load of about 100; its rows are recorded.)

**`getPointShadowDepthFn`**: before, `no closed call (no admitted input)`. Now it has inputs (16 of 30, lean's handle for
its five unresolved JSDoc parameters `Node<float>` and `Renderer`), and the named reason: every one reaches the world.
The unit reads its arguments (`renderer.logarithmicDepthBuffer`, `far.sub(near)`), and its module names `document`
(utils.js:133). No test: a value of those types needs three.js's node classes (a stub). The other five ids' 28 rows say
what they said on the lead's `nut6-f5d944bacc-1`: `no closed call` (reach refusals: `names fetch`, `names process`, a
package binding read without a trap) and `mergePromptEvidence` `not exported`.

At 4aa16bb636 (the stand-in), the only change for this unit is the draw record's wording: `no drawn input is one the
declared types say they admit (...); 16 admitted only through a stand-in ... 16 reached the world: names document ...`.
The test record is the same. The rerun at 4aa16bb636 (`work/final-chain.sh`, pid 394570, output
`/root/da-bench/w9av/battery-4aa16bb636.out`) and the three.js#34585 timeout recheck (`work/three-recheck.sh`, pid
338307, `/root/da-bench/w9av/three-recheck.log`) are queued, gated on a load under 40. The load stayed between 89 and
186 from 16:36 to 20:37, so neither has started. Both are mine, and `kill 394570 338307` stops them.
