# reach-steps-once (lane m-speed)

## What it fixes
A new unit's writer resumes the reach walk (new-test.mjs loadsOf, new-unit.mjs unitWalk resume) under a 20 s CPU bound
(REACH_RESUME_MS). On three.js#34402 that resume ran to its bound and returned false on every unit traced: 22.1 s on
sampleDirectional, 32.2 s on VXGINode.get_bounces. The writer's own time was 508 of the children's 1,170 thread-CPU
seconds. The walk's time is reach.mjs close(). One child replayed 1,474,215 owners over 6,547 distinct ones, and those
replays applied 85.5M steps:
- 53.0M were repeats of an identical (kind, node) step already earlier in the same owner's list.
- 20.05M were `carriedAt` steps arriving after every class was already carried.
- Every one of those, and every subclass scan of `addMember`, also asked the environment for LEAN_BREAK. broken() took
  8.4 s self time of the 21.4 s walk.

Rounds of carried code (closure's up to 16 re-closes) hold 31,057 of 895,229 replays (3.5 %). So the fix is not an
incremental round; it is not applying steps that cannot change anything.

## The mechanism
Every step a closure applies is idempotent (a Set's add, a flag), and a closure's sets only grow. So:
1. In an owner's step list, a step identical to an earlier one of the same list (same kind, same node) does nothing.
   The list is applied without such repeats (onceSteps `all`, memoized per list), first occurrences in order.
2. A `carriedAt` step does nothing once every class of the file is carried. A replay that starts with every class
   carried uses the list without its `carriedAt` steps (`rest`).
3. `addMember` scans a member's subclass overrides and field initializers once per close (`membered`). A second call
   adds nothing new.
4. close() reads `reach-steps-once` and `w9dy2-reach-steps` once, and the class helpers it calls (baseOf, subclassesOf,
   directOf) read the w9dy2 switch through the close's snapshot (stepsOff). Outside a close each use reads the
   environment as before. break.mjs is unchanged: broken() reads the environment on each call.

Each set is filled with the same members in the same order, so owners, own owners, keyText, classes and code are
byte-equal. This is a pure speed change with rows equal. Under LEAN_BREAK=w9dy2-reach-steps nothing changes: each owner
is walked again as before.

## Switch
LEAN_BREAK=reach-steps-once: every step of every list applied and each switch read at each step, as before.

## Proof
- tests/reach-steps-once.mjs: on a file whose untyped values carry every class, with overrides and repeated names,
  every root's reach is equal with the switch on and off (owners in order, own owners, keyText, reachesFile, classes,
  code), and fewer steps are applied. `--break` fails on the step count.
- Real files (three.js#34402 checkout), roots compared on and off: see the dossier (eq1, eq2).
- Unit and PR timings and rows: see the dossier.
