// a node built from a value whose type lean cannot read (shape-kit: declared, not installed): its draws are admitted only
// through a stand-in, lean's handle for that type, whose every member is one more handle and callable. The unit tests a
// member's kind and copies what it reads into the node it returns, numbered by a module counter: on the stand-in the
// member is a function and its text the handle's, on the literal the test builds from lean's reads neither, so the unit
// returns another node there
import type { Shape } from 'shape-kit';

let made = 0;

export function nodeOf(shape: Shape) {
  const id = ++made;
  const label = String(shape.name);
  if (typeof shape.size === 'function') {
    return { id, label, kind: 'computed' };
  }
  const node = { id, label, kind: 'plain', size: shape.size };
  return node;
}

// the same node through a function the unit hands out: lean drives it, and its outcomes are the ones the test's literal
// does not give
export function nodeMaker(shape: Shape) {
  return (scale: number) => {
    const id = ++made, label = String(shape.name);
    if (typeof shape.size === 'function') return { id, scale, label, kind: 'computed' };
    const node = { id, scale, label, kind: 'plain', size: shape.size };
    return node;
  };
}
