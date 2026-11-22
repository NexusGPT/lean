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
the name once into a temporary. The TypeError is the host's, which the unit's context hands the program as its own.

**The test.** tests/read-parity.mjs: a table of syntax forms (a plain, chained and result call, an optional call, a nullish
form, a member read twice by the program, logical and compound assignment, increment, destructuring with defaults,
spread, `in`, `typeof`, `delete`, for-in, template, tagged call, computed-key call, a getter in a condition, an inline
function argument, an identifier call, a catch reading the message), each compiled by lean's emit of a fact file
(run.mjs compileUnitForTest) and by the plain emit, run on one counting stand-in per member value (a function, undefined,
null, a number): reads, writes and the outcome compared. Today 6 of 22 forms differ; with the rule 22 of 22 are equal.
tests/read-parity-pair.mjs: the moved call is no WITNESS with the rule; a program that really reads twice stays one.

**Not marked, so not changed.** An optional call, super, require, eval, import, an element access callee, a private name,
and a call whose arguments hold an inline function stay as written (the engine's own read and text).

**Switch.** `LEAN_BREAK=read-parity`: the fallback as before.
