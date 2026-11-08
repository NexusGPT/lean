# Lane w9g11: a side's copy stands for the real file within its own module graph

## The gap
A pair's sides are often written as dotted copies beside the real file: pr.mjs writes the head and the base as `.lean_head_<pid>_<name>` and `.lean_base_<pid>_<name>`; the checker's cause stage writes `.lean_cause<k>_<name>` (a hunk reverted) and `.lean_callee<k>_<name>`, and runs `check.mjs --parent <copy> --candidate <real>` (the A run) or copy against copy. Lean loaded a copy under its own path, and every module the copy's imports reach that imports the file back (a cycle: node's `internal/url` requiring `internal/util/inspect`, a helper importing the module that imports it) resolved to the real path on disk. So a side whose entry was a copy ran two instances of the module, the copy and the on-disk version, whose text may be the other side's; a side whose entry was the real file ran one. Two effects:
- module-level state differed by side alone (a lazy `internalUrl ??= require(...)`, a cache, a singleton): lane hs-paired-leaves saw node#66159~h2's A run report a WITNESS whose recipe left the planted line equal on both sides, the parent recording a `process.cwd` and a lazy require the candidate did not;
- a change read back through the cycle was the on-disk text on both sides: invisible, a missed witness.
Mutant copies (`.lean_mutant_<pid>_<unit>_<k>`) and the writer's test copies (`.lean_test_<pid>_...`) have the same hazard on the NEW path; their names do not carry the real file, so their writers register the pair (the next step of this lane).

## The rule
exec/run.mjs: `realOfSide(abs)` names the real file a copy stands for: one a caller registered (`registerSide`, from check.mjs `--parent-as` / `--candidate-as`), else the dotted pattern `.lean_<tag>(_<pid>)?_<name>` for a tag other than `mutant` or `test`, when that file exists. `sandbox()` keeps one alias map per side: when the side's entry loads, its real path maps to the entry; `req` passes every resolved relative import and every repository-mapped file through the map, so a cycle back to the module reaches the copy (cached, as Node's partial exports are). Nothing names a unit, a file or a repository.

LEAN_BREAK=w9g11-side-copies: the real path, as before.

## The pair
`tests/pairs/search_side_cycle` (parentAs candidate.ts; laneBOnly): count(xs) returns clamp(xs.length) through helper.ts, which imports LIMIT back from `./candidate`; the parent copy's LIMIT is 2, the candidate's 3. Base: PASS-bounded (both sides read the on-disk LIMIT 3). With the rule: WITNESS. Under the break: PASS-bounded.

## Measured
## The NEW path
The writer's copies have the same hazard: a mutant (`.lean_mutant_<pid>_<unit>_<k>`, new-test.mjs killsOf) and the exported sibling the self-check imports (`.lean_export_<pid>_<unit>`) sit beside the candidate, and a helper that imports the candidate back reached the real file. Their names do not carry the real file, so their writers register the pair (run.mjs `registerSide`), and new-unit.mjs `loadCandidate` sets the entry's side; `link` resolves the real path to the copy within that load. Pair `new_unit_test_side_cycle`: depth re-entered through a helper on a path only the helper's private token opens; mutants on the inner path survived (15 of 22 killed) and are now killed (19 of 22); under the break 15 of 22.

## Measured
- Pairs: `search_side_cycle` PASS-bounded on the base, WITNESS with the rule, PASS-bounded under the break; `new_unit_test_side_cycle` 15 of 22 mutants killed on the base, 19 of 22 with the rule.
- node#66159~h2's edit-only run (the cause stage's A run by hand, the mutant applied to a fresh node checkout): PASS-bounded on w9g10 and on w9g11 alike (`the records agree on the 28 inputs that complete line 2006`); the false WITNESS lane hs-paired-leaves saw needs its paired move to reach the input, so it is measured on paired-leaves alone against paired-leaves with this rule (below).

