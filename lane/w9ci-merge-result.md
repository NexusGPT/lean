# w9ci-merge-w9bu: result

Lane w9ci, from the shared head c8eb6a1eef. Branch `lane/w9ci-merge-w9bu`, not pushed. Merge commit **e6b7e6bdd1**
(parents c8eb6a1eef and c74eeb0fc5). The design note is `langs/ts/design/w9ci-merge.md`.

## Status

| deliverable | state |
|---|---|
| 1. the merge, the checks, the pairs, the breaks | done, all green / every break red (below) |
| 2. the full suite, head against c8eb6a1eef | **not run to the end, twice.** Attempt 1: stopped at 07:51 after 2 h 18 min, at 39 GB free. Attempt 2: started 08:13, stopped at 08:38 at 39 GB free (process group killed). `tests/run.mjs` prints its rows at the end, so neither attempt has a failing set. I held at most 53 MB of `/tmp` and a 137 MB worktree; the disk moves between 38 and 46 GB from other work. Both tmp dirs and the base worktree were removed. The command is below |
| 3. the hard ids, lean alone, before and after | **done**: all 10 runs (5 ids x 2 trees). The first battery was stopped at 38 GB free after 3 runs; the other 7 ran when free disk was back at 43 GB. Two ids move, PASS-bounded -> WITNESS (immich#32498~h3, three.js#34309~h3); three are unchanged; none goes back |
| 4. the dev count of the two classes | the numbers as they stand, named as w9bd's and w9bf's. Neither left a census script that runs on the head (below) |

## 1. The merge

Git conflicted in `exec/fake.mjs` (1 hunk), `exec/run.mjs` (5), `exec/search.mjs` (1) and `tests/break.mjs` (1).
Every hunk was two additions side by side. The head's shape is kept in each, with w9bu's mechanism on top. Each
hunk is described in `design/w9ci-merge.md`.

One check needed restating. `tests/w9bd-early-exit.mjs` part 3 (pair `early_exit_world`, `labels`) failed on the merged
tree:

```
w9bd-early-exit: FAIL labels: WITNESS from an exit climb that takes a fault back (WITNESS, {"source":"search","from":0,"changes":["world fault:module:host-i18n.i18n.translate()#2 := ok","world fault:module:host-i18n.i18n.translate()#7 := ok","world fault:module:host-i18n.i18n.translate()#33 := ok","world fault:module:host-i18n.i18n.translate()#36 := ok"]})
```

The verdict is the expected WITNESS. On the head, though, w9bm's reach-search unblock changes
(`design/w9bm-world-decided.md`, `w9bm-unblock`) take the seeded faults back before the world search runs. Measured on
the merged tree, `exec/run.mjs --unit labels --n 30 --seed 1`:

```
LEAN_BREAK=w9bm-unblock                  WITNESS {"source": "world", "from": 21, "changes": [], "world": ["fault:module:host-i18n.i18n.translate()#29 = ok"]} replayed True pastExit {"climbs": 1, "reachedChange": 0}
LEAN_BREAK=search-past-exit              WITNESS {"source": "search", "from": 0, "changes": ["world fault:...#2 := ok", "...#7 := ok", "...#33 := ok", "...#36 := ok"]} replayed True
LEAN_BREAK=w9bm-unblock,search-past-exit PASS-bounded, unreached {"statement": {"side": "parent", "line": 25, ...}, "exit": {"kind": "throw", "file": "parent.ts", "line": 24, "by": "fault", "world": "fault:module:host-i18n.i18n.translate", "inputs": 30, "of": 30}}
```

Two general mechanisms each decide the row. The check now asserts the following (the convention w9bu used for
`reach_drive_callbacks`):
- WITNESS with a fault taken back, by either mechanism.
- The exit climb's own witness (`source: world`, `pastExit.climbs >= 1`) with `w9bm-unblock` off.
- PASS-bounded and the `unreached` record with both off.

`search-past-exit` alone is still red at its own part.

### The checks (`JOBS=2`, `nice -n 15`, on the merged tree; one line per run: file, mode, exit, seconds, last line)

```
new-unit-test  exit=0 619s :: new-unit-test: 65 checks, 0 failed
new-unit-test --break exit=0 354s :: new-unit-test --break: 48 checks, 0 failed
w9ab-world-calls  exit=0 13s :: w9ab-world-calls: 3 checks, 0 failed
w9ab-world-calls --break exit=0 35s :: w9ab-world-calls --break: 3 checks, 0 failed
w9ac-compare-literals  exit=0 14s :: w9ac-compare-literals: 22 checks pass
w9ac-compare-literals --break exit=1 1s :: Node.js v24.22.2
w9aj-numeric-conversion  exit=0 5s :: w9aj-numeric-conversion: 23 checks pass
w9aj-numeric-conversion --break exit=1 3s :: Node.js v24.22.2
w9aq-lint-flush  exit=0 4s :: PASS
w9aq-lint-flush --break exit=0 3s :: RED (caught): without the drain the output is cut
w9bb-hard-ask  exit=0 91s :: w9bb-hard-ask: 7 checks, 0 failed
w9bb-hard-ask --break exit=0 25s :: w9bb-hard-ask --break: 7 checks, 0 failed
w9bd-early-exit  exit=1 18s :: (before the restatement above)
w9bf-reach-limits  exit=0 47s :: w9bf-reach-limits: 35 checks pass
w9bf-reach-limits --break exit=1 0s :: Node.js v24.22.2
w9bk-cpu-budget  exit=0 214s :: w9bk-cpu-budget: 9 checks, 0 failed
w9bk-cpu-budget --break exit=0 165s :: w9bk-cpu-budget --break: 7 checks, 0 failed
w9bm-world-decided  exit=0 97s :: w9bm-world-decided: 26 checks, 0 failed
w9bm-world-decided --break exit=1 51s :: w9bm-world-decided: 26 checks, 11 failed (--break w9bm-meet,w9bm-unblock,w9bm-free-this,w9bm-define-on-handle,w9bm-module-state,w9bm-absorb: expected to fail)
w9bs-bounded-runs  exit=0 2s :: w9bs-bounded-runs: 20 checks pass
w9bs-bounded-runs --break exit=1 1s :: w9bs-bounded-runs --break: 3 checks pass, 3 parts failed
w9bu-merge  exit=0 3s :: w9bu-merge: 13 checks pass
w9bu-merge --break exit=1 1s :: w9bu-merge: FAIL a map callback's changed line is the value's own ([false])
```

After the restatement (committed in e6b7e6bdd1):

```
w9bd-early-exit                exit=0 :: w9bd-early-exit: 19 checks pass
w9bd-early-exit --break        exit=1 :: w9bd-early-exit: FAIL a member the vendored zod lacks (z.email) is a handle (undefined)
LEAN_BREAK=fake-callable-member exit=1 :: w9bd-early-exit: FAIL a member the vendored zod lacks (z.email) is a handle (undefined)
LEAN_BREAK=search-past-exit     exit=1 :: w9bd-early-exit: FAIL labels: WITNESS from an exit climb that takes a fault back, the unblock changes off (PASS-bounded, null)
LEAN_BREAK=unreached-edit       exit=1 :: w9bd-early-exit: FAIL the row says the edit never ran, and where every draw left (null)
```

Each mechanism of w9bf and w9bu alone:

```
w9bf LEAN_BREAK=reach-instanceof      exit=1 :: AssertionError [ERR_ASSERTION]: a stand-in for a host class the libs declare, none for another name ([])
w9bf LEAN_BREAK=reach-drive-callbacks exit=1 :: AssertionError [ERR_ASSERTION]: the odd inputs of such a unit run with no seeded fault
w9bf LEAN_BREAK=reach-loop-depth      exit=1 :: AssertionError [ERR_ASSERTION]: a counted loop over a parameter: the count one past first ([])
w9bf LEAN_BREAK=reach-for-in          exit=1 :: AssertionError [ERR_ASSERTION]: a for-in key: its compared literals, its prefix, its pattern and the captured part's suffix
w9bu LEAN_BREAK=w9bu-own-called-now   exit=1 :: w9bu-merge: FAIL a map callback's changed line is the value's own ([false])
w9bu LEAN_BREAK=w9bu-instance-fills   exit=1 :: w9bu-merge: FAIL a field the function only calls is a handle (undefined)
```

**How to read the `--break` runs that exit 0** (new-unit-test, w9ab, w9aq, w9bb, w9bk). Each of these files runs every
check under its break and prints each row `RED (caught)` or `RED as it must be`. "N checks, 0 failed" means every row
went red. The files that exit 1 under `--break` stop at their first red part.

These are all the `tests/w9a*.mjs` and `tests/w9b*.mjs` files on the head: w9ab, w9ac, w9aj, w9aq, w9bb, w9bd, w9bf, w9bk,
w9bm, w9bs, w9bu.

### The pairs (`LC_ALL=en_US.UTF-8 LEAN_Z3=/opt/dafny/z3/bin/z3-4.12.1 JOBS=2 node tests/run.mjs --pair <name>`, one at a time)

```
== pair early_exit_world exit=0        | TOTAL | 2 checks | ALL PASS |
== pair reach_instanceof exit=0        | TOTAL | 2 checks | ALL PASS |
== pair reach_drive_callbacks exit=0   | TOTAL | 2 checks | ALL PASS |
== pair reach_loop_depth exit=0        | TOTAL | 2 checks | ALL PASS |
== pair reach_for_in exit=0            | TOTAL | 4 checks | ALL PASS |
== pair new_unit_test exit=0           | TOTAL | 2 checks | ALL PASS |
== pair new_unit_test_drives exit=0    | TOTAL | 6 checks | ALL PASS |
== pair new_unit_test_imports exit=0   | TOTAL | 10 checks | ALL PASS |
== pair new_unit_test_through exit=0   | TOTAL | 6 checks | ALL PASS |
== pair new_unit_test_world exit=0     | TOTAL | 12 checks | ALL PASS |
== pair callee_fact exit=0             | TOTAL | 7 checks | ALL PASS |
== pair world_guard_path exit=0        | TOTAL | 1 checks | ALL PASS |
== pair new_unit_test_inputs exit=0    | TOTAL | 6 checks | ALL PASS |
== pair type_tests exit=0              | TOTAL | 59 checks | ALL PASS |
== pair jsdoc_this exit=0              | TOTAL | 2 checks | ALL PASS |
```

15 pairs, 123 rows, all PASS: w9bu's 12 (56 rows there, the same 56 here), plus `new_unit_test_inputs`, `type_tests`
(its `subclassTest` expectation is WITNESS, and it passes) and `jsdoc_this`.

```
== opaque-unit --break exit=1 :: FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
== lib-break reach_instanceof exit=0       lib-break: 2 rows, 0 failed
== lib-break reach_drive_callbacks exit=0  lib-break: 2 rows, 0 failed
== lib-break reach_loop_depth exit=0       lib-break: 2 rows, 0 failed
== lib-break reach_for_in exit=0           lib-break: 4 rows, 0 failed
== lib-break world_guard_path exit=0       lib-break: 1 rows, 0 failed
== lib-break type_tests exit=0             lib-break: 1 rows, 0 failed
```

## 2. The full suite: what to run

One battery at a time, when `df -BG /` shows at least 40 GB free and `free -g` at least 20 GB available. The base
worktree was removed; recreate it first:

```
cd /root/lanes/w9ci-merge-w9bu/tree && git worktree add --detach /root/da-bench/w9ci/work/base c8eb6a1eef
cd /root/da-bench/w9ci/work && ./suite.sh /root/lanes/w9ci-merge-w9bu/tree head && ./suite.sh /root/da-bench/w9ci/work/base base
# suite.sh: cd <tree>/langs/ts; JOBS=2 LC_ALL=en_US.UTF-8 LEAN_Z3=/opt/dafny/z3/bin/z3-4.12.1 NODE_OPTIONS=--max-old-space-size=3072 nice -n 15 node tests/run.mjs > logs/suite-<tag>.log 2>&1
```

Expected: the head's failing set equals the base's. w9bu's base failures were 7 (pattern_defaults differential,
conditional_expressions theorem, opaque_copied_argument theorem, opaque_for_in break, opaque_read_after_call break,
w1h-breaks, pr intake). `type_tests subclassTest` is now WITNESS by expectation and passes in its own pair run above.
Allow more than 2 h 18 min for the head suite at `JOBS=2` on this load (50 to 60). It needs at least about 5 h of free disk over 40 GB for head and base together, which this machine did not give on 2026-11-04 between 05:33 and 08:38.

