# w9cr: lean types a file as the repository's own tsconfig does

Lane w9cr, 2026-11-04. Result and numbers: `lane/w9cr-strictness-of-the-repository-result.md`.

## The question

lean refuses a unit as `ts-strict` when TypeScript raises a compiler error inside it. Before this lane, the program
that raised those errors was built with flags lean adds over the project's own (`strict`, `noImplicitReturns`,
`allowJs`, `checkJs`; `common.mjs loadProgram`), from the nearest `tsconfig.json` above the file, and in pr.mjs from a
source snapshot. A unit refused for an error the repository's own options never raise is a unit lean never runs.

## What the census found (before any code)

On the hard set's 36 mutated units and the 148 units of the 8 dev PRs (`lane/...-result.md`, table 1), 24 units were
refused `ts-strict`. The cause was rarely a strict flag:

- most diagnostics are the repository's own: the repository's flags raise them too in the same checkout (a member of
  a base class from a package that is not installed, TS2339; a property the mutant left out, TS2741);
- the largest share sits in files no tsconfig covers (react's Flow-typed JavaScript, TS8010; three.js), where the
  repository states no options at all;
- three causes were lean's own reading of the options, not strictness: a solution-style config
  (`"files": []` with `references`) read as the file's project (Checkmate's client: no target, so ES5, TS2705 on
  every async function); a source snapshot without `pnpm-workspace.yaml`, so a tsconfig that `extends` a workspace
  package's config read TypeScript's defaults (n8n: TS2705 on 7 rows of the hard run); TS2304's own variants for a
  name a declaration package provides (`Bun`, TS2867; a test runner's `describe`, TS2593) counted as ts-strict while
  their siblings (`process`, TS2580) were already the environment's;
- one unit's diagnostics were lean's strictness beyond the repository's (node's `lib/` under `checkJs: false`).

## The mechanism, four parts

1. **The covering project** (`project-config.mjs projectConfigOf`). The nearest `tsconfig.json` when its own
   `files`/`include`/`exclude` and extensions cover the file, else the first project it references (depth first) that
   covers it, else the nearest (the reading before). Coverage is read from the config's own specs with TypeScript's
   own wildcard matcher, without listing the folder; a copy lean writes beside a file under a dotted name
   (`.lean_base_<pid>_<name>`) is covered as the name it stands for. A named config (`--project`) is searched the
   same way, so a named solution reads the referenced project, as `tsc -b` builds it. Every place that looked up a
   config uses it: `common.mjs` (loadProgram, fileClassFieldsDefine, loadManyChunks, fileProjectOptions, aliasTarget),
   `pr.mjs sharedReadings` (one line, the hook), `typed.mjs`, `exec/new-unit.mjs`, `lint/directives.mjs`,
   `census-env.mjs`. No ancestor is searched past the nearest config: a package config that leaves a folder out on
   purpose is not overridden by a root config. Break `project-lookup`.
2. **The repository's own strictness** (`common.mjs repositoryRaises`, read by `lint/lint.mjs`). A diagnostic that
   would refuse as `ts-strict` is checked against a second reading of the same program: the same roots, resolution,
   target, lib, types, paths and jsx, with the checking flags lean sets (`strict`, `noImplicitReturns`, `checkJs`,
   `noFallthroughCasesInSwitch`) as the covering tsconfig writes them after its `extends` (TypeScript's defaults where
   it writes none). The second program reuses the first one's source files (TypeScript's old-program argument) and is
   built only for a file that has such a diagnostic. When it does not raise the same code at the same position, the
   finding is advice (`--advice`: "the repository's own compiler options do not raise it"), not a refusal. A file no
   tsconfig covers, or read with `--no-project`, has no options of the repository's: lean's single-file reading stays
   as it was (lean's own fixtures are read that way). Break `repository-strictness`.
3. **TS2304's family** (`common.mjs RESOLUTION_CODES`). The codes TypeScript reports in place of "Cannot find name"
   for a name a declaration package or a lib provides, read off the vendored compiler's diagnostic table (every
   `Cannot_find_name_0_Do_you_need_to_install_type_definitions...` and `..._change_your_target_library...`, and the
   Promise-constructor pair TS2705/TS2712), not a hand list: 2580, 2581, 2582, 2583, 2584, 2591, 2592, 2593, 2705,
   2712, 2867, 2868. They are `unresolved-module`; a global in value position is the world's opaque handle as
   `process` was (lint `environmentHandle`). Break `name-family`.
4. **The snapshot holds the workspace** (`ci/supervise.mjs materializeSources`). pr.mjs reads the head from a
   snapshot of the source files, `package.json` and `tsconfig*.json`; it now holds `pnpm-workspace.yaml` too, the one
   other file the options reading reads (`common.mjs workspacePaths`), so `extends: "@n8n/typescript-config/..."`
   resolves to the workspace package as it does in the checkout. Break `snapshot-workspace`.

## What stays refused, and why the proof stays sound

- lean's own rules are untouched: a drawn parameter with no declared type (`untyped-js`), a value read at `Any` in a
  slot that reads its declared type (`type-assertion`), a member no type declares on a value lean reads
  (`unsupported-member`), a `this` the function does not declare (`implicit-this`). Pair `repo_drawn_untyped`.
- a type error the repository's options raise too stays `ts-strict` (`const n: number = s` under `strict: false`,
  tests/w9cr-strictness.mjs).
- the program the translator reads is unchanged: still strict, so the Option and Nullish model keeps strict null
  checks (implicit-any-policy.md). Only the refusal moves. An admitted diagnostic means the code uses a value at a
  type lean's strict reading cannot confirm; what the translator does with it is what it does with the same code in a
  strict repository: the absence families are held at `Any` (strict-fixer.md, 2026-10-30), a read before assignment
  stays absent (pair `repo_null_checks`: `late` returns the unassigned `x`, not proved and WITNESS), and a value of
  the wrong type in a typed slot is ill-typed Dafny, which proves nothing.

## Not done here

- svelte#17885~h2 (`context.js:178 TS2741, property 'r' is missing`): not strictness. pr.mjs writes the merge base's
  text of `context.js` beside the head file and types it against the head's `types.d.ts`; the PR added the required
  field `r` to both, so the base text lacks it against the head's type. The repository's own strict, checkJs config
  raises the same error on that mixed reading. The fix is in pr.mjs's parent reading (the base side should resolve the
  base's neighbours), held by lane w9cj.
- Files no tsconfig covers (react's Flow files, three.js): the repository states no options, so lean's strict
  single-file reading stays. Whether lean should read Flow-annotated JavaScript at all is a separate question.
