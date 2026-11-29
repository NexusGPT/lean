// The depth of a tree's nodes: a node tells its depth by a field its producer sets; the checks read it from any node
export const DEEP = 4;
export function isDeep(n: any): boolean { return n.depth > DEEP; }
