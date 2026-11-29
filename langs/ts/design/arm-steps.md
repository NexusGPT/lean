# arm-steps: a try that left a target arm is no step (helper h30-catch, 29 Nov)

## What was read

Trace trial hs147a (lean 34dd2f71d7, machine 3) and the cause rerun hs149a, on a hard-set pair whose planted line drops
a cleanup call inside the catch of an async callback, in one command branch of a dispatcher of some fifty commands.
lean's own row: one turn on the statement (`P:s0`, 120 tries, `input bound`, not reached); 124 of 150 tries change the
members of a list the world answered in ANOTHER command's branch. The trace parts (search.mjs traceKeep: try, start,
status, flags, fresh, changes in the recipe, last change, end) show why: from the start the search worked on, the
second try set the command to an earlier command's literal (a meet: the run had compared the command with that
literal), its run ran more statements (flags `fdr`), and it was kept as a step: every later try holds that change.

The rule that kept it (search.mjs, the step condition after each try): a meet change whose run went deeper or read a
new compared site is climbed (lane hs-meet-callees: "a gate past which the run had thrown, met: what is past it comes
next"). The start's own run took the branch that holds the changed statement and threw at the branch's first guard;
meeting an earlier branch's compare took the run out of that branch, into one where it ran longer.

## The rule

`arm-steps` (exec/search.mjs, the step condition): a try that completes no target branch outcome not reached before
(`fresh` empty) and whose run no longer hits a target branch outcome its entry's run hit (`T` holds only the outcomes
whose arm holds changed lines, so such a run left changed code) is no step for the reasons that keep a meet, an unblock
or a climb (deeper, a new read, further, a climb mark). A repair step and a past-reach use step are kept as before. A
try that leaves one target arm and completes a fresh target is kept as before (the fresh path). The entry is the base:
an unblock from an entry whose run threw before the arm has no arm outcome to lose, so it is kept as before.

Syntax and branch outcomes only: no repository, package, unit or member name is read.

## What was measured

Stand-in tests/fixtures/arm-steps/dispatch (unit `route`, 17 op branches, --n 30). Before the rule (LEAN_BREAK=arm-steps)
seed 1 is PASS-bounded, `every unreached target had its turn`, tried 150, with the real record's own line (`no input
completes line 109 (await closeSlot(h, key);): the condition at line 108 (committed && before !== key) never took its
true branch (parent)`); seed 2 leaves the hunk unreached after 247 tries. With it the dropped call is completed on both
seeds (its numbers: the commit message and the helper's handoff).

On the real case (trace trial hs522a, with two more rules since taken back): the list-command meet was not kept (tries 3
to 5 hold one change each from the start), try 5 set the id and completed the dropped call, and lean's row held
witnesses on the planted hunk (trace at the callee's delete and dispose, heap at the rethrow line). Two other rules of
that tree (an answer echo, a past-reach opening for a reached call) were offered and made no witness there; taken back.

## Through a guard is not out of the arm

As first written the rule refused every try that lost a target outcome of its entry. That also refused the step
THROUGH a guard: `if (!row || typeof row.id !== 'string') return`, then the changed line. The entry runs the first
test's blocking outcome; the try that makes `row` an object loses that outcome and runs the second test instead, a
target outcome the entry never ran. It completes no new target, yet it is the only road to the changed line. The
whole suite showed it (pair world_kind_negated_return: WITNESS became PASS-bounded).

So a try left the arm only when it lost a target outcome of its entry AND runs no target outcome its entry did not
run. A try that moved onto other changed code stays a step. `LEAN_BREAK=arm-steps-through`: any lost target
outcome counts, as first written; the pair world_kind_negated_return is pinned PASS-bounded under it.

## A meet alone (helper h31-arm, 29 Nov)

Read: trace trials hs158a (lean 978b192c93, no arm-steps: WITNESS, 2748 tries) and hs159a (64d224a140, arm-steps
with the through narrowing: ASK, 1839 tries) on a hard-set unit that builds a buffer only when a world answer's member
is undefined. The two traces part at try 3: `world this.backend.get()#1 := fake` (flags `fk`, one change, from
start 19). Its entry ran the arm (the guard `buffer === undefined` true) and threw inside it; the try made the answer
a handle, so the guard read a member that is now defined and the run left the arm, completing no target outcome its
entry had not run: refused. On hs158a it was a step (try 4 holds two changes), and the search's first phase ran 1082
tries against 39 on hs159a; the witness came later, from start 8, by four changes (a member of that answer set back
to undefined among them).

Rule `arm-steps-meets`: the refusal holds for a meet step only. A meet sets a leaf the run already had to the value an
outside gate compared it with: it chooses that gate's branch (the record's case: the command set to another
command's literal). An unblock (a stopping answer made a handle, a seeded fault taken back) or a climb (an
own-methods instance, a kind the run first consumed) changes what the world is; when the arm's guard reads that
answer the run leaves the arm, but the places the change made are what the next change sets back into it. Such a try
is a step as before. `LEAN_BREAK=arm-steps-meets`: every step kind refused, as 64d224a140.

Test tests/arm-steps-meets.mjs (searchInputs on two synthetic units): an unblock that left the arm is a step and the
member set back from its base completes the goal; a meet in its place is still no step. Red on 64d224a140 (check 1)
and under `--break`; check 2 is red under LEAN_BREAK=arm-steps.

## Test

tests/arm-steps.mjs: the pair on seeds 1 and 2 (line 109 completed, the hunk reached); `--break` red.