## 3. The hard ids: what to run, and what is already read

The ids are the two early-exit ids that carried the PR's own witness (immich#32498~h3, Checkmate#3288~h1) and w9bf's
four reach ids (immich#32498~h3, three.js#34309~h3, n8n#41825~h3, n8n#41943~h2). That is five distinct ids. Run
each on c8eb6a1eef and on e6b7e6bdd1, one check at a time:

```
cd /root/da-bench/w9ci/work && ./measure.sh     # writes logs/measure.jsonl: {"side":"base"|"head","rc":…,"row":<one.py's row>}
# measure.sh, per id and side: nice -n 15 python3 -I /root/da-bench/w9bx/work/scripts/one.py <tree> '<id>' JOBS=2
```

The base tree needs the worktree recreated (section 2). one.py runs `hard_check.check_one`: check.mjs on the parent
file against the parent with the planted edit alone. So any WITNESS it gives is the planted edit's by construction.

**Measured** (`logs/measure.jsonl`; one.py on c8eb6a1eef = base and e6b7e6bdd1 = head, `JOBS=2`, `nice -n 15`;
lane B's bound as `hard_check` reads it):

| id (planted line) | c8eb6a1eef | e6b7e6bdd1 | the witness is the planted edit's? |
|---|---|---|---|
| immich#32498~h3 (227) | PASS-bounded, 77.6 s. Search: 6 targets, 2 reached by the draws, 14 tried, stop `wall-time bound`; unreached 227 x4 | **WITNESS**, 24.9 s. 6 of 6 reached by the draws, stop `every target branch reached by the draws` | yes (one.py checks the edit alone). In the last hard run's PR-wide lean run this hunk alone was PASS-bounded, and the PR's witness came from hunk 153 |
| Checkmate#3288~h1 (30) | WITNESS, 20.9 s. 6 of 6 reached by the draws | WITNESS, 21.3 s. The same | yes. The last hard run had ASK `z.email is not a function`; c8eb6a1eef already loads the module (w9bb's `declaredAdmits`) |
| three.js#34309~h3 (704) | PASS-bounded, 33.1 s. 30 targets, 6 reached by the draws, 26 tried, stop `no change left`; unreached 579, 581, 588, 595, 623, 646 | **WITNESS**, 33.2 s. 14 reached by the draws, 30 tried, stop `input bound`; unreached 693 x2 | yes. The last hard run had PASS-bounded (`data` has no declared type) |
| n8n#41825~h3 (157) | ASK, 82.6 s: `callback-undriven: on 2 input(s) a function the unit handed out could not be driven (budget: a fake path longer than 400 characters ...)`. 4 targets, 0 reached by the draws, 30 tried | ASK, 138.6 s, the same reason and search | no witness. The last hard run had NEW |
| n8n#41943~h2 (3104) | PASS-bounded, 264.6 s. 20 targets, 0 reached by the draws, 18 tried, stop `wall-time bound`; unreached 3072 ... 3104 | PASS-bounded, 304.8 s. 0 reached, 30 tried, stop `input bound`; the same unreached | no witness |

These match w9bf's own before and after on its tree (`/root/lanes/w9bf-reach-limits/out/hard-*.txt`). There,
three.js goes back to PASS-bounded under `reach-for-in` alone, and immich under `reach-instanceof` alone and under
`reach-drive-callbacks` alone. Those break runs were not repeated on this head. The two n8n ids stay where w9bf left
them; its final.md names the next limit of each (a computed-key read on an untyped `req`; a loop over a filtered
world answer).

one.py checks the planted edit alone (parent against parent plus the edit), so each WITNESS above is the planted edit's.

**A hazard of the shared runner.** Another worker was running one.py on the same w9bx checkouts at the same time
(lean head ba25aee7f8, immich `getAssetActions`, `/tmp/w8q-check-mjd9zo1v`). one.py names its candidate file by the
id alone (`<stem>.lean-hard-<sha1(id)[:8]><ext>`), so two runs on the same id write and remove the same file. The rows
above ran without an error. The two moves agree with w9bf's own measurements on its tree.

**What the last hard run says** (`/root/da-bench/hour/hard-9168ebf6b2-da19c7c3d606-1/cause/instances/<id>/lean/<id>.json`,
read by `scripts/cause.py` and `scripts/editline.py` under the work dir):

| id | planted edit | last hard run, the edit's unit | cause: is the witness the planted edit's? | w9bf's own before -> after (its tree, `out/hard-*.txt`) |
|---|---|---|---|---|
| immich#32498~h3 | asset.service.ts:227 `Number` -> `parseFloat` (getAssetActions) | WITNESS | **no**: hunk 152/153 (a PR hunk, `cause: true`) decides it. The planted hunk 226/227 alone is PASS-bounded (`cause: false`) | PASS-bounded -> WITNESS |
| Checkmate#3288~h1 | useSettingsForm.ts:30 `\|\|` -> `??` | ASK: `z.email is not a function` at module evaluation | no witness | (w9bd) ASK -> NEW, the module loads |
| three.js#34309~h3 | USDAParser.js:704 `parseFloat` -> `Number` (_extractPrimData) | PASS-bounded: parameter `data` has no declared type | no witness | PASS-bounded -> WITNESS |
| n8n#41825~h3 | public-api-rate-limit.service.ts:157 `Math.ceil` -> `Math.trunc` | NEW (callback-form, an opaque site) | no witness | ASK -> ASK |
| n8n#41943~h2 | workflow-execute.ts:3104 `\|\|` -> `??` | PASS-bounded (a read after `errorItems.push`) | no witness | PASS-bounded -> PASS-bounded |

The last hard run's rows come from a PR-wide lean run, so their kind can differ from one.py's single-edit run. The
before and after on c8eb6a1eef and e6b7e6bdd1 are what the measurement above must give.

## 4. The dev count of the two classes

Neither lane left a census script that restates the count on the head in under 30 minutes. Both counts need lean
re-run on the 75's checkouts, which neither lane did. Their numbers as they stand:

- **w9bd (early exit on every input): 3 -> 3, read from the dev records.** The records are
  `/root/da-bench/hour/s75-9873874f64-dab363-1/records/`, per `lane/w9bd-early-exit-result.md` "The dev count of the
  class". They are the three n8n#42038~m1..m3 `describe(...)#1` rows (`load failed: The "path" argument must be of type
  string`). The records keep no per-input outcomes, so this is a reading of reasons, not a count of units whose every
  draw threw.
- **w9bf (the reach limits): not measured.** w9bf's `/root/lanes/w9bf-reach-limits/constructs-75.txt` reads the
  constructs off the 75's PASS-bounded units. One of 24 has source on disk: typescript-go#3834~c1 `promptSelectVersion`
  `{"instanceof":0,"handed":6,"loop":2,"forIn":0}` (and `promptUseWorkspaceVersion`: none). The other 23 rows say
  `no source on disk`.
