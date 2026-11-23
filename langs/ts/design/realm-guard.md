# realm-guard (lane m-hard-ask, 22 Nov)

## What it fixes
The unit's context is handed some of the host's own classes (exec/run.mjs sandbox: Object, Array, String, Promise, Error's
proxies, Buffer, ...) and real builtins (exec/fakes/pure.mjs). A program that changes a member of one of them, or freezes
one, changes it for lean's own code and for the other side in the same worker. The pairs of 22 Nov (out/cg/proto, out/cg/B):
- a polyfill on one side hid a real difference, in both orders;
- a freeze made a false WITNESS on two identical files;
- one replaced array method turned every switch off;
- a replaced map or split broke lane B, and a replaced then ended the run.
No record said so. Until the program's names are the context's own classes (the larger route), this DETECTS the change.

## The rule
- exec/realm-guard.mjs fingerprints 141 host classes and objects: the global classes and namespaces the context can
  reach (with their prototypes), the typed-array base, the iterator prototypes, and the pure builtin modules' objects
  and classes. The fingerprint holds each own member's key, value identity and attributes, and whether the holder is
  extensible, sealed or frozen.
- The true state is taken when the module loads, in the worker, before any code under check runs. It is taken once more
  right after lean's own allocation wrappers are installed at the process's first context (realmRebase), once.
- The guards:
  - after each side's load and after each side's input (exec/run.mjs mountSides, observeSide);
  - after each side's module evaluation (module units);
  - at the unit's end (runPairInProcess; the new-file child's units).
  A change is attributed to the side and phase whose guard first sees it.
- EACH SIDE FROM THE TRUE STATE (the repair of 22 Nov): the guard at the end of a side's input (its run, or a module
  unit's evaluation) takes away every member the side ADDED to a host holder (Reflect.deleteProperty, taken at load). The
  other side and the next input then start from the true state, and each side's additions are its own: they are compared
  INPUT BY INPUT, parent against candidate. Before, a member the parent added stayed for the candidate: the candidate's
  identical addition was no new sighting, and the two sides read as adding differently. Pairs heap_3 (rename, clear,
  markRead) and heap_shapes (retitle): a drawn key `constructor` or `__proto__` reached Object or Object.prototype through
  a record lean handed, and both sides wrote the same member on the same input.
- A member that cannot be taken away (not configurable) is a change the run keeps: ASK. A replaced or removed member, or
  a frozen, sealed or non-extensible holder, is not taken back: ASK, as before.
- Each input's module is loaded afresh (mountSides), so a load-time addition is in place for its own input's run.
- EVERY PHASE (the phase guards of 22 and 23 Nov): a side's additions are taken away, and charged to the phase that made
  them, wherever a side runs, not only at its input's end:
  - lane B's mount (mountSides): a side's load-time additions are taken away when it is mounted and given back when its
    own input runs (observeSide), so the other side mounts from the true state;
  - the command sequences (runSequences): each side's path ends with its additions taken away;
  - the warm compile of a module unit: its load leaves the realm as it found it;
  - the environment programs (exec/program.mjs) and the class programs (exec/programs.mjs), where both sides stay alive
    and their steps interleave: a SWAP, each side's additions taken away after its step and given back before its next
    (realmGuard with end returns what it took; realmGive puts it back), so a side's own later steps still find them and
    the other side never does. A plain end guard there would remove a side's own polyfill under its later steps.
  The stack trap of 22 Nov (out/gp/trap2.log) found the additions the per-input guards missed in the environment
  programs' setup mounts and in the search's mounts. LEAN_BREAK=realm-phase-guards: the per-input guards only.
  Ruling 2 (below) lands with these guards: a phase left unguarded could make an "additions only" WITNESS false.
- A FOUND DIFFERENCE STANDS (the lead's ruling 2 of 22 Nov): a WITNESS whose sides only ADDED members (nothing replaced,
  removed or frozen) was shown with each side run from the true state, its exact replay through the same guards: it
  stands, the key naming what each side added. A SAME answer whose additions differ stays ASK. An addition seen only at
  the unit's end (made outside the per-input guards) is unattributed and reads ASK. LEAN_BREAK=realm-witness-stands: ASK.
- The verdict:
  - a member replaced or removed, its attributes changed, or a holder frozen, sealed or made non-extensible, by either
    side or an unattributed phase: ASK, kind host-realm-changed, its words naming the path;
  - members added and the two sides' additions differ (a member on one side only, or another source text or value): ASK,
    the same kind;
  - members added alike by both sides: the verdict stands, with the key.
  - a unit already ASK (another rule's words, such as the witness control's "differs from itself") keeps its words,
    with the key.
  A run that breaks lean's own code after such a change says so too (the ASK, with lean's failure).
- A changed process runs no further unit:
  - lane B's worker runs one unit and ends;
  - the new-file child stops after the changed unit, and its parent resumes the rest in a fresh child;
  - the list entry's child ends after the item;
  - any other process that runs units in-process (pr.mjs's ledger worker for new units) answers each later unit ASK:
    "host realm changed before this unit".
- The record: lane B's bound.hostRealm and result.hostRealm; check.mjs output `hostRealm` (and `kind`); the pr.mjs row
  key `hostRealm` = { changes: [{ path, kind: added | replaced | removed | attributes | frozen | sealed |
  not extensible, side: parent | candidate | unknown, at }] (at most 12), total, verdict }.
- The detector uses nothing the program can change: its reflection functions are taken at load. Below its marker it walks
  with index loops and calls no method of any value; tests/realm-guard.mjs reads its source.
- LEAN_BREAK=host-realm-guard: no fingerprint, no guard, no key.

## Limits
- (closed by the repair of 22 Nov) both sides adding the same polyfill conditionally: each side now runs from the true
  state, so both add it, alike.
- A replaced Promise.prototype.then can end the worker before its end guard. The run then says it ended inside a unit
  (check.mjs: "the run ended before a verdict").

## Tests
tests/realm-guard.mjs (rows realm-guard, realm-guard-break).
