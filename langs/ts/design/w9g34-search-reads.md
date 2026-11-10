# w9g34: lean's own reading of a live value is no request of the unit's

## The gap

The world search reads a draw's inputs to propose its changes (`exec/search.mjs changesOf`). Where a parameter is
compared itself and no type describes it, the move compares the held value with each compared value by its JSON text
(`memberMoves`: `JSON.stringify(v) !== JSON.stringify(x)`). An input of such a parameter holds handles of the world
(`arg0.k1.k1`). `JSON.stringify` reads a handle's `toJSON`, the world answers a function, the stringify calls it, and
the call is treated as the unit's: recorded on the trace, counted as an answer the search may take back, and given its
seeded fault (one call in twelve, or the world recipe's choice). The fault is thrown inside lean's own code, leaves the
harness (`exec/worker.mjs`), and the unit ends ASK on both sides:
`harness: pending: world (input 19): fault: arg0.k1.k1.toJSON`.

Measured: hard run of f816381e71 (machine 3, hard-all-w9g32-prec2-vm3), mrdoob/three.js#34309~h3,
`USDAParser._extractPrimData`: the PR side PASS-bounded became ASK and the planted change's WITNESS became ASK. The
compared members reached the pair path's plan with d663321d5a (lane hs-pass-bounded); before it, `memberMoves` ran on
the new-unit path only.

## The rule

Lane hs-render-requests stated it for a render: an accessor that render evaluates may reach a fake, and that call is no
request. The same holds for every reading lean does of a live value. `exec/fake.mjs reading(f)` runs `f` as a render
runs (the traps record nothing, draw no demand, fault nothing), and a member such a reading reaches is answered as the
unit's read of the same path would be (the answer depends on the seed and the path) but is no answer of the world the
search may take back. `changesOf`, `worldMeetChanges` and `worldListChanges` (the three functions of the search that
read live values: a draw's inputs, the world's answered leaves and lists) run inside it.

## Bounds

Syntax-only functions of the search (the plan) read no live value and are unchanged. A read by the unit itself is
unchanged. The answer cache is shared: a member first read by the search holds the answer the unit would get.

## Break and test

`LEAN_BREAK=w9g34-search-reads`: `reading(f)` runs `f` as the unit's code. `tests/w9g34-search-reads.mjs` builds the
case directly (an input `{ k1: { k1: <handle> } }` of an undescribed parameter compared itself, the handle's `toJSON` a
function whose call is set to fail): with the rule, the change is proposed and the environment is as before; under
`--break` it throws `fault: arg0.k1.k1.toJSON` from `memberMoves`, the stack of the measured failure.
