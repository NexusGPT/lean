// A walk up a chain of links the world holds: each step takes the first link that is an object.
import { locate } from 'region-store';

export function climb(id) {
  let node = locate(id);
  let steps = 0;
  while (node !== null && node !== undefined) {
    const links = [node.enclosingContainer, node.attachedHolder, node.owningRegion, node.surroundingGroup, node.outerScopeRef, node.hostingParent];
    node = links.find((x) => x !== null && (typeof x === 'object' || typeof x === 'function')) ?? null;
    steps++;
  }
  return Math.min(steps, 8);
}
