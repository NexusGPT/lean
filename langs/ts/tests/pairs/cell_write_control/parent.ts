// the control: a cell the module never writes a truthy value to: the condition on it must stay unreached (no state the
// code cannot produce is ever written)
let enabled = false;
export function disable(): void { enabled = false; }
export function report(level: number): number {
  if (enabled) return level * 2;
  return 0;
}
