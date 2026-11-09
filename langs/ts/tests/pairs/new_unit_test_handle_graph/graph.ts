// a node that keeps the inputs it was built from (as a node graph keeps its raw inputs), made by a function the unit hands
// out, whose argument lean draws as its own handle (`any`). The test restates it as a literal of the reads lean recorded: a
// member lean drew as a function is the test's spy, a member lean answered with its own handle (callable, every member one
// more handle) is `{}`, on which the node names another kind. The node that keeps the spy is re-drawn on what the test's
// run gives, and holds the test's function, which no value prints: the leaves the inputs fixed (the flag, the kind, the
// inputs' count) are what the test can assert
export function nodeMaker(weight: number): Function {
  return (input: any) => {
    if (typeof input.make === 'function') {
      return { made: true, kind: typeof input.kind, weight, inputs: [input] };
    }
    return { made: false, weight };
  };
}
