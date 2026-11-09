# hs-proposal-reach: a hunk proposal's read placed where lean's inputs reach it

Lane hs-proposal-reach, from `lane/w9g24` (cc75653057). Three rules behind three breaks (registered in
`tests/break.mjs`), one mechanism: the hunk proposals (design/w9dk-hunk-proposals.md) are placed on more than the
unit's own inputs. Code: `exec/hunk-proposals.mjs` (`formsOf`, `readSite`, `usesOf`, `guardOf`, `innerOf`,
`readMarks`), `exec/search.mjs` (`searchPlan` hands the read sites to the plan's files, `changesOf` `reads` and
`absentAlso`, `searchInputs` the entries' order when only the proposals run), `exec/run.mjs` (the read probe
`siteState.pr` and `readPlace`, `keepReads`, the drive's argument places: `driveEdits`, `siteState.driveCall`, the
cache of a drive place). Pairs: `tests/pairs/hunk_proposals_drive_read`, `tests/pairs/hunk_proposals_operand`.

## The gap

Two hard-set hits of w9g17 are `witness/edit-not-a-cause` on w9g23: the planted hunk kept alone (the cause stage's A
pair) separates nothing within the bound. Both are the same gap: a proposal is a value for a READ of a changed
expression, and a read was placed only on the unit's inputs by its text (a parameter, a destructured key, a local bound
from such a read). "A read lean cannot place on an input proposes nothing."

- immich-app__immich#32498~h3, `getAssetActions`, line 227: `onAction: ({ event }) => handleRate(asset, event
  instanceof KeyboardEvent ? Number(event.key) : NaN)` becomes `parseFloat(event.key)`. The read `event.key` is a
  member of the HANDED-OUT function's parameter. lean drives that function (run.mjs driveOne): the second call hands
  an instance of the class it tests with instanceof (instances.mjs giveInstances), whose `key` the stand-in class's
  prototype answers. No proposal was made. The draws reach all 7 targets, so the search stopped at `every target
  branch reached by the draws` with 0 tried: PASS-bounded. (On w9g17 a world-search input separated the conversion by
  chance, through the drive's record.)
- mrdoob__three.js#34368~h2, `Textures.updateRenderTarget`, line 117: the default `activeMipmapLevel = 0` becomes `= 1`.
  The proposal `arg1 set undefined` ran on two inputs and showed nothing. The brief's reading was "the default meets a
  handle member in `size.width >> level`, and a handle coerces to 0". By hand (a recipe forced on draw 19), that is not
  the stop. Setting `size.width`'s world answer to 1, 2, 3 or 1024 separates nothing on draw 19, because `mipWidth` is
  used only behind other guards. Setting `renderTarget.depthTexture` to null alone separates: the default's third use,
  `depthTextureMips[ activeMipmapLevel ]` (a read keyed by the default, on a handle the world answers: `get
  this.data.get()#1.depthTextureMips.0` against `.1`), runs only past the guard `renderTarget.depthTexture || …`. The
  draws that get that far (most throw early in `getSize` or `DataMap.get`) hold it truthy. The two that hold it false
  hold `renderTargetData` as a plain value whose writes no record shows. And the two proposals were spent on the first
  entries in the reach order (5, 22), both of which throw before line 131.

## The rules

