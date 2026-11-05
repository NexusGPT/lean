# lane w9dl-entry-guard: a run-as-main guard is false under the repository's test runner (result, 2026-11-05)

Branch `lane/w9dl-entry-guard`, merged with the shared head 535d565508 (clean; the checks of section 2 and the ids of section 3 rerun on that merge, 54a43106b8: all the same, `logs/final2.txt`, `logs/battery-final2.jsonl`), before that with d2745a81c6 (conflict in `exec/run.mjs loadInner` only:
both kept, the guard rewrite on the read source and w9di's format emit). Design: `langs/ts/design/w9dl-entry-guard.md`.
Work dir `/root/da-bench/w9dl/work` (scripts, logs, verdicts).

## 1. Census

`scripts/census.py` (the changed files' head text, from `/root/da-calib/checkouts/blobs-*`) and `scripts/census.mjs`
(`exec/entry-guard.mjs entryGuards` on each file, and a broad text match on `require.main | module.parent |
import.meta.main | process.argv[1] | process.argv.includes(`). Output: `logs/census.json`.

| set | files read | no checkout | idiom words | guarded (by the shapes) | shapes |
|---|---|---|---|---|---|
| dev (frozen lean records' changed code files) | 3952 | 1243 (repos with no local store) | 19 | 11 | argv-self 9, require-main 2 |
| easy (bench instances ~m) | 83 | 0 | 0 | 0 | |
| hard (bench/hard ~h) | 301 | 13 | 2 | 2 | argv-self 2 |

The dev hits: react scripts/sizebot/render-comment.js and scripts/bench/build.js (`require.main === module`);
typescript-go `_scripts/generate-encoder.ts` (#4185, #4493), `generate-ts-ast.ts` (#4712), `generate-go-ast.ts`
(#4788), `test/sync/api.bench.ts` and `scripts/generateSync.ts` (#4642) (`process.argv[1] === fileURLToPath(
import.meta.url)` / `import.meta.filename`); n8n `.github/scripts/bump-versions.mjs`, `determine-version-info.mjs`
(#41898, `` import.meta.url === `file://${process.argv[1]}` ``), `scripts/telemetry/sink.mjs` (#41990). The hard set's
two match the lead's census (sink.mjs, generateSync.ts). The 8 dev files with the words and no shape are none of the
idiom: a flag read assigned to a constant (`const watch = process.argv.includes("--watch")`, esbuild/webpack
configs), `process.argv[1]` inside a spawned script's text, and `if (process.argv.includes("--telemetry-selfcheck"))`
inside a function (argv-flag is a top-level `if`'s whole condition only).

## 2. The mechanism and the pairs

`exec/entry-guard.mjs`: under a stated runner (`environmentOf(...).runner`), each comparison of the process's entry
with the module's own identity is its value under the runner (closed list: require-main, module-parent, import-meta,
argv-self, argv-self-call, argv-flag), rewritten in the source text before compile, every position and line kept.
Hooks (one line each, plus the cache-hit note): `exec/new-unit.mjs loadCandidate` (moduleFor) and `runNew` (the run's
guards on `new:environment`); `exec/run.mjs loadInner`. Row: `entryGuards: [{ file, line, text, shape }]` on
`new:environment` / `bound.environment` (`exec/environment.mjs environmentRow`, `environmentRows`). Break
`w9dl-entry-guard` registered in `tests/break.mjs`.

Red then green (`tests/w9dl-entry-guard.mjs`, `--break`):
- `entry_guard_vitest` (sink.ts with n8n's guard; entry.ts `import.meta.main`; own-name.ts the own-name literal and
  `import.meta.filename`), candidate-only: with the mechanism every unit NEW, its proposed test written and passing
  (eventLine 2/2, padded 3/3, slug 2/2), `new:environment` naming each guard. Under the break: eventLine's cases are
  refused on `loading: get module:process.argv` (sink.ts:22), no test written, no guard named.
- `entry_guard_jest` (CommonJS, `require.main === module`, `!module.parent`, `module === require.main`), pair path:
  parseList WITNESS, total PASS-bounded, the row naming 3 guards per side, no `argv` event in the witness record. Under
  the break the load reads argv on both sides (2 events) and no row names a guard; the verdicts do not flip (lean's
  `require` has no `main`, and a load-time world read does not refuse a pair), so the break is checked on the record.
- The 21 shape rows (each shape, its near misses, positions and lines kept, no rewrite with no runner).

Final run on the merged tree (`logs/final.txt`): w9dl test 0 failed, `--break` every row red; pairs entry_guard_vitest,
entry_guard_jest, env_config_alias, env_jest_mapper, env_jsdom_document, env_no_config, env_node_document,
env_programs, env_setup_global all ALL PASS; `tests/w9cy-environment.mjs` 0 failed; `tests/opaque-unit.mjs --break`
exit 1 (as the brief states).

## 3. The named ids

Pair path (`scripts/onev.py`, w9bx/w9dh one.py as hard_check.check_one runs it, the verdict kept; before = the shared
head 5587638126 at /root/runs/merge-w9aj, after = this branch, final = merged with d2745a81c6):

| id | before | after | final | guards on the row |
|---|---|---|---|---|
| n8n-io__n8n#41990~h1 | ASK (parent: load failed: ENOENT, realpath '/app/main.js') | PASS-bounded | PASS-bounded | 2 (sink.mjs and the mutant file, line 263) |
| n8n-io__n8n#41990~h2 | ASK (same) | WITNESS | WITNESS | 2 |
| n8n-io__n8n#41990~h3 | ASK (same) | WITNESS | WITNESS | 2 |
| microsoft__typescript-go#4642~h1 | ASK (parent: load failed: "path" argument … undefined) | ASK (same) | ASK (same) | 1 (generateSync.ts:302) |
| microsoft__typescript-go#4642~h2 | ASK (same) | ASK (same) | ASK (same) | 1 |
| microsoft__typescript-go#4642~h3 | WITNESS (mutant in src/api/async/api.ts, no guard) | WITNESS | WITNESS | 0 |

The w9bx one.py itself (no verdict kept), on the shared head: the same five ASK (h3 of typescript-go hit the tool's
10-minute cap, rerun above).

typescript-go h1/h2: the guard is rewritten (named on the row), but the load fails earlier, at line 51 `const ROOT =
join(import.meta.dirname!, "..")`: the pair path reads `import.meta` as `({})` beyond `.url` (run.mjs loadInner, the
CommonJS reading), so `import.meta.dirname` is undefined. Not a guard; the next gap of the same file (below).

New-file path for n8n#41990 (sink.mjs is a new file of the PR, so pr.mjs runs its units candidate-only, as in the
hour records), `scripts/newpath.sh` (check.mjs --candidate, the PR's sink.test.mjs given), `scripts/newsum.py`:

| unit | before: records refusing on `loading: get module:process.argv` | after | after: what stops a written test |
|---|---|---|---|
| diagnosticsEnv | 2 | 0 | the proposed test does not load: `Cannot find module './sink'` (the .mjs gap below) |
| decodeBody | 3 | 0 | the PR test file names a package binding at its top level |
| toRecord | 1 | 0 | not exported; no exported caller completes a statement |
| toRecords | 2 | 0 | 8 of 12 statements completed, below the bar |
| shortValue | 2 | 0 | through formatLine, every call asks the world |
| formatLine | 2 | 0 | 2 of 3 statements, below the bar |
| startSink | 1 | 0 | the PR test file names a package binding |
| parseOptions | 1 | 0 | not exported, called at the top level only |
| main | 1 | 1 (main's own body reads argv) | not exported |

Every row stays NEW (no verdict changes on this path); the load-time refusal is gone from all nine and the guard is
named on each row. No proposed test is written for sink.mjs yet: what stops each is now the unit's own reach or the
gaps below, not its load.

## 4. Quick set

`bash quick-branch.sh` with `--jobs 2` (a copy, `scripts/quick-branch-j2.sh`; the lead's hardcodes 4), `--no-lock`,
started at one-minute load 28.7 (12:09, 87 GB available, 59 GB disk free) on e6ed083a1c (this branch merged with
d2745a81c6): `/root/da-bench/lead-quick/hour/quick-w9dl-entry-guard-e6ed083a1c-1/hour.md`.

| run | completed | M record | M rendered | precision | comments |
|---|---|---|---|---|---|
| quick-w9dl-entry-guard-e6ed083a1c-1 | 20 of 20 | 17 | 19 | 63.3 % | 30 |
| quick-c8eb6a1eef-lead-1 (the script's base) | 17 of 20 | 17 | 19 | | |

On the 17 mutants completed in both: record 17 / rendered 17 each, outcome differs on none. The comment set differs on
22 of 27 instances against c8eb6a1eef (3 timeout-class), a base many lanes older than this branch's shared head; no
file of the quick set carries a guard (the census finds none on the easy set, and the quick set's PRs are none of the
dev hits), so the lane neither moves nor regresses the quick set: MOVE 0, no regression. Its impact is on the hard
set's n8n#41990 (3 mutants ASK -> 2 WITNESS, 1 PASS-bounded) and on the 11 dev files the census names.

## 5. What it leaves (not this lane's files)

- The writer imports a `.mjs` unit without its extension (`exec/new-test.mjs placeOf`: `./sink`); vitest resolves it
  (vite `resolve.extensions`), lean's loader (`new-unit.mjs resolveModule`) does not, so the proposed test of a `.mjs`
  unit does not load. Seen on n8n#41990 diagnosticsEnv; the lane's pair uses `.ts` for that reason.
- The pair path reads `import.meta.dirname` / `.filename` as undefined (`run.mjs loadInner` replaces `import.meta` by
  `({})` beyond `.url`): typescript-go#4642 h1/h2 fail their load at `join(import.meta.dirname!, "..")`. The
  candidate-only loader's `initializeImportMeta` sets `url` alone too.
- A CommonJS unit does not load on the candidate-only path (`module is not defined`), guard or none; the jest pair is
  checked on the pair path.
