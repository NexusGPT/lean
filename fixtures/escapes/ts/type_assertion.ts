// expect: type-assertion
// `x as number` on an unknown value checks nothing at run time. Written into a field of a declared object type, it would
// be read by the datatype's exact reading of a number: a field of a declared datatype is a slot the held reading does not
// reach (design/type-assertions.md). The former shape, `xs.push(x as number)` into a number array, is admitted since lane
// w9cu2: an array a held value enters is an array of Any (common.mjs heldArray, elementWritesOf), so its elements keep
// their real values and lane B reads them; the lint and the translator take that one test. The lint refuses this shape
// first; the translator alone admits it (it writes the field as a number), so this fixture names the lint's refusal, not
// the translator's. Test it first (`typeof x === "number"`).
export const store = (x: unknown, o: { n: number }): void => {
  o.n = x as number;
};
