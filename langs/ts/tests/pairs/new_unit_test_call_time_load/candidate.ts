// lane hs-call-time-load: a unit whose call loads a module of the repository on its first run (`await import('./directory')`),
// whose top level asks the world (`connect`). lean draws every case on a fresh load: each case's call loads the directory
// and connects. A test whose cases share one import of the unit connects in its first case alone
export async function describeUser(id: string): Promise<string> {
  if (id === '') return 'none';
  const { lookup } = await import('./directory');
  const name = lookup(id);
  if (name === undefined) return 'unknown';
  return name;
}
