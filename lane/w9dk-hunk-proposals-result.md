# w9dk-hunk-proposals: result

Lane `w9dk-hunk-proposals`, branch `lane/w9dk-hunk-proposals` from the shared head 5587638126, with the shared heads
d2745a81c6 (0ee41c43b8, no conflict) and f43db04b32 (e1097a6475; one conflict in search.mjs searchPlan: the head's
conversions condition kept, the proposals after it) merged. On e1097a6475 the listed pairs and suites are green again
(`pairs/merged-c992a20925.log`, the same tree before the message amend) and Checkmate#3304~h3 is WITNESS at
`data.port = 0` in both views (one.py, multi.py). Commits: 5879e32601 (the mechanism, the pair, the test, the break name,
the constants), ccbf97b6ae (design note), ca597a5746 (each expression pair evaluated; paired values ranked first; the
tried proposals named in the summary), 5afeec994c (note). Design note: `langs/ts/design/w9dk-hunk-proposals.md`.
Work dir `/root/da-bench/w9dk/work` (scripts, checkouts, rows, census).

## 1. The census

`scripts/census.py <run dir>`: the units whose cause record marks a hunk `cause: false` with its side alone
PASS-bounded, and per such hunk what its text holds (`census-hard.md`, `census-dev.md`).

- `hard-all-f2ddb887d4-daa34681e63c-1`: 49 units, 105 such hunks, 9 of them planted, 96 the pull request's own; every
  one sits in a unit where another hunk is the cause. Text read for 51 (the planted from mutant.patch; the PR's
  head-side lines from a checkout of the PR head on disk; a deletion has no head text). Of those 51: a default 10, a
  callback 6, a bound 4, a try/cleanup 3, arithmetic with a literal 1, a comparison with a literal 1, none of the forms
  32 (type-only lines, test expectations, plain calls).
- `dev-f2ddb887d4-daa34681e63c-1`: 14 units, 24 hunks, 1 planted (a JSX literal `size={24}` → `25`, none of the forms).
- `hard-all-cc324c1c28-dac7578e2a57-1` holds no cause records yet (only its id lists); the frozen dev records
  (`d3/calib/records/lean`) carry no cause stage (0 of 447).
- Of the 11 ledger ids, 9 are in that census; cline#14117~h2's planted hunk alone is a WITNESS and n8n#42438~h3's an
  ASK (their `cause: false` has another reading). The nine planted hunks, read from source and the before runs (table
  in the design note): 1 is this lane's class (Checkmate#3304: reached, every drawn value agrees), 1 is the class with
  the difference then masked by the world (gemini-cli#27570), 1 is equivalent on every input (typescript-go#4493: the
  extra iteration reads `props[props.length]`, which `prop !== undefined` skips), 6 are reach misses (no input runs
  the planted line).

## 2. The mechanism

Per hunk of the unit, the expressions its two sides hold on the hunk's lines; an expression the other side holds as is
proposes nothing. Each changed form (`||`, `??`, `&&`, a parameter or binding default, a comparison or arithmetic with
a literal, a bound over `.length`, a conversion, a function of the language) names values on the input path its read
takes (a parameter, a destructured key, a member chain, through a local alias). When both sides compute the same read
by an operator or a function of the language, the pair is evaluated with them and only the values on which the two
answer differently are proposed (`data?.port || D` vs `?? D`: 0, '', false, NaN; `Number.isInteger` vs
`Number.isSafeInteger`: 2^53, 1e21, ±MAX_VALUE). At most `HUNK_PROPOSALS` = 8 per hunk, the paired first; each tried on
at most `PROPOSAL_INPUTS` = 2 inputs that ran the hunk (a goal hunk past a witness), first among the entry's changes,
only where the declared type admits it; the input search does not stop at `every target branch reached` while one is
left. Hook: `exec/search.mjs` (`searchPlan` carries them in `literals.proposals`, `changesOf` emits them,
`searchInputs` tries them), one argument in `exec/run.mjs` (`proposed: sPlan.literals.proposals`).
`LEAN_BREAK=w9dk-hunk-proposals`.

## 3. Red then green

- `tests/pairs/hunk_proposals` (`node tests/run.mjs --pair hunk_proposals`: 2 checks pass; `tests/lib-break.mjs --pair
  hunk_proposals`: the row `portFields WITNESS -> PASS-bounded` under the break). `probeDefaults` has two hunks: a
  `|| DEFAULT_PORT` → `?? DEFAULT_PORT` default and a label every input shows. Under the break the first hunk is
  `reached, no difference within the bound` and the witness is the label's; with the mechanism the first hunk has its
  own witness at `arg0.data.port set 0` (parent 80, candidate 0). `portFields` is that hunk alone (the cause stage's
  reading): PASS-bounded under the break, WITNESS with it.
- The brief's red named a conversion that agrees on integer strings and differs on `'1e3'`. On this head a changed
  conversion is already drawn on its family's values (lane w9aj); five such shapes were all WITNESS before this lane
  (`scratch/a` to `scratch/f` in the work dir), so the pair uses the measured `||`/`??` form instead. The conversion
  pairing is tested in `tests/w9dk-hunk-proposals.mjs` part 1 (`parseInt(s, 10)` vs `Number(s)`: only values they
  answer differently, `'1e3'` among them).
