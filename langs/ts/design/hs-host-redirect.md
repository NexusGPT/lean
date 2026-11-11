# A compiler host never gives a redirect source file (the lead)

## The fault

A package installed twice (the same name and version under two `node_modules` folders) is one package to TypeScript:
the second copy's declaration file is a redirect to the first (`sourceFile.redirectInfo`), and
`program.getSourceFile(name)` returns that redirect.

Four of lean's compiler hosts build a second program over a program lean already holds, and give the first program's
files back by name: `common.mjs` repositoryRaises (the repository's own reading of a file), `common.mjs` the unit's
rewritten program, `translate/faithful.mjs`, `exec/proposed.mjs` reuseHost. Each handed the redirect on. TypeScript
refuses it: `Debug Failure. False expression: Host should not return a redirect source file from getSourceFile`.
Every unit of such a pull request ended `failed:harness` (react#35598 on the 40-PR loop, 3 rows; found by lane
hs-reach-honest). `typed.mjs` already refused to reuse a redirect.

A repository shows the fault only with its install linked, so the stored records made without installs hold none.

## The rule

`common.mjs hostFile(program, name)`: the file a host gives for `name` out of a held program is the file's own source
(`redirectInfo.unredirected`) when the program holds a redirect, the program's file otherwise. The second program
makes the redirect again itself. The four hosts call it.

## Checks

`node tests/hs-host-redirect.mjs`: a project with `dep@1.0.0` installed twice.

- the program holds one redirect file;
- a host giving the program's file as it is is refused by TypeScript (the fault, kept as a check);
- `hostFile` gives the file's own source, and a second program built through it has no diagnostic;
- no host of lean hands on `program.getSourceFile(name)` as it is (before the rule: 4 places red);
- `LEAN_BREAK=hs-host-redirect`: 2 checks red.
