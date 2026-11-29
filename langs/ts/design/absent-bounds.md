# The absent side of an order compare (the lead, 29 Nov)

## What was measured

Trace trial hs145a (the real case design/primitive-receivers.md was read from, lean dfb4f74677): the record change of a
primitive receiver is offered once, `lit:{"fileCount":1}`. It holds the one member an equality compared. The two
members an order compare reads (`s.added > 0`, `s.removed > 0`) are not in it, and every later try still holds
`undefined ~ 0` at the planted line. Two causes:

1. `meetTable` holds the receiver of a member read at an equality (`o.k === X`) and at a switch, not at an order
   compare (`o.k > N`). So no place is known for the absent member.
2. `boundaryPairsOf` records a pair only when both sides are numbers. An absent side is met by nothing, so no value is
   known for it.

Both hold for any plain input object too: `row.depth > LIMIT` on a row whose declared type names no `depth` returned at
the guard on every input.

## The rule

- `meetTable`: a member read that is a side of an order compare (`<`, `<=`, `>`, `>=`) holds its receiver (`held`,
  named by the member), as an equality's does. An optional chain and a computed read hold none, as before.
- `boundaryPairsOf(l, r, ops)`: exactly one side undefined and the other a finite number N gives one pair
  `{ a: undefined, bs: [N, N - 1, N + 1], bound: true }`. The compare is false whatever its operator while the side is
  absent; at N it sits on its boundary, where `>` and `>=` part. `bound` keeps the pair one-way: a leaf that holds N
  never takes undefined.
- `absentMeetChanges` reads the pair as it reads an equality's absent pair: a plain input object that lacks the member
  takes the values; a primitive the world answered takes the object kind (design/primitive-receivers.md), and the
  member, then an answer of the world, takes the values where it is answered undefined.

## What it does not claim

- null is not absent: `null > 3` compares 0 with 3 and is a real value of the program.
- A side that is a sum or a difference with an absent operand gives NaN and no pair.
- Two absent sides give no pair.

LEAN_BREAK=absent-bounds: no receiver held at an order compare, no pair for an absent side, as before.
tests/absent-bounds.mjs: 6 checks (the pair, the held sites, the pair fixture tests/pairs/world_absent_order), red with
the switch on 4 of them.
