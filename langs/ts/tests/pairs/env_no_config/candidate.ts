// (lane w9cy, design/w9cy-environment-from-test-setup.md) a package with no test configuration: no runner, no config,
// so the sandbox keeps its defaults (Node's names, no host object of a browser, no setup file): the rows are the ones
// lean gave before the lane. `document` stays absent: both versions throw the same ReferenceError at the call.
export function heading(prefix: string): string {
  return prefix + '/' + document.title;
}

export function twice(n: number): number {
  return n + n;
}
