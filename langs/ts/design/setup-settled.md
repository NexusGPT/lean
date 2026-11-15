# setup-settled: a setup file's late work is the setup's (lane p-load-world)

## What was missing
lean loads the setup files a test configuration names before the unit's module (run.mjs installEnvironment, lane w9cy)
and starts the module's load trace past them (new-unit.mjs loadCandidate `environmentMark`, lane w9dj): their requests
are the runner's environment, never the program asking the world. A setup file that hands the runner an async hook
(`beforeAll(async () => { await init(...); Element.prototype.animate = vi.fn()... })`, immich's web/src/test-data/setup.ts)
had its hook run by lean's fake at the call (fake.mjs request: a function handed while loading is run), but the rest after
the `await` is a continuation: it ran at the module's first await (`await mod.link(link)`), after the mark. Its write was
the module's load: `loading: set global:Element.prototype.animate; the load stubs are closed by: set global:Element.prototype.animate`,
so every unit of the package whose reach holds a module binding set at load was refused for its load.

## The count (447 public pull requests, rs-a-full / rs-b-full)
New-code files held by "a module binding the call reads was set at load, and loading asked the world" alone: 30 (17 even,
13 odd). Of them the setup's late write is the only closer of immich#32498 web/src/lib/queries/client.ts. It closes the
load stubs of two more files (immich#31744 person.service.ts, immich#32194 passkey.service.ts) whose next piece is a
package constant read without a trap (`mdiPlus`), which this rule does not answer.

## The rule
When the install loaded at least one setup file (`env.environmentDid.setup`), the loader lets the install's pending
continuations settle (SETUP_TURNS = 8 turns of the event loop, as the module body's own turns, BODY_TURNS) before it takes
the mark, with `env.loading` held as during the install. What they request is then the environment's, as the setup's body
is. Nothing changes for a package with no setup file, nor for a load whose sandbox was installed earlier.

## Limits
- Work a setup file arms on a timer (lean's virtual clock) does not run in these turns: it stays armed, as before.
- A continuation that waits past eight turns on a world answer stays late, as before.
- The real runner runs a setup's `beforeAll` before the test file's tests, after the file is imported; lean ran it at the
  call. The order relative to the unit's module load is not modelled; only whose request it is.

## Switch
`LEAN_BREAK=setup-settled`: no turns; the continuation runs at the module's link and its requests are the module's load.
Test: `node tests/setup-settled.mjs` (3 checks), `--break` fails 2.

## Measured by hand
immich#32498 (head abe8fbcdba) web/src/lib/queries/client.ts getPreloadedData, `check.mjs --n 30`:
before: no proposed test, every case refused "loading: set global:Element.prototype.animate"; after: a proposed test
(new:proposed-test), the next stop of the own route a package class's member (`QueryClient#1.getQueryData`).
immich#31744 person.service.ts getPersonAssetActions, immich#32194 passkey.service.ts getPasskeysActions: the same records
on and off (held by `mdiFaceManProfile` / `mdiPlus` read without a trap). The proposed test's run by the repository runner
is not measured here.
