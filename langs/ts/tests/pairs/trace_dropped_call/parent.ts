// lane w9ez (design/w9ez-aligned-trace.md): the candidate drops one request of three (a cleanup no longer made) and,
// in a second unit, adds one. Read index by index, the dropped request was held against the next one, nine lines
// below, and sited there; aligned, it is sited at its own line, with no candidate record. The added request is sited
// at its own candidate line either way.
export function close(log: (s: string) => void, n: number): number {
  log('open');
  if (n > 0) log('flush');
  // the lines between the dropped request and the next one: a site read index by index lands on the next request,
  // nine lines below the change, where a reviewer sees nothing changed
  //
  //
  //
  //
  //
  //
  log('done');
  return n;
}
export function open(log: (s: string) => void, n: number): number {
  log('open');
  log('done');
  return n;
}
