# Fixture inputs: the literal values a package's tests and fixtures hold, as draw options

Lane hs-fixture-inputs, 2026-11-08. Code: `exec/fixtures.mjs` (harvest, guardLiterals, templateInputs, attachFixtures,
recordsFor), `exec/gen.mjs` (overlayRecord, fixField, applyCallTemplate), `exec/run.mjs` (inputPlan attaches the harvest;
runPairOnce's template inputs; `bound.fixtures`), `exec/new-unit.mjs` (the writer's specs carry the harvest),
`exec/fake.mjs` typed (a world answer's generator reads it). Pairs: `fixture_call_template` (pair path),
`new_unit_test_fixture_record` (writer path). Break: `hs-fixture-inputs`.

## The gap

Lean draws a value from its declared type, the unit's own literals, the type's boundaries, the input pool (w9em) and the
compared literals the meets find. A gate that needs a value only a test states is opened by none of them: a hash or a
check value of an id, a record a validator accepts, a command together with the arguments its branch reads. The
observation (w9cz) replays the calls a test makes, but only when the test file runs under lean's runner model; a file
that fails to load (a module the checkout does not hold, an async module mock factory, a named export of a JSON file)
gives nothing. On cline#14359~h3 every one of the ten test files that reach `commands.ts` failed to load, and the draw
holding `command = 'connect_remote_environment'` passes no `args` (an omitted optional parameter the search never
changes), so `!id` was never false and the planted line 1914 never reached.

## The rule

1. **Harvest** (`fixtures.mjs harvest`). The test files whose imports reach the module (observed.mjs findTests, at most 12)
   are parsed with TypeScript's parser alone (no program, no run). A literal is a string, a number, a boolean, null, an
   object or array literal of literals, `JSON.stringify(<literal>)` and a template without substitutions; anything else is
   a hole whose key is kept. Every object literal is a record of its literal properties; every call whose callee is the
   unit's name (`new C(...)` for a constructor) is a call template. The JSON files under a fixture folder (`fixtures`,
   `__fixtures__`, `fixture`, `testdata`, `test-data`) of the module's folder, a test file's folder or a folder above them
   in the package are read, every object in them a record. A field name's literal primitive values are kept (at most 8).
   All bounded and in file order, then text order: the harvest is a function of the files.
2. **Records** (`gen.mjs overlayRecord`). A record leaf (an argument's, a field's, a typed world answer's) whose spec's
   fields name every key of a harvested record sharing two fields or more takes that record's literal fields over its
   declared draw, one record leaf in 0.3, where each field's declared type admits the value (`fits`, open).
3. **Field values** (`gen.mjs fixField`). A primitive leaf at a field name the harvest holds takes one of its values the
   declared type admits, one leaf in 0.2.
4. **Call templates** (`run.mjs templateCalls`, `gen.mjs applyCallTemplate`). On the pair path, at most 12 templates are
   inputs after the observed calls and before the draws, as w9cz's observed calls are (input k is still draw 0, seeded as
   before): template t is generated draw t (past the enumerated heaps) with the template's literal arguments laid over
   it; an object literal with computed keys lays its literal keys over the drawn object (a fresh one for an omitted
   argument) and gives a computed key a harvested value of that field name. Templates whose literal argument is a literal
   of a condition enclosing a changed line come first (`guardLiterals`: the branch the change sits in), then the rest in
   turn across the files, a template whose literal arguments repeat an earlier one's last.

Every choice of 2 and 3 is made on a stream of its own (`seed ^ 0x1b873593`) after the declared draw, so every other value
of an input is the one drawn before. The harvest is a non-enumerable `spec.fixtures`: a spec's serialised form is
unchanged; `bound.fixtures` records the files read, the counts and the template inputs. Nothing names a repository, a
file or a unit: the shapes read are a literal in a test or fixture file of the same package, a field name, the unit's name.

## The pairs

- `fixture_call_template`: `quote(command, order?)` prices only an order whose `accountId` has the registry's check value;
  the candidate's `>=` differs at ten items. The test file holds `quote('quote', { accountId: 'acct-7f3k', items: 10 })`
  and an async `vi.mock` factory, so the observation cannot run it. ff342b76f8: PASS-bounded; the rule: WITNESS (the
  template input); LEAN_BREAK=hs-fixture-inputs: PASS-bounded.
- `new_unit_test_fixture_record` (writer): `seatsLeft(store, id)` counts the profile `store.load(id)` answers only for a
  known account id; `fixtures/profile.json` holds one. ff342b76f8: the proposed test leaves lines 21-22 unreached; the
  rule: every statement reached (the typed world answer takes the fixture's fields); under the break: unreached again.

## The heap layer's absent value (second commit)

The census found that two of the lane's ids (n8n#42125~h2, ~h3, `ActiveExecutions.add(executionData, existingExecution?)`)
need no test value: they need `undefined`. 29 of 30 inputs of the PR-shaped pair are enumerated heaps (exec/korat.mjs),
and `refDim` gave every nullable reference slot the absent letter `null`, whatever the type admits; a collection side
already used `absentOf`. `existingExecution: ResumableExecution | undefined` held null on every heap, a value outside its
type, so `existingExecution === undefined` never took its true branch and the `catch`'s `release()` (h2) and the
`.finally`'s (h3) were never observed after a reservation. The rule: the absent letter is the absent value the type
admits (`absentOf`: null where it admits null, else undefined), for a parameter and for a record field. Pair
`heap_absent_undefined` (a fresh job whose run loops back to it: only a heap makes the cycle, only `undefined` takes the
fresh branch): ff342b76f8 PASS-bounded, the rule WITNESS, LEAN_BREAK=hs-heap-absent PASS-bounded. Trap met while
building it: a default parameter (`none = null`) or `x ?? null` turns the undefined letter back into null.

## Measured

See `/root/lanes/hs-fixture-inputs/final.md` (by hand on the lane's ids; the bench run's ledger).

## Known limits

- A value a test computes (a call, a name) is a hole: `{ id: profile.id }` keeps `id` as a key only, filled from the field
  values the harvest holds for `id`.
- The template inputs are the pair path's; the writer path takes records and field values, not templates.
- A world answer three real calls deep (a loaded module's own request) is no typed answer of the unit: a record of its
  shape never reaches it (cline#13974~h1).
