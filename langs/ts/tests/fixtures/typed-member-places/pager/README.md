The JSX fixture of tests/typed-member-places.mjs (design/typed-member-places.md). Unit `PlanView` unpacks `chosenId`,
`countsOf` and `busy` from the answer of `useChooser(plan)` (an imported hook whose inferred return type is a record of
`any` members: one typed world answer), returns early while `chosenId` is truthy, and otherwise hands a `renderItem`
callback to `Pager`, a component it imports. Inside the callback a guard (`step.id === 'end'`) and then the changed
compare (`counts.added > 0` in the parent, `>= 0` in the candidate) on the answer of `countsOf(step)`. Run with
`--project tsconfig.json`; `react` is not installed, so its types are `any`.
