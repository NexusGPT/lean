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
