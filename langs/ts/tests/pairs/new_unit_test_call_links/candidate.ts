// (lane hs-load-closers-2, design/hs-load-closers-2-call-links.md) a unit whose call imports a module dynamically, and that
// module's package answers the call: the package is one the run linked by name, so the test mocks it, and the runner's
// hoisted mock answers the dynamic import too
export async function ping(x: number): Promise<number> {
  if (x < 0) return -1;
  const { send } = await import('./client');
  return send(x) ? 1 : 2;
}
