# hs-render-requests: lean's own rendering is no request of the unit's

Lead lane w9g25. Rule commit on lane/w9g25 (exec/fake.mjs render, messageOf, isTimeout). Break row `hs-render-requests`.
Pair `render_getter_throws`.

## The shape

A thrown value can carry an accessor. A ZodError's `message` is a getter that stringifies its issues; a class of the
project may define one. lean reads a thrown value's message itself, twice: the timeout sentinel's check
(`e.message === '__timeout__'`) on the first line of the observation's catch, and render (`{ $error, message }`).
When the accessor reaches a fake (an issue's `received` value, a `toJSON` a stringify reaches), the fake answered as it
answers the unit: a recorded call, a drawn demand, and on its seeded draw a fault. The fault's throw left the catch
block itself. In a worker the loop drained before a verdict (`pending: lane B (input 16): fault:
drive#41.arg1.path[1].toJSON`); in the runner's own child the process exited 1 from the getter. Either way the unit was
ASK, and in the cause stage the planted edit read as no cause (n8n#42438~h3, callback-effect: the planted pair's A run
was ASK while the PR hunk's B run was WITNESS).

## The rule

- **fake.mjs `rendering`, `isRendering`**: render counts its depth. While it renders, `record` and `compute` keep
  nothing, `primitive` draws from a fixed index (a render's demand moves no draw of the unit's), and `faultDraw`
  answers false. A render's reach into a fake is lean's, never the unit's request.
- **fake.mjs `messageOf`**: an error's message is read inside a try; an accessor's throw renders as
  `{ $unreadable: <its message> }` in the error's place of a message.
- **fake.mjs `messageText`, `isTimeout`**: the 17 sentinel checks (run.mjs, program.mjs, new-tests.mjs) read the
  message through a function that never throws.
- The break: the traps answer a render's call as a unit's and the message is read bare, as before.

## Measured

- Pair `render_getter_throws`: a thrown error whose message accessor throws, the edit moving the throw from `a > 3`
  to `a > 4`. WITNESS; ASK under the break (`pending: lane B (input 0): the detail cannot be printed`).
- n8n#42438~h3's planted pair by hand (w9g25 tree): ASK drained at input 16 before; after, a verdict in 80 s (ASK
  callback-undriven, the drive shape hs-pair-typed-drives takes up).
- Nine neighbouring pairs unchanged (hunk_proposals, search_null_handle, new_unit_test_literal_redraw,
  new_unit_test_fn_expression, search_constructed_receiver, hunk_proposals_drive_read, hunk_proposals_operand,
  new_unit_test_unstable_field, new_unit_test_handle_graph).
