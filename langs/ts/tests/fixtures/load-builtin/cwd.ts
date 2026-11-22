const ROOT = process.cwd();
export function under(name: string): string {
  return ROOT + "/" + name;
}
