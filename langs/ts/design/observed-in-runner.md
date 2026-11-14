# A unit is observed in its repository's own runner (the lead, 2026-11-14)

Designed and written by the lead alone. Owner: "generalise enough each fix into mechanisms that would work for EVERY
situation"; "the approach on HOW you implement these mechanisms is REALLY important".

## The cause, stated once

lean observes a unit inside its own sandbox, where everything outside the unit's file tree is a stand-in. The value a
stand-in answers is lean's draw, not the repository's value. Every reason below is that one fact seen from a different
side (710 undecided files of the 447 pull requests on 2026-11-14, 10 repositories):

- no test is proposed, because the outcome holds a value only a stand-in gave (a package binding, a binding set at load);
- a proposed test fails or gives no verdict in the repository's runner, because the real value differs from the draw;
- every input throws, because a stand-in stood where the code needs a real object;
- a changed line is never reached, because a condition reads a draw.

Rebuilding the real setting inside the sandbox piece by piece (vendored packages, installed packages, the console, a
process listener, a core module that only computes) is a list of cases. It was tried on 2026-11-14 in four forms: one
file gained.

## The mechanism

**The outcome of a case is what the repository's own runner gives for it.** lean keeps the two things it is good at:
choosing inputs (its draws, its search, its reach probes) and writing the case down. The run that produces the
expected value moves to the place the code was written for.

1. lean writes, for every case whose *inputs* it can state (not its world answers), a call of the unit on those
   inputs. No expected value is written from the sandbox.
2. The checker runs the file in the repository's runner in record mode, twice. Each case's outcome (returned value,
   thrown error, the calls made on the stubs lean handed in) is written to a record file beside the test.
3. A case whose two records differ is dropped (not deterministic in the real setting). The others are asserted against
   their record: the proposed test.
4. The statements the cases complete are read from the runner's own coverage of that run, not from lean's probes.

One function writes cases this way (`new-test.mjs`, the case writer). One function in the checker runs the two record
passes (`oracles.py`, beside `run_proposed`). Nothing else changes shape.

## What this replaces, deleted in the same change

- the refusal "N calls asking lean's world, none a test can restate" for a case whose inputs are stated;
- the load-stub closers (`loadAsk`, the console and process-listener exemptions): what a load asks is answered by the
  real setting;
- "below the bar": the bar is read from the runner's coverage;
- the rule that a failed proposed test leaves the unit undecided because of a stand-in value (no such value is left).

## Promises, each with its test

| Promise | How it is held | Test |
|---|---|---|
| Both versions meet the same setting | new code has one version; for a changed unit the same case file runs on the old and the new checkout | a pair whose only difference is the change shows the difference in the records |
| Nothing reaches the real world | the runner runs in the checker's sandbox (no network, writes inside the work folder), as every repository test already does | a case that opens a socket or writes outside is refused by the sandbox and recorded as such |
| No observation is lost | lean's sandbox run of the same inputs still happens, for reach and for the calls a unit makes into a stand-in; the record adds the real outcome, it does not replace the trace | the planted bugs found through recorded calls (five named on 2026-11-14) stay found |
| With the mechanism off the run equals the run before | `LEAN_BREAK=observed-in-runner` and `D3_BREAK=observed-in-runner` | the 345 planted bugs and the 53 sample pull requests give the same verdicts |
| A recorded value is never a draw | a case whose inputs include a stand-in handle (lean could not state the input) is not written this way | a unit taking an opaque service gets no recorded case, and the reason says so |

## When it cannot apply, it says so

Named reasons, counted by the cause table; the previous behaviour follows each:

- `observed/no-stated-input`: no drawn input can be written down (every input needs a handle lean cannot state);
- `observed/does-not-load`: the unit's file does not load in the repository's runner (the runner's own words kept);
- `observed/not-deterministic`: two record passes disagree on every case;
- `observed/no-runner`: the repository declares no runner the checker can start.

## Order of work

1. Probe (running): one load test per new file of 13 pull requests in the repository's runner. The share that loads is
   the ceiling of step 2 above; the failures are the words of `observed/does-not-load`.
2. Second probe, on stored records: of the units with no proposed test, the share with at least one case whose inputs
   lean can state.
3. A failing test for each promise; then the case writer; then the two record passes; the off switches.
4. Like for like on the 14-pull-request list (20 minutes), then one half builds and the other proves.
5. The bug sets at bench level, no hit lost, before any merge.
