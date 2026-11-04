# w9cl2-proposal-constraints: result

Branch `lane/w9cl2-proposal-constraints`. It started at 2af5634965 (w9cl's head) and merged the shared head twice: ba9f05c29a
(w9ca, w9cj), then 40164b6ec1 (w9cr). Both merges conflicted only in `tests/break.mjs`, and both sides were kept. The
measured head is 85305de3da: the mechanism c8de4079d3, the hooks 668505efa8, the design note 85305de3da. This file is
committed after the quick run, so the run's lean tree is that head.

## 1. Census

**Sources.**
- **quick**: the quick set's 27 sides. These are the JavaScript units of the base run's lean rows, with the parent
  sides' units from its PR records (`/root/da-bench/lead-quick/hour/quick-c8eb6a1eef-lead-1/cause/{instances,pr-records}/lean`).
  The trees are git-archived at each PR head under `/root/da-bench/w9cl2/work/co/`. A mutant's edit is applied to its
  file for its row.
  - The 9 mutant rows of three.js#35267 and Checkmate#3185~m3 carry an edit whose `was` text is not in the head file,
    so the parent side's text is read for them.
- **dev**: the 8 dev PRs. As in w9cl's census, only three.js#34585 has untyped-JS units (35). The tree is archived at
  8e96621232.
- **hard**: w9cl's 25 hard units (Checkmate#3288~h1, react#36859~h1, three.js#34309~h3, node#66154~h2). They are read
  from the hard checkouts at the PR heads (`/root/lanes/w9o-hard36/co/`, read only); h3's tree is my own archive.

**Method.** Each file is read with its project, as pr.mjs reads it: `loadProgram(file, {project: true})`, then
`specOf`. Lean 2af5634965 is compared with this branch. The admission column is w9cl's: 30 plain draws per unit, and a
unit counts when at least one admitted input is admitted by a type rather than by `any`.
- Script: `/root/da-bench/w9cl2/work/scripts/census.mjs`.
- Outputs: `census/{w9cl,head}.json`, the full per-parameter table `census/table.md` (Appendix A), and
  `scripts/table.py`.

| set | units | untyped params | proposed by w9cl | kept | rule 1: contract type replaces | rule 1: withdrawn | rule 2: withdrawn | units with an input admitted by a type (w9cl → head) | specOf ms summed (w9cl → head) |
|---|---|---|---|---|---|---|---|---|---|
| quick | 27 | 19 | 19 | 15 | 0 | 0 | 4 | 13 → 9 | 358 → 592 |
| dev | 35 | 64 | 53 | 46 | 0 | 1 | 6 | 25 → 21 | 827 → 2582 |
| hard | 25 | 48 | 37 | 36 | 0 | 0 | 1 | 13 → 12 | 512 → 4108 |
| all | 87 | 131 | 109 | 97 | 0 | 1 | 11 | 51 → 42 | 1697 → 7282 |

**Rule 1** (overriding or implementing method, typed slot, declaration file):
- 1 proposal sits on a position with a contract: PMREMNode.setup overrides Node.setup, which declares nothing for
  `builder`. It is withdrawn.
- No proposal sits on a typed contract in these sets.

**Rule 2** withdraws 11 proposals:

| TS code | count |
|---|---|
| TS2339 | 5 |
| TS2345 | 4 (one unit, Fn()#0@2 of three.js#35267, on 4 sides) |
| TS2740 | 2 |

**Admission.** Units with an input admitted by a type go from 51 to 42 (w9cl's own census counted 10 → 39 on 60 units,
without the projects).
- Every one of the 9 units that lost one has a withdrawn proposal.
- One unit gained one: three.js#34585 `_getMaterial`, which has no withdrawal. Its spec is byte-identical on both trees
  when read alone (`scripts/specdiff.mjs`), so the gain is an order effect inside the census process.

**Cost.** specOf goes from 1.7 s to 7.3 s summed over the 87 units: +64 ms per unit on average. The most is +1.2 s, on
node `readableStreamPipeTo`, a 4000-line file checked twice.

The withdrawals:

| set | id | unit | param | w9cl proposal | withdrawn by | the diagnostic or the contract |
|---|---|---|---|---|---|---|
| quick | mrdoob__three.js#35267 (and ~m1, ~m2, ~m3) | Fn()#0@2 | { depthTexture, bd3D, distance, shadow } | `{ depthTexture: { isCubeTextureNode: boolean; clone: () => unknown }; …` | rule 2 | TS2345: Argument of type '{ …; isCubeTextureNode: boolean; clone: … }' is not assignable to parameter of type 'CubeTexture / CubeTextureNode' |
| dev | mrdoob__three.js#34585 | RendererProxy.constructor | renderer | `{ extensions: unknown; getContext: () => unknown }` | rule 2 | TS2740: Type '{ …; extensions; getContext }' is missing the following properties from type 'RendererProxy' |
| dev | mrdoob__three.js#34585 | PMREMGenerator._fromTexture (×2 files) | texture | `{ mapping: unknown; image: { width: unknown; image: { width: unknown }…` | rule 2 | TS2339: Property 'width' does not exist on type '{ …; width; image: { … } }[]' (its uses conflict) |
| dev | mrdoob__three.js#34585 | PMREMGenerator._fromTexture (×2 files) | renderTarget | `WebGLCubeRenderTarget / null`, `CubeRenderTarget / null` | rule 2 | the same TS2339, which the remaining proposal still adds on the second check |
| dev | mrdoob__three.js#34585 | PMREMNode.setup | builder | `{ renderer: unknown; context: { getUV: … } }` | rule 1 | override of Node.setup (Node.js:708), which declares nothing |
| dev | mrdoob__three.js#34585 | WebGLRenderer.constructor | parameters | `{ canvas: { width: number; … } }` | rule 2 | TS2740: Type '{}' (the parameter's own default) is missing the following properties from the proposal |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsEmail | { isAdmin, HEADER_SX, … } | `{ …; isEmailPasswordSet: boolean; e… }` | rule 2 | TS2339: Property 'systemEmailHost' does not exist on type 'true / { … }' |

**h3's proposals are all kept**, and h3 stays WITNESS (section 3).

### Rule 3: the per-side lean wall, base c8eb6a1eef against 2af5634965 (the runs the brief names)

Every number below is read from the runs' own records (`cause/{instances,pr-records}/lean/<id>.json`: `wall_s`,
`cpu_s`, `stop.load`).

| side | base wall s | base CPU s | base load | 2af5634965 wall s | 2af5634965 CPU s | 2af5634965 load | wall x | CPU x |
|---|---|---|---|---|---|---|---|---|
| bluewave-labs__Checkmate#3185 | 30.4 | 27.3 | 43.2 | 51.3 | 28.8 | 126.4 | 1.69 | 1.05 |
| bluewave-labs__Checkmate#3185~m1 | 14.3 | 11.1 | 42.4 | 46.3 | 12.3 | 132.4 | 3.24 | 1.11 |
| bluewave-labs__Checkmate#3185~m2 | 13.8 | 11.2 | 44 | 40.5 | 12.7 | 130.3 | 2.93 | 1.13 |
| bluewave-labs__Checkmate#3185~m3 | 23.2 | 23.1 | 44.5 | 95.5 | 26.7 | 145.1 | 4.12 | 1.16 |
| bluewave-labs__Checkmate#3257 | 26.1 | 23.6 | 44.3 | 133.9 | 27.2 | 144.6 | 5.13 | 1.15 |
| bluewave-labs__Checkmate#3257~m1 | 14.3 | 13.0 | 44.5 | 42.1 | 13.7 | 112.8 | 2.94 | 1.05 |
| bluewave-labs__Checkmate#3257~m2 | 20.1 | 13.9 | 45.4 | 46.5 | 14.5 | 120.5 | 2.31 | 1.04 |
| bluewave-labs__Checkmate#3257~m3 | 43.1 | 22.7 | 53.6 | 123.2 | 27.1 | 149 | 2.86 | 1.19 |
| bluewave-labs__Checkmate#3718 | 24.7 | 32.5 | 26.4 | 92.2 | 43.6 | 130.6 | 3.73 | 1.34 |
| bluewave-labs__Checkmate#3718~c1 | 29.1 | 39.4 | 26.3 | 233.5 | 52.3 | 138.7 | 8.02 | 1.33 |
| bluewave-labs__Checkmate#3718~m1 | 25.4 | 33.9 | 28.9 | 69.8 | 42.6 | 125.6 | 2.75 | 1.26 |
| bluewave-labs__Checkmate#3718~m2 | 25.8 | 33.7 | 29.4 | 73.7 | 42.4 | 125.6 | 2.86 | 1.26 |
| bluewave-labs__Checkmate#3718~m3 | 41.3 | 36.3 | 40 | 211.4 | 47.2 | 143.5 | 5.12 | 1.30 |
| facebook__react#37104 | 261.4 | 278.7 | 35.2 | 1332.7 | 268.8 | 85.9 | 5.10 | 0.96 |
| facebook__react#37104~m1 | 205.8 | 231.1 | 36.4 | 668.3 | 217.8 | 79.8 | 3.25 | 0.94 |
| facebook__react#37104~m2 | 232.3 | 262.2 | 38.2 | 1041.5 | 219.5 | 87.9 | 4.48 | 0.84 |
| facebook__react#37104~m3 | 230.5 | 263.9 | 38.9 | 1210.1 | 216.0 | 89.5 | 5.25 | 0.82 |
| mrdoob__three.js#35012 | 195.2 | 221.5 | 42.1 | 625.6 | 230.5 | 63.7 | 3.20 | 1.04 |
| mrdoob__three.js#35012~m2 | 181.2 | 211.8 | 41.9 | 999.6 | 236.2 | 82.3 | 5.52 | 1.12 |
| mrdoob__three.js#35267 | 278.4 | 202.9 | 50.7 | 477.6 | 193.2 | 71 | 1.72 | 0.95 |
| mrdoob__three.js#35267~m1 | 291.6 | 210.1 | 54.3 | 475.3 | 194.9 | 71 | 1.63 | 0.93 |
| mrdoob__three.js#35267~m2 | 283.9 | 207.5 | 54.3 | 464.6 | 180.6 | 72.5 | 1.64 | 0.87 |
| mrdoob__three.js#35267~m3 | 290.3 | 218.0 | 62.1 | 469.7 | 179.9 | 72.5 | 1.62 | 0.83 |
| sveltejs__svelte#18661 | 56.2 | 70.7 | 39.8 | 247.3 | 81.0 | 144.8 | 4.40 | 1.15 |
| sveltejs__svelte#18661~m1 | 61.9 | 75.2 | 40.5 | 99.7 | 79.6 | 66.5 | 1.61 | 1.06 |
| sveltejs__svelte#18661~m2 | 60.6 | 71.3 | 40.2 | 313.9 | 83.8 | 87.1 | 5.18 | 1.18 |
| sveltejs__svelte#18661~m3 | 82.0 | 78.2 | 43.9 | 303.6 | 86.5 | 90.2 | 3.70 | 1.11 |

### What the 35012~m2 regression was

The brief's diagnosis does not hold.

**The TS2416 refusal is in the base run too.** The base run's row for 35012~m2 has the same `coverage:
refused:ts-strict` and the same TS2416 reason, word for word. Its lane B gave WITNESS, so the row's verdict was
WITNESS. The TS2416 comes from the file's own JSDoc: `@param {string} shaderStage` against the base class's
`"vertex" | "fragment" | "compute" | "any"`. w9cl proposes nothing for this unit, because all four parameters are
JSDoc-typed (`untypedParams` is empty). A proposal is never written into the file the ts-strict lint reads.

**The flip does not reproduce on the same tree.** Three runs on the same 35012~m2 repo
(`/root/da-bench/w9cl2/work/three`: base ca10fb69aa, head = 2403c767bd with the planted `!==`):
- pr.mjs run as `harness/instruments_lean.py` runs it (LC_ALL=C, LEAN_BUDGET_CLOCK=cpu, `--fresh`, n 30, dafny 30, the
  one unit; `scripts/runpr.sh`):
  ```
  base (c8eb6a1eef): GLSLNodeBuilder.getUniformFromNode WITNESS WITNESS refused:ts-strict   202.70 wall 180.76 user 27.28 sys
  w9cl (2af5634965): GLSLNodeBuilder.getUniformFromNode WITNESS WITNESS refused:ts-strict   202.89 wall 180.74 user 27.44 sys
  ```
- check.mjs, as the record's replay line runs it: both trees WITNESS, `85.28 wall` (base) and `85.60 wall` (w9cl).
- The checker's hard_check.check_one (section 3): WITNESS on both.

**The miss and the 1000 s were load.**
- That side ran at load 82.3 in the w9cl run against 41.9 in the base run. Its CPU was 236 s against 212 s (1.12x),
  while its wall was 1000 s against 181 s.
- Over all 27 sides: CPU 0.82x to 1.33x, wall 1.6x to 8x, load 66 to 149 against 26 to 62.
- Lane B's bounds are wall-clock: `ms` per input, and the unit's `UNIT_SECONDS`. At twice the load, lane B reached no
  witness inside them.
- So the cause of the slowdown is the machine's load during that run, not translation, not the proposal's
  computation, and not the union draw. The proposal's own cost is the specOf column above (+64 ms per unit).

The rules below are built anyway: they are the general constraint the brief asks for, whatever caused this side.

## 2. The mechanism

The design note is `langs/ts/design/w9cl2-proposal-constraints.md`. Code:
- `exec/proposed.mjs`:
  - `contractsOf` and `contractOf` (rule 1);
  - `withdrawnBy` (rule 2);
  - `typeText(…, written)`: the written form (open records, `any` leaves, functions of any arity, key-paired dictionaries).
- `exec/spec.mjs`: applies both rules before a proposal is used.
- `exec/new-unit.mjs`: the record carries `withdrawn` and `contract`. This is one line, the record line w9cl added;
  that file is not on my owned list.
- `exec/run.mjs` and `pr.mjs`: the two hooks (section 4).

**How the written check got faithful (measured on the census).** The first version wrote proposals as their display
text and compared strict diagnostics by message, and it withdrew 48 of 95 proposals, h3's among them. Each step below
brought the count down:
- `unknown` leaves written as `any` (what the spec admits): 30;
- the spec's own text instead of TypeScript's printing, open records, and an `any` initializer on every untyped
  parameter (JS arity): 19;
- dictionaries written with their key-paired values, diagnostics matched by code and place: 15;
- the comparison with noImplicitAny and strictNullChecks off: 9;
- a bound name attributed to its parameter.

Every withdrawal left is a contradiction with a type the program declares (the table above).

**Pair `proposal_constraints`** (`tests/pairs/proposal_constraints/`): (a) Label.put and Label.pad, (b) label,
(c) area, (d) shown.

Red on 2af5634965 (the pair folder copied into the worktree `/root/da-bench/w9cl2/work/w9cl`):
```
| pair | proposal_constraints | candidate.js Label.put NEW                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":7}
| pair | proposal_constraints | candidate.js Label.put records new:proposed-type | FAIL |             | {"missing":[{"kind":"new:proposed-type","param":"v","type":"string | number","from":["override"]}],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"}]}
| pair | proposal_constraints | candidate.js Label.pad NEW                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | proposal_constraints | candidate.js Label.pad records new:proposed-type | FAIL |             | {"missing":[{"kind":"new:proposed-type","param":"w","type":null,"proposed":"number","withdrawn":{"rule":"contract","from":["override"]}}],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"}]}
| pair | proposal_constraints | candidate.js label NEW                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | proposal_constraints | candidate.js label records new:proposed-type     | FAIL |             | {"missing":[{"kind":"new:proposed-type","param":"x","type":null,"proposed":"number","withdrawn":{"rule":"diagnostic","code":2339}}],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"}]}
| pair | proposal_constraints | candidate.js area NEW                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | proposal_constraints | candidate.js area records new:proposed-type      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"}]}
| pair | proposal_constraints | candidate.js shown NEW                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | proposal_constraints | candidate.js shown records new:proposed-type     | FAIL |             | {"missing":[{"kind":"new:proposed-type","param":"v","type":"string | number","from":["slot"]}],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"}]}
| TOTAL | 10 checks | 4 FAILED |
```
Green on the head (c8de4079d3, and again on 85305de3da after the merge of 40164b6ec1):
```
| pair | proposal_constraints | candidate.js Label.put NEW                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":11}
| pair | proposal_constraints | candidate.js Label.put records new:proposed-type | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:fault","input":10,"edge":"v"},{"kind":"new:proposed-test"}]}
| pair | proposal_constraints | candidate.js Label.pad NEW                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | proposal_constraints | candidate.js Label.pad records new:proposed-type | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:nan","input":0,"edge":"w"},...]}
| pair | proposal_constraints | candidate.js label NEW                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":2}
| pair | proposal_constraints | candidate.js label records new:proposed-type     | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:fault","input":0,"edge":"x"},{"kind":"new:fault","input":1,"edge":"x"},{"kind":"new:proposed-test"}]}
| pair | proposal_constraints | candidate.js area NEW                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | proposal_constraints | candidate.js area records new:proposed-type      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"}]}
| pair | proposal_constraints | candidate.js shown NEW                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | proposal_constraints | candidate.js shown records new:proposed-type     | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"}]}
| TOTAL | 10 checks | ALL PASS |
```
Label.put now has 11 faults, against 7 on 2af5634965. The base's type admits a number, and `v.trim()` throws on one.
That is a real fault of the override, reachable through the base's contract.

**Break rows** (each alone, `LEAN_BREAK=<row> node tests/run.mjs --pair proposal_constraints`):
```
LEAN_BREAK=w9cl2-contract:   Label.put records FAIL, Label.pad records FAIL, shown records FAIL | TOTAL | 10 checks | 3 FAILED |
LEAN_BREAK=w9cl2-diagnostic: label records FAIL                                                  | TOTAL | 10 checks | 1 FAILED |
```
`LEAN_BREAK=w9cl2-contract node tests/w9cl2-proposal-constraints.mjs` gives exit 1 (part `contract`), and
`LEAN_BREAK=w9cl2-diagnostic` gives exit 1 (part `diagnostic`).

**Checks on the head after merging 40164b6ec1** (85305de3da; JOBS=2, nice 15, heap 3 GB):
```
opaque-unit --break exit 1
w9cl-untyped-js exit 0 :: w9cl-untyped-js: 23 checks pass
w9cl2-proposal-constraints exit 0 :: w9cl2-proposal-constraints: 15 checks pass
new-unit-test exit 0 :: new-unit-test: 65 checks, 0 failed
w9ca-reading-store exit 0 :: w9ca-reading-store: 4 checks, 0 failed
w9bb-hard-ask exit 0 :: w9bb-hard-ask: 7 checks, 0 failed
w9bk-cpu-budget exit 0 :: w9bk-cpu-budget: 9 checks, 0 failed
w9bm-world-decided exit 0 :: w9bm-world-decided: 26 checks, 0 failed
w9bs-bounded-runs exit 0 :: w9bs-bounded-runs: 20 checks pass
w9cl-untyped-js --break exit 1
w9cl2-proposal-constraints --break exit 1
proposal_constraints | TOTAL | 10 checks | ALL PASS |
untyped_js_proposed | TOTAL | 10 checks | ALL PASS |
untyped_js_for_in | TOTAL | 2 checks | ALL PASS |
```

## 3. Measurements

**one.py.** This is a copy, `/root/da-bench/w9cl2/work/scripts/one.py`, of `/root/da-bench/w9bx/work/scripts/one.py`.
Its checkouts are gone, so the copy reads the instance from the hard set or the easy set and uses this lane's archived
tree at the PR head (the file hash matches `edit.file_sha256`). Its temporary files go under the work dir. The runs are
sequential, because `check_one` names its candidate file by the id alone. Two runs in parallel removed each other's
file; that first attempt is discarded.

| id | 2af5634965 | head 85305de3da |
|---|---|---|
| mrdoob__three.js#35012~m2 | WITNESS (lane B WITNESS), 57.8 s, search 6/6 reached by the draws | WITNESS (lane B WITNESS), 52.6 s, 6/6 |
| mrdoob__three.js#34309~h3 | WITNESS (lane B WITNESS), 8.5 s, 30/30 reached by the draws | WITNESS (lane B WITNESS), 9.5 s, 30/30 |

**The quick set:** run by `bash /root/runs/quick-branch.sh w9cl2 /root/lanes/w9cl2-proposal-constraints/tree 85305de3da664dab08751dcfdd33857c203f9b2a`
(queued by `/root/da-bench/w9cl2/work/scripts/queue-quick.sh` behind the lead's quick-w9cm run; LIFT set; start
12:32:11, disk 57 GB, memory 43 GB, load 78; end 13:19:07, exit 0). The script's lines, verbatim:
```
quick-w9cl2-85305de3da664dab08751dcfdd33857c203f9b2a-1 exit 0: 85305de3da M rendered 19 of 20 (95.0 %), record 17 of 20, completed 20 of 20, wall 46.9 min
- against quick-c8eb6a1eef-lead-1: comment set DIFFERS (24 of 27 instances equal; differ: mrdoob__three.js#35267, mrdoob__three.js#35267~m1, mrdoob__three.js#35267~m2); of the 3 that differ, 3 are timeout-class (a row timed out in either run: mrdoob__three.js#35267, mrdoob__three.js#35267~m1, mrdoob__three.js#35267~m2), 0 budget-class (lean stopped at its time budget in either run, the units it re
Raw: quick-w9cl2-85305de3da664dab08751dcfdd33857c203f9b2a-1 completed 20, record 17, rendered 19; quick-c8eb6a1eef-lead-1 completed 17, record 17, rendered 19. Outcome differs on the intersection: none.
```
- **The comment-set bar is met as "0 neither".** No real flip: the 3 differing instances are all timeout-class, and
  every one of them is a row that timed out in the base run (three.js#35267 parent, ~m1, ~m2) and completed on this
  head. This run completed 20 of 20 mutants against the base's 17. The determinism check (run a against b): 27 of 27
  byte-equal. 35012~m2 is back to a hit (rendered 19 of 20 as in the base run).
- **The 1.5x wall bar is NOT met on 2 sides:** Checkmate#3718 (1.65x) and Checkmate#3718~m1 (1.62x); ~m2 is at 1.50x.
  Their units are TypeScript (`useMonitorForm.ts`), where no proposal is made (`proposeParams` returns at once:
  `untypedParams` reads JavaScript files only).
  - **The shared head's own run gives the same walls.** The lead's run of 40164b6ec1 (quick-w9cr-40164b6ec1-1, the
    head this branch merged) has 40.1 s and 40.2 s on these two sides, at load 85 and 89. The lead's quick-w9cm run
    (also on 40164b6ec1) has 22.3 s and 23.2 s at load 30.
  - **A direct test:** pr.mjs over that PR (`/root/da-bench/w9cl2/work/cm3718`, merge base 1e2a4b4a84 → head
    9082cf0826, as the harness runs it), one tree after the other:
    ```
    40164b6ec1 (shared head): 81.96 wall 92.60 user 12.37 sys exit 0  load 52.46   15 rows, the same verdicts
    85305de3da (this head):  136.65 wall 93.65 user 12.01 sys exit 0  load 96.93   15 rows, the same verdicts
    ```
    The CPU is the same (1.01x); the wall follows the load.
  - **Sum over the 27 sides:** wall 3043 s (base) against 2962 s (head), CPU 2925 s against 3047 s (1.04x).

Per-side walls, base c8eb6a1eef against this head (from the runs' own records):

| side | base wall s | base CPU s | base load | head wall s | head CPU s | head load | wall x | CPU x | timeout row (base/head) |
|---|---|---|---|---|---|---|---|---|---|
| bluewave-labs__Checkmate#3185 | 30.4 | 27.3 | 43.2 | 24.8 | 29.0 | 48.2 | 0.82 | 1.06 | False/False |
| bluewave-labs__Checkmate#3185~m1 | 14.3 | 11.1 | 42.4 | 11.1 | 11.9 | 48.6 | 0.78 | 1.07 | False/False |
| bluewave-labs__Checkmate#3185~m2 | 13.8 | 11.2 | 44 | 10.8 | 12.2 | 48.2 | 0.78 | 1.09 | False/False |
| bluewave-labs__Checkmate#3185~m3 | 23.2 | 23.1 | 44.5 | 22.2 | 23.8 | 52 | 0.96 | 1.03 | False/False |
| bluewave-labs__Checkmate#3257 | 26.1 | 23.6 | 44.3 | 23.8 | 26.5 | 49.6 | 0.91 | 1.12 | False/False |
| bluewave-labs__Checkmate#3257~m1 | 14.3 | 13.0 | 44.5 | 8.4 | 8.4 | 48.4 | 0.59 | 0.65 | False/False |
| bluewave-labs__Checkmate#3257~m2 | 20.1 | 13.9 | 45.4 | 12.5 | 13.7 | 47.6 | 0.62 | 0.99 | False/False |
| bluewave-labs__Checkmate#3257~m3 | 43.1 | 22.7 | 53.6 | 20.3 | 22.4 | 48.2 | 0.47 | 0.99 | False/False |
| bluewave-labs__Checkmate#3718 | 24.7 | 32.5 | 26.4 | 40.7 | 40.2 | 58 | 1.65 | 1.24 | False/False |
| bluewave-labs__Checkmate#3718~c1 | 29.1 | 39.4 | 26.3 | 41.7 | 44.2 | 49.6 | 1.43 | 1.12 | False/False |
| bluewave-labs__Checkmate#3718~m1 | 25.4 | 33.9 | 28.9 | 41.1 | 40.4 | 56.8 | 1.62 | 1.19 | False/False |
| bluewave-labs__Checkmate#3718~m2 | 25.8 | 33.7 | 29.4 | 38.6 | 39.3 | 60.3 | 1.50 | 1.17 | False/False |
| bluewave-labs__Checkmate#3718~m3 | 41.3 | 36.3 | 40 | 41.6 | 38.5 | 59.4 | 1.01 | 1.06 | False/False |
| facebook__react#37104 | 261.4 | 278.7 | 35.2 | 269.0 | 278.1 | 71.1 | 1.03 | 1.00 | False/False |
| facebook__react#37104~m1 | 205.8 | 231.1 | 36.4 | 222.6 | 225.5 | 57.3 | 1.08 | 0.98 | False/False |
| facebook__react#37104~m2 | 232.3 | 262.2 | 38.2 | 255.1 | 261.9 | 70.4 | 1.10 | 1.00 | False/False |
| facebook__react#37104~m3 | 230.5 | 263.9 | 38.9 | 254.7 | 263.9 | 70.4 | 1.10 | 1.00 | False/False |
| mrdoob__three.js#35012 | 195.2 | 221.5 | 42.1 | 214.4 | 218.2 | 58 | 1.10 | 0.99 | False/False |
| mrdoob__three.js#35012~m2 | 181.2 | 211.8 | 41.9 | 192.5 | 209.7 | 64.4 | 1.06 | 0.99 | False/False |
| mrdoob__three.js#35267 | 278.4 | 202.9 | 50.7 | 233.7 | 237.9 | 51.3 | 0.84 | 1.17 | True/False |
| mrdoob__three.js#35267~m1 | 291.6 | 210.1 | 54.3 | 229.0 | 235.0 | 49.7 | 0.79 | 1.12 | True/False |
| mrdoob__three.js#35267~m2 | 283.9 | 207.5 | 54.3 | 230.5 | 235.0 | 51.3 | 0.81 | 1.13 | True/False |
| mrdoob__three.js#35267~m3 | 290.3 | 218.0 | 62.1 | 233.1 | 234.7 | 52.1 | 0.80 | 1.08 | False/False |
| sveltejs__svelte#18661 | 56.2 | 70.7 | 39.8 | 74.3 | 72.8 | 58.6 | 1.32 | 1.03 | False/False |
| sveltejs__svelte#18661~m1 | 61.9 | 75.2 | 40.5 | 71.6 | 76.1 | 52.7 | 1.16 | 1.01 | False/False |
| sveltejs__svelte#18661~m2 | 60.6 | 71.3 | 40.2 | 72.3 | 71.9 | 58.5 | 1.19 | 1.01 | False/False |
| sveltejs__svelte#18661~m3 | 82.0 | 78.2 | 43.9 | 71.2 | 75.6 | 54.4 | 0.87 | 0.97 | False/False |


## 4. The two hooks

Both are applied: after the merge of 40164b6ec1 both files merged cleanly (commit 668505efa8).
- `exec/run.mjs`: lane B's bound carries the proposals, kept or withdrawn (`bound.proposed`; `uses` dropped).
- `pr.mjs refusalRecords`: each one gives a row record, `{ check: 'new:proposed-type', kind: 'coverage', reason }`.
  The reason is `parameter v: proposed string | number (override)` or `parameter x: proposed number, withdrawn
  (diagnostic TS2339)`.

Checked through pr.mjs on a three-unit repo (`/root/da-bench/w9cl2/work/hookrepo`). The run's `.refusals.json`:
```
Label.put coverage parameter v: proposed string | number (override)
label coverage parameter x: proposed number, withdrawn (diagnostic TS2339)
area coverage parameter data: proposed { width: unknown; height: unknown } (property)
```

## Before / after

| | 2af5634965 | head |
|---|---|---|
| 35012~m2 through pr.mjs as the harness runs it | WITNESS, 202.9 s wall / 180.7 s user | (code path unchanged for this unit: no untyped parameter) |
| 35012~m2, one.py | WITNESS 57.8 s | WITNESS 52.6 s |
| 34309~h3, one.py | WITNESS 8.5 s | WITNESS 9.5 s |
| pair proposal_constraints (10 rows) | 4 FAIL | ALL PASS |
| census: proposals kept / rule 1 / rule 2 (of 109) | 109 / – / – | 97 / 1 / 11 |
| census: units with an input admitted by a type (87 units) | 51 | 42 (each of the 9 lost has a withdrawal) |
| census: specOf ms summed | 1697 | 7282 |
| quick set | 23/27 equal, 1 real flip (35012~m2), walls up to 8x at 2-5x load | comment set: 24/27 equal, 3 timeout-class (rows the base timed out), 0 real flips; 20 of 20 completed; walls within 1.5x on 25 of 27 sides, the two over (Checkmate#3718, ~m1) at equal CPU and the shared head's own wall |

## Appendix A: every untyped parameter of the census

The 2af5634965 proposal and what this branch does with it, and the specOf ms per unit on each tree. TextLink and
PasswordPanel rows of Checkmate#3185 read props parameters; "kept" means the proposal stands unchanged.

| set | id | unit | param | w9cl proposal | w9cl2 | spec ms w9cl | spec ms head |
|---|---|---|---|---|---|---|---|
| quick | bluewave-labs__Checkmate#3185~m1 | TextLink | { text, linkText, href,  | { text: unknown; linkText: unknown; href: unknown; state: un | kept | 14 | 35 |
| quick | bluewave-labs__Checkmate#3185~m2 | TextLink | { text, linkText, href,  | { text: unknown; linkText: unknown; href: unknown; state: un | kept | 3 | 18 |
| quick | mrdoob__three.js#35267~m1 | Fn()#0@2 | { depthTexture, bd3D, di | { depthTexture: { isCubeTextureNode: boolean; clone: () => u | withdrawn (diagnostic: TS2345) | 34 | 193 |
| quick | mrdoob__three.js#35267~m1 | Fn()#0@2 | builder | { renderer: { reversedDepthBuffer: boolean; logarithmicDepth | kept | 34 | 193 |
| quick | mrdoob__three.js#35267~m1 | Fn()#0@3 | { filterFn, depthTexture | { filterFn: (a0: unknown) => unknown; depthTexture: unknown; | kept | 9 | 60 |
| quick | mrdoob__three.js#35267~m1 | Fn()#0@3 | builder | { renderer: { reversedDepthBuffer: boolean; logarithmicDepth | kept | 9 | 60 |
| quick | mrdoob__three.js#35267~m2 | Fn()#0@2 | { depthTexture, bd3D, di | { depthTexture: { isCubeTextureNode: boolean; clone: () => u | withdrawn (diagnostic: TS2345) | 24 | 11 |
| quick | mrdoob__three.js#35267~m2 | Fn()#0@2 | builder | { renderer: { reversedDepthBuffer: boolean; logarithmicDepth | kept | 24 | 11 |
| quick | mrdoob__three.js#35267~m2 | Fn()#0@3 | { filterFn, depthTexture | { filterFn: (a0: unknown) => unknown; depthTexture: unknown; | kept | 10 | 7 |
| quick | mrdoob__three.js#35267~m2 | Fn()#0@3 | builder | { renderer: { reversedDepthBuffer: boolean; logarithmicDepth | kept | 10 | 7 |
| quick | mrdoob__three.js#35267~m3 | Fn()#0@2 | { depthTexture, bd3D, di | { depthTexture: { isCubeTextureNode: boolean; clone: () => u | withdrawn (diagnostic: TS2345) | 18 | 10 |
| quick | mrdoob__three.js#35267~m3 | Fn()#0@2 | builder | { renderer: { reversedDepthBuffer: boolean; logarithmicDepth | kept | 18 | 10 |
| quick | mrdoob__three.js#35267~m3 | Fn()#0@3 | { filterFn, depthTexture | { filterFn: (a0: unknown) => unknown; depthTexture: unknown; | kept | 10 | 7 |
| quick | mrdoob__three.js#35267~m3 | Fn()#0@3 | builder | { renderer: { reversedDepthBuffer: boolean; logarithmicDepth | kept | 10 | 7 |
| quick | bluewave-labs__Checkmate#3185 | TextLink | { text, linkText, href,  | { text: unknown; linkText: unknown; href: unknown; state: un | kept | 2 | 8 |
| quick | mrdoob__three.js#35267 | Fn()#0@2 | { depthTexture, bd3D, di | { depthTexture: { isCubeTextureNode: boolean; clone: () => u | withdrawn (diagnostic: TS2345) | 9 | 15 |
| quick | mrdoob__three.js#35267 | Fn()#0@2 | builder | { renderer: { reversedDepthBuffer: boolean; logarithmicDepth | kept | 9 | 15 |
| quick | mrdoob__three.js#35267 | Fn()#0@3 | { filterFn, depthTexture | { filterFn: (a0: unknown) => unknown; depthTexture: unknown; | kept | 6 | 10 |
| quick | mrdoob__three.js#35267 | Fn()#0@3 | builder | { renderer: { reversedDepthBuffer: boolean; logarithmicDepth | kept | 6 | 10 |
| dev | mrdoob__three.js#34585 | TextureParametersDialog.constructor | editor | { strings: unknown } | kept | 23 | 71 |
| dev | mrdoob__three.js#34585 | TextureParametersDialog.constructor | texture | { clone: () => unknown; mapping: unknown; wrapS: unknown; wr | kept | 23 | 71 |
| dev | mrdoob__three.js#34585 | createRawTexture | container | { vkFormat: number; typeSize: number; pixelWidth: number; pi | kept | 26 | 164 |
| dev | mrdoob__three.js#34585 | RendererProxy.constructor | renderer | { extensions: unknown; getContext: () => unknown } | withdrawn (diagnostic: TS2740) | 5 | 51 |
| dev | mrdoob__three.js#34585 | RendererProxy.setRenderTarget | renderTarget | { viewport: { z: unknown; w: unknown }; scissor: { z: unknow | kept | 8 | 39 |
| dev | mrdoob__three.js#34585 | RendererProxy.setRenderTarget | activeCubeFace | — | — (no proposal) | 8 | 39 |
| dev | mrdoob__three.js#34585 | RendererProxy.setRenderTarget | activeMipmapLevel | number | undefined | kept | 8 | 39 |
| dev | mrdoob__three.js#34585 | PMREMGenerator._setSize | cubeSize | number | kept | 27 | 89 |
| dev | mrdoob__three.js#34585 | PMREMGenerator._fromTexture | texture | { mapping: unknown; image: { width: unknown; image: { width: | withdrawn (diagnostic: TS2339) | 11 | 46 |
| dev | mrdoob__three.js#34585 | PMREMGenerator._fromTexture | renderTarget | WebGLCubeRenderTarget | null | withdrawn (diagnostic: TS2339) | 11 | 46 |
| dev | mrdoob__three.js#34585 | PMREMGenerator._compileMaterial | material | ShaderMaterial | kept | 6 | 60 |
| dev | mrdoob__three.js#34585 | PMREMGenerator._getSourceTarget | depthBuffer | boolean | undefined | kept | 5 | 40 |
| dev | mrdoob__three.js#34585 | PMREMGenerator._textureToCubemap | texture | { mapping: unknown; isRenderTargetTexture: boolean } | kept | 6 | 44 |
| dev | mrdoob__three.js#34585 | _createRenderTarget | size | number | kept | 5 | 41 |
| dev | mrdoob__three.js#34585 | _createRenderTarget | generateMipmaps | boolean | kept | 5 | 41 |
| dev | mrdoob__three.js#34585 | _createRenderTarget | depthBuffer | boolean | kept | 5 | 41 |
| dev | mrdoob__three.js#34585 | _getMaterial | name | string | kept | 10 | 45 |
| dev | mrdoob__three.js#34585 | _getMaterial | uniforms | { envMap: { value: null; }; roughness: { value: number; }; l | kept | 10 | 45 |
| dev | mrdoob__three.js#34585 | _getMaterial | fragmentShader | string | kept | 10 | 45 |
| dev | mrdoob__three.js#34585 | Fn()#0 | inputs | { roughness: { max: (a0: unknown) => unknown } } | kept | 1 | 18 |
| dev | mrdoob__three.js#34585 | PMREMNode.updateBefore | frame | { renderer: unknown } | kept | 35 | 68 |
| dev | mrdoob__three.js#34585 | PMREMNode.setup | builder | { renderer: unknown; context: { getUV: (a0: unknown, a1: unk | withdrawn (contract: override) | 5 | 19 |
| dev | mrdoob__three.js#34585 | WebGLCubeRenderTarget.constructor | options | — | — (no proposal) | 10 | 8 |
| dev | mrdoob__three.js#34585 | WebGLRenderer.constructor | parameters | { canvas: { width: number; height: number; getContext: (a0:  | withdrawn (diagnostic: TS2740) | 242 | 540 |
| dev | mrdoob__three.js#34585 | PMREMGenerator._setSize | cubeSize | number | kept | 19 | 109 |
| dev | mrdoob__three.js#34585 | PMREMGenerator._fromTexture | texture | { mapping: unknown; image: { width: unknown; image: { width: | withdrawn (diagnostic: TS2339) | 7 | 75 |
| dev | mrdoob__three.js#34585 | PMREMGenerator._fromTexture | renderTarget | CubeRenderTarget | null | withdrawn (diagnostic: TS2339) | 7 | 75 |
| dev | mrdoob__three.js#34585 | PMREMGenerator._compileMaterial | material | NodeMaterial | kept | 5 | 62 |
| dev | mrdoob__three.js#34585 | PMREMGenerator._getSourceTarget | depthBuffer | boolean | undefined | kept | 5 | 61 |
| dev | mrdoob__three.js#34585 | PMREMGenerator._textureToCubemap | texture | { mapping: unknown } | kept | 5 | 87 |
| dev | mrdoob__three.js#34585 | _createRenderTarget | size | number | kept | 5 | 67 |
| dev | mrdoob__three.js#34585 | _createRenderTarget | generateMipmaps | boolean | kept | 5 | 67 |
| dev | mrdoob__three.js#34585 | _createRenderTarget | depthBuffer | boolean | kept | 5 | 67 |
| dev | mrdoob__three.js#34585 | _getMaterial | type | string | kept | 8 | 63 |
| dev | mrdoob__three.js#34585 | _getMaterial | uniforms | { envMap: CubeTextureNode; sigma: UniformNode; } | { envMap: | kept | 8 | 63 |
| dev | mrdoob__three.js#34585 | _getMaterial | fragmentNode | void | TextureNode | kept | 8 | 63 |
| dev | mrdoob__three.js#34585 | WebGLBackground | renderer | { xr: { getEnvironmentBlendMode: () => unknown }; autoClear: | kept | 41 | 124 |
| dev | mrdoob__three.js#34585 | WebGLBackground | environments | — | — (no proposal) | 41 | 124 |
| dev | mrdoob__three.js#34585 | WebGLBackground | state | { buffers: { color: { setClear: (a0: unknown, a1: unknown, a | kept | 41 | 124 |
| dev | mrdoob__three.js#34585 | WebGLBackground | objects | { update: (a0: unknown) => unknown } | kept | 41 | 124 |
| dev | mrdoob__three.js#34585 | WebGLBackground | alpha | boolean | kept | 41 | 124 |
| dev | mrdoob__three.js#34585 | WebGLBackground | premultipliedAlpha | — | — (no proposal) | 41 | 124 |
| dev | mrdoob__three.js#34585 | WebGLEnvironments | renderer | — | — (no proposal) | 27 | 23 |
| dev | mrdoob__three.js#34585 | WebGLProgram | renderer | { getContext: () => unknown; debug: { checkShaderErrors: unk | kept | 60 | 114 |
| dev | mrdoob__three.js#34585 | WebGLProgram | cacheKey | — | — (no proposal) | 60 | 114 |
| dev | mrdoob__three.js#34585 | WebGLProgram | parameters | { defines: unknown; vertexShader: string; fragmentShader: un | kept | 60 | 114 |
| dev | mrdoob__three.js#34585 | WebGLProgram | bindingStates | { releaseStatesOfProgram: (a0: unknown) => unknown } | kept | 60 | 114 |
| dev | mrdoob__three.js#34585 | WebGLPrograms | renderer | { getRenderTarget: () => unknown; state: { buffers: { depth: | kept | 51 | 139 |
| dev | mrdoob__three.js#34585 | WebGLPrograms | environments | — | — (no proposal) | 51 | 139 |
| dev | mrdoob__three.js#34585 | WebGLPrograms | extensions | — | — (no proposal) | 51 | 139 |
| dev | mrdoob__three.js#34585 | WebGLPrograms | capabilities | { logarithmicDepthBuffer: unknown; precision: unknown; getMa | kept | 51 | 139 |
| dev | mrdoob__three.js#34585 | WebGLPrograms | bindingStates | — | — (no proposal) | 51 | 139 |
| dev | mrdoob__three.js#34585 | WebGLPrograms | clipping | { numPlanes: unknown; numIntersection: unknown } | kept | 51 | 139 |
| dev | mrdoob__three.js#34585 | WebGLTextures | _gl | { generateMipmap: (a0: unknown) => unknown; TEXTURE_CUBE_MAP | kept | 138 | 251 |
| dev | mrdoob__three.js#34585 | WebGLTextures | extensions | — | — (no proposal) | 138 | 251 |
| dev | mrdoob__three.js#34585 | WebGLTextures | state | { bindTexture: (a0: unknown, a1: unknown, a2: unknown) => un | kept | 138 | 251 |
| dev | mrdoob__three.js#34585 | WebGLTextures | properties | { remove: (a0: unknown) => unknown } | kept | 138 | 251 |
| dev | mrdoob__three.js#34585 | WebGLTextures | capabilities | { maxTextures: number; getMaxAnisotropy: () => unknown; maxT | kept | 138 | 251 |
| dev | mrdoob__three.js#34585 | WebGLTextures | utils | { convert: (a0: unknown, a1: unknown) => unknown } | kept | 138 | 251 |
| dev | mrdoob__three.js#34585 | WebGLTextures | info | { memory: { textures: unknown }; render: { frame: unknown }  | kept | 138 | 251 |
| dev | mrdoob__three.js#34585 | WebGLUniformsGroups | gl | { getParameter: (a0: unknown) => unknown; MAX_UNIFORM_BUFFER | kept | 13 | 50 |
| dev | mrdoob__three.js#34585 | WebGLUniformsGroups | info | { render: { frame: unknown } } | kept | 13 | 50 |
| dev | mrdoob__three.js#34585 | WebGLUniformsGroups | capabilities | — | — (no proposal) | 13 | 50 |
| dev | mrdoob__three.js#34585 | WebGLUniformsGroups | state | { uniformBlockBinding: (a0: unknown, a1: unknown) => unknown | kept | 13 | 50 |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsDemoMonitors | { isAdmin, HEADER_SX, is | { isAdmin: unknown; HEADER_SX: unknown; isLoading: unknown } | kept | 4 | 19 |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsEmail | {
	isAdmin,
	HEADER_SX,
 | { isAdmin: unknown; HEADER_SX: unknown; isEmailPasswordSet:  | withdrawn (diagnostic: TS2339) | 9 | 65 |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsDemoMonitors | { isAdmin, HEADER_SX, is | { isAdmin: unknown; HEADER_SX: unknown; isLoading: unknown } | kept | 5 | 26 |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsGlobalThresholds | {
	isAdmin,
	HEADING_SX, | { isAdmin: unknown; HEADING_SX: unknown; control: unknown; d | kept | 3 | 14 |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsPagespeed | {
	isAdmin,
	HEADING_SX, | { isAdmin: unknown; HEADING_SX: unknown; isApiKeySet: boolea | kept | 3 | 20 |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsStats | { isAdmin, HEADING_SX, e | { isAdmin: unknown; HEADING_SX: unknown; errors: unknown } | kept | 5 | 23 |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsTimeZone | { HEADING_SX } | { HEADING_SX: unknown } | kept | 2 | 71 |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsUI | { HEADING_SX } | { HEADING_SX: unknown } | kept | 4 | 37 |
| hard | bluewave-labs__Checkmate#3288~h1 | SettingsURL | { HEADING_SX, control, d | { HEADING_SX: unknown; control: unknown; defaults: { showURL | kept | 2 | 35 |
| hard | facebook__react#36859~h1 | processExperimental | buildDir | string | kept | 10 | 111 |
| hard | facebook__react#36859~h1 | processExperimental | version | — | — (no proposal) | 10 | 111 |
| hard | mrdoob__three.js#34309~h3 | USDAParser.parseText | text | string | kept | 16 | 80 |
| hard | mrdoob__three.js#34309~h3 | USDAParser._extractPrimData | data | Record<string, Record<string, string> | Record<string, unkno | kept | 51 | 64 |
| hard | mrdoob__three.js#34309~h3 | USDAParser._extractPrimData | path | string | kept | 51 | 64 |
| hard | mrdoob__three.js#34309~h3 | USDAParser._extractPrimData | primFields | { typeName: string; } | kept | 51 | 64 |
| hard | mrdoob__three.js#34309~h3 | USDAParser._extractPrimData | specsByPath | { '/': { specType: number; fields: { upAxis: any; defaultPri | kept | 51 | 64 |
| hard | mrdoob__three.js#34309~h3 | USDAParser._extractPrimData | SpecType | { Attribute: number; Prim: number; Relationship: number; } | kept | 51 | 64 |
| hard | mrdoob__three.js#34309~h3 | USDComposer._resolveAttributeValue | path | string | kept | 46 | 497 |
| hard | mrdoob__three.js#34309~h3 | USDComposer._resolveAttributeValue | visited | Set<any> | undefined | kept | 46 | 497 |
| hard | mrdoob__three.js#34309~h3 | USDComposer._collectAttributesFromPath | path | string | kept | 34 | 278 |
| hard | mrdoob__three.js#34309~h3 | USDComposer._collectAttributesFromPath | attrs | — | — (no proposal) | 34 | 278 |
| hard | mrdoob__three.js#34309~h3 | USDComposer._getMaterialBindingTarget | primPath | string | kept | 26 | 266 |
| hard | mrdoob__three.js#34309~h3 | USDComposer._getMaterialBindingSpec | primPath | string | kept | 27 | 227 |
| hard | mrdoob__three.js#34309~h3 | USDComposer._applyMaterialBinding | mesh | — | — (no proposal) | 45 | 296 |
| hard | mrdoob__three.js#34309~h3 | USDComposer._applyMaterialBinding | primPath | string | kept | 45 | 296 |
| hard | nodejs__node#66154~h2 | StepsReadRequest.constructor | chunkSteps | — | — (no proposal) | 15 | 12 |
| hard | nodejs__node#66154~h2 | StepsReadRequest.constructor | closeSteps | — | — (no proposal) | 15 | 12 |
| hard | nodejs__node#66154~h2 | StepsReadRequest.constructor | errorSteps | — | — (no proposal) | 15 | 12 |
| hard | nodejs__node#66154~h2 | readableStreamPipeTo | source | this | kept | 52 | 524 |
| hard | nodejs__node#66154~h2 | readableStreamPipeTo | dest | WritableStream | kept | 52 | 524 |
| hard | nodejs__node#66154~h2 | readableStreamPipeTo | preventClose | boolean | kept | 52 | 524 |
| hard | nodejs__node#66154~h2 | readableStreamPipeTo | preventAbort | boolean | kept | 52 | 524 |
| hard | nodejs__node#66154~h2 | readableStreamPipeTo | preventCancel | boolean | kept | 52 | 524 |
| hard | nodejs__node#66154~h2 | readableStreamPipeTo | signal | AbortSignal | undefined | kept | 52 | 524 |
| hard | nodejs__node#66154~h2 | readableStreamDefaultTee | stream | ReadableStream | kept | 26 | 284 |
| hard | nodejs__node#66154~h2 | readableStreamDefaultTee | cloneForBranch2 | — | — (no proposal) | 26 | 284 |
| hard | nodejs__node#66154~h2 | readableByteStreamTee | stream | ReadableStream | kept | 36 | 234 |
| hard | nodejs__node#66154~h2 | readableStreamBYOBReaderReadView | reader | this | kept | 25 | 222 |
| hard | nodejs__node#66154~h2 | readableStreamBYOBReaderReadView | view | ArrayBufferView<ArrayBufferLike> | kept | 25 | 222 |
| hard | nodejs__node#66154~h2 | readableStreamBYOBReaderReadView | options | { min?: number | undefined; } | kept | 25 | 222 |
| hard | nodejs__node#66154~h2 | readableStreamDefaultControllerPull | controller | ReadableStreamController | kept | 21 | 264 |
| hard | nodejs__node#66154~h2 | readableByteStreamControllerCallPullIfNeeded | controller | ReadableStreamController | kept | 31 | 232 |
| hard | nodejs__node#66154~h2 | initializeTransformStream | stream | this | kept | 14 | 207 |
| hard | nodejs__node#66154~h2 | initializeTransformStream | startPromise | PromiseWithResolvers<any> | undefined | kept | 14 | 207 |
| hard | nodejs__node#66154~h2 | initializeTransformStream | writableHighWaterMark | — | — (no proposal) | 14 | 207 |
| hard | nodejs__node#66154~h2 | initializeTransformStream | writableSizeAlgorithm | — | — (no proposal) | 14 | 207 |
| hard | nodejs__node#66154~h2 | initializeTransformStream | readableHighWaterMark | — | — (no proposal) | 14 | 207 |
| hard | nodejs__node#66154~h2 | initializeTransformStream | readableSizeAlgorithm | — | — (no proposal) | 14 | 207 |

## Appendix B: the checks after merging the shared head 8a0b7d9b6e (w9cm)

The shared head moved to 8a0b7d9b6e while the quick set ran. It merged cleanly (merge 23a12aba8e). The quick set above
is the run on 85305de3da; it was not rerun on this merge. The checks on 23a12aba8e (JOBS=2, nice 15, heap 3 GB):
```
opaque-unit --break exit 1
w9cl-untyped-js exit 0 :: w9cl-untyped-js: 23 checks pass
w9cl2-proposal-constraints exit 0 :: w9cl2-proposal-constraints: 15 checks pass
new-unit-test exit 0 :: new-unit-test: 65 checks, 0 failed
w9ca-reading-store exit 0 :: w9ca-reading-store: 4 checks, 0 failed
w9bb-hard-ask exit 0 :: w9bb-hard-ask: 7 checks, 0 failed
w9bk-cpu-budget exit 0 :: w9bk-cpu-budget: 9 checks, 0 failed
w9bm-world-decided exit 0 :: w9bm-world-decided: 26 checks, 0 failed
w9bs-bounded-runs exit 0 :: w9bs-bounded-runs: 20 checks pass
w9cm-read-after-call exit 0 :: ok   a literal handed to an outside call, then a push on an array of any values: translated
w9cl-untyped-js --break exit 1
w9cl2-proposal-constraints --break exit 1
proposal_constraints | TOTAL | 10 checks | ALL PASS |
untyped_js_proposed | TOTAL | 10 checks | ALL PASS |
untyped_js_for_in | TOTAL | 2 checks | ALL PASS |
```
