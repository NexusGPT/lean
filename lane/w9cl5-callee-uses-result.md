# w9cl5-callee-uses: result

Branch `lane/w9cl5-callee-uses`: 171e3df3c8 (code, pair, design note), merged with the shared head 5587638126 at
1d3830e260. Not pushed. **Status: partly done.** The mechanism, pair and breaks are in, and reach on formatError rose
(6 → 28 inputs past `getStackString`). **node#66159~m3 is matched 0 (PASS-bounded)** through hour.py. The quick set ran: **no MOVE**.

## 1. What the lever really was

w9cl4 named it "usage.mjs reads the unit alone, not through its callees". That is not quite it: usage.mjs already read
same-file callees one level down. `getStackString(ctx, err)` was read, and `err.stack` was in the tree. What was lost
is the **alias made by assignment**: `let stack; try { stack = error.stack } catch {}`. A local bound only at its
declaration's initializer, so `if (stack)` and `typeof stack === 'string'` said nothing of `err.stack`. formatError's
own `let message; try { message = err.message } catch {}` lost its tests the same way. Two further losses of the class
(a callee's callee; a callee handed a second value) are covered by the depth rule.

## 2. Census (scripts: `/root/da-bench/w9cl5/work/census/{rows.py,census.mjs}`, output `census-final.json`)

The rows are lean's rows with an untyped-js advice, from three sources:
- the 75 slice, s75-cc324c1c28: 13 rows;
- the wide hard run, hard-all-f2ddb887d4 (the cc324c1c28 hard run had no results yet): 7 rows;
- w9cl's dev and hard census rows: 71.

Files are at the instances' `commit`, read single-file (`--no-project`).

| | count |
|---|---|
| untyped parameters (units) | 150 (62) |
| handed to a same-file callee (units) | 40 (25) |
| usage tree gains with the rules | 11: assignment 4, depth 7 |
| of which on a missed unit | node#66159~m3 (slice, `err`, `tag`); node#66159~h2 (hard, `err`, `tag`); three.js#34309~h3 `_extractPrimData` (`data`, depth) |

The 4 assignment gains are formatError's `err` in m1, m2, m3 and h2: one unit, four instances. Of the depth gains,
only `tag` in formatError and `_extractPrimData`'s `data` sit on a missed unit. The dev records (lean dbe9a32f) hold
no proposal records, so the dev rows are w9cl's census rows.

## 3. Mechanism (exec/usage.mjs, design/w9cl5-callee-uses.md)

- **assigned** (`w9cl5-assigned`): `x = chain` binds a local the walk has bound to nothing yet.
- **depth** (`w9cl5-depth`): callees are read to depth 3, once per binding of their parameters (at most 64 readings).
  The **nearest reading decides**: a deeper callee only fills a node the unit and its first-level callees leave
  unshaped. Measured necessity: without it, depth 3 pulled node's `formatValue` into `err.stack` (every typeof, a
  record of byteLength/href/buffer first) and 14 fields into `ctx`, and seed 1 went from WITNESS (depth 1) to
  PASS-bounded.
- `LEAN_BREAK=w9cl5-callee-uses`: all off. `exec/proposed.mjs` needs no change. It reads the tree, so the proposal
  holds the key with a string: the pair's `err` is `{ stack: string }` (`{ stack: unknown }` under the break), and
  `res` is `{ code: number }` (none under the break).

## 4. Checks (JOBS=1, nice 15)

These were run on the merged tree, 1d3830e260.

| check | result |
|---|---|
| pair callee_uses (tests/run.mjs) | 3 of 3 PASS: stackLine, deepLine and secondLine WITNESS |
| tests/lib-break.mjs --pair callee_uses | 6 rows, 0 failed (red then green). Under w9cl5-callee-uses all three flip WITNESS → PASS-bounded; under w9cl5-assigned stackLine flips; under w9cl5-depth deepLine and secondLine flip |
| pairs untyped_js_proposed / untyped_js_for_in / proposal_constraints | 10 / 2 / 10 checks, all PASS |
| tests/lib-break.mjs untyped_js_for_in | 1 of 5 rows fails: byDay under w9cl-proposed-type stays WITNESS. It fails the same way on the shared head (w9cl3 and w9cl4 report it) |
| tests/w9cl-untyped-js.mjs, tests/w9cl2-proposal-constraints.mjs, exec/usage.test.mjs | 23 and 15 checks pass; usage.test passes |
| tests/opaque-unit.mjs --break | exit 1 |
| w9cl4's pair proposal_widening | not taken (§7). Its units on my tree, single-unit check.mjs: see §6 |

The first form of secondLine (a `'|'` literal) stayed WITNESS under the break: the search wrote `arg1.text = "|"`. It
was reworked to a length test the code's literals do not supply.

## 5. node#66159~m3 and the census units re-measured

formatError, project mode: w9cl4's repo copy, check.mjs n 30. The snapshots are frozen copies of the tree under
`work/snap`.

| seed | shared head (rules off: LEAN_BREAK=w9cl5-callee-uses) | lane head 171e3df3c8 (v2) |
|---|---|---|
| 1 | PASS-bounded, 6 inputs complete line 1953 | PASS-bounded, **28** complete |
| 2 | PASS-bounded | **WITNESS** (an environment program) |
| 3 | PASS-bounded | PASS-bounded (25 complete) |
| 4 | PASS-bounded | PASS-bounded |
| 5 | WITNESS (an environment program) | WITNESS |
| 6 | WITNESS (an environment program) | WITNESS |

