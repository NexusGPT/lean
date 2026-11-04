// `Bun` is a global the runtime's declaration package provides (`@types/bun`); the checkout has no install, so
// TypeScript reports TS2867, its own variant of TS2304 "Cannot find name" for that package. The name is the
// environment's, read as the world's value (an opaque handle), as `process` (TS2580) already is.

export function sizeOf(path: string): boolean {
  const file = Bun.file(path);
  return file.size > 0;
}

export function kindOf(path: string): boolean {
  return Bun.file(path).name === "text/plain";
}
