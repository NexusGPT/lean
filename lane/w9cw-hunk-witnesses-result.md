# w9cw-hunk-witnesses: result

Lane `w9cw-hunk-witnesses`, branch `lane/w9cw-hunk-witnesses`, from the shared head 8a0b7d9b6e with `lane/w9ci-merge-w9bu`
(w9bd early exit, w9bf reach limits) merged at 4ff95daa43; the shared head ecc30c5919 (w9ci landed) merged at 6128a41d2a
with no conflict (the same content). Design: `langs/ts/design/w9cw-hunk-witnesses.md`. Work dir:
`/root/da-bench/w9cw/work` (`census.py`, `census-dev.py`, `pairs.sh`, `measure/multi.py`, `measure/one.py`,
`tests/battery.sh`, the outputs beside them). Model: Claude Fable 5.1. Machine: load 50 to 100 on 32 cores throughout,
`nice 15`, single checks and one battery at a time while `/root/runs/LIFT` existed.

## 1. The census (before): units with 2 or more hunks, and what the witness covers

Over the cause records (`cause/instances/*/lean/*.json`, `lean_rows[].cause.hunks[]`, `cause` true or false per hunk) of
the two runs; `python3 -I /root/da-bench/w9cw/work/census.py <run>` (output: `census-before.txt`). "Why" is read from the
record alone, per hunk with `cause` false of a subset row: `reached, equal` when a witness's `reached` lists a changed
statement of the hunk; `after an exit (throw | return)` when every witness site lies before the hunk, with the first
witness's completion; `before the site, not completed` when every site lies after it; else `unknown`.

| run | WITNESS rows with cause hunks | 2+ hunks | witness on all | on a subset | on none |
|---|---|---|---|---|---|
| hard, `hard-c509c4c9a9-da44f7c3da13-1` | 47 | 35 | 13 | 21 | 1 |
| 75-bug slice, `s75-c8eb6a1eef-da86783d30f9-1` | 102 | 73 | 24 | 49 | 0 |

Why the other hunks were never witnessed (the subset rows, per hunk with `cause` false):

| run | after an exit | of them a throw / a return / completion unknown | reached, equal | before the site, not completed | unknown |
|---|---|---|---|---|---|
| hard | 25 | 11 / 12 / 2 | 10 | 6 | 3 |
| 75-bug slice | 31 | 12 / 2 / 17 | 18 | 15 | 15 |

The two ids of the brief in that table: immich#32498~h3 `getAssetActions` (hunks 153 cause true, 227 cause false: after
an exit, a throw); svelte#18330~h3 `read_declaration` (80-85 and 88-89 cause true; 127-136 and 145 cause false: after an
exit, a return). The search's share cannot be read from these records (the cause stage keeps the row's keys, not lane B's
bound); the after-table below reads it from lean's own record.

The 8 dev PRs (`cline#13827, react#36786, gemini-cli#26655, immich#32498, three.js#34585, n8n#42112, n8n#42174,
svelte#18881`; the frozen records `d3/calib/records/lean`, lean dbe9a32f, no cause stage there): the hunks of merge base
to head computed as the cause stage computes them (difflib, no context) from the blob checkouts, a hunk covered when a
witness's candidate or parent site line lies in it (`census-dev.py`, output `census-dev-before.txt`):

| WITNESS pair rows | 2+ hunks | site in all | in a subset | in none (a downstream site) |
|---|---|---|---|---|
| 118 | 69 | 1 | 38 | 30 |

The uncovered hunks of the subset rows: 118 after the sites, 77 before them (no `reached` in those records). The 30
rows with no site in any hunk are the case rule 1's reversion attributes.

## 2. The mechanism: the pairs, red then green

`bash /root/da-bench/w9cw/work/pairs.sh <tree> <tag>` runs the four units through `exec/run.mjs` (`--n 30 --seed 1
--no-project`); the base is the worktree of 4ff95daa43 (the shared head with w9ci), the head this lane's tree.

