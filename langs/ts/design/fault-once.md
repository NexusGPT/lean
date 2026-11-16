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
