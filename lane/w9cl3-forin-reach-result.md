# w9cl3-forin-reach: result

Branch `lane/w9cl3-forin-reach`, code commit b258e58680, from 0c6b47fcc7 (`lane/integrate-1`). Design note:
`langs/ts/design/w9cl3-forin-reach.md`.

## 1. The mechanism

The brief's four hypotheses are all refuted, each by its line (design note). The masking happens in what usage.mjs
binds:

- **usage.mjs 186** (`bind(env, decl.name, keysOf(n))`, w9bf) binds a for-in's key variable to the collection's `keys`
  node. **usage.mjs 123** (`obj[k]` -> `valueOf(n)`) binds an alias of `p[k]` to the collection's `value` node.
  proposed.mjs `forInDict` asked usage.mjs for the key and the alias as extra roots. The walk binds them again, so those
  roots read nothing. The inner loop of `totals` (`for (const amount in cell) n += Number(amount) || 0`) was proposed as a
  dictionary keyed `k0` alone. Traced: `depth 1 dict keys ["k0"]` with w9bf on, and
  `["", " ", "1.5", "12px", "0x1A", ...]` under `LEAN_BREAK=reach-for-in`.
- The only draw left holding the conversion texts was w9bf's record. Its optional fields are all present while walking,
  so the `#list` column held most of the 15 texts at once. `'1e+21'` swamps the sum on both sides (input 16: both return
  1e21). Its `only` change never ran: the search stopped with "every target branch reached by the draws", tried 0.

## 2. The one reading

- `exec/forin.mjs keysOfKeyNode`: one key list per key node. The reach rule (`forInKeys`) and the proposal (`keysOf`)
  both call it.
- `exec/proposed.mjs forInDict`: reads the key and the aliases on the collection's `keys` and `value` nodes (merged with
  the extra roots). Each reach key takes the branch of the pattern test (and of the affix test inside it) it passes.
- `exec/spec.mjs foldForIn`: at the `lateDict` join (line 469, the one-line call there), the reach rule's `forIn` record
  of the same parameter folds into the dictionary: its keys join, the record leaves the union, and the dictionary carries
  `forIn`.
- `exec/search.mjs changesOf`: a `forIn` dictionary keeps each held key alone (`only`) and adds each absent key last with
  its branch's value. A held key's value is walked by its branch's value.
- `tests/break.mjs`: `w9cl3-forin-reach` restores the two readings.
- `tests/pairs/untyped_js_for_in/expect.json`: a break row `w9cl3-forin-reach -> totals PASS-bounded`, and a sentence in
  `why`. No recorded verdict changed.

Not touched: run.mjs, new-unit.mjs, world.mjs, new-test.mjs, pr.mjs, check.mjs, usage.mjs, the checker.

Seeds 1 to 6 of `totals` (exec/run.mjs, n 30), each without the break and under it (`seeds.out`):
```
seed 1 break=none WITNESS
seed 1 break=w9cl3-forin-reach PASS-bounded
seed 2 break=none WITNESS
seed 2 break=w9cl3-forin-reach PASS-bounded
seed 3 break=none WITNESS
seed 3 break=w9cl3-forin-reach PASS-bounded
seed 4 break=none WITNESS
seed 4 break=w9cl3-forin-reach PASS-bounded
seed 5 break=none WITNESS
seed 5 break=w9cl3-forin-reach PASS-bounded
seed 6 break=none WITNESS
seed 6 break=w9cl3-forin-reach PASS-bounded
```

## 3. Check lines, verbatim

