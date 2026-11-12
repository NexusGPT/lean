// A listener on the way up an event's path: the event names the node that handled it (an object of the world's), and
// the listener finds its own place and the handler's in the path (a list of nodes), both by identity
export interface Node { name: string; parent(): Node | null }
export interface Ev { path(): Node[]; handledBy(): any }

export function placeOf(node: Node, ev: Ev): number {
  const at = ev.handledBy();
  if (!at) return -2;
  const path = ev.path();
  const i = path.indexOf(at);
  const j = path.indexOf(node);
  if (j === -1) return -1;
  if (i <= j) return 100 + i;
  return 0;
}
