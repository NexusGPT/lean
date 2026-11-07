// lane w9ff (design/w9ff-load-seed.md): the module reads an environment value at load (restated at load by the test,
// lane w9do), and the unit's outcome carries it. Before this lane each input loaded the module under its own seed, so
// each case carried its own value, the writer kept the largest group of cases sharing one load and the branches the
// other cases reached were missed. Now the load draws from one seed per unit and every case shares it.
const MODE = process.env.TAG_MODE || 'plain';
export function tag(n: number): string {
  if (n === 7) return MODE + ':seven';
  if (n < 0) return MODE + ':neg';
  if (n % 2 === 0) return MODE + ':even';
  return MODE + ':odd';
}
