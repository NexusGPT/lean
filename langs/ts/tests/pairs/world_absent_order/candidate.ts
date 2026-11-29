// A step that collects the names of the deep nodes it visits, and says how many it took
import { isDeep } from "./levels";

export function visit(node: { name: string }, out: string[]): number {
  if (!isDeep(node)) return 0;
  out.push(node.name + "/");
  return 1;
}
