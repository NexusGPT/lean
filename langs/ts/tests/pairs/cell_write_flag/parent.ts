// a condition on a module binding another exported function of the module sets: the changed line runs only after install()
let installed = false;
export function install(): void { installed = true; }
export function uninstall(level: number): number {
  if (!installed) return 0;
  installed = false;
  return level * 2;
}
