# load-made-writes: a name written on a handle the load made is no question (lane p-load-world)

## What was missing
A component module of a React UI kit names its components as it loads:
`const Input = React.forwardRef(...); Input.displayName = "Input"`. With the package faked, the call answers a handle
named by its count (`module:react.forwardRef()#1`, lane hs-load-closers-2), and the write is on the load trace as
`set module:react.forwardRef()#1.displayName` (or `#1#fn.displayName` below the typed answer). new-unit.mjs loadAsk took
every request that is not a get, call or new as one no stub restates, so the write closed the load stubs of every unit
whose reach holds such a component: "a module binding the call reads was set at load, and loading asked the world (input.tsx:5;
loading: call module:react.forwardRef; the load stubs are closed by: set module:react.forwardRef()#1.displayName)".

## The count (447 public pull requests, rs-a-full / rs-b-full)
Of the 30 new-code files held by "a module binding ... set at load" alone, the write on a made handle closes the load
stubs of 3: cline#13799 SearchableSelect.tsx and cline#15097 kbd.stories.tsx (their only closer) and cline#15130 page.tsx
(beside React hook requests); it is among the closers of 2 more files held with another cause.

## The rule
A `set` at load of a plain value (a primitive, a list or record of them: new-unit.mjs plainValue) whose path is below a
handle a package member's call or construction made earlier in the load (`made`, BELOW_HANDLE) is neither a closer nor an
answer, and it does not make the handle one the load asked something of (`atLoad`). The value is the program's own; lean's
fake records the write and keeps nothing (fake.mjs set), and the test's stub drops it at load as well (handleStub's
`forward` writes on the case's literal, which no case has set while the module loads).

## Limits
- A function written so (a handler the world may call, `Badge.onClick = () => 1`) or a value holding a handle still closes
  the load stubs, as does a write on a global, on the process or on a package's namespace.
- A case that reads the written name back meets lean's handle, not the name, under both lean and the stub; such a read is
  the case's own request, judged by the case as before.

## Switch
`LEAN_BREAK=load-made-writes`: every write closes the load stubs, as before. Test: `node tests/load-made-writes.mjs`
(4 checks), `--break` fails 2.

## Measured by hand (`check.mjs --n 30`)
- cline#13799 (head 90a2c3dd31) webview-ui SearchableSelect: before, refused, closed by the displayName write; after, the
  load stubs stand, and the case stops next at `hook react:state:0: a request no stub answers by itself` (a React hook).
- cline#15097 (head 79b8bcabc9) sdk/packages/ui kbd.stories.tsx Shortcut.render: before, refused, closed by two displayName
  writes; after, the load stubs stand, the next stop "the runner cannot call it by name" (a story object's member).
- Neither file flips on this rule alone; the pairs new_unit_test_load_made, new_unit_test_setup_unit and
  new_unit_test_link_reads are unchanged (new_unit_test_reach_closers fails on the base already, with both switches off).

## Addendum (lane p-load-world, second commit)
- A value that is itself the faked package's own member (`ToastViewport.displayName = ToastPrimitives.Viewport.displayName`,
  the shadcn/ui pattern: lean's handle `module:@radix-ui/react-toast.Viewport.displayName`) is the package stub's handle in
  the test: such a write is no question either (`stubbedValue`). cline#15130 page.tsx closed by six such writes; by hand
  after: the write closers gone, the next stop `names document (page.tsx:1786)` (a browser global under the node kind).
- A handle a load-time drive made (load-drives) is a made handle too, so a write on it is no question.
