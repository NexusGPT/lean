# w9dk: inputs proposed from what a changed hunk's two sides disagree on

Lane w9dk-hunk-proposals, from the shared head 5587638126. One mechanism behind `LEAN_BREAK=w9dk-hunk-proposals`
(registered in `tests/break.mjs`). Code: `exec/hunk-proposals.mjs` (new), `exec/search.mjs` (`searchPlan`, `changesOf`,
`proposalChange`, `searchInputs`), one argument in `exec/run.mjs` (the input search's call hands it
`proposed: sPlan.literals.proposals`). Test: `tests/w9dk-hunk-proposals.mjs` (`--break`: red). Pair:
`tests/pairs/hunk_proposals` (its lane B break row in `tests/lib-break.mjs`).

## The gap

On the wide hard run `hard-all-f2ddb887d4-daa34681e63c-1`, 11 misses are `witness/edit-not-a-cause`: lean's WITNESS
comes from the pull request's own hunks, and the cause stage finds the planted hunk kept alone PASS-bounded (9 of the
11; on cline#14117~h2 the planted hunk alone is a WITNESS and on n8n#42438~h3 an ASK, so those two are not this class).
Lane w9cw makes the search go on past the first witness for the hunks with no witness; what it draws there is what it
drew before: the declared types' values, the unit's literals, the observed calls (w9cz), the proposals of w9cl2. A hunk
whose two sides compute the same value on every such input stays `reached, no difference within the bound`.

## The census (`/root/da-bench/w9dk/work/scripts/census.py`, `census-hard.md`, `census-dev.md`)

The units whose cause record marks a hunk `cause: false` with its side alone PASS-bounded:

