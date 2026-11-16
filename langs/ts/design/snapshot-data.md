# lean's copy of a version holds the data files its modules read (lane r3-snapshot, 2026-11-16)

## What was missing

`ci/supervise.mjs materializeSources` copies a version's tracked files into the run's private snapshot, and lean reads
that version from the snapshot. It copied only code (`.js .jsx .mjs .cjs .ts .tsx .mts .cts`), `package.json`, the
tsconfig files, `.lean/values.json`, `pnpm-workspace.yaml` and `.gitignore`.

A module of the snapshot that requires or imports a data file by a relative path therefore met "Cannot find module", and
the unit was refused. The fast count of the 447's load failures holds 2 such files (out/r39 of lane m-merge-lean): n8n's
`./samples/easy_ai_starter.json`, and a node benchmark's `../test/fixtures/wpt/url/resources/urltestdata.json` required
by `benchmark/common.js`.

## The rule

After the code is copied, the snapshot also takes every tracked file that a copied module names by a relative path. The
module's own text is read for the string literals of `require(...)`, `import ... from`, `import '...'`, `export ... from`
and `import(...)`, from the requested tree and under the same cap.

- A specifier that names a `.json` takes that file.
- A specifier with no extension also takes `<spec>.json` and `<spec>/index.json`, as Node's `require` resolves them.

Both sides read the snapshot's files: the base side's copy sits beside the head's, as every relative import does.

## The other kinds a relative specifier can name

- Code: already copied.
- A `.node` addon or a `.wasm` file: the sandbox runs neither.
- A stylesheet, an image, a font or a text asset: the loaders answer these with a fake module (`assetModule`), and never
  read the file.

So `.json` is the one data kind a loader reads.

## Switch and test

`LEAN_BREAK=snapshot-data`: code and configuration alone, as before.

`tests/snapshot-data.mjs`: a new file that requires `./data.json` and `./rates` (which resolves to `./rates.json`). It is
read as a new unit; under the switch it is refused again with "Cannot find module './data.json'".
