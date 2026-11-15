# handed-callback-settles (lane q-world-tests, 15 Nov 2026)

**What was missing.** exec/fake.mjs runs a callback a world call is handed (runHanded, lane hs-newcode-callbacks) once
with fakes, and the call answers a handle that is never thenable, so `await` on it settled at once. A package that
holds its answer until the callback has run (a lock's `acquire(key, fn)`, a transaction's `run(fn)`, a lease's
`withLease(ns, key, fn)`, a retry wrapper) gave the unit its own callback's writes after the unit had already read them:

    await asyncLock.acquire(key, async () => { config = await buildConfig(repos); });
    return config!;        // null in lean, the built config under the runner

**Where it was met** (by hand on my tree): immich#32194 `server/src/utils/config.ts:27` (`getConfig`, async-lock), so
`PasskeyService.requireEnabled` destructured `null` (`Cannot destructure property 'passkey' ... as it is null`) on every
test of `passkey.service.spec.ts` that did not stop earlier: `getWellKnown`, `startAuthentication`,
`finishAuthentication` stayed at new:pr-tests reached 0 after model-callable-member.

**Rule.** A generic fake's call (`request`) keeps the promises its handed callbacks returned (runHanded now returns
one); when it answers a handle, the handle's `then` (asked by `await`, once) waits for every one of them to settle,
then resolves to the handle itself. A handle never awaited, or awaited where no callback returned a promise, is as
before; a typed answer that is not a handle (a declared Promise, a primitive) is untouched. A rejection inside the
callback stays the callback's (not the answer's): the answer still resolves.

**Limits.** Only callbacks runHanded runs (length <= 2, not a class, CB_DEPTH). The answer's value is the handle, not
what the callback returned (`const v = await lock.acquire(k, async () => 42)` is a handle). Behavioural models
(`model.call`) and the runner's mocks are their own.

**Switch.** `LEAN_BREAK=handed-callback-settles`. Test: `node tests/handed-callback-settles.mjs` (2 checks); `--break` red.
