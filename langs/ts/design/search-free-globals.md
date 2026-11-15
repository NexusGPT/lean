# A search try meets a free global as a draw does (p-reach-guards, 2026-11-15)

## What was missing
A name both versions of a file read with no declaration (a platform global the host lacks: `GPUBufferUsage`,
`__DEV__`, a bundler's define) throws a ReferenceError at its first read. The pair path sets such a name as the
environment's fake and runs the input again (run.mjs runPairOnce, sharedFreeReads / runFree), but only in the draws'
loop. A read that sits past a gate only a search change opens (a world answer of a class, `array.constructor ===
Uint16Array`) is met by search tries alone: each try threw the ReferenceError on both sides, the two sides agreed, and
the changed lines past it were never reached. Traced on three.js#34734~h3 (WebGPUAttributeUtils.createAttribute): the
try that first reached line 130 (`usage & GPUBufferUsage.INDEX`) threw `GPUBufferUsage is not defined`, and every try
from it did.

## The rule
searchFree (run.mjs runPairOnce): a try of the input search or of the world search whose observation threw the
ReferenceError of a shared free name the run has not set yet adds the name to runFree (the environment's fake from then
on, every later mount) and runs the same recipe once more, as the draw loop does. Only names both versions read
undeclared (sharedFreeReads): a name one version alone reads stays its ReferenceError, a difference.

## Count
Of the hard set: three.js#34734~h3 reaches its planted line with design/flag-meets.md (neither alone): ASK (changed code
the runs never reached) becomes PASS-bounded with the line completed on 1 input (the planted `<=` reads one element past
a typed array's end, which writes nothing: no witness is possible). Bench: no file of the 145 was traced to it by hand.

## Limits
- A free name only one version reads: unchanged (a difference).
- The re-run costs one more pair of runs per newly met name (at most once per name per unit).

## Switch and test
`LEAN_BREAK=search-free-globals`. `tests/search-free-globals.mjs`: `GPUFlags.INDEX` read past `array.constructor !==
Uint16Array` on a world answer: WITNESS; under the break PASS-bounded.
