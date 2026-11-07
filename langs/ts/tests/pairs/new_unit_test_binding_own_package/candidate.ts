// (lane w9ev) a module constant built from a package (a schema) handed to a call as a value: the binding's own package
// is the stub at load that restates it. The file also imports a name of another package used as a type only, which the
// compiler erases: that import is never loaded, so before the rule the note named no package and closed the load stubs
import { z } from 'pkg-z';
import { Shape } from 'pkg-t';
import { helper } from './local';

const schema = z.object({ a: z.string() });

export function limited(x: number): number {
  const s: Shape = { n: x } as Shape;
  return helper(schema, s.n);
}
