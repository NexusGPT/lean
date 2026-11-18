// A node of a tree another process holds: the class reads its fields from a shared buffer; a node of another kind has none
export interface Node {
  readonly kind: number;
  getText(): string;
  forEachChild(visit: (child: Node) => void): void;
}
export class RemoteNode implements Node {
  constructor(private view: DataView, private index: number) {}
  get kind(): number { return this.view.getUint32(this.index * 4, true); }
  get id(): string { return `${this.index}.${this.kind}`; }
  getText(): string { return String(this.kind); }
  forEachChild(visit: (child: Node) => void): void { visit(this); }
}
export function nodeId(node: Node): string {
  if (!(node instanceof RemoteNode)) throw new Error("nodeId requires a RemoteNode");
  return node.id;
}
