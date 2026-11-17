# An observed test whose every call throws is no observation (lane r3-no-observation, 2026-11-17)

On the lead's observed-in-runner (42f43a21bd), in the lead's words.

When every observed call throws in the repository's runner, there is no observation. The test reports it as a skipped
case that says why, and keeps the first thrown value: that value is the next thing to read, because it shows why the
real setting refuses what lean's world accepted. The checker counts it as no evidence, never as a failed test. It
decides no file, and it is not counted as a gain.

**The form, per dialect.** After the first pass of calls, if none returned, the note is written:
`lean: no observation: every one of the N input(s) threw in this runner; the first threw <the first throw's shape>`.

- vitest: `ctx.skip(note)`.
- node:test: `t.skip(note)`.
- mocha: `this.skip()`.
- jest has no skip at run time, so the case **fails** with the note as its message (`throw new Error(note)`). It never
  returns as passed. A passed lean-written test is evidence the checker counts, so lean's side stays safe alone.

**Switch.** `LEAN_BREAK=no-observation`: the case fails on "returns on one at least", as before.

**Tests.**

- tests/no-observation.mjs runs vitest and jest on a unit that looks for an environment variable among all names. In
  the runner every call throws.
  - The text checks pass.
  - A real vitest skips the case with the note (LEAN_REAL_VITEST).
  - A real jest fails it with the note (LEAN_REAL_JEST).
- tests/observed-in-runner.mjs and tests/hooks-in-render.mjs, updated with the lead's word: node:test skips the case
  with the note and passes none; the vitest and jest texts carry their forms.
