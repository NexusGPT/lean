// (lane hs-commute-rung, design/hs-commute-rung.md) two writes of one value to two independent targets, a module
// binding and a property of the object literal the unit has just built, swapped between the sides: nothing runs
// between them, neither reads the other's target, so either order leaves the same state
const TAG = Symbol('tag');
type Handler = () => void;
export let current: Handler | null = null;
export let context: { parent: unknown; depth: number; fn?: Handler } | null = null;
export function label(component: any): unknown { return component[TAG]; }
export function enter(parent: unknown, depth: number, fn?: Handler): void {
  context = { parent, depth };
  if (fn) {
    context.fn = fn;
    current = fn;
  }
}
