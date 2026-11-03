# lane w9cc-merge-w9bm: result

Merge commit **86ee13690e**: `lane/w9bm-world-decided` (6d7d542fd5) onto the shared head d3848894c4. Not pushed.
Shapes chosen: `langs/ts/design/w9cc-merge.md`.

## Conflicts and the shape chosen

| file | ground | shape |
|---|---|---|
| exec/fake.mjs `defineProperty` | w9bs `fake-define` (recorded, `accessor:get,set`) against w9bm `w9bm-define-on-handle` (recorded as `accessor`, read back) | one trap: recorded in w9bs's form, read back (get, has, delete) as w9bm has it; either break name turns the whole trap off. w9bm's unit check and its pair note now read `accessor:get` |
| exec/fake.mjs `answer`, full-world input | w9bs `fake-finite-depth` leaf against w9bm `edited` and `env.untyped` | both: the leaf decides, the meet edits apply, the path is recorded untyped |
| exec/spec.mjs `specOf` receiver | w9bs `jsdoc-this` (a `@this` tag draws slot 0) against w9bm `freeThis` (an undeclared `this` read on a world handle) | a declared receiver wins (`this` parameter or `@this` tag, `thisParam`); `freeThis` only where neither is present; a `@this` tag is never `freeThis`, even under `LEAN_BREAK=jsdoc-this` |
| tests/break.mjs | both tables appended at the same place | both kept; the two define names say that they share one trap |

## Checks on the merged tree

`LC_ALL=en_US.UTF-8 LEAN_Z3=/opt/dafny/z3/bin/z3-4.12.1`, `nice -n 15`, heap 3 GB, one node process at a time. Lines verbatim:

- `node tests/w9bm-world-decided.mjs`: `w9bm-world-decided: 26 checks, 0 failed` (exit 0)
- `--break`: `w9bm-world-decided: 26 checks, 13 failed (--break w9bm-meet,w9bm-unblock,w9bm-free-this,w9bm-define-on-handle,w9bm-module-state,w9bm-absorb: expected to fail)` (exit 1)
- `--break=w9bm-meet` exit 1: `w9bm-world-decided: 26 checks, 3 failed (--break w9bm-meet: expected to fail)`
- `--break=w9bm-unblock` exit 1: `w9bm-world-decided: 26 checks, 3 failed (--break w9bm-unblock: expected to fail)`
- `--break=w9bm-free-this` exit 1: `w9bm-world-decided: 26 checks, 1 failed (--break w9bm-free-this: expected to fail)`
- `--break=w9bm-define-on-handle` exit 1: `w9bm-world-decided: 26 checks, 3 failed (--break w9bm-define-on-handle: expected to fail)`
- `--break=w9bm-module-state` exit 1: `w9bm-world-decided: 26 checks, 1 failed (--break w9bm-module-state: expected to fail)`
- `--break=w9bm-absorb` exit 1: `w9bm-world-decided: 26 checks, 1 failed (--break w9bm-absorb: expected to fail)`

  The counts are the same as on w9bm's own head (lane/w9bm-world-decided-result.md).
