# w9cw-hunk-witnesses: result

Lane `w9cw-hunk-witnesses`, branch `lane/w9cw-hunk-witnesses`, from the shared head 8a0b7d9b6e with `lane/w9ci-merge-w9bu`
(w9bd early exit, w9bf reach limits) merged at 4ff95daa43. Design: `langs/ts/design/w9cw-hunk-witnesses.md`. Work dir:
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

(filled below as they land)

## 4. The two ids and the after-table

(filled below as the measurements land)

## 5. The quick set

(filled below)
