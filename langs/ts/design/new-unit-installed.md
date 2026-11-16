# new-unit-installed: the new-unit path reads a package the repository installed

## What was missing

On the new-unit path (a unit with no parent: exec/new-unit.mjs) every declared package was lean's recording fake
(`fake` -> `env.module`), even where the repository's install sits beside the checkout. A module binding a package
builds at load (a schema: `const schema = z.object(...)`; a table; a store) was then a handle: the unit's runs read
the world, the reach stopped them ("a module binding the call reads was set at load, and loading asked the world", "a
package binding ... is read without a trap"), and the writer either proposed no test or mocked the package with a handle
no human test states (`vi.mock('zod', () => handle...)`).

Counted on b3-a-full (even half, lean batch 3): 32 open new-code files hold only those two causes, all 32 with an install
linked; 11 are package-made bindings and 11 more trap-only package reads (lb3.py in the lane's dossier); the other 10 are
environment or host reads, which this rule does not touch.

## The rule (the same admission as the pair path's reading)

A declared package is loaded from the repository's install by fakes/lib/installed.mjs `installedModule`, under its own
admission: the package resolves from the unit's package to a file under node_modules (a workspace package's source is
the loader's own reading, and a workspace package the install links to source stays as before); every file the load
reaches is CommonJS; it is no package of the rendering protocol (react, react-dom, react-native, scheduler); the load stays
within 1,500 files and 24 MB and does not throw; every core module it requires is lean's world except those that only
compute (events, util, querystring, string_decoder, assert, punycode). Anything refused stays the recording fake, as
before. No package is named in code.

The pair path keeps that reading behind LEAN_INSTALLED_PACKAGES (off: package calls there leave the trace the pair
compares, and six planted bugs were no longer seen; design/installed-packages.md "Measured"). A new unit has no parent and
no compared trace, so its run reads the install whenever the install admits the package.

A package so loaded is not a fake: it is named in the load's `real` list, never in `fakes`. The reach (unitWalk) reads a
binding of it as the package's own value (no world read), and the writer, which stubs the modules lean faked, stubs none
for it: the written test imports the real package.

## Limits

- An ES module package, a native addon, a package that requires react, an install that does not resolve: the fake, as before.
- Environment and host reads (`process.env`, `navigator`, `os`) are not packages: unchanged.
- What an installed package asks of the world while it loads is marked as the linker's (installed.mjs); what it asks when
  the unit calls it is the unit's request, recorded as any other.

## Switch, and when the real graph runs (real on demand)

The real graph (installed packages, workspace sources, ES packages, the platform rules below) runs only in a unit's
second attempt (exec/fakes/lib/installed.mjs realGraph: LEAN_REAL_ATTEMPT=1 in the attempt's environment). A unit's first
attempt reads every package as lean's handle, as before. The three program facts once kept here (program-state globals,
handed-function bindings, environment variables unset at load) are first-attempt rules under their own switches:
design/program-facts.md.

pr.mjs gives the second attempts as the pull request's last phase, after every unit's first attempt and after the hunk
pass, cheapest first (the first attempt's CPU seconds), while the run's budget leaves time. A unit qualifies when its
first row (NEW or ASK) names a stop that real code can change, and no other stop: a fake answering at module evaluation,
an absent export, a load that asked a package, a package binding read without a trap, a written test refused by the
runner model. A stop on input admission, an uncallable member, a handed-out function with no path, a world call no stub
answers, or the budget disqualifies it. A unit whose stops all name packages also needs one named package to resolve
from the unit's folder; that answer is asked once per package and folder. A qualifying unit's first row is held, as the
hunk pass holds its rows, and committed when its second attempt ends; any row still held when the phase ends is
committed then. The second row replaces the first only when it decides more: its written test passes the runner model
where the first's did not, or it passes with fewer reading stops, or it gives a verdict where the first asked. Otherwise
the first row stands. Either way the row records `realAttempt` (its reasons, and whether the second row replaced the
first). A second row is never cached under the first's key. A unit that does not qualify keeps its first row unchanged.

`LEAN_BREAK=new-unit-installed`: no second attempt, and no real graph even with LEAN_REAL_ATTEMPT set.
tests/real-on-demand.mjs: a unit whose first attempt stopped on an installed package gets a second attempt that replaces
its row, and a unit with no such stop has the same row as with the switch off. Both checks fail under `--break`.
tests/new-unit-installed.mjs and the other real-graph tests run their attempt with LEAN_REAL_ATTEMPT=1.

## The edge rule

A module loads for real only when every edge it needs at load also loads for real. If any edge is lean's fake, the
module stays lean's handle as a whole, and the record names the edge that kept it a handle (linkedRefused, refusedBy).
This wording is proposed and is waiting for m-merge-lean's agreement.

## The record rule: a package's value is not walked by the drive route search

Measured (LEAN_RUNNER_DEBUG, the child profiled from a worker thread) on a new hook that returns a schema built by an
installed validation package: with the rule above and nothing more, the candidate runner ran until its CPU bound on
every n (216 s at n 10). 16 to 17 s of every 20 s sampled was handedDraws `find`: 2,229,650 searches and 1,062,839,185
queue steps. No call reached its own 2000 ms bound. The package gives each instance its own methods. Each of them
escapes in the outcome's render and is driven, and each drive returns a new instance. Each drive's route search
walked the outcome and every earlier drive's result, up to 2,000 objects each, so the cost was drives x results x
nodes.

The rule: a value whose prototype chain holds the prototype of a function the admitted package exported is the
package's (its own export, or a member of an exported object two levels deep, read as a consumer reads it, a
re-export's getter included). The route search does not walk into it: a function it holds keeps lean's drawn
arguments, as a function found nowhere does. A plain object the package returns is not marked and is walked as before.
Same switch (LEAN_BREAK=new-unit-installed: nothing is admitted, so nothing is marked).

Check: tests/new-unit-installed.mjs check 4 (a package class with 20 per-instance methods, each returning a new
instance with 2,000 objects): NEW in 14 s; on b0b415061b ASK runner-bound after 216 s of CPU.

Open: render and the escapes (exec/fake.mjs) still walk such a value to its depth bound; the record of a package value
by its provenance (package, export or call, ordinal) needs that file.

## A package's own globals

An admitted package that keeps a registry on the global object (`globalThis.__x ?? (globalThis.__x = make())`) read
the sandbox's bridge, which answers an absent name with the world's handle `global:__x`: the `??` kept the handle, the
load "asked the world", and a value the package computed from it was the handle's text. Measured: the fixture's
written test asserted `add2(0)` is `"0global:__tinyreg.base2"` on e12d470c15; on Checkmate#3288 useSettingsForm the
stop named `get global:__zod_globalRegistry.prototype`.

The rule (exec/fakes/lib/installed.mjs): the package's own code names the global object through `globalThis` and
`global` as a view where a name the sandbox does not hold is absent, as under Node; what the sandbox holds reads as
before; a write goes to the global object. Bare names keep the sandbox's rule. Same switch.

Check: tests/new-unit-installed.mjs check 5: the written test states `expect(add2(0)).toEqual(42)`; red on e12d470c15.

## A workspace package of the repository is its source

Count (machine 1 out/lc3-even.txt, lc3-odd.txt, grp.txt, adm2/rows.jsonl): of the new-code files whose load asked the
world, 78 of 117 first read a package at load; 14 of those packages are not resolved under node_modules by
installed.mjs because they are the repository's own workspace packages (@cline/shared, @n8n/api-types, ...).
resolveModule already reads a workspace package's source (lead-workspace-run), but only under the pair path's gate
LEAN_INSTALLED_PACKAGES=1, only when the compiler does not mark the import external, and only when the nearest project
folder holds a node_modules. A workspace member's nearest project folder holds none, and the compiler marks a package
linked into node_modules external.

The rule (exec/new-unit.mjs resolveModule, under the switch new-unit-installed): a bare specifier the project's own
resolution names a source file for (outside node_modules, not a declaration file) is that file when a folder above the
importing file holds both an install (node_modules) and that source: the package manager's link, which the runner
follows too.

Check: tests/new-unit-workspace.mjs (a git checkout with a workspace member linked into node_modules): 3 checks pass;
on c1f32b1523 the written test failed under lean's runner model ("expected {} to equal "mid""); --break: 1 fails.

A workspace source can meet a fake (a plugin that patches a real package's prototype, when the plugin is not
installed): its evaluation throws. Measured on n8n#42094 assistantConfirmation.ts with 8e12ef503c: NEW became ASK
("...optional(...).openapi is not a function"). A load whose evaluation throws, with a linked workspace source, marks
those specifiers refused and evaluates again (one pass): the package is the recording fake, as before the rule.
tests/new-unit-workspace.mjs check 4.

## The writer states a repository binding by importing it

With a real package the outcome of a unit can hold the package's own object: `useSettingsForm` returns
`{ schema: settingsSchema, defaults }`, where `settingsSchema` is built at load by zod in another module. The
written test had no literal for it, so it fell back to one observed case with no mutant score.

The rule (exec/new-unit.mjs boundOutcome, caseRecord; exec/new-test.mjs after boundOf): an outcome value that is the
same object as a binding a module of the repository exports (not the unit's own file, whose binding a mutant changes
with the unit; not a file under node_modules) is recorded as a handle `binding:<name>@<file>`, and the writer states it
by importing that binding (boundOf's held entries; `toBe` when the whole outcome is the binding, else inside the
literal), whatever made the value. The record keeps only the drives the unit's own values reach: a function the
stated outcome holds, one in the arguments or in what the unit itself handed the world, and from those what their
drives returned or handed the world. A function only the bound value reaches is the binding's code.
The no-trap note (unitWalk fakedIn) reads a package the run loaded from the install as no fake.

Checks: tests/new-unit-installed.mjs checks 6 and 7 (a schema another module built at load: imported, every mutant
killed; a schema the unit builds per call: no binding imported). Check 6 fails on 6c0dba0343.
useSettingsForm, check.mjs n 10: off 8.05 s user, NEW, 2 cases, 24 of 24, runner 2 of 2, zod mocked; on 14.02 s
user, NEW, 1 case `toEqual({ defaults: {...}, schema: settingsSchema })`, 24 of 24, runner 1 of 1, no mock.

An import inside a workspace source resolves from that source's own package folder (the nearest package.json above the
importing file, as Node resolves it) and passes the same admission (installedReal). tests/new-unit-workspace.mjs check 5.

A test whose pair installs the package it expects mocked (tests/mocks-first.mjs: fmt-kit) reads that expectation with
the switch off and states the new one (no mock of the installed package) with it on.

The closure, exactly: seeds are the function handles in the stated outcome (after the bound values are replaced), in
the arguments, the receiver and the callbacks, and in every request no drive made (what the unit itself handed the
world). A drive is kept when its function is a seed, or is in what a kept drive returned or threw, or in a request a
kept drive made. Everything else is dropped with its requests: the drives of functions only a bound value reaches,
that is the admitted package's own methods and what their drives made or passed on. A function of the unit that
only a bound value holds (a callback the unit passed into the package, which keeps it) is kept: its text is a piece of
the unit's module text; the writer reaches it through the import (tests/new-unit-installed.mjs check 8).
Case count on useSettingsForm: off 2 cases, on 1 case; each kills 24 of 24 mutants, so the one case is not weaker.

The sandboxed child reads every link from a node_modules folder to its install (exec/run.mjs workerReads, linkHops): a
snapshot linked to a checkout linked to a store has a middle hop Node reads while it resolves a package.
tests/new-unit-linked-install.mjs.

The sandboxed child also reads every node_modules of the side's repository (workerReads, treeInstalls): a workspace
source resolves its own dependencies from its own folder, on no walk up from the unit's file. tests/new-unit-workspace.mjs check 6.

## Installed ES-module packages

When the CommonJS admission returns nothing, an installed package that is an ES module is linked as the repository's own ES
modules are (vm.SourceTextModule in the load's context): its entry by the exports map with the import condition (then
module, node, default), its relative imports files of the package, a bare one another installed package (ES, or
CommonJS through installedReal), a computing core module itself. Top-level await, a dynamic import, #imports, another
core module or the size caps keep the fake. A load that cannot link or evaluate with it retries with the fake.
tests/new-unit-esm.mjs.

A throw inside an install refuses the installed packages, not the workspace sources. The mutant loop counts the CPU
time outside the module loads its replays make (killsOf); the unit's share still bounds the unit with them.

A test whose fixture installs a package the switch now reads (tests/hs-installed.mjs: tree-kit, an ES module) runs its
rows on the handle premise with the switch off and states the new expectation with it on (row installed-read).

## The platform: computing globals, computing core modules, a modelled createRequire

- The host globals that only compute are the runtime's own: the names come from globalThis of the Node release in use,
  minus the names the sandbox's context holds and minus these, which stay as they are (lean's model or its handle):
  fetch, WebSocket, XMLHttpRequest, EventSource, Request, Response, Headers, FormData (the network); process, global,
  globalThis (the process and the global object); setTimeout, setInterval, setImmediate and their clear functions
  (clocks and timers); performance and its entries (a clock); crypto, Crypto, CryptoKey, SubtleCrypto (randomness and
  keys); navigator (the host); console (lean models it); MessageChannel, MessagePort, BroadcastChannel, Worker (another
  thread or port); localStorage, sessionStorage, Storage (storage); require, module, exports, __filename, __dirname
  (the module system). The list is in exec/new-unit.mjs HOST_GLOBALS_OUT.
- Core modules that only compute are themselves for an installed package: events, util, querystring, string_decoder,
  assert, punycode, path, url, buffer, stream, stream/web. Every other core module keeps the package a fake: fs, net,
  http, https, http2, tls, dns, dgram (the world outside), child_process, cluster, worker_threads (other processes or
  threads), os, process (the host), timers, perf_hooks (a clock), crypto (randomness and keys), inspector, vm, repl,
  readline, tty, v8 (the runtime itself).
- node:module gives a modelled createRequire: a require through it resolves as an import from that file and passes the
  same admission (a bare installed package, from the file's own package folder); a path, require.cache, resolve with
  options, register and Module._load are not given (a throw, named, which keeps the package a fake). The install is a
  fixed input of the run, so reading it is no world read.
- An admission that answers nothing is remembered per specifier and package folder for the run.
- The mutant loop's clock (mutantLoopClock) is exported; tests/mutant-loop-clock.mjs drives it with 150 ms loads under
  a 450 ms bound: 10 of 10 run with loads apart, 3 of 10 with the switch off.

## Environment variables, and a load that reaches outside

- On the new-unit path under the switch, a variable neither the repository's test configuration (setup files, the
  config's env, the test script's prefix) nor lean's run defines is unset in the runner: it reads undefined, and that
  read is no stop. A variable the configuration defines reads as configured. The pair path draws as before
  (exec/fakes/process.mjs). tests/new-unit-env.mjs.
- An installed ES package whose top-level code names a global of the exclusion list that reaches outside (the network,
  randomness and keys, a clock, the host, storage, another thread) keeps its fake; inside a function the name is a
  request of lean's world when the unit calls it. tests/new-unit-esm.mjs check 6 (fetch at load).

The written test names each variable its cases read unset: "// ran with NAME unset, as the repository's test configuration
leaves it", and the proposed-test record lists them (envUnset).

An installed ES file's text and compiled code are kept per process (installedEsm; LEAN_BREAK=installed-esm-code-cache):
measured on cline#13974 resolveTraceSamplingKey, 305 s user against 367 s, the row the same.

A property of the global object that the program's own code assigns (a loaded program file holds <expr>.NAME = or
<expr>[NAME] =) and the runtime does not define is program state, on both paths: undefined until written
(exec/bridge.mjs bridgeGlobal). tests/global-program-state.mjs.

