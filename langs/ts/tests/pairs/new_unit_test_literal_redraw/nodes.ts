// a node built from a value whose type lean cannot read (shape-kit: declared, not installed): its draws are admitted only
// through a stand-in, lean's handle for that type, whose every member is one more handle and callable. The unit tells a
// member that holds an object from one that holds a list, a flag or nothing, and copies its kind into the node it
// returns (and whether it is callable), numbered by a module counter: lean's member handle is a function, the literal the test builds of the reads
// lean recorded (`{ kind: {} }`) an object, so on the literal the unit takes the same branch and returns another node
import type { Shape } from 'shape-kit';

let made = 0;

export function nodeOf(shape: Shape) {
  const id = ++made;
  const kind = shape.kind;
  if (kind && !Array.isArray(kind) && typeof kind !== 'boolean') {
    return { id, of: typeof kind, callable: typeof kind === 'function' };
  }
  return { id, of: 'none' };
}

// the same node through a function the unit hands out: lean drives it, and its outcomes are the ones the test's literal
// does not give
export function nodeMaker(shape: Shape) {
  return (scale: number) => {
    const id = ++made, kind = shape.kind;
    if (kind && !Array.isArray(kind) && typeof kind !== 'boolean') return { id, scale, of: typeof kind, callable: typeof kind === 'function' };
    return { id, scale, of: 'none' };
  };
}