| pair, unit | rule | base (4ff95daa43): witnesses (field@candidate line) | head: witnesses, each with its hunk | head: `bound.hunks` |
|---|---|---|---|---|
| `hunk_exit summary` | 2, behind an exit | outcome@13, trace@13 (hunk 2 at line 20 never seen) | outcome@13 h0, trace@13 h0, outcome@20 h1 (source world, an exit climb: `label()#3 = fake, label()#3.deprecated = undefined, label()#4 = fake`) | 13-14 witness; 20 witness |
| `hunk_masked register` | 2, masked; 3 (trace regions) | trace@16, outcome@7, trace@16 (hunk 2 at line 18 never seen) | trace@16 h0, outcome@7 h0, trace@16 h0, trace@9 h1 (source world, `arg0.count()#1 = lit:7`, a later trace region at the callee's add, attributed by reversion at the site) | 16 witness; 18 witness |
| `hunk_inert sizes` | 1 (reversion), 4 | outcome@7 (no record) | outcome@7 h1 (by reversion) | 4 reached, no difference within the bound (ran 30 of 30); 6 witness |
| `hunk_single price` | no regression | outcome@4 | outcome@4 h0 (by site): the same verdict, witnesses and sites as under every break of the lane | 4 witness |

Breaks (`tests/break.mjs`): `hunk-attribution`, `hunk-objective`, `hunk-trace-regions`, `hunk-record`.
`tests/w9cw-hunk-witnesses.mjs`: 25 checks pass; `--break`: exit 1 (part 2's record check fails first, then parts 3 to 5).

## 3. The checks

The battery (`/root/da-bench/w9cw/work/tests/battery.sh`, `nice 15`, `JOBS=2`, heap 3 GB, load 70 to 100; outputs in
`tests/*.out`, one line each in `tests/log.txt`), on the lane's tree before the final merge (d6109d20dd; the merge changed
no file):

```
w9cw-break exit 1 5 s :: w9cw-hunk-witnesses: FAIL hunk_single: the record names the one hunk witness, at its site (undefined)
opaque-unit-break exit 1 0 s :: FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
w9bd-early-exit exit 0 34 s :: w9bd-early-exit: 19 checks pass
w9bf-reach-limits exit 0 21 s :: w9bf-reach-limits: 35 checks pass
search-inputs exit 1 17 s :: Node.js v24.22.2
w9bm-world-decided exit 0 31 s :: w9bm-world-decided: 26 checks, 0 failed
w9bu-merge exit 0 3 s :: w9bu-merge: 13 checks pass
w9bs-bounded-runs exit 0 2 s :: w9bs-bounded-runs: 20 checks pass
w9bb-hard-ask exit 0 50 s :: w9bb-hard-ask: 7 checks, 0 failed
w9bk-cpu-budget exit 0 158 s :: w9bk-cpu-budget: 9 checks, 0 failed
new-unit-test exit 0 221 s :: new-unit-test: 65 checks, 0 failed
```

After the merge of ecc30c5919 (6128a41d2a): `node tests/w9cw-hunk-witnesses.mjs` 25 checks pass; `--break` exit 1 (the
line above); `node tests/opaque-unit.mjs --break` exit 1.

`tests/search-inputs.mjs` is red on the shared head, not from this lane. Under the battery's load it failed at
`search_nested_literals: two runs with the search byte-equal` (a wall-time bound); alone (`search-inputs-2.out`) it fails at
`search_boundary: check.mjs WITNESS, the certificate's witness from the search (PASS-bounded, ...)`. The same check on
three trees (`LEAN_SEARCH=1 node check.mjs --parent tests/pairs/search_boundary/parent.ts --candidate .../candidate.ts
--unit refKey --n 30 --no-project --dafny-seconds 30`):

```
base   (4ff95daa43) PASS-bounded PASS-bounded search {'stop': 'every target branch reached', 'tried': 11, 'targets': 14, 'reachedByDraws': 12, 'reached': 14, 'kept': 1} witness null
shared (8a0b7d9b6e) PASS-bounded PASS-bounded search {'stop': 'every target branch reached', 'tried': 11, 'targets': 14, 'reachedByDraws': 12, 'reached': 14, 'kept': 1} witness null
head   (this lane)  PASS-bounded PASS-bounded search {'stop': 'every target branch reached', 'tried': 11, 'targets': 14, 'reachedByDraws': 12, 'reached': 14, 'kept': 1} witness null
```

Two runs of `search_nested_literals route` with the search on this lane's tree are byte-equal when run alone (`cmp` of
`/root/da-bench/w9cw/work/out/det_1.json det_2.json`: equal; `det2_a/b`: equal).

