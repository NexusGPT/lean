# A value under lean's own copy of the repository (lane hs-own-location)

## The gap

lean runs a unit on a copy of the repository: pr.mjs materializes the head into its run folder
(`<runs>/<run>/sources/<repo path>`, ci/supervise.mjs materializeSources, which writes the snapshot's manifest
`sources.json` beside the copy), and check.mjs by hand reads a checkout in place. A value the program derives from its
own file's place (`__filename`, `__dirname`, `import.meta.url`, `fileURLToPath(import.meta.url)`, a path joined or
resolved from them, `createRequire`'s argument) is observed under that copy. The writer printed the observed string as
the literal of the test (`toHaveBeenNthCalledWith(1, "/…/.lean-run/runs/run-4W7Yad/sources/packages/…/langsmith-tracing.ts")`,
a returned value, a thrown message, a stub's answer). lean's runner model runs the test from the same copy, so the self-check
passes; the repository's runner has the file at the checkout's own path and fails the case.

Census (every `new:proposed-test` record's text in the two base runs and the lane's id run, scripts/census.py):

| run | proposed tests | holding lean's run folder | runner result of those |
|---|---|---|---|
| hard-all-w9fs-225fd49646 | 148 | 2 (n8n#41990~h2, ~h3: `sink.parseOptions`, 3 cases each) | both fail 3 of 3 (`parseArgs`' default `…/sources/.output/telemetry.ndjson`) |
| s75-w9fs-225fd49646 | 60 | 0 | |
| only-w9fz-278b051da2 (hard) | 1 | 1 (n8n#41805~h2) | fails 1 of 1 (`createRequire(__filename)`) |

Each of the three is a test that failed the repository's runner on that literal and nothing else (41990 reproduced by hand:
node --test fails 3/3 on the literal, passes 3/3 with the place restated).

## The rule

A string the test prints (toSource, a thrown message: thrownMatcher, an error's message: toSource/answerSource) that holds a
path under lean's copy of the repository, or a `file:` URL of one, is printed as the same place under the runner
(new-test.mjs `stringSource`, `locatedScope`, `placeSource`):

- the copy's root: the folder whose parent holds lean's snapshot manifest (`sources.json` with `repo` and `files`), else the
  folder holding `.git`, else the tree a run is given (run.mjs treeOf: the package root);
- the root is resolved in the test from the unit's module, by the specifier the test imports the unit with:
  `new URL("<unit folder to root>/", new URL('<importFrom>', import.meta.url))` (an ES module test: vitest always,
  node:test and mocha by the test file's format) or with `'file://' + __filename` (CommonJS). lean's self-check rewrites
  that specifier to the unit's sibling (checkOf), so lean's runner model and the repository's runner resolve the same file;
- the form lean observed decides the form printed: a URL (`.href`) where lean saw a `file:` URL, a path (the decoded
  `pathname`) where it saw a path, each with the root's trailing `/` cut; then the repository path below the root as lean
  saw it, a literal (`… + "/packages/@n8n/instance-ai/src/tracing/langsmith-tracing.ts"`). The tail is the same text under
  the runner (a URL's escapes are the ones `pathToFileURL` made of the same relative path), and a name no URL round-trips
  (a lone surrogate) stays exact;
- inside a longer text (a message) the place is one operand of a concatenation of literals.

Why the located form and not a suffix matcher (`expect.stringMatching(/<repo path>$/)`): the value sits in four positions
(a call's argument, a returned value, a thrown message, a stub's answer) and in three dialects; a matcher holds only in the
expect dialects' argument and equality positions (not node:assert's deepStrictEqual, not a stub's answer the program reads
back, not a `toThrow` text), while an expression that computes the place is a value in every one. It asserts the full path,
not a suffix.

A path under lean's run folder outside the copy (a temporary file lean made) is no place of the repository: it prints as
observed and the record names it (`location.unplaced`, up to 4 texts). The record's `location.restated` counts the places
printed.

LEAN_BREAK=hs-own-location: every string prints as observed, as before.

## The pair

`tests/pairs/new_unit_test_own_location`: `pluginPath` hands `import.meta.url` to `createRequire` (a URL argument of a
stubbed builtin), returns `path.join(here, 'plugins', name + '.js')` (a path), and throws `no plugin named under ${here}`
(a message). With the rule: NEW, a proposed test with the three forms, self-check 3/3. Under the break and on 278b051da2:
the records miss the restated forms. The proposed text, run by a real vitest (3.2.4) from a copy of the pair at another
path: 3/3 passed with the rule, 0/3 on the base text (`expected 1st "spy" call to have been called with [ Array(1) ]`, the
bench's failure).

## Measured

See the lane's final.md (n8n#41805~h2 by hand: check.mjs on the checkout, then the checker's proposed step).
