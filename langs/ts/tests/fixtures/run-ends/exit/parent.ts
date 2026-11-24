export function setup(name: string): number {
  if (name.length >= 0) process.exit(2);
  return name.length + 1;
}
