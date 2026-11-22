// a condition on a module binding a callback sets, the callback handed to the world by another exported function
let container: { id: number } | null = null;
export function attach(panel: { onShown(cb: (p: { container: { id: number } }) => void): void }): void {
  panel.onShown((p) => { container = p.container; });
}
export function cleanup(): number {
  if (container) { container = null; return 2; }
  return 0;
}
