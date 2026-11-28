The fixture of tests/typed-member-places.mjs (design/typed-member-places.md). Unit `planView` unpacks members of the
answer of `useChooser(plan)`, a function it imports from `./hooks/useChooser.js`; the hook's inferred return type is a
record whose `chosenId` is `any`, so the world answers the call with one typed record, and every draw of it holds a
truthy `chosenId`. The changed compare (`s.added > 0` in the parent, `>= 0` in the candidate) sits in the callback the
unit returns only when `chosenId` is falsy. Run with `--project tsconfig.json` (the typed answer needs the types).
