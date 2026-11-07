// (lane w9er) a unit that imports a module of the repository dynamically and reads a name of it: the loader links and
// evaluates the module when the unit runs it (new-unit.mjs importModuleDynamically), so the reach walks it as it walks a
// static import's module. Before, every dynamic import was refused outright (imports a module dynamically), so no test
// was written for a unit whose reach held one (n8n#41805~h2, typescript-go#4642~h3)
export async function lazyScale(x: number): Promise<number> {
  if (x < 0) return 0;
  const { scale } = await import('./helper');
  return scale(x) + 1;
}
