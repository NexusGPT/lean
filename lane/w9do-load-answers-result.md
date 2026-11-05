# w9do-load-answers: result

Branch `lane/w9do-load-answers`, head 865321cd90 (on the shared head ff3a3208a0; lane/w9dj-link-reads merged first, since
the gap was measured there, and later landed as f43db04b32). Design note: `langs/ts/design/w9do-load-answers.md`.

## Census

Units refused on "loading asked the world", by record set:

| set | units | ids | with a model at load (new:world) |
|---|---|---|---|
| dev records (calib/records/lean) | 0 | — | — (no NEW records in those rows) |
| s75 cc324c1c28 | 36 | cline#13857 c1, m1, m2, m3 | 36 |
| hard-all f2ddb887d4 | 30 | 8 ids | 0 (older lean: no rows) |
| hard-all cc324c1c28 (records so far) | 47 | 10 ids | 26 |
| slice cd3e6d83b1 (the lead's w9dj) | 18 | cline#13857 m1, m2 | 18 |

Per-request traces I re-measured (lean's loader, past the linker's reads; `work/scripts/loadtrace.mjs`):

- **cline#13857 `cloud-sessions.ts`**: `get @cline/shared.FeatureFlag.CODE_CLOUD_AGENTS` (package), `get process.env`,
  `get process.env.CLINE_SIDECAR_PORT`, `get process.env.CLINE_SIDECAR_HOST`.
  - Source: `sidecar/types.ts:176-180`.
  - The environment closed the load stubs, not the package the reason named.
  - The unit reads the bindings through `index.ts:200` (`SIDECAR_HOST`).
  - cline#14078 is the same file and the same entry.
- **n8n#41990 `sink.mjs`**: `get process.argv` (×2) and `call node:fs.realpathSync("/app/main.js")`. The file read
  keeps the refusal (rule 3).
- **cline#13652 (`oauth.ts`, `global-settings.ts`)**: packages only (zod, @cline/shared), no model request. Not this
  class.
- **From the records only** (their first request; no checkout, kept off the disk): n8n#41825 h3 (8 units) and
  n8n#41890 h1 (6 units) show `get module:process.env` (an env read at load: this class); three.js#34402
  `get module:console.warn`; gemini-cli#28167 `get dotenv.config`; n8n#42094 a JSON module's `__esModule`.

## Mechanism (three rules, two breaks)

1. The refusal names every closer of the load stubs. These are the load's own requests (`loadAsk`), each reach entry
   no stub at load answers, and a walk its bound stopped (named where). The list is in `new:coverage`'s `surfaces`
   (`; the load stubs are closed by: ...`). Break: `w9do-load-reasons`.
2. An environment variable or a host member read at load is set to lean's answer before the unit is imported inside
   the file's first hook (`beforeAll`, or `before` in node:test/mocha), then put back. Supporting pieces:
   - lean records its answers at load (fake.mjs `readAnswer`, model reads only);
   - each case carries its own load (`c.load`);
   - one load per test file (cases whose load differs are counted as `loadOther`).

   Break: `w9do-load-answers`.
3. Any other load-time request (a file read, a call such as `os.homedir()`, a request of no faked module) keeps the
   refusal, now named. A model call at load (`os.homedir`, `fs.existsSync`), the clock and Math.random at load are not
   restated: none closed a measured unit, and a builtin's call needs a partial module mock.

## Checks

- Pair `new_unit_test_load_answers`: green.
  - Under `w9do-load-answers`: red (endpoint gets no test).
  - Under `w9do-load-reasons`: red (dataFile's refusal loses `call module:node:os.homedir`).
  - The proposed endpoint test also passes under the real vitest 3.2.4 with `ACME_PORT=9999 ACME_HOST=0.0.0.0` in the
    shell. The same test with a static import fails there (got 9999).
- Listed pairs green: `new_unit_test_load`, `new_unit_test_runner_surface`, `new_unit_test_world_stubs`,
  `new_unit_test_link_reads`, `new_unit_test_setup_unit`. Also green: `new_unit_test_world`, `new_unit_test_receiver`.
- `tests/new-unit-test.mjs`: 85/85.
  - `--break`: 64 of 65 caught. The miss is `new-reach` "record lists the lines", red on the shared head before this
    lane.
  - w9cq's file-read check now accepts the appended closer list.
- `tests/opaque-unit.mjs --break`: exit 1.

## cline#13857 m1, m2

Hour run `w9do-1` (lean 9fde81365c): **0 of 2 rendered**. Each unit's reason:

- **`CloudSessionManager.send`**: the environment no longer closes the load stubs. The remaining closer, now named
  (candidate-only rerun on 96d8428273): `the reach not read whole (its walk stopped at hub.ts, a file it had not read)`.
  That is w9cq's bound on the reach walk, which this lane does not own.
- **`mergePromptEvidence`**: no drawn call through `send` completes a statement of it (line 944), unchanged.

Both sides stopped at lean's CPU budget (1276 s of 1200; 27 of 34 units).

## Quick set

Not run. The one-minute load stayed at 56–91 the whole session (never under 30), and `df /` fell to 35–37 GB, under
the 40 GB line. Handed to the lead.

## Measured impact

On the yardstick: none rendered yet. The env closer is removed from cline#13857 and named everywhere else; the next
closer (the walk bound at hub.ts) is now visible in the record.
