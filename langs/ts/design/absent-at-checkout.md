# absent-at-checkout: the modules a written test stands in for that no file answers

(lane m-tail-proof)

## The cause

lean's run holds a module it cannot read as a handle: a package the install lacks, or a specifier the repository maps to a
file the checkout does not hold (a build-generated module, such as cline's `@shared/proto/...`). The written test keeps
that stand-in (`vi.mock(spec, factory)`, `jest.mock(spec, factory, { virtual: true })`).

In the repository's runner, the factory alone is not always enough:

- **vitest 4.1.11** (measured with cline's install): when a config alias maps the specifier to a missing file, the resolver
  fails ("Cannot find package") before the mock is looked up. This happens for a bare, an aliased-path or a relative mock
  alike. An exact alias for the specifier to an existing stub file, ahead of the folder alias, lets the factory mock answer.
- **jest:** a `moduleNameMapper` entry that maps the specifier to a missing file fails ("Could not locate module ... mapped
  as") before the virtual mock applies.

Only the run's configuration can give the resolver what it needs, and the checker writes that configuration for lean's
proposed test (harness/test_detect.py).

## The mechanism, lean's half

The proposed-test record lists `absent`: the specifiers its test mocks (`vi.mock`, `jest.mock`) that resolve to no file at
the checkout, whatever maps them (exec/new-test.mjs `absentAtCheckout`, `withAbsent`).

- A relative specifier is absent when no file answers it.
- A bare specifier is present when a config alias names a file, an install holds it (`node_modules/<package>` on the way
  up), or a tsconfig path resolves it to a file. It is absent otherwise.

The stand-in stays exactly as lean held it. The test's first line names the list (`// lean: absent at the checkout: [...]`): the checker reads it there, since the file is what its run of the test is given.

`LEAN_BREAK=absent-list`: no list.

## The checker's half

harness/test_detect.py, in the config of lean's proposed-test run only:

- It checks each listed specifier itself.
- For a specifier the repository's mapping sends to a path with no file, it prepends an exact-specifier alias (vitest) or
  a `moduleNameMapper` entry (jest) to a stub file that exports nothing.
- The record names the specifier and its stand-in.

## Test

`tests/absent-list.mjs`:

- `@gen/proto` (no install, no alias, no path) is absent.
- `@lib/present` (a tsconfig path to a file) and `../lib/present` are present; `./missing` is absent.
- In a pull request whose new unit imports both, lean's test mocks `@gen/proto`, and the record lists `["@gen/proto"]`
  and nothing else.
- `--break`: no list.
