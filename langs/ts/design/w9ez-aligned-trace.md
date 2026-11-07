# w9ez: the first trace difference is aligned, and a dropped request is sited at its own line

Lane w9ez, on lane w9ey's head. Found while building w9ey's pair: a request the candidate no longer makes was sited at
the candidate's next request, inside another hunk, so the per-hunk witness rule held it for the wrong hunk.

## What the index-wise reading did

`differenceField` (run.mjs) read two traces event by event and named the first index where they part. When the
candidate drops a request (a cleanup no longer made, an effect moved past an exit, two effects swapped), the parent's
dropped event stands against the candidate's next event, and the site (`where.lines.candidate`) is that next event's
statement: a line of another hunk, or lines away from the change, where a reviewer sees nothing changed. The later
regions (`traceRegions`, lane w9cw) were already aligned by a line diff of the events as texts, but a region whose
candidate record is absent had no candidate line and `fieldDifferences` dropped it: no site at all.

## The rule

- The first difference is the first hunk of the line diff of the two traces (`alignedFirst`), as the later regions are:
  the first event of the hunk on each side, or none on the side whose record is absent. `where.pi` and `where.ci` name
  each side's event when they part; `index` stays the candidate's (the parent's when the candidate has none).
- A difference with no candidate record is a site of its own at its parent statement: `fieldDifferences` keeps it,
  `siteKey` (sites.mjs) and `siteOf` (the reversions) key it as `parent <line>`, and the hunk attribution finds the
  deleting hunk by the parent line (`siteHunk`, lane w9cw), whose candidate side is the line it sits before; the checker
  stands the comment there (`hunk_anchor`, `where.hunk.before`).
- An added request keeps its site (the candidate's own line); the kind now names the absent parent record.
- Traces past TRACE_REGION_EVENTS keep the index-wise reading.

The rule reads two traces and the file diff, never a repository, a file or a unit.

## Pair and checks

| check | before | this lane | under `LEAN_BREAK=w9ez-aligned-trace` |
|---|---|---|---|
| trace_dropped_call close (tests/w9ez-aligned-trace.mjs): the flush dropped | sited at `done`, nine lines below | sited at `flush`, no candidate record, the deleting hunk by site | sited at `done` |
| trace_dropped_call open: a request added | sited at `ready` | sited at `ready` | sited at `ready` |
| hunk_single, hunk_inert, hunk_masked, hunk_exit; hunk_sites | pass | pass | pass |

## Measured

The hard set's witness-class misses (the 18 of int11) on the next candidate, after w9ey's own measure.
