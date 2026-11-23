# Read parity: lean's translation reads as the program does (lane m-hard-survivors-read-parity)

**The fault.** Lane B marks every call site of the pair's own two files (exec/callee-trace.mjs factMarks) to record the
callee facts: `o.m(a)` became `(t = o, typeof (g = t.m) === "function" ? S.f(pos, t, g, a) : t.m(a))`. When the member is
no function (a world answer of undefined, null, a number), the fallback called the member as written: a SECOND read of
`t.m`, and a TypeError whose text names lean's temporary (`_a.m is not a function`). A call that moves between the unit's
own file and a helper module (a module lean does not mark) then differs by one read and by its text: cline#14638
SdkSessionHistoryLoader.loadInitialMessages, a false WITNESS on the measuring lean (`arg0.readMessages` read 2 times on
the parent, 1 on the candidate; plain Node reads it once).

**The rule.** The fallback never reads the callee again: it calls `S.nf(text, ...args)` (notCallable), which raises the
engine's TypeError after the arguments were evaluated, its text the callee as the program wrote it (calleeText): a chain
of names and members as the engine prints it (`o.a.m`, `o.get(...).m`); any other callee (an element access, a
parenthesised expression) is its own source text, the same rule on both sides of a compare. The identifier form reads
the name once into a temporary. The TypeError is the one the engine throws where the program runs: the context's own
intrinsic TypeError, taken once per context from an error the engine raises there (`null()`), read with the host's own
functions (a first form threw the host's TypeError: the pair's catch read `instanceof TypeError` true and the prototype
the host's in the marked file, false in a helper module, a new false WITNESS; LEAN_BREAK=not-callable-realm).

**The test.** tests/read-parity.mjs: a table of syntax forms (a plain, chained and result call, an optional call, a nullish
form, a member read twice by the program, logical and compound assignment, increment, destructuring with defaults,
spread, `in`, `typeof`, `delete`, for-in, template, tagged call, computed-key call, a getter in a condition, an inline
function argument, an identifier call, a catch reading the message), each compiled by lean's emit of a fact file
(run.mjs compileUnitForTest) and by the plain emit, run on one counting stand-in per member value (a function, undefined,
null, a number), each form in a context of its own: reads, writes, their order, the outcome and four facts of a thrown
error read in the program's realm compared. Today 6 of 22 forms differed; see the test's own count for the forms since.
tests/read-parity-pair.mjs: the moved call is no WITNESS with the rule; a program that really reads twice stays one.

**Not marked, so not changed.** An optional call, super, require, eval, import, an element access callee, a private name,
and a call whose arguments hold an inline function stay as written (the engine's own read and text).

**Switch.** `LEAN_BREAK=read-parity`: the fallback as before.

**What the mark's text told another reader (lane m-hard-survivors-redrive-fix).** capturesOf (exec/run.mjs outerUse, the
hs-state redrive, design/hs-state-later-steps.md) finds a handed-out function's writes in its emitted text: a call
`X.push(...)`, `X.splice(...)`. The old fallback repeated the call as written (`_a.push(fn)`), and that never-run text
alone made a listen and its unsubscribe writers of `listeners`. With the fallback `S.nf("listeners.push", fn)` no writer
was found and tests/pairs/hs_state_redrive lost its WITNESS (candidate 40). Now the read of a writing member the mark holds
for its call (`(_b = _a.push)`) counts as that call's write; the emit is unchanged, so every read-parity form keeps its
result. LEAN_BREAK=redrive-marked-writes: as before.

**The words of a stand-in's stop (lane m-hard-survivors-one-argument-fix).** The thrown record names a test configuration's
stand-in that lacks an import's export (exec/fake.mjs standInOf, design/thrown-record.md) by reading the error's message.
It read only the emitted member form (`core_1.setLogger is not a function`); since this lane the message is the program's
own callee text (`setLogger is not a function`), and tests/thrown-record-stand-in.mjs lost its words on candidate 40 (the
verdict unchanged). The binding before the name is now optional: a named import is found by the name, a namespace import
still by its binding. LEAN_BREAK=thrown-record-callee-text: the member form only, as before.
