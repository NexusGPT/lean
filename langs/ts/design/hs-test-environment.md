# hs-test-environment: a module read under the environment its tests run in

## The gap
vitest and jest pick the environment per TEST file: the file's own docblock (`@vitest-environment jsdom`,
`@jest-environment jsdom`), else the config's per-file rule that holds its path (vitest `environmentMatchGlobs`), else the
config's kind (`test.environment`, `testEnvironment`). A module is run by its tests, so the repository runs a module under
the kind of the tests that import it. Lean read a unit under its own file instead (exec/environment.mjs environmentOf:
the unit file's docblock, which no runner reads for a module, and the per-file rule applied to the unit's path). A module
whose test states jsdom while the package says node was read under node. No platform object was held (w9co2 hostObjects),
the reach stopped at `names document`, and every case was refused (cline#13831 WindowControls: 30 of 30).

## The rule
1. **The reading** (environment.mjs testsKind). A file the runner does not collect as a test is read under the kind its
   sibling tests run under. The siblings are `siblingTests`: `<name>.<x>.test|spec.<ext>` in its folder or in `__tests__`,
   found by the module's repository name. Each sibling is read as the runner reads it: its docblock, else the config's
   per-file rule for the sibling's path. The kind applies when every sibling states one and they all agree. A sibling with
   no rule of its own runs under the config's kind, and then the module's own path decides, as before. The order is:
   - the unit file's own docblock (a file that is a test);
   - the module's tests;
   - the per-file rule for the unit's path;
   - the config's kind.
2. **The names.** A file lean reads from a temporary copy is read under its repository name, both for its siblings and
   for the per-file rule (`readsAs`). This covers the mutant's or PR file's sibling copy (check.mjs `--source-name`,
   registered in new-unit.mjs runNewInner) and the self-check's copy of the proposed test (named by the test's place,
   new-test.mjs checkOf).
3. **The proposed test's environment** (new-test.mjs environmentHeader). The runner gives the test, at its place and with
   no docblock, a kind (the per-file rule for its path, else the config's). Where that kind is not the one lean read the
   unit under, the test states lean's kind in a leading docblock (`/** @vitest-environment jsdom */`, jest's alike). The
   repository's runner then runs it as lean did. The record names it (`environment: { kind, from, docblock: true }`).
   A kind no docblock names (vitest's browser mode, a custom environment) is never written.
4. **The self-check reads the docblock from the test's text** (run.mjs installEnvironment `ownText`, handed by
   new-unit.mjs loadCandidate from its virtual files). Without that, the self-check would run a test with a docblock under
   the disk's absence of one.

Nothing names a file, a glob or a repository. The siblings are found by the module's name, the way siblingRun
(lane hs-runner-manifest) finds the runner.

## Pairs
- `new_unit_test_env_sibling`: vitest `environment: 'node'`, sibling `candidate.test.ts` states jsdom by docblock; titleOr
  reads `document.title`.
- `new_unit_test_env_glob`: `environmentMatchGlobs: [['__tests__/**', 'jsdom']]`, the module's test in `__tests__`. The
  proposed test is placed in `__tests__` (placeOf) and needs no docblock.
- `new_unit_test_env_jest`: a jest package (default node), sibling with `/** @jest-environment jsdom */`.

Each is refused at the reach on the base 06dd121dca (`names document (candidate.ts:5)`).
- LEAN_BREAK=hs-test-environment-sibling: red for all three.
- LEAN_BREAK=hs-test-environment-header and LEAN_BREAK=hs-test-environment-virtual: red for sibling and jest (the self-check
  fails, `document is not defined`). The glob pair passes there, as it needs no docblock.

## The second mechanism the brief asked for: a primitive platform member behind a guard
It is held already, with no new rule. The typed answer of `navigator.userAgent` (fake.mjs `typed`, gen.mjs `generator`)
draws strings from the unit's pools: every regular expression of the unit's file and of the files of its callees
(spec.mjs walkRe, `sampleRegex`), and its string literals. A probe (measure/probe-ua) under jsdom:
- `if (/Windows/i.test(navigator.userAgent))` gets a proposed test that restates `"Windows"` and reaches 3 of 3
  statements;
- `navigator.userAgent === 'desk-shell' ? n + 1 : n` gets one that restates both `"desk-shell"` and `"Windows"`.

## Measured
- Dev corpus census (782 NEW units of vitest/jest packages): only cline#13831's two units have a sibling stating another
  kind. No dev config uses `environmentMatchGlobs`.
- cline#13831~h2 by hand, install linked:
  - base: 30 refused, `names document (:66)`;
  - after: kind jsdom (`docblock of window-title-bar.test.tsx, the module's test`), 667 host objects; next stop: `a
    package binding \`Minus\` is read without a trap (:100)`, a lucide-react icon used as a JSX tag.
  - Past that (an experiment, not landed): `names window (desktop-client.ts:167)` (`"__TAURI_INTERNALS__" in window`, the
    global object as an `in` operand), a load-time call of `tailwind-merge.extendTailwindMerge`, and the `react:state:0`
    hook.
