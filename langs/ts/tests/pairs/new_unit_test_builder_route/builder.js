// a builder that returns a function building a node of a class from the inputs it was handed (as a shader-node builder
// returns a sampler of its graph): the exported caller only registers what it made, never calls it, so the caller's calls
// complete every line of the unit and never run what it returns; the unit's own calls, under the export the proposal
// adds, drive the returned function on lean's stand-in for its declared parameter type (a name the program cannot
// resolve), and the node it builds holds the inputs at their places, with a member left undefined
class Joined {
  constructor(head, tail) { this.head = head; this.tail = tail; this.label = undefined; }
}
const joinOf = (head, tail) => new Joined(head, tail);

/**
 * @param {GraphNode} left
 * @param {GraphNode} right
 * @param {GraphSettings} settings
 * @return {function(GraphNode): Joined}
 */
const makeJoin = (left, right, settings) => {
  if (settings.flipped) {
    return (point) => joinOf(point.scaled(right), left);
  }
  return (point) => joinOf(left, point.scaled(right));
};

const registry = [];

/**
 * @param {{ name: string }} left
 * @param {{ name: string }} right
 * @param {boolean} flipped
 * @return {number}
 */
export function register(left, right, flipped) {
  registry.push(makeJoin(left, right, { flipped }));
  return registry.length;
}
