# Lane w9co: a platform global the file reads is a world surface lean answers (result)

Start: the shared head c8eb6a1eef. Branch `lane/w9co-platform-globals`. No model in any path. The 44 AACR instances were
never read. Records and logs live under `/root/da-bench/w9co/work` only.

## 1. The census, before any change

The record sets:

- the 8 dev PRs: w9av's census `/root/da-bench/w9av/census-after-948d4e9fec`, lean 948d4e9fec;
- the easy set: `/root/da-bench/hour/s75-c509c4c9a9-da77b5b345b0-1/cause/instances/*/lean`, 75 records, lean c509c4c9a9;
- the hard set: `/root/da-bench/hour/hard-9168ebf6b2-da19c7c3d606-1/cause/instances/*/lean`, 32 records. Each record's
  own `lean.version` is **9873874f64**, which is before w9bb's event classes (87a9cb06e9), not 9168ebf6b2.

Script: `/root/da-bench/w9co/work/scripts/census.py` (units deduplicated by PR, file and unit).

| set | the failure | global | files | units | stopped by it alone | where |
|---|---|---|---|---|---|---|
| 8 dev PRs | reach stop `names G` | `document` (`document.createElementNS(...)`, three.js src/utils.js:133) | 2 | 14 | 6 | three.js#34585 PMREMGenerator.js (src/extras, src/renderers/common/extras) |
| 8 dev PRs | load `ASK(platform global)` | `Window` | 3 | 3 | 3 | svelte#18881 tests/runtime-runes/samples/*/_config.js (unit `html`) |
| 8 dev PRs | reach stop `names G` | `process` 5, `require` 5 | 3 | 10 | 0 | cline#13827, n8n#42112, n8n#42174: Node, not lib.dom |
| easy s75 | reach stop `names G` | `document` (utils.js:133) | 1 | 1 | 0 | three.js#35267 getPointShadowDepthFn |
| easy s75 | reach stop `names G` | `fetch` 13, `process` 15 | 4 | 28 | 0 | cline#13799, #13827, #13857: Node holds both |
| easy s75 | load `ASK(platform global)` | none | 0 | 0 | | |
| hard | load `ASK(platform global)` | `Event` | 1 | 7 | 7 | react#36253 LegacySyntheticEvent.js. **Already closed on c8eb6a1eef by w9bb** (below) |
| hard | load `ASK(platform global)` | `primordials` | 2 | 3 | 3 | node#66154 lib/internal/webstreams: a Node-internal binding no lib declares, outside this class |
| hard | reach stop `names G` | `process` | 4 | 5 | 0 | Node |

Also found:

- `Element is not defined` appears in two PR-added *test files* (immich#32498 AssetViewerNavBar.spec.ts, n8n#42117
  PromotionPreviewView.test.ts). It sits in the `callback-throw` record of the test's `beforeAll`, and both rows are
  WITNESS. No unit is refused for it.
- 22 rows of program units carry a class-only `ReferenceError` (an engine error is recorded by its class alone). All are
  WITNESS, so no verdict is lost to them. Script: `/root/da-bench/w9co/work/scripts/referr.py`.
- The run-time shape the census cannot see: a read of `document.title` throws on both sides, and the change behind it
  becomes **PASS-bounded** (a false PASS). Toy, on c8eb6a1eef: `document.title + s` against `s + document.title` gave
  PASS-bounded. No record of the three sets shows it, because the error is recorded by its class only.

**react#36253~h1** (the brief's case), measured with w9bx's runner (`/root/da-bench/w9co/work/scripts/one.py`, a copy
that also checks the PR out) on c8eb6a1eef:

    {"id": "facebook__react#36253~h1", "laneB": "WITNESS", ..., "reason": "", "seconds": 13.1, "verdict": "WITNESS"}

Its PR path on c8eb6a1eef (`pr.mjs --units packages/react-native-renderer/src/LegacySyntheticEvent.js::LegacySyntheticEvent.constructor --fresh`, LC_ALL=C):
`LegacySyntheticEvent.constructor NEW checked new file: no parent to compare with`. So the `Event is not defined` row
of the hard record is lean 9873874f64's, and w9bb's `platformEvents` (in c8eb6a1eef) already answers it. This lane does
not move that id. What the class still holds is the table above.

