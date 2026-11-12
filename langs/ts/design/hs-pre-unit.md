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

## Mechanism 2: the gate of a unit is read off the admission of every unit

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

## Mechanism 3: the repository's reading of a program's files is made once (common.mjs repositoryRaises)

The lint asks, for each diagnostic of lean's strict program, whether the repository's own compiler options raise it too
(lane w9cr): a second program with the repository's options, made per file from lean's program as the old program.
Lean's program has other options, so TypeScript resolved the modules of the whole program again for each file (n8n#42224:
15 of 47 s of the lint in a CPU profile). A later file of the same program now starts from the first file's repository
program: the same roots, options and texts, so the structure is reused whole, and each file is still checked by a
checker of its own (no order between files). What would prove it wrong: a file's diagnostics under the repository's
options that differ from the reading made from lean's program; checked by tests/hs-pre-unit.mjs repository-reuse
(five files of the strict-false pair repo_null_checks in one program: records byte-equal, library resolutions 250 -> 50),
tests/w9cr-strictness.mjs (and its --break), and the changed-files output of the ten parents.

## Measured and not landed

- The git processes changedFiles starts (cat-file -e and show of each head file, git diff --unified=0 of each file's
  hunks): 207 of n8n#42224's 834 git processes could be taken from the ledger's text (its newHash) and read lazily; the
  outputs were byte-equal, but the processes cost 0.41 s CPU (timed by replaying them) and about 2 s of the worker's
  spawnSync: under the runs' noise. The ledger's own 627 (cat-file blob per side, a diff per file, ci/ledger.mjs) are the
  larger part; not this lane's file.
- `breakList` (break.mjs) splits LEAN_BREAK per call (1.7 s self of cline#13652's lint): two thirds of that is the
  read of process.env itself, which must stay per call; the split alone is 0.5 s.
