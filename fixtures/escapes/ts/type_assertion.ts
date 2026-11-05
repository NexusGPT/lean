// expect: type-assertion
// `x as number` on an unknown value checks nothing at run time. Written into a field of a declared object type that this
// file reads back (`o.n + 1`), it would be read by the datatype's exact reading of a number: a field the file reads is a
// slot the held reading does not reach (design/type-assertions.md). The former shapes are admitted: `xs.push(x as
// number)` into a number array since lane w9cu2 (an array a held value enters is an array of Any: common.mjs heldArray,
// elementWritesOf), and `o.n = x as number` into a field no code of the file reads since lane w9cu3 (its readers are the
// outside's: common.mjs unreadFieldWrite, outsideSlot). The lint and the translator take those tests. The lint refuses
// this shape first; the translator alone admits it (it writes the field as a number), so this fixture names the lint's
// refusal, not the translator's. Test it first (`typeof x === "number"`).
export const store = (x: unknown, o: { n: number }): number => {
  o.n = x as number;
  return o.n + 1;
};
