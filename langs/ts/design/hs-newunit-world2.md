# Lane hs-newunit-world2: a modelled builtin's in-memory members are Node's own

## The class

A new unit (no version before) is decided by the test lean writes for it. Its largest stop on the 38 pull requests and
on the hard set is `no test: N call(s), N of them asking lean's world, none a test can restate`. Read past the first
entry the refusal shows (the reach walk notes up to three; the one that refuses is the first whose note carries no
package a stub at load answers), most of these units stop on the load's own requests, which close the load stubs
(new-unit.mjs loadAsk `closed`): a file of the project read at load, a builtin's class constructed and called at load.

The rule of lane w9cq already answers a package binding read without a trap (a stub at load restates it), and lane
hs-builtin-class (ported in the commit before this one) links a builtin of Node whose members touch no world as Node's
own module: the repository's runner runs the same Node, so no test needs a stub of such a member. That table left out
every module lean models (fakes/index.mjs MODULES: fs, path, url, http, net, ...): a modelled module kept its model for
every member. The model of node:net (fakes/http.mjs moduleModel: a server) answers `createServer` and `Server`; every
other member was the model's recording handle. So cline#15024's net.ts

    const blockList = new BlockList(); blockList.addSubnet(...); blockList.addAddress(...)   // at load

asked lean's world at load (`new module:node:net.BlockList`, `get/call new module:node:net.BlockList#1.addSubnet`),
these requests closed the load stubs, the module binding they set was a world value, and isLoopbackHost and
fetchWithoutIdleTimeouts got no test: "a module binding the call reads was set at load, and loading asked the world".
The repository's tests mock node:net nowhere (git grep at the PR's head: 0 test files): a human test runs the real
BlockList.

## The rule

1. A row of the pure table (exec/fakes/pure.mjs) may name a modelled module with `model: true`: the members it lists
   are Node's own, every other member stays the model's, as the module's handle answers an unmodelled module's world
   members (linkPure's `world`). Rows: node:net (BlockList, SocketAddress, isIP, isIPv4, isIPv6; world: servers,
   sockets, connections, the process-wide family defaults) and node:http (METHODS, STATUS_CODES, the header
   validators; world: servers, agents, requests). The reach walk, taintedNames and graphWorld read the same table
   (linkedItself), so a binding of these members is no world binding.
2. A test's mock of such a module (a case calls a world member: `net.createServer`) answers a member pure on every call
   that no case calls, read through the module's default (`net.isIP` of `import net from 'node:net'`), with the
   runner's original: vitest's factory's `real` (importActual), jest's requireActual, node:test's getBuiltinModule
   (new-test.mjs viaDefault). lean's runner model, which has no original, links the same members through the mock's
   default as Node's own (new-unit.mjs link), as hs-builtin-class did for named imports.

What would prove it wrong: a listed member that reads or writes outside the values handed to it (none of BlockList,
SocketAddress, isIP* does: Node's lib/internal/blocklist.js and lib/internal/net.js hold the list in memory), or a
runner whose module mock of node:net replaces the members a test does not state (vitest's factory keeps the original's,
jest's requireActual states them).

## Pair and breaks

tests/pairs/new_unit_test_builtin_model: candidate.ts isLoopbackHost (a BlockList set at load; before: refused with
cline#15024's reason, after: a test with no stub); server.ts listenOn (createServer the model's, isIP Node's own
through the default). Both texts pass in real vitest 3.2.
LEAN_BREAK=hs-newunit-world2-modelled: isLoopbackHost refused as before.
LEAN_BREAK=hs-newunit-world2-default: listenOn's test fails its self-check ("other" for "v4").
