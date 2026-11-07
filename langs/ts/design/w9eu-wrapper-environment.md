# w9eu: the environment the wrapper runs

Lane w9eu. In the hard set on 2fce8ea180, react#35661~h1 (`checkEvalAvailabilityOnceDev`) got no test: every input threw
`ReferenceError` on its first statement, `if (__DEV__)`. Its record names the cause: the unit reads the global `__DEV__`,
which lean's sandbox does not define, and the environment record reads `setup: []` though react's jest configs (every
one the wrapper `scripts/jest/jest-cli.js` names spreads `config.base.js`) hold `setupFiles: [setupEnvironment.js]`, which
sets `global.__DEV__ = NODE_ENV === 'development'`, and `NODE_ENV` comes from the wrapper (`NODE_ENV: argv.env ||
'development'`); the setup file throws on any other value. Every react unit guarded by `__DEV__` is in the same state,
on the writer's path and on the search's (the helper of lane w9eo met `__DEV__` as the last guard of react#37778~h3).

## The rules

1. **A wrapper's configs lend what they share.** The jest reader took the kind from the configs a wrapper names
   (lane w9co2) and nothing else. Now, when the package's own config names no setup file, the setup files every named
   config holds (in the first's order) and the globals they declare alike are the environment's too: they run whichever
   config the wrapper picks, as the kind does. `LEAN_BREAK=w9eu-wrapper-configs`: the kind alone, as before.
2. **The variables the environment sets are the process fake's first values.** The runner's own (jest and vitest set
   `NODE_ENV=test` when nothing set it; vitest `TEST`, `VITEST`; jest `JEST_WORKER_ID`), the wrapper's unconditional values
   (`wrapperEnv`: an upper-case key assigned a literal or a `x || 'literal'` default, outside any if, conditional, loop or
   try, read off the text and never run), a config's `test.env` and the script's prefix (`TZ=UTC jest`), the later over the
   earlier. The process fake answers such a variable with that value at its first read (a setup file's, the module's, the
   unit's) and draws the rest as before. `LEAN_BREAK=w9eu-environment-vars`: the script's prefix alone, and the fake
   draws every variable, as before.

Each reads the repository's own test configuration (a file the wrapper names, a key of its text), never a repository or
a unit by name.

## Pairs

- `environment_wrapper_setup` (jest, a wrapper naming two configs over one base; the base's setup file reads NODE_ENV,
  throws unless development or production, and defines `__DEV__`): before, no test (ReferenceError on every input);
  with both rules, a test; under either break, none.
- `environment_runner_env` (vitest, no wrapper; the unit reads `process.env.NODE_ENV`): before, a drawn value, the test
  restates it; with rule 2, `test`, the unit's `testing` branch in the test; under the break, drawn again.
