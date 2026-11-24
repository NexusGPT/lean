# import-binding: a guard's constant followed through its import binding (m-merge-lean, the lead's ruling of 23 Nov)

**Gap.**
- A guard that tests a pattern or a value its file imports (`import { SHA } from './patterns'; if (!SHA.test(x))`) gave
  neither path any value of it. The draws read the file's own patterns and its callees' (design/callee-pattern.md). The
  search's near pool read the same file's literals and functions (design/deciding-values.md).
- Stand-in b of out/guards-nc failed both ways: 0 of 30 draws for the new unit, and "every one of the 30 inputs threw at
  a guard" for the changed unit.

**Rule.**
- **The reader.** exec/import-binding.mjs `importedValues(sf, name)` reads, by syntax alone, the value a name of the
  file's named imports holds in the module it comes from:
  - the module: a relative specifier, as the file, the file with a source extension, or its folder's index;
  - the declaration: `export const N = ...`, or `const N` with `export { N }`;
  - a re-export (`export { N } from`, `export { M as N } from`), followed NEAR_IMPORT_HOPS (2) modules deep, at most
    NEAR_IMPORT_FILES (8) files;
  - the value: a regular-expression literal, `new RegExp('...')`, a string, a number, or a list or a Set of them.
- **Who reads it.**
  - spec.mjs, for the draws: a pattern joins the unit's patterns (sampled by gen.mjs), a string and a number its
    literals.
  - search.mjs `unitBranches`, for the near pool: a name inside a target condition.
- **A pattern the sampler cannot read** (a lookaround, a backreference: regex-sample.mjs returns none) is NAMED, never
  guessed. The ASK of a changed unit whose inputs all threw at the guard gets "not read: the guard's pattern <p>
  (imported as N) holds a construct the pattern sampler does not read". A new unit's new:draws claim says the same.

**Test.** tests/import-binding.mjs, with tests/fixtures/import-binding: an imported pattern (changed and new), a pattern
re-exported through a barrel, and an imported lookahead (changed and new). Switch: LEAN_BREAK=import-binding.

## Only the names a condition reads (the lead's ruling of 24 Nov)

**The fault.** The reader was asked for EVERY name the unit reads that its file imports. A unit that reads imported
constants anywhere (an argument it passes on, a value it returns) then drew from them, so its drawn values changed
although no guard asked for them. On the hard set a planted change of a parameter default, found before the merge,
read "the difference needs other hunks, not the edit": the run of the planted hunk alone read PASS-bounded. The rerun
of that case on scratch commits names this rule (found with import-binding off, lost with the three other rules of
the merge off one by one), and finds the change again when only the names of conditions are followed.

**The rule** (exec/spec.mjs specOf). The names are those a condition of the unit reads: the test of an `if`, of a loop
(`while`, `do`, `for`), of a conditional expression, the value of a `switch` and of its cases. That is the gap this
note opens with (a guard that tests a pattern or a value its file imports). The search's near pool already read the
names of a target condition alone.

**Switch.** `LEAN_BREAK=import-binding-guards`: every name the unit reads, as the merge had it.
**Test.** tests/import-binding.mjs, the two checks "names".
