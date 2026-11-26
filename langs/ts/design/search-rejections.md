# Example search diagnostics

The unit's `records` can contain `new:example-search` beside `new:proposed-test`. The survivor phase moves a drawn input against a surviving change. Its outcomes partition the existing tried count. The written phase compares a printable proposal against the original, the plant and the original again. Its outcomes count evaluated proposals, including final confirmation failures. Skips count discarded starts or moves before evaluation. Several skips may belong to the same survivor. Stops mark a budget or move limit that the search actually encountered.

Keys come from fixed decisions in the tool. Values are counts and stop flags. Two runs can complete different numbers of skips before their CPU cutoff. Those exact counts live in the sibling record so the written proposal stays byte-stable. `LEAN_BREAK=search-rejections` omits the sibling and preserves the usual search order, budgets, test and judgement.
