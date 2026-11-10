# hs-edit-cause: a site inside a hunk belongs to that hunk only when the hunk is a cause there

Lane hs-edit-cause. Mechanism `hs-edit-cause-site` (tests/break.mjs). Pair `hunk_site_cause`.

## The gap

Lane B attributes each kept difference to a changed hunk of its unit (`where.hunk`, design/w9cw-hunk-witnesses.md
rule 1). The checker places the comment on that hunk's lines (d3 harness/da/record.py `hunk_anchor`, for `by` in
`site`, `reversion at the site`, `reversion`, `the one hunk the input ran`). A site in no hunk (a return, a callee's
statement) was already attributed by reversion: the candidate runs again on the same input with one hunk put back,
and the first hunk the input ran whose reversion changes the candidate at the site gets the difference.

A site inside a hunk did not get that check. `attributionFor` gave it to the hunk holding its line (`siteHunk`, by
`site`), whatever that hunk does. When an earlier edit's value flows through a later changed line that changes nothing
itself, the later line took the witness. Examples of such a line: a requoted string, a reformatted call, a renamed
local, a reordered argument list that evaluates the same. The comment then stood on a line that changes no behaviour,
and the edit that makes the difference was recorded `reached, no difference within the bound` on every input. This is
the shape "a unit with two edits where reverting one removes the difference and reverting the other does not".

## The rule

`attributionFor` (exec/run.mjs), on an input that ran more than one hunk of the unit:

1. For each site of the input's differences that lies inside a hunk the input ran, that hunk is put back first
   (`causeByReversion(run, ownSites)`). A cause: the candidate with the hunk put back differs from the candidate at
   the site (`siteOf`: the field and the candidate statement, or the parent statement of a dropped call).
2. When the hunk put back ran, did not break the code (`needed`: a ReferenceError the candidate does not throw), and
   left the candidate as it was at the site (`notCause`), the site is read as a downstream site. The reversions of
   the other hunks the input ran are taken, and the site goes to the first of them, in run order, whose reversion
   changes the candidate at the site (`causeAtSite`), marked `reversion at the site`.
3. Otherwise the site stays with its own hunk, by `site`, as before. This covers: the site's hunk is a cause; its
   reversion broke the code or did not run; no other hunk changes the site.

A site's hunk that is a cause keeps the site even when another hunk is a cause too. The rule moves only a difference
the site's own hunk does not make. Rule 2 takes the site only on the reversions' evidence at that site, never on a
reversion that changes the candidate elsewhere or on run order alone.

## Bounds

- The reversions of an input are run as asked, each hunk once, cached per input (draw, recipe, world answers). In all
  there are at most `REVERTED_HUNKS` = 8 single-side runs per input, as before. `causeByReversion` keeps the hunks
  tried on its cache entry, so the site's own hunk, asked first, counts toward the eight.
- The rule costs one single-side run per differing input that ran more than one hunk of the unit and whose site lies
  in a hunk. It costs the other hunks' runs only when that hunk is no cause. Inputs that ran one hunk, and units with
  one hunk, run nothing more.
- Deterministic: the reversions run on the input's own draw, recipe and world answers, as the downstream reversions do.

## The break

`LEAN_BREAK=hs-edit-cause-site`: `ownSites` is empty, and a site inside a hunk is that hunk's by `site`, whatever its
reversion does (the code before this lane). `hunk-attribution` still turns off all attribution.

## The pair

`hunk_site_cause`. `report` computes `total = o.count * 2` (line 7) and writes it with
`sink.write('total', label, total)` (line 9). The candidate changes the scale to `* 3` (every count other than zero
writes another total) and requotes the write's label (`"total"`: the same string). The traces first differ at the
write's call, line 9, inside the quoting's hunk.

- Before (and under the break): the witness goes to the quoting by `site`, and the scale is `reached, no difference
  within the bound` on 68 of 68 runs.
- With the rule: putting the quoting back leaves the candidate's trace as it was, and putting the scale back changes
  it at line 9. The witness goes to the scale (`where.hunk` lines 7–7, `reversion at the site`). The record marks the
  scale `witness` and the quoting `reached, no difference within the bound`.

The pair's verdict (WITNESS) and its witness's site line (9) are the same both ways, so the suite's rows (`b`, the `pr`
row's `siteLines`) do not change. The suite has no key that reads `where.hunk`. The `pr` row carries `siteHunks:
[[9, 7]]` (a witness at candidate line 9 attributed to the hunk whose candidate lines start at 7). tests/pr-pair.mjs
reads it once it carries the five lines in the lane's final.md (measure/pr-pair-sitehunks.line.txt). With those lines
in a local copy, the pair is green as is (`9 to 7`) and red under the break (`9 to 9`).

## What was measured

- The four hard-set mutants whose ledger cause is `witness/edit-not-a-cause` (hard-all-w9g29-prec-vm2):
  Checkmate#3398~h3, n8n#42117~h2, svelte#17728~h1 and svelte#18330~h3. They were reproduced by hand at the bench's
  settings (n 30, seed 1, LC_ALL C, merge base against the mutant) on the bench's lean (d95dec9309), on this lane's base
  (c2be3f5677) and on its head. None is a mis-attribution. On none of them does any run make the planted line change an
  observation, so no attribution rule can move them. Their lane B records are byte-equal before and after in
  witnesses and hunks. The reasons, line by line, are in the lane's final.md. In short:
  - svelte#17728~h1: the planted `<` (line 220) is reached on 44 of 104 runs, and reverting it changed the candidate on
    0 of them. It differs only when `at_idx === handler_idx`, i.e. the world's `event[event_symbol]` is the receiver
    itself.
  - svelte#18330~h3: line 145 is unreached. `parse_statement_at` (line 94) throws on every drawn template.
  - n8n#42117~h2: line 468 is unreached. It needs a credential requirement whose id is in the world's
    `credentialImporter.apply().incomplete`.
  - Checkmate#3398~h3: the bench ran without the client's install (TS2503 'React'). Every render threw before the
    effect at line 99/100. With the install linked, lean already witnesses hunk 100 on every tree.
- The bench's own cause stage agrees. Its A run (the PR head against the mutant: the planted hunk alone) was
  PASS-bounded on all four.
- The pair, the w9cw and w9ey hunk scripts (26 and 8 checks), and the checks body (the lead's script on a frozen
  worktree of the head, compared line by line with w9g31's): see final.md.
