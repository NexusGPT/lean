// a module constant the load sets from a member of a host object the engine holds too (Node's navigator), typed a
// primitive by the platform (`userAgent: string`): three.js's three.webgpu.js top level, `/Firefox|Deno/g.test(navigator.userAgent)`
const MOBILE = /Mobi|Android/i.test(navigator.userAgent);

export function columns(n: number): number {
  if (MOBILE) return 1;
  return Math.max(1, Math.min(n, 4));
}
