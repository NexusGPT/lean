# w9fd: the draws and the searches past a witness fit the unit's bound

Lane w9fd, on lane w9fc's head (lane w9ez's with lane w9eo's catch-faults rule carried, 0a938cbd25). The per-hunk
rule (lane w9ey) measured alone on the 18 witness-class misses of int11 (`only18-w9ey`): svelte#18326~h2 back to a
hit, 15 `witness/edit-not-a-cause` and one `witness/wrong-line` unchanged, and n8n#42024~h3 turned from
`edit-not-a-cause` into `no-witness/ask: spin-bound`: lane B passed its CPU-time bound of 120 s per unit (plus a call's
own 2 s and 23 s of lean's reading of the project's types), 146 s of CPU against 145, the worker killed at the search's
first input. Before the per-hunk rule the cap of eight sites ended lane B on that unit early; with it the draws went on
to their share past the first witness, and the input search started on the sliver of the reach ceiling left, whose
first input alone (two loads, two calls at 2 s each, a replay) passed the bound.

## The rules

1. **The draws past a witness end at the reach ceiling too** (`extraDraws` `ceiling`): a draw past the first witness
   starts only while the unit's CPU time is under REACH_CEILING (0.75) of its seconds, as the searches already were
   bounded; before, the draws' own share (WITNESS_SHARE past the first witness) was their only clock.
2. **A search past a witness starts only with two draws' worth of CPU left** (`fits`): the input search and the world
   search, past a witness, start only when their share holds twice the mean CPU of a draw (a run and its replay),
   measured on the unit's own draws. With no witness yet the search's share is the unit's as before.

Under `LEAN_BREAK=w9fd-search-fit` both are as before. The rule reads the unit's clock and its draws' measured cost,
never a repository, a file or a unit.

## Measured again (w9fd2)

`only4-w9fc`: n8n#42024~h3 still spin-bound, now in the draws (input 20, 143 s of a 141 s bound). The ceiling was
relative to lane B's own start (`unitStart`), while the harness's bound counts the worker's whole CPU: 21 s of lean's
reading of the project's types came before the unit began. The ceiling now reads the worker's CPU itself (`boundNow()`
alone, cpu-clock.mjs: the thread's CPU since the process began), for the draws past a witness and for what is left to
the searches; a unit whose reading was long gets fewer draws past its first witness and no search on a sliver.

## Measured

n8n#42024~h3 and the catch class (n8n#41972~h2, cline#14359~h3, react#37778~h3) on this head (`only4-w9fc`), then the
hard set.
