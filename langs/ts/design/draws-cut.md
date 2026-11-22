# A cut during lane B's draws keeps the inputs both sides completed (lane m-hard-survivors-lean-time)

**The fault.** When lane B's bound killed the worker during its draws, the row read ASK spin-bound and kept nothing of the
inputs both sides had already completed. On the open files of the 276 pull requests (records mostly of lean 0ddf4c395f),
26 pieces in 21 files (13 files alone, 5 repositories) were cut during the draws after 5 to 29 inputs had completed.
phase-keeps (design/phase-keeps.md) keeps the draws' verdict only once the draws are complete.

**The record.** After each input of the draws that both sides completed, with no difference so far, the worker hands the
parent the count (a partial hold: `{ partial, completed, drawn }`; not after a difference, a stop, a load that differs, or
in a rendered unit, as phase-keeps). A kill during the draws keeps `bound.drawsCut = { completed, drawn, floor, phase,
input, bound }`.

**The verdict.** No completed input differed and `completed >= floor` (`COMPARED_FLOOR` = 2/3 of the inputs drawn: 20 of
30, exec/run.mjs, design/constants.md): PASS-bounded, its reason `compared on K of N inputs; the rest cut by lane B's
<bound> bound of <s> s per unit (at <phase> (input i))`, `bound.held.drawsCut`. Under the floor: ASK spin-bound as before,
its reason adding `K of N inputs completed on both sides before the cut, none differing (under the floor of F)`. A
difference among the completed inputs stays a WITNESS (held-witness).

**The known cost, in plain words.** A real change that shows only on an input after the cut is not seen: the verdict
says the inputs it compared (K of N), and those inputs did not show the change. This is the same limit every bounded PASS
has for the inputs it never drew; the words name how many were compared, so a reader sees the PASS is on fewer inputs.

**The floor is provisional** (the lead's ruling, 22 Nov): the pass of the 276 with candidate 40 gives the count of cut
rows by K; the lead confirms or moves it from that count. The same constant is meant for the one-argument rule's drops
(design/one-argument.md) and the clock cuts (design/clock-cuts.md), one rule for "inputs really compared"; they are NOT
joined to it here.

**Switches.** `LEAN_BREAK=draws-cut`: nothing kept, a kill during the draws reads as before; `LEAN_BREAK=draws-cut-verdict`:
the count kept, the verdict ASK. Test: tests/draws-cut.mjs (the injected stop `stop-at:lane B@<input>`, never a number of
seconds).
