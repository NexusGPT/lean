# m-reach-flags: a module flag that starts false is state the program's start-up sets (lane m-reach)

## The gap

A changed line behind a module flag (`if (!async_mode_flag) return false;`) runs only when the program raised the flag
before the call. The flag lives in a module as an exported `let` that starts `false`, and a function of the same module
raises it (`export let async_mode_flag = false; export function enable_async_mode_flag() { async_mode_flag = true }`):
the program's start-up calls that function when its configuration asks for the mode. Lane B loads the module and runs the
call at the flag's load value, so every input leaves at the guard and no input, no world answer and no search move can
raise it. On run15 (lean 47bbd31611) svelte#18881 `should_defer_append` was PASS-bounded with 0 search tries ("no change
left": the unit has no parameter) and 0 of its 5 changed statements reached; every input returned at line 248.

Lane w9bm (design/w9bm-world-decided.md, `w9bm-module-state`) made such a module cell the world's when it starts absent
(no initialiser, `null`, `undefined`, `void 0`): the current effect, the active batch. Lane hs-hard-reach
(design/hs-hard-reach.md) made a class's static field the world's when it starts absent or `false`, with the argument
that a flag a start-up raises is the same state as an instance it builds. The module cell kept the narrower reading:
`false` was not absent, so the same flag held in a module `let` stayed at its load value.

## The rule

`exec/run.mjs stateCellsOf(sf)`: an exported `let` whose initialiser is absent, `null`, `undefined`, `void 0` or `false`,
and that a function of the module assigns. The sandbox load installs each as before: read at run time (not while modules
load), while the program has written none and the cell still holds its load value, the read is the world's answer
`state:<file>.<name>` (fake.mjs `answer`, the untyped menu: a handle on most inputs, `null`, `undefined`, an empty value
on others, the same on both sides); a write of the program's is its value from then on. The world search and the input
search move it as they move every `state:` answer. Any other start (`0`, `''`, `true`, an object) is a value the module
gives itself and stays as loaded. Syntax only: no file, package or flag name is read.

`LEAN_BREAK=m-reach-false-state`: a cell that starts `false` stays at its load value, as before.

## What it claims, and what would prove it wrong

Claim: a unit whose run reads such a flag of another module now runs past its guard on the inputs whose answer is truthy,
and the changed statements past it are reached and compared. Wrong if (1) a unit of the measured set that was decided
loses its decision (the flag's real load value was what the decision needed); (2) a WITNESS whose two sides differ only
through the answered flag where the program could never have raised it (a flag no start-up path raises: the rule asks
that a function of the module assigns it, which a test-only setter also satisfies; the witness then rests on a state the
module can reach).

## Pair and test

`tests/pairs/world_false_flag`: `publish` sends the count to the sink only when `liveMode` (`export let liveMode = false`,
raised by `enableLive`) is on; the candidate drops the send. 47bbd31611 and the break: PASS-bounded (every input returns
at the guard). With the rule: WITNESS. `tests/m-reach-flags.mjs` (and `--break`): stateCellsOf's cells, and the pair.

## Measured

See /root/lanes/m-reach/out/progress.md (the fast count of the 45 pull requests whose units run15 left at
"changed code the runs never reached", against the same count on 47bbd31611).
