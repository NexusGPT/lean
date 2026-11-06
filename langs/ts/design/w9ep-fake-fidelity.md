# w9ep: faults of lean's world that stop a unit before it runs

Lane w9ep, on lane/int11 at 2f7b2f46fe. Each fault below is a place where lean's own world (a fake, a model, a drawn
input, the loader) answered something no real world answers, and the unit never ran. Each rule reads a shape of the code,
never a name of a file, package or repository, and each has its break row and pair.

Census (both int9 runs: s75-int9-95529872de, hard-all-int9-2fce8ea180), the ASK rows that stop before lane B runs:
`d is not a function` at load (12, n8n), `process.exit(1)` at load (12, typescript-go), `The "path" argument must be of
type string. Received function` (7: n8n 4, gemini-cli 3), react loader faults (3, not this lane's), `ts-strict TS2554` (2,
Checkmate), `require.resolve` of an absent package (2, n8n), `Set.prototype.values called on incompatible receiver` (2, n8n).

## Rules

1. **A handle at a parameter the platform declares a primitive is that primitive** (`fake.mjs declaredArgs`; a model's
   `params` in `fakes/common.mjs entries`: path, url, fs). A model is Node's real function. Handing it lean's handle (the
   answer of a call into a package the checkout lacks) made Node refuse the handle, which no real world does: there the
   value is a string. The handle's own coercion stands in (`String(h)`, the same value `${h}` reads). Break
   `w9ep-declared-kinds`, pair `fake_declared_string`.
2. **`require.resolve` of a package the loader answers as the world's answers where the package is installed**
   (`world.mjs installedAt`). Its import was already a handle, never a load failure. The answer is the package's folder
   under the node_modules beside the nearest manifest. A builtin resolves to its own name. A relative file the checkout
   lacks still fails. Break `w9ep-resolve-installed`, pair `world_resolve_installed` (writer path).
3. **While modules load, an untouched fs path holds what the operation reads** (`fakes/fs.mjs tree at`: a file to
   read, a folder to list). Every other request at load already answers a handle and never faults. A failed load is no
   behaviour of the unit's. At run time the draw is as before. Break `w9ep-load-present`, pair `fake_fs_load_present`.
4. **An `instanceof` input of a builtin with internal slots is made by its native constructor** (`instances.mjs
   slottedInstance`: Set, Map, their weak kinds, Date, RegExp, Promise, typed arrays, buffers, boxed primitives, and a
   program class extending one). The nearest native constructor on the chain runs with the class as `new.target`, and the
   class's own constructor does not run. Before, a plain object was given the prototype, every method of the builtin
   refused it, and the error escaped lane B's rendering of the input. Break `w9ep-slotted-instance`, pair
   `world_slotted_instance`.
5. **A type whose values are functions keeps a callable stand-in** (`spec.mjs callableType`, `declared.mjs
   standInShape`). That covers a call or construct signature, and lib's `Function`, `CallableFunction` and
   `NewableFunction`, which declare members and no signature. Lane w9ed's plain-object stand-in made `@Service()`
   (declared `(): Function`) hand `__decorate` a non-callable object. Break `w9ep-callable-service`, pair
   `world_callable_type`.
6. **The unit's own module whose top level throws runs the unit when both sides threw the same** (`run.mjs loadInner`
   keepThrow, `mountSides`). The early unit surface (the await path's, w9ab) is placed at the body's start, so a function
   declaration is a unit from the start. The throw is kept on `env.loadThrew`. When one side threw alone, or threw
   otherwise, the load still fails as before. A free name stays loadDefining's. Break `w9ep-load-throw`, pair
   `world_load_throw`.

## Not done

- Checkmate#3979~h2's `ts-strict TS2554` is not the repository's own strictness. The parent file (merge base: `new
  EgressService(6 args)`) is checked against the PR head's `egress.service.ts`, which takes 7 parameters. The repository's
  compiler never sees that mixed program. Lane B's own stop on the id is `more than 50 timers fired` (a budget).
- typescript-go's `model` is a `const` whose initialiser threw at load. The unit now runs and throws a ReferenceError on
  every input, on both sides (PASS-bounded, with the reason stated). Answering an uninitialised binding needs the
  emit's cells.
- A parameter tested with `instanceof` against several classes is made an instance of the last one on every input
  (giveInstances writes one place per test). The Date branch of n8n's wrapSpecialValuesForGuest is never reached.
- The pair path's loader (`run.mjs` req) has no `require.resolve`. Rule 2 covers the writer path's CommonJS facade, the
  one measured.
