// (lane w9av) parameters whose declared types admit none of lean's plain draws
// a type from a package with no declarations in reach: the program cannot resolve `Span`, so its checker types the
// parameter with its error type; lean draws a handle for it, which the unit passes along without reading
import type { Span } from '@lean-fixture/absent-tracing';

export function spanLabel(span: Span, name: string): string {
  return name.length > 3 ? `${name.slice(0, 3)}…` : name;
}
