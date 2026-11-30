# The re-draw admits a literal where no declaration constrains the place (redraw-open-places, 30 Nov)

## What was read

Two real records stop at the re-draw's place check (exec/new-test.mjs literalPlaceRefused): n8n#41825~h3 on lane/h32-drive
90ff894ae7 (hs176a): re-observed 28, dropped 25, untyped 25, "drive#6.arg1.setHeader#fn()#1: a handle whose place's type
the writer has not read"; three.js#34402 (hs173a): "drive#0.call1.arg0: a handle whose place's type the writer has not read
(no declared parameters of the drive)". The check protects this: a handle the test restates as an object or a list must
stand at a place whose declared type admits one, so a re-drawn case never hands the unit a value its declarations forbid.
It refused (a) the answer of a spied callback, whose path (`<callback>#fn()#k`) matches no place form, and (b) an argument
of a drive whose function declares no parameters (nothing to read).

## The rule

A spied callback's answer is read as the call it is (`<callback>()#k`, the reply-places form): a declared return type is
checked as today. Where nothing readable constrains the place (no declaration reaches it, a type read as any, or a drive
that declares no parameters), the place admits the literal as an untyped place does. Decided, never assumed: a declared
return type that admits no object still refuses. The re-drawn case is still judged by its literal run (the re-draw rebuilds
the text and checks it again), so nothing unverified enters the test.

## Measured

tests/redraw-open-places.mjs calls the check directly with the place records the writer builds: (1) a spied answer, no
readable return type: admitted (refused under the switch with the real record's words); (2) a drive argument, no declared
parameters: admitted (refused under the switch, "no declared parameters of the drive"); (3) a spied answer whose declared
return is a text: refused with and without the switch. The real case decides whether the 25 cases are kept.

Switch `LEAN_BREAK=redraw-open-places`.