- `tests/w9dk-hunk-proposals.mjs`: 18 checks pass; `--break` exit 1.
- `tests/search-inputs.mjs` was red on the shared head itself (search_boundary: every target reached, stopped before
  2^53; the same output on 5587638126 and on this lane before the pairing) and is green now (16 checks; `--break` still
  exit 1): `Number.isInteger` vs `Number.isSafeInteger` over `r.id` proposes the values they part on.

## 4. The listed pairs (on the merged tree ca597a5746, JOBS=1, one at a time)

hunk_proposals, hunk_exit, hunk_masked, hunk_inert, hunk_single, proposal_constraints, observed_opaque,
observed_untyped, observed_stubbed, observed_none: all PASS. Suites: w9cw-hunk-witnesses 25 pass, w9cz 'every check
passed', w9cl2 15 pass, search-inputs 16 pass, `tests/opaque-unit.mjs --break` exit 1. Log:
`/root/da-bench/w9dk/work/pairs/merged-ca597a5746.log`.

## 5. The 11 ids (one.py: PR head against the mutant, the planted hunk alone; n 30; before = the shared head d2745a81c6 frozen in my worktree, after = ca597a5746)

`scripts/one.py` is `/root/da-bench/w9bx/work/scripts/one.py` (read) as w9dh adapted it: the same `hard_check` call, the
checkouts under my work dir (w9bx's are gone), TMPDIR under the work dir, the full verdict kept.

| id | kind | before | after | the gain, and the witness's site |
|---|---|---|---|---|
| Checkmate#3304~h3 | numeric-conversion | PASS-bounded 16.8 s | **WITNESS** 7.4 s | the planted hunk 57 (`data?.port \|\| 80` → `?? 80`): input `data.type = "port"`, `data.port = 0`, field outcome; parent 80, mutant 0. Also in the benchmark's two-hunk view (`scripts/multi.py`, merge base vs head+mutant): before hunk 57 `reached, no difference`, after hunk 57 `witness` at the same input beside the PR hunk 74-83's own |
| Checkmate#3398~h3 | callback-effect | PASS-bounded | PASS-bounded | not reached: every input throws before line 100 |
| cline#14117~h2 | changed-default | WITNESS | WITNESS | already a witness alone (the cause stage's `cause: false` is not this class) |
| cline#14359~h3 | dropped-cleanup | PASS-bounded | PASS-bounded | not reached: the catch's guard never true |
| gemini-cli#27570~h2 | changed-default | PASS-bounded | PASS-bounded | the proposal (the parameter absent) runs; the world masks the difference (30 inputs per proposal tried in an experiment: none differ) |
| gemini-cli#29612~h3 | deep-boundary | PASS-bounded | PASS-bounded | not reached (a rendered unit; `stats` is computed inside it) |
| typescript-go#4493~h2 | loop-bound | PASS-bounded | PASS-bounded | not reached, and equivalent on every input |
| three.js#34502~h2 | loop-bound | PASS-bounded | PASS-bounded | not reached: needs a descriptor with textures and `color` true within 30 inputs |
| n8n#41972~h2 | dropped-cleanup | PASS-bounded | PASS-bounded | not reached: the catch never entered |
| n8n#42117~h2 | option-variant | PASS-bounded | PASS-bounded | not reached |
| n8n#42438~h3 | callback-effect | ASK | ASK | unchanged |

Gain: 1 of 11 (Checkmate#3304~h3), a real difference at the planted hunk. The other ten are not this class (six reach
misses, one world-masked, one equivalent, one already a witness, one ASK); the brief's hypothesis that the 11 share one
cause holds for one.

## 6. The quick set

`bash /root/runs/quick-branch.sh` with `--jobs 2` (my copy, `scripts/quick-branch-j2.sh`; the lead's hardcodes 4),
`--no-lock`, launched at a one-minute load of 24, on 5afeec994c (= ca597a5746 + the note):
`/root/da-bench/lead-quick/hour/quick-w9dk-hunk-proposals-5afeec994c-1/hour.md`, wall 110.2 min.

| | lead base quick-c8eb6a1eef-lead-1 | 5afeec994c |
|---|---|---|
| completed | 17 of 20 | 20 of 20 |
| record (WITNESS row on the mutated unit) | 17 | 17 |
| rendered | 19 | 19 |
| outcome differs on the intersection | | none |

No regression at the record or rendered level; the comment sets differ on 22 of 27 instances (texts, not verdicts). The
quick set holds no instance of this lane's class, so no gain is expected or claimed there.

## 7. What is left

- The reach misses (6 of the 9 planted): the reach and world searches' (w9i, w9l, w9bd), not a value a hunk names.
- gemini-cli#27570: a proposal that changes a value the world then masks starts no world climb (a parameter default
  is no value site of w9l's infection).
- The census of the PR's own 96 hunks needs both sides' text; only the head side was on disk for 51.
