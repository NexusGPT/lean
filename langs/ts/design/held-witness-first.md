# The first witness: held at once, controlled before more draws (lane m-hard-survivors-unit-bound, build 2)

**The fault.** A unit killed at its bound after a first witness left no lane B result: the witness control ran only at the
end (each witnessing input twice more per side), the held-witness hand-over only at its stages past the draws, and a module
unit kept evaluating (each evaluation a costly load) past its first witness. In the older records 5 of 7 rows lost this
way had their witness at input 0 (the lead, 23 Nov).

**The rule** (the lead's order: the control comes before more draws). When a unit keeps its first witness of a drawn input
(function units: the draws; module units: their evaluations):
1. the parent is handed at once a row that reads ASK, kind `held-witness`, the witness beside it, and
   `heldWitness: { input, phase: "the witness control", control: "not run" }` (on lane B's bound; pr.mjs copies it to the
   row's top level, as it copies clockCuts);
2. the witness's control runs at once: two more runs of each side on fresh environments (function units, as the witness
   control at the end mounts them), two more evaluations of each version (module units);
3. the control clean: the parent is handed a WITNESS the same moment and the draws go on as today; the side differs from
   itself: the hold is withdrawn and the witness is no witness (the existing reading); the bound leaves no time for the
   control (the existing gate, two runs at the input's measured cost): the unit ends ASK with the witness and heldWitness;
4. a kill, a bound or a stall during the control ends the row with the ASK of step 1: a witness without its control is
   not yet a WITNESS.
The witness control at the end keeps a first witness already controlled (no second replay of it).
A module unit's gate: the first witness ends the evaluations at once when the unit's bound left is under two more
evaluations of each version at that input's measured cost; the row is ASK with the witness, heldWitness and
`bound.controlNotRun` (why). LEAN_BREAK=gate-costliest: the control runs anyway.

**Two existing checks this moves (their expected values wait on the lead's word, not changed here):**
- tests/draws-cut.mjs `differs` and `later`: a function unit whose inputs differ, cut during the draws, read ASK with no
  count; now the first witness is controlled at once and the cut row reads WITNESS (the rule's own case).
- tests/held-witness.mjs `gate-costliest`: the costly witness input's control, run at the end, was named inconclusive
  for want of time; now it runs at once, while time is left, and is clean: WITNESS, no inconclusive control.

**Where it differs from the checker's reader as described (verdict ASK, the witness in a WITNESS row's form, heldWitness at
the row's top level with the input equal to the witness's input):** the row's `kind` is not on the pr row (it is on the
certificate's lane B and the check.mjs result); `heldWitness` also stands on certificate.lanes.B.bound. When lane B holds
its witness, check.mjs returns at once and lane A does not run (the conservative word: ASK).

**Switch.** `LEAN_BREAK=held-witness-first`: as before. Test: tests/held-witness-first.mjs (the injected stop
`stop-at:witness control@0`, `stop-at:lane B@3`, `stop-at:module@2`, never a number of seconds).
