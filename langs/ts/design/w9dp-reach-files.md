# w9dp: the load-stub walk reads the files its reach leads to, up to a bound

The lead's hand fix, 2026-11-05, on w9do's head (lane w9do-load-answers).

## The gap

`exec/new-unit.mjs unitWorld` walks the unit's reach to note every world entry; past the first three entries (the ones
shown) it goes on only while every entry so far is one a load stub answers, and only through owners of files it had
read by then: the first owner in a new file stopped the walk (`capped`), the reach was "not read whole", no load stub
was noted, and every case of the unit was refused on its first reach entry. Measured by lane w9do on cline#13857
`CloudSessionManager.send`: once its load answers (the sidecar's env variables) were restated, the next closer was
"the reach not read whole (its walk stopped at hub.ts, a file it had not read)". The class: any unit whose reach past
three world entries crosses into a file the walk had not read.

## The rule

Past the first three entries the walk reads new files too, up to REACH_FILES (8) of them, under the REACH_OWNERS (64)
bound as before; a walk stopped by either bound names the bound (`cappedAt`). Reading a new file binds it for the
checker (seconds each), which is why a bound stays. LEAN_BREAK=w9dp-reach-files: the first new file stops the walk.

## Checks

- pair `new_unit_test_reach_files` (client.ts describeTarget: three env-set bindings in its file, a fourth in hub.ts
  behind a call): refused on w9do's head, a test with the mechanism, refused under the break.
- cline#13857 m1 and m2 on the slice set with the full install cache, before and after.

## Withdrawn (2026-11-05, the lead)

The draw-time file reads (REACH_FILES) are withdrawn: lane w9ds's resumable walk (`design/w9ds-reach-resume.md`) reads
a capped reach to its end in the writer, under a CPU bound, with no cost in the draws. The pair `new_unit_test_reach_files`
stays as a check of that walk (red under LEAN_BREAK=w9ds-reach-resume).