## 4. The two ids and the after-table

Two settings, both with lean's `--n 30 --seed 1` on the unit alone, the checkouts under
`/root/da-bench/w9ct-behaviour-records/work/checkouts` (the PR head):

- `one.py` (`/root/da-bench/w9cw/work/measure/one.py`, a copy of w9bx's with the checkout path; `hard_check.check_one`):
  parent = the PR head's file, candidate = the head with the planted edit: the unit has **one hunk**, the planted one.
- `multi.py` (`/root/da-bench/w9cw/work/measure/multi.py`): parent = the merge base's file, candidate = the head with the
  planted edit, as the benchmark's pr.mjs sees the unit: the PR's hunks plus the planted one. On the shared head it
  reproduces the hard run's rows (the ledger's sites 153 and 80/96/89/99).

Trees: shared = 8a0b7d9b6e (`/root/da-bench/w9cw/work/shared`), base = 4ff95daa43 (the shared head with w9ci),
head = this lane (d6109d20dd for `final`, the same lean files as 6128a41d2a).

| id (planted hunk) | one.py shared | one.py base | one.py head | multi shared | multi base | multi head |
|---|---|---|---|---|---|---|
| immich#32498~h3 (227) | PASS-bounded 20.9 s, `unreached` names 227 | WITNESS 18.4 s (w9ci's exit climb, the planted hunk) | WITNESS 31.1 s (the planted hunk) | WITNESS 24.8 s: sites 153 (4) | WITNESS 48.8 s: sites 153 (4), drives 472, 537 | WITNESS 56.2 s: sites 153 (4), drives 472, 537, all attributed to hunk 153; hunk 227 **reached, no difference within the bound** (69 of 90 runs ran it) |
| svelte#18330~h3 (145) | PASS-bounded 37.8 s, `unreached` 145 | PASS-bounded 40.7 s, `unreached` 145 | PASS-bounded 57.3 s, `unreached` 145 | WITNESS 56.1 s: sites 80, 96, 89, 99 | WITNESS 55.4 s: the same | WITNESS 46.4 s: the same sites, attributed to hunks 80-85 (80, 96 and 99 by reversion at the site) and 89-90; hunks 127-136 and 145 **unreached** (0 of 90 runs) |

