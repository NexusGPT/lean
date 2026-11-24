export function setup(name: string): number {
  if (name.length >= 0) return 0;
  return name.length + 1;
}
