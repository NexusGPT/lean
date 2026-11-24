# drive-boundaries: a drive's inputs at the driven function's own comparisons; the handed-in objects after a drive (m-hard-ask, 24 Nov)

The lead's order of 24 Nov. Switches: `LEAN_BREAK=rendered-state-meets`, `LEAN_BREAK=drive-heap`. Pairs
`rendered_state_meets` and `drive_writes_handed`.

## The table first (lean at 2ec57b6156: the joined head aa68a47663 with the handed-out drives; out/ho/f/bt-today, bt2-today)

The stand-ins hold a changed boundary comparison: `>= 10` against `> 10`, so only the value 10 shows the change (3 in b).

| form | verdict | the drives' arguments | one on the boundary |
| a. a rendered handler that reads its argument | WITNESS | 0, 9, 10 | yes |
| b. a rendered handler reading a state that an earlier command increments (three clicks to reach 3) | PASS-bounded | no drive; the commands' events are fakes | no |
| b2. a rendered handler reading a state that an earlier command SETS FROM ITS EVENT | PASS-bounded | no drive; the event's number is a fake | no |
| c. a handed-out callback (form b of design/handed-out.md) | WITNESS | 0, 10, 11 | yes |
| d. a method of a returned object | WITNESS | 0, 9, 10 | yes |
| e. a returned closure that writes the record the unit was handed (the other helper's stand-in; pair drive_writes_handed) | PASS-bounded | the drive returns the same on both sides | the write is not read |

In a, c and d the drives draw from the unit's own pools, which hold the compared literal and its two neighbours (the
changed-path tier's values). So no new drive mechanism was needed there. They are not red, and nothing is built for them.

b2 is red. Its commands fire each handler with `s.env.fake('react:event:<label>')` (run.mjs runSequences). Its number is
a fake's answer, never the compared constant.

b is not built. Its writer takes no value from a command's argument (setN(n + 1)). Reaching 3 takes three commands, and
the sequences hold at most two.

e is red. `heap = graph.after(args, own, outcomeValue, hasOutcome)` ran BEFORE `driveWindow(env, ms)` (run.mjs observe),
and a drive's record held only what the drive returned, threw and asked. A write a driven function made to an object the
unit was handed was never observed.

## The rules
- THE STATE A COMMAND SETS FROM ITS EVENT (b2). spec.mjs stateMeetsOf sits beside changedTargets. It uses the same
  comparison set (COMPARE) and the same values: a constant and, for an integer, its two neighbours.
  - It reads `const [S, setS] = useState(...)`, a comparison of S with a literal anywhere in the component, and
    `setS(<p.a.b>)` inside a function expression whose first parameter is p.
  - runSequences answers that chain of a fired handler's event with value t of the list. t is the input's index plus
    the command's place in the path, the same on both sides.
  - The answer goes through the world recipe's literal answer (fake.mjs worldSet 'lit:').
  - rendered_state_meets: PASS-bounded on 2ec57b6156, WITNESS now, PASS-bounded under the switch.
- THE HANDED-IN OBJECTS AFTER A DRIVE (e). After each drive of the unit's own observation window, the unit's arguments,
  the receiver's own fields and its outcome are observed again by the same graph observation (graph.after). The drive's
  record holds that observation in `heap`, so the comparison of the field drives reads the write.
  - drive_writes_handed: PASS-bounded on 2ec57b6156, WITNESS now.
  - Limit: only the drives of the unit's own window. A rendered unit's command paths and environment programs observe
    their own steps.

## The heap after a drive, under a signature map (the lead, 24 Nov)
When the two sides take their arguments by a map (a changed parameter list: gen.mjs signatureMap), the handed-in
objects observed after a drive differ by their order alone, and a witness stood at the parent's first use of a
shifted argument (tests/hs-signature-pair.mjs "later edit": parent lines 19, 16, 14, 16 where 14 must not be). The
heap after a drive is observed only when both sides take the same argument list. Switch drive-heap-mapped.
