# fs-mkdtemp (lane q-world-tests, 15 Nov 2026)

**What was missing.** exec/fakes/fs.mjs (lean's in-memory file tree) held no `mkdtemp`. A test's set-up
`testDir = await fsPromises.mkdtemp(path.join(os.tmpdir(), 'x-'))` got the recording proxy's answer (a drawn handle), the
next `writeFile(path.join(testDir, 'f.txt'), ...)` wrote under a relative drawn name (`shsn/secure-buffer.txt`) whose
folder the tree drew absent: ENOENT, the test failed before it called the unit, `new:pr-tests reached: 0`.

**Where it was met.** gemini-cli#29506 `packages/core/src/utils/fileUtils.test.ts` (lines 67, 315: `mkdtempSync`,
`fsPromises.mkdtemp`), the PR test of `readSecureFileBuffer`, which the repository's runner passed. A temporary folder per
test is the common Node test idiom (any repository whose tests touch files).

**Rule.** `mkdtemp(prefix)` in every form (sync, promises, callback; `node:fs` and `node:fs/promises` are one tree): the
walk to the prefix's folder fails as mkdir's walk does (ENOENT / ENOTDIR, syscall `mkdtemp`, path `<prefix>XXXXXX`);
else six characters of [A-Za-z0-9] drawn by the seed, the prefix and the count are appended, a folder is made there
(empty, `made`), and its path is the answer. A name the run already holds is drawn again (libuv's retry); an untouched
path is no draw (the name is new). Both sides make the same names.

**Limits.** The `options` argument (encoding) is read as utf8. `os.tmpdir()` stays `/tmp`. A FileHandle's members
(`close().catch`) are not this rule: the gemini test's next stop is `fileHandle.close(...).catch is not a function`.

**Switch.** `LEAN_BREAK=fs-mkdtemp` (read when the model is made). Test: `node tests/fs-mkdtemp.mjs` (3 checks: the
sequence on the real fs, the same answers from lean's, one name per seed); `--break` red. exec/fakes/fs.test.mjs 6/6.
