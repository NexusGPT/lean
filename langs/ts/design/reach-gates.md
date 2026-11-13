# Reach gates: what stops a run before the changed line (the lead, 2026-11-13)

## The count that came first

Unit level (lean on the planted function alone), lean 780607faab, 162 planted bugs never used to build lean
(`/root/fastloop/hard-held.txt`) and the 108 of the hard set. Of the 95 misses:

| class | unseen 162 | hard 108 |
|---|---|---|
| the run left the unit before the planted line | 35 | 13 |
| the line ran, the records agree | 23 | 5 |
| ASK | 8 | 2 |
| other | 4 | 5 |

The 48 "left before" misses split by the exit lean records (`bound.unreached.exit`): a throw by the engine after a
world answer, a throw by the engine with no world answer, a return, a throw by the program. No single stop holds them:
each run passes a chain of gates (a world answer, a fault, a condition), each gate lets a share of the inputs through,
and the product reaches no input at the depth of the change. The mechanisms below each remove one kind of gate for
every unit; none names a repository, a file or a bug kind.

## 1. A generic method's answer (LEAN_BREAK=tparam-answers-sites, tparam-answers)

`Container.get<T>(type: Constructable<T>): T` declares a bare type parameter as its answer. spec.mjs read it as
`tparam`, and fake.mjs typed drew it from the input pool of a type parameter (0, 'a', true, ...): the unit's first
`Container.get(Service).method()` threw `x is not a function` on every input, with no world answer to take back
(the answer was typed, so it was no entry of `answered`).

- spec.mjs: every call `X.m(...)` in the unit's file, X an imported binding whose member `m` answers a bare type
  parameter, is a site of the member with the return type the checker resolved at the call. The site's key holds the
  arguments that are literals, and `{ named }` for an argument that is a class or a function. Such a site is `exact`:
  it answers only a call its key matches. A call with no keyed argument is no site.
- fake.mjs siteReturns: a `{ named }` key matches a function argument of that name; for a handle (a class of a module
  lean stands in for) the name is the last member of its path.
- fake.mjs typed: a bare type parameter with no site is the varied answer, as an opaque shape is.

## 2. Odd inputs with no seeded fault (LEAN_BREAK=quiet-odd-inputs)

A world call faults one time in twelve (faultDraw). A unit of N world calls runs to its end on (11/12)^N of its
inputs: 50 % at 8 calls, 12 % at 24, 0.2 % at 70. drives.mjs quietInput already ran the odd inputs with no seeded
fault for a unit whose change sits in a function it hands out; it now does for every unit. The even inputs keep the
seeded faults; a fault a world recipe sets applies on both.

## 3. Held answers are objects (LEAN_BREAK=held-answers)

called.mjs `held`: a read whose value the function reads a member of (or destructures), and tests nowhere, is
answered a handle (fake.mjs heldHere, in `answer` and in a drive's `drawn`). The key is the member's name, or
`name()` for a call's answer; through a local never assigned again the key is the local's initializer, at the
statement that declares it. A read the function tests anywhere (`?.`, a condition, `!`, `&&`, `||`, `??`, a
comparison, `typeof`, `in`, `instanceof`) keeps the menu: both answers are the code's own cases.

## 4. Faults at the change (LEAN_BREAK=changed-statement-faults)

search.mjs changedStatements: the simple statements that hold a changed line, the simple statement before and after
each in its block, and the functions of the file they call by name. A world call made while one of them runs is an
answer the world search may make fail (run.mjs catchMove, the catch starts of searchWorld). A line moved across a
statement is named by the diff as the moved line alone; the order of two effects shows when the one between throws
(`store = s; subscribe(s)` against `subscribe(s); store = s`). This replaces the chance fault that mechanism 2 takes
from the odd inputs (react#37137~h1 was lost by 2 alone and is found by 4).

## Tried and dropped: a larger reach budget

Four times the tries for a search no draw of which ran the change, and a fresh perStart turn for a climb that moved:
0 of the 45 bugs still unreached (runs/w9g71-153140), the search still ends at its input bound on 22. More tries of the
same moves do not pass the gates that are left; not landed.

## Measured (unit level, machine 1, 345 bugs)

| set | 780607faab | mechanisms 1 to 4 (fbf297d393) |
|---|---|---|
| 108 hard | 82 | 84 (lost 0) |
| 75 easy | 70 | 70 (lost 0) |
| 162 unseen | 92 | 96 (lost 0) |

The pull-request sample: see the diary of 2026-11-13.

## The bar of a proposed test (LEAN_BREAK=new-test-partial)

new-test.mjs held a proposed test to every statement any draw completed: a statement a draw reached through world
answers no test can restate (`missed`) refused the test whole, while a statement no draw reached (`unreached`, lane
w9et) was reported beside it. So an answer that let a draw run further took the unit's test away: a unit lean reached
5 statements of 36 of got a test, one it reached 53 of (18 by restatable calls) got none. A missed statement is now
reported as an unreached one is (`statements.missed` names the lines); a test that completes no statement is still
none. The checker's decision states the count and the lines not run (outcomes.py reaches_part).

Measured on changed files of real pull requests (machine 1, no install), NEW units with a proposed test:
build list (28 even pull requests) 127 -> 157 of 243, lost 0, in 6 repositories; unseen list (25 odd) 83 -> 88 of
116, lost 0, in 3 repositories. Whether each test passes in the repository's runner is measured by the checks step.

## Dropped at bench level: sections 2 and 3 (odd inputs with no seeded fault, held answers)

Unit level (a WITNESS on the planted function) both gained. At bench level, where the finding must sit on the planted
line in the pull request's context, the candidate with all mechanisms lost 3 of 11 controlled bugs against the base
lean with the same checker on the same machine (h11.sh, machine 2), gaining 1. One mechanism group off per run (h3.sh):
with held answers off Checkmate#3185~h3 and three.js#34309~h3 are hits again (their findings had moved to another
line: witness/wrong-line); with the odd inputs' seeded faults back three.js#34610~h3 is a hit again (its changed code
is reached through a fault). Both are removed from the code; sections 2 and 3 above describe what was tried.
A unit-level WITNESS count is no yardstick of a bench hit: prhit.py reads the finding's line, and the bench-level run
of the affected bugs decides.