## 2. The mechanism

See design/w9co-platform-globals.md. The set is `lib.dom.d.ts`'s own (609 names: 590 classes, 19 host objects),
minus the names Node holds (they stay the sandbox's), the global object (`window`, `self`) and the Window's
primitive, handler and alias properties.

- `exec/fakes/web/platform.mjs` (new): a class becomes a real base class whose declared members are typed fakes on the
  instance's handle; a host object becomes `env.fake('global:<name>', spec)`, typed lazily by a checker over
  lib.dom.d.ts.
- `exec/fakes/web/index.mjs`: `GLOBAL_SETS = [platformGlobals, webGlobals]`. This is the sandbox's behavioural-global
  hook, so there is no edit to `exec/run.mjs` or `exec/fake.mjs` and no hunk for the lead.
- `exec/new-unit.mjs platformTrap`: a platform object named through a trap (member read, call, `new`, tag) is no reach
  stop.
- `conformance/fakes.mjs`: a `platform` protocol family against lib.dom.d.ts. Without it, the 607 new globals were
  `BAD: no protocol`.
- `tests/fixtures/new-unit-test/imports/packages/meter/src/main.ts`: `reach-resolve` asserted the reason
  `names document (main.ts:3)` from `document.title.length`, which is a trapped read and so no longer a stop. The
  fixture now holds `document` as a value on the same line, so the check still proves the source was read.

### Pairs, red on c8eb6a1eef then green (`tests/run.mjs --pair <name>`)

On c8eb6a1eef (worktree `/root/da-bench/w9co/work/base`, the same pair files):

    | pair | platform_reads | candidate.ts title WITNESS            | FAIL |             | {"verdict":"PASS-bounded"}
    | pair | platform_reads | candidate.ts titleLength PASS-bounded | PASS |             | {"verdict":"PASS-bounded",...}
    | pair | platform_reads | candidate.ts pathDepth WITNESS        | FAIL |             | {"verdict":"PASS-bounded"}
    | pair | platform_reads | candidate.ts browserOnly WITNESS      | FAIL |             | {"verdict":"PASS-bounded",...}
    | pair | platform_reads | candidate.ts isParser WITNESS         | FAIL |             | {"verdict":"PASS-bounded",...}
    | pair | platform_reads | candidate.ts onClient WITNESS         | PASS |             | {"verdict":"WITNESS"}
    | pair | platform_reads | candidate.ts aborted WITNESS          | PASS |             | {"verdict":"WITNESS"}
    | TOTAL | 7 checks | 4 FAILED |
    | pair | platform_extends | candidate.ts badge WITNESS      | FAIL |             | {"verdict":"ASK"}
    | pair | platform_extends | candidate.ts isBadge WITNESS    | FAIL |             | {"verdict":"ASK",...}
    | pair | platform_extends | candidate.ts mark WITNESS       | FAIL |             | {"verdict":"ASK"}
    | pair | platform_extends | candidate.ts label PASS-bounded | FAIL |             | {"verdict":"ASK"}
    | TOTAL | 4 checks | 4 FAILED |
    | pair | new_unit_platform | candidate.ts tileCount NEW                                         | PASS |  | {"verdict":"NEW","inputs":30,"faults":0}
    | pair | new_unit_platform | candidate.ts tileCount records new:proposed-test                   | FAIL |  | {"missing":[{"kind":"new:proposed-test",...}],...}
    | pair | new_unit_platform | candidate.ts hasDocument NEW                                       | PASS |  | {"verdict":"NEW","inputs":30,"faults":30}
    | pair | new_unit_platform | candidate.ts hasDocument records new:coverage no new:proposed-test | PASS |  | ...
    | TOTAL | 4 checks | 1 FAILED |

The brief named two shapes that were already green on c8eb6a1eef, and they are kept as guards rather than red pairs:

- `typeof window !== 'undefined'` (`onClient`): `window` is the sandbox's global object (exec/bridge.mjs);
- `new AbortController()` / `.signal` (`aborted`): Node's class, through the web fake.

The red shape for a presence guard is `typeof document` (`browserOnly`).

On the lane head:

    | TOTAL | 7 checks | ALL PASS |     (platform_reads)
    | TOTAL | 4 checks | ALL PASS |     (platform_extends)
    | TOTAL | 4 checks | ALL PASS |     (new_unit_platform; tileCount: test proposed, 3 passed, 0 failed, 0 world)

### Breaks

    node tests/w9co-platform-globals.mjs
    | w9co-platform-globals | ... | green | PASS | set: 609 names (...); badge WITNESS; title WITNESS (the read of global:document.title on its witness); titleLength PASS-bounded |
    | w9co-platform-reach | ... | green | PASS | tileCount NEW: test proposed, 3 passed, 0 failed, 0 world; hasDocument: the stop kept |
    w9co: 2 checks, 0 failed
    node tests/w9co-platform-globals.mjs --break
    | w9co-platform-globals | ... | LEAN_BREAK=w9co-platform-globals: red | PASS | ...; badge ASK; title PASS-bounded; titleLength PASS-bounded |
    | w9co-platform-reach | ... | LEAN_BREAK=w9co-platform-reach: red | PASS | tileCount NEW: no test: ... names document (dom.ts:4); hasDocument: the stop kept |
    w9co: 2 checks under their breaks, 0 failed
    node tests/lib-break.mjs --pair platform_reads --jobs 2      lib-break: 4 rows, 0 failed (each WITNESS -> PASS-bounded)
    node tests/lib-break.mjs --pair platform_extends --jobs 2    lib-break: 3 rows, 0 failed (each WITNESS -> ASK)

### The required checks on the lane head (6f19228946)

    node tests/opaque-unit.mjs --break        exit 1
    node tests/new-unit-test.mjs              new-unit-test: 65 checks, 0 failed   (reach-builtins PASS, reach-resolve PASS)
    node tests/w9bb-hard-ask.mjs              w9bb-hard-ask: 7 checks, 0 failed
    node tests/w9bk-cpu-budget.mjs            w9bk-cpu-budget: 9 checks, 0 failed
    node tests/w9bm-world-decided.mjs         w9bm-world-decided: 26 checks, 0 failed
    node tests/w9bs-bounded-runs.mjs          w9bs-bounded-runs: 20 checks pass
    node conformance/fakes.mjs                | FAKE-CONFORMANCE TOTAL | 642 fake(s) under exec/fakes, 642 pass | 12 of 12 good fixtures pass | 3 of 3 wrong fixtures refused | 2008 clauses, 29354 checks | seed 1 | ALL PASS |
      (c8eb6a1eef: 35 fake(s), 35 pass; --break exits 1 with 3 BAD on both trees, as designed)
    node exec/fakes/web/web.test.mjs, node exec/bridge.test.mjs    exit 0

## 3. Measurements

### react#36253~h1 (w9bx's runner, run alternately under load average 73)

| lean | verdict | laneB | seconds |
|---|---|---|---|
| c8eb6a1eef | WITNESS | WITNESS | 13.1, 11.3, 8.6 |
| 6f19228946 (head) | WITNESS | WITNESS | 35.2 (load), 11.2, 8.2 |

No change, as expected: w9bb closed it before this lane.

### The census after: the two PRs of the 8 dev PRs the class holds

The command, on c8eb6a1eef (`/root/da-bench/w9co/work/base`) and on the lane head (f7b2aa31b4: 6f19228946 plus the
result file), per tree (`/root/da-bench/w9co/work/scripts/census-run.sh`):

    cd /root/runs/truth-main/research/open-code-review/d3
    NODE_OPTIONS=--max-old-space-size=3072 nice -n 15 python3 -I bench/new_unit_facts.py --lean <tree> --set dev --only 'mrdoob__three.js#34585,sveltejs__svelte#18881' --jobs 2 --load-max 120 --out /root/da-bench/w9co/work/census-<base|head> --work /root/da-bench/w9co/work/census-work-<base|head>

Log (verbatim; the first two attempts were refused by GitHub's lazy blob fetch, `could not read Username`, and were
removed and run again):

    [08:07:24] 2 PRs, lean c8eb6a1eef, jobs 2
    [08:23:48] mrdoob__three.js#34585 ok: 18 units, 4 fact records, 984 s
    [08:23:48] done: {"kept": 1, "ok": 1}           (svelte#18881 kept from 07:56: ok, 12 units, 79 s)
    [08:23:48] 2 PRs, lean f7b2aa31b4, jobs 2
    [08:25:01] sveltejs__svelte#18881 ok: 12 units, 0 fact records, 73 s
    [08:44:21] mrdoob__three.js#34585 ok: 18 units, 10 fact records, 1233 s
    [08:44:21] done: {"ok": 2}

The census script over the two trees' records:

    ## census-base: 2 records
    load ASK(platform global) Window: 3 file(s), 3 unit(s): sveltejs__svelte#18881 .../async-fork-branch-async-adopted-variants/_config.js, .../async-fork-each-item-adopted-variants/_config.js, .../async-fork-nested-adopted/_config.js
    reach `names document`: 12 unit(s) in 2 file(s), 4 stopped by it alone: mrdoob__three.js#34585
    ## census-head: 2 records
    (nothing)

Per unit (`/root/da-bench/w9co/work/scripts/compare.py`), three.js#34585, 18 units:

| | c8eb6a1eef | head |
|---|---|---|
| units with a proposed test | 2 (lodToRoughness, both files) | **4**: + src/renderers/common/extras/PMREMGenerator.js `_getGGXMaterial` and `_getIntegrationMaterial`, each `{"passed": 2, "failed": 0, "world": 0}` |
| units stopped at the world reach (`none a test can restate`) | 12 | 6 |
| units past it, no test yet | 0 | 6: 4 "a test from the closed calls completes 4 of 7 / 6 of 11 / 4 of 7 / 6 of 10 statements" (below the bar), 2 "the test does not pass under lean's runner model" |
| ASK: the file's child passed its 300 s bound | 3: jsm RendererProxy.setRenderTarget, src `_getIntegrationMaterial`, common `_getIntegrationMaterial` | 3: jsm RendererProxy.setRenderTarget, src `_getGGXMaterial`, common `_getBlurMaterial` |
| file wall (jsm, src, nodes, common), s | 300.7, 351.5, 6.6, 300.8 | 300.7, 416.9, 13.3, 479.9 |

So three.js#34585 gains two tests. The ASK count is unchanged (3 and 3), but **the units the file bound cuts moved**:
src `_getGGXMaterial` and common `_getBlurMaterial` went from NEW (no test) to ASK, and src and common
`_getIntegrationMaterial` went from ASK to NEW. The units before them in their files now run further (their closed
calls are drawn, written and self-checked), so the bounded file child reaches a different last unit. The two runs were
made under a load average of 57 to 73.

svelte#18881: the 3 `_config.js` units (`html`) no longer fail at `Window` (`ASK(platform global): Window is not
defined`). They now fail at the next host name, `ASK(CommonJS wrapper): __dirname is not defined` (a Node CommonJS
global in an ES module, outside this class). They are ASK on both trees, so no verdict moved.

### The quick set (`/root/da-bench/w9co/work/scripts/quick-run.sh`)

    cd /root/runs/truth-main/research/open-code-review/d3
    NODE_OPTIONS=--max-old-space-size=3072 nice -n 15 python3 -I bench/hour.py --lean /root/da-bench/w9co/work/base --name w9co-quick-base --set quick --no-lock --jobs 2 --renice 15 --work /root/da-bench/w9co/work/hour-work --out /root/da-bench/w9co/work/hour-out --oracle-work /root/da-bench/w9co/work/oracle-work-base --floor-gb 41
    NODE_OPTIONS=--max-old-space-size=3072 nice -n 15 python3 -I bench/hour.py --lean /root/lanes/w9co-platform-globals/tree --lean-head 16ccfabbda5b7debcbfaae4e251cad079b4f396b --name w9co-quick-head --set quick --no-lock --jobs 2 --renice 15 --work /root/da-bench/w9co/work/hour-work --out /root/da-bench/w9co/work/hour-out --oracle-work /root/da-bench/w9co/work/oracle-work-head --floor-gb 41 --compare w9co-quick-base

Head lines, verbatim (`hour-out/<name>/hour.md`):

    c8eb6a1eef M rendered 19 of 20 (95.0 %), record 17 of 20, completed 20 of 20, wall 46.7 min
    16ccfabbda M rendered 19 of 20 (95.0 %), record 17 of 20, completed 17 of 20, wall 95.9 min
    On the 17 mutants completed in both this run and w9co-quick-base: this run M rendered 17, record 17; w9co-quick-base M rendered 17, record 17
    - determinism (run.py a against b): 27 of 27 byte-equal, timeout-class 0; ...
    - against w9co-quick-base: comment set DIFFERS (24 of 27 instances equal; differ: mrdoob__three.js#35267, mrdoob__three.js#35267~m1, mrdoob__three.js#35267~m2); of the 3 that differ, 3 are timeout-class (a row timed out in either run: ...), 0 budget-class ..., 0 neither
    Raw: w9co-quick-head completed 17, record 17, rendered 19; w9co-quick-base completed 20, record 17, rendered 19. Outcome differs on the intersection: none.
    Timed out: ... a unit lean could not finish mrdoob__three.js#35267, mrdoob__three.js#35267~m1, mrdoob__three.js#35267~m2.

| | c8eb6a1eef | head 16ccfabbda |
|---|---|---|
| completed of 20 | 20 | 17 |
| M record | 17 of 20 | 17 of 20 |
| M rendered | 19 of 20 | 19 of 20 |
| on the 17 completed in both | record 17, rendered 17 | record 17, rendered 17 |
| comment set | | 24 of 27 equal; the 3 that differ are all timeout-class |
| highest load while the sides ran | | 139.8 |

**The 3 differences are one row**: the `(module)` unit of three.js#35267's `src/nodes/lighting/PointShadowNode.js` is
WITNESS in the base run and `ASK failed:timeout` (lane B: `input 0: parent timeout`) in the head run, on the parent PR,
m1 and m2 (m3 completed on both). It is not this lane's mechanism. It is a pre-existing bound that flakes on both trees:

- lane B's module unit (`exec/run.mjs observeModule`) times each side's load of the module against 2000 ms of wall and
  CPU. On input 0 that load also compiles whatever of the file's import graph the run's earlier units have not cached.
  A cold load of this file in lane B's sandbox is 4.6 to 5.9 s on both trees
  (`/root/da-bench/w9co/work/scripts/loadtime.mjs`: 5906 ms with the platform set, 5909 ms without), so whether input 0
  fits in the bound depends on the caches and the load.
- The platform set is built outside the timed call, reads nothing during this load (trace 0), and builds no checker
  (`platformCheckerBuilt()` false after the load).
- The parent side's four units, run alone by `pr.mjs` on the PR checkout (`--units` the four units the bench passed,
  `LEAN_BUDGET_CLOCK=cpu`, LC_ALL=C), `(module)` verdicts:

| run | tree | load | `(module)` |
|---|---|---|---|
| quick set | c8eb6a1eef | 88 | WITNESS (parent, m1, m2, m3) |
| quick set | 16ccfabbda | 129 | ASK input 0: parent timeout (parent, m1, m2); m3 WITNESS |
| pm2 base1, base2 | c8eb6a1eef | 86, 89 | WITNESS, WITNESS |
| pm2 head1, head2 | 16ccfabbda | 47, 51 | ASK input 0: parent timeout, WITNESS |
| pm3 E1 (Fn()#0@2 and module only) | head | 57 | WITNESS |
| pm3 E2 (Fn()#0@2 and module only) | base | 34 | WITNESS |
| pm3 E3 (LEAN_BREAK=w9co-platform-reach) | head | 27 | WITNESS |
| pm3 E4 (LEAN_BREAK=w9co-platform-globals) | head | 29 | WITNESS |
| pm4 base1, base2, base3 | c8eb6a1eef | 31, 53, 48 | WITNESS, **ASK input 0: parent timeout**, **ASK input 0: parent timeout** |
| pm4 head1, head2, head3 | 4769aac37a | 31, 83, 127 | WITNESS, WITNESS, WITNESS |
| check.mjs `--unit '(module)'` alone | both | | ASK input 0: parent timeout (cold, the four-unit order not run) |

Over all runs: c8eb6a1eef 5 WITNESS and 2 ASK; the lane head 8 WITNESS and 4 ASK. The quick set's 0-flip line is
therefore not met by the letter. The three ids that differ are this one timeout-class row, which flips on c8eb6a1eef
too, and the outcome on the 17 mutants completed in both runs is the same. A fix of the bound belongs in
`exec/run.mjs observeModule` (outside this lane's files). For example, input 0's load could run once untimed before the
timed loads, so the compile is never counted against a unit's 2000 ms. This is reported here for the lead, not written.

## 4. The checks on the merged tree (8b5996cb42: the lane on the shared head 40164b6ec1, both merges clean)

    node tests/run.mjs --pair platform_reads      | TOTAL | 7 checks | ALL PASS |
    node tests/run.mjs --pair platform_extends    | TOTAL | 4 checks | ALL PASS |
    node tests/run.mjs --pair new_unit_platform   | TOTAL | 4 checks | ALL PASS |
    node tests/w9co-platform-globals.mjs          w9co: 2 checks, 0 failed
    node tests/w9co-platform-globals.mjs --break  w9co: 2 checks under their breaks, 0 failed
    node tests/opaque-unit.mjs --break            exit 1
    node tests/new-unit-test.mjs                  new-unit-test: 65 checks, 0 failed (reach-builtins PASS)
    node tests/w9bb-hard-ask.mjs                  w9bb-hard-ask: 7 checks, 0 failed
    node tests/w9bk-cpu-budget.mjs                w9bk-cpu-budget: 9 checks, 0 failed
    node tests/w9bm-world-decided.mjs             w9bm-world-decided: 26 checks, 0 failed
    node tests/w9bs-bounded-runs.mjs              w9bs-bounded-runs: 20 checks pass
    node tests/w9cr-strictness.mjs                w9cr-strictness: 4 checks, 0 failed
    node tests/w9ca-reading-store.mjs             w9ca-reading-store: 4 checks, 0 failed
    node tests/lib-break.mjs --pair platform_reads --jobs 2     lib-break: 4 rows, 0 failed
    node tests/lib-break.mjs --pair platform_extends --jobs 2   lib-break: 3 rows, 0 failed
    node conformance/fakes.mjs                    | FAKE-CONFORMANCE TOTAL | 642 fake(s) under exec/fakes, 642 pass | 12 of 12 good fixtures pass | 3 of 3 wrong fixtures refused | 2008 clauses, 29346 checks | seed 1 | ALL PASS |

The quick set and the census were measured on 16ccfabbda and f7b2aa31b4, before the merges (the mechanism's code is
6f19228946; 4769aac37a rewrote the class values to cut their allocation, with the same pairs, checks and conformance
after it). The full `tests/run.mjs` suite was not run.

## Before / after

| measure | c8eb6a1eef | lane head |
|---|---|---|
| react#36253~h1 (w9bx runner) | WITNESS | WITNESS (no change: closed by w9bb before this lane) |
| 8 dev PRs: `names document` stops | three.js#34585: 12 units, 4 by it alone | 0 |
| 8 dev PRs: `ASK(platform global)` loads | svelte#18881: 3 files (`Window`) | 0 (they now stop at `__dirname`, still ASK) |
| three.js#34585 proposed tests | 2 | 4 (+2, each 2 passed, 0 failed, 0 world) |
| three.js#34585 ASK at the 300 s file bound | 3 | 3 (two units swapped: see the census-after section) |
| quick set, the 17 completed in both | record 17, rendered 17 | record 17, rendered 17 |
| quick set completed | 20 of 20 | 17 of 20 (three.js#35267 `(module)`: a timeout row that also flakes on c8eb6a1eef, 2 of 7 runs there) |
| pairs platform_reads / platform_extends / new_unit_platform | 3 of 7 / 0 of 4 / 3 of 4 | 7 of 7 / 4 of 4 / 4 of 4 |