1. **Read sites** (`LEAN_BREAK=hs-proposal-reach-reads`). A changed expression's read (a member chain or a name) that
   `pathOf` cannot place on the unit's inputs becomes a read site: `formsOf`'s forms keep it as `at: ['@', text]`, so the
   two sides' forms still pair by the read's text and the pairing is unchanged (both sides' conversions, operators and
   defaults evaluated over the form's values). Inside a function the unit holds, that function's own parameters hide
   the unit's names (`innerOf`). A read rooted at one of them carries `drive: [param, ...keys]`.
   `hunkProposals` returns the kept proposals' sites per side (`reads`), and `searchPlan` hands them to each side's
   file, where the loader probes them (`readMarks`: `state.pr(file, k, e)`, the value back unchanged). While the search
   lists its changes, `readPlace` records where lean made the value the read took:
   - a handle's own path (a world answer, a member of a handle an input holds);
   - inside a drive, under the driven function's parameter: the drive call's argument place
     (`drive#<k>[.call<j>].arg<i>.<keys>`, `siteState.driveCall`);
   - else the world answer the read took itself: the trace's last read, when the cache holds this very primitive there.

   `changesOf` (`reads`) emits each read site's proposals at READ_PLACES (2) such places per read: a world change there
   (fake.mjs `edited`). A drive place is applied by run.mjs: through a handle of the drive, the cache answers the
   member (fake.mjs `drawn` reads it first); on a plain value the drive was handed (the instance giveInstances gave), it
   is set as the drive's own data property (`driveEdits`). Same tier, PROPOSAL_INPUTS and gating as every proposal.
2. **The use guard** (`LEAN_BREAK=hs-proposal-reach-operand`). This is the one step past a changed default of a
   parameter of the unit. The default's uses are its first USES (3) uses in the function: an operand of an operation,
   the key of an element read, an argument of a call (`usesOf`). On each, the two defaults already part: another
   operand, another key, another argument. A use that runs only past a short-circuit or a conditional (`guardOf`)
   proposes the guard's read with the values that run the use: falsy past `||` (absent, null, false, 0, ''), nullish
   past `??`, truthy past `&&` and in a conditional's first branch, falsy in its second. The guard's read is placed as
   any read is (an input path, or a read site). The parameter is left out with it (`absent`; changesOf `also` sets a
   given parameter undefined). These forms rank with the paired ones.
3. **The proposals' entries** (`LEAN_BREAK=hs-proposal-reach-depth`). Past every target from the start (only the
   proposals run: `no target branch`, `every target branch reached by the draws`), the drawn inputs whose runs reached
   the most of the unit's branch outcomes go first, ties in their old order. A value a proposal sets shows only where
   the run goes on past its read. An input that stopped early (a throw, a guard's early return) takes no proposal there.

Dropped, measured: the operand values the brief proposed for (b) (for `>>`, `<<`, `*`, `/`, `%`: 1, 2, 3, 1024 on the
other operand, paired over the two defaults). They were placed and run on three.js (`world
arg0.textures[0].image.image.offsetWidth = 1` and the rest, 30 tries) and separated nothing. They also took the hunk's
HUNK_PROPOSALS slots from the guard's values. No yardstick moves with them, so they do not land.

## Measured (by hand, the planted pair: the mutant file against it with the planted hunk reverted, `check.mjs --unit`, n 30, seed 1)

| id | base cc75653057 | this lane | stop / change |
|---|---|---|---|
| immich-app__immich#32498~h3 | PASS-bounded, `every target branch reached by the draws`, 0 tried | WITNESS (drives) | `world drive#21.call1.arg0.event.key = ""` on draw 15 |
| mrdoob__three.js#34368~h2 | PASS-bounded, 2 tried (`arg1 set undefined`) | WITNESS (outcome, trace) | `arg0.depthTexture delete` on draw 19 |
| three.js under `hs-proposal-reach-depth` | | PASS-bounded | the guard's values spent on draws 0 and 1 |

The pairs: `hunk_proposals_drive_read` is PASS-bounded on the base, WITNESS with the rules, PASS-bounded under
`hs-proposal-reach-reads`. `hunk_proposals_operand` is PASS-bounded on the base, WITNESS with the rules, PASS-bounded
under `hs-proposal-reach-operand`, `hs-proposal-reach-depth` and `w9dk-hunk-proposals`.

The operand pair took the most searching. A small TS shape with a falsy guard and an omitted default is found by
lean's own draws ("listed values" fill the compared fields and leave the rest minimal: null, the default omitted),
by the world search (it climbs world gates) or by a class method's programs. The pair holds the yardstick's real
shape instead: few draws get far enough (one of 30 passes the width guard), and that one holds the guard closed.

## The census (dev corpus' changed units, `measure/scripts/units.py` + `census.mjs`)

The census covers the frozen dev records' changed (not NEW) rows whose file both blob stores hold: 4322 units of 220
PRs (5057 rows had a file the stores lack). `hunkProposals` ran over each pair's changed lines.

| proposals of | units | proposals |
|---|---|---|
| an input read (as before, w9dk) | 379 | 1736 |
| a read site under a parameter of a function the unit holds (`drive`) | 184 | 657 |
| another unplaced read (a local bound to a call's result, a module name) | 532 | 3597 |
| a changed default's use guard | 0 | 0 |
| any | 911 | 5990 |

Of the units that gain read sites, 19 (drive) and 85 (other) are PASS-bounded in the frozen records. The use guard is
rare on the dev corpus (no unit). Its measured case is three.js#34368~h2.

The cost: a unit whose proposals are read sites alone no longer stops at `every target branch reached by the draws`.
Its search lists each entry's changes (a mount per entry) until no proposal is left or its share ends. A read site
whose value lean did not make yields no change, so most such searches end at `no change left` after one listing per
entry.

Five other hard-set search witnesses hold by hand, the same witness input before and after: Checkmate#3304~h3,
typescript-go#4185~h3, gemini-cli#26594~h3, cline#15041~h3, n8n#42117~h3.