The unset rule holds at load only (a read inside a call stays a drawn input the test may set). tests/new-unit-test.mjs rows
that restate drawn variables read at load run with the switch off.

A module binding whose value is a function or a class (its declared type, or for a core module the runtime's own value), read
as a value (put into an object, passed along), is no read without a trap: its calls are trapped where they happen.
tests/handed-function-binding.mjs.

What the load-time environment rule gives up: lean no longer draws values for a variable a module reads while it loads
(and no test configuration defines), so a difference that shows only when such a variable is set at load is not
searched; a variable read inside a call stays a drawn input. Counted on the stored new-unit rows (records/pr/lean,
units with new: records whose world rows name `process` at load or whose stop reads module:process.env at load; the
`process` rows include its other members, so this is an upper bound): even half b6-a-full 320 of 3,039 units in 107
files; odd half b6-b-full 423 of 2,576 units in 104 files.

The program-state rule on its own case, cline#14224 sdk/packages/shared/src/runtime/cline-client-identity.ts through
pr.mjs (out/c14224): switch on, getClineClientIdentity NEW with a written test `expect(getClineClientIdentity())
.toStrictEqual(undefined)` that passes lean's model (1 of 1); switch off, no test: "expected {"$fake":
"global:__clineClientIdentity"} to strictly equal {"$undefined":true}". identityHolder and setClineClientIdentity have a
passing test both ways. The written test has the before-a-set case only (the unit run alone has no set before it).