- `node tests/w9bs-bounded-runs.mjs`: `w9bs-bounded-runs: 20 checks pass` (exit 0)
- `node tests/w9bs-bounded-runs.mjs --break` exit 1: `w9bs-bounded-runs --break: 3 checks pass, 3 parts failed`
- One name at a time, each exit 1: `LEAN_BREAK=jsdoc-this` `15 checks pass, 1 parts failed`; `fake-define` `16 checks pass, 1 parts failed`; `fake-finite-depth` `12 checks pass, 1 parts failed`; `w9bm-define-on-handle` `16 checks pass, 1 parts failed` (the shared trap: this name fails w9bs's define part too)
- Pairs: for each, `node tests/run.mjs --pair <p>` then `node tests/lib-break.mjs --pair <p>` (JOBS=1):
  ```
  jsdoc_this run.mjs exit=0: | TOTAL | 2 checks | ALL PASS |
  jsdoc_this lib-break exit=0: lib-break: 2 rows, 0 failed
  world_walk run.mjs exit=0: | TOTAL | 1 checks | ALL PASS |
  world_walk lib-break exit=0: lib-break: 1 rows, 0 failed
  world_meet_lookup run.mjs exit=0: | TOTAL | 2 checks | ALL PASS |
  world_meet_lookup lib-break exit=0: lib-break: 1 rows, 0 failed
  world_meet_field run.mjs exit=0: | TOTAL | 2 checks | ALL PASS |
  world_meet_field lib-break exit=0: lib-break: 1 rows, 0 failed
  world_unblock run.mjs exit=0: | TOTAL | 2 checks | ALL PASS |
  world_unblock lib-break exit=0: lib-break: 1 rows, 0 failed
  world_free_this run.mjs exit=0: | TOTAL | 2 checks | ALL PASS |
  world_free_this lib-break exit=0: lib-break: 1 rows, 0 failed
  world_define_handle run.mjs exit=0: | TOTAL | 2 checks | ALL PASS |
  world_define_handle lib-break exit=0: lib-break: 1 rows, 0 failed
  world_module_state run.mjs exit=0: | TOTAL | 2 checks | ALL PASS |
  world_module_state lib-break exit=0: lib-break: 1 rows, 0 failed
  world_flag_zero run.mjs exit=0: | TOTAL | 2 checks | ALL PASS |
  world_flag_zero lib-break exit=0: lib-break: 1 rows, 0 failed
  new_unit_test_through run.mjs exit=0: | TOTAL | 6 checks | ALL PASS |
  new_unit_test_through lib-break exit=0: lib-break: 0 rows, 0 failed
  ```
- `node tests/new-unit-test.mjs` (exit 0): `new-unit-test: 61 checks, 0 failed`
- `node tests/opaque-unit.mjs --break` (exit 1): `FAIL step line var (wld, retb, u) := ext_block_x(wld, u); FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}`
- `node tests/w9k-new-code.mjs` (exit 0): `ok   new_unit_facts: 30 checks, 0 failed` `the pair is green`
- `node tests/w9ab-world-calls.mjs` (exit 0): `w9ab-world-calls: 3 checks, 0 failed`
- `node tests/w9ac-compare-literals.mjs` (exit 0): `w9ac-compare-literals: 22 checks pass`
- `node tests/w9bb-hard-ask.mjs` (exit 0): `w9bb-hard-ask: 7 checks, 0 failed`

Not run: the quick set and the full suite (`tests/run.mjs`). They wait for the channel's "halt lifted". The lead runs the hard set.

## The five world-decided ids, lean alone

`check.mjs --parent <PR head file> --candidate <head + planted mutant> --unit <unit> --n 30 --seed 1 --dafny-seconds 30`.
My own blobless checkouts are under `/root/da-bench/w9cc/work/src`. The script is `/root/da-bench/w9cc/scripts/five.sh`, a copy of w9bm's with the paths moved off `/root/ramwork` and a 3 GB heap. The base is a worktree at d3848894c4 (`/root/da-bench/w9cc/work/base`); the merge is this tree at 86ee13690e. The outputs are in `/root/da-bench/w9cc/work/out/{base,merged}/`. Lines verbatim, with the arguments cut short:

```
== base d3848894c4
cline__cline#14303~h1 unit=compressRemoteHelper exit=0 s=9 WITNESS WITNESS [""]
microsoft__typescript-go#3834~h3 unit=Client.tryRestart exit=0 s=24 PASS-bounded PASS-bounded null
n8n-io__n8n#42117~h3 unit=FolderImporter.plan exit=0 s=245 PASS-bounded PASS-bounded null
sveltejs__svelte#17728~h2 unit=handle_event_propagation exit=0 s=198 WITNESS WITNESS [{"$fake": "arg0"}, {"$fake": "arg1"}]
sveltejs__svelte#18326~h2 unit=flatten exit=0 s=180 PASS-bounded PASS-bounded null
== merged 86ee13690e
cline__cline#14303~h1 unit=compressRemoteHelper exit=0 s=38 WITNESS WITNESS [""]
microsoft__typescript-go#3834~h3 unit=Client.tryRestart exit=0 s=79 WITNESS WITNESS [{"$fake": "arg0"}]
n8n-io__n8n#42117~h3 unit=FolderImporter.plan exit=0 s=442 WITNESS WITNESS [{"create": "extra", "findExisting": "vgr2a", ...
sveltejs__svelte#17728~h2 unit=handle_event_propagation exit=0 s=198 WITNESS WITNESS [{"$fake": "arg0"}, {"$fake": "arg1"}]
sveltejs__svelte#18326~h2 unit=flatten exit=0 s=226 WITNESS WITNESS [[{"filter": "v2g8e", "promise": ...
```

| id | d3848894c4 | merged 86ee13690e | the merged witness (first divergence) |
|---|---|---|---|
| cline#14303~h1 | WITNESS | WITNESS | trace index 4, `get module:console.warn` on the parent only (unchanged) |
| typescript-go#3834~h3 | PASS-bounded | **WITNESS** | trace index 31: the parent reads `this.outputChannel`, the candidate `this.client` |
| n8n#42117~h3 | PASS-bounded | **WITNESS** | outcome (completion): the plans differ |
| svelte#17728~h2 | WITNESS | WITNESS | trace index 6: `define arg1.currentTarget ["accessor:get"]` on the parent, a `set` on the candidate |
| svelte#18326~h2 | PASS-bounded | **WITNESS** | trace index 111: the parent reads `state:src/internal/client/runtime.js.active_effect.f`, the candidate makes a call |

At the base, 2 of 5 are WITNESS; on the merge, 5 of 5. svelte#17728~h2 was already WITNESS at d3848894c4, through w9bs's `jsdoc-this` and `fake-define`, before this merge. On the merged tree it stays on that path. `handle_event_propagation` carries `@this {EventTarget}`, so slot `arg0` is the receiver drawn from `EventTarget` and the event is `arg1`. It is not w9bm's free-this world handle. So on the merged tree, `w9bm-free-this` is not what this id depends on (design/w9cc-merge.md). The other three ids that moved are w9bm's: typescript-go#3834 (unblock and meet), n8n#42117 (meets) and svelte#18326 (module state, unblock and absorb). I did not re-measure each break on the merged tree for these ids. The lead's hard set run is the wider measure.
