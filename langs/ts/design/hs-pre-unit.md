# What a run spends before its first unit, and what a new unit costs (lane hs-pre-unit)

pr.mjs spends a part of its 1,200 CPU seconds before its first unit begins: `changed-files` (which holds `head-reading`
and `lint`, nested phases of the phase clock, not added to it), `typed`, `directives`, `callers`, `base-reading`. Every
change here is a cost change: the rows, and each phase's output, stay byte-equal.

## What the lint spends (census, machine 1, `measure/` of the lane)

`changed-files` is `head-reading` (one TypeScript program per tsconfig over the changed head files) and `lint`
(pr.mjs changedUnits: lint/lint.mjs lintFile per file, one call over all its changed units' spans). lintFile is lower.mjs
lowerFile, and a CPU profile of cline#13652's lint (73.5 s of 79 s of changed-files; `--cpu-prof` on the ledger
worker, `measure/prof.py <profile> changedUnits`) put 69 of its 72 s in lowerFile's phase 4: the translator run on each
unit the lint admitted (translate.mjs translate, `--core --heap --only <unit>`, as lane A runs it), whose refusal is
the unit's lint record. Inside it: the subset gate's admission 38 s, the file analyses 29 s (the site-steps admission
of every unit and the faithful number rewrite), the emission 10 s.

