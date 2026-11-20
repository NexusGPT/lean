# fault-once: a seeded fault that ended a run is drawn once per call site in a unit's runs

Lane m-hard-survivors, 16 Nov. Switch `LEAN_BREAK=fault-once`.

A world call faults on about one call in twelve (fake.mjs faultDraw), seeded by the input and the call's path, so the
search's runs from one draw repeat the same fault, and n8n#42117~h2 ended 18 of 30 inputs on lean's own fault at
`this.tagImporter.apply` before the changed line. Rule: when a run of the unit ends on a seeded fault (run.mjs
noteFaultEnd, on the draws' and the search's runs: the error `fault: <path>`), that call site (the path, its call count
dropped) is recorded (fake.mjs FAULT_ENDED, cleared when a unit's runs start); a later run draws no seeded fault there.
A world recipe's explicit fault still stands. The fault case is not lost: the run that faulted is already observed and
recorded.

Measured: n8n#42117~h2, inputs that end on that fault 18 -> 9 (logs/2610), verdict PASS-bounded both (21 of 30 now return
before the line: the two answered lists that must share an id). No red-first test yet: a fixture of sixty awaited calls
of one world method is witnessed with the switch off too.

## Fix (16 Nov, after the 345 round on batch 9)

The first form removed a site's seeded fault for the rest of the unit's runs. It lost a witness that needs the fault on a
later input (svelte#18326~h3), and it let two planted bugs end as a decided pass (react#37778~h1, ~h2): the finite
exploration of the Header component decides PASS-decided when no explored handler fails; with the fault at
`module:clsx.default` withheld, nothing failed, where before the fault stopped the exploration as "harness: pending:
finite: fault: module:clsx.default", an ASK.

Now the fault is rationed, not removed. (1) Only while the unit still needs it rationed: a target unreached, or no
difference seen yet between the two sides (FAULT_RATION.active, set by run.mjs from the runs' hits and observations; false
for a unit with no target). (2) Even then the site keeps its seeded fault on one input in FAULT_SHARE (8): one input in
96, a few times over a unit's runs. 4 lost gemini-cli#27971~h1 (it needs the site's ordinary answer), 8 keeps it.
(3) The finite (decided) exploration clears the record and the rationing first, so a decided pass never rests on runs
from which a fault was withheld.

Measured on the five bugs the 345 round moved: react#37778~h1 and ~h2 ASK (not decided), gemini-cli#27971~h1 WITNESS,
n8n#41890~h3 WITNESS, svelte#18326~h3 WITNESS (logs/3610).

## The note's read (lane m-hard-ask-fault-read)

noteFaultEnd checks LEAN_BREAK=fault-once first, then reads the thrown value's message as an own data property only, in
a try. A seeded fault is lean's own Error, so its message is a plain string. A unit's own error whose message getter
throws (render_getter_throws: Unprintable) no longer escapes the search. LEAN_BREAK=fault-read restores the accessor
read.

Cost: under LEAN_BREAK=fault-once, the record's count of runs that ended on a seeded fault (bound.faultEnded) is not
written, because the note returns before it counts.
