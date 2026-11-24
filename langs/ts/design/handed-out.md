# handed-out: a function the unit hands out, kept by the program and never called, is driven (m-hard-ask, 23 Nov)

The lead's class 1 of the unreached code (out/ur/table.txt: 33 files). Switch: `LEAN_BREAK=handed-out-drive`. Test:
`tests/handed-out.mjs`, pairs `handed_out_stored`, `handed_out_subscribe`, `handed_out_returned`, `handed_out_same`,
`handed_out_guarded`. Branch lane/m-hard-ask-handed-out from the lead's joined head 232b8160c0.

## The probe first: what exists today (232b8160c0; seven stand-ins, the changed line on its own line inside the function)

| form | driven today | by what | verdict today |
| a. a returned function | yes | the rendered outcome (driveWindow) | WITNESS |
| b. a callback a call of its own module stores and never calls | NO | nothing renders it | PASS-bounded, "no input completes line 5" |
| c. a handler of a rendered element | yes | the rendered tree's props | WITNESS |
| d. a method of a returned object | yes | the rendered outcome | WITNESS |
| e. a callback handed to a subscribe or register call of a relative module | NO | nothing renders it | PASS-bounded, "no input completes line 4" |
| f. a function kept in a state the unit builds (this.handler) | yes | the receiver's rendering | WITNESS |
| g. a callback passed to a call of the world (a fake) | yes | the world's trace | WITNESS |

Each run took about 2 s of wall time (out/ho/f/today2/summary.txt). The CPU of the drives alone is not recorded.
A first table (out/ho/f/today) put the changed expression on the line of the call that hands the function out. The draws
"completed" that line, and b and e read PASS-bounded "the records agree on the 30 inputs that complete line 4": a
difference hidden by the line's reading. The stand-ins were rewritten with the changed line on a line of its own.

## The rule
- WHEN: the loader (run.mjs compileWithSites) marks, in a file of the pair, every function expression that is nested in
  another function, holds a changed line of that side (handedOutLines, from the run's plan) and is not called at once by a
  built-in (drives.mjs calledNow): `<callbacks>.handed(fn)`, which returns fn itself.
  ONLY A FUNCTION HANDED TO THE PROGRAM: as an argument of a call whose callee is a top-level name of the file, an import
  of a relative path, or a member of one of them (never `then`, `catch`, `finally`), or not handed to a call at all (stored).
  A call of a package, the world or a built-in keeps today's drives. Found by the searched list: a `.then` callback driven
  on drawn arguments made a WITNESS the runtime never gives (tests/builtin-draw.mjs "promise", red on 00209ecec8).
  - A noted function no rendering numbers by the window's close is numbered after the rendered ones and driven with them
    (fake.mjs noteHanded, closeEscapes; its entry `handedOut`).
  - A function rendered, or called by the run, keeps today's path.
  - ONLY WHEN NO INPUT OF THE RUN COMPLETED ITS CHANGED LINE (the lead's rule of 24 Nov). The mark hands the function's
    lines and file. At the window's close, the run's statement record decides: the changed statements' probes in those
    lines (search.mjs reachTable, through run.mjs probes) read in this input's hits (env.siteState.hits).
    - Completed: run by the program, NO drive, counted ("K handed-out function(s) run by the program, not driven").
      An extra call with drawn arguments of a function the program ran could show a difference on an argument the
      program never passes.
    - No record (no probes for the file, or no hits in that run, as in an environment program's step): no drive,
      counted ("... with no statement record, not driven"). What would give the record there: the step's own hits set,
      as the draws set it per input.
    - Pair handed_out_program_called: the unit calls the stored callback itself with 1, and the sides differ only for 5.
      On 34bf5438ef: WITNESS. Now: PASS-bounded, the function run by the program. LEAN_BREAK=handed-out-ran: as at
      34bf5438ef.
- HOW: after the unit's call returned (the window's close), on both sides, the same draws.
  - Arguments come from the function's OWN declared parameters (spec.mjs handedParams(HANDED_OWN, fn): the unit's one
    expression of that function).
  - Bounded by MAX_DRIVES and DRIVE_DEPTH (design/constants.md), inside the unit's own bound and the share.
  - The order is the window's: a registered callback after the registering call returned. A handler after its mount is
    today's path (c).
- THE VERDICT follows today's drives: a difference with its control is a WITNESS, whose drive record says lean made it:
  `via: 'handed-out'`.
  - The same on drives that complete the line is PASS-bounded, its words naming the drives: "lean drove N function(s) the
    unit handed out and the run never called, D drive(s) on the two sides".
  - No drive completes the line: the row keeps "no input completes line ..." and names the drives the same way.
- THE WRONG-DECISION CASE: no argument outside the declared type.
  - A drive typed by its own declaration takes no search change of its arguments (driveEdits). In the stand-in b-guarded
    the search changed `n: number` to a string, passed `typeof n === 'string'` and made a WITNESS no typed caller can reach
    (out/ho/f/after3b).
  - A handed-out function whose declaration the run cannot read is NOT driven: an environment program's step, a rendered
    unit's command, or two expressions with one parameter list. In b-guarded a program step had driven it on a string
    (after3c). It is counted, never recorded as an undriven drive. Such a record is undecided (fake.mjs undecidedDrives),
    and it had turned rendered units ASK callback-undriven where today reads PASS-bounded: pairs callback_behaviour_tree
    and handler_identity, in the searched list of 8352843ca5. The bounded words add "N not driven: their own declaration
    is not read in that run" when lean drove any.
- THE MARKS RUN LAST among the loader's transformers. First in the list, their synthesized call reached transformers that
  read positions, and the load failed: "Node must have a real position" (callback_behaviour, every unit ASK).
  - Under this rule b-guarded reads PASS-bounded, keeping its unreached words (after3d).

## Agreement on a drive (the lead's ruling of 24 Nov)
A handed-out drive could "complete" its changed line with the two sides agreeing, while what the function writes is
read by nothing the drive observes. Found by the whole suite on the joined head: a component's handler that adds to
a state of its component (`n += 1` against `n += 2`) read PASS-bounded, "the records agree on the 30 input(s) that
complete line 8", where its row must ask (pair sfc_svelte_unreached: changed code the runs never reached).
- THE RULING: the statements a handed-out drive runs count as run only when the function is CLOSED (run.mjs
  closedHanded, read by the loader at the mark): it writes no binding declared outside itself (an assignment, an update
  or a delete whose root name is not its own parameter or local), calls nothing whose root name an enclosing function,
  the file or an import declares, and holds no `this`, `await` or `yield`. A call of a global stays on the trace.
- Any other handed-out drive is made as before and can show a difference (WITNESS, `via: 'handed-out'`); its statement
  probes go to a set apart (siteState.handedHits), so it never says a changed line ran the same. The row keeps "no input
  completes line ..." and its words add "N drive(s) of a handed-out function that writes or calls outside itself: what
  it ran is not counted as run".
- NOT BUILT: the read after the write (driving the unit's other handed-out or returned functions AFTER such a drive,
  which would show the state it wrote). Until then such a change stays asked.
- Switch handed-out-aside. tests/handed-out.mjs 8 to 11; pairs handed_out_hidden_state, handed_out_hidden_returned.
