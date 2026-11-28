# survivor-start-draw: a searched case starts from the draw its recipe names

Switch `LEAN_BREAK=survivor-start-draw`. Code: exec/new-test.mjs survivorSearch (the start's `from`). Check:
tests/bound-numbers.mjs.

A member's survivors are searched through the member search (design/member-survivor-search.md), whose runs are named by
a draw: `from` is the draw's number and, past RECEIVER_DRAWS, the receiver's kind. For a receiver case the start's
`from` was "the case's index". That is the draw's number for a drawn case only. A case the reach search found has an
index past every draw (SEARCH_INDEX + k) and keeps its draw in `draw` (its recipe's `from`). For such a start the moves
were asked and run on draw `index mod RECEIVER_DRAWS` with the receiver kind `object`: another input and another
receiver than the case's, and the meets kept under the recipe's own key were never found.

Read on the stand-in with a reading line (28 Nov): the two starts that complete the survivor's statement had index
900001 and 900002, draw 0, a constructed receiver; the search used 900001 and 900002, and none of its moves was a meet
of those cases.

The rule: a receiver case that holds a recipe starts from its `draw`. A drawn case (no recipe) starts from its index,
as before.

Measured with design/bound-numbers.md: without this rule the two other rules kill nothing more (20 of 22); with the
three, 22 of 22.
