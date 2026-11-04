// An assertion whose target is a type the program cannot resolve (an import of a package the checkout has not
// installed): the translator reads that type at Any, so the value is read at its real type already and is not held
// (design/w9cu-language-coverage.md, 3). The import is type-only, so the emitted JavaScript holds none.
import type { Part, Content } from 'not-installed-pkg';

function wrap(p: Part): Part {
  const r: Record<string, unknown> = { text: p };
  return r as unknown as Part;
}
export function countBumped(c: Content): number {
  const xs = (c.parts ?? []).map((p) => wrap(p));
  return xs.length > 0 ? 1 : 0;
}
