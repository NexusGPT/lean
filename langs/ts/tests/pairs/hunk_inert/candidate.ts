// lane w9cw (design/w9cw-hunk-witnesses.md): two hunks, the second changing nothing observable
// the total of the sizes, with the count's label: the candidate rewrites the sum (hunk 1) and changes the label (hunk 2)
export function sizes(xs: number[], unit: string): string {
  const total = xs.reduce((s, x) => s + x, 0);
  const n = xs.length;
  const label = n + ' item(s)';
  return label + ': ' + total + unit;
}
