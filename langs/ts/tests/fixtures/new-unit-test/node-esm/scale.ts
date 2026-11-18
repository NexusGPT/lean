// a TypeScript unit of an ES module package that node's own runner runs (m-reach, node-import-form): node's loader
// resolves a relative specifier only by the file's whole name, so the proposed test imports './scale.ts', never './scale'
export function scale(n: number, by: number): number {
  if (by === 0) return n;
  return n * by;
}
