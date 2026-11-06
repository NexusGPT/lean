# w9dx: the proposed test's runner is the nearest one declared, up to the repository root (2026-11-06)

Owner's rules, verbatim: "make sure you are not overfitting (NEVER)… structural fixes every time, with no regression";
"never do point fixes and always generalise the issues as much as possible so it can be extended to anything".

## The gap

`exec/new-test.mjs runnerOf` read the nearest `package.json` and stopped there: a manifest with a name or scripts but no
runner (no `vitest`, `jest`, `mocha` dependency or test script, no `node --test`) answered "no runner", and the writer
fell back to the vitest dialect, the record reading `unknown (vitest dialect)`. A monorepo's packages are of that
shape: the root declares the runner and runs it over every package, the package's manifest names its name and its
exports. The DA checker's own runner reading (`test_detect.related_command`) walks up to the root and finds the runner,
so the two disagreed: in the hard run `hard-all-cc324c1c28-dac7578e2a57-1`, one side of a React pull request carried 7
proposed tests written for vitest (`import { describe, it, expect } from 'vitest'`) while the repository runs jest; the
checker ran them with jest, and each stopped at `Cannot find module 'vitest'`. The DA helper w9dw-da's census named the
7 as "the test's own miss"; the miss is the writer's dialect.

## The rule

`runnerOf` walks the manifests from the unit's folder upward. The first manifest that declares a runner names the
dialect. `dir`, the test's home and the base of the record's relative paths, stays the unit's own package: the nearest
manifest with a name or scripts. The walk ends at the repository root (a folder holding `.git`) or the filesystem root,
so a manifest outside the repository never names a runner. A repository whose manifests declare no runner anywhere
keeps the vitest default and the record's `unknown (vitest dialect)`.

## The checks

- `tests/new-unit-test.mjs` `w9dx-runner-root` (fixture `fixtures/new-unit-test/workspace-root`: the root declares jest,
  `packages/lib` names none): the record's `runner` and `dialect` read `jest`, the text imports from `@jest/globals`,
  the self-check passes, and the file stays `src/clamp.clamp.lean.test.ts` relative to `packages/lib`.
- `LEAN_BREAK=w9dx-runner-root`: the nearest manifest alone, as before; both checks go red.