The environment-program witnesses (seeds 2, 5, 6) are not traced to the planted edit: they may be the PR's own changes, as the uncurried form's were (§6). Count seed 2 as unverified.

- **hour.py**, harness seed (`/root/da-bench/w9cl5/hour/w9cl5-66159m3-1d3830e260`, --cause off, --work under my work
  dir): **matched 0**. Lean row PASS-bounded: "the records agree on the 28 input(s) that complete line 1953", cpu 569 s.
- **Why still no witness:** the planted edit (line 1953, a negated `if`) differs only when `keys` holds 'stack',
  'message' or 'name' as a list (or is a handle whose reads are traced). At n 30 all 30 inputs come from the boundary
  walk. `keys`'s boundary is `["", "x", draw]`: spec.mjs boundaryOf turns `keys.length !== 0` into strings even for a
  list. Its walk digit has radix 1296 to 2592, beyond n, so `keys` is `""` or `"x"` on every input. The lever is in
  spec.mjs and gen.mjs (outside my files):
  - a `.length` boundary of a list node should be drawn as lists (lengthsOf), not strings;
  - the walk's mixed radix starves the last parameter once the earlier ones carry boundaries. My rules gave `err`
    boundaries on stack, message and name, so `keys`'s digit moved from reachable to unreachable within 30 inputs.

  That is a cost of the rules on this unit, and the other side of the reach gain.
- **node#66159~h2** (hard, one.py on a blobless checkout at 0f7d877): PASS-bounded before and after. "the records
  agree on the N input(s) that complete line 2006": N = **6** on the shared head, **28** on the lane's rules. The
  reach is up and the verdict unchanged.
- **three.js#34309~h3** (`_extractPrimData`, a depth gain): WITNESS before and after (one.py). No change.
- **node#66159~m1, ~m2:** the same unit and the same `err` gain. They are WITNESS on the slice; I did not re-run them
  through hour.py. The pair runs and the sweep show no loss on the unit.
- **dev three.js#34585** (WebGLProgram `parameters`, depth, a tree change with equal counts) and **node#66154~h2**
  (`readableStreamBYOBReaderReadView`, an ASK unit): not re-run. Neither is a missed unit.

## 6. Tried and not landed (on the local branch `lane/w9cl5-uncurried-held`, 9de1ae6ad2 + 23b66a3b94)

**The uncurried method.** A call `IndexOf(list, k)` of a prototype method with its receiver made the first argument is
read as `list.indexOf(k)`. Such a callee is either a local bound to `uncurry(X.prototype.m)`, or a name whose type is
a generic of one library method's type (node's primordials, `UncurryThis<typeof Array.prototype.indexOf>`). The
method's owner gives the receiver's kind, and Object's methods test presence. Break `w9cl5-uncurried`; pair unit
shownCount, red then green.

| | without the uncurried rule | with it |
|---|---|---|
| w9cl4's units (shownKeys, label) | PASS-bounded | WITNESS (labelText stays WITNESS) |
| formatError, seeds 1-6 (snapshot v4) | — | WITNESS on all six, but every witness is the PR's own SuppressedError block (`ArrayPrototypePush` on a string `keys`, absent in the merge base), not the planted edit |
| node#66159~h2 | 28 inputs complete line 2006 | 2: `err` drawn holding `suppressed` makes the push throw on the string `keys` |

That is a regression, so the rule is **not landed**. It becomes right once spec.mjs draws a list node's length
boundary as lists. The held commits are 9de1ae6ad2 and 23b66a3b94, local only.

## 7. w9cl4's mechanism: taken, measured, dropped

Cherry-picked ee7f4022c5 onto 171e3df3c8 and swept formatError at seeds 1-6 (snapshot v3). The verdicts were
identical to those without it (v2): WITNESS at 2, 5 and 6. On seed 1 its addition never reaches `keys`: the walk
returns `keys`'s outer boundary (`""`, `"x"`) on all 30 inputs. Dropped, with no measured impact here. Its pair was
not taken.

## 8. Quick set

Run with `bash /root/runs/quick-branch.sh w9cl5 <tree> 1d3830e260` at a one-minute load of 29.7. Run name
`quick-w9cl5-1d3830e260a82ffc2682ff57a08e6f3a13e16767-1`; output in `/root/da-bench/w9cl5/work/quick.out`.

| | this run | quick-c8eb6a1eef-lead-1 |
|---|---|---|
| completed of 20 | 20 | 17 |
| M record / M rendered (all) | 17 / 19 | 17 / 19 |
| M record / M rendered on the 17-mutant intersection | 17 / 17 | 17 / 17 |

"Outcome differs on the intersection: none." **No MOVE.** The extra completions and the differing comment set are
measured against an older base, so they are not attributable to this lane. The set's units are not this class.

## Decision for the lead

The landed rules raise reach on the class's units: formatError gets past `getStackString` on 28 inputs of 30 instead
of 6, at m3 and at h2's line 2006. They add pair-level witnesses (stackLine, deepLine, secondLine) and lose nothing
measured. They move no benchmark verdict: m3 matched 0, h2 PASS-bounded, quick set no MOVE. Whether reach without a
verdict counts as impact is your call.

The next lever for formatError is in spec.mjs and gen.mjs:
- draw a list node's `.length` boundary as lists;
- keep a late parameter's walk digit within n.

With those in place, the held uncurried reading (`lane/w9cl5-uncurried-held`) gives `keys` its list of `'stack'`,
`'message'` and `'name'`.
