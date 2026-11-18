// A step that asks the server for a node's type and tells the cache which node it asked for
import { Node, nodeId } from "./node";

export function typeOf(node: Node, client: any, cache: any): string {
  const id = nodeId(node);
  cache.touch(id);
  return client.request("typeOf", id);
}
