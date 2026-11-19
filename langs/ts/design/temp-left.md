# temp-left: what a run of lean leaves behind (lane m-merge-lean, 19 Nov)

**What was left.**
- check.mjs (line 321) made a lean-check-* folder for lane A in every check and never removed it. Machine 1's /tmp held
  2,272.
- exec/closed-git.mjs (line 13) made a lean-git-empty-* folder once per process and never removed it: 2,516.
- lower.mjs's lowering cache (~/.cache/lean/lowering) took an entry for every file a run lowered. The key hashes the
  file's absolute path and every file name and resolved path of its program. In a pull-request run those lie under the
  run's own folder (runs/<run>/sources, with side copies named by a pid), so no later run builds the same key, no entry
  is read again, and the folder only grows (4,925 entries, 546 MB on machine 1; 8 GB in six hours on a pass machine).
- Sharing the entries across runs soundly would need the key and the stored record free of the run's paths, with the
  paths rebased on read. The record holds paths, so that is not done here.

**The rule.**
- check() removes the lane A folders its check made when it returns. Nothing reads them after: the certificate's
  lanes.A.dir is a name only.
- The empty git folder goes when its process exits.
- prReport gives its run a lowering cache of its own (LEAN_CACHE_DIR in the system temp folder, unless the caller named
  one). The ledger worker inherits it, so entries are still shared inside the run. It is removed at the run's end, and
  at the process's exit as a backstop.
- check.mjs run alone (the suite) still uses the shared cache. There a file's path is the fixture's own and does repeat
  across runs.
- LEAN_BREAK=temp-left: every one kept, as before.

**Test.** tests/temp-left.mjs, a fixture of lean's own, with TMPDIR and XDG_CACHE_HOME pointed at fresh folders.
- One check.mjs run (through lane A): no lean-check-* or lean-git-empty-* folder is left.
- One pr.mjs run of a two-commit repository: no lowering entry under the cache home, and no lean-* folder left in
  TMPDIR.
- On b188cba465, 4 of 6 checks fail.

## Two checks at once (lane m-tail-proof, 19 Nov)
pr.mjs runs up to `--unit-jobs` check() calls at once in one process: its unit pool, pr.mjs line 1839, where each
runner awaits check(). aead55c9b1 kept lane A's folders in ONE set for the module (check.mjs `madeTmp`). Each call's
`finally` removed every folder in that set, so the first call to return also removed the folder of a call still
waiting on its doubles reading or on Dafny. That call then read its folder again, and failed.
tests/temp-race.mjs runs two calls at once in one process, the second started once the first has made its folder.
- On d02a02b57f it fails by assertion: one call's verdict is `threw ENOENT … lean-check-…/theorem.dfy` where alone it
  is PASS-bounded, and its folder is removed by the other call, about half a second before its own return.
- Now the set is the CALL's: check() makes it and hands it to checkUnit, which adds the folders it makes. A nested call
  (an enclosing unit's) is a call of its own, with its own set. Each call removes only its own folders; none is left.
- The same shape, process-wide state set and removed per call, is pr.mjs prReport's LEAN_CACHE_DIR (pr.mjs lines
  1214 to 1216). No caller runs two prReport calls at once today (the CLI, convert.mjs prove, the ci and exec tests all
  await them one after the other). A caller that did would share the first call's lowering folder and lose it at that
  call's end.
