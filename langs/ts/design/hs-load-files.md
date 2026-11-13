# hs-load-files: a file a module reads at load, answered by the tree that states it

## The gap

A new unit whose module, or a module it loads, reads a file at load got no test. lean's fs model answered the read with
a drawn text (fakes/fs.mjs `at`, lane w9ep's load-present). The read was a request of a behavioural model, and
new-unit.mjs loadAsk counts any such request as a closer, so the module stubs at load were closed. n8n#42216~h3's
constants.ts reads `<cli>/package.json`, two installed manifests (`require.resolve('@n8n/workflow-sdk/package.json')`, and
the ai-assistant-sdk folder's) and `statSync(<cli>/package.json).mtime`. Its refusal read "the load stubs are closed by:
get module:fs.readFileSync; call module:fs.readFileSync; get module:fs.statSync; call module:fs.statSync".

Census: in the two base runs (hard-all-w9fs, s75-w9fs) one record has a closer that names `module:fs.` or
`module:node:fs` at load: n8n#42216~h3. The dev corpus' NEW units (a static read of each unit's file and its relative
imports, two levels, for an fs call at module top level) give one non-test unit, n8n#42112's
`AppsService.assertValidNamespace`. Its build script lists the cwd-relative folders `app` and `attempts`, which is neither
shape below. The other five are test files (n8n#42249, node#65680 x3, node#66085).

## The rules

1. **A file of the project read at load is the file itself** (fakes/fs.mjs `projectFile`). The repository's runner loads
   the module from the tree lean reads, so the read gets the same bytes there and asks the world nothing. Five conditions:
   - modules are loading;
   - the path is inside the project root (`projectRootOf`: the nearest folder above the module's file that holds `.git`,
     else the outermost one that holds a package.json);
   - no part of the path is `.git`;
   - its real path (symbolic links followed) is inside the root's real path;
   - it names a regular file of at most 4 MB.

   The path then holds the file's own bytes. Every read that it answers wholly (readFile, exists, access, stat, lstat,
   realpath, in the sync and promise forms) is taken off the trace into the computed operations (`ownRead`), with the read
   of the operation on its way to the call (`fs.readFileSync` held, then called). A file's modification time is the
   checkout's clock, which no tree states, so it is drawn.
2. **A file the install provides is no request either.** This is a path below a `node_modules` folder of the root. The
   checker installs the repository's lockfile, and builds the workspace, before the runner runs (harness/oracles.py
   run_check). So the runner reads the installed file. lean holds its bytes when its own tree holds the install inside the
   root. Otherwise (no install, or a link out to the install cache) it holds a drawn text, as w9ep did. The read is taken
   off the trace as in rule 1. **The test states no stub**: the brief's other option, an fs mock at load, cannot work for
   this file. lean's path (`<manifest>/node_modules/<spec>`, world.mjs installedAt) and the runner's (the real path pnpm's
   link resolves to) differ. Also, lean's runner model gives a mocked module no original (new-tests.mjs mockModules), so
   the mock's other reads would find nothing.
3. **What the self-check catches.** A case whose outcome rests on a drawn text, or on a drawn modification time, fails the
   self-check: the runner model's environment has its own seed and draws them anew. The pair's `stampOf` is such a case:
   "expected 1700914215357 to equal 1700793552366". So no test asserts a value only lean's world held.
4. **Under the runner's model, a module the test imports in a hook loads** (new-unit.mjs importModuleDynamically, when
   `extra.modules` is set). lane w9do's test imports the unit in its first hook, once the load's environment values are
   set. That import is the unit's load, so its reads of the project's files are answered as at lean's own load. Before
   this rule they were drawn at run, and the case "reached the world".

Not covered, and still a request that closes the load stubs:
- a path relative to the working directory (lean's `/app`: the runner's is its own), as in the w9cq pair's
  `fs-load.ts capped`, whose expectation is unchanged;
- an absolute path outside the root;
- a project file the tree lacks outside node_modules (generated output);
- a folder's listing;
- a write;
- a callback-form read.

lane B (run.mjs's loader) sets no project root, so it is unchanged.

## The pair

`tests/pairs/new_unit_test_load_files`. Its five cases, before and after:

| case | what its load reads | 278b051da2 | with the rules |
|---|---|---|---|
| limitOf | limits.json beside it | refused, closed by `call module:node:fs.readFileSync` | proposed test `limitOf(0) -> "limits:0"`, the file's own name |
| kitFailure | @acme/kit's installed manifest | refused, closed by the same readFileSync | proposed test that stubs @acme/kit at load alone |
| modeLimit | `process.env.ACME_MODE`, then limits.json | refused, closed by the same readFileSync | proposed test that imports the unit in its first hook |
| stampOf | limits.json's mtime | no test (counter-case) | the self-check drops it (rule 3) |
| cwdLimit | `'limits.json'` relative to the working directory | refused (counter-case) | still refused, closed by `call module:node:fs.readFileSync` |

Each break row fails the pair:
- `LEAN_BREAK=hs-load-files-project`: 7 of 10 checks fail;
- `hs-load-files-request`: 3 of 10 fail;
- `hs-load-files-hook-load`: 1 of 10 fails (modeLimit).

## Measured

See /root/lanes/hs-load-files/final.md: n8n#42216~h3 and the three fs-at-run hits (n8n#41990~h2/~h3,
react#36859~h1), by hand with the installs linked.
