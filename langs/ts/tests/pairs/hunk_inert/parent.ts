// lane w9cw (design/w9cw-hunk-witnesses.md): two hunks, the second changing nothing observable
// the total of the sizes, with the count's label: the candidate rewrites the sum (hunk 1) and changes the label (hunk 2)
export function sizes(xs: number[], unit: string): string {
  let total = 0;
  for (const x of xs) total += x;
  const n = xs.length;
  const label = n + ' items';
  return label + ': ' + total + unit;
}
