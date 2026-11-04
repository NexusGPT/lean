// The repository's tsconfig takes this file in with "checkJs": false and "strict": false, so TypeScript reports
// nothing here. A parameter with no declared type is still outside lean's subset: a drawn input needs a type to be
// drawn from and the proof a type to read it at (rule untyped-js). That is lean's own rule, not a compiler option,
// and the repository's options do not lift it.

export function area(r) {
  const a = r.w * r.h;
  return a;
}
