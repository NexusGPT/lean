# hs-other: the path model's working directory is a call the writer restates

Lane hs-other, on lane/w9fg at 74ffdd318e.

## The gap

lean's `path` model (`exec/fakes/path.mjs`) is Node's POSIX path, with the working directory fixed to the world's
`/app`, so an answer is the same on every machine. Node's own `path.resolve` gets the working directory by calling
`process.cwd()` (lib/path.js `posixCwd`). It does so once per resolve when no segment is absolute, skipping empty
segments, and `path.relative` resolves both sides unless they are the same text. The model read the constant and made
no call. So the writer's record of what the world answered (`env.answers`) held no read of the working directory. A
proposed test then hard-coded `/app/...` values with no stub, and on the repository's runner, whose working directory is
the package's, the case failed.

Census: cline#13652~h3 (int11), `resolveContainedProjectedPath("", "v42yn")`. The test expected `/app/v42yn` and the
realpath mock to be called with it. The runner failed it ("promise rejected … path resolves outside its permitted root …
instead of resolving"), so the checker never rendered the test (`classes.fires`: a proposed test renders only when the
runner passed it).

## The rule

When a resolve reads the working directory (`readsCwd`: no absolute segment, as Node decides it), the model calls the
sandbox's own `process.cwd()` (`env.ctx.process`, the process fake, whose `cwd` is `/app`) and resolves against what
it returns. The run then records that read exactly as it records the unit's own `process.cwd()`. The writer restates it
with lane w9cs's member stub (`process.cwd` defined to a spy answering `/app` once per call, its call count asserted).
Under lean's runner model, the test's stub answers the model's call, as it answers Node's real `path` under the
repository's runner. The call counts are Node's. For the pair's cases, a real Node run with `process.cwd` counted gives 2,
2 and 2, the counts the test asserts.

The rule reads a call's arguments (a relative path given to resolve or relative), never a name of a file or package.

## The pair

`tests/pairs/new_unit_test_path_cwd` (candidate only): `insideRoot(root, file)` resolves `file` and checks that it
stays under `root`.

| tree | proposed test |
|---|---|
| 74ffdd318e (base) | no `process.cwd` stub (the record misses `const process_cwdStub = vi.fn().mockReturnValueOnce(`) |
| with the rule | the stub, and lean's runner model passes every case (`check.failed 0, world 0`) |
| `LEAN_BREAK=hs-other-path-cwd` | no stub, as on the base |

## Measured

The hour numbers are in `/root/lanes/hs-other/final.md`. A gain here is a proposed test that the repository's runner
passes (the oracle's `check_runner`), so the checker renders it. It is a hit only when the test also reaches the
statement holding the edit's line.
