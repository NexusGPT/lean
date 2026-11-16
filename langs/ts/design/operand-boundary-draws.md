# operand-boundary-draws: a hunk proposal set at a member no walk visits

Lane m-hard-survivors, 16 Nov. Switch `LEAN_BREAK=operand-boundary-draws`. Test `tests/operand-boundary-draws.mjs`.

## The gap

A changed operator whose two sides answer alike on most values (`x || d` against `x ?? d`, `n > k` against
`n >= k`) differs only on a class of operand values: a present falsy value that is not the default (NaN for a number
against the default 0, '' or false), the boundary k. `exec/hunk-proposals.mjs` already reads that class from the
pair of statements (formsOf, `FALSY`, the boundary and its neighbours) and keeps only the values on which the two
operators answer differently (`differs`). The search sets a proposal only where its walk visits the read:

- an input path whose member the drawn object does not hold, under a type that says nothing of it (an untyped or
  `any` parameter: `data?.port`, data drawn without `port`), or whose holder the draw left absent: no leaf, no change;
- a read of a local's member (`pairedItemData.input`, the local bound from a loop's element through a conditional):
  the proposal is at `['@', text]`. It is placed by the run's read (run.mjs readPlace: a handle, a drive argument, a
  world answer) or, by the member's name, on an object whose type says nothing of the member (hs-pass-bounded). A
  plain object of the inputs whose declared record names the member (`input?: number`) gets no change.

## The rule

`memberProposals` (exec/search.mjs, called once at the end of changesRead): (1) for a proposal at an input path, the
holder is reached by the drawn value and the declared spec; where the type says nothing of the member (no declared
field, an opaque holder), the member takes each proposed primitive; an absent holder becomes `{ member: value }`.
(2) For a proposal at a local's member, every plain object of the inputs that may be the read's holder (its declared
record names the member and its field admits the value, or its type says nothing of its shape), holding a primitive or
nothing there, takes the value in ONE change (`also`), MEMBER_PROPOSAL_PLACES (32) places at most: which object the
local holds is the run's, and the value on every candidate reaches the read whichever it is. Each change is in the
proposal tier (a paired one a tier ahead) and carries the proposal's hunk and targets, so the search tries it only on
the inputs that ran the hunk (ranHunk), as every other proposal.

Two search steps go with it, under the same switch. A resume turn that reaches the last changed statement or split
(no aim left) no longer stops at once: the proposals of the inputs that ran a hunk go first, as they already do when
every target is reached (`only`). And a proposal's key (PROPOSAL_INPUTS, two inputs per proposal) holds every place its
change sets, so the same value set on another input's holders is a proposal of its own.

Why the proposals go before a resume stops at its last aim: a proposal runs only on an input that ran its hunk
(ranHunk), and the input that first runs the last changed statement is found by that very turn. Before, the turn
returned on the reach and no aim was left, so the search ended with that input never expanded: the hunk was reached
and never given the values its two sides differ on. Every-target-reached already gave the proposals that turn (`only`);
the last aim reached by a turn is the same moment for the changed statements.

Nothing here reads a repository, a bug, a mutation kind or a unit's name: the values come from the operators of the
pair, the places from the declared types and the drawn inputs.

Measured (logs on machine 1, /root/lanes/m-hard-survivors/logs): n8n#41943~h2 lean alone, switch off: PASS-bounded,
82 tries, no divergence, line 3104 first run at try 82; switch on: WITNESS at try 92 (the 10th proposal try after the
reach), the change `input` = '' on the candidate holders. Through pr.mjs with the bench's arguments (another start,
the world tier on): line 3104 first runs at try 200 on c64c347770 with the switch off (first divergence 225), at 208
with it on (divergence 209, the proposal); on batch 3 (813a562474) it first ran at try 387. The lean-alone figure (82)
and the pr.mjs figures are two paths and are not compared with each other.

## Limits

A read whose holder is no plain object of the inputs (a value the world answered, a receiver's map: `this._activeRenders.get(scene) || 0`)
has no place here. A read the search never reaches (no input runs the hunk) is not helped: the proposal runs only on
an input that ran it.
