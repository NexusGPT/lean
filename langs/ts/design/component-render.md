# A component is tested through its compiler's public render entry (m-hard-ask, 17 Nov)

Why: lean tested a component (a `.svelte` file) by calling its compiled function, `Badge(payload, props)`, with a drawn
payload. That call form is the compiler's private one. lean's test imported lean's emitted module (`./X.svelte.js`) and
mocked the compiler's runtime (`svelte/internal/*`). The repository's runner refuses both. It compiles the component
itself, and its plugin forbids the runtime's internals.

The rule, in five parts, none naming a framework in the writer:

1. The test imports the component by the file the repository holds (`./X.svelte`); the runner compiles it (new-test.mjs).
2. A specifier only the compiler's output names (the source does not) is the compiler's runtime. lean links it from the
   install in every attempt, never as a stand-in, so no case states its calls and no test mocks it. The component's own
   imports travel with the emitted module as a no-op statement (components.mjs componentImportsLine). An installed module
   resolves from its real path and through its package's `#imports` map. A component run reads the install's link hops.
3. The compiler's row names its public server entry (`render: { module, name, out, min }`; svelte 5: `svelte/server`
   `render`, `.body`). The emitted module gains `__lean_rendered(props)`, which renders the component from its props
   through that entry (appended, so no line moves). The component's compiled function is tested through its callers, and
   that rendering is the caller: lean draws props and states the rendered text.
4. The test pins its file to node (the docblock): the runner then compiles the component for the server, the form lean
   runs. lean reads the emitted module under node too, even where the package's tests run in a DOM environment.
5. A component whose rendering completes none of its statements gets no test; the compiled function is never called
   directly.

Switches: component-source (parts 1 and 2), component-render (parts 3 to 5). Test: tests/component-source.mjs. It runs
pr.mjs on a workspace fixture linked to a stored install's svelte, with a happy-dom test config. On 47bbd31611 5 of 7
checks fail; with this change all 7 pass.

Not proven in the repository's runner: machine 1 holds no install the immich configs load with. The proof is the 7 C9
tests in a pass with the PRs' own installs. Vue's row has no render entry yet, so a .vue file is tested as before.