| run | units | such hunks | planted | the pull request's | text read |
|---|---|---|---|---|---|
| `hard-all-f2ddb887d4-daa34681e63c-1` | 49 | 105 | 9 | 96 | 51 (the planted from mutant.patch, the PR's from a head checkout on disk; a deletion has no head text) |
| `dev-f2ddb887d4-daa34681e63c-1` | 14 | 24 | 1 | 23 | 1 |
| `hard-all-cc324c1c28-dac7578e2a57-1` | (no cause records yet: the run directory holds only its id lists) | | | | |
| the frozen dev records `d3/calib/records/lean` | (no cause stage: 0 of 447 records carry `cause.hunks`) | | | | |

Every such hunk sits in a unit where another hunk is the cause. Per hunk, what its text holds (regular expressions over
the hunk's lines, a hunk may hold several): on the hard run, of the 51 read, a default (`??`, `||`, a parameter or
destructuring default, an option read) 10, a callback 6, a bound (`.length`, `.size`) 4, a try/catch or a cleanup call
3, arithmetic with a literal 1, a comparison with a literal 1, none of these 32 (a type-only line, a test file's
expectation, a call or a declaration). The nine planted hunks, read from their source and the before runs:

| id | the planted hunk | its text holds | why lean misses it alone (before) |
|---|---|---|---|
| Checkmate#3304~h3 | `data?.port \|\| 80` → `?? 80` | a default | the search keeps an input that reaches the port case, then stops at `every target branch reached`; no run had a present falsy port |
| gemini-cli#27570~h2 | `wrapsAround: boolean = false` → `= true` | a default | the parameter absent changes `effectiveWrapsAround`, which the world's answers (the config's fakes) keep from the result |
| gemini-cli#29612~h3 | `stats.addedLines > 0` → `>= 0` | a comparison with a literal | not reached: `stats` is computed in the component, the branch at line 267 never takes its false side |
| typescript-go#4493~h2 | `i < props.length` → `<=` | a bound | not reached (`props` from a module table never present); and `props[props.length]` is undefined, which the loop's own `prop !== undefined` skips: the two sides agree on every input |
| three.js#34502~h2 | `i < descriptor.textures.length` → `<=` | a bound | not reached: `color` never true with a descriptor holding textures within the input bound |
| Checkmate#3398~h3 | `form.reset(defaults);` dropped in an effect | a callback | not reached: every input threw before line 100 |
| cline#14359~h3 | a cleanup call dropped in a catch | a try/cleanup | not reached: `runtimeCommitted && previousEnvironmentId !== id` never true |
| n8n#41972~h2 | a cleanup call dropped in a catch | a try/cleanup, a callback | not reached: the guard at line 93 taken, the catch never entered |
| n8n#42117~h2 | a changed string literal argument | none of the forms | reached on no input that completes it |

So of the nine, one is the class this lane names (the hunk runs, and its two sides agree on every value drawn), one
more is that class with the difference then masked by the world, one is equivalent on every input, and six are reach
misses: no input runs the planted line. The rule below is for the first class, for any form; the reach misses belong
to the reach and world searches (w9i, w9l, w9bd).

## The mechanism

**The expression pairs** (`exec/hunk-proposals.mjs hunkProposals`). For each hunk of the unit (search.mjs
`changedLines`' Myers hunks, `searchPlan`'s `hunks[id].unit`), the expressions each side holds on the hunk's own lines
are collected; an expression whose text the other side also holds is not changed and proposes nothing. Each changed
expression's form names the values that separate it, on the read it takes:

| form | the read | the values proposed |
|---|---|---|
| `x \|\| d`, `x ?? d` | x | absent, null, 0, '', false, NaN, the default when a literal |
| `x && y` | x | absent, null, 0, '', false, NaN |
| a parameter or destructured binding with a default | the binding | absent, either side's default |
| `x OP n` (a comparison, n a number literal) | x | n, n - 1, n + 1 |
| `x OP s`, `x OP null` | x | s; absent and null |
| `x.length OP n`, `i OP x.length` | x | the list cut or grown to n, n ± 1; to 0, 1, 2 |
| `x OP n` (arithmetic with a number literal) | x | 0, n, -n |
| a conversion (lane w9aj's families) | each read it takes (`flowsInto`) | the family's values |
| a function of the language on each side over one read (a conversion, `Number.isInteger`, `Number.isSafeInteger`, `isNaN`, `Math.*`, `String`, `Boolean`, ...) | the read | the families' values and the edges of the safe integers and of the doubles (the pool the pairing evaluates) |

**The pairing.** Every form above except the bounds over `.length` is also a function of its read, computed by the
language's own operator or function (`x || D`, `x ?? D`, `x > 10`, `x + 1`, `Number(x)`, a default `x === undefined ? d
: x`; an operand no literal gives is one stand-in per text, the same on both sides). When both sides compute the same
read that way (an expression pair), the values proposed are only those on which the two answer differently, evaluated
over both forms' values (and, for functions of the language, the pool): `data?.port || D` against `?? D` proposes 0,
'', false, NaN and never absent or null (both give D there); `limit > 10` against `>= 10` proposes 10; a default
`= false` against `= true` proposes the parameter absent. These values are `paired` and rank first (tier
`PROPOSAL_TIER - 1`); a form with no evaluable twin on the other side (a line only one side holds, a bound) proposes
its form's values after them (`PROPOSAL_TIER`). A function of the language with no twin proposes nothing.

A read is a member chain (`data?.port`, `a['k'].b`) from a name the unit binds from its parameters: a parameter
`[i]`, a key of a destructured parameter `[i, k]`, a local `const x = <read>` or `const { k } = <read>` (followed while
new names bind). A read lean cannot place on an input (a module table, `this`, a call's result) proposes nothing. Per
hunk at most `HUNK_PROPOSALS` (8) values, the paired before the unpaired, and within each the reads in turn (each
read's first value before any read's second).

**The draw** (`exec/search.mjs`). `searchPlan` carries the proposals in `literals.proposals`, each with the targets of
its hunk (`hunksOfTarget`). `changesOf` emits a proposal as a change of its leaf at `PROPOSAL_TIER` (-1, before every
tier of the declared types) only where the declared type admits it (`fits`; the absent value deletes an optional key or
leaves out an optional parameter, a length cuts or grows the list): a proposal never adds an input the type forbids.
`searchInputs` (given `proposed`) lists a proposal on an entry only when the entry's run hit a target of the
proposal's hunk (it ran the hunk), past a witness only for a goal hunk (w9cw's goals: no witness yet), each proposal on
at most `PROPOSAL_INPUTS` (2) such entries. It no longer stops at `every target branch reached` (by the draws or by the
search) or at `no target branch` while a proposal is left: from that point only the proposals run, on the entries that
ran their hunk, and the stop it would have given is the stop it gives. The summary carries
`proposals: { tried, witness? }`. A witness from a proposal is lane B's as every search witness is: two real runs and a
replay on fresh environments.

The hook is the smallest one the search has: the plan's literals already reach `changesOf`, so the proposals ride
there; the one edit outside search.mjs is the argument `proposed` in run.mjs's call of `searchInputs`, which the stop
rule needs before any entry is opened.

## Bounds

- `HUNK_PROPOSALS` = 8, `PROPOSAL_INPUTS` = 2 (design/constants.md): at most 16 runs per hunk, inside the input bound
  `n` and `SEARCH_SHARE` (and, past a witness, `REACH_CEILING`); no new time bound. On gemini-cli#27570 thirty inputs
  per proposal gave no difference where two gave none (the difference is masked by the world, not missed by the
  draw), so two stays.

## Red then green

- The brief's red pair named a conversion that agrees on every integer string and differs on `'1e3'`. On this head a
  changed conversion is already drawn on its family's values (lane w9aj: the draws' boundary and the input search's
  tier-0 leaf changes); five shapes of it (a plain parameter, nested guards, a destructured parameter, an options object
  behind a switch, a twenty-member kind union) were all WITNESS before this lane. The pair uses the measured form
  instead, the one Checkmate#3304~h3 has: `||` against `??`, here with a named default (`DEFAULT_PORT`) the w9aj fallback
  family (`x || <number literal>`) does not read.
- `tests/pairs/hunk_proposals`: `probeDefaults` holds the default's hunk and a label's hunk every input shows. Under the
  break its record says the default's hunk is `reached, no difference within the bound` (the witness is the label's);
  with the mechanism the default's hunk has its own witness at `arg0.data.port set 0` (parent 80, candidate 0).
  `portFields` is the default's hunk alone (the cause stage's reading of the hunk kept alone): PASS-bounded under the
  break, WITNESS with it (the pair's lane B break row).
- `tests/search-inputs.mjs` was red on the shared head itself (`search_boundary`: the search reached every target and
  stopped before the 2^53 boundary; lane w9dh's note). `Number.isInteger` against `Number.isSafeInteger` is a pair of
  the language's functions over `r.id`: the values they answer differently are proposed, and the test is green
  (`arg0.id set 1e+21`).

## Measured

The 11 ids through `one.py` (PR head against the mutant: the planted hunk alone; n 30), before = the shared head
d2745a81c6, after = ca597a5746 (rows in `/root/da-bench/w9dk/work/out/`):

- Checkmate#3304~h3: PASS-bounded → **WITNESS**, at the planted hunk 57: input `data.type = "port"`, `data.port = 0`
  (parent `0 || 80` is 80, mutant `0 ?? 80` is 0). In the benchmark's own view (merge base against head + mutant, the
  unit's two hunks; `scripts/multi.py`) hunk 57 goes from `reached, no difference within the bound` to `witness` at
  the same input, beside the pull request's hunk 74-83: the ledger's `witness/edit-not-a-cause` reading for this id.
- The other ten unchanged (six reach misses, gemini-cli#27570 masked by the world, typescript-go#4493 equivalent,
  cline#14117 already a witness alone, n8n#42438 an ASK). Seconds per id fell on this run against the head's (the load
  differed: 40 against 110), so no time claim is made.
- `tests/search-inputs.mjs`, red on the head (search_boundary), green.
- The quick set: `lane/w9dk-hunk-proposals-result.md`.

## What it does not do

- It reads no repository, mutation kind, unit name, truth or bench file: the forms are the language's.
- It does not reach a hunk: a proposal runs only on an input that ran its hunk. Six of the nine planted hunks above are
  never run by any input; they are the reach and world searches' (w9i, w9l, w9bd).
- It does not carry a proposal's infection into the world search (gemini-cli#27570: the absent parameter changes a
  value the world then masks; the parameter's default is no value site of w9l's infection, so no climb starts there).
- The proof lane is unchanged.
