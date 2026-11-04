# w9ca: the per-PR readings a mutant side shares with its parent

In a count whose oracles are reused, a giant side's wall is 77 to 85 % lean, and a mutant side of the same parent
redoes lean's per-PR reading (w9bw, `lane/w9bw-bench-width-result.md` sections 1 and 3). lean kept no reading between
runs. The one cache, a unit's finished row (`.lean/cache`), cannot serve the checker: it runs `--fresh`, and a reused row
says `coverage: 'reused'`, so the records would change.

Every mechanism has a `LEAN_BREAK` name (tests/break.mjs) and a check in `tests/w9ca-reading-store.mjs`, red under its
break. Nothing changes without `LEAN_READING_STORE` in the environment, except `wanted` below, which changes which files
the typed reading decides and not what it says of any of them.

## Measured first: what a side reads, and what its mutant reads the same

`LEAN_PHASE_CLOCK=1` prints one stderr line per phase of pr.mjs, with a digest per side of what the phase read
(`lean phase typed 347723 ms parent=51d1… head=9957… units=7786… wanted=…`). When two runs' digests match on a side,
that side read the same inputs. The numbers are in `lane/w9ca-lean-reading-store-result.md`. In short, on cline#13799
and its mutant m1 (one unit, `--units`, as the checker runs them):

- the typed reading was a third of each side (348 and 413 s, under load), with identical inputs, and it decided
  nothing either side reports: the one unit lives in an added file, which the typed reading never compares;
- the head program over every changed file (`sharedReadings`), the ledger and the head tree differ between the
  two sides, since the mutated file is one of their inputs;
- the directive records differ in one file of 111.

A mutant's listed unit always lives in the mutated file, so whatever reading a mutant's row reads, its head text is
the mutant's own. The parent's reading of that file can never serve it. What a mutant shares with its parent is the
reading of everything else: the files no row of the mutant reads.

## `wanted`: the typed reading decides the files a row reads (`w9ca-typed-wanted`)

pr.mjs reads a file's typed reading in four places: a changed unit's decision (PASS-typed before any lane), the
certificate of each of the file's rows, the search for the file's callers (skipped when its emit is byte-equal), and a
nested row, which takes its enclosing unit's certificate in the same file. Each is a file holding a unit the run
checks or refuses. pr.mjs now hands that set to `typedReading` as `wanted`, and the reading decides those files
alone.

Every change's text still serves both sides' programs: the parent program still reads every changed file's parent
text, not the head's from disk. The programs' roots and the importers' closure are the same. A decided file's
reading is therefore the one the whole reading gives it, byte for byte (checked in tests/w9ca-reading-store.mjs). The
units of a decided file are not filtered: `ownFirst` decides a file on its own emit only when no named unit's revert
could be the erased one, so a narrower list could move a file from the full reading (files: N) to the own reading
(files: 1) and change its row's reason. A group with no wanted file makes no program.

Under the break, every compared file is decided, as before.

## The reading store (`w9ca-store-verify`)

`LEAN_READING_STORE=<dir>` (default off), outside the checkout, so the checker's removal of a side's checkout keeps
it. It is written by whichever side builds a reading first and read by the others. Two readings use it:

- the typed reading, one entry per project group: its value is the group's entries (`rel` to `{ equal, files,
  differs, units, ... }`);
- the directive errors, one entry per file with a changed type directive: the checker's errors per line of the head
  and of the head with its type directives made inert. These are the two programs `directiveRecords` builds.

The head and base programs (`sharedReadings`) are not stored: a `ts.Program` and its checker are live objects, and
everything a run reads from them (lint findings of the listed units, a unit's cache key, advice) comes out of the
checker the run builds. They are named in the result file with their seconds.

**The key** (`reading-store.mjs` storedReading): what the caller hands it, plus lean's identity. For the typed reading
that is the project file, its effective options, its root files, every change's parent and head text by hash, its
units, and the files decided. For the directive errors it is the file, its two texts by hash, and the project's
options. Lean's identity is its commit and the hash of its uncommitted diff, TypeScript's and node's versions, and the
`LEAN_BREAK` list. The options and root files are in the key because the project configuration is parsed once per
process (`common.mjs parseProjectConfig`, memoised): a later reading never reads the tsconfig again, so no trace could
see it.

**The trace**: every question the build asked of the disk through TypeScript's system (`ts.sys` readFile,
fileExists, directoryExists, getDirectories, realpath, readDirectory), each with the answer it got (a file read by its
sha256). Every host the two readings make reads through it: the compiler hosts and `ts.resolveModuleName(..., ts.sys)`
in `importers`. The project file found before the build (`ts.findConfigFile`) is in the key. A stored reading is read back only when every question of its trace gets the
same answer now. So a file the PR does not touch, one the reading read (a const enum another file inlines), makes it a
miss when it changes. So does a file that appeared where a resolution probed (`src/lib.ts` before
`src/lib/index.ts`). A key keeps up to 8 variants (traces of different disks), newest first.

**Paths**: a side's files live in its own run folder (`<runs>/run-XXXX/sources`), and the temporary copies carry the
pid (`.lean_head_<pid>_<name>`). So the key, the trace and the value name the run's root and the pid by a token. A
reading built in one side's folder is read in another's, and its paths come back as this run's.

**What is read back** is the build's value, byte for byte, as JSON (Maps and Sets kept). The typed reading's `ms`
is this run's, as before. A build that throws stores nothing. A variant is written whole or not at all (temporary file
and rename). Concurrent sides each write their own variant file.

Under the break, a stored reading is read on its key alone: a change to a file the PR does not touch is read stale
(tests/w9ca-reading-store.mjs: the stale typed reading's emit hashes differ from a fresh run's).

## What it does not do

- It never stores a row, a verdict or a lane's result: a row is still the run's own, and so is `coverage`.
- It does not store the head or base programs, the lint, the ledger or the head tree (see above).
