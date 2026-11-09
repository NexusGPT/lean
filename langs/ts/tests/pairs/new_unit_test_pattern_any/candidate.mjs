// (lane hs-newcode-tests) a JavaScript unit whose one parameter binds a pattern and declares no type: the checker reads
// `{ first: any; second: any; swap?: boolean }`, and the file declares nothing at `first` and `second`. The module reads
// `import.meta`, and the type lean proposes for the pattern is withdrawn (lane w9cl2's diagnostic check), so the
// parameter keeps the checker's reading
export const HERE = new URL('.', import.meta.url).pathname;

export function pick({ first, second, swap = false }) {
  const pair = [first, second];
  if (swap) pair.reverse();
  return pair;
}