The after-table per hunk (lean's own `bound.hunks` on this lane, the multi setting; before: the cause stage's flags of the
hard run and the record's sites):

| id, unit | hunk (candidate lines) | before: cause stage / lean's record | after: lean's record (`bound.hunks`) |
|---|---|---|---|
| immich#32498~h3 getAssetActions | 153 | cause true; witness sites 153 | witness (inputs 0, 1, 3; site outcome 153), ran 88 of 90 |
| | 227 (planted) | cause false; nothing | reached, no difference within the bound: ran 69 of 90; the search past the witness took it as its goal (8 draws infected at it, 30 world tries, 8 moves kept, every divergence at 153's sites) |
| svelte#18330~h3 read_declaration | 80-85 | cause true; sites 80, 96, 99 | witness (inputs 0, 4, 23), ran 60 of 90 |
| | 89-90 | cause true; site 89 | witness (input 19), ran 48 of 90 |
| | 127-136 | cause false; nothing | unreached (0 of 90) |
| | 145 (planted) | cause false; nothing | unreached (0 of 90): 22 goal targets for the input search (30 tries, input bound), 4 exit climbs of the world search (30 tries, 3 moves kept, none reached the change) |

What stops each, read from the code and the records: svelte's path to 145 passes `parse_statement_at(parser,
parser.template, start)` (line 94), which throws on every drawn template, then `parser.loose` and
`find_matching_bracket(parser.template, start, '{')` (98): a world answer that must be a string holding a bracket, no
move of the menu; the record now says `unreached` for 127-136 and 145 instead of nothing. immich's 227 (`Number` to
`parseFloat` inside an action's `onAction`) runs in the drives on 69 of 90 runs; the world search for it found a
divergence on each of its 30 tries and every one was attributed to 153 by reversion (the `drives` field names one site
per input, the first differing drive record, and later records no longer line up once 153 changed what the unit handed
out: the same first-difference shadow the trace regions remove for the trace, not yet for the drives). The hunk's
record says reached and equal, which is what the cause stage also found (A run PASS-bounded).

The three other hard subset ids with a checkout (Checkmate#3288~h1, n8n#41805~h1, n8n#41825~h3) cannot be measured
this way: their edited unit is new in the PR (lean's NEW path, no parent at the merge base; Checkmate's file does not
exist there). The after-table for the rest of the census needs checkouts of 11 more hard parents and the 75-bug slice's
mutants: `python3 -I /root/da-bench/w9cw/work/measure/multi.py <lean tree> <id>` per id once
`/root/da-bench/w9ct-behaviour-records/work/checkouts/<parent>` exists (blobless, `git fetch --depth 1
--filter=blob:none origin <merge base> <head>`), reading `hunks[]` of its output; disk stood at 50 GB free today, 10 GB
above the stop line, so I did not add checkouts.

## 5. The quick set

Not run by 16:05: the lead's quick slot (`/root/da-bench/lead-quick/hour/`, a folder without `hour.md`) was held from
13:37 on by `quick-w9cp-5508c2f451-1` (no process left, no `hour.md`), then `quick-w9cp-2dcfb402d4-1`, then
`quick-lead-cold-load-e676aabfc4-1`, with another lane's quick run (w9cq) on the machine beside them. A waiter is left
running (`/root/da-bench/w9cw/work/quick.sh 6128a41d2a`, log `quick.log`): when no folder lacks `hour.md` and
`/root/runs/LIFT` exists it runs the lead's script; its output lands in `/root/da-bench/lead-quick/hour/quick-w9cw-6128a41d2a-1/hour.md`
and `/root/da-bench/lead-quick/quick-w9cw-6128a41d2a-1.out`. To run it by hand (the lean files of 6128a41d2a and of the
branch head 84e5bc3874 are the same; only `lane/` differs):

```
bash /root/runs/quick-branch.sh w9cw /root/lanes/w9cw-hunk-witnesses/tree 6128a41d2a
```

The bar: "comment set equal" or "0 neither" against `quick-c8eb6a1eef-lead-1`, and no side's lean wall over 1.5x the
base's (the base's slowest lean sides: three.js#35267~m1 292 s, ~m3 290 s, ~m2 284 s, #35267 278 s, react#37104 261 s).
What this lane adds per witnessed multi-hunk unit, for the wall: the reversions (one side's run per hunk on an input with
a downstream site, once per input, at most 8) and the world search past a witness (at most the quarter the world search
has, within what is left of `REACH_CEILING`, at most `n` tries); on the two ids the unit's check went from 48.8 to 56.2 s
(immich) and 55.4 to 46.4 s (svelte) against the base with w9ci.
