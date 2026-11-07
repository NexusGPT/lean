# hs-faults: a free global tested by typeof (and the world search past it)

Lane hs-faults (2026-11-07), on 74ffdd318e. Census of eight hard ids whose lane B stops short of the changed line
(the int11 hard set, `hard-all-int11-2f7b2f46fe-da08ee907c3f-1`); the rows are in the lane's final.md.

## 1. A free global tested by typeof is an absent answer of the world (`hs-faults-typeof-global`)

**Gap.** `typeof X === 'undefined'` on a bare name the program does not bind (a host's or an extension's hook,
`__REACT_DEVTOOLS_GLOBAL_HOOK__`; a bundler's define tested before it is read) asks the host whether it holds the name.
The sandbox holds no such name and no default lib declares it, so `typeof` reads it absent on every run; no world
answer stands for it, the world search has no move, and the code past the test never runs. w9dh made such a name an
answer when it is read through the global object (`window.X`, bridge.mjs `worldAbsent`), for the deny list only; a
bare read was none.

**Rule.** `exec/bridge.mjs typeofNames` reads a loaded file's syntax (not its text: w9eo's unlanded regex took a
`typeof` in a comment, a string or of a local): every `typeof <identifier>` whose name the file binds nowhere (a
variable, parameter, binding element, function, class, enum or import; an ambient `declare` is a type, no binding).
`typeofGlobals` (called from `run.mjs loadInner` for each file) defines each such name on the sandbox's global that the
sandbox does not hold and no default lib declares (the deny list's hooks included) as an answer of the world `global:X`,
absent (`undefined`) as drawn; the world search may set it `fake` (a world handle, `fake.mjs fake`, whose members are
varied answers the search moves; a bridge fake's members are handles on every read, so a guard on one, `hook.isDisabled`,
could not be passed) or `null`. Recorded once per run; a write makes it the program's value; absent while a module loads.

**Pair** `search_typeof_free_global`: `report` sends id against id + 1 past `typeof __HOST_HOOK__` and a guard on a
member, with a `typeof` in a comment and one of a local. 74ffdd318e PASS-bounded; with the rule WITNESS (the exit climb
sets the name present and `disabled` absent); `LEAN_BREAK=hs-faults-typeof-global` PASS-bounded.

**Measured** (one.py, the edit alone; multi.py, the merge base against the mutant): react#37778~h3 PASS-bounded →
WITNESS on both, the mutant side's witness at parent line 33, the edit's hunk (world: the hook present, `isDisabled`
absent, `inject()` made to fail by w9eo's catch rule). `__DEV__` is true on this base: react's wrapper
(`scripts/jest/jest-cli.js`) gives `NODE_ENV=development` (w9eu wrapperEnv) and the setup file
`scripts/jest/setupEnvironment.js` is loaded in the sandbox, so the setup's assignment runs for real; no setup-expression
evaluation was needed.

## Not closed here, and why (the census)

- cline#14359~h3: the catch's try is never reached: `String(args?.id ?? "").trim()` must be non-empty and `args` is a
  record whose key is no leaf of the input search; its 30 tries spray the commands' literals over `ctx`'s strings.
- svelte#18330~h3: the runs throw svelte's own errors (`e.declaration_tag_invalid_type`); the world moves fiddle only the
  error's `state.locator`; the parser's template text at `start` (an input) decides.
- three.js#35082~h3: a chain past setTextureParameters: `ColorManagement.getPrimaries(texture.colorSpace)` throws unless
  `colorSpace` equals an imported constant (`NoColorSpace`), then `isCompressedTexture` and a mipmap list.
- three.js#34502~h2: `color` is an input flag with a non-null `descriptor.textures`; the exit climbs move the gl calls
  read after the guard.
- cline#14501~h2: `Date.parse(record.expiredAt) <= Date.now()` (a clock boundary, lane w9eg's class) behind a list of
  sessions an earlier request answers.
- Checkmate#3398~h3: a rendered component's effect; every run throws first in hooks of faked packages.
