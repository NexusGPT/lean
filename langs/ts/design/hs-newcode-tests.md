# hs-newcode-tests: the writer's stops on units no parent holds

Lane hs-newcode-tests, from `lane/w9g25` (850bdea30a). Twelve hard-set misses of the new-code class: the writer proposes
no test, or a test whose text repeats the PR's (the checker drops a repeat), or a test that does not reach the planted
line. The stops, id by id, are in the lane's report (`/root/lanes/hs-newcode-tests/final.md`). One shape covers two ids
and is built here.

## The shape: an undeclared pattern parameter of a JavaScript unit

A JavaScript unit's parameter that declares no type (no annotation, no JSDoc `@param`) and binds a NAME is `any` to the
checker. spec.mjs `declaredParams` reads that as `all`: every value is one of the declared type, a handle too
(declared.mjs `member`). The same parameter binding a PATTERN (`{ port, out, grep, raw = false }`) is read by the
checker as a record: one member per name, `any` where the file declares nothing (a default's own type, `raw?: boolean`,
aside). Those `any` members were opaque without `all`, so `member` answered 'unknown' at the first of them on every draw.
No draw was an admitted input, and the writer stopped at `no closed call of the unit: every drawn input reached the world
or was not admitted by the declared types`. The two readings say the same thing of the program (the file declares
nothing there), and only the name-bound one admitted inputs.

Lane w9cl's proposed type usually hides the gap: a proposal from the parameter's uses replaces the declared reading,
and `anyLeaves` makes its undeclared leaves `all`. When the proposal is withdrawn (lane w9cl2: a contract, or a diagnostic
the written type adds), "the parameter keeps its previous reading", and that reading was the opaque record.

**Rule** (`LEAN_BREAK=hs-newcode-tests-pattern-any`). In `declaredParams`, every untyped pattern parameter of a
JavaScript file (proposed.mjs `untypedParams`, the binding not an identifier, not a rest) takes `anyLeaves` on a copy of
its declared spec: an opaque leaf that is not unresolved, cut or named admits every value, as the name-bound parameter
does. A proposal that holds still replaces it (the proposal loop runs after). Lane B's spec is unchanged (the copy).

What it reads: the declaration's own reading. It names no file, unit or repository. A typed pattern (`{ a }: Opts`), a
JSDoc-typed one, a TypeScript file and a name-bound parameter are untouched.

## Why the proposal was withdrawn on the yardstick (not changed here)

n8n#41990's `startSink` sits in `scripts/telemetry/sink.mjs`, under a project whose module setting is node16/nodenext. The
proposal `{ port: number; out: any; ... }` was withdrawn on `TS1470: The 'import.meta' meta-property is not allowed in
files which will build into CommonJS output`. The proposal did not add that error. proposed.mjs `withdrawnBy` re-parses
the edited text with `ts.createSourceFile(sf.fileName, text, sf.languageVersion, true, sf.scriptKind)`. That call carries
no `impliedNodeFormat`, so the `.mjs` file is read as CommonJS in the second program, and every `import.meta` of an ES
module reads as an added diagnostic. Every proposal in such a file is then withdrawn. The fix (pass `{ languageVersion,
impliedNodeFormat }` from `sf`) is in proposed.mjs, which this lane does not own. It is left to the lead. The rule above
holds with or without that fix: a withdrawn or absent proposal no longer leaves the pattern unadmitted.

## Pair

`tests/pairs/new_unit_test_pattern_any`: `pick({ first, second, swap = false })` in an `.mjs` module that reads
`import.meta`, under a NodeNext tsconfig (the proposal is withdrawn there, as on the yardstick).

| tree | result |
|---|---|
| base 850bdea30a | FAIL: no test, `no drawn input is one the declared types say they admit (30 of 30 ...)` |
| this lane | PASS: `new:proposed-test`, statements missed [], check failed 0, world 0 |
| this lane, `LEAN_BREAK=hs-newcode-tests-pattern-any` | FAIL, as the base |

## Measured (the writer's path by hand: check.mjs, no parent, the PR's test files as `--tests`, n 30, seed 1)

| id | base 850bdea30a | this lane |
|---|---|---|
| n8n#41990~h2 (line 130 deleted) | no test: not admitted (30 of 30) | test, 3 cases, 3/3 pass, 22/31 statements, holding 129 reached; text differs from the PR side's |
| n8n#41990~h3 (lines 129/130 swapped) | no test: not admitted (30 of 30) | test, 3 cases, 3/3 pass, 23/32, line 129 reached; text differs from the PR side's |

The test asserts the response's `setHeader` calls through lean's model of `node:http` (lane hs-http-server): on the PR
side `[["Access-Control-Allow-Origin", "*"], ["Access-Control-Allow-Headers", "*"]]`, on ~h2 only the second, on ~h3
the two in the swapped order.
