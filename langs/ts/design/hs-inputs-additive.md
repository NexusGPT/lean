# Inputs taken from tests add to the drawn inputs and never take their place (lane hs-inputs-additive)

## The fault

Lane B's inputs for a unit with a parent come from sources. The draws (type-directed, with the enumerated heaps, the
listed values, the boundary walk and the fixture harvest's values in their pools) and the searches over them (the input
search, the world search, the hunk sequences, the unreached targets' turns) were there first. Then came sources that
read the repository's tests: the calls the tests make (lane w9cz, observed.mjs), the calls their files write (lane
hs-fixture-inputs, call templates) and the calls the repository's own runner recorded (lane da-record-calls). On
51fa017bb4 each of them was an input before the draws (inputs 0..k-1) and the observation ran first in the unit's CPU.
So an added source took from the sources before it, three ways:

- **the search's start**: the search starts from every input's run (`start: drawHits`) and does not start when the start
  set reaches every target branch (search.mjs `every target branch reached by the draws`). Inputs that reach every branch
  without a difference keep the search from running; the search was what found the witness (cline#14359~h3, the
  cause stage's A run: base WITNESS from the search, with 15 recorded calls PASS-bounded, the search never tried).
- **the CPU**: the observation's CPU (up to OBSERVED_SHARE) is spent before `unitStart`, inside the absolute ceilings
  every later phase reads (REACH_CEILING past a witness, TURNS_CEILING for the turns). A costlier observation buys the
  search and the turns fewer tries (n8n#41943~h2 on lane hs-test-replay3).
- **the draw count**: the templates' count is FIXTURE_CALLS cut to n minus the calls replayed
  (`Math.max(0, n - replayed.length)`), so n recorded calls leave no template; cline#14522 handleCommand's witnesses are
  templates (3dd30a564a: 15 recorded calls WITNESS on template inputs 15, 19, 23; 30 recorded calls ASK).

More evidence could give a worse answer. That is the fault, and it holds for any source added the same way.

## The property

For a unit, the rows lean reports with an added source are never fewer than without it, at the same seed and bound:
every witness site, every changed statement completed and every target branch reached by the draws and the searches
alone is still reached and still held when the added source exists. The added source brings inputs and sites on top.

What would prove it wrong: a unit whose run with the added source (observation on) holds fewer witness sites, completes
fewer changed statements, or gives a weaker verdict (WITNESS to PASS-bounded or ASK, PASS-bounded to ASK) than its run
with no added source (`LEAN_ADDED_SOURCES=0`) at the same seed and unit seconds. The check of tests/w9cz-inputs-from-
observation.mjs (`additive`) reads it on two pairs: the draws' states, the search's summary and every witness site of
the run with no added source are those of the run with it; LEAN_BREAK=hs-inputs-additive (the old order) turns it red.

## The rule

The added sources are one late phase, past the phases that were there before them.

1. **Order.** Draws (inputs 0..n-1, numbered and seeded as with no added source), the input search (from the draws'
   runs), the world search, the unreached targets' turns, then the late phase, then the turns again where the late
   phase gave back time (below). A rendered unit (no search runs on it) has its hunk sequences before the late phase.
   The draws, the input search and the world search therefore run exactly as in the run with no added source: the
   same inputs, starts, seeds and CPU clock; the turns too, but for the share they keep free.
2. **The late phase.** The observation (observed.mjs; on +recorded the runner's recording where lean's own records
   none), then its sources in the order they came to lean, each replayed (input n + q, seeded as when it was input q:
   `seedOf`) and then searched from its own runs over the targets every source before it left (one summary each,
   `bound.observed.late.searches`): lean's own observed calls; the call templates of the files the observation
   recorded no call from (51fa017bb4's set, order and seeds); the templates of the files it recorded calls from (a
   source of their own on top, their own FIXTURE_CALLS: the observation never cuts the templates); the runner's
   recorded calls. Each source's count is its own (FIXTURE_CALLS was cut to n minus the calls replayed: n calls left no
   template). Its witnesses are held as the searches' are: one site per new key, past the cap only for a hunk with no
   witness (sites.mjs `hold`, keepSite), so every site held before it stays held. The changed statements its inputs and
   searches complete are merged into the search's record (`bound.search.statements`, `byLatePhase`), which the reach
   row reads. Why one search per source: one search from every late run stops when a later source's runs reach every
   target left (cline#14359~h3 on +recorded: the 30 recorded calls reached the 9 targets the draws left; the templates'
   search, which witnesses it, never tried). Why the templates stay behind the observation: their first set depends on
   it (read before it, from every file, a template of an observed file took an old one's place: n8n#42484
   buildWorkflow).
3. **Shares.** Each phase keeps its own: the draws n inputs and WITNESS_SHARE past the first witness, the input search
   SEARCH_SHARE, the world search a quarter, all as before. The late phase holds OBSERVED_SHARE of the unit's seconds,
   never past TURNS_CEILING of the unit's allowance. Where it has a source to read (a test file the fixture harvest
   found, or a recording) the turns stop that share short of TURNS_CEILING (`lateReserve`); a unit with no test file
   keeps the turns as before. What the late phase does not spend goes back to the turns: turns the reserve cut resume
   past it from where they stopped, up to TURNS_CEILING (`bound.search.resumed.pastLatePhase`). Why the turns come
   first: after a late phase that witnessed every hunk the turns stop, and their own sites were lost (cline#14879~h1).
4. **When it runs.** Whenever the sites are not full, as the draws past a first witness look for further sites (the
   observed calls added sites past every hunk's witness on 51fa017bb4: three.js#34532~h1). Its searches run only while
   lane B may still buy something: no witness yet, or a hunk of the unit with none (searchLeft, design/hs-unit-cost.md).
5. **Stops.** A harness stop on a late input ends that input alone (`bound.observed.late.stopped`, `firstStop`): each
   runs on fresh environments; a harness stop of the draws does not keep the late phase from running (an observed call
   may still differ) and the unit's own stop is restored past it. A render-impure REFUSE on a late input is the unit's.

The bound of the unit does not grow. What the property costs, measured (machine 1, 34 units with a test file): the
late phase's own CPU, median 6.8 s, p90 10.1 s, max 13.7 s of a 120 s unit, most of it the observation (median 5.5 s).
With the bound fixed that CPU comes out of the turns, the remainder phase, and only on units with a test file: a unit
at lane B's budget edge whose turns needed it can complete fewer changed statements than with no added source
(n8n#41943~h2: 296 tries of search and turns against 333). Holding the property there too needs the unit's bound to
grow by the late phase's CPU on those units (at most OBSERVED_SHARE).

`LEAN_ADDED_SOURCES=0` is a measuring arm: no late phase (the draws keep the fixture harvest; LEAN_BREAK=w9cz-observed
also switches the harvest off, so it changes the draws themselves). `LEAN_BREAK=hs-inputs-additive`: the old order.
The recorded calls (lane/hs-inputs-additive+recorded) take the place of an own observation that records none, inside
the late phase's observation, up to n calls (the n/2 cap of lane da-record-calls kept the draws' share when the calls
came first; under the break n/2 as before).

## Measured

See /root/lanes/hs-inputs-additive/final.md (the census of the three losses, the hard set's units with and without
the observation, the merged branches, the fast loop and the pairs).
