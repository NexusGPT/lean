# hs-subpath-imports: subpath imports under the run's conditions

Lane hs-subpath-imports. Files: `exec/environment.mjs` (commandsAt `forwarded`, `runConditions`), `common.mjs`
(resolveFrom), `exec/repo-map.mjs` (importsTarget). Pairs `new_unit_subpath_imports` (the writer),
`subpath_imports_conditions` (lane B). Break rows `hs-subpath-imports-conditions`, `hs-subpath-imports-forward`.

## The standard

Node, "Subpath imports" and "Conditional exports" (nodejs.org/api/packages.html): a specifier starting with `#` is
resolved against the `imports` field of the package.json that owns the importing file (the nearest one above it). A
key may hold one `*`, which takes the rest of the specifier, in the target too; a target may be a conditions object,
read in the object's order, the first key that is one of the active conditions winning. The active conditions are
node's own (`node`, `import`/`require`, `module-sync`, `default`) and the **user conditions** the process was started
with: `node --conditions x` (`-C x`), NODE_OPTIONS included ("Resolving user conditions"). TypeScript resolves the same
field under `moduleResolution` node16/nodenext/bundler, with `customConditions` as its user conditions (and `types`).

## What lean did

lean already read `imports` (repo-map.mjs importsTarget for lane B; TypeScript's resolution in common.mjs resolveFrom
for the checker's program and the writer's loader, new-unit.mjs resolveModule). Both read node's conditions alone. A
package whose `imports` names its **source** only under a user condition, and its build output otherwise, resolved to
the build output, which a checkout does not hold:

```json
"#enums/*": { "@typescript/source": { "types": "./src/enums/*.enum.ts", "default": "./src/enums/*.ts" },
              "types": "./dist/enums/*.enum.d.ts", "default": "./dist/enums/*.js" }
```

with the test run `"test:only": "npm run node -- --test './test/**/*.test.ts'"` and `"node": "node
--experimental-strip-types --no-warnings --conditions @typescript/source"` (typescript-go's native-preview). Every
`#enums/x` module was the world's fake: the program had no declaration of `SyntaxKind`, `NodeFlags`, the loader faked
22 enum modules, and the unit's calls asked the world (typescript-go#4642~h3: 60 calls, `loading: get
module:#enums/syntaxKind.SyntaxKind.QualifiedName`, the load stubs closed by `an import lean cannot follow: NodeFlags`).

The conditions are in the test command, behind npm's argument forwarding: `npm run node -- --test t` runs the script
`node` with `--test t` appended. lean read the call by its own words, so `node` (the script's name) was taken for the
runner's word and the flags of the script it names were never seen.

## The rule

1. `forwarded` (environment.mjs commandsAt): a package manager's call of a script `x` of the manifest with args is
   read as `x`'s text with the args appended to its last command, each manager by its own rule: npm (`npm run x`,
   `npm test|t|start|stop|restart`) hands the script its positional args and every word after `--`, its dash words
   before `--` being npm's own options (`npm run test --workspaces --if-present` hands nothing; docs.npmjs.com
   run-script); pnpm and yarn (`run x`, or `x` when it is a script) every word after the name; bun only `bun run x`
   (`bun test` is bun's own runner). Each script is expanded once on a path (a script calling itself stops), at most
   three deep. A call with no args is untouched: it is `x`'s own command, read where scriptChain reads `x`.
   (A first form, e920b2f475, read any `<pm> [run] x <words>` alike: `bun test src` expanded the `test` script into
   itself and npm's own flags were handed on; the dev census of test scripts found both shapes, cline and gemini-cli.)
   This reads every flag of the run that the script carries, so the repository's run of a file (namingRun, ownRun)
   now holds them too. `LEAN_BREAK=hs-subpath-imports-forward`: the call's own words, as before.
2. `runConditions(file)` (environment.mjs): the user conditions of the repository's run of the file: the first command
   of the test scripts of the nearest manifest at or above the file that holds one (inside the repository), its
   `--conditions x`, `--conditions=x`, `-C x` (NODE_OPTIONS' words are flags too). `[]` when none.
3. The resolvers read them beside node's own:
   - common.mjs resolveFrom (the checker's program, and the writer's loader through it): a `#` specifier of a file whose
     run has user conditions is resolved by TypeScript with them added to the project's `customConditions`; a
     resolution that finds nothing keeps the one under the project's options alone.
   - repo-map.mjs importsTarget (lane B's loader, run.mjs): the user conditions match beside CONDITIONS, in the object's
     order.
   `LEAN_BREAK=hs-subpath-imports-conditions`: no run conditions, as before.

Nothing names a repository, a package or a condition: the condition is whatever string the run passes, and the map is
whatever the package declares.

## What was tried and not landed

- A loader rule in new-unit.mjs resolveModule taking Node's runtime target (importsTarget) for every `#` specifier
  instead of TypeScript's (the `types` target first). On typescript-go#4642~h3 the writer's stop was the same with and
  without it (the `types` target, `src/enums/x.enum.ts`, is TypeScript source that runs as well), and a JavaScript
  target (`#vscode-jsonrpc/node` -> a vendored CommonJS `main.js`, a package before) then loaded as repository code and
  failed the load (`does not provide an export named 'RequestType'`). Not landed: no measured impact.
- Reading tsconfig `customConditions` in importsTarget: TypeScript's resolution already holds them; no unit measured.
- `exports` of workspace packages under user conditions: workspace packages are read from their source already
  (common.mjs workspaceEntry, manifestSources); the census shows no unit it would move.

## Measure

See /root/lanes/hs-subpath-imports/final.md (census of the dev corpus, typescript-go#4642~h3 on the writer's path
before and after, the dev facts, the known checks).
