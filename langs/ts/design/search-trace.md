# search-trace: what the input search tried, on the record (the lead, 27 Nov)

## The gap

The input search can print each try (`LEAN_SEARCH_LOG=1`, stderr). That name is test-only: the checker never hands it
to a real run, and it keeps 600 characters of the tool's stderr. A real run's record says how many tries the search
made, how many inputs it kept and why it stopped, never WHAT it tried. On 27 Nov a repair was built from a stand-in
whose search figures matched a missed case of the hard set (tried 270, kept 0) and it moved nothing on the real case:
the real tries could not be read to see where the two part.

## The aid

`LEAN_MEASURE_SEARCH=1`, an operator's setting (exec/env-names.json, class operator, as LEAN_MEASURE_RECIPES): the
search keeps one entry a try on its summary, key `trace`:
`[n, start, status, marks, fresh targets, changes, the last change, the run's end]`: the try's number, the drawn input it started
from, `equal` / `diff` / `skip`, the marks `f` (further), `d` (deeper), `r` (a new read), how many targets no earlier try
reached, how many changes the recipe holds, the text of its last change cut at 200 characters, how the candidate's run ended (`returned`, or `threw` and the head of the message, then ` @` and the unit's line where the run ended when the run records one, then for a differing try `; differs:` and at most four `field@line` (the fields on which the two sides differ and the candidate's line of each, as the witnesses read them; after the outcome's, in brackets, the first paths, at most five, at which the two outcomes differ: a field has one site, and a second difference inside the same returned value shows here alone); on the written-test search of a new unit also `skip:` and why the try was no case, and `; refused:` with the gate's reason when the writer cannot hold the case in a test). At most 300 entries; the
resumed turns write to the same list. The row's reach words carry it (`reach.words.search.trace`, reach-row.mjs), and a
new unit's written-test search carries its own in its record.

A try that completes a fresh target has a ninth part: the first 700 characters of the candidate's observed outcome.

No verdict reads it. Without the setting the summary has no such key and the search is the same.

## Test

tests/search-trace.mjs: the pair url_callee2 run with and without the setting, each in a process of its own.
