# hs-guard-shapes: class tests of a world answer as reach moves

## The gap

A guard that tests a value against a class (`array.constructor === Uint16Array`, `x instanceof C`) needs an instance
of the class. For a parameter, lane w9bf's instance draws make one (exec/instances.mjs giveInstances). For a value the
world answered (`backend.getBufferAttribute(attribute).array`, an untyped store's `lookup(key).data`) nothing does: the
world's menu (fake.mjs WORLD_VALUES: a handle, null, undefined, [], '', 0, false, true; `lit:`, `num:`) holds no
instance, a handle's `constructor` is Object, and the reach search's world-kind changes (unblockChanges) only take a
dead answer back to a handle. The test falls the same way on every input, whatever the search tries.

## Census

Of the 75 guard reasons over the PASS-bounded rows of the two base runs, the class tests: three.js#34734~h1/~h3 (line
89 `array.constructor === Uint16Array || array.constructor === Uint8Array`, a world answer; 4 reasons), n8n#42766~h1
(line 268 `value instanceof Date`, a parameter: reached on d720abb994 by the instance draws). Table in
`/root/lanes/hs-guard-shapes/final.md`.

## The rule

unitBranches reads the class tests of the target conditions (`classTests`): `x instanceof C` and `x.constructor ===
C` (`!==`, `==`, `!=`), C a name or a chain of names; the key x is answered under in a world path (a member's name, a
call's `m()`, or for a local the keys of the reads its declarations and assignments in the unit hold), as
exec/compared.mjs keys its rows. Per recipe that ran on both sides, `classChanges` sets each answer the run consumed
under a tested key to `cls:<C>` (a world-kind change, the meets' tier, latest answers first, 6 at most), wired where
run.mjs runPairOnce lists the reach search's changes. fake.mjs answers `cls:<C>` with `classAnswer`: the module's
value of C (instances.mjs classShim), else the unit realm's global; a built-in constructed with no argument, a class
of the program an object of its prototype. Syntax and the run's own answers only; no name of a unit, a file or a
repository. LEAN_BREAK=hs-guard-shapes-class-answers: no class test is read.

## The pair

`tests/pairs/search_class_answers`: `widen(store: any, key)` copies `store.lookup(key).data` to 32 bits when its
constructor is Uint16Array, the candidate writing 8 where the parent writes 7. d720abb994: PASS-bounded (`line 6
never took its true branch`); with the rule WITNESS (`world arg0.lookup()#1.data := cls:Uint16Array`); under the
break PASS-bounded.

## Measured

three.js#34734~h3 by hand (check.mjs, merge base against the mutant file, n 30 seed 1): d720abb994 line 91 never
completed (1553 tries, `no change left`); with the rule the records agree on the 1 input that completes line 91. The
next stop is line 93 `usage & GPUBufferUsage.INDEX`: `GPUBufferUsage` is a WebGPU global that neither the sandbox
nor lean's vendored lib.dom declares.
