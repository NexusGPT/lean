// A step that collects the names of the leaves it visits, and says how many it took
import { isLeaf } from "./kinds";

export function visit(node: { name: string }, out: string[]): number {
  if (!isLeaf(node)) return 0;
  out.push(node.name + "/");
  return 1;
}