Pairs (`LC_ALL=en_US.UTF-8 LEAN_Z3=/opt/dafny/z3/bin/z3-4.12.1 JOBS=1 nice -n 15 node tests/run.mjs --pair <name>`, each exit 0):
```
| pair | untyped_js_for_in | lane B byDay WITNESS  | PASS |             | WITNESS
| pair | untyped_js_for_in | lane B totals WITNESS | PASS |             | WITNESS
| TOTAL | 2 checks | ALL PASS |
| pair | reach_for_in | lane B samples WITNESS | PASS |             | WITNESS
| pair | reach_for_in | lane B gold WITNESS    | PASS |             | WITNESS
| pair | reach_for_in | lane B attrs WITNESS   | PASS |             | WITNESS
| pair | reach_for_in | lane B extract WITNESS | PASS |             | WITNESS
| TOTAL | 4 checks | ALL PASS |
| pair | untyped_js_proposed | candidate.js area NEW                                   | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | untyped_js_proposed | candidate.js area records new:proposed-type             | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:environment"}]}
| pair | untyped_js_proposed | candidate.js summary NEW                                | PASS |             | {"verdict":"NEW","inputs":30,"faults":10}
| pair | untyped_js_proposed | candidate.js summary records new:proposed-type          | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:coverage","reason":"every admitted input reached the world (16 of 16): call arg0.format#fn; fault arg0.format#fn"},{"kind":"new:environment"}]}
| pair | untyped_js_proposed | candidate.js cap NEW                                    | PASS |             | {"verdict":"NEW","inputs":30,"faults":4}
| pair | untyped_js_proposed | candidate.js cap records new:proposed-type no new:fault | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:environment"}]}
| pair | untyped_js_proposed | candidate.js badge NEW                                  | PASS |             | {"verdict":"NEW","inputs":30,"faults":7}
| pair | untyped_js_proposed | candidate.js badge records new:proposed-type            | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:environment"}]}
| pair | untyped_js_proposed | candidate.js constant NEW                               | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | untyped_js_proposed | candidate.js constant records no new:proposed-type      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-test"},{"kind":"new:environment"}]}
| TOTAL | 10 checks | ALL PASS |
| pair | proposal_constraints | candidate.js Label.put NEW                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":11}
| pair | proposal_constraints | candidate.js Label.put records new:proposed-type | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:fault","input":10,"edge":"v"},{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:environment"}]}
| pair | proposal_constraints | candidate.js Label.pad NEW                       | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | proposal_constraints | candidate.js Label.pad records new:proposed-type | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:nan","input":0,"edge":"w"},{"kind":"new:coverage","reason":"the test does not pass under lean's runner model on the candidate (selected 3, passed 2, failed 1, world 0, not modelled 0, unsettled 0; expected {\"$nan\":true} to equal 280)"},{"kind":"new:environment"}]}
| pair | proposal_constraints | candidate.js label NEW                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":2}
| pair | proposal_constraints | candidate.js label records new:proposed-type     | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:fault","input":0,"edge":"x"},{"kind":"new:fault","input":1,"edge":"x"},{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:environment"}]}
| pair | proposal_constraints | candidate.js area NEW                            | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | proposal_constraints | candidate.js area records new:proposed-type      | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"},{"kind":"new:world"},{"kind":"new:environment"}]}
| pair | proposal_constraints | candidate.js shown NEW                           | PASS |             | {"verdict":"NEW","inputs":30,"faults":0}
| pair | proposal_constraints | candidate.js shown records new:proposed-type     | PASS |             | {"missing":[],"present":[],"records":[{"kind":"new:proposed-type"},{"kind":"new:proposed-test"},{"kind":"new:environment"}]}
| TOTAL | 10 checks | ALL PASS |
| pair | absent_number | theorem generated                                     | PASS |             | ok
| pair | absent_number | Equal_pick proved                                     | PASS |             | proved
| pair | absent_number | Equal_read_mechanic not proved                        | PASS |             | unplaced (parent: pick: an argument of `Number.isFinite`, which reads it as a number: `v` (line 26)); doubles unknown: not encoded: a record field that is not a number, boolean, string or record: `of (0 s); real lemma not proved
| pair | absent_number | Equal_nth_of not proved                               | PASS |             | unplaced (parent: pick: an argument of `Number.isFinite`, which reads it as a number: `v` (line 26)); doubles unknown: not encoded: a record field that is not a number, boolean, string or record: `of (0 s); real lemma not proved
| pair | absent_number | Equal_entry_or proved                                 | PASS |             | faithful exact proved; doubles unknown: not encoded: a ElementAccessExpression: `p[k]` (line 83) (0 s); real lemma proved
| pair | absent_number | Equal_entry_kind not proved                           | PASS |             | not proved
| pair | absent_number | Equal_entry_let not proved                            | PASS |             | not proved
| pair | absent_number | lane B pick PASS-bounded                              | PASS |             | PASS-bounded
| pair | absent_number | lane B readMechanic PASS-bounded                      | PASS |             | PASS-bounded
| pair | absent_number | lane B nthOf WITNESS                                  | PASS |             | WITNESS
| pair | absent_number | lane B entryOr PASS-bounded                           | PASS |             | PASS-bounded
| pair | absent_number | lane B entryKind WITNESS                              | PASS |             | WITNESS
| pair | absent_number | lane B entryLet PASS-bounded                          | PASS |             | PASS-bounded
| pair | absent_number | check readMechanic PASS-bounded (ASK:doubles-unknown) | PASS |             | PASS-bounded | A: ASK:doubles-unknown | B: PASS-bounded | number model: unproved (doubles unknown: not encoded: a record field that is not a number, boolean, string or record: `offer.mechanic_kind` 
| pair | absent_number | check entryLet PASS-bounded (ASK:unproved)            | PASS |             | PASS-bounded | A: ASK:unproved | B: PASS-bounded | the records agree on the 30 input(s) that complete line 95 (parent); the records agree on the 30 input(s) that complete line 95 (candidate);
| TOTAL | 15 checks | ALL PASS |
```

Before the fix, on 0c6b47fcc7 (the same command, exit 1):
```
| pair | untyped_js_for_in | lane B byDay WITNESS  | PASS |             | WITNESS
| pair | untyped_js_for_in | lane B totals WITNESS | FAIL |             | PASS-bounded
| TOTAL | 2 checks | 1 FAILED |
```