lowerFile shares one analyses map across the units of a file (lowering-cache's shared file analyses). The lowering
profile (lower.mjs startLoweringProfile, read on a scratch tree) said 33 files lowered, but the site-steps admission and
the faithful rewrite built 125 times each, and the admission run 679 times:

1. a unit whose faithful reading the translator refuses is read again exactly (translate.mjs translate: any failure of
   the faithful attempt); the map held one reading context and was cleared at each switch, so the next unit's faithful
   reading built the file's whole admission and its faithful rewrite (a new TypeScript program) again;
2. every round of the opacity ladder (translateGraded, translateSites) and the exact retry admitted the same ranges again;
3. each unit's gate admitted its own ranges (the unit and its same-file callees), and each admission does the lint's
   whole-file preparation again (normalisation, every callback's environment, the exception and generator readings),
   while the faithful reading's site-steps admission of every unit of the file is already built.

## Mechanism 1 (35594bc67f): every reading context keeps its analyses; the same ranges are admitted once

translate.mjs analysisContext: the shared map holds a list of contexts (loaded source, checker, project, exact or
faithful numbers), each with its own analyses; a translation finds its context's analyses as they were built.
gateAdmission: the admission of the same ranges over the same written reading is kept per shared map, each use a copy
of its findings plus the promise readings it collected. Only lower.mjs lowerFile passes a shared map: lane A's
translations (check.mjs) never share one and are unchanged. translate.mjs keeps every line number (a translator
refusal's record names its site by line).

Same by construction: an analysis is a function of its context (the map already served one build to every unit of a
context); an admission is a function of the file as written, the ranges, the project and the loaded program.
What would prove it wrong: a lowerFile record (the lint's output) that differs from the record with
`LEAN_BREAK=hs-pre-contexts` (or `hs-pre-admissions`). Checked: 1,503 pair fixture files and the changed files of three
parents byte-equal (the commit's message lists the commands).

## Mechanism 2 (12b4893da5): the gate of a unit is read off the admission of every unit

The gate of a translation is the admission of every unit of the file (the site-steps admission, now kept once per
written reading for both readings: wholeAdmission), with the findings of the translation's own units kept, as
translateOnce already filters an admission of its own ranges. It rests on one reading: a unit's findings are its own
walk's, whichever other units the admission walks. lint/lint.mjs admissionFindings walks every unit whose lines meet a
range (the units enclosing it too, so a nested callback's walk is in both), and pr.mjs changedUnits already lints all of
a file's units in one call on the same reading (LEAN_BREAK=w9f-lint-once). The promise readings the gate gives the
translation are the whole admission's: each names its own node (start and end), read only where the translation meets it.

What would prove it wrong: a gate (the findings of the translation's units after translateOnce's filter) that differs
from the gate of the ranges' own admission. Checked by a verification aid (scratch tree only, `measure/verify.sh`: both
gates per translation, compared as JSON, and the narrow admission's promise readings looked up in the whole's) on the
1,503 pair fixture files (6,332 gates, 0 differ, 0 readings missing) and the ten census parents; then the records
byte-equal as above. `LEAN_BREAK=hs-pre-whole`: the ranges admitted (once per ranges, mechanism 1).

## Mechanism 3 (ba9b8ef48c): the repository's reading of a program's files is made once (common.mjs repositoryRaises)

The lint asks, for each diagnostic of lean's strict program, whether the repository's own compiler options raise it too
(lane w9cr): a second program with the repository's options, made per file from lean's program as the old program.
Lean's program has other options, so TypeScript resolved the modules of the whole program again for each file (n8n#42224:
15 of 47 s of the lint in a CPU profile). A later file of the same program now starts from the first file's repository
program: the same roots, options and texts, so the structure is reused whole, and each file is still checked by a
checker of its own (no order between files). What would prove it wrong: a file's diagnostics under the repository's
options that differ from the reading made from lean's program; checked by tests/hs-pre-unit.mjs repository-reuse
(five files of the strict-false pair repo_null_checks in one program: records byte-equal, library resolutions 250 -> 50),
tests/w9cr-strictness.mjs (and its --break), and the changed-files output of the ten parents.

## What a new unit costs (census)

A unit no parent holds (NEW) has no lane B worker: exec/new-unit.mjs runs it in one sandboxed child of its own, and the
writer (exec/new-test.mjs: the cases, the adequacy mutants, the reach and survivor searches) runs in that child, its
checks and mutants in process (no runner child per mutant). On cline#13857's head (one unit at a time) the 14 NEW units
of cloud-sessions.ts cost 12 to 60 CPU s each. `--cpu-prof` writes nothing under node's permission model; a step aid
(scratch tree only: each step function wrapped with a CPU timer) and an in-process inspector profile said: the loads
dominate (CloudSessionManager.send: 639 loads of the module graph, 44.7 of the child's 59 s inclusive), and inside a load
two readings are done again each time on the same texts:

- `dynamicReads` (what a file reads of a module it imports dynamically) walks the referencing file's whole tree at each
  link of each load: 20 of send's 48 busy s;
- V8 compiles the same emitted module text in each fresh context (the vm module constructor): 7.4 s of send's.

## Mechanism 4 (fafe32d883): dynamicReads read once per parsed file and specifier

A pure reading of the file's syntax tree (the loader keeps one parsed file per path for the unit's run, `sources`), kept
per tree and specifier; each caller gets its own copy. `LEAN_BREAK=hs-pre-dynamic-reads`. What would prove it wrong: a
NEW row (its records, its proposed test) that differs from the row with the break.

## Mechanism 5 (fafe32d883): a compiled module's V8 code cache handed to its later loads

The first load's module makes its code cache (createCachedData); the later loads of the same compiled text give it to V8
(cachedData), which checks it against the source and compiles afresh where it does not fit. Code caching changes when V8
compiles, never what the module does. `LEAN_BREAK=hs-pre-code-cache`. What would prove it wrong: as above.

## Mechanism 6 (d5d5ba5d75): the mutant loop reads the unit's mutation sites once

new-test.mjs killsOf reads the unit's mutation sites (exec/mutate.mjs sitesOf: a program loaded for the file) and then
asked mutate for each of up to 24 mutants, and mutate read the sites again each time (send: 25 readings, 4.7 s). The
loop now hands mutate the reading it made (`read`), of the same file, unit and options (sitesOf reads `project` and
`hard` only), in the same process a moment before. `LEAN_BREAK=hs-pre-mutant-sites`. What would prove it wrong: a
planted mutant (its kind, lines, text, killer) that differs from the break's.

Mechanisms 4 to 6 run in the new-unit child only (lane B's loader, exec/run.mjs, is not this lane's). Where they meet lane
hs-new-code-decide: neither changes which cases, mutants or tests the writer draws, keeps or proposes; only what a load costs.

## Measured and not landed

- The git processes changedFiles starts (cat-file -e and show of each head file, git diff --unified=0 of each file's
  hunks): 207 of n8n#42224's 834 git processes could be taken from the ledger's text (its newHash) and read lazily; the
  outputs were byte-equal, but the processes cost 0.41 s CPU (timed by replaying them) and about 2 s of the worker's
  spawnSync: under the runs' noise. The ledger's own 627 (cat-file blob per side, a diff per file, ci/ledger.mjs) are the
  larger part; not this lane's file.
- `breakList` (break.mjs) splits LEAN_BREAK per call (1.7 s self of cline#13652's lint): two thirds of that is the
  read of process.env itself, which must stay per call; the split alone is 0.5 s.

## Measured (the lane's report, /root/lanes/hs-pre-unit/final.md, holds the commands)

- The lint of the ten census parents (pre-unit runs, changed-files output byte-equal on 10/10): 423 -> 144 CPU s.
- Five NEW units of cline#13857 (and their callers): 174 -> 124 CPU s, rows field for field the same but a CPU-bounded
  search's counters.
- Full runs one unit at a time, base 66c60bf044 against d5d5ba5d75: cline#13857, n8n#42038, n8n#42094 rows the same
  verdict and coverage, CPU at the first unit 81 -> 38, 59 -> 45, 114 -> 77 s; the budget-stopped parents reached more:
  cline#13652 54 -> 78 of 158 units, n8n#41825 30 -> 31 of 31 (finished), three.js#34402 10 -> 11 of 66, every row decided
  on both sides the same. Fields that moved inside equal rows are the CPU-bounded searches' counters and run-to-run
  values (a second base run of n8n#42038 moved the same fields).
