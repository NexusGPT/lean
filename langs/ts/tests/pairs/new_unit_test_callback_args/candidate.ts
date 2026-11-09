// a unit no parent holds that hands its own input to the function it is handed (a visitor's callback, a listener):
// lean draws the input as a handle and restates it as the literal of its reads; the callback is a spy whose call the
// test asserts with that literal (design/hs-writer-stops.md)
export function visitNamed(node: any, names: Record<string, string>, onMatch: (node: any, name: string) => void): number {
  const name = node.name;
  if (typeof name !== 'string' || !names[name]) return 0;
  onMatch(node, names[name]);
  return 1;
}