Break rows (`node tests/lib-break.mjs --pair <name> --jobs 1`):
```
| untyped_js_for_in | byDay | LEAN_BREAK=w9cl-proposed-type | WITNESS -> WITNESS | FAIL (want WITNESS -> PASS-bounded) |
| untyped_js_for_in | totals | LEAN_BREAK=w9cl-proposed-type | WITNESS -> PASS-bounded | PASS |
| untyped_js_for_in | byDay | LEAN_BREAK=w9cl-dict-keys | WITNESS -> PASS-bounded | PASS |
| untyped_js_for_in | totals | LEAN_BREAK=w9cl-dict-keys | WITNESS -> PASS-bounded | PASS |
| untyped_js_for_in | totals | LEAN_BREAK=w9cl3-forin-reach | WITNESS -> PASS-bounded | PASS |
lib-break: 5 rows, 1 failed
| reach_for_in | samples | LEAN_BREAK=reach-for-in | WITNESS -> PASS-bounded | PASS |
| reach_for_in | gold | LEAN_BREAK=reach-for-in | WITNESS -> PASS-bounded | PASS |
| reach_for_in | attrs | LEAN_BREAK=reach-for-in | WITNESS -> PASS-bounded | PASS |
| reach_for_in | extract | LEAN_BREAK=reach-for-in | WITNESS -> PASS-bounded | PASS |
lib-break: 4 rows, 0 failed
```
The new row is red under the break and green without it. The failing row, `byDay` under `w9cl-proposed-type`
(WITNESS -> WITNESS), was failing before this lane. On the integration tree 0c6b47fcc7,
`LEAN_BREAK=w9cl-proposed-type node exec/run.mjs ... --unit byDay` gives `WITNESS`
(`base_byDay_proposedbreak.json`): w9bf's reach rule finds byDay's conversion keys without any proposal. This lane left
the row alone because it is outside its own reading. The row's owner should drop byDay from it, because the break no
longer flips byDay.

Tests (each `LC_ALL=en_US.UTF-8 LEAN_Z3=... JOBS=1 nice -n 15 node tests/<t>.mjs`, exit 0):
```
w9bf-reach-limits: 35 checks pass
w9cl-untyped-js: 23 checks pass
w9cl2-proposal-constraints: 15 checks pass
w9bd-early-exit: 19 checks pass
```

`node tests/opaque-unit.mjs --break`: exit 1 (its last lines):
```
FAIL step line var (wld, retb, u) := ext_block_x(wld, u);
FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
```

## 4. Measured impact

These are the ids lane w9cl's result file names (the six hard ids with `refused:untyped-js` rows) and lane w9cl2's
(35012~m2, 34309~h3). The dev PRs are frozen calibration records, not one.py instances. Each id runs through
`python3 -I /root/da-bench/w9cl3/work/scripts/one.py <tree> <id>`, sequentially. That script is a copy of w9bx's
one.py: it reads the instance from the hard or easy set, uses checkouts under the work dir, and sets TMPDIR under the
work dir. Checkouts are at each parent's `head`: blobless depth-1 fetches (`scripts/checkouts.sh`), plus copies of
w9cl2's archived trees for 34309 and 35012. Before is `/root/runs/integrate-1` at 0c6b47fcc76ff47bd0bd5490b33ea2c271197aef;
after is this tree at b258e586801ec0997c2a9193fd5521f3ea836827. All 14 runs exited 0 (`battery.out`).

| id | before (verdict, lane B, s, search reached/targets) | after |
|---|---|---|
| mrdoob__three.js#34309~h3 | WITNESS (B WITNESS), 9.6 s, 30/30 | WITNESS (B WITNESS), 10.0 s, 30/30 |
| mrdoob__three.js#35012~m2 | WITNESS (B WITNESS), 58.1 s, 6/6 | WITNESS (B WITNESS), 60.5 s, 6/6 |
| bluewave-labs__Checkmate#3288~h1 | WITNESS (B WITNESS), 6.8 s, 6/6 | WITNESS (B WITNESS), 7.1 s, 6/6 |
| facebook__react#36859~h1 | WITNESS (B WITNESS), 5.2 s, 2/4 | WITNESS (B WITNESS), 5.6 s, 2/4 |
| nodejs__node#66154~h2 | PASS-bounded (B PASS-bounded), 105.6 s, 0/5 | PASS-bounded (B PASS-bounded), 92.9 s, 0/5 |
| mrdoob__three.js#34978~h2 | WITNESS (B WITNESS), 50.3 s, 2/2 | WITNESS (B WITNESS), 46.2 s, 2/2 |
| sveltejs__svelte#18326~h2 | WITNESS (B WITNESS), 17.8 s, 8/8 | WITNESS (B WITNESS), 18.9 s, 8/8 |

No verdict moves. The one for-in over an untyped parameter among these ids (34309~h3 `_extractPrimData`, `data`) stays
WITNESS. The node#66154~h2 PASS-bounded is the same on both trees, with the same reason (line 1623 unreached), and is
outside this reading. The table sizes the change and does not show a gain on the set. The gain is the masking removed:
`untyped_js_for_in totals`, 6 of 6 seeds.

Work files: `/root/da-bench/w9cl3/work` (trace.out, seeds.out, battery.out, pair-*.out, lib-break-*.out, test-*.out,
scripts/).
