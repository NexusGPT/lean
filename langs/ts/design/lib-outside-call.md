# lib-outside-call: lean's lib checker is built lazily, never under a unit's guarded call (lane m-merge-lean, 18 Nov)

**The fault.** Pair platform_extends, unit isBadge, failed about 1 % of runs alone with lane B ASK: "input 0: parent
lean's own code threw TypeError: Cannot read properties of undefined (reading 'flags')". That was 5 failures in 512 runs.
- The stack shows where it happens. platform.mjs libChecker builds a TypeScript program over lib.es2022 and lib.dom.d.ts
  (about 2 s), lazily, the first time a unit touches a platform object. Here the first touch was inside the unit's call
  (`new Badge`, a set trap on an `HTMLElement` subclass), under run.mjs guardedCall and the vm's watchdog.
- The cause, read from a failing run's log with probes on the build and the watchdog (out/own-fault/hunt5, r134):
  - the build started;
  - at the call's bound (2,000 ms) the watchdog stopped the call, and with it the build half done;
  - the next build in the process (14 ms later) met TypeScript's state as that stop left it, and threw.
  - The 4-at-a-time runs never failed (0 of 60): under load the watchdog's bound is scaled up, and the build fit.

**The rule.** The build never runs under a guarded call.
- A call that needs the checker first, where its input can run again (run.mjs runInput, `guard.restartable`), ends at
  once (LibOutsideCall). guard.libWanted is set.
- runInput then builds the checker outside any call (buildPlatformLib) and runs the input once more on fresh
  environments. The first run's observation is dropped.
- A call outside such a scope builds in place, as before.
- A unit that never touches a platform object never builds it: nothing is built eagerly.
- The checker records whether it was built under a guarded call (libBuiltUnderGuard), and the test asserts it was not.
- exec/guard-state.mjs holds the shared state: depth, restartable, libWanted.
- LEAN_BREAK=lib-outside-call: in place always, as before.

**Test.** tests/lib-outside-call.mjs (4 checks):
- the call ends at once and asks for the build, with nothing built under the guard;
- the build runs outside any call and says so;
- the call again reads the declared members.
- 2 fail under the switch.
