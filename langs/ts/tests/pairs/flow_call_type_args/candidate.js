/**
 * @flow
 */

type Box<T> = {value: T, label?: string};

function makeBox<T>(value: T): Box<T> {
  return {value};
}

// a box made at load, its type argument written against the callee, then named (as a React context's displayName)
const box = makeBox<number>(40);
box.label = 'answer';

export function first(step: number): number {
  return box.value + step;
}

export function second(step: number): string {
  return `${box.label ?? ''}:${first(step * 2)}`;
}
