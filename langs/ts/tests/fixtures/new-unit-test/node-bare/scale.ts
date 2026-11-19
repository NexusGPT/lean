// the same unit in a package whose own tests import their sources by the bare name (a loader of the package, here
// `--import tsx`, resolves it): the proposed test follows the package's form, './scale' (m-reach, node-import-form)
export function scale(n: number, by: number): number {
  if (by === 0) return n;
  return n * by;
}
