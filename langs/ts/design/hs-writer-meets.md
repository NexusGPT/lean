# A member read the unit compares with a value meets it on the writer's draws (lane hs-writer-meets)

## The gap

Lane B's input search tries the literals of a changed condition (search.mjs searchWorld `lit:`, design/w9ac-compare-literals.md)
and meets a world answer with the other side of a gate (design/w9bm-world-decided.md). The test writer's draws had neither.
An untyped answer of the world (fake.mjs `answer`) came from the fixed menu (a handle, null, undefined, [], '', 0, false,
true), so a guard that compares a world answer with a literal, or looks it up as a key, never held on any draw, and the
statements behind it were reached by no case of the test lean writes.

gemini-cli#27631~h3 (`collectEvalCalls`, driven through its exported caller `analyzeEvalSource`): line 229
`onCall(node, helperName)` sits behind `helperName && helpers[helperName]`. `helpers` is a table the unit builds from the
literals of `BASE_EVAL_HELPERS` ('evalTest', 'appEvalTest', 'componentEvalTest'); `helperName` is `getCalledIdentifierName(node)`,
which returns `callExpression.expression.text`, a read of the handle the fake of `ts.forEachChild` handed the visitor
(`module:typescript.forEachChild#cb.arg0.expression.text`). Two things kept it off every draw:

1. The menu never answers a helper's name.
2. A callback handle's path has no `(`, so `answer` took it for a module's own member and answered a handle on every draw
   (`path.startsWith('module:') && !path.includes('(')`).

On the way a second gap showed. The writer's own loader (new-unit.mjs `loadCandidate`) transpiles with the branch probes
only, never the statement marks (run.mjs compileWithSites). So `siteState.current` is null on every writer draw, and w9bd's
rule (a member the running statement calls is a function: fake.mjs `calledHere`, called.mjs) never applied there. On
gemini, `sourceFile.getLineAndCharacterOfPosition(...)` in `getLocation` was answered `undefined` from the menu, and the
call threw `is not a function` on the world's account.

## The rules

**hs-writer-meets.** compared.mjs `writerMeets(node, checker)` reads the unit's reach: its node, the functions of the
project it calls (transitively, at most 64; a declaration file's or a package's are not), and the module constants they
read. It builds key → `{ values, lookup }`:
- `values` holds the literals (a string, a nonzero number) a read is compared with: `===`, `!==`, `==`, `!=`, a case clause,
  or an `.includes` on a list of literals (in place, or a const bound to an array literal).
- `lookup` marks a read that is a lookup's key: `o[read]`, `o.has(read)`, `o.get(read)`, `read in o`.

A read is a member (`a.k` → `k`) or a call (`m()`). It can also be a local initialised from one, or a call of a project
function whose returns are such reads; the checker follows these three levels deep, and takes each branch of `??`, `||`,
`&&` and `?:`. `names` holds every string literal the reach compares with anything: a name the unit tests for is one it
keys by.

spec.mjs keeps the table as a non-enumerable `meets`. On the writer's draws only (`Environment.writer` sets
`writerDraws`), fake.mjs `meetOf` answers an untyped run-time read whose key is in the table with one of its values, on
MEET_SHARE (0.5) of the draws. The choice comes from a hash of the seed and the path of its own, so every other answer
draws as before. A compared read takes one of its literals. A lookup's key takes one of `names` or one of the input's own
keys (gen.mjs `inputKeys`: the own keys of the input's plain objects, to depth 3).

Some reads take no meet: a member the running statement calls, a drive's argument (`drawn` has its pools), a module's own
export, and a path the world search set. The meet is tried before the module-member short-circuit, so a callback handle's
member meets too. Lane B's runs make no such draw. A met answer is a primitive in the case's world, restated as the menu's
'' is.

**hs-writer-called.** fake.mjs `calledHere`: on a writer draw with no running site, a member that the unit's reach only
ever calls (`a.m(...)`, never read otherwise: writerMeets `called`) is a function. Lane B always has a site, so it is
unchanged.

Syntax and declarations only; no file, unit or repository is named. LEAN_BREAK=hs-writer-meets puts the menu back for the
compared reads; LEAN_BREAK=hs-writer-called puts it back for the called members. Each break leaves the other rule on.

## The pairs

- `tests/pairs/new_unit_test_writer_meets` (candidate-only): `weightOf` reads the document of `conf-kit` (declared, not
  installed). It compares `doc.format === 'strict'` and looks `table[levelName(doc)]` up in a table built from the levels
  `isLevel` tests for. The check is a proposed test whose cases complete every statement (`statements.unreached: []`).
  States: base 67b8310b39 FAIL (the two guarded statements unreached); rule PASS; LEAN_BREAK=hs-writer-meets FAIL.
- `tests/pairs/new_unit_test_writer_called` (candidate-only): `save` calls nine members of the handle `store-kit`'s `open`
  answers (two through `flushAll`) and reads none of them as a value. On the base no case reaches `return 'saved'`.
  States: base FAIL; rule PASS; LEAN_BREAK=hs-writer-called FAIL.

## Measured

See /root/lanes/hs-writer-meets/final.md for the per-id numbers. Writer path by hand on the lane's checkouts
(hard_check's command, n 30):

| id | base 67b8310b39 | rules f7472d4ae6 |
|---|---|---|
| gemini-cli#27631~h3 | proposed test, 1 case, statements 5 of 9 (227, 228, 229, 223 unreached) | 2 cases, 7 of 9: the guard at 228 holds on one draw; 229 is not completed (that draw's later menu answer `getLineAndCharacterOfPosition()` is null and `location.line` throws) |
| cline#14078~h1 | 5 cases, 7 of 16 | unchanged (its guards read typed answers and the receiver handle's `disposed`, not a compared untyped read) |
| three.js#35267~m3 | no test: `get drive#1.arg0.depthTexture` | unchanged (a drive's argument, not this shape) |
| n8n#41883~h1 | no test: the load stop (`RateLimitSettingsPublicDto` read without a trap), which lane hs-newcode-load closes and which is not on this base | unchanged |
