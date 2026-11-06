# The receiver draws' bound counts draws, and every caller draws (lane w9dv)

`memberCases` (`exec/new-unit.mjs`) draws a member on receivers a test builds (lane w9bj, `design/w9bj-methods.md`).
A unit's receiver draws share one bound, `RECEIVER_MS` (30 s of CPU). The bound covers every member caller of the unit
and every receiver kind (constructed, plain object). The constructed kind takes at most half of what is left when an
object kind may follow. This note gives the measured cause of the stop "stopped after 1 of 30 draws: the unit's
receiver draws take 30 s at most", the three rules that remove it, and what stays open.

## The cause, measured

The census (`/root/lanes/w9dv-receiver-budget/final.md`) shows the stop on three.js#35267 (the PR, ~m1, ~m2, ~m3: 42 to
44 records each across the hour runs) and on n8n#41890. On three.js#35267~m3, `getPointShadowDepthFn` is reached
through two members of `PointShadowNode`. The unit was timed alone (check.mjs on the mutant file), with a timing line
per draw added only to a scratch copy:

| what | CPU |
|---|---|
| one receiver draw (load, construction, the member call) | 36 to 48 ms |
| the reading of the member's reach (`unitWorld`, after the kind's first draw) | 12.3 to 13.8 s, once per kind and caller |

Before this lane, the reach reading was charged to the draws' bound and repeated for each kind. With two member callers
and two kinds, that was four readings, about 50 s, against a 30 s bound. The first caller's constructed kind had a
15 s share. It used about 12.3 s on the reading. Under load the reading passes 15 s, and the kind stops after one draw.
That is the hour runs' "1 of 30". The second caller started with the bound already spent. It got one draw on an idle
machine and none under load. `design/w9bj-methods.md` says "a single draw can exceed the wall". The timing shows that
the draw is not the cost: the reading is.

## Rule 1: a unit's reach is read once per load (`w9dv-reach-once`)

`unitWorld` reads the draw's load in three places only:

- the packages the run linked (`loaded.fakes`, `loaded.kinds`);
- what loading asked (`loadReads`, `loadAskedSpecs`);
- for its notes, the module bindings that hold a handle (`withLoad`, read lazily).

So the walk is a function of the reading, the unit, `own`, the options and those values. `unitWorld` keeps the walk's
result per reading, keyed by them (`reachMemo`, a WeakMap on the reading). It wraps each result for the load at hand
(`withLoad`), so `held` is still read from that load. Each kind and each draw that loaded the same way read the reach
once. Under `LEAN_BREAK=w9dv-reach-once` the reach is read again for each kind, as before.

## Rule 2: the bound counts the draws' own time (`w9dv-draw-clock`)

The reach reading is the unit's reading, not a draw. It already runs once per started kind, whatever the bound says.
`memberCases` measures it (CPU and wall) and moves the kind's share, the shared bound and its wall guard past it. Under
`LEAN_BREAK=w9dv-draw-clock` the reading is charged to the bound, as before.

## Rule 3: a share draws what fits it, measured, and never none (`w9dv-draw-share`)

A share is one caller's kind. The share is still half of what is left, or all of it; that split is unchanged.

- **The floor.** A share's first draw always runs, even when the shared bound is spent, so a later caller is never
  left with no draw.
- **The measured count.** Each draw's CPU is measured (`timed`). A later draw begins only while `now + mean draw` is
  inside the share. A slow receiver gets fewer draws, never zero, and it no longer overshoots into the next caller's
  time.
- **The stop names the draw.** The stop reason says `; a draw took X s`. When one draw alone is longer than the share,
  it says `; one draw took X s, more than the share of Y s, Z s of it the module's load and the receiver's
  construction`, from `memberCall`'s `built`.

Under `LEAN_BREAK=w9dv-draw-share` none of this applies, as before: no draw past the bound, a draw begins whenever the
bound still holds, and no time is named.

## The pair and the checks

`tests/pairs/new_unit_test_receiver_share` (candidate-only, NEW): `depthOf` is unexported and reached through two
members of `Shadow`. A `#private` field means the constructed kind is the only kind. A draw costs about 1.1 s: the
constructor and `depth` each walk a 1e8-step loop. The first member's draws take the whole bound. Only `inner` reaches
the `'inside'` branch. The expected record is the proposed test, with the case `expect(self.inner()).toEqual("inside");`.

| run | pair result |
|---|---|
| the shared head | red: the first member drew 27 times, `inner` 0, and the test leaves line 6 unreached |
| with the rules | green |
| `LEAN_BREAK=w9dv-draw-share` | red |

The floor alone is not enough to be red under a break. Once draws stop before overshooting, the first member leaves
`inner` enough time even without the floor. So both halves of rule 3 sit under one switch.

Rules 1 and 2 are not exercised by the pair: its reach takes milliseconds. They are measured on three.js#35267~m3 with
w9dr's commit applied (`final.md`):

- with the rules, both callers draw 30 + 30;
- under `LEAN_BREAK=w9dv-draw-clock,w9dv-reach-once`, the hour runs' record comes back: "stopped after 1 of 30 draws
  ... a draw took 0.07 s".

## The bound's cost

w9bj gave each kind of each caller its own 45 s wall, and units with three or four member callers then passed the
census's 300 s bound. This lane keeps one shared 30 s bound for draws. The extra work is bounded:

- at most one floor draw per share;
- at most one reach reading per caller, plus the constructor's own reading once per load.

Before this lane, a reading already ran for every share that started. On three.js#35267~m3 the unit took 63.7 s before
and 55.6 s after: the object kind no longer reads the reach again.

## What stays out

- **The census's other sub-class (stand-in reads).** The draw record's "16 admitted only through a stand-in ... reached
  the world: get arg4.x" is not what refuses a unit. The writer already restates an input handle's reads as input stubs
  (lane w9al, `new-test.mjs inputOf`). The 22 units of that sub-class are refused for other reasons: the reach (`names
  document`, a package binding), the bar, a non-exported class, and a self-check mismatch. One of those is a gap of its
  own: a fake's `length` answers `listSize` without being recorded, so the test's input stub lacks it. A member's
  answer read through `.length` (`v.sub(by).length`, measured on a scratch pair) then reads `undefined` in the test, and
  the self-check fails with NaN.
- **three.js#35267~m3 is still refused.** The next closer is the reach: `names document (utils.js:133)`, a platform
  global in the TSL reach.
