# diff-steps: a try whose two sides differ is still a step of the climb (the lead, 27 Nov)

## The gap

The input search climbs: a change after which the run ran more statements, read a new compared site or got further
past an answer is kept as a start, and its own changes are tried next (hs-meet-callees, new-read-keep, w9bm). Those
signs were read on tries that read `equal` only. The result of a try whose two sides differ held the status, the hits
and the two observations, and no sign: a differing try that completed no new target was never a start.

In a unit with one changed place this costs nothing: a difference is the witness and the search ends. In a unit with
several (every real pull request under review, and every planted change of the hard set, which sits on a real pull
request's own changes) a run differs through ANOTHER hunk on most inputs, sometimes on all. Read on a real trace with
the measuring aid (27 Nov): the first five tries set exactly the places the unreached loop reads; each read `diff`
through other hunks and none was kept; the only kept tries were two on which both sides threw alike, and 226 of 270
tries ended on that throw. On the pair `other_hunk`, where a second hunk differs on every input: 270 tries, all `diff`,
kept 0, the loop's hunk unreached.

## The rule

The result of a differing try carries the same signs as an equal one (`further`, `deeper`, `newRead`, `places`), read
as for any try (exec/run.mjs runPair, the search's `run`). The search's keep rule is unchanged: it now keeps a
differing try that is a step. What a difference means is unchanged too: `onDiff` reads it first (a site it holds, the
stop when every hunk has its witness).

Switch `LEAN_BREAK=diff-steps`: a differing try carries no sign, as before.

## Bounded to aimed changes (the lead, 28 Nov)

The first form kept every differing try that showed a sign. Read on a real case of the hard set (a page component of a
thousand lines under its time bound; trials of 28 Nov, the same checker, the tree with and without diff-steps): with
diff-steps the search makes 22 tries in its time, without it 41, and the witness at the planted line, a searched input
found late in the order, is no longer reached. A differing start costs a replay and an attribution a try, and its own
tries differ too.

On the real trace that asked for diff-steps, the differing tries the climb needed were of two kinds: a change at a
frontier chain (design/read-chain-order.md: the list the unreached loop reads, the answered list it joins) and an
unblocking repair (a list for an absent member). The ones it did not need ran more statements in an unrelated loop.

The rule: a differing try is kept as a start only when its change was at a frontier chain (`front`), is an unblock
change, or is kept for its repair or past reach. A differing try that only ran more statements or read a new site is
tried and not kept, as before diff-steps. Switch `LEAN_BREAK=diff-steps-aimed`: every differing step is kept.
Test `tests/reach-order.mjs` part 1i.

## Test

tests/diff-steps.mjs, the pair tests/fixtures/diff-steps/other_hunk.
