# A unit that returns a React element: the test reads React's element in lean's form (lane m-tail-proof)

**Problem.** lean's JSX runtime makes an element a plain value `{$el, props, children}` (run.mjs jsxValue). The writer
printed that value as the expected outcome. In the runner, React returns its own element
(`$$typeof: Symbol(react.transitional.element)`, `type`, `key`, `props`), so every such case failed with "Expected
`$el` … Received `$$typeof`". There were 9 pieces of this kind, all React function components in react's own repository.

**Rule.** The test asserts the runner's element read into lean's form, using the same rules as lean's runtime
(`ELEMENT_FORM`, emitted inline in the case):
- the tag:
  - a host tag keeps its name;
  - a fragment becomes `''`;
  - a function component becomes `{$component: name}`;
- the props lose `children`, and the key becomes a prop;
- the children are flattened by React's rules:
  - null, undefined and booleans are dropped;
  - a number becomes text.

The expected tree is lean's tree (`elementForm`), with the key as React holds it: a string. lean's own runner model of
the test returns lean's form, and `ELEMENT_FORM` reads that form with the key as a string too, so the test passes in
lean's model and in the runner on the same tree.

A tree whose tag belongs to lean's world has no such reading and is written as before. Such a tag is a handle, a
context's provider or a context's consumer.

**Switch.** `LEAN_BREAK=react-element-form` gives lean's form asserted on the runner's element, as before.

**Test.** tests/react-element-form.mjs checks:
- the reading on React's element shape: a host tag, a function component with keys, a fragment, and the children rules;
- that a provider tag has no reading;
- that a pull request whose new `Row` returns `<tr>{[0, 1].map((c) => <Cell key={c} …/>)}</tr>` gets a case with the
  reading and the keys `"0"` and `"1"`.

With the switch off, the test is red.

**Not proven here.** The reading is checked on objects of React's element shape: lean's repository holds no React. The
proof in the runner is the targeted pass on the pull requests whose cases failed so.

## A record that holds an element, and a unit that calls a hook (lane r3-react-reader, 2026-11-17)

The cp11-a pass ran the written tests in the repositories' own runners. Two more ways met React there:

- **An element inside a returned record** (`{ title, body: <p/> }`). The reader saw only a value that is an element or a
  list of them, so the record was asserted in lean's form. Now `holdsElementValue`, `elementForm` and the runtime
  reader walk a plain record field by field. A plain record has no marker key (`$fake`, `$input`, `$class` and so on).
  Switch: `LEAN_BREAK=element-in-record`.
- **A unit whose own body calls a React hook** (`hookCaller`, design/hooks-in-render.md). A stated case called it
  plainly. In the runner that throws outside a render ("Cannot read properties of null (reading 'useMemo')",
  Checkmate's useSettingsForm). Now no stated case is written. The refusal says the unit calls a React hook, and it adds
  when no react-dom is installed on the way up. The observed form renders the call (OBSERVED_RENDER) where react-dom is
  installed. Without one, no observed test is written either. Switch: `LEAN_BREAK=hooks-stated`.

Why refuse instead of rendering the stated case: lean's own runner model of a written test has no React renderer, so a
stated case inside a render could not be checked in lean's model before it is proposed. The observed form needs no such
check, because it compares two runs in the runner.

Test: tests/react-reader.mjs, 9 checks.
- The reading of a record that holds React's element.
- In vitest and jest: card's record is read and its test passes in lean's model, and useDouble gets no plain stated call.
- It is red on 313363a619 and red under both switches.

## Children read one way (m-hard-ask, 18 Nov)

tests/children-shapes.mjs holds a rule: every reader of an element's `children` reads it through kidsOf (patch.mjs).
kidsOf reads nothing as no child, a list as the children, and any other value as one child.
Two readers here read `children` raw.
- elementForm read `v.children ?? []`. One child that is no list stayed one value, not a list.
- ELEMENT_FORM took lean's form only when `children` was a list. Otherwise it read the element as a plain record.
React's element read by ELEMENT_FORM always gives a list. So on one child the two sides of the assertion differed.
Now both read `children` as kidsOf does.
ELEMENT_FORM runs in the runner, where lean's modules are not loaded, so its text carries kidsOf's own source.
No new switch: a switch would put the raw reader back, which the rule refuses.
The switch `react-element-form` still turns the written test back to lean's form, as before.

Test: tests/react-element-form.mjs, 3 more checks: one child that is no list reads as a one-element list in
elementForm, in ELEMENT_FORM on lean's form, and in ELEMENT_FORM on React's element.
The first is red on a3b6ff497c.
