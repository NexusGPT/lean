// the platform globals a unit of browser code reads while it runs (design/w9co-platform-globals.md)

// a read of a host object's member: document.title is a string of the world
export function title(suffix: string): string {
  return suffix + document.title;
}

// the same reads in another order: both sides read the same answer, no difference
export function titleLength(s: string): number {
  return s.length + document.title.length;
}

// a member of another host object, then a method of the string it answered
export function pathDepth(): number {
  return location.pathname.split("/").length - 1;
}

// a presence test of a host object: the browser's branch
export function browserOnly(n: number): number {
  return typeof document !== "undefined" ? n + 2 : n;
}

// a host class the unit constructs and tests with instanceof
export function isParser(n: number): boolean {
  const p: unknown = n > 3 ? new DOMParser() : {};
  return p instanceof DOMParser;
}

// the global object by name (the sandbox's own, exec/bridge.mjs): green before this lane
export function onClient(n: number): number {
  return typeof window !== "undefined" ? n - 1 : n + 1;
}

// a web class Node holds (the behavioural fake, exec/fakes/web/abort.mjs): green before this lane
export function aborted(n: number): boolean {
  const c = new AbortController();
  if (n > 3) c.abort();
  return c.signal.aborted;
}
