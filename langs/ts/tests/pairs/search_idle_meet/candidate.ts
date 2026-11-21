// the collection meet crowded out: a Map handed in, the changed line in a catch reached only after the lookup finds an
// entry, the id needing to equal a key the drawn Map holds; typeof tests, list tests and nested-record kind tests on the
// other parameters (an untyped options object among them) give the search many other moves first
export type Leaf = { kind: 'text'; text: string } | { kind: 'count'; count: number } | { kind: 'flag'; on: boolean };
export type Node = { kind: 'leaf'; leaf: Leaf } | { kind: 'pair'; left: Leaf; right: Leaf } | { kind: 'list'; items: Leaf[] };
export function resolveBinding(bindings: Map<string, string>, arg: { id: string; mode: unknown }, opts: any, node: Node, other: Node): string {
  let tag = 'none';
  if (typeof arg.mode === 'string') tag = 'mode:' + arg.mode.length;
  else if (typeof arg.mode === 'number') tag = 'mode#' + arg.mode;
  else if (typeof arg.mode === 'boolean') tag = arg.mode ? 'on' : 'off';
  if (typeof opts.name === 'string') tag += ':n';
  if (typeof opts.size === 'number') tag += ':s';
  if (typeof opts.meta === 'object' && opts.meta !== null) tag += ':m';
  if (Array.isArray(opts.rows)) tag += ':r' + opts.rows.length;
  if (typeof opts.cb === 'function') tag += ':f';
  if (typeof opts.flag === 'boolean') tag += ':b';
  if (node.kind === 'pair' && node.left.kind === 'count' && node.right.kind === 'text') tag += ':pct';
  else if (node.kind === 'leaf' && node.leaf.kind === 'flag') tag += ':lf';
  else if (node.kind === 'list' && node.items.length > 0 && node.items[0].kind === 'text') tag += ':lt';
  if (other.kind === 'pair' && other.right.kind === 'count') tag += ':opc';
  else if (other.kind === 'list' && other.items.some((x) => x.kind === 'flag')) tag += ':olf';
  const found = bindings.get(arg.id);
  if (found === undefined) return tag;
  try {
    return tag + ':' + JSON.parse(found).name;
  } catch (e) {
    return tag + ":raw:" + (found.length + 1);
  }
}
