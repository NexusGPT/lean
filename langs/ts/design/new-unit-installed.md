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

## Switch

`LEAN_BREAK=new-unit-installed`: every declared package is the recording fake on the new-unit path, as before. Test:
`tests/new-unit-installed.mjs` (3 checks; 2 fail under `--break`: the load stop returns and the written test mocks the
package with a handle).
