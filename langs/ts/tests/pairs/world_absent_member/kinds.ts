// The kinds of a tree's nodes: a node tells its kind by a field its producer sets; the checks read it from any node
export const LEAF = 7;
export function isLeaf(n: any): boolean { return n.kind === LEAF; }
