# What a bounded PASS may claim (lane hs-reach-honest)

## The claim

Lane B's PASS-bounded is "no difference on the inputs drawn". It is evidence about the changed statements those inputs
ran, and about no other. A changed statement no compared input completed was never observed on either side: the run
says nothing of it, however many inputs agreed elsewhere. Before this lane only component files (hs-components,
`unreachedComponent`) held a row to that; every other file's PASS-bounded counted as the same with 1 of 8 changed
statements reached.

## The decisions

1. **What is reached.** A changed statement (exec/search.mjs `reachTable`, design/w9i-reach.md: a statement inside a
   function a changed line holds a character of its own text) is reached when its point (the expression that finishes
   its own work, an if's or a loop's condition) ran on at least one compared input, on the side that holds it: a
   parent statement (`P:s<id>`) by the parent's run, a candidate statement (`C:s<id>`) by the candidate's. Not "both
   sides": most changed statements exist on one side's text only; a modified statement is two targets, one per side,
   and each must be reached on its own side. A statement entered that threw before its point is not reached. A run the
   comparison skipped (impure, harness, a replay that disagreed) reaches nothing (search.mjs drops its hits). These are
   the numbers lane B already makes (`bound.search.statements`: targets, reached); this lane adds the list of the ones
   not reached (`notReached`, side and line) where they are made (exec/run.mjs).
2. **A removed statement** is the parent's: the parent's side of the diff holds it, so it is a `P:` target and must be
   reached by the parent's run. A removal no input ran is as unobserved as an addition no input ran.
3. **Some reached, some not: the row is ASK, not a partial PASS.** The checker gives a file one outcome; a claim per
   statement or per hunk would still leave the file resting on a "same" for lines no input ran. So a PASS-bounded row
   with `reached < targets` is ASK `changed code the runs never reached: <r> of <t> changed statement(s) completed on
   an input; not reached: <side> <line>, ...`. What the run did see is not thrown away: the row keeps `reach`
   (targets, reached, the lines not reached), and the certificate keeps lane B's per-hunk record (`bound.hunks`:
   `reached, no difference within the bound` or `unreached`), so a reviewer sees which part was observed.
4. **Only PASS-bounded moves.** A WITNESS shows a difference whatever else was reached; PASS-proved (lane A) and
   PASS-typed rest on no input; PASS-decided enumerates a finite component; NEW and IN-SCOPE are other questions. Each
   keeps its verdict and gains the same `reach` record where lane B made one.
5. **A unit with no statement target.** Two cases, kept apart because they are different facts:
   - *lane B searched and the changed lines hold no statement point* (`targets 0`: a parameter default, a class field
     initializer, a changed type, a concise arrow body, a super call). The run cannot say whether the changed
     expression was evaluated. The row is ASK `changed code the runs never reached: the change holds no statement lane
     B can mark` — census first (below) decides whether this is held or recorded only.
   - *lane B has no search record* (the module unit, a rendered unit, a plan error, the search off). `reach` says
     `measured: false` with lane B's reason. Census first decides the same question.
   The census of step 1 sets the answer for both; it is written in the section "Census" with the numbers.
6. **One mechanism.** `langs/ts/reach.mjs reachRow` reads every row the parent process keeps (pr.mjs, at the place the
   component rows are mapped) and is the only rule; a component row is one more row (its lines mapped back to the
   component's; its reason adds that the server render runs no browser path). `components.mjs unreachedComponent` is
   gone; `LEAN_BREAK=hs-reach-honest` keeps every PASS-bounded, components included (`hs-components-unreached` is
   an alias of it).
7. **The checker decides without the certificate.** instruments_lean keeps `reach` on the row; outcomes.py's closed
   reason `proof/unreached-change` is read from the reason, and a PASS-bounded row whose kept `reach` shows
   `reached < targets` (a record from a lean before this rule) is that reason too, never checked.

## Census

(filled after step 1)
