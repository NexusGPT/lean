# A mark never cuts an optional chain (lane r3-optional-chain, 2026-11-17)

**The defect.** The meet marks (exec/search.mjs meetMarks) wrap the receiver of a lookup call (`x.includes(q)` becomes
`mt(x).includes(q)`) and the table of a keyed read (`t[k]` becomes `mx(t)[k]`). When that receiver is itself a link
inside an optional chain, the wrapper ends the chain:

- `e.d?.toLowerCase().includes(q)` became `mt(e.d?.toLowerCase()).includes(q)`;
- where `e.d` is undefined, `.includes` then ran on undefined and threw a TypeError;
- in JavaScript the whole chain short-circuits and gives undefined, so lean's run differed from the engine.

**What it did.**

- On the new-unit path it wrote a stated case asserting a throw. That was cline's `connectorMatchesQuery`, which failed in
  the runner during the cp11-a pass.
- On the pair path it gave a WITNESS between two versions that are equal in JavaScript. One version wrote the chain; the
  other wrote the same test by hand.

**How it was found.** The printed input was the input lean ran: own keys `slug`, `name`, `recommended`, prototype
`Object.prototype`, all data properties. The error came from lean's emitted code at that column.

**The rule.** A keyed or lookup mark whose receiver carries the OptionalChain flag (it lies inside the chain) is not
written. The site keeps its code and records no meet. A receiver that is the chain's root before `?.` is still marked,
because TypeScript's factory keeps the `?.` on the rebuilt access.

**Switch.** `LEAN_BREAK=meet-chain` wraps the link, as before.

**Test.** tests/optional-chain-marks.mjs runs three shapes, each through lane B and through the new-unit draws.

- On 2bfc7679b5 it reports 2 FAILED, both on the first shape:
  - a WITNESS where the parent throws TypeError and the candidate returns false;
  - 12 of 30 draws threw.
- Under the switch it also reports 2 FAILED.
