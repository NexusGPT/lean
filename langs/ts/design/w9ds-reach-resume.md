# w9ds: the writer reads a capped reach to its end (2026-11-05)

Owner's rules, verbatim: "make sure you are not overfitting (NEVER)… structural fixes every time, with no regression";
"never do point fixes and always generalise the issues as much as possible so it can be extended to anything".

## The census (short)

The 20 "needs a stub" units of the w3 run (`/root/da-bench/w3/RESULT.md`, Table A; lean 40164b6ec1), checked again on
the shared head cc4e509af0 with the writer's own path (check.mjs candidate-only at each PR head):

| surface the stop names | w3 run (40164b6ec1) | shared head (cc4e509af0) |
|---|---|---|
| a host global named (`names process`, `names document`) | 12 | 0 (lane w9cs: a trapped naming is a recorded request) |
| a package binding read without a trap | 2 | **13** (cline 11, n8n 1, Checkmate 1) |
| a module binding set at load that asked the world | 3 | 2 |
| a value no test restates (a `$map` an input handle answered) | 2 | 2 |
| a call whose arguments or outcome hold a world value | 1 | 0 (proposed now, lane w9cq) |
| no longer a stub stop (proposed, below the bar) | – | 3 |

The 13 units of the largest class have one cause. Every entry of their reach is one a stub at load answers (lane w9cq: a
package binding is answered by its package, `vi.mock(spec, handles)`). But the draws' walk stopped at a bound, so the
reach was never read whole, and w9cq stubs only a reach read whole:

- past its first three entries (a repeated one counted), the walk reads only owners of files it has already read, and
  at most `REACH_OWNERS` (64) owners;
- in all 13 the walk stopped at an owner of a file it had not read (`capped`, 36–50 owners walked).

## The rule

The bounds are there for the draws. `unitWorld` runs in the unit's first draw, and an unbounded walk ate the draw budget
(w9cq: n8n#42112, 554 owners in 136 files, 14–19 s a walk). So the bounds stay. What changes:

1. **A capped walk keeps where it stopped** (new-unit.mjs `unitWorld` `walkOn`, `resume`). When a bound stops the walk
   and every entry so far is answered (`open`), the reach's `load` carries `complete: false` and `resume(over)`. The
   owner the bound stopped at goes back to the head of the queue. `resume` lifts both bounds and walks on to the end. It
   then runs the top-level-statement pass again over every file reached. It stops early only when `over()` (the
   writer's bound) says so or an entry is not answered. The three entries shown, and so every reason text, do not change.
2. **The writer resumes it once, after the draws** (new-test.mjs `loadsOf`, new-unit.mjs `resumeReach`). A case's reach
   that is not complete is read on within `REACH_RESUME_MS` (20 s of CPU time, `clockBound`). The result stays on the
   reach, so every case of the unit (or every case through one caller) shares one walk. A walk that bound stops, or one
   that meets an entry no stub answers, stays unread whole, and the case keeps its refusal, as before.
3. **A joined reach** (a member's and its constructor's, `joinWorld`) is resumable when either side is. Resuming it
   resumes both and joins their notes again.

The rule reads the reach's own state (capped, every entry answered). It never reads a file, package or unit name.
Nothing changes in the draws.

## Checks

- Pair `new_unit_test_reach_resume` (candidate-only). `classify` reads three classes of `remote-kit` as `instanceof`'s
  right side, then calls a pure helper of `status.ts`, which the walk had not read when it found the three entries.
  - Shared head: refused ("the unit's reach: a package binding `RemoteError` is read without a trap").
  - With the rule: `new:proposed-test` with `vi.mock("remote-kit", …)`, world `{stubs: 1, surfaces: [load:remote-kit],
    loads: [remote-kit]}`, check 2/2 passed, world 0, 4 of 4 statements.
  - `LEAN_BREAK=w9ds-reach-resume` (tests/break.mjs): refused again.
- Pairs `new_unit_test_world_stubs`, `new_unit_test_runner_surface`, `new_unit_test_load` and `callee_fact` stay green.
  `tests/new-unit-test.mjs` stays green (86 checks). `tests/opaque-unit.mjs --break` exits 1.
- The census units on this head: no unit of the class stops on its reach any more.
  - Two become tests: cline `errorMessage` and `diagnostic`, through `loadAgentPluginPackages`, with
    `@cline/shared/storage` stubbed at load.
  - The rest stop at their next surface: seven on an `fs.stat` answer holding functions (a value no test restates),
    three below the bar, one on `new` of a package class plus a timer.
  - The seven units outside the class are unchanged.

## Open

- An answer whose members are functions (`fs.stat`'s `Stats`, `isDirectory()`) is the next stop of seven of the 13 units.
  It is the w9al "member of an answered value" refusal: an input-handle-like stub of the answer would restate it.
- The reach of a module binding set at load from a behavioural model, and a `$map` answer, stay as w9cs3 lists them.
