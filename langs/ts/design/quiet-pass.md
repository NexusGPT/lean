# quiet-pass: the drawn inputs run again with the seeded faults off (m-loadfail, the lead's word of 24 Nov)

## What was missing
lean seeds a fault into one call into the world of twelve (exec/fake.mjs faultDraw). A run that makes N such calls in a row survives them with
chance (11/12)^N: 0.64 at N=5, 0.03 at N=40. A long set-up function (an object built, then its methods called in a row) therefore ends every
drawn run at some fault before its changed statement, and the row reads "no input completes the change". fault-once rations a fault per call
site only after a run ended there, which for N distinct sites needs about N inputs. Measured on stand-ins (bound.runEnds): with 40 calls in a
row 15 of 20 runs end at a world fault and the other 5 at a varied answer; 0 of 20 reach the change.

## The rule
exec/run.mjs runPairOnce, quietWanted(), after the draws and before the search. The pass runs when ALL of:
- the draws ran (no difference, no stop, no differing load, no rendered unit, no escaped error) and the unit has changed statements the search plan names;
- no drawn run completed a changed statement (drawHits);
- every run of the draws ended at a world-made end: cause "world fault", or "threw" with a fault or a varied answer of the world's menu
  (null, undefined, list, empty, zero, false, true) among the answers the run was given (runEnds `world`).
A unit where some drawn run reaches the change, or where some run returned or ended on its own throw, keeps today's behaviour: the pass does not run.
The pass runs the same inputs again (the draws, and the observed calls before them) with env.quietFaults set (the world's answers as drawn, no
seeded fault), through the same runInput: the verdict rules, the witness control, the search that follows and the reach record are unchanged;
a difference found there is a found difference, a bounded pass needs the changed statements completed by as many inputs as the floor asks for.
The faults stay off for the rest of the unit (the control, the search from those inputs).
Bounds (constants note): QUIET_SHARE = 0.4 of the unit's time, and never more than half of what is left of it when the pass starts; the pass is inside the
unit's time, never beside it; cut by it, bound.quietPass.cutAtInput names the input.

## What the row says
- bound.quietPass { ran, of, why, completing, faultsOn { inputs, byCause }, share, cutAtInput? }; the pr.mjs row key quietPass beside runEnds.
- bound.runEnds.quiet: where the quiet runs ended (the same shape as runEnds); the runs with faults on stay in bound.runEnds as they were (the
  evidence of the fault paths); unitRecord.draws entries of the quiet runs carry quiet: true.
- A reviewer sees the answers the witnessed input got: a WITNESS record carries its replayable transcript of the world's answers.
- The wrong-decision case is the one every drawn answer has already: a difference that rests on a fake answer where the real service answers a
  specific shape. The pass adds no new answer, only withholds the seeded fault; it does not grow.
- Read by a verdict only through the reach record it completes. Row key and tag without a verdict word: no ASK word needed.

## Not covered
- An external replay of a witness found in the quiet pass (opts.replay: witness-replay.md) runs without the quiet flag: UNVERIFIED.
- Rows of units that run another way (a module unit, a new unit, class programs, environment programs) have no pass.

LEAN_BREAK=quiet-pass: no pass. Tests: tests/quiet-pass.mjs.
